import { PLANTS, SPIRITS } from './game-data.js';

/* ------------------------------------------------------------------ */
/*  小图标                                                             */
/* ------------------------------------------------------------------ */

const ICON_BODIES = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5"/>',
  drop: '<path d="M12 3.2c3.2 4.2 5.3 7 5.3 9.9a5.3 5.3 0 0 1-10.6 0c0-2.9 2.1-5.7 5.3-9.9Z"/>',
  leaf: '<path d="M19.5 4.5C10 4.2 5 8.6 5 14a4.8 4.8 0 0 0 4.9 5c5.3 0 9.7-5 9.6-14.5Z"/><path d="M4.5 19.5C8 14 12 10.5 17.5 7.5"/>',
  heart: '<path d="M12 20s-7-4.3-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6c0 5.1-7 9.4-7 9.4Z"/>',
  star: '<path d="m12 3 2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L12 17l-5.5 3 1.1-6.2L3.1 9.5l6.2-.8Z" fill="currentColor" stroke="none"/>',
  'star-o': '<path d="m12 3 2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L12 17l-5.5 3 1.1-6.2L3.1 9.5l6.2-.8Z"/>',
  seed: '<path d="M12 20v-7"/><path d="M12 13c0-4 2.7-6 6-6 0 3.5-2 6-6 6Z"/><path d="M12 16c0-3-2-5-5-5 0 3 1.8 5 5 5Z"/>',
  harvest: '<path d="M4.5 10h15l-1.7 8.2a2 2 0 0 1-2 1.6H8.2a2 2 0 0 1-2-1.6Z"/><path d="M8 10c0-3 1.7-5 4-5s4 2 4 5"/><path d="M9.5 14v2M14.5 14v2"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  'sound-on': '<path d="M4 9.5v5h3.4l4.6 3.6V5.9L7.4 9.5Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11"/>',
  'sound-off': '<path d="M4 9.5v5h3.4l4.6 3.6V5.9L7.4 9.5Z"/><path d="m16 9 5 5M21 9l-5 5"/>',
  book: '<path d="M12 6.5C9.5 5 6.5 4.8 4 5.5v13c2.5-.7 5.5-.5 8 1 2.5-1.5 5.5-1.7 8-1v-13c-2.5-.7-5.5-.5-8 1Z"/><path d="M12 6.5v13"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.7 2.7 0 1 1 4.3 2.2c-1 .7-1.8 1.2-1.8 2.5"/><circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none"/>',
  reset: '<path d="M4.5 10.5a7.8 7.8 0 1 1 1.3 6.1"/><path d="M4.5 5.5v5h5"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 6.8"/>',
  sparkle: '<path d="M12 3c.7 4.3 2.4 6 6.7 6.7-4.3.7-6 2.4-6.7 6.7-.7-4.3-2.4-6-6.7-6.7C9.6 9 11.3 7.3 12 3Z"/><path d="M18.5 16.5c.3 1.6 1 2.3 2.5 2.5-1.6.3-2.3 1-2.5 2.5-.3-1.6-1-2.3-2.5-2.5 1.6-.3 2.3-1 2.5-2.5Z"/>',
  'chevron-down': '<path d="m7 10 5 5 5-5"/>',
  install: '<path d="M12 4v11M8 11.5l4 4 4-4M4.5 19.5h15"/>',
  cloud: '<path d="M7 18.5h9.8a3.7 3.7 0 0 0 .5-7.4 5.5 5.5 0 0 0-10.5-1.4A4.5 4.5 0 0 0 7 18.5Z"/>',
  rain: '<path d="M6.8 15.5h9.8a3.5 3.5 0 0 0 .4-7 5.2 5.2 0 0 0-10-1.3 4.3 4.3 0 0 0-.2 8.3Z"/><path d="m8.5 18.5-.8 2M12.5 18.5l-.8 2M16.5 18.5l-.8 2"/>',
  mist: '<path d="M5 8h14M8 12h11M4 16h12M10 20h9"/>',
  snow: '<path d="M6.8 13.5h9.8a3.5 3.5 0 0 0 .4-7 5.2 5.2 0 0 0-10-1.3 4.3 4.3 0 0 0-.2 8.3Z"/><path d="M12 16v6M9 19h6M10 16.6l4 4.8M14 16.6l-4 4.8"/>',
};

export function icon(name, className = '') {
  const body = ICON_BODIES[name] ?? '';
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function weatherArt(kind) {
  return icon(kind, `weather-glyph weather-glyph--${kind}`);
}

/* ------------------------------------------------------------------ */
/*  品牌标记                                                           */
/* ------------------------------------------------------------------ */

export function brandMark() {
  return `<svg class="brand-svg" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="29" fill="#eef2e4"/>
    <circle cx="32" cy="32" r="29" fill="none" stroke="#9caf8e" stroke-width="1.6"/>
    <path d="M32 46V27" fill="none" stroke="#55714f" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M32 33c-1-8 5-13 13-13 0 8-5 13-13 13Z" fill="#86a27c"/>
    <path d="M32 39c0-7-5-11-12-11 0 7 5 11 12 11Z" fill="#6d8c66"/>
    <path d="M41 18c1 4 3 5 7 6-4 1-6 2-7 6-1-4-3-5-7-6 4-1 6-2 7-6Z" fill="#e5b562"/>
    <ellipse cx="32" cy="54" rx="12" ry="2.7" fill="#7e6a52" opacity=".15"/>
  </svg>`;
}

/* ------------------------------------------------------------------ */
/*  植物插画                                                           */
/* ------------------------------------------------------------------ */

function leafAt(cx, cy, rx, ry, rotation, fill, veinColor = '#55754f', veinOpacity = 0.32) {
  return `<g transform="rotate(${rotation} ${cx} ${cy})">
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>
    <path d="M${cx - rx * 0.78} ${cy} Q${cx} ${cy - 1.8} ${cx + rx * 0.86} ${cy}" fill="none" stroke="${veinColor}" stroke-width="1" stroke-linecap="round" opacity="${veinOpacity}"/>
  </g>`;
}

function petalFlower(cx, cy, { count, dist, rx, ry, fill, stroke, centerFill, centerStroke, centerRadius, start = 0 }) {
  const petals = Array.from({ length: count }, (_, i) => {
    const angle = start + (360 / count) * i;
    return `<ellipse cx="${cx}" cy="${cy - dist}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="1" transform="rotate(${angle} ${cx} ${cy})"/>`;
  }).join('');
  return `<g>${petals}<circle cx="${cx}" cy="${cy}" r="${centerRadius}" fill="${centerFill}" stroke="${centerStroke}" stroke-width="1.2"/></g>`;
}

function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const x = u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0];
  const y = u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1];
  const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
  const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
  return { x, y, dx, dy };
}

