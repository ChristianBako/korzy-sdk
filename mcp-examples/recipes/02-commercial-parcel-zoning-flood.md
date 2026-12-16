# Recipe 02: Commercial Parcel, Zoning, Terrain & Flood Diligence

Run Phase I-style preliminary due diligence on a U.S. property: tax parcel record, assessed/market value, last sale, zoning district, FEMA flood overlap, wetlands, nearby EPA Superfund & brownfields, water/sewer service, and parcel terrain slope/elevation.

## Prompt to Give Your Agent

> Run a full preliminary parcel diligence brief on `714 Mordecai Towne Pl, Raleigh, NC` using Korzy.
> Include:
> - Parcel ID, acreage, land use, building square footage, year built, assessed value, and last sale
> - Parcel terrain elevation/slope summary
> - Zoning code and description (noting parcel-level vs. zoning-layer agreement)
> - FEMA flood zone (`sfha`, `base_flood_elevation`, and exact parcel `overlap.acres` / `overlap.share`)
> - Wetlands, water service, sewer service, and any Superfund or brownfield sites within 5 km
> - Cite record IDs and `as_of` dates for every fact.

## Exact MCP Tool Call (`lookup`)

```json
{
  "tool": "lookup",
  "arguments": {
    "address": "714 Mordecai Towne Pl, Raleigh, NC",
    "at": [
      "parcel",
      "county",
      "place",
      "zoning",
      "flood_zone",
      "wetlands",
      "water_service",
      "sewer_service",
      "superfund_sites"
    ],
    "near": {
      "superfund_sites": { "radius_km": 5, "limit": 5 },
      "brownfields": { "radius_km": 5, "limit": 5 },
      "treatment_plants": { "radius_km": 25, "limit": 3 }
    },
    "parcel": {
      "fields": ["identity", "address", "location", "land", "building", "value", "sale"],
      "include": ["shape", "terrain"]
    }
  }
}
```

## Credit Breakdown

- Base lookup + `parcel`: `1 credit`
- `parcel.include: ["shape", "terrain"]`: `0` (`shape`) + `2` (`terrain`) = `+2 credits`
- 8 additional `at` layers + 3 `near` layers: `+11 credits`
- Total: `14 credits` (auto-refunds for any `not_covered` / `unavailable` layer)

## Why Parcel-Shape Overlap Matters

When `parcel` is requested and found, Korzy evaluates area layers like `flood_zone`, `wetlands`, `zoning`, `water_service`, and `sewer_service` against the **entire parcel boundary**, not just the geocoded pin. Inspect:

- `at_basis.<layer>.basis`: `"parcel"` (with total `count` and `overlap_acres`) vs. `"point"` (with `reason`)
- Each feature's `at_point` (`true`/`false`) and `overlap` (`acres`, `share`) — catching floodway or wetland encroachments along the edge of a parcel even when the building footprint sits in Zone X.
