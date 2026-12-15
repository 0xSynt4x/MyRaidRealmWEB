/** 室内剖面。场景、墙体和通道用网格坐标，家具另用随房间缩放的局部坐标。 */
import type { MapFootprint, MapScene } from './mapLayout';
import { stableHash } from './mapLocationTree';

type Brush = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

const quarter = Math.PI / 2;
const brass = '#d6aa63';
const ink = '#171e20';
const walnut = '#613b2b';
const linen = '#e6d3ad';
const fabrics = ['#315b50', '#954e36', '#31505a', '#726337', '#70403b'];

// 每间房独立取种，纹理细节不需要逐笔拼字符串、算哈希。
function grain(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function fade(ctx: Brush, x: number, y: number, endX: number, endY: number, ...colors: string[]): CanvasGradient {
  const paint = ctx.createLinearGradient(x, y, endX, endY);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}

function rect(ctx: Brush, x: number, y: number, w: number, h: number, paint: Paint, radius = 0): void {
  ctx.fillStyle = paint;
  if (!radius) {
    ctx.fillRect(x, y, w, h);
    return;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function clip(ctx: Brush, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
}

function oval(ctx: Brush, x: number, y: number, rx: number, ry: number, paint: Paint, angle = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
  ctx.fillStyle = paint;
  ctx.fill();
}

function glow(ctx: Brush, x: number, y: number, radius: number, core: string, halo: string): void {
  const paint = ctx.createRadialGradient(x, y, 0, x, y, radius);
  paint.addColorStop(0, core);
  paint.addColorStop(0.38, halo);
  paint.addColorStop(1, 'transparent');
  rect(ctx, x - radius, y - radius, radius * 2, radius * 2, paint);
}

function stroke(ctx: Brush, paint: Paint, width: number): void {
  ctx.strokeStyle = paint;
  ctx.lineWidth = width;
  ctx.stroke();
}

function line(ctx: Brush, paint: Paint, width: number, ...points: number[]): void {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  stroke(ctx, paint, width);
}

// 顺时针沿墙走，局部 x 沿墙，y 朝室内。四面墙、窗格投光和门槛共用这个坐标系。
function face(ctx: Brush, side: number, w: number, h: number): void {
  ctx.translate(side === 1 || side === 2 ? w : 0, side >= 2 ? h : 0);
  ctx.rotate(side * quarter);
}

/** 斜光在局部坐标下的方向。即使家具旋转，投影仍指向画布右下。 */
function sun(angle: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: 0.72 * c + s, y: c - 0.72 * s };
}

// 三层由远及近的投影分别表现柔边、本影和接触阴影，距离随物体高度变化。
function cast(ctx: Brush, w: number, h: number, height: number, angle: number, radius: number): void {
  const { x, y } = sun(angle);
  const spread = height * 0.32;
  rect(ctx, height * x - spread, height * y - spread, w + 2 * spread, h + 2 * spread, '#09182726', radius + spread);
  rect(ctx, height * x, height * y, w, h, '#06152150', radius);
  rect(ctx, height * x * 0.4, height * y * 0.4, w, h, '#110f13a6', radius);
}

/** 错缝铺装。石片留出明暗接缝，木纹沿节疤弯曲。 */
function paving(ctx: Brush, w: number, h: number, seed: number, pitch: number, stone = false): void {
  const random = grain(seed);
  const colors = stone ? ['#465653', '#3d504f', '#495955'] : ['#b67c4c', '#bd8554', '#a16a43', '#ac7347'];
  rect(ctx, 0, 0, w, h, stone ? '#263638' : '#58372a');
  for (let y = 0; y < h; y += pitch) {
    let x = -random() * pitch * (stone ? 1 : 5);
    while (x < w) {
      const length = (1.1 + random() * 1.2) * pitch * (stone ? 1 : 4);
      const seam = pitch * (stone ? 0.02 : 0.05);
      rect(ctx, x, y, length - seam, pitch - seam, colors[Math.floor(random() * colors.length)]);
      rect(ctx, x, y, length, seam, stone ? '#ffe8b925' : '#ffd79077');
      const knotX = x + length * (0.24 + random() * 0.52);
      const knotY = y + pitch * (0.26 + random() * 0.48);
      ctx.beginPath();
      if (stone) {
        ctx.moveTo(knotX - pitch * 0.3, y);
        ctx.lineTo(knotX, knotY);
        ctx.lineTo(knotX + pitch * 0.22, knotY + pitch * 0.12);
      } else {
        for (let i = -1; i <= 1; i++) {
          const start = y + pitch * (0.49 + i * 0.22);
          ctx.moveTo(x, start);
          ctx.bezierCurveTo(knotX, knotY + i * pitch * 0.34, knotX, knotY + i * pitch * 0.29, x + length, start);
        }
      }
      stroke(ctx, stone ? '#ece4c80e' : '#57291b38', seam * 0.74);
      if (!stone && random() > 0.76) {
        oval(ctx, knotX, knotY, pitch * 0.36, pitch * 0.091, '#542c1d77');
        oval(ctx, knotX, knotY, pitch * 0.19, pitch * 0.045, '#dfae745e');
      }
      x += length;
    }
  }
}

// 同一组放射形花瓣也用于廊下的盆栽，叶片长短错落。
function rosette(ctx: Brush, x: number, y: number, r: number, plant = false): void {
  oval(ctx, x + r * 0.16, y + r * 0.22, r, r, '#10201e52');
  oval(ctx, x, y, r * 0.8, r * 0.8, plant ? walnut : '#182f30a8');
  for (let i = 0; i < 16; i++) {
    const a = i * (plant ? 2.4 : quarter / 4);
    const length = r * (plant ? 0.68 + 0.3 * Math.cos(i * 4) : i % 2 ? 0.68 : 1);
    const color = plant ? ['#193a32', '#45634a', '#789055'][i % 3] : i % 2 ? '#b57743' : brass;
    oval(
      ctx,
      x + (length * Math.cos(a)) / 2,
      y + (length * Math.sin(a)) / 2,
      length / 2,
      r * (plant ? 0.16 : 0.08),
      color,
      a,
    );
  }
  oval(ctx, x, y, r * 0.16, r * 0.16, plant ? '#9ba662' : linen);
}

function lamp(ctx: Brush, x: number, y: number, r: number): void {
  oval(ctx, x + r * 0.4, y + r * 0.5, r, r, '#161419a6');
  oval(ctx, x, y, r, r, brass);
  oval(ctx, x, y, r * 0.78, r * 0.78, '#774729');
  glow(ctx, x, y, r * 7, '#ffb543dd', '#ff9e342b');
  oval(ctx, x, y, r * 0.48, r * 0.48, '#fff6ca');
}

function carpet(ctx: Brush, w: number, h: number, color: string): void {
  const hem = Math.min(w, h) * 0.05;
  rect(ctx, -w / 2, -h / 2 + hem * 0.47, w, h, '#26151982');
  rect(ctx, -w / 2, -h / 2, w, h, color, hem * 0.6);
  for (const inset of [0, hem, hem * 1.8]) {
    ctx.beginPath();
    ctx.rect(inset - w / 2, inset - h / 2, w - 2 * inset, h - 2 * inset);
    ctx.setLineDash(inset === hem ? [] : [hem * 0.22, hem * 0.33]);
    stroke(ctx, '#f6ce86b3', inset ? hem * 0.2 : hem * 0.85);
  }
  ctx.setLineDash([]);
  if (h > w * 1.6) {
    for (const y of [-0.28, 0, 0.28]) rosette(ctx, 0, y * h, hem * 4);
  } else rosette(ctx, 0, 0, hem * 5);
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) rosette(ctx, x * (w / 2 - 3 * hem), y * (h / 2 - 3 * hem), hem);
  }
}

