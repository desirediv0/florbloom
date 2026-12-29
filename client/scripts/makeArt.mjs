/**
 * Draws the paper-cut flower illustrations used on the home page, header and as
 * product placeholders, and saves them in public/art.
 *   node scripts/makeArt.mjs
 * They stand in until real photos are uploaded in the admin.
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const OUT = new URL("../public/art/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

// Same picture on every run
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jitter = (n) => (rnd() - 0.5) * 2 * n;
const r1 = (n) => Math.round(n * 10) / 10;

/* Colours: [base (near the middle), tip] from the outer petals inwards */
const C = {
  lilac: [["#8E68CB", "#D9C7F5"], ["#7F57C0", "#C6AEEC"], ["#6B46A8", "#AE90DF"], ["#573690", "#9770CF"]],
  plum: [["#4A2B78", "#8F67C9"], ["#40246A", "#7A52B6"], ["#351C5A", "#6B46A8"], ["#2A1547", "#573690"]],
  blush: [["#E79A9A", "#FBDDD6"], ["#E08A8E", "#F7CBC4"], ["#D27680", "#F0B3AF"], ["#BC5E6C", "#E59A9A"]],
  peach: [["#EFA277", "#FDE0C8"], ["#E99266", "#FACDAE"], ["#DC7D52", "#F4B48E"], ["#C56840", "#EB9A70"]],
  white: [["#D9CFE8", "#FFFFFF"], ["#D3C7E4", "#FEFCFF"], ["#CBBDDF", "#F8F3FD"], ["#C2B2D9", "#F0E8F9"]],
  butter: [["#EDB540", "#FCE7A6"], ["#E6A932", "#F9DB86"], ["#DA9A24", "#F4CC64"], ["#C5861A", "#EDBB48"]],
  berry: [["#A32552", "#E77A9A"], ["#931E49", "#DA6087"], ["#80183F", "#C94873"], ["#6A1234", "#B2345F"]],
  leaf: [["#3F6350", "#86AC8E"], ["#35563F", "#6F9A78"], ["#5B7F62", "#A6C5A5"]],
};

const defs = new Map();
const grad = ([base, tip]) => {
  const id = `g${base.slice(1)}${tip.slice(1)}`;
  defs.set(id, `<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${base}"/><stop offset=".55" stop-color="${tip}" stop-opacity=".96"/><stop offset="1" stop-color="${tip}"/></linearGradient>`);
  return `url(#${id})`;
};
const lin = (a, b, dir = "x2='1' y2='0'") => {
  const id = `l${a.slice(1)}${b.slice(1)}${dir.replace(/\W/g, "")}`;
  defs.set(id, `<linearGradient id="${id}" x1="0" y1="0" ${dir}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`);
  return `url(#${id})`;
};
const at = (x, y, body, rot = 0, s = 1) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${s})">${body}</g>`;
const lift = (body, size = "s") => `<g filter="url(#${size})">${body}</g>`;

/* Petals point up from 0,0. w = half width, h = length */
const SHAPES = {
  round: (w, h) => `M0 0C${r1(w * 0.7)} ${r1(-h * 0.12)} ${r1(w * 1.25)} ${r1(-h * 0.62)} ${r1(w * 0.72)} ${r1(-h * 0.92)}C${r1(w * 0.4)} ${r1(-h * 1.05)} ${r1(w * 0.12)} ${r1(-h)} 0 ${r1(-h * 0.96)}C${r1(-w * 0.12)} ${r1(-h)} ${r1(-w * 0.4)} ${r1(-h * 1.05)} ${r1(-w * 0.72)} ${r1(-h * 0.92)}C${r1(-w * 1.25)} ${r1(-h * 0.62)} ${r1(-w * 0.7)} ${r1(-h * 0.12)} 0 0Z`,
  point: (w, h) => `M0 0C${r1(w * 0.95)} ${r1(-h * 0.2)} ${r1(w * 1.1)} ${r1(-h * 0.62)} 0 ${r1(-h)}C${r1(-w * 1.1)} ${r1(-h * 0.62)} ${r1(-w * 0.95)} ${r1(-h * 0.2)} 0 0Z`,
  thin: (w, h) => `M0 0C${r1(w * 0.8)} ${r1(-h * 0.3)} ${r1(w * 1.1)} ${r1(-h * 0.8)} ${r1(w * 0.4)} ${r1(-h * 0.97)}Q0 ${r1(-h * 1.03)} ${r1(-w * 0.4)} ${r1(-h * 0.97)}C${r1(-w * 1.1)} ${r1(-h * 0.8)} ${r1(-w * 0.8)} ${r1(-h * 0.3)} 0 0Z`,
};

function ring(R, count, shape, width, color, turn, fold = false) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = turn + (i * 360) / count + jitter(5);
    const h = R * (1 + jitter(0.05));
    const crease = fold ? `<path d="M0 ${r1(-h * 0.18)}L0 ${r1(-h * 0.86)}" stroke="${color[0]}" stroke-opacity=".35" stroke-width="${r1(Math.max(0.8, R * 0.012))}"/>` : "";
    out += at(0, 0, lift(`<path d="${SHAPES[shape](R * width, h)}" fill="${grad(color)}"/>${crease}`, "p"), a);
  }
  return out;
}
const dots = (n, radius, size, fill) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + jitter(0.1);
    const d = radius * (1 + jitter(0.12));
    return `<circle cx="${r1(Math.cos(a) * d)}" cy="${r1(Math.sin(a) * d)}" r="${r1(size * (1 + jitter(0.25)))}" fill="${fill}"/>`;
  }).join("");