function plantMint() {
  const flower = (cx, cy, scale = 1, fill = '#c9bae1') => {
    const petals = Array.from({ length: 6 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 6;
      return `<circle cx="${(cx + Math.cos(angle) * 4.3 * scale).toFixed(2)}" cy="${(cy + Math.sin(angle) * 4.3 * scale).toFixed(2)}" r="${(2.25 * scale).toFixed(2)}" fill="${fill}" opacity=".95"/>`;
    }).join('');
    return `<g>${petals}<circle cx="${cx}" cy="${cy}" r="${(1.6 * scale).toFixed(2)}" fill="#fbf8f3"/></g>`;
  };
  return [
    '<ellipse cx="60" cy="121" rx="28" ry="6" fill="#6f5a44" opacity=".14"/>',
    '<path d="M60 118 C57 99 63 79 59 54" fill="none" stroke="#5d7d57" stroke-width="2.6" stroke-linecap="round"/>',
    '<path d="M59 79 C52 73 48 65 50 55" fill="none" stroke="#67865f" stroke-width="1.7" stroke-linecap="round"/>',
    '<path d="M61 71 C67 62 70 53 69 45" fill="none" stroke="#67865f" stroke-width="1.7" stroke-linecap="round"/>',
    leafAt(44, 96, 21, 8.2, 30, '#7c9e77'),
    leafAt(76, 93, 21, 8.2, -30, '#70936b'),
    leafAt(42, 77, 19, 7.4, 33, '#89a981'),
    leafAt(78, 75, 19, 7.4, -33, '#7fa078'),
    leafAt(47, 60, 15, 6, 30, '#93af8a'),
    leafAt(72, 58, 15, 6, -30, '#88a780'),
    '<g class="art-sway-soft">',
    flower(51, 54, 1.05, '#c7b6df'),
    flower(69, 45, 0.9, '#b6a4d2'),
    flower(58, 38, 1.15, '#d0c0e6'),
    flower(63, 28, 0.75, '#bcabcf'),
    '</g>',
  ].join('');
}

function plantDaisy() {
  const leaves = [
    leafAt(46, 99, 16, 6, 35, '#7e9d76'),
    leafAt(77, 94, 17, 6, -37, '#71926b'),
    leafAt(52, 80, 12, 4.6, 37, '#8aa580'),
    leafAt(71, 75, 12, 4.6, -34, '#7e9d76'),
  ].join('');
  const smallFlower = (cx, cy, scale) =>
    petalFlower(cx, cy, {
      count: 9,
      dist: 9.5 * scale,
      rx: 4.2 * scale,
      ry: 10.5 * scale,
      fill: '#fcf7ec',
      stroke: '#e1d3bc',
      centerFill: '#e8b553',
      centerStroke: '#d7a142',
      centerRadius: 5.2 * scale,
    });
  return [
    '<ellipse cx="60" cy="121" rx="28" ry="6" fill="#6f5a44" opacity=".13"/>',
    '<path d="M60 118 C62 95 57 70 60 48" fill="none" stroke="#617f5a" stroke-width="2.4" stroke-linecap="round"/>',
    '<path d="M59 118 C48 98 35 80 31 61" fill="none" stroke="#67865f" stroke-width="2" stroke-linecap="round"/>',
    '<path d="M62 118 C75 95 88 82 91 65" fill="none" stroke="#67865f" stroke-width="2" stroke-linecap="round"/>',
    leaves,
    '<g class="art-sway-soft">',
    smallFlower(31, 59, 0.74),
    smallFlower(91, 63, 0.7),
    '<g transform="rotate(-8 60 60)">',
    leafAt(52, 67, 10, 4, 50, '#7e9d76'),
    leafAt(68, 67, 10, 4, -50, '#71926b'),
    '</g>',
    petalFlower(60, 47, {
      count: 13,
      dist: 17.5,
      rx: 6.4,
      ry: 15.5,
      fill: '#fdf8ee',
      stroke: '#e3d4bd',
      centerFill: '#eab656',
      centerStroke: '#d6a043',
      centerRadius: 10.2,
      start: 8,
    }),
    '<circle cx="56.7" cy="43.7" r="1.1" fill="#c98d36" opacity=".45"/><circle cx="63.1" cy="43.2" r="1.1" fill="#c98d36" opacity=".45"/><circle cx="60" cy="49.5" r="1.1" fill="#c98d36" opacity=".45"/><circle cx="56.6" cy="50.7" r="1" fill="#c98d36" opacity=".35"/><circle cx="63.7" cy="50" r="1" fill="#c98d36" opacity=".35"/>',
    '</g>',
  ].join('');
}

function plantFern() {
  const fronds = [
    { p: [58, 118, 56, 96, 63, 56, 59, 15], color: '#6f9470', leaflets: 11, length: 17 },
    { p: [56, 118, 39, 102, 19, 73, 27, 34], color: '#5f8364', leaflets: 10, length: 16 },
    { p: [64, 118, 84, 102, 101, 71, 93, 32], color: '#678c6b', leaflets: 10, length: 16 },
    { p: [55, 118, 39, 107, 20, 100, 12, 82], color: '#7da07b', leaflets: 7, length: 12 },
    { p: [65, 118, 82, 108, 99, 98, 109, 79], color: '#769b75', leaflets: 7, length: 12 },
  ];

  const parts = ['<ellipse cx="60" cy="121" rx="29" ry="6" fill="#6f5a44" opacity=".13"/>'];
  for (const frond of fronds) {
    const [p0, p1, p2, p3] = [
      frond.p.slice(0, 2),
      frond.p.slice(2, 4),
      frond.p.slice(4, 6),
      frond.p.slice(6, 8),
    ];
    parts.push(
      `<path d="M${p0[0]} ${p0[1]} C${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]} ${p3[0]} ${p3[1]}" fill="none" stroke="${frond.color}" stroke-width="2" stroke-linecap="round"/>`,
    );
    for (let i = 0; i < frond.leaflets; i += 1) {
      const t = 0.18 + (i / (frond.leaflets - 1)) * 0.72;
      const point = cubicPoint(p0, p1, p2, p3, t);
      const length = frond.length * (1 - t * 0.58);
      const magnitude = Math.hypot(point.dx, point.dy) || 1;
      const nx = -point.dy / magnitude;
      const ny = point.dx / magnitude;
      const angle = (Math.atan2(ny, nx) * 180) / Math.PI;
      for (const side of [1, -1]) {
        const cx = point.x + nx * (length / 2 + 1.8) * side;
        const cy = point.y + ny * (length / 2 + 1.8) * side;
        parts.push(
          `<ellipse cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" rx="${(length / 2).toFixed(2)}" ry="${(3.1 - t * 0.8).toFixed(2)}" fill="${frond.color}" transform="rotate(${angle.toFixed(1)} ${cx.toFixed(2)} ${cy.toFixed(2)})" opacity="${(0.84 + t * 0.15).toFixed(2)}"/>`,
        );
      }
    }
  }
  // 顶端卷起来的小蕨芽
  parts.push(
    '<g class="art-sway-soft"><path d="M59 17 C62 9 70 10 69 17 C68 22 63 21 64 17" fill="none" stroke="#7ca07b" stroke-width="2" stroke-linecap="round"/></g>',
  );
  return parts.join('');
}

