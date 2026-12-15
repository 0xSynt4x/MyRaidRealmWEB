/**
 * 地图布局：把地点树的一层节点，算成一张可渲染的场景。
 *
 * 模型只给「谁属于谁」，这里负责「谁画在哪」。全部结果由名称哈希决定，
 * 因此同一份地点数据每次渲染都长一样，刷新不会乱跳。
 *
 * 室外地点用稳定的自然簇分布，再做重叠松弛；房间仍按规整平面布局。
 * 路网绕建筑寻路，河床沿地点之间的空地穿行。
 */
import { MAP_LEVEL_DEPTH, MAP_LEVEL_GRID, stableHash, type MapLevel, type MapTreeNode } from './mapLocationTree';

export type MapPoint = { x: number; y: number };

/** 建筑 / 房间在地图上的占位（正矩形，渲染成带描边的面）。 */
export type MapFootprint = {
  id: string;
  name: string;
  层级: MapLevel;
  描述: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 入口位置：道路从这里接出去，人物也常落在这附近 */
  入口: MapPoint;
  /** 当前玩家所在的那一栋，渲染时高亮 */
  isCurrent: boolean;
};

export type MapRoadKind = '主路' | '街' | '巷' | '小径';

export type MapRoad = {
  id: string;
  name: string;
  kind: MapRoadKind;
  points: MapPoint[];
};

/** 人物落点。玩家与 NPC 都在这里，靠 isPlayer / isCurrent 区分渲染样式。 */
export type MapPerson = {
  id: string;
  name: string;
  x: number;
  y: number;
  isPlayer: boolean;
  isCurrent: boolean;
  /** 命中的地点节点 id；没命中时为 null（散落在空白处） */
  nodeId: string | null;
};

export type MapScene = {
  grid: { width: number; height: number };
  /** 只画在本层的节点；当前层自己没有面，所以是子节点 */
  footprints: MapFootprint[];
  roads: MapRoad[];
  people: MapPerson[];
  /** 河床多边形：一岸顺流、对岸逆流，首尾向内一一配对。 */
  water: MapPoint[][];
  /** 本层一个子节点都没有 */
  isEmpty: boolean;
  /** 本层没下级，画的是它自己一个方块（最内层房间的常态） */
  isSelfView: boolean;
};

/** 人物来源：由调用方从存档里取，地图这边不关心它怎么存的。 */
export type MapPersonSource = {
  id: string;
  name: string;
  /** 已解析的本层地点或直接子节点，避免在局部地图里再次猜测位置。 */
  nodeId: string;
  isPlayer: boolean;
  isPresent: boolean;
};

const EMPTY_POINT: MapPoint = { x: 0, y: 0 };

/** 把坐标夹进网格内，四周留出边距 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** 野外 / 郊野层使用通行主路。 */
function isWildernessLevel(name: string, level: MapLevel): boolean {
  if (level === '建筑' || level === '房间') {
    return false;
  }

  return /野外|郊外|郊野|山|岭|峰|谷|坡|崖|林|溪|河|湖|海|荒|原|漠|泽|丘|岛|野/.test(name);
}

/** 网格内边距：盒子再大也不贴边，四周永远留一条可供通行的空地。 */
const BOX_MARGIN = 0.4;

/**
 * 每个子层级对应的盒子间隙：越往内层（房间）缝越窄，聚落层留出街巷宽度。
 * 间隙也决定「这一层能塞多少个方块还看得清」。
 */
const LEVEL_GAPS: Record<MapLevel, number> = {
  世界: 0.6,
  区域: 0.6,
  城市: 0.55,
  街区: 0.5,
  建筑: 0.45,
  房间: 0.22,
};

/** 占位面的最小几何信息：左上角 + 尺寸，附带中心点（松弛迭代要频繁用）。 */
type MapBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
};

/** 把面上带的矩形转成几何盒。 */
function toBoxes(footprints: MapFootprint[]): MapBox[] {
  return footprints.map(item => ({
    x: item.x,
    y: item.y,
    width: item.width,
    height: item.height,
    cx: item.x + item.width / 2,
    cy: item.y + item.height / 2,
  }));
}

/** 把几何盒夹回网格内；盒子比网格还大时只能居中。 */
function clampBox(box: MapBox, gridWidth: number, gridHeight: number): void {
  const minX = box.width / 2 + BOX_MARGIN;
  const maxX = gridWidth - box.width / 2 - BOX_MARGIN;
  box.cx = minX <= maxX ? clamp(box.cx, minX, maxX) : gridWidth / 2;

  const minY = box.height / 2 + BOX_MARGIN;
  const maxY = gridHeight - box.height / 2 - BOX_MARGIN;
  box.cy = minY <= maxY ? clamp(box.cy, minY, maxY) : gridHeight / 2;

  box.x = box.cx - box.width / 2;
  box.y = box.cy - box.height / 2;
}

/** 任意两个盒子之间还有没有压叠（含 gap 余量）。 */
function hasOverlap(boxes: MapBox[], gap: number): boolean {
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const dx = (a.width + b.width) / 2 + gap - Math.abs(a.cx - b.cx);
      const dy = (a.height + b.height) / 2 + gap - Math.abs(a.cy - b.cy);

      if (dx > 0 && dy > 0) {
        return true;
      }
    }
  }

  return false;
}

