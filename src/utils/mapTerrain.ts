import type { MapScene } from './mapLayout';
import type { MapLevel } from './mapLocationTree';

const saturate = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => n * n * (3 - 2 * n);

/** 同一地点复用同一片噪声，地形、林线和山石的细节共用坐标。 */
function noiseField(random: () => number) {
  const field = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
  return (x: number, y: number) => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    const u = smooth(x - col);
    const v = smooth(y - row);
    const i = (col + row * 256) & 65535;
    const a = field[i] * (1 - u) + field[(i + 1) & 65535] * u;
    const b = field[(i + 256) & 65535] * (1 - u) + field[(i + 257) & 65535] * u;
    return a * (1 - v) + b * v;
  };
}

/** 地点、驿道和河床是谷底。两遍距离变换一次算完各处离谷底的距离。 */
function valleyDistance(scene: MapScene, w: number, h: number, scale: number) {
  const distance = new Float32Array(w * h).fill(w);
  for (const item of scene.footprints) {
    const rx = item.width * scale * 0.57;
    const ry = item.height * scale * 0.57;
    const cx = (item.x + item.width / 2) * scale;
    const cy = (item.y + item.height / 2) * scale;
    for (let y = Math.max(0, Math.ceil(cy - ry)); y <= Math.min(h - 1, cy + ry); y++) {
      const span = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
      distance.fill(0, y * w + Math.max(0, Math.floor(cx - span)), y * w + Math.min(w, Math.ceil(cx + span)));
    }
  }
  for (const line of [...scene.roads.map(road => road.points), ...scene.water]) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const b = line[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * scale));
      for (let j = 0; j <= steps; j++) {
        const x = Math.round((a.x + (b.x - a.x) * j / steps) * scale);
        const y = Math.round((a.y + (b.y - a.y) * j / steps) * scale);
        if (x >= 0 && x < w && y >= 0 && y < h) distance[y * w + x] = 0;
      }
    }
  }
  for (const step of [1, -1]) {
    for (let row = 0; row < h; row++) {
      let i = step > 0 ? row * w : w * h - 1 - row * w;
      for (let col = 0; col < w; col++, i += step) {
        if (col) distance[i] = Math.min(distance[i], distance[i - step] + 1);
        if (!row) continue;
        const prev = i - w * step;
        distance[i] = Math.min(distance[i], distance[prev] + 1,
          col ? distance[prev - step] + Math.SQRT2 : w,
          col < w - 1 ? distance[prev + step] + Math.SQRT2 : w);
      }
    }
  }
  return distance;
}

/** 把折叠噪声的脊线逐级细分，旋转下一层采样方向，避免山脉沿网格排列。 */
function ridge(noise: ReturnType<typeof noiseField>, x: number, y: number) {
  let height = 0;
  let weight = 0.58;
  let slope = 1;
  for (let i = 0; i < 6; i++) {
    const fold = (1 - Math.abs(noise(x, y))) ** 2;
    height += weight * fold * slope;
    slope = saturate(fold * 1.65);
    weight *= 0.51;
    const nextX = x * 1.68 + y * 1.23 + 17;
    y = y * 1.68 - x * 1.23 + 6;
    x = nextX;
  }
  return height;
}

