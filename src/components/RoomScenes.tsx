/**
 * Illustrated night scenes for the room cards of the flat overview (components/Building.tsx).
 * One per room, drawn in its light colour; 200 × 250 viewBox. Generated from docs/preview-room-cards.html.
 */
import type { RoomId } from '../rooms';

function CinemaScene() {
  return (
    <svg viewBox="0 0 200 250" aria-hidden="true" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="cm-screen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6dc"/><stop offset="1" stopColor="#f5b544"/></linearGradient>
        <radialGradient id="cm-beam" cx=".5" cy="0" r="1"><stop offset="0" stopColor="#ffe6a8" stopOpacity=".55"/><stop offset="1" stopColor="#ffe6a8" stopOpacity="0"/></radialGradient>
        <linearGradient id="cm-curtain" x1="0" x2="1"><stop offset="0" stopColor="#5a1014"/><stop offset=".5" stopColor="#8e1c22"/><stop offset="1" stopColor="#4a0c10"/></linearGradient>
      </defs>
      <rect x="0" y="0" width="200" height="250" fill="#120c0a"/>
      <path d="M0 0h200v18H0z" fill="#2a1410"/>
      <path d="M0 18c14 8 22 8 34 0 12 8 22 8 34 0 12 8 22 8 34 0 12 8 22 8 34 0 12 8 22 8 34 0 12 8 20 8 30 0v6H0z" fill="#7a171d"/>
      <rect x="36" y="40" width="128" height="72" rx="3" fill="url(#cm-screen)"/>
      <path d="M60 98l18-26 14 16 10-12 20 22z" fill="#c98a2c" opacity=".55"/>
      <circle cx="132" cy="62" r="8" fill="#fff" opacity=".7"/>
      <path d="M100 112L20 250h160z" fill="url(#cm-beam)" opacity=".5"/>
      <path d="M0 24c10 30 12 120 4 226H0z" fill="url(#cm-curtain)"/>
      <path d="M200 24c-10 30-12 120-4 226h4z" fill="url(#cm-curtain)"/>
      <path d="M20 24c6 40 6 120 2 226h-18c8-106 6-196-4-226z" fill="#6a1318" opacity=".7"/>
      <path d="M180 24c-6 40-6 120-2 226h18c-8-106-6-196 4-226z" fill="#6a1318" opacity=".7"/>
      <g fill="#1d1414">
        <rect x="22" y="160" width="36" height="34" rx="9"/><rect x="62" y="160" width="36" height="34" rx="9"/><rect x="102" y="160" width="36" height="34" rx="9"/><rect x="142" y="160" width="36" height="34" rx="9"/>
      </g>
      <g fill="#2a1b1a">
        <rect x="10" y="196" width="42" height="40" rx="11"/><rect x="56" y="196" width="42" height="40" rx="11"/><rect x="102" y="196" width="42" height="40" rx="11"/><rect x="148" y="196" width="42" height="40" rx="11"/>
      </g>
      <g fill="#f5b544" opacity=".85"><circle cx="40" cy="192" r="1.4"/><circle cx="80" cy="192" r="1.4"/><circle cx="120" cy="192" r="1.4"/><circle cx="160" cy="192" r="1.4"/></g>
      <g transform="translate(150 176)"><path d="M0 0h16l-2 20H2z" fill="#e94b4b"/><path d="M4 0v20M8 0v20M12 0v20" stroke="#fff" strokeWidth="1.4" opacity=".8"/><circle cx="3" cy="-2" r="3.2" fill="#fff6dc"/><circle cx="8" cy="-4" r="3.6" fill="#fff6dc"/><circle cx="13" cy="-2" r="3.2" fill="#fff6dc"/></g>
    </svg>
  );
}