function plantSunflower() {
  return [
    '<ellipse cx="60" cy="121" rx="29" ry="6" fill="#6f5a44" opacity=".14"/>',
    '<path d="M60 118 C63 98 57 80 62 58" fill="none" stroke="#577952" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M57 96 C43 81 29 84 25 96 C35 105 48 105 57 96Z" fill="#5e8259"/>',
    '<path d="M63 86 C77 73 91 77 95 89 C85 98 72 96 63 86Z" fill="#6a8e62"/>',
    '<path d="M58 108 C45 98 34 102 30 112 C40 118 51 117 58 108Z" fill="#6b8f63"/>',
    '<path d="M39 89 C43 92 48 93 53 92" fill="none" stroke="#91ad87" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>',
    '<path d="M70 84 C75 88 81 89 87 88" fill="none" stroke="#98b28c" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>',
    '<g class="art-sway-soft">',
    '<g transform="rotate(-6 62 48)">',
    petalFlower(62, 48, {
      count: 18,
      dist: 24,
      rx: 8,
      ry: 19,
      fill: '#efc25f',
      stroke: '#d7a23d',
      centerFill: '#835538',
      centerStroke: '#6e452e',
      centerRadius: 20,
      start: 5,
    }),
    '<circle cx="62" cy="48" r="13.6" fill="#996640"/>',
    '<circle cx="58.5" cy="43.5" r="1.3" fill="#6f482f"/><circle cx="65.5" cy="43" r="1.3" fill="#6f482f"/><circle cx="55.5" cy="49" r="1.2" fill="#6f482f"/><circle cx="61.5" cy="49.2" r="1.3" fill="#6f482f"/><circle cx="67.5" cy="48.5" r="1.2" fill="#6f482f"/><circle cx="58.5" cy="54.5" r="1.2" fill="#6f482f"/><circle cx="64.5" cy="54" r="1.2" fill="#6f482f"/>',
    '</g>',
    '</g>',
  ].join('');
}

function plantLavender() {
  const stems = [
    { p: [57, 117, 46, 96, 35, 72, 30, 39], flowers: 9, color: '#9385b2' },
    { p: [60, 117, 55, 92, 51, 65, 48, 27], flowers: 10, color: '#a192bf' },
    { p: [63, 117, 64, 91, 66, 62, 64, 20], flowers: 11, color: '#9a8ab8' },
    { p: [65, 117, 73, 94, 79, 73, 82, 36], flowers: 9, color: '#8e7fad' },
    { p: [68, 116, 83, 100, 91, 84, 96, 57], flowers: 7, color: '#a596c1' },
  ];
  const parts = [
    '<ellipse cx="60" cy="121" rx="28" ry="6" fill="#6f5a44" opacity=".13"/>',
    leafAt(46, 111, 5, 22, 24, '#829a79'),
    leafAt(56, 113, 4.5, 23, 8, '#7b9472'),
    leafAt(65, 113, 4.5, 23, -6, '#829a79'),
    leafAt(75, 111, 5, 22, -24, '#8ba382'),
  ];
  for (const stem of stems) {
    const [p0, p1, p2, p3] = [
      stem.p.slice(0, 2),
      stem.p.slice(2, 4),
      stem.p.slice(4, 6),
      stem.p.slice(6, 8),
    ];
    parts.push(
      `<path d="M${p0[0]} ${p0[1]} C${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]} ${p3[0]} ${p3[1]}" fill="none" stroke="#728b68" stroke-width="1.9" stroke-linecap="round"/>`,
    );
    for (let i = 0; i < stem.flowers; i += 1) {
      const t = 0.57 + (i / Math.max(1, stem.flowers - 1)) * 0.4;
      const point = cubicPoint(p0, p1, p2, p3, t);
      const magnitude = Math.hypot(point.dx, point.dy) || 1;
      const tx = point.dx / magnitude;
      const ty = point.dy / magnitude;
      const nx = -ty;
      const ny = tx;
      const angle = (Math.atan2(ty, tx) * 180) / Math.PI + 90;
      for (const side of [1, -1]) {
        const cx = point.x + nx * 3.4 * side;
        const cy = point.y + ny * 3.4 * side;
        const fill = i > stem.flowers - 3 ? '#bfb0d8' : stem.color;
        parts.push(
          `<ellipse cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" rx="3.1" ry="${(4.4 + i * 0.06).toFixed(2)}" fill="${fill}" transform="rotate(${angle.toFixed(1)} ${cx.toFixed(2)} ${cy.toFixed(2)})"/>`,
        );
      }
      parts.push(
        `<ellipse cx="${point.x.toFixed(2)}" cy="${point.y.toFixed(2)}" rx="2.6" ry="4.2" fill="${stem.color}" opacity=".9" transform="rotate(${angle.toFixed(1)} ${point.x.toFixed(2)} ${point.y.toFixed(2)})"/>`,
      );
    }
  }
  return parts.join('');
}

function plantSucculent() {
  const center = { x: 60, y: 79 };
  const rings = [
    { count: 8, dist: 28, rx: 12, ry: 28, fill: '#8ea78f', stroke: '#dce7d7', start: 0 },
    { count: 6, dist: 20, rx: 9.5, ry: 21, fill: '#a4b99e', stroke: '#e2ebde', start: 30 },
    { count: 5, dist: 12, rx: 6, ry: 13, fill: '#b7c9ad', stroke: '#e7eee2', start: 5 },
  ];
  const parts = [
    '<ellipse cx="60" cy="120" rx="27" ry="6" fill="#6f5a44" opacity=".14"/>',
    '<circle cx="37" cy="115" r="4.2" fill="#c9bfae" opacity=".8"/><circle cx="44" cy="118" r="2.6" fill="#b8ad9c" opacity=".8"/><circle cx="79" cy="117" r="3.2" fill="#c9bfae" opacity=".8"/>',
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i += 1) {
      const angle = ring.start + (360 / ring.count) * i;
      parts.push(
        `<ellipse cx="${center.x}" cy="${center.y - ring.dist}" rx="${ring.rx}" ry="${ring.ry}" fill="${ring.fill}" stroke="${ring.stroke}" stroke-width="1.1" transform="rotate(${angle} ${center.x} ${center.y})"/>`,
      );
    }
  }
  parts.push(
    `<circle cx="${center.x}" cy="${center.y}" r="7.1" fill="#c8d7bd" stroke="#e5ecde" stroke-width="1.2"/>`,
    `<circle cx="${center.x}" cy="${center.y}" r="2.6" fill="#95ad91" opacity=".7"/>`,
  );
  return parts.join('');
}