const F = {
  rose(R, c) {
    let s = "";
    [[1, 6, 0.62], [0.86, 6, 0.62], [0.72, 5, 0.66], [0.57, 5, 0.68], [0.43, 4, 0.72], [0.3, 4, 0.75], [0.18, 3, 0.8]]
      .forEach(([k, n, w], i) => (s += ring(R * k, n, "round", w, c[Math.min(3, Math.floor(i / 1.7))], i * 37)));
    return s;
  },
  peony(R, c) {
    let s = "";
    [[1, 9, 0.36], [0.88, 9, 0.36], [0.74, 8, 0.36], [0.6, 8, 0.38], [0.46, 7, 0.4], [0.32, 6, 0.42]]
      .forEach(([k, n, w], i) => (s += ring(R * k, n, "round", w, c[Math.min(3, Math.floor(i / 1.6))], i * 21)));
    return s + dots(9, R * 0.09, R * 0.028, "#F4CC64") + dots(4, R * 0.035, R * 0.028, "#FCE7A6");
  },
  lotus(R, c) {
    let s = "";
    [[1, 9, 0.25], [0.86, 9, 0.25], [0.69, 8, 0.27], [0.5, 7, 0.29]].forEach(([k, n, w], i) => (s += ring(R * k, n, "point", w, c[i], i * 20, true)));
    return s + lift(`<circle r="${r1(R * 0.15)}" fill="#EDBB48"/>`, "p") + dots(16, R * 0.17, R * 0.022, "#FCE7A6") + dots(7, R * 0.08, R * 0.018, "#C5861A");
  },
  anemone(R, c) {
    return ring(R, 6, "round", 0.52, c[0], 0) + ring(R * 0.82, 6, "round", 0.5, c[1], 30) +
      dots(26, R * 0.3, R * 0.026, "#2A1B40") + lift(`<circle r="${r1(R * 0.17)}" fill="#2A1B40"/>`, "p") + dots(9, R * 0.09, R * 0.016, "#6B46A8");
  },
  daisy(R, c) {
    return ring(R, 15, "thin", 0.14, c[0], 0) + ring(R * 0.84, 14, "thin", 0.14, c[1], 12) +
      lift(`<circle r="${r1(R * 0.24)}" fill="#EDB540"/>`, "p") + dots(16, R * 0.18, R * 0.024, "#C5861A") + dots(9, R * 0.09, R * 0.024, "#FCE7A6");
  },
  lily(R, c) {
    let s = ring(R, 3, "point", 0.27, c[1], 60, true) + ring(R, 3, "point", 0.32, c[0], 0, true);
    for (let i = 0; i < 6; i++) s += at(0, 0, `<path d="M0 0L0 ${r1(-R * 0.4)}" stroke="#A6C5A5" stroke-width="${r1(R * 0.02)}"/><ellipse cy="${r1(-R * 0.42)}" rx="${r1(R * 0.055)}" ry="${r1(R * 0.025)}" fill="#C56840"/>`, i * 60 + 22);
    return s;
  },
  hydrangea(R, c) {
    let s = "";
    for (let i = 0; i < 46; i++) {
      const d = R * 0.84 * Math.sqrt((46 - i) / 46), a = i * 2.39996;
      s += at(Math.cos(a) * d, Math.sin(a) * d, ring(R * 0.27, 4, "round", 0.46, c[i % 3], jitter(45)) + `<circle r="${r1(R * 0.028)}" fill="#FFF"/>`);
    }
    return s;
  },
};
const flower = (kind, x, y, R, color, turn = jitter(60)) => at(x, y, lift(F[kind](R, C[color]), "m"), turn);

const leaf = (x, y, rot, h, w = 0.24, k = 0) => {
  const c = C.leaf[k];
  let veins = `<path d="M0 0L0 ${r1(-h * 0.92)}" stroke="${c[0]}" stroke-width="${r1(h * 0.014)}" stroke-opacity=".7"/>`;
  for (let i = 1; i < 5; i++) veins += `<path d="M0 ${r1(-h * i * 0.17)}L${r1(w * h * 0.5)} ${r1(-h * (i * 0.17 + 0.13))}M0 ${r1(-h * i * 0.17)}L${r1(-w * h * 0.5)} ${r1(-h * (i * 0.17 + 0.13))}" stroke="${c[0]}" stroke-width="${r1(h * 0.008)}" stroke-opacity=".45" fill="none"/>`;
  return at(x, y, lift(`<path d="${SHAPES.point(w * h, h)}" fill="${grad(c)}"/>${veins}`, "p"), rot);
};
const eucalyptus = (x, y, rot, h) => {
  let s = `<path d="M0 0Q${r1(h * 0.05)} ${r1(-h * 0.5)} 0 ${r1(-h)}" stroke="#5B7F62" stroke-width="${r1(h * 0.014)}" fill="none"/>`;
  for (let i = 1; i <= 7; i++) for (const side of [-1, 1]) s += at(h * 0.02, -h * (0.16 + i * 0.115), lift(`<ellipse cx="0" cy="${r1(-h * 0.075)}" rx="${r1(h * 0.055)}" ry="${r1(h * 0.075 * (1.1 - i * 0.05))}" fill="${grad(C.leaf[2])}"/>`, "p"), side * (62 - i * 3));
  return at(x, y, s + leaf(0, -h * 0.96, 0, h * 0.14, 0.3, 2), rot);
};
const gyp = (x, y, rot, h, color = "#FFFFFF") => {
  let s = "";
  for (let i = 0; i < 9; i++) {
    const a = jitter(26), l = h * (0.6 + rnd() * 0.4), rad = (a * Math.PI) / 180;
    const px = Math.sin(rad) * l, py = -Math.cos(rad) * l;
    s += `<path d="M0 0Q${r1(px * 0.2)} ${r1(py * 0.6)} ${r1(px)} ${r1(py)}" stroke="#86AC8E" stroke-width="${r1(h * 0.008)}" fill="none"/>` + lift(`<g transform="translate(${r1(px)} ${r1(py)})">${dots(5, h * 0.022, h * 0.02, color)}<circle r="${r1(h * 0.014)}" fill="#F4CC64"/></g>`, "p");
  }
  return at(x, y, s, rot);
};