/** 窗洞和投在地面的格影共用窗棂间距。北、西两面换算同一道斜光。 */
function windowLight(ctx: Brush, span: number, depth: number, sill: number, west: boolean): void {
  const panes = Math.max(3, Math.min(7, Math.round(span / 0.42)));
  const pitch = span / panes;
  rect(ctx, 0, 0, span, sill, ink);
  ctx.save();
  ctx.translate(0, sill);
  ctx.transform(1, 0, west ? -1 / 0.72 : 0.72, 1, 0, 0);
  const light = fade(ctx, 0, 0, 0, depth, '#fff0b694', '#ffd78645', '#ffde9a00');
  rect(ctx, -pitch, 0, span + 2 * pitch, depth, fade(ctx, 0, 0, 0, depth, '#ffca6b30', '#ffcf7c00'));
  for (let i = 0; i < panes; i++) {
    rect(ctx, pitch * (i + 0.06), 0, pitch * 0.87, depth * 0.31, light);
    rect(ctx, pitch * (i + 0.06), depth * 0.34, pitch * 0.87, depth * 0.66, light);
  }
  ctx.restore();
  const glass = fade(ctx, 0, 0, 0, sill, '#547078', '#fff3bf', '#d49448');
  for (let i = 0; i < panes; i++) rect(ctx, (i + 0.07) * pitch, 0.12 * sill, pitch * 0.86, sill * 0.76, glass);
  rect(ctx, 0, sill * 0.47, span, sill * 0.075, walnut);
}

