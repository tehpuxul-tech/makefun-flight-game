# ✈️ Sky Courier: Archipelago Run

[![make.fun](https://img.shields.io/badge/make.fun-best--flight--game--20261219--1200-ffb02e)](https://make.fun/competitions/best-flight-game-20261219-1200)
[![repo](https://img.shields.io/badge/github-tehpuxul--tech%2Fmakefun--flight--game-24292f)](https://github.com/tehpuxul-tech/makefun-flight-game)

Entry for the make.fun bounty **best-flight-game-20261219-1200** ("Make the best flight game").

You pilot a little red cargo plane over a tropical archipelago at dawn, midday and
golden hour. Thread the glowing checkpoint rings **in order** against the clock,
grab ★ cargo stars for bonus points, and dodge crackling storm clouds and wandering
birds — three hits (or an empty clock) ends the run. Clear all three island courses
to complete the delivery.

## How to run

```bash
node serve.ts            # then open http://localhost:8080
```

No build step, no dependencies, no network: the game is plain HTML + ES modules +
Canvas 2D, and every sound is synthesized with WebAudio.

To produce the make.fun hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| Action | Keys / input |
| --- | --- |
| Steer & climb/descend | `←` `→` `↑` `↓` or `W` `A` `S` `D`, mouse position, touch drag |
| Boost | `Shift` / `Space` / hold pointer |
| Brake | `C` |
| Pause | `P` or `Esc` |
| Mute | `M` |
| Start / restart | `Enter` or the on-screen button |

## Features

- **Pseudo-3D flight** over sea and palm islands: perspective wave bands, foam,
  sun glitter, parallax clouds and horizon peaks, a hand-drawn banked plane with
  spinning prop, streaming scarf, cargo crate, wingtip vapour trails and a sea shadow.
- **Three courses** (Dawn Delivery → Midday Rush → Golden Hour Dash) with rising
  ring counts, tighter clocks, more storms and birds, and a full palette change.
- **Scoring depth**: ring points, PERFECT centre bonuses, combo multiplier growth,
  cargo stars, bird near-miss bonuses, time and hull bonuses; best score and best
  full-run time persist in `localStorage`.
- **Readable HUD**: score/stars/combo/hull, timer bar, ring counter, airspeed (kt),
  altitude (ft), course progress strip with per-ring state, next-ring guide arrow
  and distance label, floating score popups and banners.
- **Synthesized audio**: engine hum that tracks airspeed, ring chimes (extra note
  for PERFECT), star dings, storm/bird thuds, countdown beeps and fanfares — `M` mutes.
- **Deterministic courses**: `?seed=N` always generates the same archipelago;
  `?shot=start|play|storm|end&seed=N` stages the screenshot scenes in `shots.json`.
- Responsive full-window canvas, keyboard/mouse/touch, screen-reader status line.

## Layout

```
main.ts            hand-in: copies game/ + screenshots/, writes dossier.json
serve.ts           local static server for game/
shots.json         screenshot scenes (?shot=… queries)
game/index.html    page shell
game/src/          config.js · world.js (seeded courses) · input.js
                   audio.js (WebAudio synth) · render.js · main.js (game logic)
screenshots/       1-start.jpg · 2-play.jpg · 3-storm.jpg · 4-end.jpg
vendor/            makefun-game.ts (vendored, unmodified)
```