function plantCamellia() {
  return [
    '<ellipse cx="60" cy="121" rx="29" ry="6" fill="#6f5a44" opacity=".14"/>',
    '<path d="M40 118 C48 101 56 84 63 58" fill="none" stroke="#7b5c47" stroke-width="3.6" stroke-linecap="round"/>',
    '<path d="M58 79 C70 79 83 75 91 66" fill="none" stroke="#7b5c47" stroke-width="2.2" stroke-linecap="round"/>',
    '<path d="M54 95 C45 94 35 97 29 103" fill="none" stroke="#7b5c47" stroke-width="1.8" stroke-linecap="round"/>',
    leafAt(43, 98, 18, 7.4, 22, '#53745a'),
    leafAt(37, 74, 17, 7, 42, '#5f8163'),
    leafAt(79, 93, 17, 7, -28, '#54765b'),
    leafAt(88, 79, 14, 5.6, -20, '#648565'),
    leafAt(55, 109, 15, 6, 8, '#5a7b5f'),
    '<path d="M29 102 C36 99 42 98 50 99" fill="none" stroke="#91ab8e" stroke-width="1" stroke-linecap="round" opacity=".55"/>',
    // 右侧的花苞
    '<circle cx="94" cy="64" r="9.4" fill="#d98e96" stroke="#c67881" stroke-width="1.2"/>',
    '<path d="M88 67 C90 57 97 55 102 58 C99 62 96 65 93 70Z" fill="#6d8d69"/>',
    '<path d="M93 72 C95 66 100 65 104 67 C101 71 97 73 93 72Z" fill="#7d9b76"/>',
    '<g class="art-sway-soft">',
    petalFlower(63, 48, {
      count: 7,
      dist: 12,
      rx: 18,
      ry: 23,
      fill: '#d98f97',
      stroke: '#c67b84',
      centerFill: '#e5a3aa',
      centerStroke: '#d18a92',
      centerRadius: 13,
      start: 12,
    }),
    petalFlower(63, 48, {
      count: 5,
      dist: 7,
      rx: 13,
      ry: 17,
      fill: '#e8a9af',
      stroke: '#d8959d',
      centerFill: '#f0b9be',
      centerStroke: '#e2a4aa',
      centerRadius: 8,
      start: 40,
    }),
    petalFlower(63, 48, {
      count: 4,
      dist: 3,
      rx: 8,
      ry: 11,
      fill: '#f1bdc1',
      stroke: '#e5a8ae',
      centerFill: '#edc466',
      centerStroke: '#d8ab50',
      centerRadius: 4.2,
      start: 15,
    }),
    '<circle cx="62" cy="44" r="1.2" fill="#b98536" opacity=".55"/><circle cx="65.6" cy="46.4" r="1.1" fill="#b98536" opacity=".55"/><circle cx="61" cy="48.2" r="1" fill="#b98536" opacity=".55"/>',
    '</g>',
  ].join('');
}

function plantNarcissus() {
  const leaves = [
    '<path d="M54 118 C42 100 32 82 27 59" fill="none" stroke="#7f9e7b" stroke-width="6.2" stroke-linecap="round"/>',
    '<path d="M58 118 C50 93 43 72 39 48" fill="none" stroke="#88a683" stroke-width="5.4" stroke-linecap="round"/>',
    '<path d="M61 118 C57 96 55 76 55 57" fill="none" stroke="#789875" stroke-width="5.8" stroke-linecap="round"/>',
    '<path d="M64 118 C73 97 83 83 90 61" fill="none" stroke="#81a07d" stroke-width="5.6" stroke-linecap="round"/>',
    '<path d="M67 118 C79 103 88 95 96 86" fill="none" stroke="#789875" stroke-width="5" stroke-linecap="round"/>',
  ].join('');
  const smallFlower = (cx, cy, scale) => [
    '<g class="art-sway-soft">',
    petalFlower(cx, cy, {
      count: 6,
      dist: 9.2 * scale,
      rx: 5.1 * scale,
      ry: 13 * scale,
      fill: '#fffaf0',
      stroke: '#e4d8c3',
      centerFill: '#e8b650',
      centerStroke: '#d09b3e',
      centerRadius: 6.6 * scale,
      start: 0,
    }).replace('</g>', ''),
    `<circle cx="${cx}" cy="${cy}" r="${4.2 * scale}" fill="#f6d98c"/>`,
    `<circle cx="${cx - 2 * scale}" cy="${cy - 1.8 * scale}" r="${1.5 * scale}" fill="#f9e7ae"/><circle cx="${cx + 2.1 * scale}" cy="${cy - 1.2 * scale}" r="${1.4 * scale}" fill="#f9e7ae"/><circle cx="${cx}" cy="${cy + 2.4 * scale}" r="${1.4 * scale}" fill="#f9e7ae"/>`,
    '</g>',
  ].join('');
  return [
    '<ellipse cx="60" cy="121" rx="28" ry="6" fill="#6f5a44" opacity=".13"/>',
    leaves,
    '<path d="M58 116 C49 94 45 72 42 49" fill="none" stroke="#67865f" stroke-width="2.2" stroke-linecap="round"/>',
    '<path d="M61 116 C60 94 61 68 62 37" fill="none" stroke="#67865f" stroke-width="2.2" stroke-linecap="round"/>',
    '<path d="M64 116 C74 99 83 76 82 53" fill="none" stroke="#67865f" stroke-width="2.2" stroke-linecap="round"/>',
    smallFlower(42, 45, 0.78),
    smallFlower(62, 34, 0.94),
    smallFlower(82, 49, 0.8),
    '<ellipse cx="92" cy="75" rx="6.5" ry="10" fill="#eae2c7" stroke="#d5cbb0" stroke-width="1.1" transform="rotate(36 92 75)"/>',
    '<path d="M88 81 C92 76 96 74 100 74" fill="none" stroke="#7f9e7b" stroke-width="2" stroke-linecap="round"/>',
  ].join('');
}

const PLANT_BODIES = {
  mint: plantMint,
  daisy: plantDaisy,
  fern: plantFern,
  sunflower: plantSunflower,
  lavender: plantLavender,
  succulent: plantSucculent,
  camellia: plantCamellia,
  narcissus: plantNarcissus,
};

const plantBodyCache = new Map();
function plantBody(id) {
  if (!plantBodyCache.has(id)) {
    const draw = PLANT_BODIES[id];
    plantBodyCache.set(id, draw ? draw() : '');
  }
  return plantBodyCache.get(id);
}

