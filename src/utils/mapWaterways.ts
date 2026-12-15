import type { MapPoint as Point, MapRoadKind, MapScene } from './mapLayout';

type Pen = CanvasRenderingContext2D;
type Random = () => number;
const widths: Record<MapRoadKind, number> = { 主路: 0.31, 街: 0.25, 巷: 0.19, 小径: 0.14 };
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const mix = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const key = (p: Point) => `${p.x},${p.y}`;

function normal(a: Point, b: Point) {
  const length = distance(a, b) || 1;
  return { x: (a.y - b.y) / length, y: (b.x - a.x) / length };
}

function paint(ctx: Pen, points: Point[], color: string | CanvasGradient, width = 0, dx = 0, dy = 0) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x + dx, p.y + dy);
  if (width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}

// 同一条沿线法向用于土路双辙和桥梁两侧的栏木。
function parallel(points: Point[], offset: number) {
  return points.map((p, i) => {
    const n = normal(points[i - 1] ?? p, points[i + 1] ?? p);
    return { x: p.x + n.x * offset, y: p.y + n.y * offset };
  });
}

function gravel(ctx: Pen, p: Point, size: number) {
  ctx.fillStyle = '#39433e50';
  ctx.fillRect(p.x, p.y, size, size * 0.72);
  ctx.fillStyle = '#fff2cd9c';
  ctx.fillRect(p.x - size * 0.18, p.y - size * 0.2, size * 0.8, size * 0.48);
}

function drawRiver(ctx: Pen, river: Point[], light: CanvasGradient, random: Random) {
  const left = river.slice(0, river.length / 2);
  const right = river.slice(left.length).reverse();
  const centers = left.map((p, i) => mix(p, right[i], 0.5));
  const sections = left.map((a, i) => {
    const b = right[i];
    // 河心切向的变化投影到横断面上。正值时 a 是内岸，沙滩向 b 延伸。
    const center = centers[i];
    const before = normal(centers[i - 1] ?? center, center);
    const after = normal(center, centers[i + 1] ?? center);
    const across = normal(b, a);
    const turn = (after.x - before.x) * across.x + (after.y - before.y) * across.y;
    const bend = i && i < centers.length - 1 ? Math.max(-1, Math.min(1, turn * 4)) : 0;
    const shoal = 0.016 + 0.035 * random();
    const start = mix(a, b, shoal + Math.max(0, bend) * 0.2);
    const end = mix(b, a, shoal + Math.max(0, -bend) * 0.2);
    const deep = mix(start, end, 0.47 + bend * 0.16 + random() * 0.06);
    return { a, b, start, end, deep };
  });

  paint(ctx, river, '#3049414d', 0.24, 0.03, 0.045);
  paint(ctx, river, '#cdbb8c', 0.085);
  paint(ctx, river, '#dfce9e');
  // 叠加连续的等深带，避免分段渐变在河弯处出现横缝。
  const band = (depth: number, color: string) => {
    const near = sections.map(s => mix(s.start, s.deep, depth));
    const far = sections.map(s => mix(s.end, s.deep, depth));
    paint(ctx, near.concat(far.reverse()), color);
  };
  band(0, '#a6d3ba');
  band(0.07, '#73c3b3');
  for (let i = 0; i < 12; i++) band(0.11 + i * 0.067, i < 6 ? '#148b8940' : '#165b7533');

  for (let i = 1; i < sections.length; i++) {
    const s = sections[i - 1];
    const e = sections[i];
    const length = distance(s.deep, e.deep);
    const scale = Math.min(1.2, distance(s.a, s.b));
    for (let j = 0; j < length * 6; j++) {
      const t = random();
      const side = random() < 0.5;
      const shore = side ? mix(s.a, e.a, t) : mix(s.b, e.b, t);
      const edge = side ? mix(s.start, e.start, t) : mix(s.end, e.end, t);
      const bar = distance(shore, edge);
      if (random() < 0.32 + bar * 2) {
        gravel(ctx, mix(shore, edge, random() * 1.5 - 0.2), scale * (0.025 + random() * 0.068));
      }
      const u = random() ** 2;
      const a = mix(side ? s.start : s.end, s.deep, u);
      const b = mix(side ? e.start : e.end, e.deep, u);
      const run = Math.min(1, ((0.06 + 0.34 * random()) * scale) / (distance(a, b) || 1));
      const p = mix(a, b, t * (1 - run));
      const q = mix(a, b, t * (1 - run) + run);
      paint(ctx, [p, q], u < 0.14 ? '#f8ffe69c' : '#defaf452', scale * (0.012 + random() * 0.019));
    }
  }
  paint(ctx, river, light);
}