function GamesScene() {
  return (
    <svg viewBox="0 0 200 250" aria-hidden="true" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="gm-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d1030"/><stop offset="1" stopColor="#171a44"/></linearGradient>
        <linearGradient id="gm-tv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2b5cff"/><stop offset=".55" stopColor="#7a4dff"/><stop offset="1" stopColor="#ff4fa3"/></linearGradient>
      </defs>
      <rect width="200" height="250" fill="url(#gm-wall)"/>
      <g stroke="#5b8cff" strokeWidth="2.2" opacity=".9" fill="none">
        <path d="M24 30h40" /><path d="M136 30h40" stroke="#ff4fa3"/>
      </g>
      <rect x="22" y="26" width="44" height="8" rx="4" fill="#5b8cff" opacity=".25"/>
      <rect x="134" y="26" width="44" height="8" rx="4" fill="#ff4fa3" opacity=".25"/>
      <rect x="38" y="48" width="124" height="72" rx="4" fill="#06070f"/>
      <rect x="42" y="52" width="116" height="64" rx="2" fill="url(#gm-tv)"/>
      <path d="M42 100l26-22 18 14 24-26 48 34v16H42z" fill="#0e1240" opacity=".5"/>
      <circle cx="128" cy="68" r="7" fill="#fff" opacity=".85"/>
      <rect x="30" y="44" width="140" height="80" rx="6" fill="none" stroke="#5b8cff" strokeOpacity=".35" strokeWidth="6"/>
      <rect x="20" y="138" width="160" height="10" rx="2" fill="#20233f"/>
      <rect x="20" y="148" width="160" height="22" rx="2" fill="#151730"/>
      <rect x="20" y="146" width="160" height="2" fill="#5b8cff" opacity=".9"/>
      <rect x="70" y="128" width="40" height="10" rx="2" fill="#e9ecf5"/>
      <rect x="116" y="124" width="10" height="14" rx="2" fill="#0b0c13"/><rect x="117" y="125" width="2" height="12" fill="#5b8cff"/>
      <g fill="#0b0c18"><rect x="12" y="176" width="176" height="74"/></g>
      <path d="M0 250V196c40-10 160-10 200 0v54z" fill="#1a1d3c"/>
      <g transform="translate(122 116) scale(.52)">
        <path d="M14 0h48c10 0 16 8 18 18l4 16c2 8-8 14-14 8l-8-8H34l-8 8c-6 6-16 0-14-8l4-16C18 8 4 0 14 0z" fill="#f2f3f8"/>
        <circle cx="26" cy="14" r="5" fill="#1b1d2c"/><circle cx="52" cy="22" r="5" fill="#1b1d2c"/>
        <circle cx="60" cy="10" r="2.4" fill="#5b8cff"/><circle cx="66" cy="14" r="2.4" fill="#ff4fa3"/>
        <rect x="36" y="4" width="10" height="3" rx="1.5" fill="#5b8cff"/>
      </g>
      <g fill="#ffffff" opacity=".7"><circle cx="30" cy="70" r="1"/><circle cx="174" cy="90" r="1"/><circle cx="20" cy="110" r="1"/></g>
    </svg>
  );
}

function LivingScene() {
  return (
    <svg viewBox="0 0 200 250" aria-hidden="true" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="lv-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b1330"/><stop offset="1" stopColor="#2a1d45"/></linearGradient>
        <linearGradient id="lv-win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1236"/><stop offset="1" stopColor="#3a3c79"/></linearGradient>
        <radialGradient id="lv-lamp" cx=".5" cy=".3" r=".7"><stop offset="0" stopColor="#ffd59a" stopOpacity=".7"/><stop offset="1" stopColor="#ffd59a" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="200" height="250" fill="url(#lv-wall)"/>
      <rect x="120" y="26" width="64" height="86" rx="3" fill="url(#lv-win)"/>
      <g fill="#f4e7c4"><circle cx="164" cy="44" r="7"/></g>
      <g fill="#fff" opacity=".8"><circle cx="134" cy="38" r=".9"/><circle cx="146" cy="56" r=".9"/><circle cx="172" cy="70" r=".9"/></g>
      <path d="M120 100h64v12h-64z" fill="#14122a"/><path d="M126 96l8-14 6 8 8-16 10 22z" fill="#1b1a38"/>
      <path d="M152 26v86M120 70h64" stroke="#2a1d45" strokeWidth="3"/>
      <rect x="20" y="36" width="80" height="48" rx="3" fill="#07060c"/>
      <rect x="23" y="39" width="74" height="42" rx="2" fill="#a77bff" opacity=".9"/>
      <path d="M23 70l20-14 14 10 16-18 24 22v11H23z" fill="#4b2f8f" opacity=".7"/>
      <circle cx="186" cy="150" r="60" fill="url(#lv-lamp)"/>
      <path d="M178 120h18l-4-12h-10z" fill="#f4d29a"/><path d="M187 120v70" stroke="#3b2a20" strokeWidth="2.5"/>
      <rect x="0" y="190" width="200" height="60" fill="#191126"/>
      <ellipse cx="96" cy="222" rx="80" ry="12" fill="#2e2147"/>
      <g>
        <rect x="16" y="140" width="150" height="40" rx="14" fill="#cfc6e8"/>
        <rect x="12" y="160" width="158" height="34" rx="12" fill="#e4dcf6"/>
        <rect x="20" y="168" width="48" height="16" rx="7" fill="#d4cbed"/><rect x="70" y="168" width="48" height="16" rx="7" fill="#d4cbed"/><rect x="120" y="168" width="44" height="16" rx="7" fill="#d4cbed"/>
        <rect x="28" y="148" width="22" height="18" rx="6" fill="#a77bff"/><rect x="128" y="148" width="22" height="18" rx="6" fill="#ffb86b"/>
      </g>
      <ellipse cx="96" cy="214" rx="26" ry="6" fill="#3d2d5c"/>
      <rect x="92" y="200" width="8" height="10" rx="2" fill="#f4d29a"/>
      <g transform="translate(170 176)"><rect x="0" y="12" width="16" height="16" rx="3" fill="#3b2a20"/><path d="M8 12c-10-8-6-20 0-22 6 2 10 14 0 22z" fill="#3e8a5a"/><path d="M8 12c8-10 16-8 16-2-4 6-12 6-16 2z" fill="#2f6e47"/></g>
    </svg>
  );
}

