"""Clients for Qrypt's two distinct, officially documented HTTP interfaces.

Cloud EaaS: GET /api/v1/quantum-entropy?size=1 with Bearer authentication;
returns one Base64-encoded 1,024-byte block in ``random``.

Quantum Entropy Appliance: POST /api/v1/entropy with block_size=16 and
block_count=1; returns one exact Base64-encoded 16-byte block in ``entropy``.
The published appliance schema defines no authentication header.
"""

from __future__ import annotations

import base64
import binascii
from collections.abc import Callable, Mapping
import os
from typing import Any
from urllib.parse import urlsplit

import requests

from .selection import ENTROPY_BYTES

CLOUD_BLOCK_BYTES = 1024
DEFAULT_CLOUD_ENDPOINT = "https://api-eus.qrypt.com/api/v1/quantum-entropy"


class QryptError(RuntimeError):
    """A sanitized provider or configuration error safe to show in the UI."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.status_code = status_code


def _validate_endpoint(raw: str, kind: str) -> str:
    try:
        parsed = urlsplit(raw)
        # Accessing port validates malformed port values.
        _ = parsed.port
    except ValueError as exc:
        raise QryptError("The configured Qrypt endpoint is not a valid URL.", 503) from exc
    local_appliance_http = kind == "appliance" and parsed.scheme == "http"
    if parsed.scheme != "https" and not local_appliance_http:
        raise QryptError(
            "Qrypt cloud requests require HTTPS. Appliance HTTP is permitted only "
            "for on-premises deployments.",
            503,
        )
    if not parsed.hostname or parsed.username or parsed.password or parsed.fragment:
        raise QryptError(
            "The Qrypt endpoint must be absolute and contain no embedded credentials or fragment.",
            503,
        )
    return raw


def _timeout(timeout_ms: int) -> tuple[float, float]:
    if isinstance(timeout_ms, bool) or not isinstance(timeout_ms, int) or not 1000 <= timeout_ms <= 30000:
        raise QryptError("QRYPT_TIMEOUT_MS must be an integer from 1000 to 30000.", 503)
    read_seconds = timeout_ms / 1000
    return (min(3.05, read_seconds), read_seconds)


def decode_base64_strict(value: str) -> bytes:
    if not isinstance(value, str) or not value or len(value) % 4:
        raise QryptError("Qrypt returned malformed Base64 entropy.")
    try:
        decoded = base64.b64decode(value.encode("ascii"), validate=True)
    except (UnicodeEncodeError, binascii.Error, ValueError) as exc:
        raise QryptError("Qrypt returned malformed Base64 entropy.") from exc
    if base64.b64encode(decoded).decode("ascii") != value:
        raise QryptError("Qrypt returned non-canonical Base64 entropy.")
    return decoded


def _json_object(response: requests.Response) -> dict[str, Any]:
    try:
        body = response.json()
    except (ValueError, requests.JSONDecodeError) as exc:
        raise QryptError("Qrypt returned a response that was not valid JSON.") from exc
    if not isinstance(body, dict):
        raise QryptError("Qrypt returned an invalid response schema.")
    return body


def _throw_for_status(response: requests.Response, kind: str) -> None:
    status = response.status_code
    if status == 200:
        return
    service = "Qrypt cloud EaaS" if kind == "cloud" else "The Qrypt appliance"
    messages = {
        400: f"{service} rejected the request format (400). Check the configured interface and endpoint.",
        401: f"{service} rejected the credentials (401). Check the configured access token.",
        403: f"{service} reported that the account entropy allotment has been reached (403).",
        429: f"{service} rate limit was reached (429). Wait a moment before retrying.",
        500: f"{service} encountered an internal error (500). No local fallback was used.",
        503: f"{service} entropy supply is temporarily unavailable (503). Please retry shortly.",
    }
    message = messages.get(
        status,
        f"{service} returned HTTP {status}. No local fallback was used.",
    )
    mapped_status = 401 if status == 401 else 403 if status == 403 else 502
    raise QryptError(message, mapped_status)


class CloudQryptProvider:
    provider_name = "Qrypt Entropy-as-a-Service"
    interface_name = "Hosted cloud EaaS REST API"
    is_qrypt = True

    def __init__(
        self,
        token: str,
        endpoint: str = DEFAULT_CLOUD_ENDPOINT,
        timeout_ms: int = 12000,
        get_func: Callable[..., requests.Response] | None = None,
    ) -> None:
        if not token or not token.strip():
            raise QryptError("A Qrypt cloud access token is required.", 503)
        self._token = token.strip()
        self._endpoint = _validate_endpoint(endpoint, "cloud")
        self._timeout = _timeout(timeout_ms)
        self._get = get_func or requests.get

    def fetch_block(self) -> bytes:
        try:
            response = self._get(
                self._endpoint,
                params={"size": 1},
                headers={
                    "Accept": "application/json",
                    "Authorization": f"Bearer {self._token}",
                },
                timeout=self._timeout,
            )
        except requests.RequestException as exc:
            raise QryptError(
                "The Qrypt cloud request failed or timed out. Check your network "
                "and try again. No local fallback was used."
            ) from exc
        _throw_for_status(response, "cloud")
        body = _json_object(response)
        random_blocks = body.get("random")
        size = body.get("size")
        if (
            type(size) is not int
            or size != 1
            or not isinstance(random_blocks, list)
            or len(random_blocks) != 1
            or not isinstance(random_blocks[0], str)
        ):
            raise QryptError(
                "Qrypt cloud must return size: 1 and exactly one Base64 string in random."
            )
        block = decode_base64_strict(random_blocks[0])
        if len(block) != CLOUD_BLOCK_BYTES:
            raise QryptError(
                f"Qrypt cloud returned {len(block)} bytes; exactly {CLOUD_BLOCK_BYTES} were expected."
            )
        return block


class ApplianceQryptProvider:
    provider_name = "Qrypt Quantum Entropy Appliance"
    interface_name = "Quantum Entropy Appliance API"
    is_qrypt = True

    def __init__(
        self,
        endpoint: str,
        timeout_ms: int = 12000,
        post_func: Callable[..., requests.Response] | None = None,
    ) -> None:
        if not endpoint or not endpoint.strip():
            raise QryptError("QRYPT_APPLIANCE_URL is required for the appliance interface.", 503)
        self._endpoint = _validate_endpoint(endpoint.strip(), "appliance")
        self._timeout = _timeout(timeout_ms)
        self._post = post_func or requests.post

    def fetch_block(self) -> bytes:
        try:
            response = self._post(
                self._endpoint,
                json={"block_size": ENTROPY_BYTES, "block_count": 1},
                headers={"Accept": "application/json"},
                timeout=self._timeout,
            )
        except requests.RequestException as exc:
            raise QryptError(
                "The Qrypt appliance request failed or timed out. Check the appliance "
                "connection and try again. No local fallback was used."
            ) from exc
        _throw_for_status(response, "appliance")
        body = _json_object(response)
        blocks = body.get("entropy")
        if (
            not isinstance(blocks, list)
            or len(blocks) != 1
            or not isinstance(blocks[0], str)
        ):
            raise QryptError(
                "The Qrypt appliance must return exactly one Base64 string in entropy."
            )
        if "extensions" in body and not isinstance(body["extensions"], list):
            raise QryptError("The Qrypt appliance returned an invalid extensions field.")
        block = decode_base64_strict(blocks[0])
        if len(block) != ENTROPY_BYTES:
            raise QryptError(
                f"The Qrypt appliance returned {len(block)} bytes; exactly {ENTROPY_BYTES} were expected."
            )
        return block


def create_provider_from_env(
    env: Mapping[str, str] | None = None,
    *,
    get_func: Callable[..., requests.Response] | None = None,
    post_func: Callable[..., requests.Response] | None = None,
) -> CloudQryptProvider | ApplianceQryptProvider:
    values = os.environ if env is None else env
    kind = values.get("QRYPT_INTERFACE", "cloud").strip().lower()
    if kind not in ("cloud", "appliance"):
        raise QryptError("QRYPT_INTERFACE must be either 'cloud' or 'appliance'.", 503)
    try:
        timeout_ms = int(values.get("QRYPT_TIMEOUT_MS", "12000"))
    except ValueError as exc:
        raise QryptError("QRYPT_TIMEOUT_MS must be an integer from 1000 to 30000.", 503) from exc

    if kind == "cloud":
        token = values.get("QRYPT_EAAS_TOKEN", "").strip()
        if not token:
            raise QryptError(
                "Qrypt is not configured. Add QRYPT_EAAS_TOKEN to your local .env "
                "file, then restart the application.",
                503,
            )
        return CloudQryptProvider(
            token,
            values.get("QRYPT_CLOUD_URL", DEFAULT_CLOUD_ENDPOINT).strip(),
            timeout_ms,
            get_func,
        )

    endpoint = values.get("QRYPT_APPLIANCE_URL", "").strip()
    if not endpoint:
        raise QryptError("QRYPT_APPLIANCE_URL is required when QRYPT_INTERFACE=appliance.", 503)
    # No Authorization header is invented for the appliance's published schema.
    return ApplianceQryptProvider(endpoint, timeout_ms, post_func)