/**
 * 松弛迭代：撞在一起的盒子沿「错开量更小的那个方向」各退一半。
 *
 * 遍历顺序固定（就按摆位顺序），同样的输入跑出同样的结果，刷新不跳。
 */
function relaxBoxes(boxes: MapBox[], gridWidth: number, gridHeight: number, gap: number): void {
  for (let pass = 0; pass < 32; pass += 1) {
    let moved = false;

    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const dx = (a.width + b.width) / 2 + gap - Math.abs(a.cx - b.cx);
        const dy = (a.height + b.height) / 2 + gap - Math.abs(a.cy - b.cy);

        if (dx <= 0 || dy <= 0) {
          continue;
        }

        if (dx < dy) {
          const dir = a.cx <= b.cx ? -1 : 1;
          a.cx += (dx / 2) * dir;
          b.cx -= (dx / 2) * dir;
        } else {
          const dir = a.cy <= b.cy ? -1 : 1;
          a.cy += (dy / 2) * dir;
          b.cy -= (dy / 2) * dir;
        }

        moved = true;
      }
    }

    for (const box of boxes) {
      clampBox(box, gridWidth, gridHeight);
    }

    if (!moved) {
      break;
    }
  }
}

/**
 * 室外地点按稳定哈希落入几个自然簇，再把相撞的地点向空地松开。
 * 房间仍保留规整的平面布局，盒子之间的间隙随层级变化。
 */
function layoutFootprints(
  nodes: MapTreeNode[],
  gridWidth: number,
  gridHeight: number,
  currentNodeId: string | null,
  childLevel: MapLevel,
): MapFootprint[] {
  const count = nodes.length;

  if (count === 0) {
    return [];
  }

  // 玩家移动只更新高亮，不参与排序和布局种子。
  const ordered = [...nodes].sort((left, right) => stableHash(left.id) - stableHash(right.id));

  const usableWidth = gridWidth - 2;
  const usableHeight = gridHeight - 2;
  const cols = Math.max(1, Math.min(Math.ceil(Math.sqrt((count * usableWidth) / usableHeight)), 6));
  const rows = Math.max(1, Math.ceil(count / cols));

  const cellWidth = usableWidth / cols;
  const cellHeight = usableHeight / rows;

  const isRoom = childLevel === '房间';
  const clusterCount = count >= 8 ? 3 : count >= 4 ? 2 : 1;
  const layoutSeed = stableHash(ordered[0]!.id);
  const phase = ((layoutSeed & 0xff) / 0xff) * Math.PI * 2;
  const clusterCenters = Array.from({ length: clusterCount }, (_, index) => {
    if (clusterCount === 1) {
      return { x: 0.5, y: 0.5 };
    }

    if (clusterCount === 2) {
      const centers =
        (layoutSeed & 0x100) !== 0
          ? [
              { x: 0.34, y: 0.34 },
              { x: 0.68, y: 0.68 },
            ]
          : [
              { x: 0.68, y: 0.34 },
              { x: 0.32, y: 0.68 },
            ];

      return centers[index]!;
    }

    const angle = phase + index * ((Math.PI * 2) / 3) - Math.PI / 2;
    return {
      x: 0.5 + Math.cos(angle) * 0.2,
      y: 0.5 + Math.sin(angle) * 0.2,
    };
  });

  const boxes: MapBox[] = ordered.map((node, index) => {
    const hash = stableHash(node.id);
    const clusterIndex = index % clusterCount;
    const slot = Math.floor(index / clusterCount);
    const slotsInCluster = Math.ceil((count - clusterIndex) / clusterCount);
    const angle = slot * 2.399963 + (((hash >>> 8) & 0xff) / 0xff) * 0.9 + phase;
    const radius = slotsInCluster <= 1 ? 0 : 0.08 + Math.sqrt((slot + 0.5) / slotsInCluster) * 0.2;
    const center = clusterCenters[clusterIndex]!;
    const normalizedX = clamp(center.x + Math.cos(angle) * radius, 0.08, 0.92);
    const normalizedY = clamp(center.y + Math.sin(angle) * radius * 0.78, 0.08, 0.92);
    const col = index % cols;
    const row = Math.floor(index / cols);
    const cx = isRoom && count > 1 ? 1 + cellWidth * (col + 0.5) : normalizedX * gridWidth;
    const cy = isRoom ? 1 + cellHeight * (row + 0.5) : normalizedY * gridHeight;

    return {
      x: cx - cellWidth / 2,
      y: cy - cellHeight / 2,
      width: cellWidth,
      height: cellHeight,
      cx,
      cy,
    };
  });
  const naturalCenters = boxes.map(box => ({ x: box.cx, y: box.cy }));

  // 房间铺满房间格；室外地点收窄成地块，给道路和林地留下空间。
  const ratios = { width: isRoom ? 0.62 : 0.43, height: isRoom ? 0.58 : 0.42 };
  let gap = isRoom ? 0.22 : LEVEL_GAPS[childLevel] * 0.72;

  // 正常宽度下推不开的才缩窗，且最多缩到比 1 个原盒还小为止
  for (const scale of [1, 0.95, 0.9, 0.85, 0.8]) {
    boxes.forEach((box, index) => {
      const node = ordered[index]!;
      const hash = stableHash(node.id);
      const center = naturalCenters[index]!;
      const widthVariation = 0.78 + ((hash & 0xff) / 0xff) * 0.42;
      const heightVariation = 0.76 + (((hash >>> 8) & 0xff) / 0xff) * 0.46;
      const w = cellWidth * ratios.width * widthVariation * scale;
      const h = cellHeight * ratios.height * heightVariation * scale;
      box.width = Math.max(0.9, w);
      box.height = Math.max(0.9, h);
      box.cx = center.x;
      box.cy = center.y;
      clampBox(box, gridWidth, gridHeight);
    });

    relaxBoxes(boxes, gridWidth, gridHeight, gap);

    if (!hasOverlap(boxes, gap * 0.5)) {
      break;
    }

    gap *= 0.75;
  }

  return boxes.map((box, index) => {
    const node = ordered[index]!;

    const entranceSide = stableHash(`${node.id}:entrance`) % 4;
    const 入口: MapPoint = [
      { x: box.x, y: box.cy },
      { x: box.x + box.width, y: box.cy },
      { x: box.cx, y: box.y },
      { x: box.cx, y: box.y + box.height },
    ][entranceSide]!;

    return {
      id: node.id,
      name: node.名称,
      层级: node.层级,
      描述: node.描述,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      入口,
      isCurrent: node.id === currentNodeId,
    };
  });
}

