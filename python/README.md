# Korzy Python SDK

Zero-dependency typed Python client (`>=3.10`) for the [Korzy API](https://korzy.co/docs/), with types and layer constants generated directly from [`openapi/openapi.json`](../openapi/openapi.json).

- Pure standard library (`urllib.request`) — zero external runtime dependencies
- Covers every `/v1` route (`get_layers`, `lookup`, `batch`, `get_record`, `ask`, `ask_stream`, `submit_support`) plus `geocode` and `reverse_geocode`
- Typed `KorzyError` with `status`, `code`, `detail`, `request_id`, `retry_after`, and `resets_at`
- Automatic retries with exponential backoff and `Retry-After` handling on transient `429`/`5xx` errors

## Setup

```bash
cd python
pip install -e .
python3 -m unittest discover -s tests -v
```

Set your API key (sign up free for 56 starter credits, no card required, at [app.korzy.co/auth/signup](https://app.korzy.co/auth/signup)):

```bash
export KORZY_API_KEY="korzy_..."
```

## Usage

```python
from korzy import KorzyClient

with KorzyClient() as client:  # reads KORZY_API_KEY from env
    # Free catalog of all 48 layers and as-of dates
    catalog = client.get_layers()

    # Parcel, zoning, flood zone, and nearby substations
    site = client.lookup(
        address="714 Mordecai Towne Pl, Raleigh, NC",
        at=["parcel", "zoning", "flood_zone", "water_service"],
        near={"substations": {"radius_km": 15, "limit": 3}},
    )

    # Full GeoJSON geometry for any returned feature ID
    parcels = site.get("at", {}).get("parcel", [])
    if parcels and "id" in parcels[0]:
        full_parcel = client.get_record(parcels[0]["id"])
        print(full_parcel.get("geometry"))
```
