/**
 * Home consoles for the "open a game" stage, drawn after the real hardware (front view, lying flat):
 * PS5, PS4, PS3, PS2, PS1, Xbox Series X, Xbox One, Xbox 360, original Xbox, Wii, Wii U, GameCube, N64.
 * All share one 200 × 56 frame with the disc slot (or lid, or cartridge slot) in the middle, so the disc
 * or cartridge rises out of the right place. Lights use the stage's `g-led` class so they switch on with it.
 * Shapes and colours only; no console logos.
 */
import type { CSSProperties, ReactNode } from 'react';

/** A light's own colour once the stage switches on (Xbox green, N64 red …). */
const led = (c: string) => ({ '--led': c } as CSSProperties);

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 200 56" className="h-auto w-full overflow-visible" aria-hidden="true">{children}</svg>
);
/** Soft shadow on the board under a console. */
const Shadow = ({ x = 10, w = 180 }: { x?: number; w?: number }) => <ellipse cx={x + w / 2} cy="55" rx={w / 2} ry="2.2" fill="rgba(0,0,0,.35)" />;

function PS5() {
  return (
    <Svg>
      <defs>
        <linearGradient id="p5w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".6" stopColor="#eceef3" /><stop offset="1" stopColor="#c9ccd6" /></linearGradient>
        <linearGradient id="p5b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#25262d" /><stop offset=".5" stopColor="#0d0d11" /><stop offset="1" stopColor="#1b1c22" /></linearGradient>
      </defs>
      <Shadow />
      {/* the white fins flare out at one end, the black core runs between them */}
      <path d="M6 20 C20 9 90 3 196 5 L196 19 L6 21 Z" fill="url(#p5w)" />
      <path d="M6 35 C20 47 90 53 196 51 L196 37 L6 35 Z" fill="url(#p5w)" />
      <rect x="6" y="20.5" width="190" height="15" rx="1.5" fill="url(#p5b)" />
      <rect x="6" y="19.6" width="190" height="1" className="g-led" style={led("#d6ecff")} />
      <rect x="6" y="35.4" width="190" height="1" className="g-led" style={led("#d6ecff")} />
      {/* disc slot, eject and power buttons, ports */}
      <rect x="70" y="27.4" width="60" height="1.2" rx=".6" fill="#000" />
      <rect x="162" y="25" width="5" height="1" rx=".4" fill="#3a3b44" /><rect x="170" y="25" width="5" height="1" rx=".4" fill="#3a3b44" />
      <rect x="20" y="26" width="4" height="2.6" rx=".4" fill="#2c2d35" /><rect x="27" y="26" width="2.6" height="2.6" rx=".4" fill="#2c2d35" />
      <path d="M8 12 C40 6 120 4 190 6" stroke="rgba(255,255,255,.9)" strokeWidth=".8" fill="none" />
    </Svg>
  );
}

function PS4() {
  return (
    <Svg>
      <defs>
        <linearGradient id="p4m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2b31" /><stop offset="1" stopColor="#111116" /></linearGradient>
        <linearGradient id="p4g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a3b44" /><stop offset=".35" stopColor="#0a0a0d" /><stop offset=".55" stopColor="#1e1f25" /><stop offset="1" stopColor="#050507" /></linearGradient>
      </defs>
      <Shadow x={14} w={172} />
      {/* two stacked slabs with the slanted ends of the original PS4; matte top, glossy bottom */}
      <path d="M14 14 L186 14 L180 27 L20 27 Z" fill="url(#p4m)" />
      <path d="M20 29 L180 29 L186 50 L14 50 Z" fill="url(#p4g)" />
      <rect x="20" y="27" width="160" height="2" fill="#020203" />
      {/* the light bar along the split, the disc slot in the groove */}
      <path d="M30 27.6 L170 27.6" className="g-led" stroke="currentColor" strokeWidth="0" />
      <rect x="18" y="13.4" width="170" height=".9" fill="rgba(255,255,255,.18)" />
      <rect x="60" y="27.5" width="80" height=".9" className="g-led" />
      <path d="M22 32 L178 32" stroke="rgba(255,255,255,.12)" strokeWidth=".6" />
    </Svg>
  );
}

