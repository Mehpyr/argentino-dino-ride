# Argentino – Dino Ride

A small low-poly walking simulator for kids, based on the Argentinosaurus concept art
(dino with a bamboo hut and a terrace on its back). Walk around the terrace, take the
steering wheel and guide the dino through the valley to find all 10 golden stars.

**Start:** open `index.html` in a browser (double-click works, no server or internet needed).
Works with mouse + keyboard and on tablets: touch controls switch on automatically on touch devices,
or pick them in the menu under **Controls → Touch (tablet)** (the choice is remembered).

**Play online / install on a tablet:** <https://mehpyr.github.io/argentino-dino-ride/>
- iPad: open it in Safari → Share → **Add to Home Screen**.
- Android: open it in Chrome → ⋮ → **Install app** (or **Add to Home screen**).

It then starts full-screen from its own icon and also works offline.

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | walk on the terrace |
| Mouse (click to capture) or drag | look around |
| Shift / Space | run / jump |
| E | take / let go of the steering wheel, use the telescope, go to bed / get up |
| A / D (at the wheel) | steer |
| W / S (at the wheel) | faster / slower (Stop · Slow · Walk · Fast) |
| R | dino call (the mama and baby dino answer) |
| C | switch between terrace view and outside view (mouse wheel zooms) |
| M / Esc | sound on/off / pause |

## The level

- Valley surrounded by mountains, with a volcano in the distance, a pond to wade through,
  a lookout hill, araucaria forests, rocks, flowers and flying pterosaurs.
- 10 stars with light beacons and a minimap; collecting all of them starts a firework.
- A wild mama dino and her baby wander around their meadow.
- On the dino: terrace with railing, steering wheel with speed lever and reins to the
  bridle, bamboo hut (door, windows, bed with patchwork blanket and teddy, nightstand,
  treasure chest), telescope, benches and crates.

## Day and night

- Time runs by itself (clock top left): a full day takes about 13 minutes, nights pass twice as fast.
  The game starts at 9:30.
- At dusk lanterns light up, then come stars, the moon and fireflies. Birds fly off, crickets
  and an owl can be heard, and the wild dinos fall asleep (with Zzz).
- Go into the hut and press **E** at the bed. During the day you take a nap until evening (21:00).
  At night you sleep until the next morning (7:30). Your dino stops and sleeps too.
  When you wake up, press **E** (or walk) to get up.

## Files

| File | Content |
| --- | --- |
| `js/world.js` | terrain, pond, sky, plants, rocks, volcano, stars, birds, particles |
| `js/daynight.js` | day/night cycle: sun, moon, night sky, fireflies, lanterns, sleeping Zzz |
| `js/dino-model.js` | low-poly dino (body, harness, neck, head, tail, legs) |
| `js/dino-platform.js` | terrace, hut, props, steering wheel, telescope |
| `js/dino.js` | dino walking, terrain following, leg IK, reins |
| `js/player.js` | the kid on the terrace (walking, collisions, wheel/telescope/bed) |
| `js/hud.js` / `js/main.js` | texts (EN/DE), HUD, minimap, touch controls / game loop, input, NPC dinos |
| `js/audio.js` | all sounds, synthesized with WebAudio |
| `manifest.webmanifest`, `sw.js`, `icons/` | app install data, offline cache, app icon (`icons/icon.svg` is the source) |
| `.github/workflows/pages.yml` | publishes the game on GitHub Pages |

## Tweaking

- Star positions: `G.WORLD.STARS` in `js/world.js` (`TOUR` keeps a tree-free route through them).
- Dino speeds: `GEARS` in `js/main.js`; terrace/hut/wheel layout: `G.DINO` in `js/dino-model.js`.
- Day length: `HOUR_SECONDS` (real seconds per game hour) in `G.DAYNIGHT` in `js/daynight.js`;
  there you also find the start time, nap/wake-up times and the sky colors.
- URL options: `?lang=de` or `?lang=en`, `?view=orbit`, `?q=low` (no shadows, for slow devices),
  `?time=21` (start at a given hour, e.g. to test the night).

## Publishing

- Every push to `main` publishes the game on GitHub Pages (Settings → Pages → Source: **GitHub Actions**).
- The workflow writes the commit id into `sw.js`. Installed copies then download the new version in the
  background and show it on their next start.
- If you add a file, also add it to `FILES` in `sw.js` so it is available offline.

Uses three.js r149 (MIT, see `js/lib/THREE-LICENSE.txt`). All models are generated in code.
