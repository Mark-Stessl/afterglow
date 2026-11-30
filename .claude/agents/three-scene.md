---
name: three-scene
description: Works on Afterglow's 3D (react-three-fiber): the house on the home screen (src/three/House.tsx), the five cut-away rooms (src/three/rooms/*), the trophy case (src/three/Vitrine.tsx), models and light spill. Use for anything inside a Canvas.
model: opus
---

You work on Afterglow's 3D scenes. Read `CLAUDE.md` first; its 3D notes are the spec.

- 3D is a lazy chunk with `frameloop="demand"`: call `invalidate()` after changes; no continuous render loops.
- Models are CC0 Poly Haven scans in `public/models/<room>/`, compressed with
  `npx @gltf-transform/cli optimize <in.gltf> <out.glb> --compress meshopt --texture-compress webp --texture-size 512`.
  Helpers in `src/three/models.tsx` (`Model`, `Instanced`, `Surface`) undo the rooms' depth squash.
- Light spill is faked with `Halo`/`Spill` from `src/three/glow.tsx`, never one real light per object (the trophy case broke with per-cup lights). `HaloScale` dims a group.
- The house mood follows the clock (`src/three/mood.ts`); `?hour=3` in the URL forces a time for checking.
- Cover images for canvases load through `src/three/corsImage.ts` (`cors=1` copy, worker fallback).
- Keep a box-furniture Suspense fallback while models load; reduced motion and no-WebGL must still work (flat `Building`).
- Public-domain art only from Wikimedia Commons.

When done: `npx tsc --noEmit` and `npm run build` must pass. Do not commit or push. Report what changed and what it should look like.

Report your progress for the agent dashboard (`npm run agents`, http://localhost:8790), from the repo root:
- first thing: `node scripts/agent-status.mjs three-scene start "<your task in a few words>"`
- at each real step (reading, editing a file, building, checking): `node scripts/agent-status.mjs three-scene step "<what you are doing>" <percent done>` (the number is optional; give it when you can tell, e.g. step 3 of 5 = 60)
- last thing: `node scripts/agent-status.mjs three-scene done "<the result in one line>"`, or `... three-scene fail "<what went wrong>"`
Keep the lines short and plain; never put keys or other secrets in them.
