# clockmakers-second-look

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/indra260/clockmakers-second-look/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/indra260/clockmakers-second-look/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**The Clockmaker's Second Look** — four quiet rooms, thirty-six small
betrayals. A complete spot-the-difference game: the clocktower
Gearloft at midnight, Lantern Row night market, Platform Seven at
dawn, and the lighthouse Keeper's Kitchen in a storm. Each scene is
drawn twice from the same procedural canvas painter, with exactly
nine differences flipped in the right-hand panel — things vanished,
appeared, moved, or changed colour — and a big counter keeps score of
how many are left to find.

## How to play

- **Mouse** — click a difference in *either* picture; both sides get
  circled, numbered, and named in the checklist below.
- **Arrows + Enter** — move the crosshair (Tab hops between panels,
  Shift moves slowly) and mark with Enter or Space.
- **B** — Second Look: the right picture flips back to the original
  for 1.2 seconds and whatever flickers is a difference. Rationed
  per scene (4/3/2 by difficulty), eyes only while it shows, and it
  counts against the star rating.
- **Z** — a 2.2× magnifying lens that follows the pointer or the
  keyboard crosshair, sampling the exact panel pixels.
- **H** — hint: a pulsing ring around one unfound difference, −40 pts.
  Hints never point at the same difference twice while a fresh one
  remains, and pressing H while the ring still shows costs nothing.
- **P** — pause (both pictures are covered outright, no free study
  time) · **M** — mute · **V** — after a loss, reveal the misses
  unobstructed · **1–4** — start a scene from the title screen.

Wrong clicks cost 5 seconds and a heart — but a miss just outside a
difference's circle is called **warm**, so the next look is informed
instead of blind. Finds build a streak worth bonus points, and a find
chained within nine seconds of the previous one pays a **swift** tempo
bonus on top. Finishing banks a time bonus and a hearts bonus, and
earns one to three stars per scene; total stars across the campaign
earn a clockmaker's rank, from Casual Glancer to Master of Second
Looks, with the next rank's threshold always spelled out. Three
difficulties trade time, hints, hearts, click radius and score
multiplier. Run out of time or hearts and the missed differences are
revealed in dashed red.

## What is in the game

- **4 hand-built scenes × 9 differences = 36**, every one registered
  in `game/src/data.js` with its position and a name the checklist
  reveals once found. All art is procedural canvas — gears, paper
  lanterns, a steam locomotive, a swinging lighthouse beam — with no
  image assets and no network requests.
- **A full meta layer**: giant "N LEFT" counter, score, streak,
  countdown bar, hearts, limited hints and Second Looks, a clue
  checklist (unfound chips show the kind of change to hunt — gone,
  new, colour, moved, changed — found chips name it in full), level
  progress dots, a NEXT UP marker, per-scene stars and best scores
  with the next star's requirement spelled out, campaign total.
  Stars, best scores, difficulty and mute persist on the device.
- **Complete screens**: title with a live circled preview of Platform
  Seven at dawn and level cards, pause, scene-solved with animated
  stars and bonus breakdown, game over with the misses revealed,
  campaign complete with your clockmaker's rank.
- **Procedural WebAudio**: music-box arpeggios that climb with your
  streak, a rising tick for a swift find, wooden knocks, a wrong-click
  buzz (softer, with a hopeful note, when the miss was warm), hint
  chime, a page-flip swish for the Second Look, lens click, win
  fanfare.
- **Pure rules, tested**: `game/src/logic.js` has no DOM and is the
  exact code `node main.ts --selftest` replays headlessly — find,
  miss, warm near-miss, swift tempo bonus, hint (including no-repeat
  and no double-charge), Second Look rationing and its eyes-only rule,
  progress save round-trip and corrupt-save clamping, campaign rank
  thresholds, checklist chip fit, overlapping click zones claiming the
  unfound difference, win, timeout, hearts-out, pause and campaign
  completion all verified against the real difference coordinates.
- **Accessible shell**: full keyboard play with a visible crosshair,
  an aria-live line announcing finds and how many are left, and
  `prefers-reduced-motion` stilling the pulses, particles and blinking
  timer.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
node main.ts --selftest
```

Or serve `game/` with any static server and open `game/index.html`.
Screenshots are deterministic: `?shot=title|play|hint|won` renders a
fixed title, mid-game, hint, or solved state at 1280×720 (see
`shots.json`).

## Layout

- `game/index.html` — the page; `game/src/` — one module per job
  (`data` the scene catalogue, `scenes` the procedural painters,
  `logic` the pure rules, `game` the canvas shell and HUD, `audio`
  the synthesized sound, `main` the bootstrap).
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, stdlib only);
  `--selftest` replays the rules headlessly.
- `screenshots/` — real renders of the game in a browser.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
