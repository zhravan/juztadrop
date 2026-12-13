# Community initiatives

Year shards hold public copy for any featured effort: seasonal drives, one-off causes, medical help, education support, or other community work.

| File | Purpose |
|------|---------|
| `summary.json` | `featured_ids`, `initiative_count`, `updated_at` |
| `index.json` | List of year shards to load |
| `YYYY.json` | Initiatives whose season or start falls in that calendar year |

## Lifecycle

1. Add an initiative to the correct `YYYY.json` with `"status": "featured"` (or `"past"`).
2. If it should show as current, add its `id` to `summary.json` → `featured_ids`.
3. When it ends, set `"status": "past"`, set `ends_on`, remove the id from `featured_ids`, and bump `updated_at` / `initiative_count` as needed.
4. New seasons or years get a new year file and an entry in `index.json` → `years`.

## Fields

- `id`: stable slug (unique across all years)
- `status`: `featured` \| `past` \| `draft` (`draft` is not shown on the site)
- `kind`: free-form label such as `seasonal_drive`, `cause`, `medical`, `education`, `emergency`
- `season`, `title`, `summary`, `activities`
- `starts_on` / `ends_on`: `YYYY-MM-DD` (`ends_on` may be `null` while active)
- `activity_key`: optional link to `data/payment-links.json` labels
- `contribute_href`, `ledger_href`: relative site links
- `poster`: optional object:
  - `src`: path under `assets/images/initiatives/` (or https)
  - `alt`: required when `poster` is set
  - `caption`: optional
  - `illustrative`: `true` if the image is a stand-in until a real poster is ready

The homepage reserves a poster panel for every featured initiative. If `poster` is omitted, an empty “Poster space” panel is shown so layout stays consistent when several initiatives are featured.

The homepage has one **Initiatives** section with **Active** / **Past** tabs.

When more than one id is listed in `featured_ids`, Active also shows a title switcher with previous/next controls. Deep links: `#initiative-<id>` (opens Active) or `#initiatives-past`.

```sh
python3 -m json.tool data/initiatives/summary.json > /dev/null
python3 -m json.tool data/initiatives/2026.json > /dev/null
```