function ReadingScene() {
  return (
    <svg viewBox="0 0 200 250" aria-hidden="true" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="rd-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c140c"/><stop offset="1" stopColor="#2a1d11"/></linearGradient>
        <radialGradient id="rd-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffd66b" stopOpacity=".55"/><stop offset="1" stopColor="#ffd66b" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="200" height="250" fill="url(#rd-wall)"/>
      <rect x="10" y="20" width="110" height="150" rx="3" fill="#3a2614"/>
      <g fill="#24170c"><rect x="14" y="24" width="102" height="30"/><rect x="14" y="58" width="102" height="30"/><rect x="14" y="92" width="102" height="30"/><rect x="14" y="126" width="102" height="40"/></g>
      <g id="reading-books">
        <rect x="16" y="28" width="7" height="26" fill="#8a2a22"/><rect x="24" y="31" width="6" height="23" fill="#2f4a3a"/><rect x="31" y="27" width="8" height="27" fill="#c9a24a"/><rect x="40" y="30" width="6" height="24" fill="#2a3b5c"/><rect x="47" y="29" width="7" height="25" fill="#6b3e86"/><rect x="58" y="33" width="20" height="5" fill="#a3543a" transform="rotate(-18 58 33)"/><rect x="80" y="28" width="7" height="26" fill="#d6b56a"/><rect x="88" y="31" width="6" height="23" fill="#5a1d18"/><rect x="95" y="29" width="8" height="25" fill="#2f6e5b"/><rect x="104" y="30" width="9" height="24" fill="#8c6a3a"/>
      </g>
      <use href="#reading-books" y="34" opacity=".95" transform="translate(4 34) scale(.97 1)"/>
      <use href="#reading-books" y="68" opacity=".9" transform="translate(-2 68)"/>
      <circle cx="150" cy="100" r="70" fill="url(#rd-glow)"/>
      <path d="M138 74h26l-6-16h-14z" fill="#ffe3a0"/><path d="M151 74v86" stroke="#2a1b10" strokeWidth="3"/><ellipse cx="151" cy="162" rx="12" ry="3" fill="#2a1b10"/>
      <rect x="0" y="186" width="200" height="64" fill="#1b130b"/>
      <ellipse cx="110" cy="226" rx="86" ry="14" fill="#5a1d18" opacity=".55"/>
      <g>
        <path d="M112 128c0-10 8-16 18-16h30c10 0 18 6 18 16v56h-66z" fill="#7a3b22"/>
        <rect x="104" y="160" width="84" height="32" rx="10" fill="#8f4a2a"/>
        <rect x="98" y="146" width="16" height="44" rx="7" fill="#6b321c"/><rect x="178" y="146" width="16" height="44" rx="7" fill="#6b321c"/>
        <rect x="118" y="164" width="56" height="12" rx="5" fill="#a3583a"/>
      </g>
      <g transform="translate(36 178)"><rect x="0" y="10" width="36" height="6" rx="2" fill="#3a2614"/><path d="M18 16v26" stroke="#3a2614" strokeWidth="3"/><path d="M6 10c0-6 4-8 12-8s12 2 12 8z" fill="#efe6d4"/><rect x="22" y="4" width="8" height="6" rx="2" fill="#efe6d4"/></g>
      <g transform="translate(140 168) rotate(-8)"><path d="M0 0h16v12H0zM16 0h16v12H16z" fill="#f3ead2"/><path d="M16 0v12" stroke="#c9a24a"/></g>
    </svg>
  );
}