export function plantArt(id, className = '') {
  const plant = PLANTS[id];
  return `<svg class="plant-art ${className}" viewBox="0 0 120 130" aria-hidden="true" data-plant="${id}">${plantBody(id)}</svg>`;
}

/* ------------------------------------------------------------------ */
/*  花灵头像                                                           */
/* ------------------------------------------------------------------ */

function face(ink, { eyeLeft = 31, eyeRight = 49, eyeY = 42, eyeR = 2.1, smileY = 50, cheeks = true, smile = true } = {}) {
  const eyes = `<circle cx="${eyeLeft}" cy="${eyeY}" r="${eyeR}" fill="${ink}"/><circle cx="${eyeRight}" cy="${eyeY}" r="${eyeR}" fill="${ink}"/><circle cx="${eyeLeft - eyeR * 0.35}" cy="${eyeY - eyeR * 0.35}" r="${eyeR * 0.32}" fill="#fffdf8"/><circle cx="${eyeRight - eyeR * 0.35}" cy="${eyeY - eyeR * 0.35}" r="${eyeR * 0.32}" fill="#fffdf8"/>`;
  const cheek = cheeks
    ? `<ellipse cx="${eyeLeft - 8.2}" cy="${eyeY + 7.4}" rx="4.2" ry="2.7" fill="#df8f88" opacity=".38"/><ellipse cx="${eyeRight + 8.2}" cy="${eyeY + 7.4}" rx="4.2" ry="2.7" fill="#df8f88" opacity=".38"/>`
    : '';
  const mouth = smile
    ? `<path d="M${(eyeLeft + eyeRight) / 2 - 4} ${smileY} Q${(eyeLeft + eyeRight) / 2} ${smileY + 4.5} ${(eyeLeft + eyeRight) / 2 + 4} ${smileY}" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/>`
    : '';
  return eyes + cheek + mouth;
}

