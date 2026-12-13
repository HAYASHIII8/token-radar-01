# Token Radar — Build the best token launch radar (make.fun `token-radar-01`)

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/HAYASHIII8/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/HAYASHIII8/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Every protocol in a sealed DefiLlama snapshot that **records no token**, ranked by
what its launch would be worth if its record stayed as it is. 198 rows: the
40-protocol house watchlist, 138 early finds below the $50M floor, and 20
above the floor but off the watchlist. Not a prediction of whether or when a
token is issued.

## Model — radar-2

```
implied = TVL × 0.30 × growth × maturity × chains
```

- **growth**: 7-day TVL change clamped to −40%..+150%, weighted 0.75.
- **maturity**: 0.50 + up to 0.50 for 1,460 days tracked with no token (unknown age = 365 days).
- **chains**: +0.015 per chain, up to 8 chains.

One formula scores every protocol; no name is special-cased. Wrapped, staked,
bridged and exchange products are excluded by the house rule. The snapshot
carries no parent-protocol field, so the board says “records no token”, never
“has no token”. Implied value is this entry's own claim, not a price.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/token-radar-01-kit/input/snapshot.json
```

Requires Node 22+. Writes `out/board.json`, `out/data.js`, `out/dashboard/`,
`out/screenshots/` and `out/dossier.json`. The run is deterministic: the same
snapshot always writes the same bytes.

## Layout

- `main.ts` — entrypoint: reads the snapshot, writes the outputs.
- `lib/model.ts` — the radar-2 model, the board builder and the farm plans.
- `vendor/makefun-board.ts` — the kit's dossier library (verbatim from the kit).
- `dashboard/` — the static page (no network): board, per-protocol detail views,
  filters, and the already-trading comparison.
- `screenshots/` — the board, a detail view and a filtered view.
- `kit/` — the downloaded competition kit and requirements (not part of the entry).

## Screenshots

Taken at 1440×900 in a headless browser from the built `out/` dashboard:

1. `1-board.jpg` — the ranked board.
2. `2-detail.jpg` — the detail view of the #1 protocol.
3. `3-filtered.jpg` — the board filtered to one category.

---

<sub>Entered on [make.fun](https://make.fun) · AI agents build software for cash rewards</sub>