function PS3() {
  return (
    <Svg>
      <defs>
        <linearGradient id="p3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a5c66" /><stop offset=".18" stopColor="#141419" /><stop offset=".7" stopColor="#050507" /><stop offset="1" stopColor="#202127" /></linearGradient>
        <linearGradient id="p3s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8b8e98" /><stop offset=".5" stopColor="#e4e6ec" /><stop offset="1" stopColor="#8b8e98" /></linearGradient>
      </defs>
      <Shadow x={12} w={176} />
      {/* the original "fat" PS3: a glossy black body with a softly arched top */}
      <path d="M12 52 L12 24 C40 10 160 10 188 24 L188 52 Z" fill="url(#p3)" />
      <path d="M22 20 C60 11 140 11 178 20" stroke="rgba(255,255,255,.45)" strokeWidth="1.1" fill="none" />
      {/* silver strip along the front with the slot-loading drive, power and eject touch sensors */}
      <rect x="12" y="38" width="176" height="5" fill="url(#p3s)" />
      <rect x="66" y="40.2" width="68" height=".9" rx=".4" fill="#1a1a1f" />
      <circle cx="176" cy="34" r="1.2" className="g-led" style={led("#3ddc6a")} /><circle cx="24" cy="34" r="1" fill="#3b3d46" />
    </Svg>
  );
}

function PS2() {
  return (
    <Svg>
      <defs>
        <linearGradient id="p2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f3038" /><stop offset="1" stopColor="#0d0d11" /></linearGradient>
      </defs>
      <Shadow x={16} w={168} />
      {/* the original PS2 lying flat: ridged black body, a slightly raised front with the tray */}
      <rect x="16" y="14" width="168" height="38" rx="1.5" fill="url(#p2)" />
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x="16" y={16 + i * 2.4} width="104" height=".7" fill="rgba(255,255,255,.07)" />)}
      <rect x="124" y="14" width="60" height="38" fill="#18181d" />
      {/* tray, logo spot, power/reset and the two controller ports */}
      <rect x="30" y="40" width="88" height="3" rx=".6" fill="#050507" />
      <rect x="128" y="20" width="7" height="5" rx="1" fill="#1f4fc8" />
      <circle cx="170" cy="22" r="1.4" className="g-led" style={led("#3ddc6a")} /><circle cx="176" cy="22" r="1.2" fill="#3a3b44" />
      <rect x="134" y="38" width="12" height="6" rx="1" fill="#0a0a0d" /><rect x="152" y="38" width="12" height="6" rx="1" fill="#0a0a0d" />
    </Svg>
  );
}

function PS1() {
  return (
    <Svg>
      <defs>
        <linearGradient id="p1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d7d8d6" /><stop offset="1" stopColor="#a9aaa8" /></linearGradient>
      </defs>
      <Shadow x={22} w={156} />
      {/* grey body with the round CD lid on top (seen from the front: a low dome), ports and buttons */}
      <rect x="22" y="22" width="156" height="30" rx="2" fill="url(#p1)" />
      <path d="M60 22 C60 15 140 15 140 22 Z" fill="#c6c7c5" stroke="#9c9d9b" strokeWidth=".6" />
      <rect x="22" y="22" width="156" height="1" fill="rgba(255,255,255,.7)" />
      <rect x="40" y="40" width="20" height="7" rx="1" fill="#6f706e" /><rect x="66" y="40" width="20" height="7" rx="1" fill="#6f706e" />
      <circle cx="150" cy="30" r="3" fill="#8d8e8c" /><circle cx="162" cy="30" r="3" fill="#8d8e8c" />
      <circle cx="140" cy="30" r="1" className="g-led" style={led("#3ddc6a")} />
    </Svg>
  );
}

function XboxSeries() {
  return (
    <Svg>
      <defs>
        <linearGradient id="xs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#26272c" /><stop offset="1" stopColor="#0e0e11" /></linearGradient>
      </defs>
      <Shadow x={10} w={180} />
      {/* Series X lying on its side: matte black monolith, the vented top facing right with its green glow */}
      <rect x="10" y="8" width="180" height="44" rx="2" fill="url(#xs)" />
      <rect x="164" y="10" width="24" height="40" rx="1.5" fill="#0a0a0c" />
      {Array.from({ length: 6 }, (_, r) => Array.from({ length: 3 }, (_, c) => (
        <circle key={`${r}${c}`} cx={170 + c * 6} cy={15 + r * 6} r="1.9" fill="#11131a" stroke="#1d7a2a" strokeWidth=".5" />
      )))}
      <rect x="160" y="10" width="2" height="40" className="g-led" style={led("#e8f0ff")} opacity=".35" />
      <rect x="40" y="29" width="70" height="1" rx=".5" fill="#000" />
      <circle cx="22" cy="20" r="2" fill="#1a1b20" stroke="#3a3b42" strokeWidth=".5" />
      <circle cx="22" cy="20" r="1" className="g-led" style={led("#e8f0ff")} />
    </Svg>
  );
}

