# Barnstormer Crop Duster

![make.fun badge](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![reward badge](https://make.fun/badge/best-flight-game-20261126-0057/ayangg88/best-flight-game-20261126-0057-v6-barn/reward.svg)

A 1930s biplane over patchwork farmland on a bright golden morning. Fly the old
Jenny out of Golden Valley Airfield, mind your fuel, and never trust the wind on
the grass strip. Built for the make.fun **best-flight-game-20261126-0057** bounty.

Referral code: `ye9vf8mj`

## The game

Three visibly different missions, one valley:

1. **Dusting Run** — fly low, **below 60 m**, spray on, and dust all 5 marked corn
   fields. Throttle discipline: too fast and you blow past the field, too slow
   and she stalls.
2. **Barnstormer Tour** — thread **all 8 rings** round the barn, the silos and the
   windmill. The circuit climbs, dives and banks; the next ring glows gold.
3. **Mail Drop** — bring the mail sack home: land on the **grass strip** in a
   westerly **crosswind** and brake to a stop **before the fence**.

Fuel burns by throttle and refills at the strip. Wind gusts shove you sideways,
stalls sink you, hard landings collapse the gear, and a belly landing in the corn
ends the sortie. Best times are saved per mission. The engine is a procedural
WebAudio putter — no audio files.

## Controls

| Key | Action |
| --- | --- |
| W / S (or Shift / Ctrl) | Throttle up / down |
| ↑ / ↓ | Pitch (climb / descend) |
| ← / → (or A / D) | Bank (turn) |
| Mouse | Steer — hold the pointer off-centre to bank |
| Space | Spray (dusting only, below 60 m) |
| 1 / 2 / 3 | Pick a mission (or click a card) |
| C | Chase / cockpit camera |
| P | Pause · R restart · M next mission · T title |

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome — it plays offline, no network requests:

```sh
cd game && python3 -m http.server 8080
```

## Layout

- `game/index.html` — the page; loads `src/main.js` only
- `game/src/config.js` — tuning, missions, world layout
- `game/src/random.js` — seeded RNG and helpers
- `game/src/world.js` — the farm: fields, river, strip, buildings, rings
- `game/src/physics.js` — flight model, wind, fuel, landings, crashes
- `game/src/render.js` — pseudo-3D valley, barn, rings and the biplane
- `game/src/hud.js` — glass HUD, lit brass dials, mission banner, screens
- `game/src/audio.js` — procedural WebAudio engine, wind and spray
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — deterministic scenes for the four screenshots
- `game/src/main.js` — game loop and state machine
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

## License

MIT — see `LICENSE`.