/* A rounded mass of flowers. list = [kind, colour] in order of size */
function dome(cx, cy, rx, ry, list, green = true) {
  let s = "";
  if (green) {
    for (let i = 0; i < 13; i++) {
      const a = -88 + i * 14.6, rad = (a * Math.PI) / 180;
      const x = cx + Math.sin(rad) * rx * 0.55, y = cy - Math.cos(rad) * ry * 0.45 + ry * 0.15;
      s += i % 3 === 1 ? eucalyptus(x, y, a, rx * 0.95) : i % 3 === 2 ? gyp(x, y, a, rx * 0.92) : leaf(x, y, a + jitter(6), rx * 0.86, 0.22, i % 2);
    }
  }
  const spots = [[-0.66, 0.36, 0.31], [0.66, 0.36, 0.31], [-0.72, -0.12, 0.29], [0.72, -0.12, 0.3], [-0.42, -0.55, 0.3], [0.42, -0.57, 0.3], [0, -0.74, 0.28], [0, 0.52, 0.31], [-0.33, 0.12, 0.36], [0.36, 0.1, 0.35], [0.02, -0.26, 0.37]];
  spots.forEach(([x, y, k], i) => {
    const [kind, color] = list[i % list.length];
    s += flower(kind, cx + x * rx, cy + y * ry, k * rx * (1 + jitter(0.06)), color);
  });
  return s;
}

const bow = (x, y, s, a, b) => at(x, y, lift(
  `<path d="M-6 8C-30 60 -46 96 -62 128L-38 120L-28 140C-12 96 2 50 4 8Z" fill="${lin(b, a)}"/><path d="M6 8C28 56 48 90 66 118L42 116L34 138C14 96 0 50 -4 8Z" fill="${lin(a, b)}"/>
   <path d="M0 0C-40 -52 -104 -46 -100 -4C-98 36 -40 34 0 6Z" fill="${lin(a, b)}"/><path d="M0 0C40 -52 104 -46 100 -4C98 36 40 34 0 6Z" fill="${lin(b, a)}"/>
   <path d="M-14 0C-48 -26 -80 -24 -80 -4C-78 14 -44 16 -14 6Z" fill="${b}" opacity=".55"/><path d="M14 0C48 -26 80 -24 80 -4C78 14 44 16 14 6Z" fill="${b}" opacity=".55"/>
   <rect x="-17" y="-16" width="34" height="34" rx="9" fill="${lin(a, b)}"/>`, "m"), 0, s);

/* Whole subjects, drawn on 900 x 900 */
const bouquet = (list, paper, ribbon) => {
  const [p1, p2, p3] = paper;
  return lift(`<path d="M150 400L450 860L750 400L640 300L260 300Z" fill="${lin(p2, p3)}"/><path d="M150 400L90 300L300 250L450 860Z" fill="${lin(p1, p2)}"/><path d="M750 400L812 296L600 250L450 860Z" fill="${lin(p2, p1)}"/>`, "l")
    + dome(450, 330, 292, 235, list)
    + lift(`<path d="M168 432C250 560 360 560 470 545L500 870L404 870Z" fill="${lin(p1, p2)}"/>`, "m")
    + lift(`<path d="M736 432C660 560 560 580 424 540L402 870L500 870Z" fill="${lin(p2, p1)}"/>`, "m")
    + `<path d="M424 540L440 866M560 548L474 866M300 530L424 866" stroke="${p3}" stroke-width="2" stroke-opacity=".5"/>` + bow(452, 700, 1.05, ...ribbon);
};
const hatbox = (list, box, ribbon) =>
  dome(450, 370, 300, 215, list, true) +
  lift(`<path d="M176 500L196 800C200 850 700 850 704 800L724 500C700 560 200 560 176 500Z" fill="${lin(box[0], box[1])}"/><path d="M166 470C166 570 734 570 734 470L730 540C716 612 184 612 170 540Z" fill="${lin(box[1], box[0])}"/>`, "l") + bow(450, 648, 1.15, ...ribbon);

