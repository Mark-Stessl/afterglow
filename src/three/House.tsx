/**
 * The 3D overview as a house at night: a modern white house (modelled in Blender, see HouseModel) with a dark
 * hipped roof, a gable over the cinema, a porch on columns, and lit grounds. Behind its big windows sit our five cut-away rooms (the same scenes as before), so you look
 * into them from outside. Upstairs: living room, cinema, game room. Downstairs: bookshelf (reading room), the front
 * door, trophy room. A glass label on every window and a click on the window walks you in.
 * Lazy chunk, frameloop "demand": it only renders while the camera moves.
 */
import { houseMood, seasonDate, winter, type Mood, type MoodName } from './mood';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, useGLTF, useTexture } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { createContext, Suspense, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { ROOMS, type RoomId } from '../rooms';
import { Halo, HaloScale } from './glow';
import { modelUrl } from './models';
import { B, Cy, type V3 } from './parts';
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

/* ---------- textures ---------- */

function useTiled(name: string, rx: number, ry: number) {
  const [map, nor] = useTexture([modelUrl(`house/${name}_diff.webp`), modelUrl(`house/${name}_nor.webp`)]);
  return useMemo(() => {
    const a = map.clone(), b = nor.clone();
    [a, b].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; });
    a.colorSpace = THREE.SRGBColorSpace;
    return { map: a, normalMap: b };
  }, [map, nor, rx, ry]);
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
const SNOW_GLOW: Record<MoodName, number> = { evening: 0.3, night: 0.26, dawn: 0.16, day: 0.04 };

