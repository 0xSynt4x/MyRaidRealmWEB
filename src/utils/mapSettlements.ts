import type { MapFootprint, MapScene } from './mapLayout';
import { stableHash } from './mapLocationTree';

type Point = [number, number];
export type LandmarkBounds = { left: number; right: number; top: number; bottom: number };

function emptyBounds(): LandmarkBounds {
  return { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
}

function include(bounds: LandmarkBounds, [x, y]: Point) {
  bounds.left = Math.min(bounds.left, x);
  bounds.right = Math.max(bounds.right, x);
  bounds.top = Math.min(bounds.top, y);
  bounds.bottom = Math.max(bounds.bottom, y);
}

type Project = (x: number, y: number, height?: number) => Point;
type Place = 'city' | 'town' | 'village' | 'street' | 'house' | 'court' | 'tower' | 'ridge' | 'grove' | 'water';

function placeKind(item: MapFootprint): Place {
  const name = item.name.trim();
  // 先认地名的中心词，青山村、河畔客栈与城外山林各取其末。
  if (/(?:村[落子庄]?|屯|渔庄|农庄|乡|寨|牧场|农场|庄子|营地|\b(?:village|hamlet|farm))$/i.test(name)) return 'village';
  if (/(?:镇子?|县城?|\b(?:town|township))$/i.test(name)) return 'town';
  if (item.层级 === '城市' && /[集渡埠墟]$/.test(name)) return 'town';
  if (/(?:都城?|城市?|都会|城邦|\b(?:city|capital))$/i.test(name)) return 'city';
  if (/(?:大街|街区?|巷|市集|集市|市场|坊市|城区|广场|社区|\b(?:street|market|district))$/i.test(name)) return 'street';
  if (/(?:塔楼?|钟楼|阁|城堡|要塞|城门|关隘|\b(?:tower|keep|castle|fort))$/i.test(name)) return 'tower';
  if (/(?:院|庙|寺|宫|殿|宅|府|大堂|庄园|学堂|祠|山庄|\b(?:temple|palace|estate))$/i.test(name)) return 'court';
  if (/(?:[屋舍馆铺栈店楼堂厂仓站]|作坊|工坊|宅邸|\b(?:inn|house|shop|hall))$/i.test(name)) return 'house';
  if (
    /河|溪|湖|潭|泉|海岸|海湾|水域|池|渡口|瀑布|码头|滩|水库|[江海湾港泽涧桥]$|\b(?:lake|river|bay|pond|spring)\b/i.test(
      name,
    )
  )
    return 'water';
  if (/树林|森林|竹林|林地|果园|草原|原野|公园|花园|[林野园]$|\b(?:forest|grove|woods|park)\b/i.test(name))
    return 'grove';
  if (/山|岭|峰|谷|坡|峡|崖|洞|丘|荒原|沙漠|[岛岩]$|\b(?:mount|mountain|hill|cave|valley)\b/i.test(name))
    return 'ridge';
  if (item.层级 === '建筑') return 'house';
  if (item.层级 === '街区') return 'street';
  return item.层级 === '城市' || /国|州|郡|省/.test(name) ? 'city' : 'ridge';
}

function path(ctx: CanvasRenderingContext2D, points: Point[]): void {
  ctx.beginPath();
  ctx.moveTo(...points[0]!);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]!);
}

