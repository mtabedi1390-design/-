"""Mathematically unbiased selection over provider-supplied entropy.

This module deliberately has no dependency on Python's random module, clocks,
process identifiers, or user input. Timestamps are audit metadata only.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Protocol

ENTROPY_BYTES = 16
ENTROPY_BITS = 128
RANGE_MODULUS = 1 << ENTROPY_BITS
DEFAULT_ITEM_COUNT = 495
ALGORITHM = (
    "128-bit big-endian rejection sampling: accept R < "
    "floor(2^128 / N) × N; index = (R mod N) + 1"
)


class SelectionError(RuntimeError):
    """A safe, user-displayable selection failure."""


class EntropyProvider(Protocol):
    provider_name: str
    interface_name: str
    is_qrypt: bool

    def fetch_block(self) -> bytes:
        """Return one validated provider block or raise QryptError."""


@dataclass(frozen=True)
class SelectionAttempt:
    total_bytes_received: int
    bytes_consumed: int
    bytes_discarded: int
    rejected: bool


@dataclass(frozen=True)
class SelectionRecord:
    value: int
    item_count: int
    provider_name: str
    interface_name: str
    request_timestamp: datetime
    completed_timestamp: datetime
    total_bytes_received: int
    bytes_consumed: int
    bytes_discarded: int
    entropy_bits: int
    algorithm: str
    rejection_count: int
    request_count: int
    attempts: tuple[SelectionAttempt, ...]
    genuine_provider_output: bool


def validate_item_count(value: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise SelectionError("The number of items must be a positive integer.")
    if value < 1 or value > RANGE_MODULUS:
        raise SelectionError("The number of items must be between 1 and 2^128.")
    return value


def bytes_to_uint128(data: bytes) -> int:
    if not isinstance(data, bytes) or len(data) != ENTROPY_BYTES:
        raise SelectionError("Exactly 16 bytes are required for a 128-bit sample.")
    return int.from_bytes(data, byteorder="big", signed=False)


def acceptance_limit(item_count: int) -> int:
    n = validate_item_count(item_count)
    return (RANGE_MODULUS // n) * n


def map_accepted_sample(sample: int, item_count: int) -> int:
    n = validate_item_count(item_count)
    if isinstance(sample, bool) or not isinstance(sample, int):
        raise SelectionError("The sample must be an unsigned 128-bit integer.")
    if sample < 0 or sample >= RANGE_MODULUS:
        raise SelectionError("The sample is outside the unsigned 128-bit range.")
    if sample >= acceptance_limit(n):
        raise SelectionError("The sample is in the rejection region.")
    return (sample % n) + 1


def select_uniform(
    provider: EntropyProvider,
    item_count: int = DEFAULT_ITEM_COUNT,
    max_attempts: int = 8,
) -> SelectionRecord:
    """Select uniformly, acquiring a fresh provider block after every rejection.

    No local fallback exists. An unverified provider is refused before its
    transport is called, so a mock or fallback cannot be labeled as Qrypt output.
    """

    n = validate_item_count(item_count)
    if getattr(provider, "is_qrypt", False) is not True:
        raise SelectionError(
            "Selection aborted: the entropy provider is not classified as Qrypt. "
            "No fallback result will be reported."
        )
    if (
        isinstance(max_attempts, bool)
        or not isinstance(max_attempts, int)
        or not 1 <= max_attempts <= 64
    ):
        raise SelectionError("The rejection attempt limit must be an integer from 1 to 64.")

    limit = acceptance_limit(n)
    requested_at = datetime.now(timezone.utc)
    attempts: list[SelectionAttempt] = []
    total_received = 0
    total_consumed = 0
    total_discarded = 0

    for attempt_index in range(max_attempts):
        block = provider.fetch_block()
        if not isinstance(block, bytes):
            raise SelectionError("The entropy provider returned a non-byte response.")
        if len(block) < ENTROPY_BYTES:
            raise SelectionError("The entropy provider returned fewer than 16 bytes.")

        # Hosted cloud EaaS returns 1,024-byte blocks. Consume only the first
        # 16 bytes of each fresh block and account for every discarded byte.
        sample = bytes_to_uint128(block[:ENTROPY_BYTES])
        rejected = sample >= limit
        discarded = len(block) - ENTROPY_BYTES
        total_received += len(block)
        total_consumed += ENTROPY_BYTES
        total_discarded += discarded
        attempts.append(
            SelectionAttempt(
                total_bytes_received=len(block),
                bytes_consumed=ENTROPY_BYTES,
                bytes_discarded=discarded,
                rejected=rejected,
            )
        )

        if not rejected:
            return SelectionRecord(
                value=map_accepted_sample(sample, n),
                item_count=n,
                provider_name=provider.provider_name,
                interface_name=provider.interface_name,
                request_timestamp=requested_at,
                completed_timestamp=datetime.now(timezone.utc),
                total_bytes_received=total_received,
                bytes_consumed=total_consumed,
                bytes_discarded=total_discarded,
                entropy_bits=ENTROPY_BITS,
                algorithm=ALGORITHM,
                rejection_count=attempt_index,
                request_count=len(attempts),
                attempts=tuple(attempts),
                genuine_provider_output=True,
            )

    raise SelectionError(
        f"The rejection limit ({max_attempts}) was reached. No number was selected; "
        "please try again with fresh Qrypt entropy."
    )