const cake = (a, b, list) => `${lift(`<path d="M400 720H500L520 850H380Z" fill="${lin("#FFFFFF", "#D9CFE8")}"/><ellipse cx="450" cy="852" rx="130" ry="20" fill="#E9E1F5"/><ellipse cx="450" cy="722" rx="330" ry="46" fill="${lin("#FFFFFF", "#DCD1EC")}"/>`, "l")}
  ${lift(`<path d="M190 480V690C190 740 710 740 710 690V480Z" fill="${lin(a[0], a[1])}"/><ellipse cx="450" cy="480" rx="260" ry="46" fill="${a[0]}"/>`, "m")}
  ${lift(`<path d="M190 480C190 546 214 566 226 540C238 520 246 600 270 596C292 590 286 540 306 546C326 552 324 624 350 622C376 620 366 556 390 556C412 556 412 602 434 602C458 602 452 552 476 554C500 556 494 640 522 638C548 636 542 552 564 548C586 546 584 598 606 594C628 588 626 530 644 530C664 530 668 560 684 548C702 534 710 510 710 480C710 424 190 424 190 480Z" fill="${lin(b[0], b[1])}"/>`, "m")}
  ${lift(`<path d="M290 300V450C290 486 610 486 610 450V300Z" fill="${lin(a[0], a[1])}"/><ellipse cx="450" cy="300" rx="160" ry="32" fill="${b[0]}"/>`, "m")}
  ${dots(0, 0, 0, "")}${leaf(330, 300, -58, 130)}${leaf(570, 296, 60, 130)}${leaf(450, 260, -10, 140, 0.22, 1)}${eucalyptus(520, 270, 34, 190)}${gyp(390, 260, -26, 190)}
  ${flower(list[0][0], 372, 262, 78, list[0][1])}${flower(list[1][0], 528, 262, 76, list[1][1])}${flower(list[2][0], 450, 216, 88, list[2][1])}
  ${leaf(640, 676, 80, 100)}${flower(list[1][0], 606, 674, 56, list[1][1])}${flower(list[0][0], 690, 684, 44, list[0][1])}${leaf(250, 690, -80, 90, 0.24, 1)}${flower(list[2][0], 262, 690, 48, list[2][1])}`;

const pot = (a, b) => `<path d="M286 560H614L574 828C570 856 330 856 326 828Z" fill="${lin(a, b)}"/><rect x="262" y="520" width="376" height="74" rx="14" fill="${lin(b, a)}"/>`;
const plant = (a, b) => {
  let s = "";
  [[-64, 330, 0], [62, 340, 1], [-38, 400, 1], [40, 410, 0], [-14, 460, 0], [16, 450, 2], [-82, 230, 2], [80, 240, 0], [2, 330, 1]].forEach(([r, h, k]) => {
    s += at(450, 560, `<path d="M0 0L0 ${-h * 0.45}" stroke="#3F6350" stroke-width="9"/>`, r) + at(450, 560, leaf(0, -h * 0.28, jitter(8), h * 0.84, 0.3, k), r);
  });
  return s + lift(pot(a, b), "l") + at(450, 700, `<g opacity=".9">${ring(56, 7, "point", 0.27, ["#FFFFFF", "#FFFFFF"], 0)}</g>`);
};
const vase = (list, tint) => {
  let s = "";
  [[-24, 430, 0], [24, 440, 1], [0, 500, 2], [-44, 380, 3], [44, 380, 4], [-12, 420, 5], [13, 400, 6]].forEach(([r, h, i]) => {
    const [kind, color] = list[i % list.length];
    s += at(450, 660, `<path d="M0 60L0 ${-h + 40}" stroke="#5B7F62" stroke-width="8"/>${leaf(0, -h * 0.4, 34, 130, 0.2, i % 3)}${leaf(0, -h * 0.55, -36, 120, 0.2, (i + 1) % 3)}` + flower(kind, 0, -h, 96 - (i > 4 ? 14 : 0), color), r);
  });
  return s + lift(`<path d="M352 520C352 600 300 640 300 730C300 850 600 850 600 730C600 640 548 600 548 520Z" fill="${lin(tint[0], tint[1])}" fill-opacity=".88"/><path d="M340 508H560V540H340Z" rx="8" fill="${tint[0]}"/>`, "l") + `<path d="M344 640C326 680 322 730 336 780" stroke="#FFF" stroke-width="14" stroke-linecap="round" stroke-opacity=".6" fill="none"/>`;
};
const mug = (a, b) => `${eucalyptus(330, 420, -34, 330)}${leaf(380, 400, -12, 260)}${leaf(520, 400, 22, 250, 0.24, 1)}${gyp(560, 400, 38, 290)}
  ${flower("peony", 350, 330, 112, "blush")}${flower("anemone", 545, 320, 108, "white")}${flower("rose", 448, 240, 116, "lilac")}
  ${lift(`<path d="M640 480C800 450 810 720 632 700L638 650C730 664 730 520 642 536Z" fill="${lin(b, a)}"/><path d="M240 400H660V730C660 830 240 830 240 730Z" fill="${lin(a, b)}"/><ellipse cx="450" cy="402" rx="210" ry="30" fill="${b}"/>`, "l")}
  ${flower("rose", 400, 372, 74, "peach")}${flower("daisy", 512, 380, 66, "white")}
  ${at(450, 620, lift(`<path d="M0 74C-130 -6 -84 -96 0 -40C84 -96 130 -6 0 74Z" fill="${lin("#9770CF", "#6B46A8")}"/>`, "p"), 0, 0.86)}`;

const doc = (body, w = 900, h = 900) => {
  const shadow = (id, dy, blur, o) => `<filter id="${id}" x="-40%" y="-40%" width="180%" height="190%"><feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="b"/><feOffset in="b" dy="${dy}" result="o"/><feColorMatrix in="o" values="0 0 0 0 .165 0 0 0 0 .106 0 0 0 0 .25 0 0 0 ${o} 0" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${shadow("p", 1.5, 2.2, 0.26)}${shadow("s", 2, 3, 0.25)}${shadow("m", 6, 8, 0.28)}${shadow("l", 14, 18, 0.24)}${[...defs.values()].join("")}</defs>${body}</svg>`;
};

const only = process.argv.slice(2);
let n = 0;
const inset = (body) => `<g transform="translate(45 62) scale(.9)">${body}</g>`;
async function save(name, draw, w = 900, h = 900) {
  n++;
  if (only.length && !only.includes(name)) return;
  seed = 1000 + n * 77;
  defs.clear();
  const body = /^(bouquet|hatbox|mug)/.test(name) ? inset(draw()) : draw();
  await sharp(Buffer.from(doc(body, w, h)), { limitInputPixels: false }).webp({ quality: 82, alphaQuality: 88 }).toFile(`${OUT}${name}.webp`);
  console.log(name);
}

const PAPER = { mist: ["#FFFFFF", "#EDE4FA", "#D5C5EE"], blush: ["#FFF3EF", "#F9DAD3", "#EBBDB6"], butter: ["#FFF8E4", "#F8E4B0", "#E8CB84"], ink: ["#4A2B78", "#35205A", "#24133F"], sage: ["#F2F7EF", "#D3E0CC", "#B3C7AB"] };
const PURPLE = ["#8E68CB", "#573690"], GOLD = ["#F4CC64", "#C5861A"], ROSE = ["#E77A9A", "#A32552"], WHITE = ["#FFFFFF", "#D9CFE8"];

await save("bouquet-lilac", () => bouquet([["lotus", "lilac"], ["peony", "blush"], ["anemone", "white"], ["rose", "plum"], ["daisy", "butter"], ["rose", "lilac"], ["peony", "white"]], PAPER.mist, PURPLE));
await save("bouquet-blush", () => bouquet([["rose", "blush"], ["peony", "white"], ["rose", "berry"], ["anemone", "white"], ["rose", "peach"]], PAPER.blush, ROSE));
await save("bouquet-white", () => bouquet([["peony", "white"], ["rose", "white"], ["lily", "white"], ["rose", "blush"], ["anemone", "white"]], PAPER.sage, WHITE));
await save("bouquet-sunny", () => bouquet([["daisy", "butter"], ["rose", "peach"], ["daisy", "white"], ["peony", "butter"], ["anemone", "lilac"]], PAPER.butter, GOLD));
await save("hatbox-red", () => hatbox([["rose", "berry"], ["rose", "berry"], ["rose", "blush"]], ["#4A2B78", "#24133F"], GOLD));
await save("hatbox-luxe", () => hatbox([["lotus", "lilac"], ["rose", "plum"], ["peony", "white"], ["rose", "lilac"]], ["#F7F3FC", "#CDBAEA"], GOLD));
await save("cake-lilac", () => cake(["#FFFFFF", "#E2D5F5"], ["#C6AEEC", "#9770CF"], [["rose", "lilac"], ["anemone", "white"], ["peony", "blush"]]));
await save("cake-truffle", () => cake(["#7A4A3A", "#4B2A20"], ["#F9DAD3", "#E9A9A4"], [["rose", "berry"], ["rose", "blush"], ["peony", "white"]]));
await save("plant", () => plant("#B493E2", "#7F57C0"));
await save("plant-blush", () => plant("#F5C3B8", "#DC8F86"));
await save("vase", () => vase([["peony", "lilac"], ["rose", "blush"], ["lily", "white"], ["daisy", "butter"], ["anemone", "white"], ["rose", "plum"], ["daisy", "white"]], ["#F3ECFC", "#BFA5E8"]));
await save("vase-lily", () => vase([["lily", "white"], ["lily", "blush"], ["lily", "white"], ["lily", "white"], ["lily", "blush"], ["daisy", "white"], ["daisy", "white"]], ["#E9F2E6", "#A9C4A4"]));
await save("mug", () => mug("#FFFFFF", "#E2D5F5"));
await save("hydrangea", () => leaf(450, 470, -70, 420, 0.3) + leaf(450, 470, 62, 420, 0.3, 1) + leaf(450, 470, 160, 400, 0.3) + flower("hydrangea", 450, 440, 330, "lilac"));

const HEADS = { lotus: "lilac", rose: "berry", peony: "blush", anemone: "white", daisy: "butter", lily: "peach" };
for (const [kind, color] of Object.entries(HEADS))
  await save(`bloom-${kind}`, () => leaf(300, 300, -50, 250, 0.26) + leaf(300, 300, 70, 240, 0.26, 1) + leaf(300, 300, 190, 240, 0.26) + flower(kind, 300, 300, 212, color), 600, 600);
await save("bloom-hydrangea", () => leaf(300, 300, -50, 260, 0.28) + leaf(300, 300, 70, 260, 0.28, 1) + leaf(300, 300, 190, 250, 0.28) + flower("hydrangea", 300, 300, 200, "lilac"), 600, 600);
await save("bloom-plum", () => leaf(300, 300, -40, 250, 0.26) + leaf(300, 300, 85, 240, 0.26, 1) + leaf(300, 300, 200, 240, 0.26) + flower("rose", 300, 300, 212, "plum"), 600, 600);

/* A flat garland for the hero and dark sections: flowers along the right and bottom edge */
await save("garland", () => {
  let s = "";
  const pts = [[1010, 120, 120, "peony", "blush"], [820, 60, 90, "daisy", "butter"], [1130, 320, 150, "lotus", "lilac"], [930, 300, 92, "anemone", "white"], [1050, 530, 120, "rose", "plum"], [1170, 640, 110, "hydrangea", "lilac"], [890, 520, 82, "rose", "peach"], [980, 710, 130, "peony", "white"], [780, 690, 96, "rose", "berry"], [1160, 830, 120, "rose", "blush"], [620, 790, 84, "daisy", "white"], [850, 840, 104, "lotus", "lilac"]];
  pts.forEach(([x, y, r], i) => (s += eucalyptus(x, y, -70 + jitter(50), r * 2.3) + leaf(x, y, -110 + jitter(40), r * 2, 0.24, i % 3) + (i % 2 ? gyp(x, y, -60 + jitter(40), r * 2.2) : "")));
  pts.forEach(([x, y, r, k, c]) => (s += flower(k, x, y, r, c)));
  return s;
}, 1200, 900);

/* Add-ons */
const chocolates = () => {
  let s = lift(`<rect x="150" y="190" width="600" height="600" rx="46" fill="${lin("#C6AEEC", "#8A63C7", "x2='1' y2='1'")}"/><rect x="186" y="226" width="528" height="528" rx="26" fill="#4A2B78"/>`, "l");
  for (let i = 0; i < 9; i++) {
    const x = 282 + (i % 3) * 168, y = 322 + Math.floor(i / 3) * 168;
    const [a, b] = [["#8A5442", "#4B2A20"], ["#F9DAD3", "#E9A9A4"], ["#6E4034", "#38201A"]][(i + Math.floor(i / 3)) % 3];
    s += at(x, y, lift(`<path d="M-74 0L-62 -44L-44 -62L0 -74L44 -62L62 -44L74 0L62 44L44 62L0 74L-44 62L-62 44Z" fill="#F7F3FC"/><circle r="56" fill="${lin(a, b, "x2='0' y2='1'")}"/>`, "s") +
      (i % 2 ? `<path d="M-34 -14Q-12 -36 10 -14T38 -10M-36 12Q-12 -10 10 12T38 16" stroke="#FFF" stroke-opacity=".75" stroke-width="7" stroke-linecap="round" fill="none"/>` : ring(30, 6, "round", 0.36, C.blush[1], 0)));
  }
  return s + flower("rose", 716, 214, 100, "blush") + flower("daisy", 626, 176, 62, "white") + leaf(770, 290, 150, 120);
};
const teddy = () => {
  const fur = lin("#E8C3A0", "#BE8B63", "x2='0' y2='1'"), pale = lin("#FBEBDC", "#EBCBAE", "x2='0' y2='1'");
  const oval = (x, y, rx, ry, fill, r = 0) => at(x, y, `<ellipse rx="${rx}" ry="${ry}" fill="${fill}"/>`, r);
  return lift(oval(262, 560, 66, 128, fur, 32) + oval(638, 560, 66, 128, fur, -32), "m") + lift(oval(450, 620, 192, 206, fur), "l") + oval(450, 640, 122, 142, pale) +
    lift(oval(302, 780, 92, 82, fur) + oval(598, 780, 92, 82, fur), "m") + oval(296, 784, 52, 48, pale) + oval(604, 784, 52, 48, pale) +
    lift(oval(300, 186, 74, 74, fur) + oval(600, 186, 74, 74, fur), "m") + oval(300, 190, 42, 42, pale) + oval(600, 190, 42, 42, pale) +
    lift(oval(450, 310, 196, 176, fur), "l") + lift(oval(450, 370, 88, 68, pale), "s") + oval(378, 290, 16, 19, "#2A1B40") + oval(522, 290, 16, 19, "#2A1B40") +
    oval(450, 340, 25, 18, "#2A1B40") + `<path d="M450 356V382M414 386Q432 408 450 384Q468 408 486 386" stroke="#2A1B40" stroke-width="7" stroke-linecap="round" fill="none"/>` + bow(450, 492, 1.2, "#C6AEEC", "#6B46A8");
};
const candle = () =>
  lift(`<path d="M270 380V740C270 800 630 800 630 740V380Z" fill="${lin("#F3ECFC", "#BFA5E8")}"/><ellipse cx="450" cy="380" rx="180" ry="34" fill="#FFFFFF"/><ellipse cx="450" cy="386" rx="160" ry="26" fill="#FBEBC2"/>`, "l") +
  `<path d="M450 388V318" stroke="#2A1B40" stroke-width="8" stroke-linecap="round"/><circle cx="450" cy="250" r="120" fill="#FCE7A6" opacity=".35"/>` +
  lift(`<path d="M450 160C500 224 506 262 490 292C472 324 428 324 410 292C394 262 400 224 450 160Z" fill="${lin("#EDB540", "#FCE7A6", "x2='0' y2='1'")}"/>`, "p") +
  lift(`<rect x="340" y="500" width="220" height="170" rx="16" fill="#FFFFFF"/>`, "s") + flower("lotus", 450, 612, 62, "lilac", 0) +
  leaf(250, 800, -70, 170) + leaf(650, 800, 70, 170, 0.24, 1) + flower("rose", 250, 780, 70, "blush") + flower("daisy", 650, 786, 60, "white");
