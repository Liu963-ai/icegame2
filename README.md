# Aurora Curling — Northern Lights Cup

A complete, original curling game that plays offline in a desktop browser
from static files. You (crimson) play a 4-end match, 6 stones a side,
against the Aurora AI (teal) under the northern lights.

## The game

- Top-down sheet with hack, hog line, back line and the four house rings;
  stones from both teams, brush trails, and the end, hammer and score on
  screen at all times.
- Real curling flow: hammer rotation (the scoring team gives it up, a
  blank end keeps it), the hog-line rule, out-of-bounds removal, end
  scoring by shot stone, and a full match with a final result.
- Physics with believable curl: rotation bends the stone more as it
  slows, elastic take-outs transfer spin, and sweeping polishes the ice
  so the stone runs farther and straighter.
- The AI reads the house — take-out when you sit shot, guard when it
  does, draw otherwise — at three difficulty rungs (Social / Club /
  Elite). Draws, guards, take-outs and freezes all emerge from the
  physics; there is no shot menu.
- Synthesized WebAudio sound (slide, clacks, brooms), no assets, no
  network requests.

## Controls

- **Mouse** aim (the dashed line is a true simulation, curl and
  collisions included)
- **Wheel / ↑ ↓** weight, **← →** fine aim
- **Q / E** in-turn / out-turn
- **Space** release, then hold to sweep (or hold the SWEEP button)

## Layout

- `game/index.html` — page, styles and HUD
- `game/src/config.js` — sheet geometry, physics constants, teams
- `game/src/physics.js` — stone motion, curl, collisions, scoring
  (pure functions, headless-testable in Node)
- `game/src/ai.js` — the Aurora AI's shot planning
- `game/src/render.js` — ice, house, stones, aim line, brooms
- `game/src/hud.js` — scoreboard, hammer, weight meter, commentary
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sound
- `game/src/main.js` — match state, turn flow, frame loop
- `main.ts` — hands the entry in (copies `game/` and `screenshots/` to
  `/output`, writes `dossier.json` via `vendor/makefun-game.ts`)
- `screenshots/` — four real renders of the game; first by name is the
  cover. They are captured from the game's own screenshot scenes
  (`game/index.html?shot=cover|sweep|aim|final`, see `shots.json`)

## Run it

Serve locally with Node 22.18+:

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. To check the
hand-in locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
