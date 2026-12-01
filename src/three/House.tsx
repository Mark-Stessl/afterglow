/**
 * The 3D overview as a house at night: a modern white house (modelled in Blender, see HouseModel) with a dark
 * hipped roof, a gable over the cinema, a porch on columns, and lit grounds. Behind its big windows sit our five cut-away rooms (the same scenes as before), so you look
 * into them from outside. Upstairs: living room, cinema, game room. Downstairs: bookshelf (reading room), the front
 * door, trophy room. A glass label on every window and a click on the window walks you in.
 * Lazy chunk, frameloop "demand": it only renders while the camera moves.
 */
import { houseMood, seasonDate, winter, type Mood, type MoodName } from './mood';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { createContext, Suspense, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { ROOMS, type RoomId } from '../rooms';
import { Halo, HaloScale } from './glow';
import { modelUrl } from './models';
import { Cinema } from './rooms/Cinema';
import { Games } from './rooms/Games';
import { Living } from './rooms/Living';
import { Reading } from './rooms/Reading';
import { Trophies } from './rooms/Trophies';
import { D, DEPTH, H, LIGHT, WIDTH } from './scene';

export interface HouseNav {
  /** Camera pan (x, metres) on narrow screens; the whole house shows on wide ones. */
  x: number;
  target: number;
  dragging: boolean;
  /** Room being entered (index in ROOMS), or null. */
  entering: number | null;
  reduced: boolean;
  invalidate?: () => void;
  /** The room labels (DOM, owned by the page): the camera places them over their windows every frame. */
  labels: (HTMLElement | null)[];
}

const FOV = 34;
const BAY = 6.2;
const Y0 = 0.55;            // ground floor level (the house stands on a plinth)
const Y1 = Y0 + H + 0.95;   // first floor
const YT = Y1 + H + 0.75;   // top of the front wall
const ZF = (D / 2) * DEPTH; // front plane of the rooms
const WALL = 0.42;
const ZW = ZF + 0.02 + WALL; // front face of the wall
const HW = 1.5 * BAY + 0.55; // half the house width

/** Where each room sits in the house. */
const SLOT: Record<RoomId, { x: number; y: number }> = {
  living: { x: -BAY, y: Y1 }, cinema: { x: 0, y: Y1 }, games: { x: BAY, y: Y1 },
  reading: { x: -BAY, y: Y0 }, trophies: { x: BAY, y: Y0 },
};
const opening = (id: RoomId) => {
  const w = WIDTH[id] - 0.4, h = H - 0.6, s = SLOT[id];
  return { x: s.x, y: s.y + 0.32 + h / 2, w, h };
};
const DOOR = { x: 0, y: Y0 + 1.65, w: 2.3, h: 3.3 };

/** Height a portrait screen shows: the plinth to the gable tops. */
const PHONE_H = YT + 5.6;
/** Height the wide view shows: driveway in front up to the sky over the roof. */
const SPAN_H = YT + 13;
export const panLimit = (aspect: number) => {
  const vis = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * aspect * distFor(aspect);
  return Math.max(0, HW + 0.8 - vis / 2);
};
function distFor(aspect: number) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  if (aspect < 1) return PHONE_H / 2 / t; // portrait: fit the height, drag along the width
  return Math.max(SPAN_H / 2 / t, (2 * HW + 5) / 2 / (t * aspect));
}