/** 聚落路网：一条绕过屋舍的曲折主街，再由门口小径接入。 */
function buildSettlementRoads(footprints: MapFootprint[], gridWidth: number, gridHeight: number): MapRoad[] {
  return buildMainRoad(footprints, gridWidth, gridHeight, '主街');
}

/**
 * 绕障碍寻路：在网格上跑 A*，建筑面是不可通行的障碍。
 *
 * 网眼尺寸固定 0.5 格；障碍外扩 0.52 格，为宽圆角和道路描边留出空间。
 */
function routeAroundBoxes(
  start: MapPoint,
  target: MapPoint,
  boxes: MapBox[],
  gridWidth: number,
  gridHeight: number,
): MapPoint[] {
  const cell = 0.5;
  const cols = Math.max(2, Math.ceil(gridWidth / cell));
  const rows = Math.max(2, Math.ceil(gridHeight / cell));

  const blocked = new Set<number>();
  for (const box of boxes) {
    // 留出外描边和圆角需要的净空，绕开屋舍边线。
    const minX = Math.floor((box.x - 0.52) / cell);
    const maxX = Math.ceil((box.x + box.width + 0.52) / cell);
    const minY = Math.floor((box.y - 0.52) / cell);
    const maxY = Math.ceil((box.y + box.height + 0.52) / cell);

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) {
          continue;
        }

        blocked.add(y * cols + x);
      }
    }
  }

  // 把每栋的门那一格从障碍里挖出来。门在边的中点上，网眼 0.5，
  // 门口常常落在面内一两格，不挖路就出不去。
  // 只挖门所在的「一整行 / 一列」上最靠边的那一格 ——
  // 挖一大片，路就会从房子正中间穿出去。
  for (const box of boxes) {
    const doorX = Math.round((box.x + box.width / 2) / cell);
    const doorY = Math.round((box.y + box.height / 2) / cell);

    blocked.delete(doorY * cols + doorX);

    // 门在左右边 → 门口那一行左右各留一格；门在上下边 → 那一列上下各留一格
    const minX = Math.floor((box.x - 0.52) / cell);
    const maxX = Math.ceil((box.x + box.width + 0.52) / cell);
    const minY = Math.floor((box.y - 0.52) / cell);
    const maxY = Math.ceil((box.y + box.height + 0.52) / cell);
    const leftGap = doorX - minX;
    const rightGap = maxX - doorX;
    const topGap = doorY - minY;
    const bottomGap = maxY - doorY;

    if (leftGap <= rightGap && leftGap <= topGap && leftGap <= bottomGap) {
      blocked.delete(doorY * cols + minX);
    } else if (rightGap <= topGap && rightGap <= bottomGap) {
      blocked.delete(doorY * cols + maxX);
    } else if (topGap <= bottomGap) {
      blocked.delete(minY * cols + doorX);
    } else {
      blocked.delete(maxY * cols + doorX);
    }
  }

  const key = (x: number, y: number) => y * cols + x;
  const toPoint = (x: number, y: number): MapPoint => ({
    x: Math.min(Math.max(x * cell, 0.3), gridWidth - 0.3),
    y: Math.min(Math.max(y * cell, 0.3), gridHeight - 0.3),
  });

  const startCell = {
    x: clamp(Math.round(start.x / cell), 0, cols - 1),
    y: clamp(Math.round(start.y / cell), 0, rows - 1),
  };
  const targetCell = {
    x: clamp(Math.round(target.x / cell), 0, cols - 1),
    y: clamp(Math.round(target.y / cell), 0, rows - 1),
  };

  const startIndex = key(startCell.x, startCell.y);
  const targetIndex = key(targetCell.x, targetCell.y);

  // 起终点常压在自己门口/路边（贴着建筑皮）→ 把「起终点各自朝对方
  // 跨一步」的那一格放开作为出门通道。escape 里放进 freeCells 的
  // 只可能是「没被 pad 占住」的邻格 —— 门里的那一两格 extra 由
  // blocked.delete 已经处理，不会穿到房身上去。
  const freeCells = new Set<number>();
  freeCells.add(startIndex);
  freeCells.add(targetIndex);
  blocked.delete(startIndex);
  blocked.delete(targetIndex);

  const escape = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
    const candidates: { x: number; y: number }[] = [];
    const seen = new Set<string>();
    const add = (x: number, y: number) => {
      const id = `${x}:${y}`;

      if (!seen.has(id)) {
        seen.add(id);
        candidates.push({ x, y });
      }
    };

    add(from.x + dx, from.y + dy);
    add(from.x - dx, from.y - dy);
    add(from.x + 1, from.y);
    add(from.x - 1, from.y);
    add(from.x, from.y + 1);
    add(from.x, from.y - 1);

    for (const candidate of candidates) {
      if (candidate.x < 0 || candidate.y < 0 || candidate.x >= cols || candidate.y >= rows) {
        continue;
      }

      const ck = key(candidate.x, candidate.y);

      // 没有被 pad 占住的才算「门外」；被占住的放了路就会穿房子。
      // 只加白名单，不动 blocked —— 中间路段照旧判定障碍。
      if (!blocked.has(ck) && !freeCells.has(ck)) {
        freeCells.add(ck);
      }
    }
  };

  escape(startCell, targetCell);
  escape(targetCell, startCell);

  // 兜底：起点或终点被 pad 完全围死（门正对邻栋）时，把四邻里
  // 没被占住的格子全放开，至少让路出得去，形状难看点但不穿房。
  // 但只在「真的出不去」时才兜 —— 平时放开会让路抄房子的近道。
  const rescue = (cell: { x: number; y: number }) => {
    const neighbours = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .filter(([dx, dy]) => cell.x + dx >= 0 && cell.y + dy >= 0 && cell.x + dx < cols && cell.y + dy < rows)
      .map(([dx, dy]) => key(cell.x + dx, cell.y + dy))
      .filter(ck => !blocked.has(ck));

    if (neighbours.length > 0) {
      return;
    }

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (cell.x + dx < 0 || cell.y + dy < 0 || cell.x + dx >= cols || cell.y + dy >= rows) {
        continue;
      }

      freeCells.add(key(cell.x + dx, cell.y + dy));
    }
  };

  rescue(startCell);
  rescue(targetCell);

  const heuristic = (x: number, y: number) => Math.hypot(x - targetCell.x, y - targetCell.y);
  const cameFrom = new Map<number, number>();
  const costSoFar = new Map<number, number>();
  const startKey = startIndex;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  costSoFar.set(startKey, 0);
  const open: { x: number; y: number; score: number; from: number }[] = [
    { x: startCell.x, y: startCell.y, score: heuristic(startCell.x, startCell.y), from: -1 },
  ];

  let guard = 0;
  let found: { x: number; y: number } | null = null;
  const visitedCells = new Set<number>();

  while (open.length && guard < 200000) {
    guard += 1;
    open.sort((a, b) => a.score - b.score);
    const current = open.shift()!;
    const currentKey = key(current.x, current.y);

    if (visitedCells.has(currentKey)) {
      continue;
    }

    visitedCells.add(currentKey);

    if (current.x === targetCell.x && current.y === targetCell.y) {
      found = current;
      break;
    }

    if ((costSoFar.get(currentKey) ?? Infinity) < current.score - heuristic(current.x, current.y)) {
      continue;
    }

    for (const [dx, dy] of dirs) {
      const nx = current.x + dx;
      const ny = current.y + dy;

      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) {
        continue;
      }

      const nKey = key(nx, ny);
      // 通行规则（只关心「目的格」，不关心当前格在哪）：
      // · 没被 pad 占住的格子 —— 路可以走；
      // · 起终点两格（门）—— 永远可走；
      // · freeCells 白名单里其余格（＝出门一步）—— 也可走，
      //   但只放开「起终点各一格」，数量极少，宁可形状难看也不穿房。
      if (blocked.has(nKey) && !freeCells.has(nKey)) {
        continue;
      }

      // 换向多花半步代价，出的线少走「奇怪的斜插」
      const turnPenalty =
        current.from === -1
          ? 0
          : dx !== current.x - (current.from % cols) || dy !== current.y - Math.floor(current.from / cols)
            ? 0.4
            : 0;
      const cost = (costSoFar.get(currentKey) ?? 0) + 1 + turnPenalty;
      const known = costSoFar.get(nKey);

      if (known === undefined || cost < known) {
        costSoFar.set(nKey, cost);
        cameFrom.set(nKey, currentKey);
        open.push({ x: nx, y: ny, score: cost + heuristic(nx, ny), from: currentKey });
      }
    }
  }

  if (!found) {
    return [toPoint(startCell.x, startCell.y), toPoint(targetCell.x, targetCell.y)];
  }

  const path: MapPoint[] = [];
  let walk: number | null = key(found.x, found.y);
  while (walk !== null && walk !== -1) {
    const y = Math.floor(walk / cols);
    const x = walk - y * cols;
    path.unshift(toPoint(x, y));
    walk = cameFrom.get(walk) ?? null;
  }

  return path;
}