const balloons = () => {
  const list = [[300, 300, 118, C.lilac[1]], [600, 290, 118, C.blush[1]], [210, 480, 100, C.butter[1]], [690, 480, 100, C.plum[1]], [450, 400, 132, C.white[0]]];
  return `<g stroke="#8A63C7" stroke-width="4" fill="none">${list.map(([x, y, r]) => `<path d="M${x} ${y + r * 1.2}Q${(x + 450) / 2 + 30} 700 450 800"/>`).join("")}</g>` +
    list.map(([x, y, r, [a, b]]) => lift(`<path d="M${x - 14} ${y + r * 1.34}L${x} ${y + r * 1.14}L${x + 14} ${y + r * 1.34}Z" fill="${a}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="${lin(b, a, "x2='0' y2='1'")}"/><ellipse cx="${x - r * 0.38}" cy="${y - r * 0.5}" rx="${r * 0.16}" ry="${r * 0.3}" fill="#FFF" opacity=".6" transform="rotate(24 ${x - r * 0.38} ${y - r * 0.5})"/>`, "m")).join("") + bow(450, 800, 0.8, "#C6AEEC", "#6B46A8");
};
const popupCard = () =>
  lift(`<path d="M120 380L450 440V810L120 740Z" fill="${lin("#E2D5F5", "#C6AEEC")}"/><path d="M780 380L450 440V810L780 740Z" fill="${lin("#C6AEEC", "#F1E9FB")}"/>`, "l") +
  [[-46, 300], [46, 300], [-22, 350], [24, 350]].map(([r, h], i) => leaf(450, 560, r, h, 0.22, i % 3)).join("") + eucalyptus(450, 540, -64, 300) + eucalyptus(450, 540, 64, 300) +
  flower("peony", 330, 380, 104, "blush") + flower("rose", 572, 376, 100, "plum") + flower("lotus", 450, 300, 116, "lilac", 0) + flower("daisy", 398, 498, 66, "butter") + flower("anemone", 510, 500, 70, "white") +
  `<g stroke="#6B46A8" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"><path d="M180 640L390 684M180 676L340 710"/><path d="M720 640L510 684M720 676L560 710"/></g>`;
