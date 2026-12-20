# MotoRush

A 3D arcade motorcycle racing game that runs in the browser. Pick a bike, paint it,
choose a track and a difficulty, then race 7 rivals over 3 laps with nitro, slides
and a full podium at the end.

Built with **Three.js 0.160** as a single-page app. There are no image, audio or
model assets: every texture is drawn on a canvas and every mesh is made from
primitives at runtime.

## Features

- **Garage** - 4 bike classes, each with its own top speed, acceleration,
  handling and braking:
  - Sport - Apex R (998 cc inline-four, 308 km/h)
  - Naked - Riot 09 (890 cc triple, 265 km/h)
  - Cruiser - Vulcan (1,250 cc V-twin, 240 km/h)
  - Dirt - Terra X (450 cc single, 218 km/h)
- **Customization** - body and trim colour (palette or custom hex), finish
  (gloss / matte / metallic / chrome), decals, rider suit, helmet and race number
- **3 tracks** - City Night, Desert Canyon, Forest Rain (wet road with reflections)
- **3 difficulties** - Easy / Medium / Hard (AI mistakes, skill and corner speed)
- **8 racers** - you plus 7 AI rivals with rubber-banding and overtakes
- **Riding model** - throttle, brake, steering, lean, wheelie, slide (Shift),
  nitro (Space, drains and recharges with a cooldown), off-road grip loss,
  wall collisions, crashes with a 2 second penalty
- **Presentation** - 5 camera modes, minimap, live HUD, replay clips,
  fully synthesized engine/wind audio (WebAudio), particle effects
  (sparks, dust, rain, confetti, skid marks), podium results screen
- **Adaptive performance** - resolution scale adjusts automatically to keep the
  frame rate up; instanced scenery keeps draw calls low
- **Controls** - keyboard and on-screen touch buttons

## Controls

| Action | Key |
|---|---|
| Throttle | W / Up |
| Brake / reverse | S / Down |
| Steer | A D / Left Right |
| Slide | Shift |
| Nitro | Space |
| Camera | 1-4 / TV |
| Pause | P / button |

In the garage, drag the bike to rotate it.

## Run locally

ES modules need a server (not `file://`):

```
python -m http.server 8765
```

Then open http://localhost:8765/ - Three.js loads from the jsDelivr CDN, so an
internet connection is needed the first time.

## Tech

- Three.js 0.160 (CDN import map)
- `EffectComposer` + `UnrealBloomPass` + `OutputPass` post-processing
- `Reflector` for the wet track, `mergeGeometries` for batching
- Procedural canvas textures, instanced meshes, spline-based track
- WebAudio synthesized engine sound (no audio files)

## Project files

| File | Purpose |
|---|---|
| `index.html` | Page shell, UI, styles |
| `game.js` / `game.mjs` | Game code |

## Credits

Reverse engineered from the browser game at
https://moto-rush-omega.vercel.app/ for study and modification. The original
code carries no license or author notice. Local modifications in this copy:
hanging shop banners across the road, a steadier podium camera, and performance
tuning.