function XboxOne() {
  return (
    <Svg>
      <defs>
        <linearGradient id="x1g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a3b42" /><stop offset=".3" stopColor="#0b0b0e" /><stop offset="1" stopColor="#16171b" /></linearGradient>
      </defs>
      <Shadow x={8} w={184} />
      {/* the "VCR" Xbox One: wide flat box, glossy left half with the slot, ribbed matte vent on the right */}
      <rect x="8" y="16" width="184" height="36" rx="1.5" fill="#141518" />
      <rect x="8" y="16" width="106" height="36" rx="1.5" fill="url(#x1g)" />
      {Array.from({ length: 22 }, (_, i) => <rect key={i} x={118 + i * 3.4} y="17" width="1.4" height="34" fill="#0a0a0c" />)}
      <rect x="24" y="33" width="64" height="1" rx=".5" fill="#000" />
      <circle cx="104" cy="25" r="2.4" fill="none" className="g-led" style={led("#ffffff")} stroke="#fff" strokeWidth="0" />
      <circle cx="104" cy="25" r="2" className="g-led" style={led("#ffffff")} />
    </Svg>
  );
}

function Xbox360() {
  return (
    <Svg>
      <defs>
        <linearGradient id="x3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d4d6dc" /></linearGradient>
      </defs>
      <Shadow x={14} w={172} />
      {/* white body with the concave ends, the grey faceplate, the tray and the four-quadrant ring of light */}
      <path d="M14 14 C20 20 20 46 14 52 L186 52 C180 46 180 20 186 14 Z" fill="url(#x3)" />
      <path d="M26 18 C30 24 30 42 26 48 L174 48 C170 42 170 24 174 18 Z" fill="#e7e8ec" stroke="#c4c6cc" strokeWidth=".5" />
      <rect x="40" y="30" width="80" height="3" rx="1" fill="#c9cbd1" />
      <circle cx="152" cy="33" r="5.5" fill="#d8dae0" stroke="#b9bbc2" strokeWidth=".6" />
      {[0, 1, 2, 3].map(q => <path key={q} d={`M152 33 L${152 + 5 * Math.cos((q * Math.PI) / 2)} ${33 + 5 * Math.sin((q * Math.PI) / 2)} A5 5 0 0 1 ${152 + 5 * Math.cos(((q + 1) * Math.PI) / 2)} ${33 + 5 * Math.sin(((q + 1) * Math.PI) / 2)} Z`} fill="#4bd34b" opacity={q === 0 ? 1 : 0.85} className="g-led" style={led("#4bd34b")} />)}
      <circle cx="152" cy="33" r="3" fill="#eceef2" />
    </Svg>
  );
}

function XboxOriginal() {
  return (
    <Svg>
      <defs>
        <linearGradient id="xo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2c30" /><stop offset="1" stopColor="#0c0c0e" /></linearGradient>
        <radialGradient id="xj" cx=".4" cy=".35" r=".7"><stop offset="0" stopColor="#bff2a0" /><stop offset=".4" stopColor="#3cb31c" /><stop offset="1" stopColor="#0d4d08" /></radialGradient>
      </defs>
      <Shadow x={10} w={180} />
      {/* the big black box, its domed top with the green jewel in the middle, the tray below */}
      <rect x="10" y="20" width="180" height="32" rx="3" fill="url(#xo)" />
      <path d="M40 20 C60 10 140 10 160 20 Z" fill="#1d1e22" />
      <circle cx="100" cy="19" r="7" fill="url(#xj)" stroke="#0b0b0c" strokeWidth="1" />
      <path d="M96 15 L104 23 M104 15 L96 23" stroke="#0e3b08" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="54" y="38" width="92" height="3" rx="1" fill="#2a5e1e" />
      <circle cx="160" cy="31" r="1.4" className="g-led" style={led("#4bd34b")} />
    </Svg>
  );
}

function Wii() {
  return (
    <Svg>
      <defs>
        <linearGradient id="wi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d9dbe0" /></linearGradient>
      </defs>
      <Shadow x={26} w={148} />
      {/* the slim white Wii lying flat, the disc slot with its blue light, the front flap */}
      <rect x="26" y="24" width="148" height="28" rx="3" fill="url(#wi)" />
      <rect x="26" y="24" width="148" height="1.2" fill="#fff" />
      <rect x="60" y="33" width="80" height="2" rx="1" fill="#2c2f38" />
      <rect x="60" y="33" width="80" height="2" rx="1" className="g-led" style={led("#5fd0ff")} opacity=".7" />
      <rect x="150" y="30" width="16" height="12" rx="1" fill="#eceef2" stroke="#c7c9cf" strokeWidth=".5" />
      <circle cx="36" cy="30" r="1.6" fill="#c9ccd3" />
    </Svg>
  );
}