for (const [name, draw] of Object.entries({ chocolates, teddy, candle, balloons, "popup-card": popupCard })) await save(name, draw);

/* Event decor scenes. New pictures go after these: each one's look depends on its place in the order */
const balloon = (x, y, r, [a, b]) =>
  at(x, y, lift(`<ellipse rx="${r}" ry="${r1(r * 1.1)}" fill="${lin(b, a, "x2='0' y2='1'")}"/><ellipse cx="${r1(-r * 0.36)}" cy="${r1(-r * 0.45)}" rx="${r1(r * 0.13)}" ry="${r1(r * 0.24)}" transform="rotate(28 ${r1(-r * 0.36)} ${r1(-r * 0.45)})" fill="#FFF" opacity=".6"/>`, "m"), jitter(25));
const plinth = (x, y, w, h, a, b) =>
  lift(`<path d="M${x - w / 2} ${y}V${y + h}C${x - w / 2} ${y + h + 26} ${x + w / 2} ${y + h + 26} ${x + w / 2} ${y + h}V${y}Z" fill="${lin(a, b)}"/><ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="22" fill="${a}"/>`, "l");
/* Points along an arch: up the left side, over the top and down the right */
const arch = (cx, top, R, foot, count) => {
  const side = foot - (top + R), total = side * 2 + Math.PI * R;
  return Array.from({ length: count }, (_, i) => {
    const d = (i / (count - 1)) * total;
    if (d < side) return [cx - R, foot - d, -90];
    if (d > total - side) return [cx + R, foot - (total - d), 90];
    const a = (d - side) / R;
    return [cx - Math.cos(a) * R, top + R - Math.sin(a) * R, -90 + (a * 180) / Math.PI];
  });
};
await save("decor-wedding", () => {
  const kinds = [["peony", "white"], ["rose", "lilac"], ["lotus", "lilac"], ["rose", "white"], ["peony", "blush"], ["anemone", "white"], ["rose", "plum"]];
  const pts = arch(550, 150, 340, 1010, 25);
  let s = lift(`<path d="M210 1030V490A340 340 0 0 1 890 490V1030Z" fill="${lin("#FFFFFF", "#E9DDF8", "x2='0' y2='1'")}"/>`, "l");
  for (let i = 0; i < 9; i++) s += `<path d="M${270 + i * 70} 1030Q${300 + i * 62} 620 ${430 + i * 30} 170" stroke="#C6AEEC" stroke-opacity=".45" stroke-width="3" fill="none"/>`;
  s += lift(`<path d="M240 250C300 560 330 760 236 1026L330 1026C420 740 420 420 540 168C420 150 300 180 240 250Z" fill="${lin("#FFFFFF", "#D9C7F5")}"/><path d="M860 250C800 560 770 760 864 1026L770 1026C680 740 680 420 560 168C680 150 800 180 860 250Z" fill="${lin("#D9C7F5", "#FFFFFF")}"/>`, "m");
  pts.forEach(([x, y, a], i) => (s += (i % 2 ? eucalyptus(x, y, a + jitter(40), 170) + eucalyptus(x, y, a + 180 + jitter(30), 120) : leaf(x, y, a + jitter(40), 150, 0.24, i % 3) + gyp(x, y, a + jitter(30), 150))));
  pts.forEach(([x, y], i) => { const [k, c] = kinds[i % kinds.length]; s += flower(k, x + jitter(16), y + jitter(12), 60 + rnd() * 26, c); });
  s += plinth(550, 850, 190, 160, "#FFFFFF", "#D9CFE8") + dome(550, 765, 125, 100, [["rose", "white"], ["peony", "blush"], ["rose", "lilac"]]);
  [[130, 960], [970, 960]].forEach(([x, y]) => (s += plinth(x, y, 120, 60, "#FFFFFF", "#D9CFE8") + dome(x, y - 60, 92, 76, [["peony", "white"], ["rose", "plum"], ["rose", "blush"]])));
  return at(50, 62, s, 0, 0.91);
}, 1100, 1100);
await save("decor-birthday", () => {
  const tones = [C.lilac[1], C.blush[1], C.butter[1], C.white[0], C.plum[1], C.peach[1]];
  let s = lift(`<circle cx="550" cy="560" r="400" fill="${lin("#FFFFFF", "#FBE0DA", "x2='0' y2='1'")}"/>`, "l");
  for (let i = 0; i < 15; i++) s += at(300 + i * 36, 0, `<path d="M0 ${300 + Math.abs(7 - i) * 14}V${560 - Math.abs(7 - i) * 22}" stroke="#E9A9A4" stroke-opacity=".5" stroke-width="3"/>`);
  const pts = [];
  for (let i = 0; i < 34; i++) { const a = ((125 + i * 7.6) * Math.PI) / 180; pts.push([550 + Math.cos(a) * 410, 560 + Math.sin(a) * 410]); }
  pts.forEach(([x, y], i) => (s += balloon(x + jitter(42), y + jitter(42), 46 + rnd() * 40, tones[[0, 1, 3, 4, 2, 0, 5, 3, 1][i % 9]])));
  pts.forEach(([x, y], i) => { if (i % 3 === 0) s += balloon(x + jitter(60), y + jitter(60), 24 + rnd() * 12, tones[(i + 2) % 6]); });
  [[245, 850], [330, 215], [905, 330]].forEach(([x, y], i) => (s += leaf(x, y, -60 + i * 70, 150) + leaf(x, y, 40 + i * 70, 140, 0.24, 1) + eucalyptus(x, y, 160 + i * 50, 150) + flower("peony", x, y, 72, ["blush", "white", "lilac"][i]) + flower("rose", x + 74, y + 44, 48, ["plum", "berry", "blush"][i])));
  s += plinth(550, 850, 300, 170, "#C6AEEC", "#8A63C7") + at(338, 478, cake(["#FFFFFF", "#F9DAD3"], ["#C6AEEC", "#9770CF"], [["rose", "lilac"], ["daisy", "butter"], ["peony", "blush"]]), 0, 0.47);
  s += plinth(810, 930, 170, 90, "#FFFFFF", "#E9D9D6") + dome(810, 850, 100, 82, [["daisy", "butter"], ["rose", "peach"], ["peony", "white"]]);
  return s;
}, 1100, 1100);

