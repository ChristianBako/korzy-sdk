# Korzy TypeScript SDK

Zero-dependency TypeScript client for the [Korzy API](https://korzy.co/docs/), with types generated directly from [`openapi/openapi.json`](../openapi/openapi.json).

- Uses native `fetch` (Node 20+, Cloudflare Workers, Deno, Bun, modern browsers)
- Covers every `/v1` route (`getLayers`, `lookup`, `batch`, `getRecord`, `ask`, `askStream`, `submitSupport`) plus `geocode` and `reverseGeocode`
- Typed `KorzyError` with `status`, `code`, `detail`, `requestId`, `retryAfterSeconds`, and `resetsAt`
- Automatic retries with exponential backoff and `Retry-After` handling on transient `429`/`5xx` errors

## Setup

```bash
cd typescript
npm install
npm run check
```

Set your API key (sign up free for 56 starter credits, no card required, at [app.korzy.co/auth/signup](https://app.korzy.co/auth/signup)):

```bash
export KORZY_API_KEY="korzy_..."
```

## Usage

```ts
import { KorzyClient } from '@korzy/sdk';

const korzy = new KorzyClient(); // reads KORZY_API_KEY from env

// Free catalog of all 48 layers and as-of dates
const catalog = await korzy.getLayers();

// Parcel, zoning, flood zone, and nearby substations
const site = await korzy.lookup({
  address: '714 Mordecai Towne Pl, Raleigh, NC',
  at: ['parcel', 'zoning', 'flood_zone', 'water_service'],
  near: {
    substations: { radius_km: 15, limit: 3 },
  },
});

// Full GeoJSON geometry for any returned feature ID
const parcelId = site.at.parcel?.[0]?.id;
if (parcelId) {
  const fullParcel = await korzy.getRecord(parcelId);
  console.log(fullParcel.geometry);
}
```

## Regenerating Types from OpenAPI

```bash
node ../scripts/generate.mjs
# Or sync the latest spec from https://korzy.co/openapi.json first:
node ../scripts/generate.mjs --sync
```