const SPIRIT_BODIES = {
  dew: (spirit) => `
    <ellipse cx="40" cy="74" rx="24" ry="4.2" fill="${spirit.ink}" opacity=".12"/>
    <path d="M40 24 C39 16 41 11 45 7" fill="none" stroke="#6d8d66" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="33" cy="15" rx="8" ry="4.2" fill="#8ba983" transform="rotate(-28 33 15)"/>
    <ellipse cx="48" cy="11" rx="8.5" ry="4.4" fill="#7a9b74" transform="rotate(24 48 11)"/>
    <circle cx="40" cy="46" r="26" fill="${spirit.tone}"/>
    <circle cx="41" cy="44" r="23.5" fill="none" stroke="#ffffff" stroke-width="2" opacity=".2"/>
    <ellipse cx="29" cy="34" rx="8" ry="5.4" fill="#ffffff" opacity=".2" transform="rotate(-28 29 34)"/>
    ${face(spirit.ink, { eyeY: 43, smileY: 52 })}
  `,
  bluebird: (spirit) => `
    <ellipse cx="40" cy="75" rx="23" ry="4" fill="${spirit.ink}" opacity=".12"/>
    <path d="M37 24 C32 16 35 11 40 10 M42 24 C45 16 50 14 52 16" fill="none" stroke="#c88e52" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="23" cy="53" rx="15" ry="10" fill="#d9b079" transform="rotate(-18 23 53)"/>
    <circle cx="38" cy="46" r="25" fill="${spirit.tone}"/>
    <circle cx="38" cy="46" r="24" fill="none" stroke="#ffffff" stroke-width="2" opacity=".18"/>
    <ellipse cx="27" cy="55" rx="12" ry="7" fill="#f7ead5" opacity=".7" transform="rotate(-22 27 55)"/>
    <path d="M59 42 L71 47 L59 52Z" fill="#d88b4e" stroke="#b8733e" stroke-width="1.2" stroke-linejoin="round"/>
    ${face(spirit.ink, { eyeLeft: 39, eyeRight: 51, eyeY: 40, eyeR: 2, smileY: 48, cheeks: false })}
    <ellipse cx="45" cy="48" rx="3" ry="2" fill="#df8f88" opacity=".32"/>
  `,
  breeze: (spirit) => `
    <ellipse cx="40" cy="75" rx="25" ry="4" fill="${spirit.ink}" opacity=".10"/>
    <ellipse cx="44" cy="18" rx="10" ry="5" fill="#9cb38e" transform="rotate(-24 44 18)"/>
    <path d="M44 24 C44 18 48 14 54 12" fill="none" stroke="#7f996f" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="25" cy="48" r="17" fill="${spirit.tone}"/>
    <circle cx="42" cy="40" r="22" fill="${spirit.tone}"/>
    <circle cx="58" cy="49" r="15" fill="${spirit.tone}"/>
    <ellipse cx="40" cy="56" rx="29" ry="15" fill="${spirit.tone}"/>
    <ellipse cx="34" cy="37" rx="10" ry="6" fill="#ffffff" opacity=".16" transform="rotate(-22 34 37)"/>
    <path d="M29 44 Q32 47 35 44 M45 43 Q48 46 51 43" fill="none" stroke="${spirit.ink}" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M37 51 Q40 54.5 43 51" fill="none" stroke="${spirit.ink}" stroke-width="1.8" stroke-linecap="round"/>
    <ellipse cx="24" cy="51" rx="4" ry="2.5" fill="#df8f88" opacity=".34"/><ellipse cx="56" cy="51" rx="4" ry="2.5" fill="#df8f88" opacity=".34"/>
  `,
  firefly: (spirit) => `
    <ellipse cx="40" cy="75" rx="22" ry="4" fill="${spirit.ink}" opacity=".12"/>
    <path d="M33 26 C29 18 25 16 22 17 M47 26 C51 18 55 16 58 17" fill="none" stroke="${spirit.ink}" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="22" cy="16" r="2.4" fill="${spirit.ink}"/><circle cx="58" cy="16" r="2.4" fill="${spirit.ink}"/>
    <ellipse cx="23" cy="37" rx="15" ry="7" fill="#fff7db" opacity=".68" stroke="#d8cfae" stroke-width="1.2" transform="rotate(-34 23 37)"/>
    <ellipse cx="57" cy="37" rx="15" ry="7" fill="#fff7db" opacity=".68" stroke="#d8cfae" stroke-width="1.2" transform="rotate(34 57 37)"/>
    <circle cx="40" cy="55" r="21" fill="#f7df7c" opacity=".3"/>
    <circle cx="40" cy="45" r="21" fill="${spirit.tone}"/>
    <circle cx="40" cy="56" r="12.5" fill="#f6dc73"/>
    <circle cx="40" cy="56" r="9.5" fill="#fbeaa2" opacity=".85"/>
    <path d="M37 45 C34 39 34 32 37 27" fill="none" stroke="${spirit.ink}" stroke-width="1.8" stroke-linecap="round"/>
    ${face(spirit.ink, { eyeY: 41, eyeR: 2, smileY: 47 })}
  `,
  squirrel: (spirit) => `
    <ellipse cx="39" cy="75" rx="24" ry="4" fill="${spirit.ink}" opacity=".12"/>
    <path d="M57 58 C75 57 77 31 61 24 C65 35 60 43 54 45" fill="#cf9468" stroke="${spirit.ink}" stroke-width="1.4" stroke-linecap="round"/>
    <ellipse cx="24" cy="26" rx="7.5" ry="12" fill="${spirit.tone}" stroke="${spirit.ink}" stroke-width="1.3" transform="rotate(-18 24 26)"/>
    <ellipse cx="52" cy="25" rx="7.5" ry="12" fill="${spirit.tone}" stroke="${spirit.ink}" stroke-width="1.3" transform="rotate(18 52 25)"/>
    <ellipse cx="24" cy="27" rx="3.2" ry="6.6" fill="#f0c9aa" opacity=".8" transform="rotate(-18 24 27)"/>
    <ellipse cx="52" cy="26" rx="3.2" ry="6.6" fill="#f0c9aa" opacity=".8" transform="rotate(18 52 26)"/>
    <circle cx="38" cy="47" r="25" fill="${spirit.tone}"/>
    <ellipse cx="39" cy="55" rx="14" ry="11" fill="#f7e4cf" opacity=".9"/>
    ${face(spirit.ink, { eyeLeft: 30, eyeRight: 47, eyeY: 41 })}
    <path d="M36 47 Q39 44.8 42 47 Q39 51 36 47Z" fill="${spirit.ink}"/>
    <path d="M35 53 Q39 56 43 53" fill="none" stroke="${spirit.ink}" stroke-width="1.5" stroke-linecap="round"/>
  `,
  hedgehog: (spirit) => `
    <ellipse cx="40" cy="75" rx="25" ry="4" fill="${spirit.ink}" opacity=".12"/>
    <path d="M13 48 L18 31 L25 36 L28 21 L35 29 L40 16 L46 27 L52 19 L56 31 L63 28 L63 44 L68 52 L60 59 L54 50 L47 59 L40 50 L33 59 L26 51 L20 58Z" fill="#a98e72" stroke="${spirit.ink}" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="38" cy="50" r="24" fill="${spirit.tone}"/>
    <ellipse cx="30" cy="54" rx="16" ry="13.5" fill="#f5e2cb" opacity=".92"/>
    <circle cx="35" cy="42" r="2.1" fill="${spirit.ink}"/>
    <circle cx="34.3" cy="41.2" r=".7" fill="#fffdf8"/>
    <ellipse cx="25" cy="55" rx="3.4" ry="2.2" fill="#df8f88" opacity=".34"/>
    <ellipse cx="19" cy="55" rx="4.3" ry="3.6" fill="${spirit.ink}"/>
    <path d="M23 59 Q28 62.5 33 59" fill="none" stroke="${spirit.ink}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="56" cy="48" r="4.6" fill="${spirit.tone}" stroke="${spirit.ink}" stroke-width="1.2"/>
  `,
  snow: (spirit) => `
    <ellipse cx="40" cy="75" rx="23" ry="4" fill="${spirit.ink}" opacity=".1"/>
    <ellipse cx="28" cy="22" rx="7.6" ry="18" fill="${spirit.tone}" stroke="${spirit.ink}" stroke-width="1.3" transform="rotate(-8 28 22)"/>
    <ellipse cx="52" cy="22" rx="7.6" ry="18" fill="${spirit.tone}" stroke="${spirit.ink}" stroke-width="1.3" transform="rotate(8 52 22)"/>
    <ellipse cx="28" cy="23" rx="3.4" ry="12" fill="#eebfc2" opacity=".72" transform="rotate(-8 28 23)"/>
    <ellipse cx="52" cy="23" rx="3.4" ry="12" fill="#eebfc2" opacity=".72" transform="rotate(8 52 23)"/>
    <circle cx="40" cy="49" r="24" fill="${spirit.tone}"/>
    ${face(spirit.ink, { eyeY: 46, smileY: 55 })}
    <path d="M36 52 Q40 49.6 44 52 Q40 56 36 52Z" fill="#d98f92"/>
    <path d="M11 63 Q40 73 69 63 L69 71 Q40 82 11 71Z" fill="#cf8582"/>
    <path d="M56 68 L64 84 L57 81 L53 88 L48 73Z" fill="#d18a86"/>
  `,
  cat: (spirit) => `
    <ellipse cx="40" cy="75" rx="24" ry="4" fill="${spirit.ink}" opacity=".12"/>
    <path d="M17 46 L15 22 L31 32Z" fill="${spirit.tone}" stroke="${spirit.ink}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M63 46 L65 22 L49 32Z" fill="${spirit.tone}" stroke="${spirit.ink}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M19 39 L18 28 L25 33Z" fill="#e8aaa3" opacity=".75"/>
    <path d="M61 39 L62 28 L55 33Z" fill="#e8aaa3" opacity=".75"/>
    <circle cx="40" cy="48" r="25" fill="${spirit.tone}"/>
    <path d="M34 27 L36 35 M40 25 L40 35 M46 27 L44 35" fill="none" stroke="#b59a79" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>
    <path d="M28 43 Q31 46 34 43 M46 43 Q49 46 52 43" fill="none" stroke="${spirit.ink}" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M37 52 Q40 54.6 43 52" fill="none" stroke="${spirit.ink}" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M38.5 48.8 L41.5 48.8 L40 51.4Z" fill="#d58b8d"/>
    <path d="M23 53 L15 51 M23 57 L15 59 M57 53 L65 51 M57 57 L65 59" fill="none" stroke="${spirit.ink}" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
    <ellipse cx="26" cy="56" rx="4" ry="2.4" fill="#df8f88" opacity=".28"/><ellipse cx="54" cy="56" rx="4" ry="2.4" fill="#df8f88" opacity=".28"/>
  `,
};

export function spiritArt(id, className = '') {
  const spirit = SPIRITS[id];
  if (!spirit) return '';
  const draw = SPIRIT_BODIES[id];
  return `<svg class="spirit-art ${className}" viewBox="0 0 80 80" aria-hidden="true" data-spirit="${id}">${draw ? draw(spirit) : ''}</svg>`;
}

/* ------------------------------------------------------------------ */
/*  封面场景                                                           */
/* ------------------------------------------------------------------ */