/* The same subjects on a coloured card, used by the demo products */
const CARD = { "bouquet-lilac": "#E4D7F7", "bouquet-blush": "#FBE0DA", "bouquet-white": "#DCE8D7", "bouquet-sunny": "#FBEBC2", "hatbox-red": "#F6D3D6", "hatbox-luxe": "#D5C3EF", "cake-lilac": "#F1E9FB", "cake-truffle": "#FBE0DA", plant: "#E9E0F8", "plant-blush": "#FBEBC2", vase: "#FBE0DA", "vase-lily": "#E4D7F7", mug: "#FBEBC2", hydrangea: "#DCE8D7", chocolates: "#F1E9FB", teddy: "#E4D7F7", candle: "#FBE0DA", balloons: "#F1E9FB", "popup-card": "#FBEBC2" };
for (const [name, background] of Object.entries(CARD))
  await sharp({ create: { width: 800, height: 1000, channels: 3, background } })
    .composite([{ input: await sharp(`${OUT}${name}.webp`).resize(740).toBuffer(), left: 30, top: 140 }])
    .webp({ quality: 84 }).toFile(`${OUT}product-${name}.webp`);

/* Shown when a product has no photo yet */
await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#F4EEFB" } })
  .composite([{ input: await sharp(Buffer.from((defs.clear(), (seed = 5), doc(`<g opacity=".55">${leaf(300, 300, -50, 250)}${leaf(300, 300, 70, 240, 0.26, 1)}${leaf(300, 300, 190, 240)}${flower("lotus", 300, 300, 212, "white", 0)}</g>`, 600, 600)))).resize(460).png().toBuffer() }])
  .jpeg({ quality: 84 }).toFile(new URL("../public/placeholder.jpg", import.meta.url).pathname);
