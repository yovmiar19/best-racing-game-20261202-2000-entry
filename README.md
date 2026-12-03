# SHIBUYA DRIFT — Shibuya Night Cup

[![SHIBUYA DRIFT](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/yovmiar19/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/yovmiar19/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A 3D low-poly neon street racer set at blue hour in an invented corner of
Shibuya. Four mismatched street cars race three laps — on three different
circuits, in the **Shibuya Night Cup**. Brake early, slide clean, and turn
your drift into boost.

## The hook — Green-Light Apex

Before each major corner stand three pedestrian-signal boards, Shibuya
crossing style. They light red as you approach. **Brake by the first red
board and the corner's apex post turns green** — clip the green apex and
your Spark meter gains +25% plus a short exit tow. Brake late and the apex
stays red: no bonus, and you run wide. The reward feeds the drift charge
you already have; there is no new resource to learn.

Tap the handbrake while steering to drift — slip angle × speed fills the
**drift charge** meter, but touching a wall cancels it. Spend a full charge
with Shift for a 2–3 second **Spark Boost** (FOV kick + blue exhaust
flame). Late braking costs twice: speed *and* charge.

## The cars

| Car | Silhouette | Plays |
| --- | --- | --- |
| **KAZE R** | Low wedge coupe, tall rear wing, pearl white / red stripe | Balanced default |
| **MAME-BOX** | Tall tiny mint kei box van, white roof | Wins hairpins, loses on the expressway |
| **RAIJIN GT** | Long-nose violet fastback, gold wheels | Rocket on straights, handful on the drop |
| **HOTARU** | Flat wide hi-vis yellow wedge, black bonnet, swan-neck wing | Loose rear, fills the charge meter fastest |

The AI drives the other three on the racing line, with per-car skill
variation, gentle rubber-banding, slipstream (+6% top speed within 12 m)
and drift boosts of its own — positions change through the race and the
finish gap stays under two seconds. Sit in a rival's wake and a neon **tow
ribbon** streams between the cars; your own trail brightens inside it.
The **timing tower** on the left edge shows the whole field's gaps, billboard style.

## The tracks — three circuits, three surfaces

| Track | Shape you'd remember | What makes it play differently |
| --- | --- | --- |
| **SCRAMBLE X** (~1.9 km, lap ~60 s) | Figure-8 through the scramble crossing, one pass over a bridge | Painted crosswalk stripes are lower grip — made for drifting. Two Green-Light Apex corners |
| **LOOPLINE SPIRAL** (~2.4 km) | Elevated expressway loop with a corkscrew on-ramp | High speed, long straights — the tow decides positions |
| **YOKOCHO KNOT** (~1.1 km) | Narrow back-alley hairpins under lantern strings | Steel road plates are slippery; tight walls punish late braking. Three Green-Light Apex corners |

Every track has its own minimap in the bottom-left corner — the figure-8,
the loop and the knot each read at a glance.

## The start

The countdown plays on the giant building screen above the grid while the
signal gantry over the start line runs red → yellow → green. Hold the
throttle on green for a **PERFECT LAUNCH** and a burst of sparks. Speed
widens the camera's field of view, neon signs streak at the edges, and
the road dashes stretch. Skid marks stay on the road in each car's own
colour; drift smoke shifts colour as the charge rises; a wall scrape
sprays orange sparks and shakes the camera.

## Shibuya Night Cup

Pick **NIGHT CUP** on the title screen and race all three tracks in order
— SCRAMBLE X, then LOOPLINE SPIRAL, then YOKOCHO KNOT — for 25-18-15-12
points a round. The results screen shows the cup standings after every
round, and the champion after the third.

## How to play

- **Arrows / WASD** — drive
- **Space** — handbrake (drift)
- **Shift** — spend a full drift charge as Spark Boost
- **R** — reset to the track
- **Esc** — pause
- **Mouse** — menus, car select, track select

## How to run locally

Serve the `game/` folder with any static server and open `index.html` in
desktop Chrome. No build step, no network requests — every script, font
and texture is a local file (Three.js is vendored under
`game/vendor/three.module.min.js`).

```sh
cd game
python3 -m http.server 8000
# open http://localhost:8000
```

Screenshot mode: `http://localhost:8000/?shot=1` (…2, 3, 4) freezes one of
the four scripted moments used for the entry's screenshots: the Lap 2/3
cover drift on SCRAMBLE X, the grid start, the Green-Light Apex on
YOKOCHO KNOT, and the photo finish with the cup table.

## How to build the hand-in

```sh
node main.ts            # writes game/, screenshots/ and dossier.json to /output
MAKEFUN_OUTPUT_DIR=out node main.ts   # or to a directory of your choice
```

Runs twice with byte-identical output.

## License

MIT — see [LICENSE](LICENSE).