function face(ctx: CanvasRenderingContext2D, color: string, ...points: Point[]): void {
  path(ctx, points);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, color: string, width: number, ...points: Point[]): void {
  path(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function along(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// 四面瓦色依次为背坡、左坡、前坡、右坡。暖石灰与青灰之间偶见烧土瓦。
const TILES = [
  ['#d4c6ac', '#b4a990', '#80776a', '#554f49'],
  ['#b8bbb0', '#9c9f93', '#687271', '#414d4e'],
  ['#d0be9f', '#ab9478', '#846c57', '#594b40'],
  ['#edb384', '#d89063', '#ab5c40', '#743f32'],
  ['#96b5af', '#608880', '#365d5d', '#253c45'],
  ['#f5d794', '#d6b36d', '#b18443', '#765432'],
] as const;

type House = {
  project: Project;
  y: number;
  width: number;
  depth: number;
  height: number;
  rise: number;
  angle: number;
  tiles: (typeof TILES)[number];
  tower: boolean;
  tiers: number;
};

// 平面旋转后压缩纵深，檐柱始终竖直。巷道、投影与屋身共用落地坐标。
function projection(x: number, y: number, angle: number): Project {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (u, v, z = 0) => [x + u * c - v * s, y + (u * s + v * c) * 0.56 - z];
}

function castShadow(ctx: CanvasRenderingContext2D, house: House): void {
  const { project: p, width, depth, height, rise } = house;
  const w = width / 2;
  const d = depth / 2;
  const reach = height + rise * 0.48;
  const shade = (u: number, v: number): Point => {
    const [x, y] = p(u, v);
    return [x + reach * 0.68, y + reach * 0.5];
  };
  face(ctx, '#29342e50', p(-w, -d), p(w, -d), shade(w, -d), shade(w, d), shade(-w, d), p(-w, d));
}

function drawWall(ctx: CanvasRenderingContext2D, house: House, front: boolean, ink: number): void {
  const { width, depth, height, angle, tower, project } = house;
  const length = front ? width : depth;
  const right = angle > 0;
  const wall = (u: number, z: number) =>
    front ? project((u - 0.5) * width, depth / 2, z) : project(right ? width / 2 : -width / 2, (u - 0.5) * depth, z);
  const band = (z: number, h: number, color: string) =>
    face(ctx, color, wall(0, z), wall(1, z), wall(1, z + h), wall(0, z + h));
  const plaster = front ? (right ? '#f0d9b0' : '#d7bb90') : right ? '#947963' : '#ffe6b7';
  band(0, height, plaster);
  band(0, height * 0.12, '#624f418c');
  band(height * 0.78, height * 0.22, '#49382f5e');
  line(ctx, '#493d34bd', ink, wall(0, height), wall(0, 0), wall(1, 0), wall(1, height));

  const opening = (u: number, half: number, sill: number, top: number) => {
    face(ctx, '#483a32', wall(u - half, sill), wall(u + half, sill), wall(u + half, top), wall(u - half, top));
    if (height > 8 * ink) line(ctx, '#ffe4aa', ink, wall(u - half, sill), wall(u + half, sill));
  };
  if (tower) {
    band(height * 0.6, height * 0.06, '#82664a');
    band(height * 0.65, height * 0.04, '#f2d5a1');
    for (const u of [0.2, 0.5, 0.8]) opening(u, 0.075, height * 0.71, height * 0.9);
    opening(0.5, 0.055, height * 0.38, height * 0.49);
  } else if (length > ink * 14 && height > ink * 4) {
    const bays = Math.min(3, Math.max(1, Math.floor(length / 12)));
    for (let i = 0; i < bays; i++) {
      const offset = (i + 0.8) / (2 * bays + 1);
      for (const u of [offset, 1 - offset]) opening(u, 0.14 / bays, height * 0.32, height * 0.67);
    }
  }
  if (front) {
    const top = height * (tower ? 0.26 : 0.72);
    const half = Math.min(0.12, (top * 0.34) / length);
    opening(0.5, half, 0, top);
    if (top > ink * 6) {
      line(ctx, '#805944', ink, wall(0.5, 0), wall(0.5, top));
      line(ctx, '#704934', ink * 1.8, wall(0.5 - half * 1.4, top), wall(0.5 + half * 1.4, top));
    }
  }
}

function drawRoof(ctx: CanvasRenderingContext2D, house: House, ink: number, bounds: LandmarkBounds): void {
  const { project, width, depth, height, rise, tiles, tower, tiers } = house;
  const w = width / 2 + depth * 0.09;
  const d = depth * 0.59;
  const ridge = tower ? 0 : w - d * 0.78;
  const a = project(-w, -d, height);
  const b = project(w, -d, height);
  const c = project(w, d, height);
  const e = project(-w, d, height);
  const left = project(-ridge, 0, height + rise);
  const right = project(ridge, 0, height + rise);
  for (const point of [a, b, c, e, left, right]) include(bounds, point);

  // 先铺瓦底遮住拼缝。塔的尖顶会遮住远檐，最后才勾近檐和迎光脊。
  face(ctx, tiles[0], a, b, c, e);
  line(ctx, '#474136b8', ink, e, a, b, c);
  face(ctx, tiles[1], a, left, e);
  face(ctx, tiles[3], b, right, c);
  face(ctx, tiles[2], left, right, c, e);
  const rows = Math.min(7, Math.floor((rise + d * 0.56) / (ink * 3.8)));
  for (let row = 1; row <= rows; row++) {
    const t = row / (rows + 1);
    line(ctx, '#392e283d', ink * 0.65, along(left, e, t), along(right, c, t));
    if (rows >= 4) line(ctx, '#ffebbe40', ink * 0.6, along(left, e, t + 0.022), along(right, c, t + 0.022));
  }
  line(ctx, '#382f2bdd', ink * 1.3, e, c);
  line(ctx, '#43372da6', ink, e, left, right, c);
  line(ctx, '#fce4b9c9', ink * 0.85, e, left, right);
  if (tiers > 1) {
    // 上层收分，露出下层瓦檐与两侧翼角。各重屋脊都参与地名避让。
    drawRoof(
      ctx,
      {
        ...house,
        width: width * 0.78,
        depth: depth * 0.78,
        height: height + rise * 0.82,
        rise: rise * 0.88,
        tiers: tiers - 1,
      },
      ink,
      bounds,
    );
  } else if (tower) {
    const tip = project(0, 0, height + rise + depth * 0.16);
    include(bounds, tip);
    line(ctx, '#463b31', ink, left, tip);
    line(ctx, '#ffdc8e', ink * 1.6, left, project(0, 0, height + rise + depth * 0.055));
  }
}

function drawTerrain(ctx: CanvasRenderingContext2D, kind: Place, random: () => number, ink: number): LandmarkBounds {
  const bounds = emptyBounds();
  const water = kind === 'water';
  if (water) {
    const shore = Array.from({ length: 24 }, (_, i): Point => {
      const a = (i * Math.PI) / 12;
      const r = 0.78 + random() * 0.22;
      return [40 * r * Math.cos(a), 17 * r * Math.sin(a) - 5 + 3 * Math.sin(3 * a)];
    });
    for (const point of shore) include(bounds, point);
    line(ctx, '#d7c391', 3, ...shore, shore[0]!);
    face(ctx, '#559698', ...shore);
    line(ctx, '#305e60', 1.4, ...shore.slice(12));
    for (let i = 0; i < 9; i++) {
      const x = random() * 40 - 24;
      const y = random() * 14 - 12;
      line(ctx, '#c6ede1b0', ink, [x, y], [x + 3 + random() * 6, y]);
    }
  }

  // 远山和松丛共用折面，迎光处留一道浅色棱线。
  const rock = kind === 'ridge';
  const count = rock ? 5 : water ? 4 : 13;
  for (let i = 0; i < count; i++) {
    const x = water ? 19 + random() * 12 : 30 * Math.sin(i * 2.4) * random();
    const y = water ? 4 + i * 2 : (i * 21) / count - 6;
    const h = rock ? 34 - i * 5 : 12 + random() * 14;
    const w = h * (rock ? 0.65 : 0.32);
    const top: Point = [x, y - h];
    const knee: Point = [x - w * 0.14, y - h * 0.46];
    const foot: Point = [x + w * 0.22, y];
    include(bounds, top);
    include(bounds, [x - w, y]);
    include(bounds, [x + w, y]);
    const shoulder: Point = [x - w * 0.62, y - h * (rock ? 0.51 : 0.4)];
    face(ctx, '#293e3547', [x - w, y], [x + w, y - 2], [x + h * 0.64, y + h * 0.21], foot);
    face(ctx, rock ? '#c3b37e' : '#718b56', top, shoulder, [x - w, y - 2], foot);
    face(ctx, rock ? '#746f59' : '#294e45', top, [x + w, y - 2], foot, knee);
    if (rock) face(ctx, '#968756', shoulder, knee, foot, [x - w * 0.48, y - 1]);
    line(ctx, rock ? '#f1d89b' : '#a4b768', ink, shoulder, top, knee);
  }
  return bounds;
}

// 同一聚落以一种屋瓦为主，少量暖色瓦区分门楼、殿阁和铺面。
function roofPalette(kind: Place, seed: number) {
  const colors = kind === 'village' ? [0, 2, 5] : kind === 'city' ? [1, 3, 4] : [0, 1, 2, 3, 4];
  return TILES[colors[(seed >>> 20) % colors.length]!]!;
}

/** 田块与房屋在同一斜投影下，垄线顺坡，阴面的田埂略深。 */
function field(ctx: CanvasRenderingContext2D, p: Project, bounds: LandmarkBounds, x: number, y: number, ripe: boolean) {
  const corners = [p(x, y), p(x + 22, y), p(x + 22, y + 14), p(x, y + 14)];
  for (const point of corners) include(bounds, point);
  face(ctx, ripe ? '#cba14d' : '#829951', ...corners);
  for (let i = 1; i < 22; i += 3) {
    line(ctx, ripe ? '#f0d181' : '#b0be6b', 1.2, p(x + i, y + 1), p(x + i, y + 13));
  }
  line(ctx, '#624d38ad', 1.7, corners[1]!, corners[2]!, corners[3]!);
}

/** 分两遍画城垣，后墙在屋宇之前铺底，前墙挡住临街屋脚，南门留出路口。 */
function rampart(ctx: CanvasRenderingContext2D, points: Point[], bounds: LandmarkBounds, height: number) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const left: Point = [a[0], a[1] - height];
    const right: Point = [b[0], b[1] - height];
    for (const point of [a, b, left, right]) include(bounds, point);
    face(ctx, b[1] < a[1] ? '#65594b' : '#a59170', a, b, right, left);
    line(ctx, '#493e35', 1.1, a, b);
    line(ctx, '#4b4840', 3, left, right);
    line(ctx, '#e7c995', 1.4, left, right);
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
    for (let j = 0; j < count; j++) {
      const [x, y] = along(left, right, (j + 0.5) / count);
      line(ctx, '#c8b28c', 2.4, [x, y], [x, y - 1.6]);
      include(bounds, [x, y - 2.8]);
    }
  }
}

// 地块短边约百个局部单位，主体略偏上，近景留给地名和进出的小路。
function drawPlace(ctx: CanvasRenderingContext2D, item: MapFootprint, entrance: Point, ink: number): LandmarkBounds {
  let seed = stableHash(item.id || item.name);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const kind = placeKind(item);
  // 构图与瓦色只取地点身份，不随视口、人物或相邻地点的增删重抽。
  const variant = (stableHash(`plan:${item.id || item.name}`) >>> 16) % 3;
  const palette = roofPalette(kind, seed);
  const side = Math.abs(entrance[0]) > 30 ? Math.sign(entrance[0]) : seed % 2 ? 1 : -1;
  const angle = (random() < 0.5 ? 1 : -1) * (0.22 + random() * 0.22);
  const bounds = emptyBounds();
  const houses: House[] = [];
  const add = ([x, y]: Point, width: number, rotation = angle, tower = false, tiers = 1) => {
    const depth = tower ? width : width * (0.48 + random() * 0.12);
    const project = projection(x, y, rotation);
    houses.push({
      project,
      y,
      width,
      depth,
      tower,
      tiers,
      angle: rotation,
      height: depth * (tower ? 1.22 : 0.4 + random() * 0.14),
      rise: depth * (tower ? 0.62 : 0.23),
      tiles: tower ? TILES[variant === 1 ? 5 : 4] : random() < 0.65 ? palette : TILES[Math.floor(random() * 4)]!,
    });
    return project(0, depth / 2);
  };
  const lane = (...points: Point[]) => {
    const size = Math.min(3.2, 6 * ink);
    line(ctx, '#72563986', size + 1.5 * ink, ...points);
    line(ctx, '#e1c590', size, ...points);
  };

  if (kind === 'ridge' || kind === 'grove' || kind === 'water') {
    lane(entrance, [side * 22, 13], [0, 9]);
    return drawTerrain(ctx, kind, random, ink);
  }

  const approach = (gate: Point) => {
    if (entrance[1] < -30) lane(entrance, [side * 39, -26], [side * 45, 11], [side * 27, 24], gate);
    else if (entrance[1] > 30) lane(entrance, gate);
    else lane(entrance, [side * 42, 9], [side * 30, 22], gate);
  };
  const row = (y: number, count: number, spacing: number, slope = 0) => {
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * spacing;
      add([x, y + x * slope + random() * 2], spacing * (0.7 + random() * 0.18), angle * 0.65);
    }
  };
  const frontWalls: Point[][] = [];
  if (kind === 'village') {
    approach([0, 15]);
    const p = projection(0, 0, angle * 0.65);
    if (variant === 0) {
      // 田庄：一侧两畦错色的农田，另一侧大屋带偏房。
      field(ctx, p, bounds, -37, -23, false);
      field(ctx, p, bounds, -36, -7, true);
      lane([0, 15], [-9, 7], [-10, -14]);
      add(p(7, -17), 27);
      add(p(27, 3), 18, angle - 0.65);
      add(p(3, 14), 16);
    } else if (variant === 1) {
      // 山寨：后排层层抬升，两翼木栅包围山门。
      add([0, -17], 25, -angle);
      for (const s of [-1, 1]) {
        add([s * 21, -6], 19, s * 0.38);
        add([s * 12, 7], 15, -s * 0.32);
        const corner: Point = [s * 31, 10];
        const gate: Point = [s * 6, 17];
        for (const end of [[s * 36, -4], gate] as Point[]) {
          face(ctx, '#64432d', end, corner, [corner[0], corner[1] - 4], [end[0], end[1] - 4]);
          const posts = end === gate ? 9 : 5;
          for (let i = 0; i < posts; i++) {
            const [x, y] = along(corner, end, i / posts);
            line(ctx, '#dab078', 1.5, [x, y], [x, y - 5]);
          }
          include(bounds, end);
        }
        line(ctx, '#64432d', 3, gate, [s * 6, 8]);
        line(ctx, '#f6d291', 1.4, [s * 7, 8], [s * 5, 8]);
      }
    } else {
      // 晒场：农舍围半圈，篱外留出一块近田。
      field(ctx, p, bounds, 9, 12, true);
      lane([0, 15], [-4, 1], [4, -11]);
      for (const [x, y] of [
        [-24, 9],
        [-18, -8],
        [6, -13],
        [25, 0],
      ] as Point[]) {
        add([x, y], 16 + random() * 5, angle + random() - 0.5);
      }
    }
  } else if (kind === 'city') {
    const ring = variant === 1;
    const twin = variant === 2;
    const gate: Point = [0, ring ? 23 : 18];
    approach(gate);
    const back: Point[] = ring
      ? [
          [-41, 0],
          [-33, -14],
          [-16, -21],
          [16, -21],
          [33, -14],
          [41, 0],
        ]
      : [
          [-41, 0],
          [-35, -21],
          [35, -21],
          [41, 0],
        ];
    const front: Point[] = ring
      ? [
          [41, 0],
          [33, 13],
          [16, 21],
          [6, 23],
        ]
      : twin
        ? [
            [41, 0],
            [38, 10],
            [25, 10],
            [20, 18],
            [6, 18],
          ]
        : [
            [41, 0],
            [36, 18],
            [6, 18],
          ];
    for (const s of [-1, 1]) frontWalls.push(front.map(([x, y]) => [s * x, y]));
    face(ctx, '#c5ab7e', ...back, ...front.slice(1), ...frontWalls[0]!.slice().reverse());
    lane(gate, [0, -18]);
    lane([-38, 0], [38, 0]);
    rampart(ctx, back, bounds, 6);
    row(-13, ring ? 4 : 5, 13);
    for (const s of [-1, 1]) {
      add([s * 28, -1], 12);
      add([s * 16, -3], twin ? 12 : 13, -angle, twin, twin ? 2 : 1);
      add([s * 15, 10], 14, angle * 0.6);
      if (!twin) add([s * 28, 9], 11);
    }
    // 中轴大殿、环城高塔、双阙三种天际线。
    if (!twin) add([0, 0], ring ? 13 : 24, angle * 0.55, ring, ring ? 3 : 2);
  } else if (kind === 'town' || kind === 'street') {
    const town = kind === 'town';
    const wharf =
      /渡|码头|埠头|港口|渔镇/.test(item.name) || (town && variant === 2 && /江|河|湖|滨|水乡/.test(item.描述));
    const market = /[集市墟]$|市场/.test(item.name) || variant === 0;
    const slope = angle * 0.5;
    lane([-38, -38 * slope], [38, 38 * slope]);
    if (Math.abs(entrance[0]) > 30) lane(entrance, [side * 38, side * 38 * slope]);
    else lane(entrance, [0, 0]);
    if (wharf) {
      // 临水的一排改做沿岸栈桥，船身两端收尖。
      row(-7, 4, 18, slope);
      if (town) row(-20, 3, 16, slope);
      const bank: Point[] = [
        [-38, 6],
        [-14, 3],
        [15, 5],
        [39, 10],
        [23, 20],
        [-14, 19],
        [-32, 15],
      ];
      face(ctx, '#508e8c', ...bank);
      for (const point of bank) include(bounds, point);
      line(ctx, '#ebc88b', 2, ...bank.slice(0, 4));
      for (const x of [-20, 0, 19]) {
        line(ctx, '#67432e', 5, [x, 2], [x, 15]);
        for (let y = 3; y < 16; y += 2) line(ctx, '#d9ac70', 1.4, [x - 2, y], [x + 2, y]);
        face(ctx, '#513f34', [x + 5, 8], [x + 8, 13], [x + 6, 18], [x + 4, 13]);
      }
    } else if (market) {
      row(-9, 3, 23, slope);
      if (town) row(-21, 4, 14, slope);
      for (const s of [-1, 1]) {
        add([s * 29, 10], 16, -angle);
        for (let i = 0; i < 2; i++) {
          const x = s * (7 + 9 * i);
          const y = 7 + i * 4;
          face(ctx, '#765038', [x - 4, y], [x + 4, y], [x + 4, y + 5], [x - 4, y + 5]);
          for (let dx = -5; dx < 5; dx += 2) {
            face(
              ctx,
              (dx + 5) % 4 ? '#f4dda0' : '#ae4934',
              [x + dx, y - 5],
              [x + dx + 2, y - 5],
              [x + dx + 1, y + 1],
              [x + dx - 1, y + 1],
            );
          }
          include(bounds, [x, y + 5]);
        }
      }
    } else {
      row(-6, 4, 18, slope);
      if (town) row(-19, 3, 16, slope);
      for (const s of [-1, 1]) {
        add([s * 25, 10 + s * 25 * slope], 17);
        if (variant === 1) add([s * 9, 10 + s * 9 * slope], 13);
      }
      if (variant === 2) add([0, 6], 14, -angle, true, town ? 2 : 1);
    }
  } else {
    const plan = projection(0, 0, angle);
    const tower = kind === 'tower';
    const door = tower
      ? add([0, 6], 18 - 2 * variant, angle, true, variant + 1)
      : add(plan(0, -8), kind === 'court' ? 42 : 46, angle, false, variant === 1 ? 2 : 1);
    const gate = plan(0, 28);
    if (entrance[1] < -30) lane(entrance, [side * 38, -22], [side * 40, 14], gate, door);
    else lane(entrance, [entrance[0] * 0.6, 19], gate, door);
    if (kind === 'court') {
      for (const s of [-1, 1]) {
        const wing = plan(s * 28, 10);
        line(ctx, '#856949', 2.8, wing, plan(s * 28, 27), plan(s * 5, 27));
        line(ctx, '#f3dfa8', 1.2, wing, plan(s * 28, 27, 1), plan(s * 5, 27, 1));
        add(wing, 25, angle - (Math.sign(angle) * Math.PI) / 2);
      }
    } else if (variant === 2 && !tower) {
      for (const s of [-1, 1]) add(plan(s * 19, 19), 15, -angle);
    } else {
      add(plan(-side * (tower ? 18 : 27), 11), tower ? 25 : 18);
    }
  }

  for (const house of houses) castShadow(ctx, house);
  houses.sort((a, b) => a.y - b.y);
  for (const house of houses) {
    drawWall(ctx, house, false, ink);
    drawWall(ctx, house, true, ink);
    drawRoof(ctx, house, ink, bounds);
    // 只取墙脚，投影和通往地块边缘的小路不应把地名推远。
    const corner = (Math.sign(house.angle) * house.width) / 2;
    include(bounds, house.project(corner, house.depth / 2));
  }
  if (kind === 'city') {
    for (const wall of frontWalls) rampart(ctx, wall, bounds, 7);
    const y = frontWalls[0]!.at(-1)![1];
    face(ctx, '#926445', [-8, y], [-8, y - 12], [8, y - 12], [8, y]);
    face(ctx, '#362d29', [-4, y], [-4, y - 6], [0, y - 9], [4, y - 6], [4, y]);
    face(ctx, '#364948', [-12, y - 10], [-6, y - 15], [6, y - 15], [12, y - 10]);
    line(ctx, '#ffd68a', 1.4, [-7, y - 15], [7, y - 15]);
  }
  return bounds;
}

/** 绘制室外地点，并记录主体相对地块中心的四条边（网格单位）。 */
export function drawMapSettlements(ctx: CanvasRenderingContext2D, scene: MapScene): Map<string, LandmarkBounds> {
  const landmarks = new Map<string, LandmarkBounds>();
  for (const item of scene.footprints) {
    if (item.层级 === '房间') continue;
    const unit = Math.min(item.width / 100, item.height / 88);
    if (unit <= 0) continue;
    const x = item.x + item.width / 2;
    const y = item.y + item.height / 2;
    const entrance: Point = [(item.入口.x - x) / unit, (item.入口.y - y) / unit];
    const ink = Math.max(0.25, Math.min(1.6, scene.grid.width / (unit * 1800)));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.lineJoin = ctx.lineCap = 'round';
    const { left, right, top, bottom } = drawPlace(ctx, item, entrance, ink);
    landmarks.set(item.id, { left: left * unit, right: right * unit, top: top * unit, bottom: bottom * unit });
    ctx.restore();
  }
  return landmarks;
}
