"""Batch screen multiple U.S. sites (addresses, points, or korzy_ids) in one request."""

from korzy import KorzyClient

with KorzyClient() as client:
    batch = client.batch(
        items=[
            {"address": "714 Mordecai Towne Pl, Raleigh, NC"},
            {"point": {"longitude": -77.4874, "latitude": 39.0438}},  # Ashburn, VA
        ],
        at=["parcel", "county", "zoning", "flood_zone", "wetlands"],
        near={
            "datacenters": {"radius_km": 15, "limit": 5},
            "substations": {"radius_km": 15, "limit": 3},
        },
    )

    for idx, item in enumerate(batch.get("results", []), start=1):
        if "error" in item:
            print(f"Site #{idx} failed: {item['error']}")
            continue
        parcels = item.get("at", {}).get("parcel", [])
        parcel = parcels[0] if parcels else {}
        subs = item.get("near", {}).get("substations", {}).get("items", [])
        print(
            f"Site #{idx}:",
            {
                "matched": item.get("address", {}).get("matched", item.get("point")),
                "acres": parcel.get("props", {}).get("taxacres"),
                "nearest_substation_km": subs[0].get("distance_km") if subs else None,
            },
        )

    print("Total batch credits:", batch.get("credits"))
