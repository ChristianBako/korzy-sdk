from __future__ import annotations

import io
import json
import os
import unittest
import urllib.error
import urllib.request
from email.message import Message

from korzy import (
    BATCH_MAX_ITEMS,
    FACILITY_KINDS,
    LAYER_CREDITS,
    LAYER_IDS,
    PARCEL_FIELD_GROUPS,
    KorzyClient,
    KorzyError,
)


class _FakeResponse:
    def __init__(self, body: bytes, status: int = 200) -> None:
        self._buf = io.BytesIO(body)
        self.status = status

    def read(self) -> bytes:
        return self._buf.read()

    def __iter__(self):
        return iter(self._buf)

    def close(self) -> None:
        self._buf.close()


def _http_error(url: str, status: int, body: dict, headers: dict[str, str] | None = None) -> urllib.error.HTTPError:
    msg = Message()
    msg["Content-Type"] = "application/json"
    for k, v in (headers or {}).items():
        msg[k] = v
    raw = json.dumps(body).encode("utf-8")
    return urllib.error.HTTPError(url, status, "Error", msg, io.BytesIO(raw))


class KorzyClientTests(unittest.TestCase):
    def test_generated_metadata(self) -> None:
        self.assertEqual(len(LAYER_IDS), 48)
        self.assertEqual(LAYER_CREDITS["parcel"], 0)
        self.assertEqual(LAYER_CREDITS["flood_zone"], 1)
        self.assertEqual(BATCH_MAX_ITEMS, 25)
        self.assertIn("owner", PARCEL_FIELD_GROUPS)
        self.assertEqual(FACILITY_KINDS["petroleum_facilities"], ("refinery", "terminal"))
        self.assertIn("lng_terminal", FACILITY_KINDS["natural_gas_facilities"])

    def test_env_api_key_and_missing_key_error(self) -> None:
        prev = os.environ.pop("KORZY_API_KEY", None)
        try:
            with self.assertRaises(KorzyError) as ctx:
                KorzyClient()
            self.assertEqual(ctx.exception.code, "missing_api_key")

            os.environ["KORZY_API_KEY"] = "korzy_py_env_key"

            def fake_opener(req: urllib.request.Request, _timeout: float) -> _FakeResponse:
                self.assertEqual(req.get_header("Authorization"), "Bearer korzy_py_env_key")
                return _FakeResponse(json.dumps({"lookup": {"batch_max_items": 25}, "layers": []}).encode("utf-8"))

            client = KorzyClient(opener=fake_opener)
            res = client.get_layers()
            self.assertEqual(res["lookup"]["batch_max_items"], 25)
        finally:
            if prev is None:
                os.environ.pop("KORZY_API_KEY", None)
            else:
                os.environ["KORZY_API_KEY"] = prev

    def test_all_endpoints_and_helpers(self) -> None:
        seen: list[tuple[str, str, dict | None]] = []

        def fake_opener(req: urllib.request.Request, _timeout: float) -> _FakeResponse:
            body = json.loads(req.data.decode("utf-8")) if req.data else None
            seen.append((req.get_method(), req.full_url, body))

            if req.full_url.endswith("/v1/lookup"):
                return _FakeResponse(
                    json.dumps(
                        {
                            "point": {"longitude": -78.627, "latitude": 35.7999},
                            "at": {"parcel": [{"id": "parcel:37183-abc", "name": "714 MORDECAI TOWNE PL", "props": {}, "as_of": "2026-11-16"}]},
                            "near": {},
                            "coverage": {},
                            "credits": {"charged": 2, "refunded": 0},
                            "request_id": "req-lookup",
                        }
                    ).encode("utf-8")
                )
            if req.full_url.endswith("/v1/batch"):
                return _FakeResponse(
                    json.dumps(
                        {
                            "results": [{"point": {"longitude": -78.627, "latitude": 35.7999}}],
                            "credits": {"charged": 2, "refunded": 0},
                            "request_id": "req-batch",
                        }
                    ).encode("utf-8")
                )
            if "/v1/records/" in req.full_url:
                self.assertTrue(req.full_url.endswith("/v1/records/parcel%3A37183-abc"), req.full_url)
                return _FakeResponse(
                    json.dumps(
                        {
                            "id": "parcel:37183-abc",
                            "name": "714 MORDECAI TOWNE PL",
                            "props": {"taxacres": 0.03},
                            "geometry": {"type": "Polygon", "coordinates": []},
                            "as_of": "2026-11-16",
                            "credits": {"charged": 1, "refunded": 0},
                            "request_id": "req-record",
                        }
                    ).encode("utf-8")
                )
            if req.full_url.endswith("/v1/ask"):
                return _FakeResponse(
                    json.dumps(
                        {
                            "answer": "Public water is available [c1].",
                            "citations": [{"ref": "c1", "id": "water_service:water:29943"}],
                            "model": "gpt-5.4-mini",
                            "usage": {},
                            "credits": 10,
                            "request_id": "req-ask",
                        }
                    ).encode("utf-8")
                )
            if req.full_url.endswith("/v1/support"):
                return _FakeResponse(
                    json.dumps(
                        {
                            "ticket_id": "tkt-1",
                            "status": "open",
                            "created_at": "2026-12-16T00:00:00Z",
                            "credits": {"charged": 0, "refunded": 0},
                            "request_id": "req-support",
                        }
                    ).encode("utf-8"),
                    status=201,
                )
            raise AssertionError(f"Unexpected URL: {req.full_url}")

        with KorzyClient(api_key="korzy_test", opener=fake_opener) as client:
            lookup = client.lookup(
                address="714 Mordecai Towne Pl, Raleigh, NC",
                at=["parcel", "flood_zone"],
                near={"substations": {"radius_km": 10, "limit": 3}},
            )
            self.assertEqual(lookup["request_id"], "req-lookup")

            client.geocode("1600 Glenarm Pl, Denver, CO 80202")
            client.reverse_geocode(-104.9895, 39.7475, limit=2)

            batch = client.batch(
                items=[{"address": "714 Mordecai Towne Pl, Raleigh, NC"}, {"korzy_id": "37183-abc"}],
                at=["parcel", "zoning"],
            )
            self.assertEqual(len(batch["results"]), 1)

            rec = client.get_record("parcel:37183-abc")
            self.assertEqual(rec["id"], "parcel:37183-abc")

            ask = client.ask("Water service?", address="714 Mordecai Towne Pl, Raleigh, NC")
            self.assertEqual(ask["credits"], 10)

            ticket = client.submit_support("data", "Missing parcel record", context={"request_id": "req-lookup"})
            self.assertEqual(ticket["ticket_id"], "tkt-1")

        self.assertEqual(len(seen), 7)
        self.assertEqual(seen[1][2], {"address": "1600 Glenarm Pl, Denver, CO 80202"})
        self.assertEqual(
            seen[2][2],
            {"point": {"longitude": -104.9895, "latitude": 39.7475}, "near": {"addresses": {"limit": 2}}},
        )

    def test_ask_stream_parses_sse(self) -> None:
        payload = (
            'event: start\ndata: {"request_id":"req-1","model":"gpt-5.4-mini"}\n\n'
            'event: delta\ndata: {"text":"Zone X"}\n\n'
            'event: done\ndata: {"answer":"Zone X","citations":[],"model":"gpt-5.4-mini","usage":{},"credits":10,"request_id":"req-1"}\n\n'
        ).encode("utf-8")

        client = KorzyClient(api_key="korzy_test", opener=lambda _req, _t: _FakeResponse(payload))
        events = list(client.ask_stream("Flood zone?", address="1600 Glenarm Pl, Denver, CO"))
        self.assertEqual([e["event"] for e in events], ["start", "delta", "done"])
        self.assertEqual(events[2]["data"]["credits"], 10)

    def test_retries_and_errors(self) -> None:
        attempts = 0
        sleeps: list[float] = []

        def flaky_opener(req: urllib.request.Request, _timeout: float) -> _FakeResponse:
            nonlocal attempts
            attempts += 1
            if attempts == 1:
                raise _http_error(req.full_url, 429, {"detail": "Too fast", "code": "rate_limited"}, {"Retry-After": "1.5"})
            if attempts == 2:
                raise _http_error(req.full_url, 503, {"detail": "Temporary outage"})
            return _FakeResponse(json.dumps({"point": {"longitude": -77.4, "latitude": 39.0}, "at": {}, "near": {}, "coverage": {}, "credits": {"charged": 1, "refunded": 0}, "request_id": "req-ok"}).encode("utf-8"))

        client = KorzyClient(
            api_key="korzy_test",
            max_retries=2,
            retry_base_delay=0.05,
            opener=flaky_opener,
            sleep=sleeps.append,
        )
        res = client.lookup(point={"longitude": -77.4, "latitude": 39.0})
        self.assertEqual(res["request_id"], "req-ok")
        self.assertEqual(attempts, 3)
        self.assertEqual(sleeps, [1.5, 0.1])

        # Monthly credit exhaustion (resets_at present) must not retry.
        quota_calls = 0

        def quota_opener(req: urllib.request.Request, _timeout: float) -> _FakeResponse:
            nonlocal quota_calls
            quota_calls += 1
            raise _http_error(
                req.full_url,
                429,
                {"detail": "Monthly credits reached", "resets_at": "2027-01-01T00:00:00Z"},
                {"x-request-id": "req-429"},
            )

        quota_client = KorzyClient(api_key="korzy_test", max_retries=2, opener=quota_opener, sleep=lambda _: None)
        with self.assertRaises(KorzyError) as ctx:
            quota_client.lookup(address="1600 Glenarm Pl, Denver, CO")
        self.assertTrue(ctx.exception.is_rate_limit)
        self.assertEqual(ctx.exception.resets_at, "2027-01-01T00:00:00Z")
        self.assertEqual(ctx.exception.request_id, "req-429")
        self.assertEqual(quota_calls, 1)


if __name__ == "__main__":
    unittest.main()
