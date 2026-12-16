<p align="center">
  <strong><a href="#quickstart">Quickstart</a></strong> &nbsp;|&nbsp;
  <a href="#typescript-sdk">TypeScript SDK</a> &nbsp;|&nbsp;
  <a href="#python-sdk">Python SDK</a> &nbsp;|&nbsp;
  <strong><a href="mcp-examples/README.md">MCP Examples</a></strong> &nbsp;|&nbsp;
  <a href="#48-datasets">48 Datasets</a> &nbsp;|&nbsp;
  <a href="#openapi-spec">OpenAPI Spec</a>
</p>

# Korzy SDK & MCP Examples

Official zero-dependency **TypeScript & Python starter SDKs** and **MCP server examples** for [Korzy](https://korzy.co) — the U.S. parcel data API, property data API, zoning API, FEMA flood zone API, and hosted GIS MCP server (**161M+ U.S. parcels across 48 spatial layers**, every record returned with explicit source provenance and `as_of` dates).

Built for real estate, energy, land-development, and data-center teams — and for developers building geospatial AI agents who want a transparent, self-serve alternative to legacy enterprise providers like Regrid, ATTOM, and LightBox.

- **Free starter tier:** **56 starter credits**, no credit card required -> [Sign up at app.korzy.co/auth/signup](https://app.korzy.co/auth/signup)
- **REST API base URL:** `https://api.korzy.co/v1` ([OpenAPI 3.1 spec](openapi/openapi.json) · [live spec](https://korzy.co/openapi.json))
- **Hosted Remote MCP Server:** `https://api.korzy.co/mcp` ([MCP docs](https://korzy.co/docs/mcp/) · [MCP Examples](mcp-examples/README.md))
- **Agent Research Plugin (Claude Code, Codex, Hermes):** [ChristianBako/korzy-plugin](https://github.com/ChristianBako/korzy-plugin)
- **API & Provider Comparisons:** [korzy.co/compare/](https://korzy.co/compare/)

---

## Quickstart

Every Korzy lookup answers two spatial questions for a U.S. street address or WGS 84 coordinate pair:

- **`at`** — layers whose features contain the point (or, when `parcel` is requested, overlap the **entire parcel boundary** with exact `overlap.acres` and `overlap.share`)
- **`near`** — nearest infrastructure, hazard, or market features within a radius, ordered by exact `distance_km`

Every response includes explicit **`as_of` dates**, record IDs (`<layer>:<record id>`), a **`coverage`** object separating confirmed empty national layers from unmapped (`unknown`) or refunded (`not_covered` / `unavailable`) layers, and exact **`credits`** (`charged`, `refunded`).

### 1. Get an API Key (or Connect via OAuth in MCP)

Create a free account (56 starter credits, no card) at [app.korzy.co/auth/signup](https://app.korzy.co/auth/signup), copy your API key from [app.korzy.co/account](https://app.korzy.co/account), and export it:

```bash
export KORZY_API_KEY="korzy_..."
```

### 2. Try a Lookup in 10 Seconds (`curl`)

```bash
curl -sS https://api.korzy.co/v1/lookup \
  -H "Authorization: Bearer $KORZY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "address": "714 Mordecai Towne Pl, Raleigh, NC",
    "at": ["parcel", "zoning", "flood_zone", "water_service", "sewer_service"],
    "near": {
      "substations": { "radius_km": 15, "limit": 3 }
    }
  }'
```

---

## TypeScript SDK

Zero runtime dependencies (native `fetch`, Node 20+, Cloudflare Workers, Deno, Bun), typed directly from [`openapi/openapi.json`](openapi/openapi.json) with automatic retries, `Retry-After` handling, typed `KorzyError`, and SSE streaming for `/v1/ask/stream`.

See full docs in [`typescript/README.md`](typescript/README.md) and runnable scripts in [`typescript/examples/`](typescript/examples/).

```ts
import { KorzyClient } from '@korzy/sdk';

const korzy = new KorzyClient(); // reads KORZY_API_KEY from process.env

// 1. Free layer catalog (0 credits)
const catalog = await korzy.getLayers();

// 2. Parcel + zoning + FEMA flood zone + nearby substations
const site = await korzy.lookup({
  address: '714 Mordecai Towne Pl, Raleigh, NC',
  at: ['parcel', 'zoning', 'flood_zone', 'water_service', 'sewer_service'],
  near: {
    substations: { radius_km: 15, limit: 3 },
    transmission_lines: { radius_km: 15, limit: 3 },
  },
  parcel: {
    include: ['shape', 'terrain'], // shape: free, terrain: +2 credits
  },
});

// 3. Batch up to 25 addresses, points, or korzy_ids
const screened = await korzy.batch({
  items: [
    { address: '714 Mordecai Towne Pl, Raleigh, NC' },
    { point: { longitude: -77.4874, latitude: 39.0438 } },
  ],
  at: ['parcel', 'county', 'zoning', 'flood_zone'],
  near: { datacenters: { radius_km: 15, limit: 5 } },
});

// 4. Fetch full GeoJSON geometry for any returned item ID (1 credit)
const parcelId = site.at.parcel?.[0]?.id;
if (parcelId) {
  const full = await korzy.getRecord(parcelId);
  console.log(full.geometry);
}

// 5. Stream a cited natural-language answer (10 credits)
for await (const event of korzy.askStream({
  address: '2304 Hillsborough St, Raleigh, NC',
  question: 'Does this property have public water and sewer, and are there cleanup sites nearby?',
})) {
  if (event.event === 'delta') process.stdout.write(event.data.text);
}
```

**Local check:**

```bash
cd typescript && npm install && npm run check
```

---

## Python SDK

Zero runtime dependencies (Python `>=3.10`, stdlib `urllib.request`), `TypedDict` and `Literal` layer types generated directly from [`openapi/openapi.json`](openapi/openapi.json), retries honoring `Retry-After`, and SSE streaming.

See full docs in [`python/README.md`](python/README.md) and runnable scripts in [`python/examples/`](python/examples/).

```python
from korzy import KorzyClient

with KorzyClient() as client:  # reads KORZY_API_KEY from env
    # 1. Free layer catalog (0 credits)
    catalog = client.get_layers()

    # 2. Parcel + zoning + FEMA flood zone + nearby substations
    site = client.lookup(
        address="714 Mordecai Towne Pl, Raleigh, NC",
        at=["parcel", "zoning", "flood_zone", "water_service", "sewer_service"],
        near={"substations": {"radius_km": 15, "limit": 3}},
    )

    # 3. Batch up to 25 addresses, points, or korzy_ids
    batch = client.batch(
        items=[
            {"address": "714 Mordecai Towne Pl, Raleigh, NC"},
            {"point": {"longitude": -77.4874, "latitude": 39.0438}},
        ],
        at=["parcel", "county", "zoning", "flood_zone"],
        near={"datacenters": {"radius_km": 15, "limit": 5}},
    )

    # 4. Full GeoJSON geometry for any returned item ID (1 credit)
    parcels = site.get("at", {}).get("parcel", [])
    if parcels and "id" in parcels[0]:
        full = client.get_record(parcels[0]["id"])
        print(full.get("geometry"))
```

**Local check:**

```bash
cd python && python3 -m unittest discover -s tests -v
```

---

## MCP Examples

> **Open the full MCP hub -> [`mcp-examples/README.md`](mcp-examples/README.md)**

Korzy ships a hosted **Streamable HTTP MCP server** at `https://api.korzy.co/mcp` — no local binaries, API proxies, or GIS databases to maintain. Connect with OAuth (auto-creates a free 56-credit account) or a bearer token (`mcp:read` scope).

### Connect in Seconds

- **Claude Code (OAuth):**
  ```bash
  claude mcp add --transport http korzy https://api.korzy.co/mcp
  ```
- **Claude.ai / Claude Desktop:** Install the published [Korzy Claude plugin](https://claude.ai/plugins/id/plugin_01V1BHARKKUpTCa1WgT9js4s) or add Custom Connector `https://api.korzy.co/mcp` ([`configs/claude-desktop.json`](mcp-examples/configs/claude-desktop.json)).
- **ChatGPT:** Open [chatgpt.com/plugins](https://chatgpt.com/plugins) -> add custom MCP server `https://api.korzy.co/mcp`.
- **Cursor & VS Code:** One-click links on [korzy.co/docs/mcp/#cursor](https://korzy.co/docs/mcp/#cursor), or drop in [`configs/cursor.mcp.json`](mcp-examples/configs/cursor.mcp.json) / [`configs/vscode.mcp.json`](mcp-examples/configs/vscode.mcp.json).
- **OpenAI Codex:** `codex mcp add korzy --url https://api.korzy.co/mcp --bearer-token-env-var KORZY_API_KEY` ([`configs/codex.sh`](mcp-examples/configs/codex.sh)).
- **Hermes:** Merge [`configs/hermes.yaml`](mcp-examples/configs/hermes.yaml) into `~/.hermes/config.yaml`.
- **n8n:** Import [`configs/n8n-mcp-workflow.json`](mcp-examples/configs/n8n-mcp-workflow.json).
- **Parcel Research Skill Plugin (Claude Code, Codex, Hermes):** [`ChristianBako/korzy-plugin`](https://github.com/ChristianBako/korzy-plugin).

### Domain Workflow Recipes

| # | Recipe | Layers & Tools Used |
|---|---|---|
| 01 | [Data Center Site Screening](mcp-examples/recipes/01-data-center-site-screening.md) | `batch` · `parcel`, `zoning`, `flood_zone`, `water_service`, `sewer_service`, `datacenters`, `substations`, `transmission_lines`, `power_plants`, `grid_capacity` |
| 02 | [Commercial Parcel, Zoning & Flood Diligence](mcp-examples/recipes/02-commercial-parcel-zoning-flood.md) | `lookup` · `parcel` (`shape`, `terrain`), `zoning`, `flood_zone`, `wetlands`, `superfund_sites`, `brownfields`, `overlap.acres` / `at_basis` |
| 03 | [Solar & Battery Storage Substation Proximity](mcp-examples/recipes/03-solar-battery-substation-proximity.md) | `lookup` + `get_record` · `substations`, `transmission_lines`, `grid_capacity`, `power_plants`, `protected_areas`, `critical_habitat`, `roads` |
| 04 | [Property Owner & Sale History Lookup](mcp-examples/recipes/04-property-owner-and-sale-lookup.md) | `batch` · `parcel.fields` with `sale`, `value`, and opt-in `owner` (`2×` base credits) |
| 05 | [Provenance & Missing-Data Verification](mcp-examples/recipes/05-provenance-and-missing-data-verification.md) | `list_layers` + `support_request` · `coverage` (`unknown` vs `not_covered` vs empty national), `as_of`, auto-refunds |

---

## 48 Datasets

Browse full schemas, coverage notes, and live examples at [korzy.co/datasets/](https://korzy.co/datasets/) or call `GET /v1/layers` (free).

| Group | Layer IDs |
|---|---|
| **Parcels (1)** | `parcel` (included in base lookup; optional `shape` free, `terrain` +2 credits, opt-in `owner` field group 2× base) |
| **Addresses (1)** | `addresses` (reverse geocode) |
| **Jurisdictions (14)** | `state`, `county`, `county_subdivision`, `place`, `metro_area`, `tribal_area`, `congressional_district`, `state_legislative_upper`, `state_legislative_lower`, `school_district`, `zcta`, `tract`, `block_group`, `zoning` |
| **Hazards & Protected Land (5)** | `flood_zone`, `wetlands`, `protected_areas`, `critical_habitat`, `air_quality_areas` |
| **Contamination (2)** | `superfund_sites`, `brownfields` |
| **Energy (9)** | `grid_capacity`, `transmission_lines`, `power_plants`, `substations`, `gas_pipelines`, `petroleum_pipelines`, `petroleum_facilities` (`refinery`, `terminal`), `natural_gas_facilities` (`processing_plant`, `storage_field`, `lng_terminal`, `market_hub`), `coal_mines` |
| **Water & Telecom (4)** | `water_service`, `sewer_service`, `treatment_plants`, `fiber_routes` |
| **Access & Logistics (11)** | `roads`, `freight_corridors`, `bridges`, `rail_lines`, `rail_crossings`, `freight_terminals`, `ports`, `waterways`, `navigation_facilities`, `freight_regions`, `warehouses` |
| **Market (1)** | `datacenters` |

### Credit Pricing Summary

| Operation | Cost |
|---|---|
| `GET /v1/layers` (`list_layers`) & `POST /v1/support` (`support_request`) | **Free** |
| `POST /v1/lookup` base (address geocode + parcels at point) | **1 credit** (`2 credits` with opt-in `owner` field group) |
| Each additional layer under `at` or `near` | **+1 credit** (auto-refunded if `not_covered` or `unavailable`) |
| Parcel `terrain` include (`shape` is free) | **+2 credits** |
| `POST /v1/batch` (up to 25 addresses, points, or `korzy_id`s) | Sum of items (failed items auto-refunded) |
| `GET /v1/records/{id}` (`get_record`, full fields + WGS 84 GeoJSON) | **1 credit** |
| `POST /v1/ask` & `POST /v1/ask/stream` (cited Q&A, never uses owner fields) | **10 credits** |

Plans start at **$0** (56 free starter credits, no card), **$49/mo** (Professional, 3,000 credits/mo), and **$199/mo** (Business, 15,000 credits/mo). See [korzy.co/pricing/](https://korzy.co/pricing/).

---

## OpenAPI Spec & Code Generation

This repository bundles the machine-readable OpenAPI 3.1 specification in [`openapi/openapi.json`](openapi/openapi.json) (synced from [`https://korzy.co/openapi.json`](https://korzy.co/openapi.json)) along with a zero-dependency deterministic generator at [`scripts/generate.mjs`](scripts/generate.mjs):

```bash
# Regenerate TypeScript and Python types from local openapi/openapi.json
node scripts/generate.mjs

# Sync the latest spec from https://korzy.co/openapi.json and regenerate
node scripts/generate.mjs --sync
```

## Documentation & Support

- Website: [korzy.co](https://korzy.co)
- Developer Docs: [korzy.co/docs/](https://korzy.co/docs/)
- MCP Server Guide: [korzy.co/docs/mcp/](https://korzy.co/docs/mcp/)
- Datasets Catalog: [korzy.co/datasets/](https://korzy.co/datasets/)
- Provider Comparisons: [korzy.co/compare/](https://korzy.co/compare/)
- Agent Plugin (`korzy-plugin`): [github.com/ChristianBako/korzy-plugin](https://github.com/ChristianBako/korzy-plugin)
- Contact & Support: [korzy.co/contact/](https://korzy.co/contact/)

## License

Released under the [MIT License](LICENSE). Korzy data and the API are provided under the [Korzy Terms of Service](https://korzy.co/terms/).
