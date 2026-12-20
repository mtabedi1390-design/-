import test from "node:test";
import assert from "node:assert/strict";
import {
  acceptanceLimit,
  bytesToUint128,
  mapAcceptedSample,
  parseItemCount,
  RANGE_MODULUS,
  selectUniform,
  type EntropyProvider,
} from "../src/lib/selection";

function sampleBlock(value: bigint, totalLength = 16): Uint8Array {
  const sample = new Uint8Array(16);
  let remaining = value;
  for (let index = 15; index >= 0; index -= 1) {
    sample[index] = Number(remaining & 0xffn);
    remaining >>= 8n;
  }
  const block = new Uint8Array(totalLength);
  block.set(sample, 0);
  return block;
}

function simulatedQrypt(blocks: Uint8Array[], classification: "qrypt" | "unverified" = "qrypt") {
  let calls = 0;
  const provider: EntropyProvider & { readonly calls: number } = {
    providerName: "Deterministic Qrypt simulator — TEST ONLY",
    interfaceName: "Mocked test transport — NOT A LIVE SERVICE",
    sourceClassification: classification,
    get calls() { return calls; },
    async fetchBlock() {
      const block = blocks[calls];
      calls += 1;
      if (!block) throw new Error("No deterministic test block remains.");
      return { bytes: block.slice() };
    },
  };
  return provider;
}

test("converts exactly 16 bytes to an unsigned 128-bit integer", () => {
  assert.equal(bytesToUint128(new Uint8Array(16)), 0n);
  assert.equal(bytesToUint128(new Uint8Array(16).fill(0xff)), RANGE_MODULUS - 1n);
  assert.throws(() => bytesToUint128(new Uint8Array(15)), /Exactly 16 bytes/);
  assert.throws(() => bytesToUint128(new Uint8Array(17)), /Exactly 16 bytes/);
});

test("interprets entropy in big-endian order", () => {
  const bytes = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  assert.equal(bytesToUint128(bytes), 0x0102030405060708090a0b0c0d0e0f10n);
  assert.equal(bytesToUint128(Uint8Array.from([1, ...new Uint8Array(15)])), 1n << 120n);
  assert.equal(bytesToUint128(Uint8Array.from([...new Uint8Array(15), 1])), 1n);
});

test("calculates the exact rejection-sampling acceptance limit", () => {
  const n = 495n;
  const limit = acceptanceLimit(n);
  assert.equal(limit, (RANGE_MODULUS / n) * n);
  assert.equal(limit % n, 0n);
  assert.equal(RANGE_MODULUS - limit, RANGE_MODULUS % n);
  assert.ok(RANGE_MODULUS - limit < n);
  assert.equal(acceptanceLimit(1n), RANGE_MODULUS);
  assert.equal(acceptanceLimit(RANGE_MODULUS), RANGE_MODULUS);
});

test("validates configurable outcome counts across the full 128-bit range", () => {
  assert.equal(parseItemCount("495"), 495n);
  assert.equal(parseItemCount(RANGE_MODULUS), RANGE_MODULUS);
  for (const invalid of ["", "0", "-1", "1.5", " 2x", RANGE_MODULUS + 1n, 0, -4]) {
    assert.throws(() => parseItemCount(invalid as string | number | bigint));
  }
});

test("maps accepted samples into the inclusive range 1–495", () => {
  assert.equal(mapAcceptedSample(0n, 495n), 1n);
  assert.equal(mapAcceptedSample(1n, 495n), 2n);
  assert.equal(mapAcceptedSample(494n, 495n), 495n);
  assert.equal(mapAcceptedSample(495n, 495n), 1n);
  const limit = acceptanceLimit(495n);
  assert.equal(mapAcceptedSample(limit - 1n, 495n), ((limit - 1n) % 495n) + 1n);
  assert.throws(() => mapAcceptedSample(limit, 495n), /rejection region/);
  assert.throws(() => mapAcceptedSample(RANGE_MODULUS, 495n), /outside/);
  assert.throws(() => mapAcceptedSample(-1n, 495n), /outside/);
});

