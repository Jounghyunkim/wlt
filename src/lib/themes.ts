import type { ITheme } from "@xterm/xterm";

export type ThemeName =
  | "dracula"
  | "nord"
  | "oneDark"
  | "vscodeDark"
  | "light"
  | "solarizedLight"
  | "synthwave"
  | "starryNight"
  | "aurora"
  | "blueprint"
  | "deepSea"
  | "sunset"
  | "hanji"
  | "cherryBlossom"
  | "morningSky";

export interface AppTheme {
  label: string;
  /** Dark chrome; light themes also get a higher minimum text contrast in the terminal. */
  dark: boolean;
  /**
   * CSS `background` drawn behind the terminal text (pattern / image). The
   * terminal itself is then transparent; `terminal.background` stays the base
   * color for contrast and the editor.
   */
  backdrop?: string;
  terminal: ITheme;
  /** shadcn/ui tokens for the surrounding chrome. */
  ui: {
    background: string;
    sidebar: string;
    card: string;
    muted: string;
    mutedForeground: string;
    accent: string;
    border: string;
    primary: string;
    primaryForeground: string;
    destructive: string;
    success: string;
    warning: string;
  };
}

// ── Backdrops (patterns / images behind the terminal text) ──────────────────
// Drawn with CSS gradients and inline SVG: no image files (offline, no
// licensing), and they stay sharp at any window size. Kept low-contrast so the
// text stays readable. Star / fiber positions come from a fixed seed so they
// look the same on every start.

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Neon grid fading into a purple horizon glow. */
const SYNTHWAVE_BACKDROP = [
  "linear-gradient(to bottom, rgba(26,16,51,0) 55%, rgba(255,62,165,0.10) 100%)",
  "repeating-linear-gradient(to bottom, rgba(255,62,165,0.07) 0 1px, transparent 1px 44px)",
  "repeating-linear-gradient(to right, rgba(3,237,249,0.06) 0 1px, transparent 1px 44px)",
  "radial-gradient(ellipse 120% 60% at 50% 115%, #5a1f7a 0%, rgba(26,16,51,0) 70%)",
  "#1a1033",
].join(", ");

/** Night sky: stars, a moon, and two mountain ridges along the bottom. */
const STARRY_NIGHT_BACKDROP = (() => {
  const rand = seeded(7);
  const stars = Array.from({ length: 160 }, () => {
    const r = 0.5 + rand() * 1.3;
    return `<circle cx="${(rand() * 1600).toFixed(1)}" cy="${(rand() * 760).toFixed(1)}" r="${r.toFixed(2)}" fill="#fff" opacity="${(0.25 + rand() * 0.6).toFixed(2)}"/>`;
  }).join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">` +
    `<defs><radialGradient id="sky" cx="0.75" cy="0.1" r="1.1"><stop offset="0" stop-color="#1c2a5c"/><stop offset="0.55" stop-color="#0d1430"/><stop offset="1" stop-color="#070b1d"/></radialGradient>` +
    `<radialGradient id="glow"><stop offset="0" stop-color="#fdf3c4" stop-opacity="0.18"/><stop offset="1" stop-color="#fdf3c4" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="1600" height="1000" fill="url(#sky)"/>${stars}` +
    `<circle cx="1290" cy="170" r="120" fill="url(#glow)"/><circle cx="1290" cy="170" r="40" fill="#fbf1cc" opacity="0.85"/>` +
    `<path d="M0 820 L180 700 L320 770 L520 640 L700 760 L880 680 L1060 790 L1260 660 L1440 760 L1600 700 L1600 1000 L0 1000Z" fill="#0d1534"/>` +
    `<path d="M0 900 L220 800 L420 870 L640 780 L860 880 L1080 800 L1300 890 L1600 810 L1600 1000 L0 1000Z" fill="#070b1d"/>` +
    `</svg>`;
  return `${svgUrl(svg)} center bottom / cover no-repeat, #0b1026`;
})();