/**
 * 去掉连续重复的点（寻路出来的四向折线里常出现原地踏步的重复点）。
 */
function dedupePoints(points: MapPoint[]): MapPoint[] {
  const result: MapPoint[] = [];

  for (const point of points) {
    const last = result[result.length - 1];

    if (!last || last.x !== point.x || last.y !== point.y) {
      result.push(point);
    }
  }

  return result;
}

/**
 * 取门口「朝外那一小步」的坐标：从门口沿所在边的法线退出一格多。
 *
 * 寻路的起点如果正压在门口（= 建筑皮的延长线上），pad 外扩会让起点
 * 四周全是障碍，路线只能横穿建筑。先退出来一步，再交给寻路。
 */
function outwardStep(item: MapFootprint, gridWidth: number, gridHeight: number): MapPoint | null {
  const 入口 = item.入口;
  const left = Math.abs(入口.x - item.x);
  const right = Math.abs(item.x + item.width - 入口.x);
  const top = Math.abs(入口.y - item.y);
  const bottom = Math.abs(item.y + item.height - 入口.y);
  const nearest = Math.min(left, right, top, bottom);
  // pad 是 0.52 格；出门步长 0.6 格，留出寻路净空。
  const 步长 = 0.6;

  if (nearest === left) {
    return { x: Math.max(0.4, 入口.x - 步长), y: 入口.y };
  }

  if (nearest === right) {
    return { x: Math.min(gridWidth - 0.4, 入口.x + 步长), y: 入口.y };
  }

  if (nearest === top) {
    return { x: 入口.x, y: Math.max(0.4, 入口.y - 步长) };
  }

  if (nearest === bottom) {
    return { x: 入口.x, y: Math.min(gridHeight - 0.4, 入口.y + 步长) };
  }

  return null;
}