/** Dusk sky: deep blue above, a last glow at the horizon, a few soft clouds. */
function skyTexture(m: Mood) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, m.sky[0]); grad.addColorStop(0.45, m.sky[1]); grad.addColorStop(0.78, m.sky[2]); grad.addColorStop(1, m.sky[3]);
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.globalAlpha = m.name === 'day' ? 0.32 : 0.18;
  const cloud = new THREE.Color(m.clouds), rgb = `${Math.round(cloud.r * 255)},${Math.round(cloud.g * 255)},${Math.round(cloud.b * 255)}`;
  for (let i = 0; i < 14; i++) {
    const x = (i * 97) % 512, y = 150 + ((i * 53) % 220), r = 60 + ((i * 31) % 90);
    const cg = g.createRadialGradient(x, y, 4, x, y, r);
    cg.addColorStop(0, `rgb(${rgb})`); cg.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = cg; g.save(); g.translate(x, y); g.scale(2.6, 0.45); g.translate(-x, -y); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- winter ---------- */

/** December and January: snow on the roofs, sills and hedges, and the windows a little warmer (see `winter` in mood.ts). */
const Snowy = createContext(false);
/** How much stronger the window, porch and lantern light is in winter. */
const COSY = 1.35;
/** Pulls a light colour towards warm lamplight in winter. */
const cosy = (c: string, on: boolean) => on ? `#${new THREE.Color(c).lerp(new THREE.Color('#ffa75a'), 0.3).getHexString()}` : c;
/** Snow keeps a little of its own pale light (moonlight off the snow), most at night, hardly any by day. */
/* (snow on the ground and hedges belonged to the old hand-built garden; the Blender garden has none yet) */

/**
 * The house itself, modelled in Blender (art/house.blend, exported to public/models/house/house.glb): white render on
 * a dark plinth, a low dark hipped roof with a gable and an arched window over the cinema, a porch roof on white
 * columns with a glass balcony over the door. Its openings sit exactly where the rooms (SLOT, opening) and the door
 * (DOOR) are; materials keep their Blender names. The lamps and glass in it glow a little warmer in winter.
 */
const GLOW: Record<string, number> = { DoorGlass: 0.3, OculusGlow: 0.35, WallLamp: 0.6, HallGlow: 0.8 };
function HouseModel() {
  const on = useContext(Snowy), k = on ? COSY : 1;
  const { scene } = useGLTF(modelUrl('house/house.glb'));
  const obj = useMemo(() => {
    const root = scene.clone(true);
    root.traverse(n => {
      const mesh = n as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mesh.material = mat;
      if (mat.name === 'GlassRail') Object.assign(mat, { transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.05 });
      if (mat.name === 'Render' || mat.name === 'RenderShade') mat.envMapIntensity = 0.35;
      // Blender's emission strengths are for its own renderer: tone them down for the app's bloom
      if (mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0) mat.userData.glow = mat.emissiveIntensity * (GLOW[mat.name] ?? 0.5);
    });
    return root;
  }, [scene]);
  useEffect(() => {
    obj.traverse(n => {
      const mat = (n as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (mat?.userData?.glow != null) mat.emissiveIntensity = mat.userData.glow * k;
    });
  }, [obj, k]);
  return <primitive object={obj} />;
}

/** Faint glass in each window opening, over the room behind it (the frames are part of the house model). */
function Window({ id }: { id: RoomId }) {
  const o = opening(id);
  return (
    <mesh position={[o.x, o.y, ZF + 0.06]}>
      <planeGeometry args={[o.w, o.h]} />
      <meshStandardMaterial color="#cfe0ff" transparent opacity={0.07} roughness={0.05} metalness={0.6} depthWrite={false} />
    </mesh>
  );
}

/** Light from the hall behind the door and from the four wall lights on the front (the lamps are in the model). */
function PorchLights() {
  const on = useContext(Snowy), k = on ? COSY : 1;
  const lamps: [number, number][] = [[-1.55, Y0 + 2.6], [1.55, Y0 + 2.6], [-2.85, 10.1], [2.85, 10.1]];
  return (
    <group>
      <Halo p={[DOOR.x, DOOR.y + 0.4, ZF - 0.4]} size={[2.6, 2.6]} color={cosy('#ffb36b', on)} strength={0.55 * k} />
      {lamps.map(([x, y]) => <Halo key={`${x},${y}`} p={[x, y, ZW + 0.06]} size={[1.3, 2.4]} color={cosy('#ffc27a', on)} strength={0.42 * k} />)}
    </group>
  );
}

/* ---------- garden ---------- */

/** The fountain sits in a turning circle in front of the house (see art/house.blend, collection AfterglowGarden). */
const FZ = ZW + 10.5;
/** Bollard lights in the garden model: along the drive, round the turning circle, by the house corners. */
const BOLLARDS: [number, number][] = [
  ...[19, 23, 27, 31].flatMap(d => [[-3.7, ZW + d], [3.7, ZW + d]] as [number, number][]),
  ...Array.from({ length: 8 }, (_, k) => { const a = Math.PI * (k + 0.5) / 4; return [Math.cos(a) * 7.9, FZ + Math.sin(a) * 7.9] as [number, number]; }),
  [-(HW + 1.8), ZW + 1.6], [HW + 1.8, ZW + 1.6],
];
const GARDEN_GLOW: Record<string, number> = { BollardLight: 0.7 };

/**
 * The garden, modelled in Blender: lawn and paving with real textures (Poly Haven CC0), a turning circle with a
 * stone fountain and falling water, a clipped hedge, firs in planters, bollards, and the scanned trees as cut-out
 * cards (two crossed panels each, so they stay light enough for phones).
 */
function GardenModel() {
  const { scene } = useGLTF(modelUrl('garden/garden.glb'));
  const obj = useMemo(() => {
    const root = scene.clone(true);
    root.traverse(n => {
      const mesh = n as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mesh.material = mat;
      if (mat.name.startsWith('Card')) Object.assign(mat, { transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, depthWrite: true });
      else if (mat.name === 'Water') Object.assign(mat, { transparent: true, depthWrite: false, roughness: 0.05, metalness: 0.2 });
      else if (mat.name === 'WaterFall') Object.assign(mat, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
      if (mat.name === 'Lawn' || mat.name === 'Paving') mat.envMapIntensity = 0.4;
      if (mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0) mat.emissiveIntensity *= GARDEN_GLOW[mat.name] ?? 1;
      if (mat.transparent) mesh.renderOrder = 2;
    });
    return root;
  }, [scene]);
  return <primitive object={obj} />;
}

/** Pools of light in the garden: under the bollards, on the fountain, the uplights on the facade, window light on the paving. */
function GardenLights() {
  const on = useContext(Snowy), k = on ? COSY : 1;
  return (
    <group>
      {BOLLARDS.map(([x, z]) => <Halo key={`${x.toFixed(2)},${z.toFixed(2)}`} p={[x, 0.03, z]} rot={[-Math.PI / 2, 0, 0]} size={[2.6, 2.6]} color="#ffc06a" strength={0.5} />)}
      <Halo p={[0, 1.8, FZ + 0.5]} size={[4.6, 4.2]} color="#d8ecff" strength={0.22} />
      <Halo p={[0, 0.04, FZ]} rot={[-Math.PI / 2, 0, 0]} size={[10, 10]} color="#a9d6ff" strength={0.16} />
      {[-BAY / 2, BAY / 2].map(x => <Halo key={x} p={[x, 4.4, ZW + 0.05]} size={[1.8, 9.5]} color="#ffbf73" strength={0.38} />)}
      {[-HW + 0.5, HW - 0.5].map(x => <Halo key={x} p={[x, 3.6, ZW + 0.05]} size={[1.3, 7.5]} color="#ffbf73" strength={0.28} />)}
      {(['reading', 'trophies'] as RoomId[]).map(id => (
        <Halo key={id} p={[SLOT[id].x, 0.03, ZW + 2.6]} rot={[-Math.PI / 2, 0, 0]} size={[4.6, 4]} color={cosy('#ffc681', on)} strength={0.26 * k} />
      ))}
      <Halo p={[0, 0.03, ZW + 3.4]} rot={[-Math.PI / 2, 0, 0]} size={[3.6, 5]} color={cosy('#ffb060', on)} strength={0.3 * k} />
    </group>
  );
}

/** A moon: a pale disc with soft darker seas, painted once. */
function moonTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const base = g.createRadialGradient(110, 100, 10, 128, 128, 128);
  base.addColorStop(0, '#fbf6e6'); base.addColorStop(0.75, '#eee4c8'); base.addColorStop(1, '#d9cba6');
  g.fillStyle = base; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.13; g.fillStyle = '#8f876f';
  for (const [x, y, r] of [[96, 92, 30], [150, 80, 22], [140, 140, 36], [86, 160, 20], [176, 170, 16], [120, 196, 14]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Star field: two sizes of points scattered over the upper sky (none by day, a few at dawn). */
function starGeometry(n: number, seed: number) {
  const pos = new Float32Array(n * 3);
  let x = seed;
  const rnd = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  for (let i = 0; i < n; i++) { pos[i * 3] = -72 + rnd() * 144; pos[i * 3 + 1] = 9 + Math.pow(rnd(), 0.7) * 33; pos[i * 3 + 2] = -29.6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return g;
}
const STARS: Record<MoodName, number> = { night: 1, evening: 0.7, dawn: 0.25, day: 0 };

function Sky({ mood }: { mood: Mood }) {
  const tex = useMemo(() => skyTexture(mood), [mood]);
  const moon = useMemo(moonTexture, []);
  const small = useMemo(() => starGeometry(Math.round(380 * STARS[mood.name]), 7), [mood]);
  const big = useMemo(() => starGeometry(Math.round(60 * STARS[mood.name]), 91), [mood]);
  const day = mood.name === 'day';
  return (
    <group>
      <mesh position={[0, 12, -30]}>
        <planeGeometry args={[150, 60]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {STARS[mood.name] > 0 && <>
        <points geometry={small}><pointsMaterial color="#e8eeff" size={0.16} sizeAttenuation transparent opacity={0.75 * STARS[mood.name]} toneMapped={false} depthWrite={false} /></points>
        <points geometry={big}><pointsMaterial color="#ffffff" size={0.3} sizeAttenuation transparent opacity={0.9 * STARS[mood.name]} toneMapped={false} depthWrite={false} /></points>
      </>}
      <group position={[-23, 25, -29.4]}>
        <Halo p={[0, 0, -0.1]} size={[14, 14]} color="#cfdcff" strength={day ? 0.05 : 0.32} />
        <mesh><circleGeometry args={[1.5, 48]} /><meshBasicMaterial map={moon} transparent opacity={day ? 0.35 : 1} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

/* ---------- rooms, labels, camera ---------- */

const ROOM_VIEW: Record<RoomId, (p: { w: number }) => ReactNode> = {
  cinema: p => <Cinema {...p} />, games: p => <Games {...p} />, living: p => <Living {...p} />,
  reading: p => <Reading {...p} />, trophies: p => <Trophies {...p} />,
};

function RoomBehind({ i, onPick }: { i: number; onPick: (i: number) => void }) {
  const id = ROOMS[i].id, s = SLOT[id], o = opening(id);
  const on = useContext(Snowy);
  return (
    <group>
      <group position={[s.x, s.y, 0]}>
        <group scale={[1, 1, DEPTH]}>{ROOM_VIEW[id]({ w: WIDTH[id] })}</group>
      </group>
      {/* the room's own light on the stone around its window */}
      <Halo p={[o.x, o.y, ZW + 0.03]} size={[o.w + 1.6, o.h + 1.4]} color={cosy(LIGHT[id], on)} strength={on ? 0.15 : 0.1} />
      <mesh position={[o.x, o.y, ZW + 0.2]}
        onClick={e => { e.stopPropagation(); onPick(i); }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}>
        <planeGeometry args={[o.w, o.h]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Rig({ nav }: { nav: HouseNav }) {
  const { camera, size, invalidate } = useThree();
  const enter = useRef(0);
  const look = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.05);
    const aspect = size.width / size.height;
    const lim = panLimit(aspect);
    nav.target = Math.max(-lim, Math.min(lim, nav.target));
    if (!nav.dragging) {
      nav.x += (nav.target - nav.x) * (nav.reduced ? 1 : 1 - Math.exp(-step * 6));
      if (Math.abs(nav.target - nav.x) < 0.001) nav.x = nav.target;
    }
    nav.x = Math.max(-lim - 0.6, Math.min(lim + 0.6, nav.x));
    const goal = nav.entering != null ? 1 : 0;
    enter.current += (goal - enter.current) * (nav.reduced ? 1 : 1 - Math.exp(-step * 3.4));

    const dist = distFor(aspect);
    const cy = aspect < 1 ? PHONE_H / 2 - 0.4 : SPAN_H / 2 - 4.2;
    let px = nav.x, py = cy + 0.8, pz = ZW + dist, lx = nav.x, ly = cy;
    if (nav.entering != null) {
      const id = ROOMS[nav.entering].id, o = opening(id), k = enter.current;
      const tz = ZF + 0.4;
      px += (o.x - px) * k; py += (o.y + 0.3 - py) * k; pz += (tz - pz) * k;
      lx += (o.x - lx) * k; ly += (o.y - ly) * k;
    }
    camera.position.set(px, py, pz);
    look.set(lx, ly, 0);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    // the labels follow their windows
    ROOMS.forEach((room, i) => {
      const el = nav.labels[i];
      if (!el) return;
      const o = opening(room.id);
      tmp.set(o.x, o.y + o.h * 0.1, ZW + 0.3).project(camera);
      el.style.transform = `translate(-50%, -50%) translate(${(tmp.x + 1) / 2 * size.width}px, ${(1 - tmp.y) / 2 * size.height}px)`;
      el.style.opacity = nav.entering != null ? '0' : '1';
    });
    if (nav.x !== nav.target || Math.abs(goal - enter.current) > 0.001) invalidate();
  });
  return null;
}

export default function House({ nav, onReady, onPick }: { nav: HouseNav; onReady: () => void; onPick: (i: number) => void }) {
  useEffect(() => () => { document.body.style.cursor = ''; }, []);
  // the light follows the clock (read once per visit to the home screen)
  // ?hour=3 to look at another time, ?month=12 for the winter look
  const { mood, cold } = useMemo(() => {
    const q = new URLSearchParams(location.search), h = q.get('hour');
    const mood = houseMood(h ? Number(h) : undefined), cold = winter(seasonDate(q.get('month')));
    return { mood, cold };
  }, []);
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ fov: FOV, near: 0.1, far: 140, position: [0, 6, 30] }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onCreated={state => {
        state.scene.background = new THREE.Color(mood.background);
        state.scene.fog = new THREE.Fog(mood.fog, 70, 150);
        nav.invalidate = state.invalidate;
      }}
    >
      <hemisphereLight args={['#6a6478', '#1a1712', mood.hemi]} />
      <ambientLight intensity={mood.ambient} />
      {/* moonlight from the left, cool (a low sun by day) */}
      <directionalLight position={[-12, 18, 20]} intensity={mood.key.intensity} color={mood.key.color} />
      <Environment resolution={128} frames={1} environmentIntensity={0.35}>
        <Lightformer form="rect" intensity={2.5} color="#ffe3b8" position={[0, 4, 2]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[-5, 2, 3]} scale={[3, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffd29a" position={[5, 2, 3]} scale={[3, 4, 1]} />
      </Environment>
      <Rig nav={nav} />
      <Suspense fallback={null}>
       <Snowy.Provider value={cold}>
        <Ready onReady={onReady} />
        <Sky mood={mood} />
        <HaloScale.Provider value={mood.outdoor}>
          <HouseModel />
          <GardenModel />
          <GardenLights />
        </HaloScale.Provider>
        <PorchLights />
        {ROOMS.map(r => <Window key={r.id} id={r.id} />)}
        {ROOMS.map((_, i) => <RoomBehind key={i} i={i} onPick={onPick} />)}
       </Snowy.Provider>
      </Suspense>
      <EffectComposer multisampling={4}>
        <N8AO halfRes quality="performance" aoRadius={0.55} distanceFalloff={0.6} intensity={2.2} color="#000000" />
        <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.2} intensity={0.9} radius={0.75} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  );
}

/** Tells the page the house is drawn (after the textures above it in the Suspense have loaded). */
function Ready({ onReady }: { onReady: () => void }) {
  const { invalidate } = useThree();
  useEffect(() => {
    invalidate();
    requestAnimationFrame(() => { invalidate(); requestAnimationFrame(() => { invalidate(); onReady(); }); });
    // shaders and the environment map can finish after the first frames: draw a few more (as the trophy case does)
    const ids = [50, 300, 1000, 2500].map(ms => setTimeout(() => invalidate(), ms));
    return () => ids.forEach(clearTimeout);
  }, [onReady, invalidate]);
  return null;
}