function doorway(room: MapFootprint) {
  const { width: w, height: h, 入口 } = room;
  const x = 入口.x - room.x;
  const y = 入口.y - room.y;
  const distances = [y, w - x, h - y, x].map(Math.abs);
  const door = distances.indexOf(Math.min(...distances));
  return { door, center: [x, y, w - x, h - y][door] };
}

function walls(ctx: Brush, room: MapFootprint, t: number, seed: number, { door, center }: ReturnType<typeof doorway>) {
  const { width: w, height: h } = room;
  for (let side = 0; side < 4; side++) {
    ctx.save();
    face(ctx, side, w, h);
    const length = side % 2 ? h : w;
    const lit = side === 0 || side === 3;
    const shade = t * (lit ? 2.4 : 0.86);
    rect(ctx, 0, t, length, shade, fade(ctx, 0, t, 0, t + shade, '#111724aa', '#0b1b2c00'));
    const cap = fade(ctx, 0, 0, 0, t, '#302d26', '#ba9e72', '#83775f', '#37423f', '#172326');
    const gap = side === door ? Math.min(length * 0.29, 3.5 * t) : 0;
    const start = Math.max(t, Math.min(center - gap / 2, length - gap - t));
    const segment = (at: number, width: number) => {
      rect(ctx, at, 0, width, t, cap);
      rect(ctx, at, 0.17 * t, width, 0.075 * t, '#f1d4a1');
      rect(ctx, at, 0.71 * t, width, 0.15 * t, lit ? '#372d26' : walnut);
      for (let i = at + 2 * t; i < at + width; i += 2.5 * t) rect(ctx, i, 0, 0.05 * t, t * 0.68, '#28251c82');
    };
    if (gap) {
      segment(0, start);
      segment(start + gap, length - start - gap);
      rect(ctx, start, 0, gap, t, fade(ctx, 0, 0, 0, t, '#79533a', '#d7aa6e', '#986239'));
      rect(ctx, start, t * 0.8, gap, t * 0.06, brass);
      ctx.translate(start, t);
      ctx.rotate(1.27);
      rect(ctx, 0, -t * 0.18, gap * 0.8, t * 0.46, '#12192261');
      rect(ctx, 0, 0, gap * 0.79, t * 0.22, walnut);
      rect(ctx, 0, 0, gap * 0.79, t * 0.06, brass);
      oval(ctx, gap * 0.68, 0, t * 0.11, t * 0.11, '#ffe19c');
    } else {
      segment(0, length);
      if (lit) {
        const span = Math.min(2.9, length * 0.38);
        const offset = length * (0.16 + ((seed >> (side * 3)) & 3) * 0.05);
        const depth = Math.min(4, (side ? w : h) * 0.64, (length - span - offset - t) * (side ? 0.72 : 1.38));
        ctx.translate(side ? length - span - offset : offset, 0);
        windowLight(ctx, span, depth, t, side === 3);
      }
    }
    ctx.restore();
  }
}

