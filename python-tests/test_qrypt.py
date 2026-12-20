import base64

import pytest
import requests

from qrypt_hafez.qrypt import (
    ApplianceQryptProvider,
    CloudQryptProvider,
    QryptError,
    create_provider_from_env,
    decode_base64_strict,
)

TOKEN = "test-only-placeholder-token"
CLOUD_URL = "https://api-eus.qrypt.com/api/v1/quantum-entropy"
APPLIANCE_URL = "https://qea.example.test/api/v1/entropy"


class FakeResponse:
    def __init__(self, body, status_code: int = 200) -> None:
        self.body = body
        self.status_code = status_code

    def json(self):
        if isinstance(self.body, Exception):
            raise self.body
        return self.body


def test_strict_base64_decoding() -> None:
    raw = bytes(range(16))
    assert decode_base64_strict(base64.b64encode(raw).decode()) == raw
    for malformed in ("", "abc", "!!!!", "AB==", "AAEC AwQFBgcICQoLDA0ODw=="):
        with pytest.raises(QryptError):
            decode_base64_strict(malformed)


def test_cloud_uses_documented_get_bearer_and_block_schema() -> None:
    captured = {}

    def fake_get(url, **kwargs):
        captured["url"] = url
        captured.update(kwargs)
        return FakeResponse({"random": [base64.b64encode(bytes([0x5A]) * 1024).decode()], "size": 1})

    provider = CloudQryptProvider(TOKEN, CLOUD_URL, get_func=fake_get)
    block = provider.fetch_block()
    assert captured["url"] == CLOUD_URL
    assert captured["params"] == {"size": 1}
    assert captured["headers"]["Accept"] == "application/json"
    assert captured["headers"]["Authorization"] == f"Bearer {TOKEN}"
    assert len(captured["timeout"]) == 2
    assert len(block) == 1024
    assert block[0] == 0x5A
    assert provider.is_qrypt is True


def test_cloud_rejects_empty_malformed_and_wrong_length_responses() -> None:
    bodies = [
        None,
        {},
        {"random": [], "size": 0},
        {"random": ["AAAA"], "size": 2},
        {"random": ["!!!!"], "size": 1},
        {"random": [base64.b64encode(bytes(16)).decode()], "size": 1},
        {"random": [base64.b64encode(bytes(1024)).decode()] * 2, "size": 1},
        ValueError("not-json"),
    ]
    for body in bodies:
        provider = CloudQryptProvider(TOKEN, CLOUD_URL, get_func=lambda *a, **k: FakeResponse(body))
        with pytest.raises(QryptError):
            provider.fetch_block()


def test_appliance_uses_exact_16_byte_post_without_invented_auth() -> None:
    captured = {}

    def fake_post(url, **kwargs):
        captured["url"] = url
        captured.update(kwargs)
        return FakeResponse({"entropy": [base64.b64encode(bytes(range(16))).decode()], "extensions": []})

    provider = ApplianceQryptProvider(APPLIANCE_URL, post_func=fake_post)
    block = provider.fetch_block()
    assert captured["url"] == APPLIANCE_URL
    assert captured["json"] == {"block_size": 16, "block_count": 1}
    assert "Authorization" not in captured["headers"]
    assert captured["headers"]["Accept"] == "application/json"
    assert block == bytes(range(16))


def test_appliance_validates_schema_extensions_base64_and_length() -> None:
    bodies = [
        {},
        {"entropy": []},
        {"entropy": ["AAAA"], "extensions": {}},
        {"entropy": ["!!!!"]},
        {"entropy": [base64.b64encode(bytes(15)).decode()]},
        {"entropy": [base64.b64encode(bytes(17)).decode()]},
    ]
    for body in bodies:
        provider = ApplianceQryptProvider(APPLIANCE_URL, post_func=lambda *a, **k: FakeResponse(body))
        with pytest.raises(QryptError):
            provider.fetch_block()


def test_invalid_credentials_are_sanitized_and_never_leak_token() -> None:
    provider = CloudQryptProvider(
        TOKEN,
        CLOUD_URL,
        get_func=lambda *a, **k: FakeResponse({"error": "private detail"}, 401),
    )
    with pytest.raises(QryptError) as caught:
        provider.fetch_block()
    assert caught.value.status_code == 401
    assert TOKEN not in str(caught.value)
    assert "private detail" not in str(caught.value)


def test_quota_exhaustion_preserves_qrypt_403_status() -> None:
    provider = CloudQryptProvider(
        TOKEN,
        CLOUD_URL,
        get_func=lambda *a, **k: FakeResponse({"detail": "quota reached"}, 403),
    )
    with pytest.raises(QryptError) as caught:
        provider.fetch_block()
    assert caught.value.status_code == 403
    assert "allotment" in str(caught.value)


def test_network_failure_has_no_fallback_or_automatic_retry() -> None:
    calls = 0

    def offline(*args, **kwargs):
        nonlocal calls
        calls += 1
        raise requests.ConnectionError("offline")

    provider = CloudQryptProvider(TOKEN, CLOUD_URL, get_func=offline)
    with pytest.raises(QryptError, match="No local fallback was used"):
        provider.fetch_block()
    assert calls == 1


def test_service_failure_is_sanitized_and_not_automatically_retried() -> None:
    calls = 0

    def unavailable(*args, **kwargs):
        nonlocal calls
        calls += 1
        return FakeResponse({"detail": "private upstream detail"}, 503)

    provider = CloudQryptProvider(TOKEN, CLOUD_URL, get_func=unavailable)
    with pytest.raises(QryptError, match="temporarily unavailable"):
        provider.fetch_block()
    assert calls == 1


def test_missing_credentials_and_invalid_configuration_fail_closed() -> None:
    with pytest.raises(QryptError, match="QRYPT_EAAS_TOKEN"):
        create_provider_from_env({"QRYPT_INTERFACE": "cloud"})
    with pytest.raises(QryptError, match="either 'cloud' or 'appliance'"):
        create_provider_from_env({"QRYPT_INTERFACE": "other"})
    with pytest.raises(QryptError, match="QRYPT_APPLIANCE_URL"):
        create_provider_from_env({"QRYPT_INTERFACE": "appliance"})
    with pytest.raises(QryptError, match="require HTTPS"):
        create_provider_from_env({
            "QRYPT_INTERFACE": "cloud",
            "QRYPT_EAAS_TOKEN": TOKEN,
            "QRYPT_CLOUD_URL": "http://insecure.example",
        })