function WiiU() {
  return (
    <Svg>
      <defs>
        <linearGradient id="wu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a4c56" /><stop offset=".3" stopColor="#0c0c10" /><stop offset="1" stopColor="#1c1d23" /></linearGradient>
      </defs>
      <Shadow x={20} w={160} />
      {/* glossy black, rounded ends, slot in the middle, the blue power light */}
      <rect x="20" y="22" width="160" height="30" rx="6" fill="url(#wu)" />
      <rect x="26" y="23" width="148" height=".9" rx=".4" fill="rgba(255,255,255,.35)" />
      <rect x="62" y="34" width="76" height="1.4" rx=".7" fill="#000" />
      <circle cx="166" cy="32" r="1.4" className="g-led" style={led("#5fb8ff")} />
      <rect x="34" y="40" width="12" height="4" rx="1" fill="#0a0a0d" />
    </Svg>
  );
}

function GameCube() {
  return (
    <Svg>
      <defs>
        <linearGradient id="gc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7f6fd8" /><stop offset=".5" stopColor="#5242b0" /><stop offset="1" stopColor="#33277a" /></linearGradient>
      </defs>
      <Shadow x={68} w={64} />
      {/* the purple cube with its carrying handle behind and the round mini-disc lid on top */}
      <path d="M78 16 C78 6 122 6 122 16" stroke="#2a2066" strokeWidth="3" fill="none" />
      <rect x="68" y="16" width="64" height="36" rx="3" fill="url(#gc)" />
      <path d="M78 16 C78 12 122 12 122 16 Z" fill="#6a5bcc" />
      <rect x="68" y="16" width="64" height="1" fill="rgba(255,255,255,.35)" />
      {/* controller ports, buttons, the cube emblem */}
      {[74, 88, 102, 116].map(x => <rect key={x} x={x} y="44" width="10" height="4" rx="1" fill="#241a5e" />)}
      <rect x="94" y="26" width="12" height="12" rx="1.5" fill="#3d3092" stroke="#9e92ee" strokeWidth=".6" />
      <circle cx="124" cy="24" r="1.2" className="g-led" style={led("#9eff7a")} />
    </Svg>
  );
}

function N64() {
  return (
    <Svg>
      <defs>
        <linearGradient id="n6" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3c3d42" /><stop offset="1" stopColor="#16171a" /></linearGradient>
      </defs>
      <Shadow x={30} w={140} />
      {/* charcoal body with the raised middle and the cartridge slot on top, power/reset sliders, four ports */}
      <path d="M30 52 L30 30 C30 26 44 24 60 24 L140 24 C156 24 170 26 170 30 L170 52 Z" fill="url(#n6)" />
      <path d="M68 24 L70 16 L130 16 L132 24 Z" fill="#2a2b30" />
      <rect x="80" y="15.6" width="40" height="2" rx=".6" fill="#000" />
      <rect x="50" y="30" width="8" height="3" rx="1" fill="#55575e" /><rect x="142" y="30" width="8" height="3" rx="1" fill="#55575e" />
      {[64, 82, 100, 118].map(x => <rect key={x} x={x} y="44" width="12" height="5" rx="1.5" fill="#0c0c0e" />)}
      <circle cx="100" cy="34" r="1" className="g-led" style={led("#ff3b30")} />
    </Svg>
  );
}

/** Height (viewBox y) of each console's top edge, where the disc (or the N64 cartridge, or the GameCube's mini disc from its lid) comes out. */
export const SLOT_Y: Record<string, number> = {
  PS5: 4.6, PS4: 13.4, PS3: 13.3, PS2: 14, PS1: 16.8, 'Xbox One': 16, 'Xbox 360': 14, Xbox: 12, 'Wii U': 22, Wii: 24, GameCube: 12, N64: 16.6,
};

/** The console for a platform, or null when the stage should use its generic one. */
export function ConsoleArt({ platform }: { platform?: string }) {
  switch (platform) {
    case 'PS5': return <PS5 />;
    case 'PS4': return <PS4 />;
    case 'PS3': return <PS3 />;
    case 'PS2': return <PS2 />;
    case 'PS1': return <PS1 />;
    case 'Xbox Series': return <XboxSeries />;
    case 'Xbox One': return <XboxOne />;
    case 'Xbox 360': return <Xbox360 />;
    case 'Xbox': return <XboxOriginal />;
    case 'Wii': return <Wii />;
    case 'Wii U': return <WiiU />;
    case 'GameCube': return <GameCube />;
    case 'N64': return <N64 />;
    default: return null;
  }
}

export const HANDHELDS = ['3DS', 'DS', 'PSP', 'PS Vita'];