function TrophiesScene() {
  return (
    <svg viewBox="0 0 200 250" aria-hidden="true" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="tr-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1715"/><stop offset="1" stopColor="#12221f"/></linearGradient>
        <linearGradient id="tr-gold" x1="0" x2="1"><stop offset="0" stopColor="#b8862a"/><stop offset=".45" stopColor="#ffe7a1"/><stop offset="1" stopColor="#a5741f"/></linearGradient>
        <linearGradient id="tr-plat" x1="0" x2="1"><stop offset="0" stopColor="#7fb7c4"/><stop offset=".45" stopColor="#f2fbff"/><stop offset="1" stopColor="#6e9fae"/></linearGradient>
        <linearGradient id="tr-silver" x1="0" x2="1"><stop offset="0" stopColor="#8b9097"/><stop offset=".45" stopColor="#eef1f4"/><stop offset="1" stopColor="#7a7f86"/></linearGradient>
        <linearGradient id="tr-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#bff5ec" stopOpacity=".16"/><stop offset=".5" stopColor="#bff5ec" stopOpacity=".04"/><stop offset="1" stopColor="#bff5ec" stopOpacity=".12"/></linearGradient>
        <g id="trophies-cup"><path d="M-9 0h18v7a9 9 0 0 1-18 0z"/><path d="M-9 2h-4a4 4 0 0 0 5 6M9 2h4a4 4 0 0 1-5 6" fill="none" strokeWidth="2"/><path d="M-2 16h4l1 5h-6z"/><rect x="-6" y="21" width="12" height="3" rx="1"/></g>
      </defs>
      <rect width="200" height="250" fill="url(#tr-wall)"/>
      <rect x="24" y="22" width="152" height="176" rx="4" fill="#0a1311" stroke="#2b3a35" strokeWidth="3"/>
      <rect x="24" y="22" width="152" height="4" fill="#bff5ec" opacity=".9"/>
      <rect x="30" y="80" width="140" height="3" fill="#5eead4" opacity=".7"/>
      <rect x="30" y="138" width="140" height="3" fill="#5eead4" opacity=".7"/>
      <rect x="30" y="83" width="140" height="10" fill="#5eead4" opacity=".08"/>
      <rect x="30" y="141" width="140" height="10" fill="#5eead4" opacity=".08"/>
      <g transform="translate(100 41.6) scale(1.6)" fill="url(#tr-plat)" stroke="url(#tr-plat)"><use href="#trophies-cup"/></g>
      <g transform="translate(60 112)" fill="url(#tr-gold)" stroke="url(#tr-gold)"><use href="#trophies-cup"/></g>
      <g transform="translate(100 108) scale(1.15)" fill="url(#tr-gold)" stroke="url(#tr-gold)"><use href="#trophies-cup"/></g>
      <g transform="translate(140 112)" fill="url(#tr-silver)" stroke="url(#tr-silver)"><use href="#trophies-cup"/></g>
      <g transform="translate(55 170)" fill="url(#tr-silver)" stroke="url(#tr-silver)"><use href="#trophies-cup"/></g>
      <g transform="translate(85 170)" fill="#c47a3c" stroke="#c47a3c"><use href="#trophies-cup"/></g>
      <g transform="translate(115 170)" fill="url(#tr-gold)" stroke="url(#tr-gold)"><use href="#trophies-cup"/></g>
      <g transform="translate(145 170)" fill="#c47a3c" stroke="#c47a3c"><use href="#trophies-cup"/></g>
      <rect x="24" y="22" width="152" height="176" rx="4" fill="url(#tr-glass)"/>
      <path d="M60 26l-30 168M150 26l-20 168" stroke="#fff" strokeOpacity=".05" strokeWidth="10"/>
      <rect x="0" y="198" width="200" height="52" fill="#0e1816"/>
      <path d="M0 210h200" stroke="#e9e6e1" strokeOpacity=".08"/>
      <g transform="translate(100 62)"><circle r="22" fill="#bff5ec" opacity=".08"/></g>
    </svg>
  );
}

export const ROOM_SCENE: Record<RoomId, () => React.ReactElement> = {
  cinema: CinemaScene,
  games: GamesScene,
  living: LivingScene,
  reading: ReadingScene,
  trophies: TrophiesScene,
};