/** 从左上方投光。沿每条斜线传递遮挡高度，背山处留冷色投影。 */
function paintRelief(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  heights: Float32Array,
  woods: Float32Array,
  random: () => number,
) {
  const surface = document.createElement('canvas');
  surface.width = w;
  surface.height = h;
  const brush = surface.getContext('2d')!;
  const pixels = brush.createImageData(w, h);
  const shadow = new Float32Array(w + h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const z = heights[i];
      const dx = heights[x < w - 1 ? i + 1 : i] - heights[x ? i - 1 : i];
      const dy = heights[y < h - 1 ? i + w : i] - heights[y ? i - w : i];
      const rock = smooth(saturate((z - 0.23) * 3.8 + (Math.abs(dx) + Math.abs(dy)) * 2));
      const snow = smooth(saturate((z - 0.63 - dx * 0.34) * 8));
      const forest = woods[i];
      const diagonal = x - y + h;
      shadow[diagonal] = Math.max(z, shadow[diagonal] - 16 / w);
      const shade = saturate((shadow[diagonal] - z) * 9);
      const slope = w * 0.044;
      const light = (0.65 + slope * (dx * 0.59 + dy * 0.48)) / Math.sqrt(1 + slope * slope * (dx * dx + dy * dy));
      const sun = light - 0.57 - shade * 0.34;
      const grain = (random() - 0.5) * (14 + 13 * rock);
      const base = grain + 58 * snow + sun * (59 + 39 * rock);
      const grass = 1 - rock;
      pixels.data[4 * i] = 147 + base + 34 * grass - 101 * forest + 25 * snow + sun * 20;
      pixels.data[4 * i + 1] = 149 + base + 26 * grass - 69 * forest + 27 * snow;
      pixels.data[4 * i + 2] = 141 + base - 32 * grass - 24 * forest + 32 * snow - sun * 34 + shade * 12;
      pixels.data[4 * i + 3] = 255;
    }
  }
  brush.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(surface, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/** 谷地里成组的小块耕地沿同一坡向排列，边界留出田埂。 */
function fields(ctx: CanvasRenderingContext2D, random: () => number, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((random() - 0.5) * 1.4);
  ctx.scale(size, size);
  ctx.transform(1, 0.12, -0.24, 1, 0, 0);
  ctx.lineWidth = 0.018;
  for (let row = -1; row <= 1; row++) {
    let left = -1 + random() * 0.5;
    for (let col = 0; col < 3; col++) {
      const width = 0.24 + random() * 0.37;
      const top = row * 0.36 - 0.18;
      ctx.fillStyle = ['#ccaa57a6', '#e5ca77b8', '#85924ca1', '#b68b4c8a', '#acb761ad'][Math.floor(random() * 5)];
      ctx.fillRect(left, top, width, 0.34);
      ctx.fillStyle = '#6c562c47';
      for (let dx = 0.04; dx < width; dx += 0.055) ctx.fillRect(left + dx, top, 0.012, 0.34);
      ctx.strokeStyle = '#fbecb778';
      ctx.strokeRect(left, top, width, 0.34);
      left += width + 0.025;
    }
  }
  ctx.restore();
}

/** 一笔树影，冷色枝叶和朝阳的一面。由远至近绘制，树梢自然遮住后排树根。 */
function tree(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, tone: number) {
  ctx.fillStyle = '#142f32a3';
  ctx.beginPath();
  ctx.ellipse(x + size * 0.38, y + size * 0.19, size * 0.78, size * 0.29, 0.54, 0, 2 * Math.PI);
  ctx.fill();
  const crown = (width: number, side: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - size * 1.46);
    for (let tier = 1; tier <= 3; tier++) {
      const edge = width * (0.32 + tier * 0.18) * size;
      const tip = y + size * (tier * 0.43 - 1.38);
      ctx.lineTo(x - edge, tip);
      ctx.lineTo(x - edge * 0.44, tip - size * 0.048);
    }
    ctx.lineTo(x + size * side, y + 0.04 * size);
    if (side > 0) ctx.lineTo(x + size * 0.36, y - size * 0.13);
    ctx.closePath();
    ctx.fill();
  };
  crown(0.51, 0.16, tone < 0.5 ? '#1e4542' : '#355541');
  crown(0.46, -0.09, tone < 0.28 ? '#4f7860' : tone < 0.84 ? '#769051' : '#bfaa55');
}

/** 只在换地貌时绘制。地形用较小的高度场，独立树冠、街巷与建筑用画布原分辨率。 */
export function drawMapTerrain(ctx: CanvasRenderingContext2D, scene: MapScene, seed: number, level: MapLevel) {
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const noise = noiseField(random);
  const wide = level === '世界' || level === '区域';
  const w = wide ? 768 : 576;
  const scale = w / scene.grid.width;
  const h = Math.round(scene.grid.height * scale);
  const distance = valleyDistance(scene, w, h, scale);
  const heights = new Float32Array(w * h);
  const woods = new Float32Array(w * h);
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const i = row * w + col;
      const x = (col / w) * 6;
      const y = (row / w) * 6;
      const u = x + 0.32 * noise(x, y) + 0.07 * noise(4 * x, 4 * y);
      const v = y + 0.35 * noise(x + 8, y) + 0.07 * noise(4 * x + 7, 4 * y);
      const fine = noise(22 * x, 22 * y);
      const foothills = smooth(saturate((distance[i] / w - 0.012) * 5.4 + 0.18 * noise(u * 2, v * 2)));
      const relief = foothills * (wide ? 1.05 : 0.32) * ridge(noise, u, v);
      heights[i] = relief + 0.003 * fine + 0.044 * noise(u + 64, v);
      const grove = 0.38 + 0.65 * noise(2 * u + 21, 2 * v) + 0.23 * noise(7 * u, 7 * v) + 0.12 * fine;
      woods[i] = saturate(grove) * smooth(saturate((0.52 - relief) * 4)) * saturate(distance[i] / scale - 0.14);
    }
  }
  paintRelief(ctx, w, h, heights, woods, random);

  if (wide) {
    for (let i = 0; i < 180; i++) {
      const index = Math.floor(random() * w * h);
      const gap = distance[index] / scale;
      if (gap < 0.85 || gap > 2.5 || woods[index] > 0.33 || heights[index] > 0.12) continue;
      fields(ctx, random, (index % w) / scale, Math.floor(index / w) / scale, gap * 0.62);
    }
  }
  const pitch = wide ? 3 : 4;
  for (let row = 0; row < h - pitch; row += pitch) {
    for (let col = 0; col < w - pitch; col += pitch) {
      const x = col + random() * pitch;
      const y = row + random() * pitch;
      const i = Math.floor(y) * w + Math.floor(x);
      if (random() > woods[i] ** 2 * 0.72 || distance[i] / scale < 0.32) continue;
      const size = (0.095 + 0.16 * random()) * (wide ? 1 : 1.55);
      tree(ctx, x / scale, y / scale, size, random());
    }
  }
}
