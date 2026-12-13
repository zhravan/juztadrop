# Public ledger shards

| File | Purpose |
|------|---------|
| `summary.json` | Verified totals for the homepage and Transparency headline numbers |
| `index.json` | List of year shards to load |
| `YYYY.json` | Verified entries for that calendar year |

## Adding a reconciled payment

1. Append a verified row to the correct `YYYY.json` file (create the file and add the year to `index.json` if needed).
2. Update `summary.json`:
   - `verified.received` / `spent` / `balance`
   - `entry_count`
   - `reference_suffixes` (last 6 alphanumeric characters of each verified reference)
   - `updated_at` (ISO timestamp)
3. Run local checks:

```sh
python3 -m json.tool data/ledger/summary.json > /dev/null
python3 -m json.tool data/ledger/2026.json > /dev/null
```

`data/ledger.json` is only a deprecated pointer for old links. Do not add entries there.
