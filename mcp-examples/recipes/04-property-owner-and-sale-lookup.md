# Recipe 04: Property Owner & Sale History Lookup

Look up parcel ownership (`owner_name`, `owner_name_additional`, `owner_mailing_address`, `owner_type`), last sale date/amount/deed document, and tax valuation across one or up to 25 properties.

> **Opt-in & credit note:** The `owner` field group is opt-in per organization and doubles the lookup base cost (`2 credits` instead of `1 credit` per item). If your organization does not have owner fields enabled, Korzy returns HTTP `403` (`owner_data_unavailable`) and charges `0 credits`. Neither `get_record` nor `POST /v1/ask` ever returns owner fields.

## Prompt to Give Your Agent

> Use Korzy `batch` to look up the parcel identity, tax valuation, last sale, and owner fields for:
> - `1600 Glenarm Pl, Denver, CO`
> - `714 Mordecai Towne Pl, Raleigh, NC`
>
> Only request the `owner` field group because I explicitly asked who owns these properties. Report the owner name, mailing address, owner type, last sale date/price, and `as_of` date.

## Exact MCP Tool Call (`batch`)

```json
{
  "tool": "batch",
  "arguments": {
    "items": [
      { "address": "1600 Glenarm Pl, Denver, CO" },
      { "address": "714 Mordecai Towne Pl, Raleigh, NC" }
    ],
    "at": ["parcel"],
    "parcel": {
      "fields": ["identity", "address", "land", "value", "sale", "owner"]
    }
  }
}
```

## Credit Breakdown

- Base lookup with `owner` field group: `2 credits` per item (`1 × 2`)
- No extra layers requested (`parcel` is included in the base): `+0 credits`
- Total for 2 properties: `4 credits`

## Tip: Re-querying by `korzy_id`

Once you know a parcel's `korzy_id` (from an earlier lookup), pass `{"korzy_id": "37183-676db8ae68362b7a3685"}` inside `batch.items` to anchor every `at` layer directly to that exact parcel polygon without re-geocoding an address.
