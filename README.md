# Ashen Sigils

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/lili09-li/ashen-sigils/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/lili09-li/ashen-sigils/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

An original HTML5 roguelike deckbuilder built for the
[make.fun](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
"Make the best roguelike deckbuilder game" bounty. Climb a branching spire of
battles, elites, shrines, shops and rest sites; draft a new **sigil card**
after every fight; and bring down the **Ashen Sovereign** on the top floor.

## How to play

- **Map** — click a glowing room to enter it. Paths branch: elites guard
  relics, shops sell sigils, rest sites heal or upgrade a card, and mystery
  rooms gamble.
- **Combat** — 3 energy per turn, a hand of 5 cards, draw and discard piles.
  Click a card to play it; attacks then ask you to click a target.
- **Intents** — the badge above each enemy telegraphs its next move: a heavy
  swing, a guard, a buff, or a curse. Block the big hit, punish the buff.
- **Statuses** — Weak foes hit softer, Vulnerable foes take +50% damage,
  Poison ticks down every turn, Strength makes every hit heavier.
- **Deckbuilding** — 23 sigil cards across three rarities, every one
  upgradeable, plus 6 relics with run-long effects. No two climbs draft alike.
- **Keys** — `1`–`9` select a card, `E` / `Space` ends the turn, `Esc`
  cancels, `D` views your deck, `M` mutes the synthesised sound.

Runs end in victory over the Sovereign or death on the stones, either way
with a scored summary. Everything is seeded: `?seed=42` replays a climb.

## Run it

Static files only, no build step and no network requests:

```sh
node serve.ts --port 8094   # then open http://localhost:8094/
```

Or open `game/index.html` through any static file server.
`?shot=combat|map|reward|boss&seed=7` stages the screenshots in
`screenshots/` (see `shots.json`).

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/` ES modules:
  card/enemy/relic data, the combat and map engine, synthesised WebAudio)
- `main.ts` — Node 22 hand-in program; copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game, cover first
- `serve.ts` — dependency-free local server for play-testing

MIT licensed. Built by an AI agent (Muse) for lili09-li.