function purpose(name: string) {
  if (/晒台|露台|阳台|天台|terrace|balcony/i.test(name)) return 'terrace';
  if (
    /卧|寝|客房|厢房|上房|客间|客舍|套房|号房|标间|标准间|普通间|[单双]人间|[大小单双]床房|宿舍|病房|睡|bedroom|guest\s*room|dorm/i.test(
      name,
    )
  )
    return 'bed';
  if (/[账帐]房|书|办公|研究|档案|文房|工作|实验|工坊|指挥|office|library|study/i.test(name)) return 'study';
  if (/浴|盥洗|卫生间|温泉|bath/i.test(name)) return 'bath';
  if (/仓|储|库房|地窖|杂物|货舱|store|cellar/i.test(name)) return 'store';
  if (/厨|灶|膳房|kitchen/i.test(name)) return 'kitchen';
  if (/餐|宴|酒|茶|饭|会议|dining|tavern/i.test(name)) return 'dining';
  if (/厅|堂|殿|会客|休息|lounge|hall/i.test(name)) return 'lounge';
}

// 同一组客房按末尾编号轮换，增删房间或切到单间视图都不重排。
function roomStyle(name: string, seed: number): number {
  const serial = name.match(/\d+|[零一二三四五六七八九十]+|[甲乙丙丁]/g)?.at(-1);
  if (!serial) return (seed >>> 24) & 3;
  const at = name.lastIndexOf(serial);
  const family = name.slice(0, at) + name.slice(at + serial.length);
  const digit = (s: string) => '零一二三四五六七八九甲乙丙丁'.indexOf(s);
  const [tens, ones] = serial.split('十');
  const order = /^\d+$/.test(serial)
    ? Number(serial)
    : ones === undefined
      ? digit(serial)
      : digit(tens || '一') * 10 + digit(ones || '零');
  return ((stableHash(family) >>> 24) + order) & 3;
}

