export const ENTROPY_BYTES = 16;
export const ENTROPY_BITS = 128;
export const RANGE_MODULUS = 1n << 128n;
export const DEFAULT_ITEM_COUNT = 495n;
export const ALGORITHM = "128-bit big-endian rejection sampling: accept R < floor(2^128 / N) × N; index = (R mod N) + 1";

export class SelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SelectionError";
  }
}

export interface EntropyBlock {
  bytes: Uint8Array;
}

export interface EntropyProvider {
  readonly providerName: string;
  readonly interfaceName: string;
  readonly sourceClassification: "qrypt" | "unverified";
  readonly sampleBytes?: number;
  fetchBlock(): Promise<EntropyBlock>;
}

export interface SelectionAttempt {
  totalBytesReceived: number;
  bytesConsumed: number;
  bytesDiscarded: number;
  rejected: boolean;
}

export interface UniformSelection {
  value: bigint;
  itemCount: bigint;
  providerName: string;
  interfaceName: string;
  requestTimestamp: string;
  completedTimestamp: string;
  totalBytesReceived: number;
  bytesConsumed: number;
  bytesDiscarded: number;
  entropyBits: number;
  algorithm: string;
  rejectionCount: number;
  requestCount: number;
  attempts: SelectionAttempt[];
  genuineProviderOutput: true;
}

export function parseItemCount(input: string | number | bigint): bigint {
  let value: bigint;
  if (typeof input === "bigint") {
    value = input;
  } else if (typeof input === "number") {
    if (!Number.isSafeInteger(input)) {
      throw new SelectionError("The number of items must be a safe positive integer.");
    }
    value = BigInt(input);
  } else {
    if (!/^[1-9][0-9]*$/.test(input.trim())) {
      throw new SelectionError("The number of items must be a positive integer.");
    }
    value = BigInt(input.trim());
  }

  if (value <= 0n || value > RANGE_MODULUS) {
    throw new SelectionError("The number of items must be between 1 and 2^128.");
  }
  return value;
}

function candidateModulus(sampleBits: number): bigint {
  if (!Number.isInteger(sampleBits) || sampleBits < 8 || sampleBits > 128 || sampleBits % 8 !== 0) {
    throw new SelectionError("Candidate width must be a whole number of bytes from 8 to 128 bits.");
  }
  return 1n << BigInt(sampleBits);
}

export function bytesToUnsigned(bytes: Uint8Array): bigint {
  if (bytes.length < 1 || bytes.length > ENTROPY_BYTES) {
    throw new SelectionError("A candidate must contain between 1 and 16 bytes.");
  }
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  return value;
}

export function bytesToUint128(bytes: Uint8Array): bigint {
  if (bytes.length !== ENTROPY_BYTES) {
    throw new SelectionError("Exactly 16 bytes are required for a 128-bit sample.");
  }
  return bytesToUnsigned(bytes);
}

export function acceptanceLimit(itemCount: bigint, sampleBits = ENTROPY_BITS): bigint {
  const n = parseItemCount(itemCount);
  const modulus = candidateModulus(sampleBits);
  if (n > modulus) {
    throw new SelectionError("The candidate width is too small for the configured number of outcomes.");
  }
  return (modulus / n) * n;
}

export function mapAcceptedSample(sample: bigint, itemCount: bigint, sampleBits = ENTROPY_BITS): bigint {
  const n = parseItemCount(itemCount);
  const modulus = candidateModulus(sampleBits);
  if (sample < 0n || sample >= modulus) {
    throw new SelectionError("The sample is outside the configured unsigned candidate range.");
  }
  if (sample >= acceptanceLimit(n, sampleBits)) {
    throw new SelectionError("The sample is in the rejection region.");
  }
  return (sample % n) + 1n;
}

export async function selectUniform(
  provider: EntropyProvider,
  itemCountInput: string | number | bigint = DEFAULT_ITEM_COUNT,
  maxAttempts = 8,
): Promise<UniformSelection> {
  const itemCount = parseItemCount(itemCountInput);
  if (provider.sourceClassification !== "qrypt") {
    throw new SelectionError("Selection aborted: the entropy provider is not classified as Qrypt. No fallback result will be reported.");
  }
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 64) {
    throw new SelectionError("The rejection attempt limit must be an integer from 1 to 64.");
  }

  const sampleBytes = provider.sampleBytes ?? ENTROPY_BYTES;
  if (!Number.isInteger(sampleBytes) || sampleBytes < 1 || sampleBytes > ENTROPY_BYTES) {
    throw new SelectionError("The provider candidate size must be an integer from 1 to 16 bytes.");
  }
  const sampleBits = sampleBytes * 8;
  const limit = acceptanceLimit(itemCount, sampleBits);
  const requestTimestamp = new Date().toISOString();
  const attempts: SelectionAttempt[] = [];
  let totalBytesReceived = 0;
  let bytesConsumed = 0;
  let bytesDiscarded = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const block = await provider.fetchBlock();
    if (block.bytes.length < sampleBytes) {
      throw new SelectionError("The entropy provider returned fewer bytes than the configured candidate width.");
    }

    const candidateBytes = block.bytes.slice(0, sampleBytes);
    const sample = bytesToUnsigned(candidateBytes);
    const rejected = sample >= limit;
    const discarded = block.bytes.length - sampleBytes;

    totalBytesReceived += block.bytes.length;
    bytesConsumed += sampleBytes;
    bytesDiscarded += discarded;
    attempts.push({
      totalBytesReceived: block.bytes.length,
      bytesConsumed: sampleBytes,
      bytesDiscarded: discarded,
      rejected,
    });

    if (!rejected) {
      const algorithm = sampleBits + "-bit big-endian rejection sampling: accept R < floor(2^" +
        sampleBits + " / N) × N; index = (R mod N) + 1";
      return {
        value: mapAcceptedSample(sample, itemCount, sampleBits),
        itemCount,
        providerName: provider.providerName,
        interfaceName: provider.interfaceName,
        requestTimestamp,
        completedTimestamp: new Date().toISOString(),
        totalBytesReceived,
        bytesConsumed,
        bytesDiscarded,
        entropyBits: sampleBits,
        algorithm,
        rejectionCount: attempt,
        requestCount: attempts.length,
        attempts,
        genuineProviderOutput: true,
      };
    }
  }

  throw new SelectionError(
    "The rejection limit (" + maxAttempts + ") was reached. No number was selected; please try again with fresh Qrypt entropy.",
  );
}
