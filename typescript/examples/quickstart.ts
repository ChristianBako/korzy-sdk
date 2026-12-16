import { KorzyClient } from '../src/index.js';

// Requires KORZY_API_KEY in your environment (56 free credits at https://app.korzy.co/auth/signup).
const client = new KorzyClient();

const result = await client.lookup({
  address: '714 Mordecai Towne Pl, Raleigh, NC',
  at: ['parcel', 'zoning', 'flood_zone', 'water_service', 'sewer_service'],
  near: {
    substations: { radius_km: 15, limit: 3 },
    transmission_lines: { radius_km: 15, limit: 3 },
  },
});

console.log('Matched address:', result.address?.matched);
console.log('Parcels:', result.at.parcel?.length ?? 0);
console.log('Flood zone:', result.at.flood_zone?.[0]?.name, 'as_of:', result.at.flood_zone?.[0]?.as_of);
console.log('Nearest substation:', result.near.substations?.items[0]);
console.log('Coverage notes:', result.coverage);
console.log('Credits:', result.credits);