export function titleSceneArt() {
  const scenePlants = [
    { id: 'daisy', x: 62, y: 448, w: 178, h: 193 },
    { id: 'sunflower', x: 392, y: 444, w: 168, h: 182 },
    { id: 'fern', x: 36, y: 498, w: 178, h: 193 },
    { id: 'camellia', x: 408, y: 486, w: 175, h: 190 },
  ]
    .map(
      ({ id, x, y, w, h }) =>
        `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 120 132" overflow="visible">${plantBody(id)}</svg>`,
    )
    .join('');

  return `<svg class="title-scene" viewBox="0 0 620 730" role="img" aria-label="一座被四季花草围绕的小院木门，门口蹲着一只猫">
    <defs>
      <clipPath id="titleArchClip">
        <path d="M40 690V320a270 270 0 0 1 540 0v370Z"/>
      </clipPath>
      <radialGradient id="titleSkyGlow" cx="62%" cy="24%" r="65%">
        <stop offset="0" stop-color="#fbf3df"/>
        <stop offset="1" stop-color="#efe7d5"/>
      </radialGradient>
    </defs>
    <path d="M48 699V326a270 270 0 0 1 540 0v373Z" fill="#7e8b6f" opacity=".12"/>
    <path d="M40 690V320a270 270 0 0 1 540 0v370Z" fill="url(#titleSkyGlow)"/>
    <g clip-path="url(#titleArchClip)">
      <circle cx="466" cy="160" r="92" fill="#f3d59d" opacity=".22"/>
      <circle cx="466" cy="160" r="55" fill="#f2d398"/>
      <circle cx="466" cy="160" r="69" fill="none" stroke="#e7c28b" stroke-width="2" opacity=".5"/>
      <g fill="#fbf7ed" opacity=".86">
        <ellipse cx="165" cy="170" rx="52" ry="18"/><ellipse cx="205" cy="160" rx="40" ry="21"/><ellipse cx="238" cy="173" rx="34" ry="14"/>
        <ellipse cx="98" cy="128" rx="35" ry="11" opacity=".55"/><ellipse cx="125" cy="122" rx="27" ry="14" opacity=".55"/>
      </g>
      <g opacity=".75" fill="none" stroke="#c8b697" stroke-width="2" stroke-linecap="round">
        <path d="M164 110c5-5 10-5 15 0M188 102c5-5 10-5 15 0"/>
      </g>

      <!-- 远处的树影与山坡 -->
      <circle cx="122" cy="358" r="86" fill="#a9c3a2" opacity=".7"/>
      <circle cx="86" cy="330" r="55" fill="#98b592" opacity=".65"/>
      <circle cx="508" cy="350" r="92" fill="#b1c9a6" opacity=".7"/>
      <circle cx="552" cy="318" r="58" fill="#9dba96" opacity=".65"/>
      <circle cx="332" cy="320" r="60" fill="#b9cfaf" opacity=".38"/>
      <path d="M0 486 Q130 420 270 472 T500 455 Q565 440 620 470 L620 730 L0 730Z" fill="#c4d8bb"/>
      <path d="M0 535 Q150 490 300 530 T620 515 L620 730 L0 730Z" fill="#b4cda9"/>
      <path d="M0 620 Q160 574 320 614 T620 595 L620 730 L0 730Z" fill="#a8c39d"/>

      <!-- 石墙与木门 -->
      <rect x="112" y="432" width="142" height="258" rx="18" fill="#e7dcc7" stroke="#cdbea5" stroke-width="3"/>
      <rect x="366" y="432" width="142" height="258" rx="18" fill="#e7dcc7" stroke="#cdbea5" stroke-width="3"/>
      <g fill="none" stroke="#d3c5ad" stroke-width="2" opacity=".8" stroke-linecap="round">
        <path d="M130 484h105M124 542h118M130 600h104M137 652h96M385 486h106M380 543h116M385 600h104M390 652h96"/>
      </g>
      <g fill="none" stroke="#dccfb9" stroke-width="2" stroke-linecap="round">
        <path d="M160 434v18M205 432v22M246 436v14M392 434v18M438 432v22M480 436v14"/>
      </g>
      <path d="M246 690V378a64 64 0 0 1 128 0v312Z" fill="#cf9f77" stroke="#8b6748" stroke-width="4.5"/>
      <path d="M263 382V690M281 369V690M299 357V690M317 351V690M335 357V690M353 369V690M371 382V690" fill="none" stroke="#b5845f" stroke-width="2.2" opacity=".75"/>
      <path d="M246 428H374" fill="none" stroke="#9e6f4e" stroke-width="3" opacity=".65"/>
      <circle cx="350" cy="532" r="6" fill="#e6bd65" stroke="#876241" stroke-width="2"/>
      <path d="M350 538c0 13-8 16-14 21" fill="none" stroke="#876241" stroke-width="2" stroke-linecap="round"/>
      <path d="M310 463c9 3 16 10 19 20" fill="none" stroke="#dbb489" stroke-width="2" opacity=".6" stroke-linecap="round"/>

      <!-- 门头与纸灯 -->
      <path d="M196 340 Q310 270 424 340 L440 374 Q310 320 180 374Z" fill="#748b78" stroke="#506856" stroke-width="4" stroke-linejoin="round"/>
      <path d="M210 346 Q310 290 410 346" fill="none" stroke="#b9cbb5" stroke-width="2.2" opacity=".75" stroke-linecap="round"/>
      <path d="M202 365 Q310 316 418 365" fill="none" stroke="#5c7463" stroke-width="2" opacity=".5" stroke-linecap="round"/>
      <path d="M210 345 C204 365 204 378 204 390M410 345 C416 365 416 378 416 390" fill="none" stroke="#695847" stroke-width="1.8" stroke-linecap="round"/>
      <g class="art-lantern">
        <circle cx="204" cy="404" r="18" fill="#f4cf85" opacity=".25"/>
        <rect x="192" y="389" width="24" height="30" rx="10" fill="#f3cc80" stroke="#b7834b" stroke-width="1.8"/>
        <path d="M198 391v26M210 391v26" fill="none" stroke="#d6a45d" stroke-width="1.2" opacity=".75"/>
        <path d="M200 419v8M208 419v8" fill="none" stroke="#b7834b" stroke-width="1.6" stroke-linecap="round"/>
      </g>
      <g class="art-lantern">
        <circle cx="416" cy="404" r="18" fill="#f4cf85" opacity=".25"/>
        <rect x="404" y="389" width="24" height="30" rx="10" fill="#f3cc80" stroke="#b7834b" stroke-width="1.8"/>
        <path d="M410 391v26M422 391v26" fill="none" stroke="#d6a45d" stroke-width="1.2" opacity=".75"/>
        <path d="M412 419v8M420 419v8" fill="none" stroke="#b7834b" stroke-width="1.6" stroke-linecap="round"/>
      </g>

      <!-- 小径 -->
      <path d="M272 690 C292 660 266 628 280 600 C294 628 330 626 342 600 C354 628 322 660 350 690Z" fill="#efe4ce" opacity=".85"/>
      <g fill="#f7efde" stroke="#d8cab2" stroke-width="1.6">
        <ellipse cx="311" cy="674" rx="42" ry="12"/>
        <ellipse cx="300" cy="642" rx="29" ry="9"/>
        <ellipse cx="320" cy="613" rx="24" ry="7.5"/>
        <ellipse cx="307" cy="588" rx="18" ry="6"/>
      </g>

      <!-- 四季植物 -->
      ${scenePlants}

      <!-- 门边的一只猫 -->
      <g transform="translate(228 584) scale(.78)">
        <ellipse cx="33" cy="84" rx="32" ry="7" fill="#5d4b38" opacity=".14"/>
        <path d="M25 78 C43 88 55 66 44 44 C47 58 40 66 33 66" fill="none" stroke="#ad8563" stroke-width="11" stroke-linecap="round"/>
        <ellipse cx="30" cy="66" rx="22" ry="26" fill="#b99271"/>
        <circle cx="30" cy="40" r="19" fill="#c29c7b"/>
        <path d="M15 31 L13 12 L27 25Z" fill="#c29c7b" stroke="#9e7b5b" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M45 31 L47 12 L33 25Z" fill="#c29c7b" stroke="#9e7b5b" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M18 40 Q21 43 24 40 M36 40 Q39 43 42 40" fill="none" stroke="#5d4a39" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M27 47 Q30 50 33 47" fill="none" stroke="#5d4a39" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M29 43 L31 43 L30 45Z" fill="#a76f6a"/>
        <path d="M18 47 L10 45 M18 51 L10 53 M42 47 L50 45 M42 51 L50 53" fill="none" stroke="#6f5946" stroke-width="1" stroke-linecap="round" opacity=".55"/>
        <ellipse cx="12" cy="78" rx="9" ry="4.4" fill="#c29c7b"/>
        <ellipse cx="47" cy="78" rx="9" ry="4.4" fill="#c29c7b"/>
      </g>

      <!-- 空中飘落的小花瓣 -->
      <g opacity=".8">
        <path d="M142 238c7-8 16-7 18 2-8 4-13 3-18-2Z" fill="#e7b3b0"/>
        <path d="M482 272c6-7 14-6 16 2-7 3-12 2-16-2Z" fill="#ecc6a9"/>
        <path d="M236 232c4-6 10-5 12 1-5 3-9 2-12-1Z" fill="#f0d188"/>
        <path d="M394 220c4-6 10-5 12 1-5 3-9 2-12-1Z" fill="#e7b3b0"/>
        <circle cx="300" cy="230" r="2.5" fill="#e6c88f" opacity=".72"/>
        <circle cx="188" cy="270" r="2" fill="#dca6a2" opacity=".6"/>
        <circle cx="548" cy="238" r="2" fill="#dfb57c" opacity=".65"/>
      </g>

      <!-- 屋顶上的小鸟 -->
      <g transform="translate(386 279)">
        <ellipse cx="12" cy="13" rx="11" ry="8" fill="#e9d3ae"/>
        <circle cx="20" cy="9" r="6" fill="#ecd8b5"/>
        <path d="M25 8 L32 10 L25 12Z" fill="#cf8b4d"/>
        <circle cx="21.5" cy="8" r="1" fill="#574637"/>
        <path d="M5 15 C-1 10 1 5 5 5" fill="none" stroke="#d3b98f" stroke-width="2.4" stroke-linecap="round"/>
      </g>
    </g>

    <!-- 外框 -->
    <path d="M40 690V320a270 270 0 0 1 540 0v370" fill="none" stroke="#d4c8b1" stroke-width="4"/>
    <path d="M56 682V326a254 254 0 0 1 508 0v356" fill="none" stroke="#e6dcc8" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round" opacity=".9"/>
  </svg>`;
}