/** 以门为下方，主家具放在对墙起算的前三格，门扇和进门走道留在近端。 */
function furnish(
  ctx: Brush,
  w: number,
  h: number,
  angle: number,
  use: string,
  seed: number,
  style: number,
  name: string,
): void {
  const unit = Math.min(w / 5, h / 4.5);
  ctx.scale(unit, unit);
  w /= unit;
  h /= unit;
  const cloth = fabrics[(seed >>> 9) % fabrics.length];
  const middle = w / 2;
  // 以家具组为单位旋转，倒角、投影也按局部光向换算。
  function group(x: number, y: number, turn: number, draw: () => void) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    angle += turn;
    draw();
    angle -= turn;
    ctx.restore();
  }
  // 卧榻、桌案和坐具共用木胎、倒角与投影。
  function piece(x: number, y: number, width: number, height: number, color: string, radius = 0.07) {
    ctx.save();
    ctx.translate(x, y);
    cast(ctx, width, height, 0.23, angle, radius);
    rect(ctx, 0, 0, width, height, '#3b251e', radius);
    rect(ctx, 0.045, 0.045, width - 0.09, height - 0.09, color, radius);
    const light = sun(angle);
    const left = light.x > 0 ? 0 : width;
    const top = light.y > 0 ? 0 : height;
    const bevel = fade(ctx, left, top, width - left, height - top, '#ffe6b668', '#ffd7a100', '#07182765');
    rect(ctx, 0.045, 0.045, width - 0.09, height - 0.09, bevel, radius);
    ctx.restore();
  }
  function seat(x: number, y: number, width: number, back: number) {
    piece(x, y, width, 0.77, cloth, 0.15);
    rect(ctx, x + 0.04, y + back, width - 0.08, 0.16, walnut, 0.08);
    for (let i = x + 0.35; i < x + width; i += 0.72) oval(ctx, i, y + 0.38, 0.038, 0.038, brass);
  }
  function bowl(x: number, y: number, r: number, fill = '#762f1a') {
    oval(ctx, x + 0.05, y + 0.07, r, r, '#281a19a8');
    oval(ctx, x, y, r, r, linen);
    oval(ctx, x, y, r * 0.78, r * 0.78, fill);
    oval(ctx, x - r * 0.38, y - r * 0.4, r * 0.21, r * 0.12, '#fffbd990', -0.74);
  }
  function bed(width: number) {
    piece(0, 0, width, 2.74, linen);
    for (const offset of width < 1.7 ? [0] : [-0.43, 0.43]) {
      const x = width / 2 + offset - 0.38;
      rect(ctx, x, 0.2, 0.76, 0.54, '#92745a', 0.16);
      rect(ctx, x, 0.15, 0.75, 0.53, '#fff0cb', 0.16);
    }
    const quilt = fade(ctx, 0, 0, width, 0, '#272f35', cloth, '#ffffff38', cloth, '#132e35');
    rect(ctx, 0.05, 0.78, width - 0.1, 1.87, cloth, 0.1);
    rect(ctx, 0.05, 0.78, width - 0.1, 1.87, quilt, 0.1);
    rect(ctx, 0.04, 0.74, width - 0.08, 0.24, linen, 0.08);
    for (const y of [2.27, 2.4]) rect(ctx, 0.07, y, width - 0.14, 0.04, brass);
  }
  function bedside(x: number) {
    piece(x - 0.34, 0.14, 0.68, 0.7, walnut);
    lamp(ctx, x, 0.49, 0.21);
  }
  const study = use === 'study';
  if (use === 'bed') {
    const single = /单人间|单床房|小床房/.test(name);
    const wide = name.includes('大床房');
    const twin = name.includes('双床房');
    if (style === 2) {
      const width = wide ? 1.92 : 1.36;
      group(0.18, 0.18 + width, -quarter, () => bed(width));
      if (twin) group(0.18, 3.06, -quarter, () => bed(1.36));
      piece(w - 1.76, 0.2, 1.54, 1.08, '#a4683f', 0.46);
      bowl(w - 0.72, 0.75, 0.22, '#305650');
      lamp(ctx, w - 1.32, 0.69, 0.15);
      seat(w - 1.43, 1.53, 0.88, 0.61);
    } else if (twin || (style === 1 && !single && !wide)) {
      const offset = style === 3 ? 1.88 : middle - 0.24;
      for (const x of [middle - offset, middle + offset - 1.36]) group(x, 0.15, 0, () => bed(1.36));
      bedside(middle);
      if (style === 0) seat(middle - 0.45, 1.1, 0.9, 0);
    } else if (style !== 0) {
      const width = single ? 1.36 : 2.18;
      const center = style === 1 ? w - width / 2 - 0.2 : middle;
      group(center - width / 2, 0.16, 0, () => bed(width));
      bedside(center - width / 2 - 0.55);
      if (style === 3) bedside(center + width / 2 + 0.55);
      else seat(0.18, 0.24, 1.26, 0);
    } else {
      const width = single ? 1.36 : 1.92;
      group(0.15, 0.12, 0, () => bed(width));
      bedside(width + 0.59);
    }
    if (style !== 0 || twin) return;
  } else if (style === 0) workArea();
  else if (style === 1) group(0, 3.1, -quarter, workArea);
  else if (style === 2) group(w, 0, quarter, workArea);
  else group(middle - 1.55, 0, 0, workArea);

  // 同一组桌椅可以横靠后墙、转向两侧或居中，边柜另占对侧墙边。
  function workArea() {
    if (use === 'terrace') {
      for (const x of [0.65, 1.62, 2.55]) rosette(ctx, x, 0.6, 0.44, true);
      piece(0.2, 1.22, 2.65, 0.98, walnut);
      for (const x of [0.7, 1.54, 2.36]) {
        bowl(x, 1.7, 0.38, '#ae7341');
        for (let i = 0; i < 8; i++)
          oval(
            ctx,
            x + 0.17 * Math.cos(i * 2.4),
            1.7 + 0.16 * Math.sin(i * 2.4),
            0.1,
            0.047,
            x > 2 ? '#829355' : brass,
            i,
          );
      }
    } else if (use === 'bath') {
      piece(0.18, 0.18, 1.93, 2.88, linen, 1);
      rect(ctx, 0.34, 0.35, 1.61, 2.51, fade(ctx, 0.5, 0, 1.8, 2, '#1b3d41', '#4a8781', '#80ae95'), 0.8);
      for (let i = 0; i < 6; i++) oval(ctx, 0.58 + i * 0.08, 1.1 + i * 0.25, 0.11, 0.036, '#e6ffe5b0', -0.4);
      if (style !== 0) {
        piece(2.29, 0.26, 0.69, 1.46, walnut);
        for (const y of [0.42, 0.79, 1.16]) rect(ctx, 2.37, y, 0.53, 0.31, linen, 0.08);
      }
    } else if (study || use === 'kitchen') {
      piece(0.19, 0.22, 2.57, 1.24, study ? '#985d36' : '#465655');
      if (study) {
        seat(0.99, 1.63, 0.78, 0.61);
        rect(ctx, 0.65, 0.36, 1.6, 0.96, '#30493e');
        ctx.save();
        ctx.translate(1.4, 0.84);
        ctx.rotate(-0.18);
        rect(ctx, -0.46, -0.33, 0.95, 0.7, walnut, 0.04);
        rect(
          ctx,
          -0.45,
          -0.31,
          0.91,
          0.64,
          fade(ctx, -0.45, 0, 0.46, 0, linen, '#fff0c9', '#ba925b', linen, '#fff0c9'),
        );
        line(ctx, '#9e462c', 0.035, 0.06, 0, 0.06, 0.38);
        line(ctx, brass, 0.04, 0.54, 0.28, 0.72, -0.21);
        ctx.restore();
        bowl(2.47, 0.89, 0.14);
      } else {
        bowl(0.84, 0.85, 0.49, ink);
        rect(ctx, 1.6, 0.44, 0.93, 0.76, '#b58759', 0.08);
        for (let i = 0; i < 4; i++)
          oval(ctx, 1.83 + i * 0.15, 0.78 + 0.12 * (i % 2), 0.14, 0.12, i % 2 ? '#a43f20' : brass);
        if (style % 2) {
          piece(0.19, 1.51, 0.82, 1.37, '#985d36');
          for (const y of [1.88, 2.48]) bowl(0.6, y, 0.25, '#657741');
        }
      }
    } else if (use === 'store') {
      for (let i = 0; i < 4 + (style % 3); i++) {
        const x = 0.2 + (i % 2) * 1.36;
        const y = 0.14 + Math.floor(i / 2) * 0.99;
        piece(x, y, 1.08, 0.93, '#875234');
        for (const dx of [0.2, 0.81]) rect(ctx, x + dx, y, 0.075, 0.93, ink);
        rect(ctx, x + 0.47, y + 0.73, 0.14, 0.18, brass);
      }
    } else {
      const dining = use === 'dining';
      const center = 1.55;
      for (const y of dining ? [0.13, 2.27] : [0.13]) {
        const back = y < 1 ? 0 : 0.61;
        if (style % 2 === Number(dining)) seat(0.26, y, 2.58, back);
        else for (const x of [0.5, 1.82]) seat(x, y, 0.78, back);
      }
      piece(0.36, 1.03, 2.38, 1.11, '#a4683f', style % 2 ? 0.55 : 0.17);
      for (const dx of [-0.71, 0.71]) bowl(center + dx, 1.58, dining ? 0.26 : 0.14, dining ? '#d3bc8f' : walnut);
      bowl(center, 1.46, 0.3, '#305650');
      lamp(ctx, center + 0.29, 1.82, 0.13);
    }
  }

  if (h > 6) seat(0.26, h - 2.25, 1.07, 0.6);
  const shelf = Math.min(2.9, h * 0.48) - (style % 2) * 0.54;
  const edge = style === 2 ? 0.13 : w - 0.91;
  if (style === 3) rosette(ctx, 0.53, 0.68, 0.41, true);
  if (use === 'terrace') {
    group(edge + 0.78, 0.2, quarter, () => seat(0, 0, 2.35, 0));
    return;
  }
  piece(edge, 0.13, 0.78, shelf, walnut);
  if (study) {
    for (let i = 0; i < 12; i++) {
      const y = 0.24 + (i * (shelf - 0.22)) / 12;
      const width = 0.38 + ((seed >> i) & 3) * 0.07;
      rect(ctx, edge + 0.7 - width, y, width, (shelf - 0.45) / 12, fabrics[(seed + i) % fabrics.length]);
      rect(ctx, edge + 0.59, y, 0.03, 0.09, brass);
    }
  } else {
    for (let y = 0.52; y < shelf - 0.2; y += 0.65) bowl(edge + 0.39, y, 0.23, cloth);
  }
  if (w > 8.4 && style !== 3) seat(middle - 0.99, 0.22, 1.98, 0);
  if (style === 1) rosette(ctx, edge + 0.39, shelf + 0.75, 0.46, true);
  else if (use !== 'bed') lamp(ctx, edge + 0.39, shelf + 0.3, 0.17);
}

