import test from "node:test";
import assert from "node:assert/strict";
import { createQryptProvider } from "../src/lib/qrypt";
import { selectUniform } from "../src/lib/selection";

const kind = process.env.QRYPT_INTERFACE ?? "cloud";
const configured = kind === "appliance"
  ? Boolean(process.env.QRYPT_APPLIANCE_URL)
  : Boolean(process.env.QRYPT_EAAS_TOKEN);
const enabled = process.env.QRYPT_LIVE_TEST === "1" && configured;

test("LIVE Qrypt integration — explicit opt-in only", {
  skip: enabled ? false : "Skipped mocked-test run. Set QRYPT_LIVE_TEST=1 and configure a compatible live Qrypt interface to enable.",
  timeout: 30000,
}, async () => {
  const provider = createQryptProvider();
  const result = await selectUniform(provider, 495n, 1);
  assert.ok(result.value >= 1n && result.value <= 495n);
  assert.equal(result.genuineProviderOutput, true);
  assert.equal(result.entropyBits, 128);
  assert.equal(result.bytesConsumed, 16);
  assert.equal(result.totalBytesReceived, result.bytesConsumed + result.bytesDiscarded);
  console.log(`Live Qrypt test passed with ${provider.interfaceName}; no entropy bytes were logged.`);
});