/**
 * 主路：一条从地图一端贯穿到另一端的路，把各建筑的入口一段段绕行连起来。
 *
 * 野外层要的就是这个效果 —— 一条土路蜿蜒而过，两侧散着庙、亭、驿站。
 * 没有任何建筑时给一条四点折线，避免地图空得像张白纸。
 */
function buildMainRoad(footprints: MapFootprint[], gridWidth: number, gridHeight: number, name: string): MapRoad[] {
  if (footprints.length === 0) {
    const hash = stableHash(name);
    const baseY = gridHeight * 0.55;

    return [
      {
        id: 'road-main',
        name,
        kind: '小径',
        points: [
          { x: 0.6, y: baseY + ((((hash >> 3) % 12) - 6) / 24) * gridHeight },
          { x: gridWidth * 0.35, y: baseY + ((((hash >> 7) % 12) - 6) / 20) * gridHeight },
          { x: gridWidth * 0.68, y: baseY + ((((hash >> 11) % 12) - 6) / 20) * gridHeight },
          { x: gridWidth - 0.6, y: baseY + ((((hash >> 15) % 12) - 6) / 24) * gridHeight },
        ],
      },
    ];
  }

  // 建筑按 x 排，主路从最左端的门外出发，一段段绕建筑连到最右端的门外。
  // 每一段的起点都是「上一段的目标」，段与段之间天然接上；
  // 自己那栋不算障碍，其余全是 —— 路只能从旁人房子旁边绕。
  const ordered = [...footprints].sort((left, right) => left.入口.x - right.入口.x);
  const boxes = toBoxes(ordered);
  const head = outwardStep(ordered[0]!, gridWidth, gridHeight) ?? ordered[0]!.入口;
  const points: MapPoint[] = [head];
  const push = (leg: MapPoint[]) => {
    for (const point of leg) {
      const last = points[points.length - 1]!;

      if (point.x !== last.x || point.y !== last.y) {
        points.push(point);
      }
    }
  };

  ordered.forEach((item, index) => {
    const others = boxes.filter((_, boxIndex) => boxIndex !== index);
    const isLast = index === ordered.length - 1;

    push(routeAroundBoxes(points[points.length - 1]!, item.入口, others, gridWidth, gridHeight));

    // 末段从最后那栋的门外横穿到地图外沿 —— 此时全场都是障碍，
    // 也就不会压回任何一栋上。起点用「门外一步」而不是门口，
    // 否则这一段会被 pad 圈死在门口，只能横穿回去。
    if (isLast) {
      const outward = outwardStep(item, gridWidth, gridHeight);
      const from = outward ?? item.入口;

      push(routeAroundBoxes(from, { x: gridWidth - 0.6, y: from.y }, boxes, gridWidth, gridHeight));
    }
  });

  // 逐段校验：任何一段采样后压进建筑面，就整段重绕（从上一段的
  // 实际终点出发，全场建筑都算障碍），仍然穿房就把这一段丢掉。
  // 宁可断一小截，也不让主路穿房。
  const sealed: MapPoint[] = [points[0]!];

  points.forEach((point, index) => {
    if (index === 0) {
      return;
    }

    const from = sealed[sealed.length - 1]!;
    const attempt = dirtyLeg([from, point], boxes)
      ? routeAroundBoxes(from, point, boxes, gridWidth, gridHeight)
      : [from, point];

    if (dirtyLeg(attempt, boxes)) {
      return;
    }

    for (const candidate of attempt) {
      const last = sealed[sealed.length - 1]!;

      if (candidate.x !== last.x || candidate.y !== last.y) {
        sealed.push(candidate);
      }
    }
  });

  return [
    {
      id: 'road-main',
      name,
      kind: '主路',
      points: sealed,
    },
  ];
}

/** 一段折线采样后是否压进任意建筑面（含端点）——「穿房」判据。 */
function dirtyLeg(points: MapPoint[], boxes: MapBox[]): boolean {
  return boxes.some(box =>
    samplePoints(points).some(
      point => point.x > box.x && point.x < box.x + box.width && point.y > box.y && point.y < box.y + box.height,
    ),
  );
}

