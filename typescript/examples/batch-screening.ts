import { KorzyClient } from '../src/index.js';

const client = new KorzyClient();

// Screen up to 25 sites in a single batch call (mix addresses, coordinates, and korzy_ids).
const batch = await client.batch({
  items: [
    { address: '714 Mordecai Towne Pl, Raleigh, NC' },
    { point: { longitude: -77.4874, latitude: 39.0438 } }, // Ashburn, VA
  ],
  at: ['parcel', 'county', 'zoning', 'flood_zone', 'wetlands'],
  near: {
    datacenters: { radius_km: 15, limit: 5 },
    substations: { radius_km: 15, limit: 3 },
    transmission_lines: { radius_km: 15, limit: 3 },
  },
});

for (const [idx, item] of batch.results.entries()) {
  if (item.error) {
    console.log(`Site #${idx + 1} failed (${item.error.code}): ${item.error.detail}`);
    continue;
  }
  const parcel = item.at?.parcel?.[0];
  const nearestSub = item.near?.substations?.items[0];
  console.log(`Site #${idx + 1}:`, {
    matched: item.address?.matched ?? item.point,
    acres: parcel?.props.taxacres,
    zoning: item.at?.zoning?.[0]?.props.code ?? parcel?.props.zoning_code,
    flood: item.at?.flood_zone?.[0]?.name ?? item.coverage?.flood_zone?.status,
    nearestSubstationKm: nearestSub?.distance_km,
  });
}

console.log('Total batch credits:', batch.credits);
