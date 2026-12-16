"""Zero-dependency typed HTTPS client for the Korzy API."""

from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from email.utils import parsedate_to_datetime
from typing import Any, Callable, Iterator, Literal, Mapping, Sequence

from ._generated import (
    DEFAULT_BASE_URL,
    AskResponse,
    AskStreamEvent,
    BatchItem,
    BatchResponse,
    LayersResponse,
    LookupResponse,
    NearOptions,
    ParcelOptions,
    Point,
    RecordResponse,
    SupportContext,
    SupportResponse,
    SupportType,
)
from .errors import KorzyError

RETRYABLE_STATUSES = frozenset({429, 500, 502, 503, 504})
SDK_USER_AGENT = "korzy-sdk-python/0.1.0"


def _parse_retry_after(value: str | None) -> float | None:
    if not value:
        return None
    trimmed = value.strip()
    try:
        seconds = float(trimmed)
        return seconds if seconds >= 0 else None
    except ValueError:
        pass
    try:
        dt = parsedate_to_datetime(trimmed)
        return max(0.0, dt.timestamp() - time.time())
    except (TypeError, ValueError):
        return None


def _normalize_detail(value: Any, fallback: str) -> str:
    if isinstance(value, str) and value.strip():
        return value
    if isinstance(value, list):
        return "; ".join(item if isinstance(item, str) else json.dumps(item) for item in value)
    if isinstance(value, dict):
        return json.dumps(value)
    return fallback


def _parse_sse_block(block: str) -> AskStreamEvent | None:
    event_name = ""
    data_lines: list[str] = []
    for raw_line in block.splitlines():
        if not raw_line or raw_line.startswith(":"):
            continue
        if ":" in raw_line:
            field, value = raw_line.split(":", 1)
            if value.startswith(" "):
                value = value[1:]
        else:
            field, value = raw_line, ""
        if field == "event":
            event_name = value
        elif field == "data":
            data_lines.append(value)
    if not event_name and not data_lines:
        return None
    raw_data = "\n".join(data_lines)
    parsed: dict[str, Any]
    if raw_data:
        try:
            loaded = json.loads(raw_data)
            parsed = loaded if isinstance(loaded, dict) else {"value": loaded}
        except json.JSONDecodeError:
            parsed = {"detail": raw_data}
    else:
        parsed = {}
    return {"event": event_name or "delta", "data": parsed}  # type: ignore[return-value]