/**
 * 把一条折线按固定步长采样成点串（两端保留），供穿建筑校验用。
 */
function samplePoints(points: MapPoint[], step = 0.35): MapPoint[] {
  const result: MapPoint[] = [];

  if (points.length === 0) {
    return result;
  }

  if (points.length === 1) {
    return [points[0]!];
  }

  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    const slices = Math.max(1, Math.ceil(distance / step));

    for (let slice = 0; slice < slices; slice += 1) {
      const t = slice / slices;

      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }

  result.push(points[points.length - 1]!);

  return result;
}

/** 给非聚落层生成「接入路」：每栋建筑从门口绕行连到最近的一条路上。 */
function buildAccessRoads(
  footprints: MapFootprint[],
  roads: MapRoad[],
  gridWidth: number,
  gridHeight: number,
): MapRoad[] {
  if (roads.length === 0 || footprints.length === 0) {
    return [];
  }

  const result: MapRoad[] = [];
  const boxes = toBoxes(footprints);

  footprints.forEach((item, index) => {
    // 找离入口最近的路点
    let best: MapPoint | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const road of roads) {
      for (const point of road.points) {
        const distance = Math.hypot(point.x - item.入口.x, point.y - item.入口.y);

        if (distance < bestDistance) {
          bestDistance = distance;
          best = point;
        }
      }
    }

    // 门口就在路边，不用再画一截
    if (!best || bestDistance <= 1.2) {
      return;
    }

    // 自己不是障碍，其余建筑都是。起点用「门外一步」——
    // 否则这一段会被 pad 圈死在门口，只能横穿到路上去。
    const others = boxes.filter((_, boxIndex) => boxIndex !== index);
    const outward = outwardStep(item, gridWidth, gridHeight);
    const legStart = outward ?? item.入口;
    const leg = routeAroundBoxes(legStart, best, others, gridWidth, gridHeight);
    const points = dedupePoints(outward ? [item.入口, ...leg] : leg);

    // 接入路的中间点不许落在任何一栋建筑里（含自己那栋，只有门口
    // 两点允许贴）。真压上去了就整段丢弃 —— 宁可不画这条小径，
    // 也不能让它穿房。这是最后一道闸，前面所有寻路技巧的兜底。
    const hitsAny = boxes.some(other =>
      samplePoints(points).some(
        point =>
          point.x > other.x && point.x < other.x + other.width && point.y > other.y && point.y < other.y + other.height,
      ),
    );

    if (points.length < 3 || hitsAny) {
      return;
    }

    result.push({
      id: `road-access-${index}`,
      name: `${item.name}门口`,
      kind: '小径',
      points,
    });
  });

  return result;
}

/** 沿水流方向逐格推进，每半格一条候选通道。记录到达各通道的最低代价，允许提前绕开下游的障碍。 */
function riverCourse(length: number, span: number, boxes: MapBox[], seed: string): number[] {
  const bends = 5 + (stableHash(seed) % 4);
  const targets = Array.from({ length: bends + 1 }, (_, i) => {
    const offset = stableHash(`${i}:bend:${seed}`) / 0xffffffff - 0.5;
    return span / 2 + offset * Math.min(span * 0.8, length * 0.65);
  });
  let costs = new Float64Array(span * 2 + 1);
  const steps: Int16Array[] = [];

  for (let x = -2; x <= length + 2; x += 1) {
    const t = ((x + 2) * bends) / (length + 4);
    const i = Math.min(Math.floor(t), bends - 1);
    const target = targets[i]! + (targets[i + 1]! - targets[i]!) * (t - i);
    // 给后面的圆角平滑留出提前转弯的距离，避免河心切进地点拐角。
    const nearby = boxes.filter(box => x >= box.x - 2.5 && x <= box.x + box.width + 2.5);
    const previous = new Int16Array(costs.length);
    const next = new Float64Array(costs.length).fill(Infinity);

    for (let lane = 0; lane < costs.length; lane += 1) {
      const y = lane / 2;
      let gap = Math.min(y, span - y);
      for (const box of nearby) gap = Math.min(gap, Math.abs(y - box.cy) - box.height / 2);
      if (gap < 0.65) continue;

      const penalty = 0.08 * (y - target) ** 2 + 0.6 / (gap * gap);
      for (let from = Math.max(0, lane - 3); from <= Math.min(costs.length - 1, lane + 3); from += 1) {
        const cost = costs[from]! + penalty + 0.09 * (lane - from) ** 2;
        if (cost < next[lane]!) {
          next[lane] = cost;
          previous[lane] = from;
        }
      }
    }
    steps.push(previous);
    costs = next;
  }

  const best = Math.min(...costs);
  if (!Number.isFinite(best)) return [];
  let lane = costs.indexOf(best);
  const course = steps.reverse().map(step => {
    const y = lane / 2;
    lane = step[lane]!;
    return y;
  });
  return course.reverse();
}

