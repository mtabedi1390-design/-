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

export function bytesToUint128(bytes: Uint8Array): bigint {
  if (bytes.length !== ENTROPY_BYTES) {
    throw new SelectionError(`Exactly ${ENTROPY_BYTES} bytes are required for a 128-bit sample.`);
  }
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  return value;
}

export function acceptanceLimit(itemCount: bigint): bigint {
  const n = parseItemCount(itemCount);
  return (RANGE_MODULUS / n) * n;
}

export function mapAcceptedSample(sample: bigint, itemCount: bigint): bigint {
  const n = parseItemCount(itemCount);
  if (sample < 0n || sample >= RANGE_MODULUS) {
    throw new SelectionError("The sample is outside the unsigned 128-bit range.");
  }
  if (sample >= acceptanceLimit(n)) {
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

  const limit = acceptanceLimit(itemCount);
  const requestTimestamp = new Date().toISOString();
  const attempts: SelectionAttempt[] = [];
  let totalBytesReceived = 0;
  let bytesConsumed = 0;
  let bytesDiscarded = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const block = await provider.fetchBlock();
    if (block.bytes.length < ENTROPY_BYTES) {
      throw new SelectionError("The entropy provider returned fewer than 16 bytes.");
    }

    // Cloud EaaS returns 1,024-byte blocks. Only the first 16 bytes of each
    // fresh block are consumed; every remaining byte is explicitly discarded.
    const sampleBytes = block.bytes.slice(0, ENTROPY_BYTES);
    const sample = bytesToUint128(sampleBytes);
    const rejected = sample >= limit;
    const discarded = block.bytes.length - ENTROPY_BYTES;

    totalBytesReceived += block.bytes.length;
    bytesConsumed += ENTROPY_BYTES;
    bytesDiscarded += discarded;
    attempts.push({
      totalBytesReceived: block.bytes.length,
      bytesConsumed: ENTROPY_BYTES,
      bytesDiscarded: discarded,
      rejected,
    });

    if (!rejected) {
      return {
        value: mapAcceptedSample(sample, itemCount),
        itemCount,
        providerName: provider.providerName,
        interfaceName: provider.interfaceName,
        requestTimestamp,
        completedTimestamp: new Date().toISOString(),
        totalBytesReceived,
        bytesConsumed,
        bytesDiscarded,
        entropyBits: ENTROPY_BITS,
        algorithm: ALGORITHM,
        rejectionCount: attempt,
        requestCount: attempts.length,
        attempts,
        genuineProviderOutput: true,
      };
    }
  }

  throw new SelectionError(
    `The rejection limit (${maxAttempts}) was reached. No number was selected; please try again with fresh Qrypt entropy.`,
  );
}