/** Northern lights over a dark ridge and a line of pine trees. */
const AURORA_BACKDROP = (() => {
  const rand = seeded(23);
  const stars = Array.from({ length: 90 }, () => {
    const r = 0.4 + rand() * 1.0;
    return `<circle cx="${(rand() * 1600).toFixed(1)}" cy="${(rand() * 640).toFixed(1)}" r="${r.toFixed(2)}" fill="#fff" opacity="${(0.2 + rand() * 0.5).toFixed(2)}"/>`;
  }).join("");
  let trees = "";
  for (let x = -10; x < 1620; x += 14 + rand() * 22) {
    const h = 40 + rand() * 90;
    const w = h * (0.22 + rand() * 0.08);
    trees += `<path d="M${x.toFixed(0)} ${(1000 - h - 60).toFixed(0)} L${(x + w).toFixed(0)} 1000 L${(x - w).toFixed(0)} 1000Z"/>`;
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">` +
    `<defs><linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#030c17"/><stop offset="0.6" stop-color="#08202e"/><stop offset="1" stop-color="#0b2b36"/></linearGradient>` +
    `<linearGradient id="a1"><stop offset="0" stop-color="#3dffa8" stop-opacity="0"/><stop offset="0.25" stop-color="#3dffa8" stop-opacity="0.45"/><stop offset="0.65" stop-color="#3ff5d2" stop-opacity="0.35"/><stop offset="1" stop-color="#9b6bff" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="a2"><stop offset="0" stop-color="#9b6bff" stop-opacity="0"/><stop offset="0.4" stop-color="#b07bff" stop-opacity="0.3"/><stop offset="0.8" stop-color="#3dffa8" stop-opacity="0.3"/><stop offset="1" stop-color="#3dffa8" stop-opacity="0"/></linearGradient>` +
    `<filter id="b" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="22"/></filter></defs>` +
    `<rect width="1600" height="1000" fill="url(#sky)"/>${stars}` +
    `<g filter="url(#b)">` +
    `<path d="M-60 420 C 260 230, 560 440, 880 280 S 1380 170, 1700 300 L1700 380 C 1400 270, 1180 420, 880 380 S 280 360, -60 520Z" fill="url(#a1)"/>` +
    `<path d="M-60 230 C 300 120, 640 260, 960 150 S 1420 90, 1700 160 L1700 210 C 1420 150, 1200 250, 960 220 S 320 200, -60 300Z" fill="url(#a2)"/>` +
    `</g>` +
    `<path d="M0 860 L200 760 L360 820 L560 700 L760 810 L940 740 L1140 830 L1340 720 L1600 800 L1600 1000 L0 1000Z" fill="#0a1f2b"/>` +
    `<g fill="#030b12">${trees}</g>` +
    `</svg>`;
  return `${svgUrl(svg)} center bottom / cover no-repeat, #06141f`;
})();

/** Underwater: light shafts, rising bubbles, and a colorful reef along the bottom. */
const DEEP_SEA_BACKDROP = (() => {
  const rand = seeded(31);
  const bubbles = Array.from({ length: 60 }, () => {
    const r = 1.5 + rand() * 7;
    return `<circle cx="${(rand() * 1600).toFixed(1)}" cy="${(rand() * 880).toFixed(1)}" r="${r.toFixed(1)}" opacity="${(0.12 + rand() * 0.25).toFixed(2)}"/>`;
  }).join("");
  // Branching coral: each branch splits in two until the depth runs out.
  const coral = (x: number, y: number, a: number, len: number, depth: number): string => {
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    const seg = `<path d="M${x.toFixed(0)} ${y.toFixed(0)} L${ex.toFixed(0)} ${ey.toFixed(0)}" stroke-width="${(depth * 2.6 + 1.5).toFixed(1)}"/>`;
    if (depth === 0) return seg;
    return seg + coral(ex, ey, a - 0.35 - rand() * 0.3, len * 0.72, depth - 1) + coral(ex, ey, a + 0.35 + rand() * 0.3, len * 0.72, depth - 1);
  };
  const reef = [
    { x: 150, c: "#ff6f91", len: 70 },
    { x: 560, c: "#ffa94d", len: 55 },
    { x: 1080, c: "#c77dff", len: 65 },
    { x: 1460, c: "#ff6f91", len: 60 },
  ]
    .map(({ x, c, len }) => `<g stroke="${c}" stroke-linecap="round" fill="none" opacity="0.5">${coral(x, 960, -Math.PI / 2, len, 3)}</g>`)
    .join("");
  const weeds = Array.from({ length: 9 }, () => {
    const x = rand() * 1600;
    const h = 120 + rand() * 160;
    const sway = 20 + rand() * 25;
    return `<path d="M${x.toFixed(0)} 1000 q${sway.toFixed(0)} ${(-h / 3).toFixed(0)} 0 ${(-h * 0.66).toFixed(0)} t0 ${(-h * 0.34).toFixed(0)}" stroke-width="${(5 + rand() * 4).toFixed(1)}"/>`;
  }).join("");
  const fish = [
    [1180, 300, 1.4, "#ffd166"],
    [1250, 340, 1, "#ffd166"],
    [1215, 380, 1.1, "#ffd166"],
    [380, 560, 1.3, "#ff8fab"],
    [440, 600, 0.9, "#ff8fab"],
  ]
    .map(([x, y, sc, c]) => `<g transform="translate(${x} ${y}) scale(${sc})" fill="${c}" opacity="0.4"><ellipse rx="14" ry="7"/><path d="M12 0 L24 -7 L24 7Z"/></g>`)
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">` +
    `<defs><linearGradient id="sea" x2="0" y2="1"><stop offset="0" stop-color="#0b4a6b"/><stop offset="0.45" stop-color="#08304d"/><stop offset="1" stop-color="#041526"/></linearGradient>` +
    `<filter id="b"><feGaussianBlur stdDeviation="14"/></filter></defs>` +
    `<rect width="1600" height="1000" fill="url(#sea)"/>` +
    `<g fill="#bdf3ff" filter="url(#b)"><path d="M260 0 L400 0 L720 1000 L520 1000Z" opacity="0.05"/><path d="M620 0 L700 0 L900 1000 L780 1000Z" opacity="0.04"/><path d="M1050 0 L1200 0 L1320 1000 L1120 1000Z" opacity="0.05"/></g>` +
    `<g fill="none" stroke="#9fe8ff">${bubbles}</g>${fish}` +
    `<path d="M0 950 Q 200 920 420 945 T 860 940 T 1300 935 T 1600 945 L1600 1000 L0 1000Z" fill="#06202f"/>` +
    `<g stroke="#2ecc9a" stroke-linecap="round" fill="none" opacity="0.4">${weeds}</g>${reef}` +
    `</svg>`;
  return `${svgUrl(svg)} center bottom / cover no-repeat, #062a40`;
})();

/** Dusk over the sea: purple sky, a half-sunk sun, its reflection, and palm silhouettes. */
const SUNSET_BACKDROP = (() => {
  const palm = (x: number, h: number, lean: number) => {
    const tx = x + lean;
    const ty = 1000 - h;
    const trunk = `<path d="M${x} 1000 Q${x + lean * 0.2} ${1000 - h / 2} ${tx} ${ty}" stroke="#12061f" stroke-width="13" fill="none" stroke-linecap="round"/>`;
    const fronds = [-170, -140, -110, -70, -40, -10, 20]
      .map((deg) => {
        const a = (deg * Math.PI) / 180;
        const len = 110 + Math.abs(Math.sin(a)) * 30;
        const ex = tx + Math.cos(a) * len;
        const ey = ty + Math.sin(a) * len + 55; // fronds droop at the tips
        const [mx, my] = [(tx + ex) / 2, (ty + ey) / 2 - 30];
        return `<path d="M${tx} ${ty} Q${mx.toFixed(0)} ${(my - 18).toFixed(0)} ${ex.toFixed(0)} ${ey.toFixed(0)} Q${mx.toFixed(0)} ${(my + 10).toFixed(0)} ${tx} ${ty}Z"/>`;
      })
      .join("");
    return `${trunk}<g fill="#12061f">${fronds}</g>`;
  };
  const glints = Array.from({ length: 7 }, (_, i) => {
    const w = 200 - i * 24;
    return `<rect x="${800 - w / 2}" y="${800 + i * 26}" width="${w}" height="4" rx="2" opacity="${(0.32 - i * 0.035).toFixed(2)}"/>`;
  }).join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">` +
    `<defs><linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#1b0b3a"/><stop offset="0.4" stop-color="#3a1457"/><stop offset="0.65" stop-color="#7a2c63"/><stop offset="0.78" stop-color="#b84c58"/></linearGradient>` +
    `<linearGradient id="sea" x2="0" y2="1"><stop offset="0" stop-color="#3a1650"/><stop offset="1" stop-color="#160828"/></linearGradient>` +
    `<linearGradient id="sun" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff7a59"/></linearGradient>` +
    `<clipPath id="above"><rect width="1600" height="780"/></clipPath></defs>` +
    `<rect width="1600" height="780" fill="url(#sky)"/>` +
    `<circle cx="800" cy="780" r="115" fill="url(#sun)" opacity="0.6" clip-path="url(#above)"/>` +
    `<rect y="780" width="1600" height="220" fill="url(#sea)"/><g fill="#ffb36b">${glints}</g>` +
    `<path d="M1180 260 q10 -8 20 0 q10 -8 20 0 M1250 220 q8 -6 16 0 q8 -6 16 0" stroke="#12061f" stroke-width="2.5" fill="none" opacity="0.6"/>` +
    palm(150, 360, 60) +
    palm(270, 270, -30) +
    palm(1460, 330, -55) +
    `</svg>`;
  return `${svgUrl(svg)} center bottom / cover no-repeat, #1f0d36`;
})();

/** Engineering drawing grid: fine 20px lines, stronger every 100px. */
const BLUEPRINT_BACKDROP = [
  "repeating-linear-gradient(to right, rgba(255,255,255,0.13) 0 1px, transparent 1px 100px)",
  "repeating-linear-gradient(to bottom, rgba(255,255,255,0.13) 0 1px, transparent 1px 100px)",
  "repeating-linear-gradient(to right, rgba(255,255,255,0.05) 0 1px, transparent 1px 20px)",
  "repeating-linear-gradient(to bottom, rgba(255,255,255,0.05) 0 1px, transparent 1px 20px)",
  "radial-gradient(ellipse at 50% 35%, #15528c 0%, #0f3d6e 70%)",
].join(", ");

/** Korean mulberry paper: fine grain plus a few long fibers. */
const HANJI_BACKDROP = (() => {
  const noise =
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240">` +
    `<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/>` +
    `<feColorMatrix values="0 0 0 0 0.42  0 0 0 0 0.33  0 0 0 0 0.20  0 0 0 0.11 0"/></filter>` +
    `<rect width="240" height="240" filter="url(#n)"/></svg>`;
  const rand = seeded(11);
  const fibers = Array.from({ length: 26 }, () => {
    const x = rand() * 480;
    const y = rand() * 480;
    const len = 40 + rand() * 110;
    const a = rand() * Math.PI;
    const [dx, dy] = [Math.cos(a) * len, Math.sin(a) * len];
    const bend = (rand() - 0.5) * 30;
    return `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(dx / 2 + bend).toFixed(0)} ${(dy / 2 - bend).toFixed(0)} ${dx.toFixed(0)} ${dy.toFixed(0)}" stroke="#8a6d45" stroke-width="${(0.4 + rand() * 0.7).toFixed(2)}" fill="none" opacity="${(0.08 + rand() * 0.12).toFixed(2)}"/>`;
  }).join("");
  const fiberSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480">${fibers}</svg>`;
  return `${svgUrl(fiberSvg)} repeat, ${svgUrl(noise)} repeat, radial-gradient(ellipse at 50% 25%, #f9f4e8 0%, #efe5cf 100%)`;
})();

/** Pale pink sky, a blossoming branch from the top-right corner, and falling petals. */
const CHERRY_BLOSSOM_BACKDROP = (() => {
  const rand = seeded(17);
  const flower = (x: number, y: number, s: number) => {
    const rot = rand() * 72;
    const petals = Array.from(
      { length: 5 },
      (_, i) => `<ellipse cx="${x}" cy="${(y - s * 0.55).toFixed(1)}" rx="${(s * 0.4).toFixed(1)}" ry="${(s * 0.58).toFixed(1)}" transform="rotate(${(rot + i * 72).toFixed(0)} ${x} ${y})"/>`,
    ).join("");
    return `<g fill="#f6a5bf" opacity="${(0.55 + rand() * 0.25).toFixed(2)}">${petals}<circle cx="${x}" cy="${y}" r="${(s * 0.22).toFixed(1)}" fill="#e2668f"/></g>`;
  };
  const blossoms = [
    [1560, 70, 22], [1470, 95, 26], [1400, 70, 18], [1340, 135, 24], [1290, 105, 16], [1230, 160, 22],
    [1180, 255, 20], [1240, 225, 16], [1130, 175, 18], [1060, 200, 24], [990, 120, 18], [960, 210, 16],
    [930, 250, 20], [880, 265, 22], [1530, 230, 20], [1500, 180, 16], [1050, 140, 14],
  ]
    .map(([x, y, s]) => flower(x, y, s))
    .join("");
  const petals = Array.from({ length: 45 }, () => {
    const [x, y] = [rand() * 1600, rand() * 1000];
    return `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(5 + rand() * 5).toFixed(1)}" ry="${(3 + rand() * 3).toFixed(1)}" transform="rotate(${(rand() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" opacity="${(0.15 + rand() * 0.25).toFixed(2)}"/>`;
  }).join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMin slice">` +
    `<defs><radialGradient id="sky" cx="0.85" cy="0.1" r="1.2"><stop offset="0" stop-color="#fff7fa"/><stop offset="1" stop-color="#fbe6ee"/></radialGradient></defs>` +
    `<rect width="1600" height="1000" fill="url(#sky)"/>` +
    `<g stroke="#7a5452" stroke-linecap="round" fill="none" opacity="0.4">` +
    `<path d="M1620 40 C 1470 70, 1360 140, 1210 165 S 990 205, 880 265" stroke-width="9"/>` +
    `<path d="M1340 130 C 1300 190, 1250 230, 1180 255" stroke-width="5"/>` +
    `<path d="M1090 190 C 1060 140, 1020 120, 990 120" stroke-width="4"/>` +
    `<path d="M1480 75 C 1470 140, 1495 190, 1530 230" stroke-width="5"/>` +
    `</g>${blossoms}<g fill="#f4a6bd">${petals}</g>` +
    `</svg>`;
  return `${svgUrl(svg)} right top / cover no-repeat, #fdf0f4`;
})();

/** Soft blue morning sky with a hazy sun, drifting clouds, and pale green hills. */
const MORNING_SKY_BACKDROP = (() => {
  const cloud = (x: number, y: number, s: number) => {
    const puffs = [
      [0, 0, 55], [65, -28, 70], [140, -8, 60], [205, 10, 45], [-55, 14, 42], [80, 18, 60],
    ]
      .map(([dx, dy, r]) => `<circle cx="${(x + dx * s).toFixed(0)}" cy="${(y + dy * s).toFixed(0)}" r="${(r * s).toFixed(0)}"/>`)
      .join("");
    return `<g fill="#ffffff" opacity="0.8">${puffs}</g>`;
  };
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">` +
    `<defs><linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#cfe5fa"/><stop offset="0.6" stop-color="#e9f3fc"/><stop offset="1" stop-color="#fbf6ec"/></linearGradient>` +
    `<radialGradient id="sun"><stop offset="0" stop-color="#fff4cf" stop-opacity="0.95"/><stop offset="1" stop-color="#fff4cf" stop-opacity="0"/></radialGradient>` +
    `<filter id="b" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7"/></filter></defs>` +
    `<rect width="1600" height="1000" fill="url(#sky)"/>` +
    `<circle cx="260" cy="170" r="220" fill="url(#sun)"/>` +
    `<g filter="url(#b)">${cloud(1180, 150, 1)}${cloud(560, 260, 0.7)}${cloud(1380, 520, 0.8)}${cloud(120, 600, 0.6)}</g>` +
    `<path d="M0 860 C 260 780, 520 800, 760 850 S 1260 790, 1600 840 L1600 1000 L0 1000Z" fill="#d3e8d6"/>` +
    `<path d="M0 930 C 300 870, 640 900, 900 930 S 1380 880, 1600 920 L1600 1000 L0 1000Z" fill="#bfdcc4"/>` +
    `</svg>`;
  return `${svgUrl(svg)} center bottom / cover no-repeat, #eef6fd`;
})();

export const THEMES: Record<ThemeName, AppTheme> = {
  dracula: {
    label: "Dracula",
    dark: true,
    terminal: {
      background: "#282a36",
      foreground: "#f8f8f2",
      cursor: "#f8f8f2",
      cursorAccent: "#282a36",
      selectionBackground: "#44475a",
      black: "#21222c",
      red: "#ff5555",
      green: "#50fa7b",
      yellow: "#f1fa8c",
      blue: "#bd93f9",
      magenta: "#ff79c6",
      cyan: "#8be9fd",
      white: "#f8f8f2",
      brightBlack: "#6272a4",
      brightRed: "#ff6e6e",
      brightGreen: "#69ff94",
      brightYellow: "#ffffa5",
      brightBlue: "#d6acff",
      brightMagenta: "#ff92df",
      brightCyan: "#a4ffff",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#282a36",
      sidebar: "#21222c",
      card: "#21222c",
      muted: "#343746",
      mutedForeground: "#9ea3c0",
      accent: "#44475a",
      border: "#3b3e4f",
      primary: "#bd93f9",
      primaryForeground: "#191a21",
      destructive: "#ff5555",
      success: "#50fa7b",
      warning: "#f1fa8c",
    },
  },
  nord: {
    label: "Nord",
    dark: true,
    terminal: {
      background: "#2e3440",
      foreground: "#d8dee9",
      cursor: "#d8dee9",
      cursorAccent: "#2e3440",
      selectionBackground: "#434c5e",
      black: "#3b4252",
      red: "#bf616a",
      green: "#a3be8c",
      yellow: "#ebcb8b",
      blue: "#81a1c1",
      magenta: "#b48ead",
      cyan: "#88c0d0",
      white: "#e5e9f0",
      brightBlack: "#4c566a",
      brightRed: "#bf616a",
      brightGreen: "#a3be8c",
      brightYellow: "#ebcb8b",
      brightBlue: "#81a1c1",
      brightMagenta: "#b48ead",
      brightCyan: "#8fbcbb",
      brightWhite: "#eceff4",
    },
    ui: {
      background: "#2e3440",
      sidebar: "#272c36",
      card: "#272c36",
      muted: "#3b4252",
      mutedForeground: "#a1aabb",
      accent: "#434c5e",
      border: "#3b4252",
      primary: "#88c0d0",
      primaryForeground: "#2e3440",
      destructive: "#bf616a",
      success: "#a3be8c",
      warning: "#ebcb8b",
    },
  },
  oneDark: {
    label: "One Dark",
    dark: true,
    terminal: {
      background: "#282c34",
      foreground: "#abb2bf",
      cursor: "#528bff",
      cursorAccent: "#282c34",
      selectionBackground: "#3e4451",
      black: "#282c34",
      red: "#e06c75",
      green: "#98c379",
      yellow: "#e5c07b",
      blue: "#61afef",
      magenta: "#c678dd",
      cyan: "#56b6c2",
      white: "#abb2bf",
      brightBlack: "#5c6370",
      brightRed: "#e06c75",
      brightGreen: "#98c379",
      brightYellow: "#e5c07b",
      brightBlue: "#61afef",
      brightMagenta: "#c678dd",
      brightCyan: "#56b6c2",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#282c34",
      sidebar: "#21252b",
      card: "#21252b",
      muted: "#2c313a",
      mutedForeground: "#8b929e",
      accent: "#3e4451",
      border: "#353b45",
      primary: "#61afef",
      primaryForeground: "#1e2127",
      destructive: "#e06c75",
      success: "#98c379",
      warning: "#e5c07b",
    },
  },
  vscodeDark: {
    label: "VS Code Dark",
    dark: true,
    terminal: {
      background: "#1e1e1e",
      foreground: "#cccccc",
      cursor: "#aeafad",
      cursorAccent: "#1e1e1e",
      selectionBackground: "#264f78",
      black: "#000000",
      red: "#cd3131",
      green: "#0dbc79",
      yellow: "#e5e510",
      blue: "#2472c8",
      magenta: "#bc3fbc",
      cyan: "#11a8cd",
      white: "#e5e5e5",
      brightBlack: "#666666",
      brightRed: "#f14c4c",
      brightGreen: "#23d18b",
      brightYellow: "#f5f543",
      brightBlue: "#3b8eea",
      brightMagenta: "#d670d6",
      brightCyan: "#29b8db",
      brightWhite: "#e5e5e5",
    },
    ui: {
      background: "#1e1e1e",
      sidebar: "#181818",
      card: "#252526",
      muted: "#2a2d2e",
      mutedForeground: "#9d9d9d",
      accent: "#37373d",
      border: "#2b2b2b",
      primary: "#0078d4",
      primaryForeground: "#ffffff",
      destructive: "#f14c4c",
      success: "#23d18b",
      warning: "#cca700",
    },
  },
  light: {
    label: "Light",
    dark: false,
    terminal: {
      background: "#ffffff",
      foreground: "#24292f",
      cursor: "#0969da",
      cursorAccent: "#ffffff",
      selectionBackground: "#b6d7ff",
      black: "#24292f",
      red: "#cf222e",
      green: "#116329",
      yellow: "#7d4e00",
      blue: "#0969da",
      magenta: "#8250df",
      cyan: "#1b7c83",
      white: "#6e7781",
      brightBlack: "#57606a",
      brightRed: "#a40e26",
      brightGreen: "#1a7f37",
      brightYellow: "#633c01",
      brightBlue: "#218bff",
      brightMagenta: "#a475f9",
      brightCyan: "#3192aa",
      brightWhite: "#8c959f",
    },
    ui: {
      background: "#ffffff",
      sidebar: "#f6f8fa",
      card: "#ffffff",
      muted: "#eaeef2",
      mutedForeground: "#57606a",
      accent: "#e7ecf0",
      border: "#d0d7de",
      primary: "#0969da",
      primaryForeground: "#ffffff",
      destructive: "#cf222e",
      success: "#1a7f37",
      warning: "#9a6700",
    },
  },
  solarizedLight: {
    label: "Solarized Light",
    dark: false,
    terminal: {
      background: "#fdf6e3",
      foreground: "#586e75",
      cursor: "#586e75",
      cursorAccent: "#fdf6e3",
      selectionBackground: "#e0d8c0",
      black: "#073642",
      red: "#dc322f",
      green: "#859900",
      yellow: "#b58900",
      blue: "#268bd2",
      magenta: "#d33682",
      cyan: "#2aa198",
      white: "#93a1a1",
      brightBlack: "#002b36",
      brightRed: "#cb4b16",
      brightGreen: "#586e75",
      brightYellow: "#657b83",
      brightBlue: "#839496",
      brightMagenta: "#6c71c4",
      brightCyan: "#93a1a1",
      brightWhite: "#eee8d5",
    },
    ui: {
      background: "#fdf6e3",
      sidebar: "#eee8d5",
      card: "#fdf6e3",
      muted: "#e9e2cc",
      mutedForeground: "#6c7f86",
      accent: "#e4ddc8",
      border: "#ddd6c1",
      primary: "#268bd2",
      primaryForeground: "#ffffff",
      destructive: "#dc322f",
      success: "#859900",
      warning: "#b58900",
    },
  },
  synthwave: {
    label: "Synthwave",
    dark: true,
    backdrop: SYNTHWAVE_BACKDROP,
    terminal: {
      background: "#1a1033",
      foreground: "#f4e9ff",
      cursor: "#ff3ea5",
      cursorAccent: "#1a1033",
      selectionBackground: "#ff3ea555",
      black: "#2a1f4a",
      red: "#fe4450",
      green: "#72f1b8",
      yellow: "#fede5d",
      blue: "#36f9f6",
      magenta: "#ff7edb",
      cyan: "#03edf9",
      white: "#e8dfff",
      brightBlack: "#6d5a99",
      brightRed: "#ff6b7a",
      brightGreen: "#9cffd3",
      brightYellow: "#fff08a",
      brightBlue: "#7dfcfa",
      brightMagenta: "#ffa6e9",
      brightCyan: "#7af6ff",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#1a1033",
      sidebar: "#140c29",
      card: "#21153f",
      muted: "#2a1c4d",
      mutedForeground: "#a593c9",
      accent: "#38265f",
      border: "#33235a",
      primary: "#ff3ea5",
      primaryForeground: "#1a1033",
      destructive: "#fe4450",
      success: "#72f1b8",
      warning: "#fede5d",
    },
  },
  starryNight: {
    label: "Starry Night",
    dark: true,
    backdrop: STARRY_NIGHT_BACKDROP,
    terminal: {
      background: "#0b1026",
      foreground: "#dfe6ff",
      cursor: "#ffd479",
      cursorAccent: "#0b1026",
      selectionBackground: "#3d4f8a99",
      black: "#1b2240",
      red: "#ff7a90",
      green: "#8fe3a8",
      yellow: "#ffd479",
      blue: "#7aa7ff",
      magenta: "#c79bff",
      cyan: "#7fdcff",
      white: "#d6ddf5",
      brightBlack: "#5a6694",
      brightRed: "#ff9fb0",
      brightGreen: "#b2f0c4",
      brightYellow: "#ffe3a3",
      brightBlue: "#a3c3ff",
      brightMagenta: "#dcbfff",
      brightCyan: "#a8e9ff",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#0b1026",
      sidebar: "#080c1e",
      card: "#121a38",
      muted: "#18214a",
      mutedForeground: "#8f9cc8",
      accent: "#222d5c",
      border: "#1f2950",
      primary: "#ffd479",
      primaryForeground: "#0b1026",
      destructive: "#ff7a90",
      success: "#8fe3a8",
      warning: "#ffd479",
    },
  },
  aurora: {
    label: "Aurora",
    dark: true,
    backdrop: AURORA_BACKDROP,
    terminal: {
      background: "#06141f",
      foreground: "#dcf5ee",
      cursor: "#5effc1",
      cursorAccent: "#06141f",
      selectionBackground: "#2c6b6699",
      black: "#122634",
      red: "#ff7b8a",
      green: "#5effc1",
      yellow: "#f2e58a",
      blue: "#6fb8ff",
      magenta: "#b98bff",
      cyan: "#5ce8e0",
      white: "#cfe6e2",
      brightBlack: "#4f6f7d",
      brightRed: "#ffa3ae",
      brightGreen: "#97ffd8",
      brightYellow: "#f8efb3",
      brightBlue: "#a1d1ff",
      brightMagenta: "#d4b8ff",
      brightCyan: "#95f3ee",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#06141f",
      sidebar: "#040f18",
      card: "#0b1e2b",
      muted: "#102838",
      mutedForeground: "#86a9b3",
      accent: "#173445",
      border: "#16303f",
      primary: "#5effc1",
      primaryForeground: "#06141f",
      destructive: "#ff7b8a",
      success: "#5effc1",
      warning: "#f2e58a",
    },
  },
  blueprint: {
    label: "Blueprint",
    dark: true,
    backdrop: BLUEPRINT_BACKDROP,
    terminal: {
      background: "#0f3d6e",
      foreground: "#eaf4ff",
      cursor: "#ffffff",
      cursorAccent: "#0f3d6e",
      selectionBackground: "#ffffff40",
      black: "#0a2a4d",
      red: "#ff8a80",
      green: "#a5f2c0",
      yellow: "#ffe38a",
      blue: "#9fd0ff",
      magenta: "#f0b3ff",
      cyan: "#8ff0ff",
      white: "#dbeaff",
      brightBlack: "#6f95c2",
      brightRed: "#ffb1aa",
      brightGreen: "#c6f8d6",
      brightYellow: "#fff0b8",
      brightBlue: "#c4e3ff",
      brightMagenta: "#f6d1ff",
      brightCyan: "#bdf6ff",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#0f3d6e",
      sidebar: "#0b3159",
      card: "#124677",
      muted: "#16507f",
      mutedForeground: "#a9c6e6",
      accent: "#1d5c90",
      border: "#2a6599",
      primary: "#ffffff",
      primaryForeground: "#0f3d6e",
      destructive: "#ff8a80",
      success: "#a5f2c0",
      warning: "#ffe38a",
    },
  },
  deepSea: {
    label: "Deep Sea",
    dark: true,
    backdrop: DEEP_SEA_BACKDROP,
    terminal: {
      background: "#062a40",
      foreground: "#e0f7ff",
      cursor: "#ff8fab",
      cursorAccent: "#062a40",
      selectionBackground: "#1f6f9a99",
      black: "#0b3550",
      red: "#ff6f91",
      green: "#5ee6b0",
      yellow: "#ffd166",
      blue: "#66c7ff",
      magenta: "#d59bff",
      cyan: "#4fe3f0",
      white: "#cdeaf5",
      brightBlack: "#5d8aa3",
      brightRed: "#ff9bb3",
      brightGreen: "#93f2cb",
      brightYellow: "#ffe099",
      brightBlue: "#9fdcff",
      brightMagenta: "#e6c1ff",
      brightCyan: "#8ef0f7",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#062a40",
      sidebar: "#04202f",
      card: "#0a334d",
      muted: "#0d3c58",
      mutedForeground: "#8fbcd1",
      accent: "#134a6b",
      border: "#124663",
      primary: "#ff8fab",
      primaryForeground: "#062a40",
      destructive: "#ff6f91",
      success: "#5ee6b0",
      warning: "#ffd166",
    },
  },
  sunset: {
    label: "Sunset",
    dark: true,
    backdrop: SUNSET_BACKDROP,
    terminal: {
      background: "#1f0d36",
      foreground: "#ffeee2",
      cursor: "#ffb057",
      cursorAccent: "#1f0d36",
      selectionBackground: "#7a2c6399",
      black: "#2d1546",
      red: "#ff6b6b",
      green: "#9be38a",
      yellow: "#ffcb6b",
      blue: "#8fa8ff",
      magenta: "#ff85c0",
      cyan: "#7fe0e0",
      white: "#f1dcd6",
      brightBlack: "#7d5f93",
      brightRed: "#ff9a9a",
      brightGreen: "#bff0b2",
      brightYellow: "#ffdd9c",
      brightBlue: "#b6c6ff",
      brightMagenta: "#ffb0d6",
      brightCyan: "#a9ecec",
      brightWhite: "#ffffff",
    },
    ui: {
      background: "#1f0d36",
      sidebar: "#170a29",
      card: "#281244",
      muted: "#33174f",
      mutedForeground: "#b99bc4",
      accent: "#42205f",
      border: "#3a1b55",
      primary: "#ff8a5b",
      primaryForeground: "#1f0d36",
      destructive: "#ff6b6b",
      success: "#9be38a",
      warning: "#ffcb6b",
    },
  },
  hanji: {
    label: "Hanji (한지)",
    dark: false,
    backdrop: HANJI_BACKDROP,
    terminal: {
      background: "#f3ecdc",
      foreground: "#3b2f23",
      cursor: "#a0522d",
      cursorAccent: "#f3ecdc",
      selectionBackground: "#c9a97a66",
      black: "#3b2f23",
      red: "#b03a2e",
      green: "#4f7a28",
      yellow: "#9a6b00",
      blue: "#2e5c8a",
      magenta: "#8a3c78",
      cyan: "#2a7a78",
      white: "#7d6e5b",
      brightBlack: "#6b5b48",
      brightRed: "#c9523f",
      brightGreen: "#679a38",
      brightYellow: "#b88200",
      brightBlue: "#3f74a8",
      brightMagenta: "#a54d91",
      brightCyan: "#349693",
      brightWhite: "#9c8b74",
    },
    ui: {
      background: "#f3ecdc",
      sidebar: "#ebe2cd",
      card: "#f7f1e4",
      muted: "#e5dac2",
      mutedForeground: "#7a6a55",
      accent: "#e0d3b6",
      border: "#d8cbaf",
      primary: "#a0522d",
      primaryForeground: "#ffffff",
      destructive: "#b03a2e",
      success: "#4f7a28",
      warning: "#9a6b00",
    },
  },
  cherryBlossom: {
    label: "Cherry Blossom (벚꽃)",
    dark: false,
    backdrop: CHERRY_BLOSSOM_BACKDROP,
    terminal: {
      background: "#fdf0f4",
      foreground: "#4a2c3a",
      cursor: "#d6457a",
      cursorAccent: "#fdf0f4",
      selectionBackground: "#f4a6bd66",
      black: "#4a2c3a",
      red: "#c0304f",
      green: "#3f7d4e",
      yellow: "#9a6500",
      blue: "#3b5ea8",
      magenta: "#b03a7a",
      cyan: "#2b7a83",
      white: "#8a7280",
      brightBlack: "#7a5c6a",
      brightRed: "#d6457a",
      brightGreen: "#4f9460",
      brightYellow: "#b57a00",
      brightBlue: "#5274c0",
      brightMagenta: "#c4528f",
      brightCyan: "#33909a",
      brightWhite: "#a48d99",
    },
    ui: {
      background: "#fdf0f4",
      sidebar: "#f8e4eb",
      card: "#fff6f9",
      muted: "#f3dce5",
      mutedForeground: "#85606f",
      accent: "#f0d3de",
      border: "#ead0da",
      primary: "#d6457a",
      primaryForeground: "#ffffff",
      destructive: "#c0304f",
      success: "#3f7d4e",
      warning: "#9a6500",
    },
  },
  morningSky: {
    label: "Morning Sky",
    dark: false,
    backdrop: MORNING_SKY_BACKDROP,
    terminal: {
      background: "#eef6fd",
      foreground: "#1f3448",
      cursor: "#2f7bd6",
      cursorAccent: "#eef6fd",
      selectionBackground: "#9cc8f266",
      black: "#1f3448",
      red: "#c2363c",
      green: "#2f7a3e",
      yellow: "#8f6200",
      blue: "#1f63b8",
      magenta: "#8a45b0",
      cyan: "#1a7a8c",
      white: "#6c7f91",
      brightBlack: "#4f6578",
      brightRed: "#d9534f",
      brightGreen: "#3d9450",
      brightYellow: "#a87500",
      brightBlue: "#2f7bd6",
      brightMagenta: "#a15cc7",
      brightCyan: "#2491a6",
      brightWhite: "#8a9bab",
    },
    ui: {
      background: "#eef6fd",
      sidebar: "#e3eef8",
      card: "#f7fbff",
      muted: "#dbe8f4",
      mutedForeground: "#5b7187",
      accent: "#d4e4f3",
      border: "#cddcea",
      primary: "#2f7bd6",
      primaryForeground: "#ffffff",
      destructive: "#c2363c",
      success: "#2f7a3e",
      warning: "#8f6200",
    },
  },
};

/**
 * Terminal fonts. Bundled ones ship with the app (see main.tsx); system ones
 * come with Windows (D2Coding only if the user installed it).
 */
export const FONTS = [
  { name: "JetBrains Mono", bundled: true },
  { name: "Cascadia Code", bundled: true },
  { name: "Fira Code", bundled: true },
  { name: "Source Code Pro", bundled: true },
  { name: "IBM Plex Mono", bundled: true },
  { name: "Roboto Mono", bundled: true },
  { name: "Ubuntu Mono", bundled: true },
  { name: "Inconsolata", bundled: true },
  { name: "Victor Mono", bundled: true },
  { name: "Consolas", bundled: false },
  { name: "Cascadia Mono", bundled: false },
  { name: "Courier New", bundled: false },
  { name: "Lucida Console", bundled: false },
  { name: "D2Coding", bundled: false },
] as const;
export type FontFamily = (typeof FONTS)[number]["name"];

/** CSS font stack with Korean-capable fallbacks for CJK glyphs. */
export function fontStack(font: FontFamily): string {
  return `"${font}", "Cascadia Mono", Consolas, "D2Coding", "Malgun Gothic", monospace`;
}

/** Pushes the theme's UI palette into the shadcn CSS variables. */
export function applyUiTheme(name: ThemeName) {
  const { ui, terminal, dark } = THEMES[name];
  const vars: Record<string, string> = {
    "--background": ui.background,
    "--foreground": terminal.foreground ?? "#ffffff",
    "--card": ui.card,
    "--card-foreground": terminal.foreground ?? "#ffffff",
    "--popover": ui.card,
    "--popover-foreground": terminal.foreground ?? "#ffffff",
    "--primary": ui.primary,
    "--primary-foreground": ui.primaryForeground,
    "--secondary": ui.muted,
    "--secondary-foreground": terminal.foreground ?? "#ffffff",
    "--muted": ui.muted,
    "--muted-foreground": ui.mutedForeground,
    "--accent": ui.accent,
    "--accent-foreground": terminal.foreground ?? "#ffffff",
    "--destructive": ui.destructive,
    "--border": ui.border,
    "--input": ui.border,
    "--ring": ui.primary,
    "--sidebar": ui.sidebar,
    "--success": ui.success,
    "--warning": ui.warning,
  };
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  // Native controls (scrollbars, inputs) follow `color-scheme`; `dark:` variants follow the class.
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}
