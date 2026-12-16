# Recipe 03: Solar & Battery Storage (BESS) Substation Proximity

Evaluate a rural land parcel for utility-scale solar or battery energy storage (BESS) siting: substation and high-voltage transmission distance, existing power plants, protected lands, USFWS critical habitat, wetlands, flood zones, road access, and terrain slope.

## Prompt to Give Your Agent

> Using Korzy, evaluate coordinates `35.4056, -120.0686` for a utility-scale solar + BESS project:
> 1. Run `lookup` for the parcel (with terrain), county, zoning, flood zone, wetlands, protected areas, and critical habitat, plus nearest substations, transmission lines, grid capacity, power plants, and roads.
> 2. Fetch the full record (`get_record`) for the nearest substation and nearest power plant so I can inspect full capacity/voltage fields and GeoJSON geometry.
> 3. Summarize interconnection proximity, environmental fatal flaws, and data `as_of` dates.

## Step 1 — `lookup`

```json
{
  "tool": "lookup",
  "arguments": {
    "point": { "longitude": -120.0686, "latitude": 35.4056 },
    "at": [
      "parcel",
      "county",
      "zoning",
      "flood_zone",
      "wetlands",
      "protected_areas",
      "critical_habitat"
    ],
    "near": {
      "substations": { "radius_km": 25, "limit": 5 },
      "transmission_lines": { "radius_km": 25, "limit": 5 },
      "grid_capacity": { "radius_km": 25, "limit": 5 },
      "power_plants": { "radius_km": 25, "limit": 5 },
      "roads": { "radius_km": 10, "limit": 3 }
    },
    "parcel": {
      "include": ["terrain"]
    }
  }
}
```

## Step 2 — `get_record` on Nearest Infrastructure (`1 credit` each)

Use the `id` returned in `near.power_plants.items[0].id` or `near.substations.items[0].id`:

```json
{
  "tool": "get_record",
  "arguments": {
    "id": "power_plants:57695"
  }
}
```

`get_record` returns every attribute of the feature plus its full WGS 84 GeoJSON `geometry` for GIS export or distance verification.

## Filtering by Facility Kind

Need natural gas backup or fuel infrastructure nearby? `natural_gas_facilities` and `petroleum_facilities` accept a `kinds` filter at no extra credit cost:

```json
{
  "near": {
    "natural_gas_facilities": {
      "kinds": ["lng_terminal", "market_hub"],
      "radius_km": 100,
      "limit": 3
    }
  }
}
```