function roadPath(points: Point[], pins: Set<string>) {
  const corners: Point[] = [];
  for (const p of points) {
    const a = corners.at(-2);
    const b = corners.at(-1);
    if (b && !distance(b, p)) continue;
    // 只合并同向的共线步，保留寻路的折返、门口和接入点。
    if (a && b && !pins.has(key(b)) && distance(a, b) + distance(b, p) - distance(a, p) < 1e-8) corners.pop();
    corners.push(p);
  }

  const path = corners.slice(0, 1);
  for (let i = 1; i < corners.length; i++) {
    const a = corners[i - 1];
    const b = corners[i];
    const c = corners[i + 1];
    const turn = c && (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    const r = turn && !pins.has(key(b)) ? Math.min(0.7, distance(a, b) * 0.46, distance(b, c) * 0.46) : 0;
    const from = path.at(-1)!;
    const to = r ? mix(b, a, r / distance(a, b)) : b;
    const length = distance(from, to);
    // 按坐标固定摆动方向，原路折返时车辙和桥头仍然重合。
    const n = (to.x - from.x || to.y - from.y) > 0 ? normal(from, to) : normal(to, from);
    const steps = Math.ceil(length / 0.24);
    for (let j = 1; j < steps; j++) {
      const t = j / steps;
      const p = mix(from, to, t);
      const wave = Math.sin(p.x * 1.53 + p.y * 1.21) * Math.sin(Math.PI * t) ** 2 * Math.min(0.08, length * 0.016);
      path.push({ x: p.x + n.x * wave, y: p.y + n.y * wave });
    }
    path.push(to);
    if (!r) continue;
    const end = mix(b, c, r / distance(b, c));
    for (let j = 1; j <= 6; j++) {
      const t = j / 6;
      path.push(mix(mix(to, b, t), mix(b, end, t), t));
    }
  }
  return path;
}

function drawRoad(ctx: Pen, path: Point[], width: number, dust: CanvasGradient, random: Random) {
  paint(ctx, path, '#293e4638', width * 1.26, 0.025, 0.045);
  paint(ctx, path, '#93744e96', width * 1.22);
  paint(ctx, path, '#ffebc59c', width, -0.018, -0.023);
  paint(ctx, path, dust, width * 0.95);
  for (const side of width > 0.16 ? [-1, 1] : [0]) {
    const rut = parallel(path, side * width * 0.23);
    paint(ctx, rut, '#fff4d55e', width * 0.12, 0.012, 0.014);
    paint(ctx, rut, '#81573257', width * 0.095);
  }
  for (let i = 1; i < path.length; i++) {
    if (random() > distance(path[i - 1], path[i]) * 3) continue;
    const p = path[i];
    const n = normal(path[i - 1], p);
    const offset = (random() - 0.5) * width * 1.5;
    gravel(ctx, { x: p.x + n.x * offset, y: p.y + n.y * offset }, width * (0.07 + random() * 0.15));
  }
}

type Bridge = { path: Point[]; width: number };

// 按路程排列交点。河道首尾的封口只分隔水陆，不能当作桥头。
function findBridges(path: Point[], width: number, river: Point[], bridges: Bridge[]) {
  const hits: { at: number; point: Point; bank: number }[] = [];
  const half = river.length / 2;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    for (let j = 0; j < river.length; j++) {
      const c = river[j];
      const d = river[(j + 1) % river.length];
      const ex = d.x - c.x;
      const ey = d.y - c.y;
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-10) continue;
      const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / det;
      const u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / det;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const bank = (j + 1) % half === 0 ? 0 : j < half ? 1 : -1;
      hits.push({ at: i + t, point: mix(a, b, t), bank });
    }
  }
  hits.sort((a, b) => a.at - b.at);
  for (let i = 1; i < hits.length; i++) {
    const from = hits[i - 1];
    const to = hits[i];
    if (from.bank * to.bank !== -1 || to.at - from.at < 1e-6) continue;
    // 沿路取样，排除从河湾外侧绕行时相邻的出水、入水点。
    const mid = (from.at + to.at) / 2;
    const k = Math.floor(mid);
    const p = mix(path[k], path[k + 1], mid - k);
    let inside = false;
    for (let j = 0; j < river.length; j++) {
      const a = river[j];
      const b = river[(j + 1) % river.length];
      if (a.y > p.y !== b.y > p.y && p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y)) inside = !inside;
    }
    if (!inside) continue;
    const deck = [from.point, ...path.slice(Math.floor(from.at) + 1, Math.ceil(to.at)), to.point];
    if (from.bank < 0) deck.reverse();
    // 两个桥头都重合才共用桥，往返和支路叠合时保留宽桥。
    const shared = bridges.find(
      b => distance(b.path[0], deck[0]) < 0.23 && distance(b.path.at(-1)!, deck.at(-1)!) < 0.23,
    );
    if (!shared) bridges.push({ path: deck, width });
    else if (width > shared.width) Object.assign(shared, { path: deck, width });
  }
}

