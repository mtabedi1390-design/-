"""Optional live integration test; never runs during ordinary mocked tests."""

import os

import pytest
from dotenv import load_dotenv

from qrypt_hafez.qrypt import create_provider_from_env
from qrypt_hafez.selection import select_uniform

load_dotenv()
KIND = os.environ.get("QRYPT_INTERFACE", "cloud")
CONFIGURED = bool(os.environ.get("QRYPT_APPLIANCE_URL")) if KIND == "appliance" else bool(os.environ.get("QRYPT_EAAS_TOKEN"))
ENABLED = os.environ.get("QRYPT_LIVE_TEST") == "1" and CONFIGURED


@pytest.mark.live
@pytest.mark.skipif(not ENABLED, reason="Set QRYPT_LIVE_TEST=1 and configure a compatible live Qrypt interface")
def test_live_qrypt_integration_explicit_opt_in_only() -> None:
    provider = create_provider_from_env()
    record = select_uniform(provider, 495, max_attempts=1)
    assert 1 <= record.value <= 495
    assert record.genuine_provider_output is True
    assert record.entropy_bits == 128
    assert record.bytes_consumed == 16
    assert record.total_bytes_received == record.bytes_consumed + record.bytes_discarded
