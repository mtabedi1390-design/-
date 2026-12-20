from dataclasses import asdict
from datetime import timezone

import pytest

from qrypt_hafez.selection import (
    RANGE_MODULUS,
    SelectionError,
    acceptance_limit,
    bytes_to_uint128,
    map_accepted_sample,
    select_uniform,
    validate_item_count,
)


def sample_block(value: int, total_length: int = 16) -> bytes:
    return value.to_bytes(16, "big") + bytes(total_length - 16)


class SimulatedProvider:
    provider_name = "Deterministic Qrypt simulator — TEST ONLY"
    interface_name = "Mocked test transport — NOT A LIVE SERVICE"

    def __init__(self, blocks: list[bytes], is_qrypt: bool = True) -> None:
        self.blocks = blocks
        self.is_qrypt = is_qrypt
        self.calls = 0

    def fetch_block(self) -> bytes:
        block = self.blocks[self.calls]
        self.calls += 1
        return block


def test_exact_16_byte_conversion_and_length_validation() -> None:
    assert bytes_to_uint128(bytes(16)) == 0
    assert bytes_to_uint128(b"\xff" * 16) == RANGE_MODULUS - 1
    with pytest.raises(SelectionError, match="Exactly 16 bytes"):
        bytes_to_uint128(bytes(15))
    with pytest.raises(SelectionError, match="Exactly 16 bytes"):
        bytes_to_uint128(bytes(17))


def test_big_endian_interpretation() -> None:
    data = bytes(range(1, 17))
    assert bytes_to_uint128(data) == 0x0102030405060708090A0B0C0D0E0F10
    assert bytes_to_uint128(b"\x01" + bytes(15)) == 1 << 120
    assert bytes_to_uint128(bytes(15) + b"\x01") == 1


def test_acceptance_limit_is_exact_and_divisible() -> None:
    n = 495
    limit = acceptance_limit(n)
    assert limit == (RANGE_MODULUS // n) * n
    assert limit % n == 0
    assert RANGE_MODULUS - limit == RANGE_MODULUS % n
    assert 0 < RANGE_MODULUS - limit < n
    assert acceptance_limit(1) == RANGE_MODULUS
    assert acceptance_limit(RANGE_MODULUS) == RANGE_MODULUS


def test_item_count_validation_supports_the_full_entropy_range() -> None:
    assert validate_item_count(495) == 495
    assert validate_item_count(RANGE_MODULUS) == RANGE_MODULUS
    for invalid in (0, -1, RANGE_MODULUS + 1, True, 1.5, "495"):
        with pytest.raises(SelectionError):
            validate_item_count(invalid)  # type: ignore[arg-type]


def test_mapping_is_inclusive_and_rejects_the_rejection_region() -> None:
    assert map_accepted_sample(0, 495) == 1
    assert map_accepted_sample(1, 495) == 2
    assert map_accepted_sample(494, 495) == 495
    assert map_accepted_sample(495, 495) == 1
    limit = acceptance_limit(495)
    assert map_accepted_sample(limit - 1, 495) == ((limit - 1) % 495) + 1
    with pytest.raises(SelectionError, match="rejection region"):
        map_accepted_sample(limit, 495)
    with pytest.raises(SelectionError, match="outside"):
        map_accepted_sample(RANGE_MODULUS, 495)
    with pytest.raises(SelectionError, match="outside"):
        map_accepted_sample(-1, 495)


def test_no_modulo_bias_over_ten_complete_cycles() -> None:
    n = 495
    limit = acceptance_limit(n)
    assert (limit // n) * n == limit
    observed = {outcome: 0 for outcome in range(1, n + 1)}
    for sample in range(n * 10):
        observed[map_accepted_sample(sample, n)] += 1
    assert set(observed.values()) == {10}


def test_rejection_reacquires_fresh_entropy_and_accounts_for_every_byte() -> None:
    provider = SimulatedProvider([
        sample_block(RANGE_MODULUS - 1, 1024),
        sample_block(0, 1024),
    ])
    record = select_uniform(provider, 495)
    assert record.value == 1
    assert record.rejection_count == 1
    assert record.request_count == 2
    assert provider.calls == 2
    assert record.total_bytes_received == 2048
    assert record.bytes_consumed == 32
    assert record.bytes_discarded == 2016
    assert record.total_bytes_received == record.bytes_consumed + record.bytes_discarded
    assert record.attempts[0].rejected is True
    assert record.attempts[1].rejected is False
    assert record.request_timestamp.tzinfo == timezone.utc
    assert record.genuine_provider_output is True
    assert "sample" not in asdict(record)
    assert "entropy" not in asdict(record)


def test_cloud_block_consumes_only_its_first_16_bytes() -> None:
    block = sample_block(494, 1024)[:-1008] + b"\xa5" * 1008
    provider = SimulatedProvider([block])
    record = select_uniform(provider, 495)
    assert record.value == 495
    assert record.total_bytes_received == 1024
    assert record.bytes_consumed == 16
    assert record.bytes_discarded == 1008
    assert provider.calls == 1


def test_controlled_rejection_limit_returns_no_number() -> None:
    provider = SimulatedProvider([
        sample_block(RANGE_MODULUS - 1),
        sample_block(RANGE_MODULUS - 1),
        sample_block(0),
    ])
    with pytest.raises(SelectionError, match="rejection limit"):
        select_uniform(provider, 495, max_attempts=2)
    assert provider.calls == 2


def test_short_blocks_and_invalid_attempt_limits_fail_closed() -> None:
    with pytest.raises(SelectionError, match="fewer than 16 bytes"):
        select_uniform(SimulatedProvider([bytes(15)]), 495)
    with pytest.raises(SelectionError, match="attempt limit"):
        select_uniform(SimulatedProvider([bytes(16)]), 495, max_attempts=0)


def test_unverified_or_mock_fallback_is_never_reported_as_quantum() -> None:
    fallback = SimulatedProvider([bytes(16)], is_qrypt=False)
    with pytest.raises(SelectionError, match="not classified as Qrypt"):
        select_uniform(fallback, 495)
    assert fallback.calls == 0