test("has no modulo bias: every accepted residue has exactly the same count", () => {
  const n = 495n;
  const limit = acceptanceLimit(n);
  const countPerOutcome = limit / n;
  assert.equal(countPerOutcome * n, limit);

  // Ten complete deterministic cycles make the mapping directly countable.
  const observed = new Map<bigint, number>();
  for (let sample = 0n; sample < n * 10n; sample += 1n) {
    const result = mapAcceptedSample(sample, n);
    observed.set(result, (observed.get(result) ?? 0) + 1);
  }
  assert.equal(observed.size, 495);
  for (let outcome = 1n; outcome <= n; outcome += 1n) {
    assert.equal(observed.get(outcome), 10);
  }
  assert.ok(countPerOutcome > 0n);
});

test("re-acquires fresh entropy after rejection and reports all byte accounting", async () => {
  const provider = simulatedQrypt([
    sampleBlock(RANGE_MODULUS - 1n, 1024),
    sampleBlock(0n, 1024),
  ]);
  const result = await selectUniform(provider, 495n);
  assert.equal(result.value, 1n);
  assert.equal(result.rejectionCount, 1);
  assert.equal(result.requestCount, 2);
  assert.equal(provider.calls, 2);
  assert.equal(result.totalBytesReceived, 2048);
  assert.equal(result.bytesConsumed, 32);
  assert.equal(result.bytesDiscarded, 2016);
  assert.equal(result.totalBytesReceived, result.bytesConsumed + result.bytesDiscarded);
  assert.equal(result.genuineProviderOutput, true);
  assert.equal(result.attempts[0].rejected, true);
  assert.equal(result.attempts[1].rejected, false);
});

test(" consumes only the first 16 bytes of a cloud-sized block", async () => {
  const block = sampleBlock(494n, 1024).fill(0xa5, 16);
  const provider = simulatedQrypt([block]);
  const result = await selectUniform(provider, 495n);
  assert.equal(result.value, 495n);
  assert.equal(result.totalBytesReceived, 1024);
  assert.equal(result.bytesConsumed, 16);
  assert.equal(result.bytesDiscarded, 1008);
  assert.equal(provider.calls, 1);
});

test("stops at the controlled rejection limit without returning a number", async () => {
  const provider = simulatedQrypt([
    sampleBlock(RANGE_MODULUS - 1n),
    sampleBlock(RANGE_MODULUS - 1n),
    sampleBlock(0n),
  ]);
  await assert.rejects(() => selectUniform(provider, 495n, 2), /rejection limit/);
  assert.equal(provider.calls, 2);
});

test("rejects short entropy blocks and invalid attempt limits", async () => {
  const shortProvider = simulatedQrypt([new Uint8Array(15)]);
  await assert.rejects(() => selectUniform(shortProvider, 495n), /fewer bytes than the configured candidate width/);
  const validProvider = simulatedQrypt([new Uint8Array(16)]);
  await assert.rejects(() => selectUniform(validProvider, 495n, 0), /attempt limit/);
});

test("never reports a quantum selection for an unverified or fallback source", async () => {
  const fallback = simulatedQrypt([new Uint8Array(16)], "unverified");
  await assert.rejects(
    () => selectUniform(fallback, 495n),
    /not classified as Qrypt/,
  );
  assert.equal(fallback.calls, 0);
});


test("16-bit compact candidates map 495 outcomes without modulo bias", async () => {
  const count = 495n;
  const limit = acceptanceLimit(count, 16);
  assert.equal(limit, 65340n);
  assert.equal((1n << 16n) - limit, 196n);
  assert.equal(mapAcceptedSample(0n, count, 16), 1n);
  assert.equal(mapAcceptedSample(494n, count, 16), 495n);
  assert.throws(() => mapAcceptedSample(65340n, count, 16), /rejection region/);

  let calls = 0;
  const provider: EntropyProvider & { readonly calls: number; readonly sampleBytes: number } = {
    providerName: "Qrypt compact test provider",
    interfaceName: "Mocked compact API",
    sourceClassification: "qrypt",
    sampleBytes: 2,
    get calls() { return calls; },
    async fetchBlock() {
      const blocks = [
        Uint8Array.from([0xff, 0xff]),
        Uint8Array.from([0x01, 0xee]),
      ];
      const bytes = blocks[calls];
      calls += 1;
      if (!bytes) throw new Error("No test block remains.");
      return { bytes };
    },
  };
  const result = await selectUniform(provider, count);
  assert.equal(result.value, 495n);
  assert.equal(result.entropyBits, 16);
  assert.equal(result.rejectionCount, 1);
  assert.equal(result.requestCount, 2);
  assert.equal(result.totalBytesReceived, 4);
  assert.equal(result.bytesConsumed, 4);
  assert.equal(result.bytesDiscarded, 0);
});