/* ------------------------------------------------------------------ */
/*  结局小景                                                           */
/* ------------------------------------------------------------------ */

export function endingSceneArt() {
  return `<svg class="ending-scene" viewBox="0 0 900 260" role="img" aria-label="走过四季的小院，春、夏、秋、冬依次盛开">
    <defs>
      <linearGradient id="endingSky" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#f5dfe0"/>
        <stop offset=".33" stop-color="#f6ebc7"/>
        <stop offset=".66" stop-color="#f1d3b5"/>
        <stop offset="1" stop-color="#dde8ee"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="900" height="260" rx="36" fill="url(#endingSky)"/>
    <circle cx="790" cy="60" r="34" fill="#fbf5df" opacity=".7"/>
    <path d="M0 200 Q150 150 300 190 T600 180 Q750 160 900 200 L900 260 L0 260Z" fill="#b7cba9" opacity=".75"/>
    <path d="M0 225 Q180 190 360 222 T720 210 Q820 200 900 228 L900 260 L0 260Z" fill="#a5bd98" opacity=".62"/>
    <g opacity=".9">
      <circle cx="128" cy="78" r="3.2" fill="#e4b0ad"/><circle cx="286" cy="64" r="2.6" fill="#ecc984"/><circle cx="452" cy="82" r="3" fill="#dfb08d"/><circle cx="640" cy="58" r="2.6" fill="#bfd2de"/><circle cx="806" cy="118" r="2.2" fill="#e3c7a1"/>
    </g>
    <g>
      <ellipse cx="150" cy="210" rx="76" ry="10" fill="#617558" opacity=".13"/>
      <svg x="70" y="92" width="160" height="175" viewBox="0 0 120 132">${plantBody('daisy')}</svg>
    </g>
    <g>
      <ellipse cx="360" cy="210" rx="76" ry="10" fill="#617558" opacity=".13"/>
      <svg x="282" y="86" width="156" height="172" viewBox="0 0 120 132">${plantBody('lavender')}</svg>
    </g>
    <g>
      <ellipse cx="570" cy="210" rx="76" ry="10" fill="#617558" opacity=".13"/>
      <svg x="492" y="92" width="158" height="172" viewBox="0 0 120 132">${plantBody('camellia')}</svg>
    </g>
    <g>
      <ellipse cx="780" cy="210" rx="76" ry="10" fill="#617558" opacity=".13"/>
      <svg x="700" y="88" width="160" height="175" viewBox="0 0 120 132">${plantBody('narcissus')}</svg>
    </g>
  </svg>`;
}

export function plantGem(id) {
  const plant = PLANTS[id];
  return `<span class="plant-gem" style="--gem:${plant.tone}">${plantArt(id)}</span>`;
}

export function starRow(count, total = 3) {
  return Array.from({ length: total }, (_, i) =>
    i < count ? icon('star', 'star-filled') : icon('star-o', 'star-empty'),
  ).join('');
}
