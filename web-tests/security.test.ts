import test from "node:test";
import assert from "node:assert/strict";
import { validateSelectionRequest } from "../src/lib/request-guard";
import { consumeSelectionSlot } from "../src/lib/rate-limit";

test("accepts only the app's same-origin selection action", () => {
  const headers = new Headers({
    "x-hafez-action": "select",
    origin: "https://hafez.example.test",
    host: "hafez.example.test",
    "sec-fetch-site": "same-origin",
  });
  assert.equal(validateSelectionRequest(headers), null);
});

test("rejects requests without the application action header", () => {
  const headers = new Headers({
    origin: "https://hafez.example.test",
    host: "hafez.example.test",
  });
  assert.match(validateSelectionRequest(headers) ?? "", /not valid/);
});

test("rejects cross-site and mismatched-origin requests", () => {
  const crossSite = new Headers({
    "x-hafez-action": "select",
    origin: "https://attacker.example",
    host: "hafez.example.test",
    "sec-fetch-site": "cross-site",
  });
  assert.match(validateSelectionRequest(crossSite) ?? "", /Cross-site/);

  const mismatchedOrigin = new Headers({
    "x-hafez-action": "select",
    origin: "https://attacker.example",
    host: "hafez.example.test",
    "sec-fetch-site": "same-origin",
  });
  assert.match(validateSelectionRequest(mismatchedOrigin) ?? "", /originate from this application/);
});

test("applies a two-second per-client cooldown", () => {
  const key = "unit-test-cooldown";
  assert.equal(consumeSelectionSlot(key, 1_000).allowed, true);
  const blocked = consumeSelectionSlot(key, 1_001);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 2);
  assert.equal(consumeSelectionSlot(key, 3_000).allowed, true);
});

test("limits each client to ten requests per rolling minute", () => {
  const key = "unit-test-window";
  for (let request = 0; request < 10; request += 1) {
    assert.equal(consumeSelectionSlot(key, 100_000 + request * 2_000).allowed, true);
  }
  const blocked = consumeSelectionSlot(key, 120_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 40);
  assert.equal(consumeSelectionSlot(key, 161_000).allowed, true);
});