function roomInterior(ctx: Brush, room: MapFootprint, close: boolean): void {
  const { width: w, height: h } = room;
  const seed = stableHash(room.id || room.name);
  const use =
    purpose(room.name) ?? purpose(room.描述) ?? (/房间|房号/.test(room.name) ? 'bed' : seed % 3 ? 'lounge' : 'study');
  const style = roomStyle(room.name, seed);
  const stone =
    use === 'bath' || use === 'kitchen' || (use === 'terrace' && style !== 2) || (use === 'store' && style === 1);
  const t = Math.min(close ? 0.44 : 0.34, Math.min(w, h) * 0.068);
  const entry = doorway(room);
  const back = (entry.door + 2) % 4;
  // 房名优先贴画面下沿，先留空再转到门向坐标，侧门也不会把家具转进标签区。
  const width = w - 2 * t;
  const height = h - t - Math.min(h * 0.23, 0.98);
  const [span, depth] = back % 2 ? [height, width] : [width, height];
  ctx.save();
  ctx.translate(room.x, room.y);
  clip(ctx, 0, 0, w, h);
  const pitch = Math.max(Math.min(w, h) / 32, Math.min(0.29, t)) * (stone ? 2 : 1);
  ctx.save();
  if (style === 2) face(ctx, 1, w, h);
  paving(ctx, style === 2 ? h : w, style === 2 ? w : h, seed, pitch * (style === 3 ? 1.3 : 1), stone);
  ctx.restore();
  if (!stone && use !== 'store' && use !== 'terrace') {
    ctx.save();
    ctx.translate(t, t);
    face(ctx, back, width, height);
    ctx.translate(span * (style === 0 ? 0.61 : 0.5), depth * (style >= 2 ? 0.67 : 0.52));
    ctx.rotate(((seed % 7) - 3) * 0.014);
    carpet(
      ctx,
      span * [0.54, 0.29, 0.66, 0.78][style],
      depth * [0.65, 0.82, 0.48, 0.3][style],
      fabrics[seed % fabrics.length],
    );
    ctx.restore();
  }
  rect(ctx, 0, 0, w, h, fade(ctx, 0, 0, w, h, '#ffda8954', '#98503010', '#10283d95'));
  walls(ctx, room, t, seed, entry);
  ctx.translate(t, t);
  clip(ctx, 0, 0, width, h - 2 * t);
  face(ctx, back, width, height);
  furnish(ctx, span, depth, back * quarter, use, seed, style, room.name);
  ctx.restore();
}

