# Bale (13-trade-simulator)

A 3D globe and trade model of the world's used-clothing trade, tested against Rwanda's 2016 tariff. Read `PLAN.md` first: it has the rules, the done list, the log and where the loop stopped.

- Use `DEVELOPER_DIR=/Library/Developer/CommandLineTools` before `git` and `python3`: this Mac's Xcode license is not accepted.
- Economics lives in `docs/MODEL.md`. Code follows it, never the other way round. `python/` is written from that file alone, so it can catch mistakes in `src/model/`.
- Never tune a parameter to make the scorecard look better.
- `data/` holds the source tables, `public/data/` what the site loads. `npm run data` rebuilds the second from the first. The 2.4 GB BACI zip goes in `data-raw/`, which git ignores.
- Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run test:e2e`.
- Kerim publishes. Commit locally, never push.
