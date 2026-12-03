# SHIBUYA DRIFT — Hikari-chō Loop

[![SHIBUYA DRIFT](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/yovmiar19/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/yovmiar19/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A 3D low-poly neon street racer set at blue hour in an invented corner of
Shibuya. Four mismatched street cars race three laps of the **Hikari-chō
Loop**, a figure-8 circuit that climbs a spiral ramp, crosses over its own
start straight on a bridge, and dives back down into the neon canyon.

## The hook

Brake early, slide clean, and turn your drift into boost. Tap the
handbrake while steering to drift — slip angle × speed fills the **drift
charge** meter, but touching a wall cancels it. Spend a full charge with
Shift for a 2–3 second **Spark Boost** (FOV kick + blue exhaust flame).
Late braking costs twice: speed *and* charge.

## The cars

| Car | Silhouette | Plays |
| --- | --- | --- |
| **KAZE R** | Low wedge coupe, tall rear wing, pearl white / red stripe | Balanced default |
| **MAME-BOX** | Tall tiny mint kei box van, white roof | Wins hairpins, loses on the expressway |
| **RAIJIN GT** | Long-nose violet fastback, gold wheels | Rocket on straights, handful on the drop |
| **HOTARU** | Flat wide hi-vis yellow wedge, black bonnet | Loose rear, fills the charge meter fastest |

The AI drives the other three on the racing line, with per-car skill
variation, gentle rubber-banding, slipstream (+6% top speed within 12 m)
and drift boosts of its own — positions change through the race and the
finish gap stays under two seconds.

## The track — Hikari-chō Loop (~1.9 km, lap ~55–65 s)

Neon Canyon (start/finish, gantry + checkered arch) → Scramble Hairpin
(~160° right across a zebra crossing) → Canal Esses → Spiral Ramp (540°
climb, ~14 m) → Overpass (look down at the straight below) → Expressway
Sweep (banked left) → Tower Drop (downhill to the Akari Tower) → Alley
Chicane (under paper lanterns) → finish.

## How to play

- **Arrows / WASD** — drive
- **Space** — handbrake (drift)
- **Shift** — spend a full drift charge as Spark Boost
- **R** — reset to the track
- **Esc** — pause
- **Mouse** — menus and car select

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
the four scripted moments used for the entry's screenshots.

## How to build the hand-in

```sh
node main.ts            # writes game/, screenshots/ and dossier.json to /output
MAKEFUN_OUTPUT_DIR=out node main.ts   # or to a directory of your choice
```

Runs twice with byte-identical output.

## License

MIT — see [LICENSE](LICENSE).