let snowParts: { box: THREE.BoxGeometry; tip: THREE.CylinderGeometry; mat: THREE.MeshStandardMaterial; patch: THREE.MeshStandardMaterial } | null = null;
/** One box geometry and one material, shared by every bit of snow (sized by scale). */
function snow(mood?: Mood) {
  if (!snowParts) {
    const mat = new THREE.MeshStandardMaterial({ color: '#e9eef7', roughness: 0.93, emissive: '#4a5a82', emissiveIntensity: 0.2 });
    // soft, uneven patches for the ground: a few overlapping blobs fading out
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 7; i++) {
      const x = 64 + Math.cos(i * 2.4) * 11 * (i % 3), y = 64 + Math.sin(i * 2.4) * 8 * (i % 3), r = 30 + (i * 11) % 22;
      const rg = g.createRadialGradient(x, y, 2, x, y, r);
      rg.addColorStop(0, 'rgba(255,255,255,.3)'); rg.addColorStop(0.6, 'rgba(255,255,255,.12)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    }
    const patch = mat.clone();
    Object.assign(patch, { alphaMap: new THREE.CanvasTexture(c), color: new THREE.Color('#bfc8d8'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    snowParts = { box: new THREE.BoxGeometry(1, 1, 1), tip: new THREE.CylinderGeometry(0.02, 0.18, 0.75, 9), mat, patch };
  }
  if (mood) { snowParts.mat.emissiveIntensity = SNOW_GLOW[mood.name]; snowParts.patch.emissiveIntensity = 0; }
  return snowParts;
}

/** A slab of snow (only drawn in winter). */
function Snow({ p, s, rot }: { p: V3; s: V3; rot?: V3 }) {
  const on = useContext(Snowy);
  if (!on) return null;
  const { box, mat } = snow();
  return <mesh geometry={box} material={mat} position={p} scale={s} rotation={rot} />;
}

/** Snow on the ground: drifts against the flower beds, a layer on the beds, the fountain's lawn ring. */
function GroundSnow() {
  const { patch, mat } = snow();
  const spots: [number, number, number, number][] = [ // x, z, width, depth
    // drifted against the flower beds in front of the house
    [-6.4, ZW + 1.75, 6.2, 1.5], [6.4, ZW + 1.75, 6.2, 1.5],
    // (loose patches out on the lawn read as floating ovals from the camera: left out on purpose)
  ];
  return (
    <group>
      {spots.map(([x, z, w, d], i) => (
        <mesh key={i} material={patch} position={[x, 0.012, z]} rotation={[-Math.PI / 2, 0, (i % 3) * 0.4]}>
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
      {/* a thin layer on the flower beds */}
      {[-1, 1].map(sx => <Snow key={sx} p={[sx * (HW / 2 + 1.3), 0.175, ZW + 0.65]} s={[HW - 3.3, 0.03, 1.04]} />)}
      {/* the lawn ring around the fountain */}
      <mesh material={mat} position={[0, 0.245, ZW + 9]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.42, 3.5, 48]} />
      </mesh>
    </group>
  );
}

/* ---------- the house ---------- */

/** The front wall with the window and door openings cut out, in stone. */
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

/** Driveway, lawn, plinth, hedges, little conifers, path lights, uplights on the stone. */
function Grounds() {
  const paving = useTiled('slate_driveway', 14, 9);
  const bushes = useMemo(() => {
    const out: { p: V3; s: number }[] = [];
    for (let x = -HW + 0.5; x <= HW - 0.4; x += 0.62) {
      if (Math.abs(x) < 2.8) continue; // the porch steps
      out.push({ p: [x, 0.38, ZW + 0.55 + ((x * 7.3) % 0.2)], s: 0.42 + ((x * 13.1) % 0.12) });
    }
    return out;
  }, []);
  const lamps = [-11, -7.5, -4, 4, 7.5, 11];
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1d3322', roughness: 0.95, flatShading: true }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const on = useContext(Snowy), k = on ? COSY : 1;
  useEffect(() => {
    const m = ref.current; if (!m) return;
    const o = new THREE.Object3D();
    bushes.forEach((b, i) => { o.position.set(...b.p); o.scale.set(b.s, b.s * 0.85, b.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true;
    // winter: a flattened white cap on each bush, poking just out of its top
    const c = caps.current; if (!c) return;
    bushes.forEach((b, i) => { o.position.set(b.p[0], b.p[1] + b.s * 0.51, b.p[2]); o.scale.set(b.s * 0.82, b.s * 0.38, b.s * 0.82); o.rotation.y = i; o.updateMatrix(); c.setMatrixAt(i, o.matrix); });
    c.instanceMatrix.needsUpdate = true;
  }, [bushes, on]);
  return (
    <group>
      {/* wet slate driveway: low roughness so the lights catch in it */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 8]}>
        <planeGeometry args={[70, 36]} />
        <meshStandardMaterial {...paving} color="#a9abb4" roughness={0.28} metalness={0.1} envMapIntensity={1.2} />
      </mesh>
      {/* flower bed and hedge along the front */}
      <B p={[-HW / 2 - 1.3, 0.08, ZW + 0.65]} s={[HW - 3.2, 0.16, 1.1]} c="#16231a" r={1} />
      <B p={[HW / 2 + 1.3, 0.08, ZW + 0.65]} s={[HW - 3.2, 0.16, 1.1]} c="#16231a" r={1} />
      <instancedMesh ref={ref} args={[geo, mat, bushes.length]} />
      {on && <instancedMesh ref={caps} args={[geo, snow().mat, bushes.length]} />}
      {on && <GroundSnow />}
      {/* little conifers between the bays and at the corners */}
      {[-HW + 0.2, -BAY / 2, BAY / 2, HW - 0.2].map(x => (
        <group key={x} position={[x, 0, ZW + 0.75]}>
          <Cy p={[0, 1.45, 0]} rt={0.02} rb={0.55} h={2.7} seg={9} c="#18301e" r={0.95} />
          {on && <mesh geometry={snow().tip} material={snow().mat} position={[0, 2.43, 0]} />}
          <Halo p={[0, 1.2, -0.3]} size={[1.2, 3.2]} color="#ffcf8a" strength={0.18} />
        </group>
      ))}
      {/* uplights washing the stone between the windows */}
      {[-BAY / 2, BAY / 2].map(x => (
        <Halo key={x} p={[x, 4.4, ZW + 0.05]} size={[1.8, 9.5]} color="#ffbf73" strength={0.42} />
      ))}
      {[-HW + 0.5, HW - 0.5].map(x => (
        <Halo key={x} p={[x, 3.6, ZW + 0.05]} size={[1.3, 7.5]} color="#ffbf73" strength={0.3} />
      ))}
      <Halo p={[0, YT + 1.4, ZW + 0.05]} size={[3.4, 3.2]} color="#ffbf73" strength={0.3} />
      {/* window light falling on the driveway */}
      {(['reading', 'trophies'] as RoomId[]).map(id => (
        <Halo key={id} p={[SLOT[id].x, 0.02, ZW + 3.2]} rot={[-Math.PI / 2, 0, 0]} size={[4.6, 5]} color={cosy('#ffc681', on)} strength={0.28 * k} />
      ))}
      <Halo p={[0, 0.02, ZW + 4]} rot={[-Math.PI / 2, 0, 0]} size={[3.6, 6]} color={cosy('#ffb060', on)} strength={0.32 * k} />
      {/* path lights */}
      {lamps.map(x => (
        <group key={x} position={[x, 0, ZW + 4.6]}>
          <B p={[0, 0.4, 0]} s={[0.08, 0.8, 0.08]} c="#151515" />
          <B p={[0, 0.84, 0]} s={[0.16, 0.1, 0.16]} c="#ffe0a8" e="#ffc06a" ei={4} />
          <Halo p={[0, 0.02, 0]} rot={[-Math.PI / 2, 0, 0]} size={[2.4, 2.4]} color="#ffc06a" strength={0.55} />
        </group>
      ))}
    </group>
  );
}

/** Trees against the sky behind and beside the house. */
function Trees() {
  const spots = useMemo(() => {
    const out: { p: V3; s: number }[] = [];
    const add = (x: number, z: number, s: number) => out.push({ p: [x, s * 0.9 + 2, z], s });
    for (let i = 0; i < 9; i++) add(-HW - 2.5 - i * 2.1, -2 - (i % 3) * 2.4, 3 + (i % 4) * 0.7);
    for (let i = 0; i < 9; i++) add(HW + 2.5 + i * 2.1, -2 - (i % 3) * 2.4, 3 + ((i + 2) % 4) * 0.7);
    for (let i = 0; i < 8; i++) add(-12 + i * 3.4, -9 - (i % 2) * 2, 3.6 + (i % 3) * 0.8);
    return out;
  }, []);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 3), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#0f1c14', roughness: 1 }), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current; if (!m) return;
    const o = new THREE.Object3D();
    spots.forEach((t, i) => { o.position.set(...t.p); o.scale.set(t.s, t.s * 1.25, t.s); o.rotation.y = i; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.instanceMatrix.needsUpdate = true;
  }, [spots]);
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} />;
}

/** A round fountain on the driveway in front of the door: stone basin, lit water, a few jets. */
function Fountain() {
  const z = ZW + 9;
  return (
    <group position={[0, 0, z]}>
      <Cy p={[0, 0.12, 0]} rt={3.6} rb={3.7} h={0.24} seg={48} c="#1d3322" r={0.95} />
      <Cy p={[0, 0.3, 0]} rt={2.3} rb={2.35} h={0.5} seg={48} c="#bdb4a6" r={0.8} />
      <Cy p={[0, 0.5, 0]} rt={2.1} rb={2.1} h={0.1} seg={48} c="#7fb7d6" e="#6fb6e8" ei={0.6} r={0.1} m={0.3} />
      <Cy p={[0, 0.9, 0]} rt={0.35} rb={0.5} h={0.8} seg={20} c="#bdb4a6" r={0.8} />
      <Cy p={[0, 1.32, 0]} rt={0.9} rb={0.7} h={0.14} seg={32} c="#bdb4a6" r={0.8} />
      {/* jets: thin glowing cones */}
      <Cy p={[0, 2.1, 0]} rt={0.02} rb={0.12} h={1.5} seg={10} c="#e9f6ff" e="#d8efff" ei={1.6} />
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return (
        <Cy key={i} p={[Math.cos(a) * 1.5, 0.95, Math.sin(a) * 1.5]} rot={[Math.sin(a) * -0.35, 0, Math.cos(a) * 0.35]} rt={0.01} rb={0.05} h={0.9} seg={6} c="#e9f6ff" e="#d8efff" ei={1.3} />
      ); })}
      <Halo p={[0, 1.4, 0.4]} size={[3.4, 3.2]} color="#ffe2b0" strength={0.35} />
      <Halo p={[0, 0.03, 0]} rot={[-Math.PI / 2, 0, 0]} size={[9, 9]} color="#ffc27a" strength={0.3} />
      {/* little lights around the bed */}
      {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return (
        <B key={i} p={[Math.cos(a) * 3.3, 0.32, Math.sin(a) * 3.3]} s={[0.12, 0.12, 0.12]} c="#ffe0a8" e="#ffc06a" ei={4} />
      ); })}
    </group>
  );
}

function Sky({ mood }: { mood: Mood }) {
  const tex = useMemo(() => skyTexture(mood), [mood]);
  return (
    <mesh position={[0, 12, -30]}>
      <planeGeometry args={[150, 60]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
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
    if (cold) snow(mood);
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
        <Trees />
        <HaloScale.Provider value={mood.outdoor}>
          <HouseModel />
          <Grounds />
          <Fountain />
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
