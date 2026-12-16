# Recipe 01: Data Center Site Screening

Screen one or up to 25 candidate U.S. parcels for power proximity, existing hyperscale/colocation neighbors, water/sewer service, flood risk, and zoning in a single Korzy MCP call.

## Prompt to Give Your Agent

> Use Korzy to screen these candidate data center sites and produce a comparison table:
> 1. Ashburn, VA (`39.0438, -77.4874`)
> 2. 714 Mordecai Towne Pl, Raleigh, NC
>
> For each site, check parcel acreage, county, zoning, FEMA flood zone, wetlands, public water and sewer service, and nearby substations, transmission lines, power plants, grid capacity, and existing data centers within 15 km. Show exact `distance_km`, `as_of` dates, and flag any layer reported in `coverage` as `unknown` or `not_covered` instead of assuming absence.

## Exact MCP Tool Call (`batch`)

```json
{
  "tool": "batch",
  "arguments": {
    "items": [
      { "point": { "longitude": -77.4874, "latitude": 39.0438 } },
      { "address": "714 Mordecai Towne Pl, Raleigh, NC" }
    ],
    "at": [
      "parcel",
      "county",
      "zoning",
      "flood_zone",
      "wetlands",
      "water_service",
      "sewer_service"
    ],
    "near": {
      "datacenters": { "radius_km": 15, "limit": 5 },
      "substations": { "radius_km": 15, "limit": 5 },
      "transmission_lines": { "radius_km": 15, "limit": 5 },
      "power_plants": { "radius_km": 25, "limit": 3 },
      "grid_capacity": { "radius_km": 15, "limit": 5 }
    }
  }
}
```

## Credit Breakdown

- Base lookup: `1 credit` per item (includes `parcel`)
- 6 additional `at` layers (`county`, `zoning`, `flood_zone`, `wetlands`, `water_service`, `sewer_service`): `+6 credits`
- 5 `near` layers (`datacenters`, `substations`, `transmission_lines`, `power_plants`, `grid_capacity`): `+5 credits`
- Total: `12 credits` per site (`24 credits` for 2 sites). Any layer reported in `coverage` as `not_covered` or `unavailable` is automatically refunded.

## What to Inspect in the Response

- `at.parcel[0].props.taxacres` & `zoning_code` vs. `at.zoning[0].props.code`
- `at.flood_zone` and `at.wetlands`: check `overlap.acres` and `overlap.share` (Korzy evaluates hazards against the full parcel polygon, not just the point!)
- `near.substations.items[0].distance_km` and `near.transmission_lines.items[0].props` (voltage class, owner, status)
- `near.datacenters.items`: operator, status (`operating`, `under_construction`, `planned`), and `as_of`
- `coverage`: e.g., if `grid_capacity` has `status: "unknown"`, no utility hosting-capacity map covers that point — do not assume zero capacity.
