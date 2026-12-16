"""Error types for the Korzy Python SDK."""

from __future__ import annotations

from typing import Any


class KorzyError(Exception):
    """Raised when the Korzy API returns an error or client configuration is invalid."""

    def __init__(
        self,
        *,
        status: int,
        detail: str,
        code: str | None = None,
        request_id: str | None = None,
        retry_after: float | None = None,
        resets_at: str | None = None,
        body: Any = None,
    ) -> None:
        prefix = f"Korzy API error {status} ({code})" if code else f"Korzy API error {status}"
        super().__init__(f"{prefix}: {detail}")
        self.status = status
        self.detail = detail
        self.code = code
        self.request_id = request_id
        self.retry_after = retry_after
        self.resets_at = resets_at
        self.body = body

    @property
    def is_auth_error(self) -> bool:
        return self.status in (401, 403)

    @property
    def is_rate_limit(self) -> bool:
        return self.status == 429

    @property
    def is_payment_required(self) -> bool:
        return self.status == 402