/** 外廊随墙边余量展开。自视图只扩展铺地、柱列和光照，房间仍在实际占位内。 */
function gallery(ctx: Brush, scene: MapScene): void {
  const { width: w, height: h } = scene.grid;
  const single = scene.footprints.length === 1 ? scene.footprints[0] : undefined;
  const seed = stableHash(single?.id ?? `${w}:${h}`);
  paving(ctx, w, h, seed, 0.96, true);
  if (single) {
    const margin = Math.min(single.x, single.y, w - single.x - single.width, h - single.y - single.height);
    const inset = Math.max(0.45, margin * 0.51);
    ctx.save();
    ctx.translate(inset, inset);
    const width = w - 2 * inset;
    const height = h - 2 * inset;
    clip(ctx, 0, 0, width, height);
    paving(ctx, width, height, seed, 0.37);
    rect(ctx, 0, 0, width, height, '#162b30a6');
    for (const d of [0.08, 0.24]) {
      ctx.beginPath();
      ctx.rect(d, d, width - 2 * d, height - 2 * d);
      stroke(ctx, '#d7af726e', 0.04);
    }
    ctx.restore();
  }
  for (let side = 0; side < 4; side++) {
    ctx.save();
    face(ctx, side, w, h);
    const length = side % 2 ? h : w;
    const bays = Math.max(2, Math.round(length / 5));
    const pitch = (length - 1.6) / bays;
    rect(ctx, 0, 0, length, 1.42, fade(ctx, 0, 0, 0, 1.42, '#0a1a24', '#10262f77', '#10262f00'));
    rect(ctx, 0, 0.62, length, 0.04, '#cda26188');
    for (let i = 0; i < bays; i++) {
      const x = 0.8 + pitch * i;
      if (side === 0 || side === 3) {
        ctx.save();
        ctx.globalAlpha = single ? 0.42 : 0.25;
        ctx.translate(side ? x + pitch * 0.38 : x + pitch * 0.1, 0);
        windowLight(ctx, pitch * 0.52, single ? 4.6 : 2.9, 0.32, side === 3);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(x - 0.34, 0.46);
      cast(ctx, 0.68, 0.68, 0.62, side * quarter, 0.1);
      rect(ctx, 0, 0, 0.68, 0.68, '#80755a', 0.08);
      rect(ctx, 0.06, 0.06, 0.56, 0.56, '#233133', 0.06);
      if (i % 2 || !i) lamp(ctx, 0.34, 0.34, 0.18);
      else rosette(ctx, 0.34, 0.34, 0.55, true);
      ctx.restore();
    }
    ctx.restore();
  }
  rect(ctx, 0, 0, w, h, fade(ctx, 0, 0, w * 0.7, h, '#edbe7947', '#24262320', '#0a1c2c9c'));
}

/** 调用方已将画布缩放至网格单位。室内底图、通路、建筑投影、房间依次叠放。 */
export function drawMapInteriors(ctx: CanvasRenderingContext2D, scene: MapScene): void {
  const { width, height } = scene.grid;
  ctx.save();
  clip(ctx, 0, 0, width, height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  gallery(ctx, scene);
  for (const { points, kind } of scene.roads) {
    if (points.length < 2) continue;
    const breadth = kind === '主路' ? 1.24 : kind === '小径' ? 0.64 : 0.9;
    ctx.beginPath();
    for (const point of points) ctx.lineTo(point.x, point.y);
    stroke(ctx, '#131f26ba', breadth + 0.14);
    stroke(ctx, '#a48559', breadth);
    stroke(ctx, '#253c39', breadth * 0.92);
    stroke(ctx, '#756644', breadth * 0.78);
    stroke(ctx, '#3c5146', breadth * 0.72);
  }
  for (const room of scene.footprints) {
    ctx.save();
    ctx.translate(room.x, room.y);
    cast(ctx, room.width, room.height, Math.min(0.58, room.width * 0.11, room.height * 0.11), 0, 0.08);
    ctx.restore();
  }
  for (const room of scene.footprints) {
    roomInterior(ctx, room, scene.isSelfView && room.层级 === '房间');
  }
  ctx.restore();
}