function drawBridge(ctx: Pen, { path, width }: Bridge) {
  const span = width + 0.13;
  const left = parallel(path, -span / 2);
  const right = parallel(path, span / 2);
  ctx.lineCap = 'square';
  paint(ctx, path, '#15384865', span + 0.045, 0.065, 0.105);
  paint(ctx, path, '#604534', span + 0.035);
  paint(ctx, path, '#c59868', span);
  ctx.lineCap = 'butt';
  const length = path.reduce((sum, p, i) => sum + (i ? distance(path[i - 1], p) : 0), 0);
  const step = length / Math.max(3, Math.round(length / 0.115));
  let next = step / 2;
  for (let i = 1; i < path.length; i++) {
    const segment = distance(path[i - 1], path[i]);
    for (; next < segment; next += step) {
      const t = next / segment;
      const plank = [mix(left[i - 1], left[i], t), mix(right[i - 1], right[i], t)];
      paint(ctx, plank, '#fce2a9ad', step * 0.77, -0.008, -0.012);
      paint(ctx, plank, '#845638a3', step * 0.16, 0.02, 0.025);
    }
    next -= segment;
  }
  for (const rail of [left, right]) {
    paint(ctx, rail, '#684533', 0.064);
    paint(ctx, rail, '#f7cb86', 0.022, -0.012, -0.02);
    for (const p of [rail[0], rail.at(-1)!]) {
      ctx.fillStyle = '#503c31';
      ctx.fillRect(p.x - 0.05, p.y - 0.05, 0.11, 0.12);
      ctx.fillStyle = '#ffe4ab';
      ctx.fillRect(p.x - 0.045, p.y - 0.06, 0.075, 0.07);
    }
  }
}

/** 以当前网格坐标绘制，位于地貌之上、建筑及标注之下。 */
export function drawMapWaterways(ctx: CanvasRenderingContext2D, scene: MapScene, seed: number): void {
  const rivers = scene.water.filter(poly => poly.length >= 4 && poly.length % 2 === 0);
  const roads = scene.roads.filter(road => road.points.length > 1);
  if (!rivers.length && !roads.length) return;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const pins = new Set(scene.footprints.map(item => key(item.入口)));
  for (const { points } of roads) {
    pins.add(key(points[0]));
    pins.add(key(points.at(-1)!));
  }
  const { width, height } = scene.grid;
  const dust = ctx.createLinearGradient(0, 0, width, height);
  dust.addColorStop(0, '#f6e0b7');
  dust.addColorStop(1, '#cead82');
  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, '#fff4bf33');
  light.addColorStop(1, '#183c612b');
  const bridges: Bridge[] = [];
  ctx.save();
  try {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    // 河床盖住水里的路，只把确实跨过两岸的桥面铺回去。
    for (const { points, kind } of roads) {
      const path = roadPath(points, pins);
      if (path.length < 2) continue;
      drawRoad(ctx, path, widths[kind], dust, random);
      for (const river of rivers) findBridges(path, widths[kind], river, bridges);
    }
    for (const river of rivers) drawRiver(ctx, river, light, random);
    for (const bridge of bridges) drawBridge(ctx, bridge);
  } finally {
    ctx.restore();
  }
}