/** 横、纵各找一条河谷。统一沿 x 推进，优先选穿过腹地、能容下宽浅河湾的方向。 */
function buildWater(gridWidth: number, gridHeight: number, seed: string, footprints: MapFootprint[]): MapPoint[][] {
  const boxes = toBoxes(footprints);
  const scale = Math.min(gridWidth, gridHeight);
  let best: MapPoint[] = [];
  let bestScore = -Infinity;

  for (const vertical of [false, true]) {
    const length = vertical ? gridHeight : gridWidth;
    const span = vertical ? gridWidth : gridHeight;
    const obstacles = vertical
      ? boxes.map(({ x, y, width, height, cx, cy }) => ({ x: y, y: x, width: height, height: width, cx: cy, cy: cx }))
      : boxes;
    const key = `${seed}:${vertical}`;
    let course = riverCourse(length, span, obstacles, key);
    if (!course.length) continue;

    // 先消去半格量化的台阶，再细分圆角。等距断面保持两岸顺序，弯道也不会翻折。
    for (let pass = 0; pass < 3; pass += 1) {
      course = course.map((y, i) => ((course[i - 1] ?? y) + 2 * y + (course[i + 1] ?? y)) / 4);
    }
    const line = course.flatMap((y, i) => [(3 * y + (course[i - 1] ?? y)) / 4, (3 * y + (course[i + 1] ?? y)) / 4]);
    const pool = length * (0.2 + (stableHash(`pool:${key}`) / 0xffffffff) * 0.6);
    const widths = line.map((y, i) => {
      const x = i / 2 - 2.25;
      const slope = (line[i + 1] ?? y) - (line[i - 1] ?? y);
      const bay = Math.exp(-(((x - pool) / (scale * 0.12)) ** 2));
      return scale * (0.021 * Math.hypot(1, slope) + 0.032 * bay);
    });

    // 每段的两个断面必须在障碍同侧。用整段最小净空限制两端半宽，给描边和平滑留余量。
    for (let i = 1; i < line.length; i += 1) {
      const x = i / 2 - 2.25;
      const low = Math.min(line[i - 1]!, line[i]!);
      const high = Math.max(line[i - 1]!, line[i]!);
      let gap = Math.min(low, span - high);
      for (const box of obstacles) {
        if (x < box.x - 0.3 || x - 0.5 > box.x + box.width + 0.3) continue;
        gap = Math.min(gap, Math.max(box.y - high, low - box.y - box.height));
      }
      widths[i - 1] = Math.min(widths[i - 1]!, gap - 0.3);
      widths[i] = Math.min(widths[i]!, gap - 0.3);
    }
    if (Math.min(...widths) < 0.14) continue;

    // 狭口前后逐渐收窄，避免河岸突然凹进去。
    for (let i = 1; i < widths.length; i += 1) widths[i] = Math.min(widths[i]!, widths[i - 1]! + 0.11);
    for (let i = widths.length - 2; i >= 0; i -= 1) widths[i] = Math.min(widths[i]!, widths[i + 1]! + 0.11);
    const score = line.reduce((sum, y, i) => sum + widths[i]! / scale - (y / span - 0.5) ** 2, 0) / line.length;
    if (score <= bestScore) continue;
    bestScore = score;
    const bank = (side: number) =>
      line.map((y, i) => {
        const x = i / 2 - 2.25;
        const edge = y + side * widths[i]!;
        return vertical ? { x: edge, y: x } : { x, y: edge };
      });
    best = [...bank(1), ...bank(-1).reverse()];
  }

  return best.length ? [best] : [];
}

/**
 * 人物落点：仅接收本层及画面中的地点。房间内的图钉留在房间里。
 *
 * 同一个面上可能站好几个人（一栋宅子里三个 NPC 很常见），所以先按命中的面分组，
 * 组内沿外圈按序号均匀铺开，避免全挤在门口一个点上。
 */
function layoutPeople(
  sources: MapPersonSource[],
  footprints: MapFootprint[],
  viewId: string,
  gridWidth: number,
  gridHeight: number,
): MapPerson[] {
  const byId = new Map(footprints.map(item => [item.id, item]));

  const visible = sources.filter(source => source.nodeId === viewId || byId.has(source.nodeId));
  const slotTotal = new Map<string, number>();
  const slotIndex = new Map<string, number>();

  for (const { nodeId } of visible) {
    slotTotal.set(nodeId, (slotTotal.get(nodeId) ?? 0) + 1);
  }

  return visible.map(source => {
    const footprint = byId.get(source.nodeId);
    const hash = stableHash(source.id || source.name);

    if (footprint) {
      const total = slotTotal.get(footprint.id) ?? 1;
      const order = slotIndex.get(footprint.id) ?? 0;
      slotIndex.set(footprint.id, order + 1);

      // 室外站在地标旁，室内避免跨过墙壁落入相邻房间。
      const room = footprint.层级 === '房间';
      const radius = room ? (total === 1 ? 0 : 0.23) : 0.36;
      const angle = total <= 1 ? ((hash % 360) / 180) * Math.PI : (order / total) * Math.PI * 2 + (hash % 8) / 8;

      return {
        id: source.id,
        name: source.name,
        x: clamp(
          footprint.x + footprint.width * (0.5 + Math.cos(angle) * radius),
          0.5,
          gridWidth - 0.5,
        ),
        y: clamp(
          footprint.y + footprint.height * (room ? 0.32 : 0.5 + Math.sin(angle) * radius),
          0.5,
          gridHeight - 0.5,
        ),
        isPlayer: source.isPlayer,
        isCurrent: source.isPresent,
        nodeId: footprint.id,
      };
    }

    // 存档只定位到本层，没有更具体的子地点。
    if (source.isPlayer) {
      return {
        id: source.id,
        name: source.name,
        x: gridWidth / 2,
        y: gridHeight / 2,
        isPlayer: true,
        isCurrent: true,
        nodeId: null,
      };
    }

    return {
      id: source.id,
      name: source.name,
      x: 1.5 + (((hash >>> 2) % 900) / 1000) * (gridWidth - 3),
      y: 1.5 + (((hash >>> 12) % 900) / 1000) * (gridHeight - 3),
      isPlayer: false,
      isCurrent: source.isPresent,
      nodeId: null,
    };
  });
}

