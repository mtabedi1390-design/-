import test from "node:test";
import assert from "node:assert/strict";
import { createQryptProvider, decodeBase64Strict, QryptError } from "../src/lib/qrypt";

const TOKEN = "test-only-placeholder-token";
const cloudEnv = {
  QRYPT_EAAS_TOKEN: TOKEN,
  QRYPT_INTERFACE: "cloud",
  QRYPT_CLOUD_URL: "https://api-eus.qrypt.com/api/v1/quantum-entropy",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("strict Base64 decoding rejects malformed and non-canonical input", () => {
  assert.deepEqual([...decodeBase64Strict("AAECAwQFBgcICQoLDA0ODw==")], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  for (const malformed of ["", "abc", "!!!!", "AB==", "AAEC AwQFBgcICQoLDA0ODw=="]) {
    assert.throws(() => decodeBase64Strict(malformed), QryptError);
  }
});

test("cloud EaaS uses the documented GET, Bearer header, and one 1,024-byte block", async () => {
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  const entropy = Buffer.alloc(1024, 0x5a).toString("base64");
  const fetchMock: typeof fetch = async (input, init) => {
    requestUrl = input.toString();
    requestInit = init;
    return jsonResponse({ random: [entropy], size: 1 });
  };
  const provider = createQryptProvider(cloudEnv, fetchMock);
  const block = await provider.fetchBlock();
  const url = new URL(requestUrl);
  const headers = new Headers(requestInit?.headers);
  assert.equal(url.origin + url.pathname, cloudEnv.QRYPT_CLOUD_URL);
  assert.equal(url.searchParams.get("size"), "1");
  assert.equal(requestInit?.method, "GET");
  assert.equal(headers.get("accept"), "application/json");
  assert.equal(headers.get("authorization"), `Bearer ${TOKEN}`);
  assert.equal(block.bytes.length, 1024);
  assert.equal(block.bytes[0], 0x5a);
  assert.equal(provider.sourceClassification, "qrypt");
});

test("cloud EaaS rejects empty, malformed, and incorrect-length responses", async () => {
  const bodies = [
    null,
    {},
    { random: [], size: 0 },
    { random: ["AAAA"], size: 2 },
    { random: ["!!!!"], size: 1 },
    { random: [Buffer.alloc(16).toString("base64")], size: 1 },
    { random: [Buffer.alloc(1024).toString("base64"), Buffer.alloc(1024).toString("base64")], size: 1 },
  ];
  for (const body of bodies) {
    const fetchMock: typeof fetch = async () => jsonResponse(body);
    const provider = createQryptProvider(cloudEnv, fetchMock);
    await assert.rejects(() => provider.fetchBlock(), QryptError);
  }
});

test("cloud EaaS rejects non-JSON success responses", async () => {
  const fetchMock: typeof fetch = async () => new Response("not-json", { status: 200 });
  const provider = createQryptProvider(cloudEnv, fetchMock);
  await assert.rejects(() => provider.fetchBlock(), /not valid JSON/);
});

test("appliance API uses exact 16-byte POST blocks and no invented auth header", async () => {
  let requestInit: RequestInit | undefined;
  let requestUrl = "";
  const entropy = Buffer.from([...Array(16).keys()]).toString("base64");
  const fetchMock: typeof fetch = async (input, init) => {
    requestUrl = input.toString();
    requestInit = init;
    return jsonResponse({ entropy: [entropy], extensions: [] });
  };
  const provider = createQryptProvider({
    QRYPT_INTERFACE: "appliance",
    QRYPT_APPLIANCE_URL: "https://qea.example.test/api/v1/entropy",
    QRYPT_EAAS_TOKEN: TOKEN,
  }, fetchMock);
  const block = await provider.fetchBlock();
  assert.equal(requestUrl, "https://qea.example.test/api/v1/entropy");
  assert.equal(requestInit?.method, "POST");
  assert.deepEqual(JSON.parse(String(requestInit?.body)), { block_size: 16, block_count: 1 });
  assert.equal(new Headers(requestInit?.headers).get("authorization"), null);
  assert.equal(block.bytes.length, 16);
  assert.deepEqual([...block.bytes], [...Array(16).keys()]);
});

test("appliance API validates schema, extensions, Base64, and exact byte length", async () => {
  const bodies = [
    {},
    { entropy: [] },
    { entropy: ["AAAA"], extensions: {} },
    { entropy: ["!!!!"] },
    { entropy: [Buffer.alloc(15).toString("base64")] },
    { entropy: [Buffer.alloc(17).toString("base64")] },
  ];
  for (const body of bodies) {
    const fetchMock: typeof fetch = async () => jsonResponse(body);
    const provider = createQryptProvider({
      QRYPT_INTERFACE: "appliance",
      QRYPT_APPLIANCE_URL: "https://qea.example.test/api/v1/entropy",
    }, fetchMock);
    await assert.rejects(() => provider.fetchBlock(), QryptError);
  }
});

test("invalid credentials produce a safe error and never leak the token", async () => {
  const fetchMock: typeof fetch = async () => jsonResponse({ error: "secret details" }, 401);
  const provider = createQryptProvider(cloudEnv, fetchMock);
  await assert.rejects(
    () => provider.fetchBlock(),
    (error: unknown) => {
      assert.ok(error instanceof QryptError);
      assert.equal(error.statusCode, 401);
      assert.ok(!error.message.includes(TOKEN));
      assert.ok(!error.message.includes("secret details"));
      return true;
    },
  );
});

test("Qrypt quota exhaustion preserves the provider's 403 status", async () => {
  const fetchMock: typeof fetch = async () => jsonResponse({ detail: "quota reached" }, 403);
  const provider = createQryptProvider(cloudEnv, fetchMock);
  await assert.rejects(
    () => provider.fetchBlock(),
    (error: unknown) => error instanceof QryptError && error.statusCode === 403,
  );
});

test("network failures do not trigger a local fallback or automatic request storm", async () => {
  let calls = 0;
  const fetchMock: typeof fetch = async () => {
    calls += 1;
    throw new TypeError("offline");
  };
  const provider = createQryptProvider(cloudEnv, fetchMock);
  await assert.rejects(() => provider.fetchBlock(), /No local fallback was used/);
  assert.equal(calls, 1);
});

test("service failures are sanitized and are not automatically retried", async () => {
  let calls = 0;
  const fetchMock: typeof fetch = async () => {
    calls += 1;
    return jsonResponse({ detail: "private upstream detail" }, 503);
  };
  const provider = createQryptProvider(cloudEnv, fetchMock);
  await assert.rejects(() => provider.fetchBlock(), /temporarily unavailable/);
  assert.equal(calls, 1);
});

test("missing credentials and invalid interface configuration fail closed", () => {
  assert.throws(() => createQryptProvider({ QRYPT_INTERFACE: "cloud" }), /QRYPT_EAAS_TOKEN/);
  assert.throws(() => createQryptProvider({ QRYPT_INTERFACE: "other" }), /either 'cloud' or 'appliance'/);
  assert.throws(() => createQryptProvider({ QRYPT_INTERFACE: "appliance" }), /QRYPT_APPLIANCE_URL/);
  assert.throws(() => createQryptProvider({ ...cloudEnv, QRYPT_CLOUD_URL: "http://insecure.example" }), /require HTTPS/);
});


test("Developer Portal compact API requests two bytes with the separate API-key protocol", async () => {
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  const entropy = Buffer.from([0x01, 0xee]).toString("base64");
  const fetchMock: typeof fetch = async (input, init) => {
    requestUrl = input.toString();
    requestInit = init;
    return jsonResponse({ entropy: [entropy] });
  };

  const provider = createQryptProvider({
    QRYPT_INTERFACE: "cloud",
    QRYPT_API_TOKEN: "test-portal-api-key",
  }, fetchMock);

  const block = await provider.fetchBlock();
  const headers = new Headers(requestInit?.headers);
  assert.equal(requestUrl, "https://eaas-aws.qrypt.com/api/v1/entropy");
  assert.equal(requestInit?.method, "POST");
  assert.deepEqual(JSON.parse(String(requestInit?.body)), { block_size: 2, block_count: 1 });
  assert.equal(headers.get("x-api-key"), "test-portal-api-key");
  assert.equal(headers.get("authorization"), null);
  assert.equal(block.bytes.length, 2);
  assert.equal(provider.sampleBytes, 2);
});

test("compact Developer Portal endpoint fails closed when the provider rejects the small block size", async () => {
  const fetchMock: typeof fetch = async () => jsonResponse({ error: "unsupported block size" }, 400);
  const provider = createQryptProvider({
    QRYPT_INTERFACE: "cloud",
    QRYPT_API_TOKEN: "test-portal-api-key",
  }, fetchMock);
  await assert.rejects(() => provider.fetchBlock(), /rejected the request format/);
});