class KorzyClient:
    """Typed client for the Korzy U.S. land, parcel, and infrastructure API.

    Sign up free (56 starter credits, no card): https://app.korzy.co/auth/signup
    Docs: https://korzy.co/docs/
    """

    def __init__(
        self,
        api_key: str | None = None,
        *,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = 30.0,
        max_retries: int = 2,
        retry_base_delay: float = 0.3,
        headers: Mapping[str, str] | None = None,
        opener: Callable[[urllib.request.Request, float], Any] | None = None,
        sleep: Callable[[float], None] | None = None,
    ) -> None:
        resolved_key = (api_key if api_key is not None else os.environ.get("KORZY_API_KEY", "")).strip()
        if not resolved_key:
            raise KorzyError(
                status=0,
                code="missing_api_key",
                detail=(
                    "Missing Korzy API key. Pass api_key=... or set the KORZY_API_KEY "
                    "environment variable. Create a key at https://app.korzy.co/account."
                ),
            )
        self._api_key = resolved_key
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout
        self._max_retries = max(0, max_retries)
        self._retry_base_delay = max(0.0, retry_base_delay)
        self._default_headers = dict(headers or {})
        self._opener = opener or (lambda req, t: urllib.request.urlopen(req, timeout=t))
        self._sleep = sleep or time.sleep

    def __enter__(self) -> KorzyClient:
        return self

    def __exit__(self, *_exc: object) -> None:
        return None

    def get_layers(self) -> LayersResponse:
        """GET /v1/layers — Free catalog of all 48 layers, parcel field groups, credits, and as-of dates."""
        return self._request_json("GET", "/v1/layers")

    def lookup(
        self,
        *,
        address: str | None = None,
        point: Point | None = None,
        at: Sequence[str] | Literal["*"] | None = None,
        near: Mapping[str, NearOptions] | None = None,
        parcel: ParcelOptions | None = None,
    ) -> LookupResponse:
        """POST /v1/lookup — Features containing a point (or on its parcel) and nearest features around it."""
        payload: dict[str, Any] = {}
        if address is not None:
            payload["address"] = address
        if point is not None:
            payload["point"] = point
        if at is not None:
            payload["at"] = at if isinstance(at, str) else list(at)
        if near is not None:
            payload["near"] = dict(near)
        if parcel is not None:
            payload["parcel"] = dict(parcel)
        return self._request_json("POST", "/v1/lookup", payload)

    def geocode(self, address: str) -> LookupResponse:
        """Convenience wrapper around POST /v1/lookup to geocode an address and return its parcels (1 credit)."""
        return self.lookup(address=address)

    def reverse_geocode(
        self,
        longitude: float,
        latitude: float,
        *,
        radius_km: float | None = None,
        limit: int | None = None,
    ) -> LookupResponse:
        """Convenience wrapper around POST /v1/lookup to reverse-geocode nearest addresses to a point."""
        opts: NearOptions = {}
        if radius_km is not None:
            opts["radius_km"] = radius_km
        if limit is not None:
            opts["limit"] = limit
        return self.lookup(point={"longitude": longitude, "latitude": latitude}, near={"addresses": opts})

    def batch(
        self,
        items: Sequence[BatchItem],
        *,
        at: Sequence[str] | Literal["*"] | None = None,
        near: Mapping[str, NearOptions] | None = None,
        parcel: ParcelOptions | None = None,
    ) -> BatchResponse:
        """POST /v1/batch — Same lookup for 1 to 25 addresses, points, or parcel korzy_ids."""
        payload: dict[str, Any] = {"items": [dict(item) for item in items]}
        if at is not None:
            payload["at"] = at if isinstance(at, str) else list(at)
        if near is not None:
            payload["near"] = dict(near)
        if parcel is not None:
            payload["parcel"] = dict(parcel)
        return self._request_json("POST", "/v1/batch", payload)

    def get_record(self, record_id: str) -> RecordResponse:
        """GET /v1/records/{id} — Full properties and WGS 84 GeoJSON geometry for one feature ID."""
        if not record_id or not record_id.strip():
            raise KorzyError(
                status=422,
                code="invalid_id",
                detail='record_id must be a non-empty string in "<layer>:<record id>" format.',
            )
        encoded = urllib.parse.quote(record_id, safe="")
        return self._request_json("GET", f"/v1/records/{encoded}")

    def ask(
        self,
        question: str,
        *,
        address: str | None = None,
        point: Point | None = None,
    ) -> AskResponse:
        """POST /v1/ask — Cited natural-language answer about one address or point (10 credits)."""
        payload: dict[str, Any] = {"question": question}
        if address is not None:
            payload["address"] = address
        if point is not None:
            payload["point"] = point
        return self._request_json("POST", "/v1/ask", payload)

    def ask_stream(
        self,
        question: str,
        *,
        address: str | None = None,
        point: Point | None = None,
    ) -> Iterator[AskStreamEvent]:
        """POST /v1/ask/stream — Yields start, step, delta, done, and error SSE events."""
        payload: dict[str, Any] = {"question": question}
        if address is not None:
            payload["address"] = address
        if point is not None:
            payload["point"] = point
        response = self._open("POST", "/v1/ask/stream", payload, accept="text/event-stream")
        try:
            buffer_lines: list[str] = []
            for raw_line in response:
                line = raw_line.decode("utf-8", errors="replace").rstrip("\r\n")
                if line == "":
                    if buffer_lines:
                        event = _parse_sse_block("\n".join(buffer_lines))
                        buffer_lines.clear()
                        if event is not None:
                            yield event
                else:
                    buffer_lines.append(line)
            if buffer_lines:
                event = _parse_sse_block("\n".join(buffer_lines))
                if event is not None:
                    yield event
        finally:
            close_fn = getattr(response, "close", None)
            if callable(close_fn):
                close_fn()

    def submit_support(
        self,
        type: SupportType,
        message: str,
        *,
        context: SupportContext | None = None,
    ) -> SupportResponse:
        """POST /v1/support — Report missing/wrong data, request a feature, or report a bug (Free)."""
        payload: dict[str, Any] = {"type": type, "message": message}
        if context is not None:
            payload["context"] = dict(context)
        return self._request_json("POST", "/v1/support", payload)

    def _request_json(self, method: str, path: str, body: dict[str, Any] | None = None) -> Any:
        response = self._open(method, path, body, accept="application/json")
        try:
            raw = response.read()
            return json.loads(raw.decode("utf-8"))
        finally:
            close_fn = getattr(response, "close", None)
            if callable(close_fn):
                close_fn()

    def _open(
        self,
        method: str,
        path: str,
        body: dict[str, Any] | None,
        *,
        accept: str,
    ) -> Any:
        url = f"{self._base_url}{path}"
        headers = {
            "Accept": accept,
            "Authorization": f"Bearer {self._api_key}",
            "User-Agent": SDK_USER_AGENT,
            **self._default_headers,
        }
        data: bytes | None = None
        if body is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(body).encode("utf-8")

        attempt = 0
        while True:
            req = urllib.request.Request(url, data=data, headers=headers, method=method)
            try:
                return self._opener(req, self._timeout)
            except urllib.error.HTTPError as exc:
                error = self._build_http_error(exc)
                can_retry = (
                    attempt < self._max_retries
                    and error.status in RETRYABLE_STATUSES
                    and not (error.status == 429 and error.resets_at)
                )
                if not can_retry:
                    raise error from exc
                delay = (
                    min(error.retry_after, 30.0)
                    if error.retry_after is not None
                    else self._retry_base_delay * (2**attempt)
                )
                self._sleep(delay)
                attempt += 1
            except urllib.error.URLError:
                if attempt >= self._max_retries:
                    raise
                self._sleep(self._retry_base_delay * (2**attempt))
                attempt += 1

    @staticmethod
    def _build_http_error(exc: urllib.error.HTTPError) -> KorzyError:
        headers = exc.headers or {}
        request_id = headers.get("x-request-id") or headers.get("X-Request-Id")
        retry_after = _parse_retry_after(headers.get("retry-after") or headers.get("Retry-After"))
        raw_text = ""
        try:
            raw_bytes = exc.read()
            raw_text = raw_bytes.decode("utf-8", errors="replace") if raw_bytes else ""
        except Exception:
            raw_text = ""
        parsed: Any = None
        if raw_text:
            try:
                parsed = json.loads(raw_text)
            except json.JSONDecodeError:
                parsed = raw_text
        obj = parsed if isinstance(parsed, dict) else {}
        detail = _normalize_detail(obj.get("detail"), raw_text or exc.reason or f"HTTP {exc.code}")
        code = obj.get("code") if isinstance(obj.get("code"), str) else None
        resets_at = obj.get("resets_at") if isinstance(obj.get("resets_at"), str) else None
        if not request_id and isinstance(obj.get("request_id"), str):
            request_id = obj["request_id"]
        return KorzyError(
            status=int(exc.code),
            detail=detail,
            code=code,
            request_id=request_id,
            retry_after=retry_after,
            resets_at=resets_at,
            body=parsed,
        )