/**
 * 兜底摆位：当前这层没有下级可画时，把它自己画成正中一个方块。
 *
 * 剧情不是定死的，最内层（房间）本来就没有下级 —— 与其留一张空网格，
 * 不如把「玩家现在就在这里面」这件事本身画出来。
 */
function buildSelfFootprint(node: MapTreeNode, gridWidth: number, gridHeight: number, isCurrent: boolean): MapFootprint {
  const width = Math.min(gridWidth * 0.42, 12);
  const height = Math.min(gridHeight * 0.42, 9);
  const x = (gridWidth - width) / 2;
  const y = (gridHeight - height) / 2;

  return {
    id: node.id,
    name: node.名称,
    层级: node.层级,
    描述: node.描述,
    x,
    y,
    width,
    height,
    入口: { x: x + width / 2, y: y + height },
    isCurrent,
  };
}

/**
 * 组装一层地图场景。
 *
 * `currentNode` 是当前所在的地点；画的是它的子节点。`currentNodeId` 用于高亮
 * 「玩家现在就在这一栋里面」。树里没有当前节点时，退化成画根节点的子节点。
 */
export function buildMapScene(input: {
  currentNode: MapTreeNode | null;
  currentNodeId: string | null;
  people: MapPersonSource[];
}): MapScene {
  const { currentNode } = input;
  const children = currentNode?.子节点 ?? [];

  if (!currentNode) {
    // 整棵树都还没有（第一次打开、还没跑过回忆解析）：画空网格，不放人，
    // 免得人物名正好压在空态提示文字上。
    const grid = MAP_LEVEL_GRID['城市'];

    return {
      grid: { width: grid.width, height: grid.height },
      footprints: [],
      roads: [],
      people: [],
      water: [],
      isEmpty: true,
      isSelfView: false,
    };
  }

  if (children.length === 0) {
    // 这一层没有下级可画（最内层的房间是常态）：把它自己画成正中一个方块，
    // 人落在这个方块周围，而不是留一张空网格。
    const grid = MAP_LEVEL_GRID[currentNode.层级];
    const self = buildSelfFootprint(currentNode, grid.width, grid.height, currentNode.id === input.currentNodeId);

    return {
      grid: { width: grid.width, height: grid.height },
      footprints: [self],
      roads: [],
      people: layoutPeople(input.people, [self], currentNode.id, grid.width, grid.height),
      water: [],
      isEmpty: false,
      isSelfView: true,
    };
  }

  const grid = MAP_LEVEL_GRID[currentNode.层级];
  const childLevel = children.find(node => node.层级 !== '房间')?.层级 ?? '房间';
  const indoors = childLevel === '房间' || currentNode.层级 === '建筑' || currentNode.层级 === '房间';
  const wilderness = isWildernessLevel(currentNode.名称, currentNode.层级);

  const footprints = layoutFootprints(children, grid.width, grid.height, input.currentNodeId, childLevel);

  const roads: MapRoad[] = [];

  if (indoors) {
    // 建筑内部：一间房挨着一间房，没有路
  } else if (childLevel === '建筑' || childLevel === '街区') {
    roads.push(...buildSettlementRoads(footprints, grid.width, grid.height));
  } else {
    roads.push(...buildMainRoad(footprints, grid.width, grid.height, wilderness ? '通行主路' : '主路'));
  }

  roads.push(...buildAccessRoads(footprints, roads, grid.width, grid.height));

  const riverside = /[江河溪湖湾滨港渡渠]|水乡|码头/;
  const hasRiver =
    !indoors &&
    (currentNode.层级 === '世界' ||
      currentNode.层级 === '区域' ||
      wilderness ||
      riverside.test(currentNode.名称) ||
      children.some(node => riverside.test(node.名称)));

  return {
    grid: { width: grid.width, height: grid.height },
    footprints,
    roads,
    people: layoutPeople(input.people, footprints, currentNode.id, grid.width, grid.height),
    water: hasRiver ? buildWater(grid.width, grid.height, currentNode.id, footprints) : [],
    isEmpty: false,
    isSelfView: false,
  };
}

/** 六档层级的中文说明，界面上用来提示「这一层放的是什么」。 */
export const MAP_LEVEL_HINTS: Record<MapLevel, string> = {
  世界: '整个世界',
  区域: '大范围地理单元',
  城市: '聚居地或据点',
  街区: '城市内的片区',
  建筑: '可进入的建筑或地标',
  房间: '建筑内部的空间',
};

/** 当前层级的下一层是什么；到房间就没有下一层了。 */
export function getNextMapLevel(level: MapLevel): MapLevel | null {
  const depth = MAP_LEVEL_DEPTH[level];
  const next = depth + 1;
  const levels: MapLevel[] = ['世界', '区域', '城市', '街区', '建筑', '房间'];

  return levels[next] ?? null;
}

export { EMPTY_POINT };
