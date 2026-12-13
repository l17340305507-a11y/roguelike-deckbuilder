# Tidebound Sigils

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/l17340305507-a11y/roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/l17340305507-a11y/roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder beneath the drowned observatory. You are the Tidecaller,
lantern in hand, descending a branching map of flooded rooms with a deck of tide
sigils. Read each enemy's telegraphed intent, spend your Energy wisely, draft
new cards after every victory, and slay **Vesskar, the Drowned Crown** to end
the run — or let the tide take you and begin again.

![Cover](screenshots/1-cover.jpg)

## What's in the deep

- **A branching room map** — 12 floors of battles, elites, rests, shops, events
  and treasure, every path rising to the boss. Choose your route; no two
  descents (seeded, shown on the title screen) play alike.
- **Turn-based card combat** — draw 5, gain 3 Energy, play from your hand.
  Enemies telegraph intents (attack, block, buff, curse) so every turn is a
  puzzle: block the big hit, race the buff, or rot them with Brine-rot.
- **33 cards** across starter/common/uncommon/rare, all upgradeable: multi-hit
  trident dances, area maelstroms, powers like Tempest Engine and Thousand
  Barnacles, and rare finishers like Leviathan Call and The Final Wave.
- **11 original creatures** — Gloom Eels, Choir Jellies, Sunken Knights, the
  Abyssal Duelist, Mother Barnacle, and the boss Vesskar — each drawn
  procedurally in code, with its own move set.
- **12 relics and 6 potions**, gold, a ferryman's shop with card removal,
  rest sites that heal or upgrade, and strange events with real choices.
- **Statuses with teeth**: Block, Strength, Weak, Vulnerable and Brine-rot,
  shown as chips on every fighter; an incoming-damage warning keeps you honest.
- **Synthesised sound** — ambient underwater wash, card swishes, hits, coins
  and victory chimes, all WebAudio, no audio files. `M` mutes.

## How to play

- **Mouse**: click a glowing room to enter it; click a card to play it
  (targeted cards then ask you to click an enemy); click potions to drink.
- **Keyboard**: `1`–`9` select/play cards, `Enter`/`Space` ends the turn,
  `D` views your deck, `M` mutes, `Esc` cancels.
- Hover anything — intents, relics, potions, statuses, piles — for an
  explanation. The deck button (top right) shows your whole deck any time.

## Running it

The game is plain static files with no build step and no network requests.
Either open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

Screenshot scenes (the frames in `screenshots/`) render through the game's own
rules at fixed seeds: `index.html?shot=cover&seed=7`, `?shot=map`, `?shot=boss`,
`?shot=reward`.

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`:
  cards, enemies, map/run state, combat rules, procedural art, rendering,
  input, audio, screenshot staging). No libraries, no assets, no network.
- `main.ts` — the Node 22 hand-in program: copies `game/` and `screenshots/`
  to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game; the first is the cover.
- `serve.ts`, `shots.json` — local server and the screenshot scene list.

The combat rules are pure logic, so whole runs simulate headlessly — a greedy
autopilot wins roughly a quarter of seeded descents, which is exactly the
kind of odds a tidecaller should fear.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
