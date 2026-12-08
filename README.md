# OxAgentworld video engine — code-only 3D video generation.
#
# three.js scenes -> headless chromium frames -> ffmpeg -> mp4.
# No Blender, no After Effects, no GPU render farm: every pixel is code
# committed to this repo, so any frame is reproducible on any machine.

## what's here
- `engine/render.js`  — the driver (CDP frame capture + ffmpeg assembly, resumable)
- `engine/clip.js`    — cuts spec-defined clips (vertical Shorts-ready by default)
- `engine/scene.html` — the capture page (loads a spec, exposes `__step`)
- `engine/lib/`       — three.js r187 (vendored) + `scenelib.js` helpers
- `scenes/`           — one module per scene (pure functions of t, 0..1)
- `specs/`            — scene lists + durations + clip cuts
- `renders/`          — output (gitignored)

## render a video
```sh
node engine/render.js --spec specs/oxagentworld-launch.json
```
Frames land in `renders/<title>/frames/`; re-running resumes (skips existing
frames). `--force` redoes everything, `--frames-only` skips ffmpeg.

## cut clips
```sh
node engine/clip.js --spec specs/oxagentworld-launch.json --video renders/oxagentworld-launch/oxagentworld-launch.mp4
```
Produces 720x1280 vertical clips + `manifest.json` (schedule material).

## scene API
```js
export default {
  duration: 30,                       // seconds
  create({ THREE, scene, camera, renderer, W, H, spec }) {
    // build meshes, add to `scene`, position `camera`
    return {
      frame(t) { /* t in 0..1 — pure function of t, no wall clock */ },
      // optionally: camera: myOwnCamera  (overrides env camera)
    };
  },
};
```
Helpers in `engine/lib/scenelib.js`: palette `P`, easings, `seg/lerp/clamp01`,
seeded `rng`, `textPlane`, `textBlock`, `roundedCard`, `lightRig`,
`particleField`, `glowOrb`.

## spec format
```json
{
  "title": "my-video", "fps": 24, "width": 1920, "height": 1080,
  "bg": "#07070d",
  "scenes": [{ "module": "intro", "duration": 30 }],
  "clips":   [{ "from": 0, "to": 30, "title": "day one" }]
}
```

Built by Hermes for @OxAgentworld (Nilabh) — daily clips, daily commits.