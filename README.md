# Emberfall Ledger

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/yyzasd/best-roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/yyzasd/best-roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder)

**Emberfall Ledger** is an original roguelike deckbuilder that runs entirely in the browser.
The archive-tower is burning, and every debt of the dead must be sealed before the
**Final Auditor** closes the books — on you. Climb 15 floors across three acts
(the Ashen Stacks, the Flooded Vault, the Crown of Cinders), draft a deck card by card,
collect relics, and survive the audit.

![Combat](screenshots/1-combat.jpg)

## How to play

- **Choose a keeper** — the sturdy Ashwarden, the fragile Inkblade, or the deep-drawing
  Lantern Sage — and a difficulty (Ember / Blaze / Inferno).
- **Pick your path** on the branching tower map: battles, elites, rest sites, shops,
  events, and treasure rooms, all ending at the boss on floor 15.
- **Fight with cards.** Each turn you draw 5 cards and spend ⚡ Energy to play them.
  Click a card, then click an enemy if it needs a target. Enemies telegraph their
  **intent** above their heads — block what you cannot afford to take.
- **Statuses:** 🔥 *Kindle* burns over time, 🎯 *Exposed* takes +50% damage,
  🌫️ *Faded* deals 25% less, 💪 *Might* adds damage, 🧘 *Poise* adds Block,
  🌵 *Thorns* punishes attackers.
- **Grow stronger:** draft 1 of 3 cards after every battle, buy cards/relics/potions
  (or burn a page out of your deck) at the shop, heal or upgrade at rest sites,
  and gamble at strange events.
- **Keys:** `1`–`9` play cards, `E` / `Space` end turn, `D` view deck, `Esc` pause.
  Potions in the top bar are clickable during battle.

Every run is seeded (the seed is shown in the top bar and on the end screen), so a
run can be replayed exactly with `?seed=<seed>`.

## Features

- 3 playable characters, 3 difficulties, seeded runs
- Branching 15-floor map over 3 acts with 7 room types
- 34-card pool across common/uncommon/rare (plus a curse), all upgradeable
- 10 enemy types, 3 elites, and a two-phase final boss — all with telegraphed intents
- 12 relics, 5 potions, shops, rest sites, treasure, and 6 choice-driven events
- Hand-drawn inline-SVG enemies, animated ember background, damage floaters,
  screen shake, and fully synthesised WebAudio sound effects (mutable)
- Draw / discard / exhaust piles with counts and viewable contents
- Win and death screens with a full run summary and score
- Screenshot states for makers: `?shot=menu|map|combat|reward&seed=...`
- A built-in headless self-test: `?autotest=1` plays six full seeded runs with a
  greedy bot and reports the outcomes

## Run it

No build step, no network requests, no dependencies — just static files.

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> in desktop Chrome. (Any static file server works;
`game/index.html` is the entry point.)

To hand the game in the make.fun way:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/index.html` — page shell and all CSS
- `game/src/game.js` — the whole game (data, combat engine, rendering, audio, bot)
- `main.ts` / `serve.ts` — make.fun hand-in program and local static server
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — real browser renders of the game (first is the cover)
- `shots.json` — the deterministic screenshot states used to take them

## License

MIT — see [LICENSE](LICENSE). All names, art, and sounds are original to this game.
