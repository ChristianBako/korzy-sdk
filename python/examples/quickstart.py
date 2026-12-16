"""Quickstart: look up parcel, zoning, flood zone, and nearby substations for a U.S. address."""

from korzy import KorzyClient

# Reads KORZY_API_KEY from the environment (56 free starter credits at https://app.korzy.co/auth/signup).
with KorzyClient() as client:
    result = client.lookup(
        address="714 Mordecai Towne Pl, Raleigh, NC",
        at=["parcel", "zoning", "flood_zone", "water_service", "sewer_service"],
        near={
            "substations": {"radius_km": 15, "limit": 3},
            "transmission_lines": {"radius_km": 15, "limit": 3},
        },
    )

    print("Matched:", result.get("address", {}).get("matched"))
    print("Parcels:", len(result.get("at", {}).get("parcel", [])))
    flood = result.get("at", {}).get("flood_zone", [])
    if flood:
        print("Flood zone:", flood[0].get("name"), "as_of:", flood[0].get("as_of"))
    subs = result.get("near", {}).get("substations", {}).get("items", [])
    if subs:
        print("Nearest substation:", subs[0].get("name"), f"{subs[0].get('distance_km')} km")
    print("Coverage:", result.get("coverage"))
    print("Credits:", result.get("credits"))
