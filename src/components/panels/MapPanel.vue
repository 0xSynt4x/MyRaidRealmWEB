<template>
  <div class="map-panel">
    <!-- 地点规模与回忆解析 -->
    <section class="map-toolbar">
      <div class="map-stat">
        <i class="ti ti-map-pin"></i>
        <span class="map-stat-num">{{ mapStore.nodeCount }}</span>
        <span class="map-stat-label">{{ t('map.nodeUnit') }}</span>
      </div>
      <div class="map-stat">
        <i class="ti ti-clock"></i>
        <span class="map-stat-label">{{ updatedAtText }}</span>
      </div>
      <button class="map-refresh" :disabled="refreshDisabled" @click="handleRefresh">
        <i :class="mapStore.isUpdating ? 'ti ti-loader-2 map-spin' : 'ti ti-refresh'"></i>
        <span>{{ mapStore.isUpdating ? t('map.refreshing') : t('map.refresh') }}</span>
      </button>
    </section>

    <p v-if="mapStore.lastError" class="map-error">
      <i class="ti ti-alert-triangle"></i>
      {{ mapStore.lastError }}
    </p>

    <!-- 面包屑：从根到当前查看层 -->
    <section v-if="breadcrumb.length" class="map-crumb">
      <template v-for="(node, index) in breadcrumb" :key="node.id">
        <button :class="['map-crumb-item', { active: node.id === viewNode?.id }]" @click="openNode(node.id)">
          {{ node.名称 }}
        </button>
        <i v-if="index < breadcrumb.length - 1" class="ti ti-chevron-right map-crumb-sep"></i>
      </template>
    </section>

    <section class="map-atlas">
      <div v-if="scene.isEmpty" class="map-empty">
        <i class="ti ti-map-pin"></i>
        <p>{{ t('map.empty') }}</p>
        <p class="map-empty-hint">{{ t('map.emptyHint') }}</p>
      </div>
      <template v-else>
        <div
          ref="viewport"
          class="map-stage"
          :class="{ 'can-pan': zoom > 1 }"
          :style="{ aspectRatio: `${scene.grid.width} / ${scene.grid.height}` }"
          :aria-label="viewNode?.名称"
          role="group"
          @wheel="handleWheel"
          @pointerdown="handlePointerDown"
          @pointermove="handlePointerMove"
          @pointerup="handlePointerUp"
          @pointercancel="handlePointerUp"
          @lostpointercapture="handlePointerUp"
          @click.capture="guardDragClick"
        >
          <div class="map-plane" :style="planeStyle">
            <canvas ref="canvas" aria-hidden="true"></canvas>
            <button
              v-for="place in places"
              :key="place.item.id"
              class="map-fp-group"
              :class="{ current: place.item.isCurrent, selected: place.item.id === selectedId }"
              :style="place.style"
              :title="`${place.item.name} · ${t(levelLabelKey(place.item.层级))}`"
              :aria-label="place.item.name"
              @focus="revealOnFocus($event, place.item)"
              @click="enterOrSelect(place.item.id)"
            >
              <span v-if="showLabels" ref="labelElements" class="map-fp-label" :data-label="`place:${place.item.id}`" :style="place.label">
                {{ place.item.name }}
              </span>
            </button>
            <div
              v-for="pin in pins"
              :key="pin.person.id"
              class="map-person-group"
              :class="{ player: pin.person.isPlayer }"
              :style="pin.style"
            >
              <i class="map-person-pin"></i>
              <span v-if="showLabels" ref="labelElements" class="map-person-label" :data-label="`person:${pin.person.id}`" :style="pin.label">
                {{ pin.person.name }}
              </span>
            </div>
          </div>
          <svg v-if="!indoors" class="map-compass" viewBox="-28 -34 56 62" aria-hidden="true">
            <circle r="20" fill="var(--ui-map-plate)" stroke="currentColor" />
            <circle r="16.5" stroke="currentColor" fill="none" stroke-dasharray="0.9 2.34" stroke-width="3" />
            <path d="M-12 -12 0 -4 12 -12 4 0 12 12 0 4 -12 12 -4 0Z" fill="currentColor" opacity=".58" />
            <g v-for="angle in 4" :key="angle" :transform="`rotate(${angle * 90})`">
              <path d="M0 -24 4 -4 0 0 -4 -4Z" fill="var(--ui-on-scrim)" stroke="var(--ui-map-plate)" />
              <path d="M0 -24 4 -4 0 0Z" fill="currentColor" />
            </g>
            <circle r="2.5" fill="currentColor" />
            <text y="-24" text-anchor="middle" fill="var(--ui-on-scrim)">N</text>
          </svg>
        </div>
        <div class="map-bar">
          <div class="map-legend">
            <span class="map-legend-item"><i class="map-dot player"></i>{{ t('map.legendPlayer') }}</span>
            <span class="map-legend-item"><i class="map-dot npc"></i>{{ t('map.legendNpc') }}</span>
            <span class="map-legend-item"><i class="map-dot building"></i>{{ t('map.legendBuilding') }}</span>
            <span v-if="scene.roads.length" class="map-legend-item"><i class="map-dot road"></i>{{ t('map.legendRoad') }}</span>
          </div>
          <div class="map-zoom-bar">
            <button class="map-zoom-btn map-label-toggle" :title="t('map.labels')" :aria-label="t('map.labels')" :aria-pressed="showLabels" @click="showLabels = !showLabels">
              <i class="ti ti-map-pin"></i>
            </button>
            <button class="map-zoom-btn" :aria-label="t('map.zoomOut')" :disabled="zoom <= 1" @click="stepZoom(-ZOOM_STEP)">
              <i class="ti ti-minus"></i>
            </button>
            <button class="map-zoom-text" :title="t('map.resetView')" :aria-label="t('map.resetView')" @click="resetView">{{ Math.round(zoom * 100) }}%</button>
            <button class="map-zoom-btn" :aria-label="t('map.zoomIn')" :disabled="zoom >= MAX_ZOOM" @click="stepZoom(ZOOM_STEP)">
              <i class="ti ti-plus"></i>
            </button>
          </div>
        </div>
      </template>
    </section>
    <p v-if="scene.isSelfView" class="map-empty-hint">{{ t('map.emptyChildren') }}</p>

    <!-- 下一级入口 -->
    <section v-if="viewNode && viewNode.子节点.length" class="map-next">
      <span class="map-next-label">{{
        t('map.nextLevel', { level: t(levelLabelKey(viewNode.子节点[0]!.层级)) })
      }}</span>
      <div class="map-next-list">
        <button
          v-for="child in viewNode.子节点"
          :key="child.id"
          :class="['map-chip', { active: child.id === selectedId }]"
          @click="openNode(child.id)"
        >
          {{ child.名称 }}
        </button>
      </div>
    </section>

    <!-- 选中详情 -->
    <section class="map-card">
      <div class="map-card-head">
        <i class="ti ti-info-circle"></i>
        <span>{{ t('map.detail') }}</span>
      </div>
      <template v-if="selectedNode">
        <div class="map-detail-title">
          <span class="map-detail-name">{{ selectedNode.名称 }}</span>
          <span class="map-level-tag">{{ t(levelLabelKey(selectedNode.层级)) }}</span>
        </div>
        <p class="map-detail-desc">{{ selectedNode.描述 || t('map.noDescription') }}</p>
        <p class="map-detail-hint">{{ MAP_LEVEL_HINTS[selectedNode.层级] }}</p>
        <div class="map-detail-actions">
          <button v-if="selectedNode.子节点.length" class="map-detail-btn" @click="viewNodeId = selectedNode.id">
            <i class="ti ti-external-link"></i>{{ t('map.enter') }}
          </button>
          <span class="map-detail-meta">{{ t('map.childCount', { count: selectedNode.子节点.length }) }}</span>
        </div>
      </template>
      <p v-else class="map-detail-empty">{{ t('map.noSelection') }}</p>
    </section>

    <section class="map-auto">
      <div class="map-auto-row">
        <span class="map-auto-label">{{ t('map.autoUpdate') }}</span>
        <label class="toggle-switch">
          <input v-model="settingsStore.mapAutoUpdateEnabled" type="checkbox" :aria-label="t('map.autoUpdate')" />
          <span class="toggle-track"></span>
        </label>
        <span class="map-auto-hint">
          {{ settingsStore.mapAutoUpdateEnabled ? t('map.autoUpdateOn') : t('map.autoUpdateOff') }}
        </span>
      </div>
      <div v-if="settingsStore.mapAutoUpdateEnabled" class="map-auto-row">
        <span class="map-auto-label">{{ t('map.interval') }}</span>
        <input
          :value="settingsStore.mapUpdateInterval"
          class="map-number" :aria-label="t('map.interval')"
          type="number"
          :min="MAP_UPDATE_INTERVAL_MIN"
          :max="MAP_UPDATE_INTERVAL_MAX"
          step="1"
          @change="handleIntervalChange"
        />
        <span class="map-auto-hint">{{ t('map.intervalHint', { count: settingsStore.mapUpdateInterval }) }}</span>
      </div>
      <div v-if="settingsStore.mapAutoUpdateEnabled" class="map-auto-row">
        <span class="map-auto-label">{{ t('map.progress') }}</span>
        <span class="map-auto-hint">{{
          t('map.progressHint', { current: mapStore.bodyTurnCount, total: settingsStore.mapUpdateInterval })
        }}</span>
      </div>
    </section>

    <!-- 地点索引 -->
    <section class="map-card">
      <div class="map-card-head clickable" @click="indexExpanded = !indexExpanded">
        <i class="ti ti-list"></i>
        <span>{{ t('map.index') }}</span>
        <i :class="['ti', indexExpanded ? 'ti-chevron-up' : 'ti-chevron-down', 'map-card-arrow']"></i>
      </div>
      <div v-if="indexExpanded" class="map-index">
        <button
          v-for="item in indexItems"
          :key="item.node.id"
          :class="['map-index-item', { active: item.node.id === selectedId, current: item.node.id === playerNodeId }]"
          :style="{ paddingLeft: `${6 + item.depth * 12}px` }"
          @click="openNode(item.node.id)"
        >
          <i :class="['ti', levelIcon(item.node.层级)]"></i>
          <span class="map-index-name">{{ item.node.名称 }}</span>
          <i v-if="item.node.id === playerNodeId" class="ti ti-map-pin map-index-here"></i>
        </button>
        <p v-if="!indexItems.length" class="map-detail-empty">{{ t('map.empty') }}</p>
      </div>
    </section>

    <!-- 解析日志 -->
    <section v-if="mapStore.lastRawReply" class="map-card">
      <div class="map-card-head clickable" @click="logExpanded = !logExpanded">
        <i class="ti ti-file-text"></i>
        <span>{{ t('map.log') }}</span>
        <i :class="['ti', logExpanded ? 'ti-chevron-up' : 'ti-chevron-down', 'map-card-arrow']"></i>
      </div>
      <pre v-if="logExpanded" class="map-log">{{ mapStore.lastRawReply }}</pre>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useElementSize, useResizeObserver } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { useMessageActions } from '../../composables/useMessageActions';
import { useI18n } from '../../i18n';
import { useMapStore } from '../../stores/map';
import { useMessagesStore } from '../../stores/messages';
import {
  DEFAULT_MAP_UPDATE_INTERVAL,
  MAP_UPDATE_INTERVAL_MAX,
  MAP_UPDATE_INTERVAL_MIN,
  useSettingsStore,
} from '../../stores/settings';
import { useStatDataStore } from '../../stores/statData';
import { drawMapInteriors } from '../../utils/mapInteriors';
import { buildMapScene, MAP_LEVEL_HINTS, type MapFootprint, type MapPersonSource } from '../../utils/mapLayout';
import { drawMapSettlements, type LandmarkBounds } from '../../utils/mapSettlements';
import { drawMapTerrain } from '../../utils/mapTerrain';
import { drawMapWaterways } from '../../utils/mapWaterways';
import {
  findMapNodeByName,
  getMapBreadcrumb,
  stableHash,
  type MapLevel,
  type MapTreeNode,
} from '../../utils/mapLocationTree';

const mapStore = useMapStore();
const settingsStore = useSettingsStore();
const statDataStore = useStatDataStore();
const messagesStore = useMessagesStore();
const messageActions = useMessageActions();
const { t } = useI18n();
const { data } = storeToRefs(statDataStore);
const { isStandaloneGenerationLocked } = storeToRefs(messagesStore);

// 地图数据只由前端维护，进面板时从会话读一次
onMounted(() => {
  mapStore.initFromSession();
});

const ZOOM_STEP = 0.5;
const MAX_ZOOM = 6;

const zoom = ref(1);
const panX = ref(0);
const panY = ref(0);
const canvas = ref<HTMLCanvasElement | null>(null);
const viewport = ref<HTMLElement | null>(null);
const { width: viewportWidth } = useElementSize(viewport);
const showLabels = ref(true);
const selectedId = ref<string | null>(null);
const viewNodeId = ref<string | null>(null);
const indexExpanded = ref(true);
const logExpanded = ref(false);

const tree = computed(() => mapStore.tree);

/** 玩家当前所在地点：拿存档里的位置文本去树里找 */
const playerNodeId = computed(() => {
  const positionText = data.value.世界?.空间定位?.当前位置 || '';
  const node = findMapNodeByName(tree.value, positionText);
  return node?.id ?? null;
});

/**
 * 默认打开的层：玩家所在地点。
 *
 * 玩家常常站在最内层（某个房间），那里本来就没有下级可画 —— 这时往上退一层，
 * 画出「他所在的那栋建筑里有哪些房间」，他自己那一间仍然高亮。
 * 一路退到顶都没有可画的下级时，就停回玩家所在地点（面板会把该地点本身画出来）。
 */
const defaultViewNodeId = computed(() => {
  const startId = playerNodeId.value ?? tree.value.根?.id ?? null;
  if (!startId) {
    return null;
  }

  let node = tree.value.节点映射.get(startId) ?? null;
  while (node && node.子节点.length === 0 && node.父级) {
    const parent = tree.value.节点映射.get(node.父级) ?? null;
    if (!parent) {
      break;
    }
    node = parent;
  }

  return node?.id ?? startId;
});

/** 当前查看的层：显式点过的层优先，否则按默认规则 */
const effectiveViewNodeId = computed(() => {
  if (viewNodeId.value && tree.value.节点映射.has(viewNodeId.value)) {
    return viewNodeId.value;
  }
  return defaultViewNodeId.value;
});

const viewNode = computed<MapTreeNode | null>(() => {
  const id = effectiveViewNodeId.value;
  return id ? (tree.value.节点映射.get(id) ?? null) : null;
});

const selectedNode = computed<MapTreeNode | null>(() => {
  const id = selectedId.value;
  if (id) {
    const node = tree.value.节点映射.get(id);
    if (node) {
      return node;
    }
  }
  return viewNode.value;
});

const breadcrumb = computed(() => {
  const id = effectiveViewNodeId.value;
  return id ? getMapBreadcrumb(tree.value, id) : [];
});

/** 浏览上级地图时只标出通往玩家的那一处入口，不向未知的下级推测位置。 */
const playerAnchorId = computed(() => {
  if (!playerNodeId.value || !viewNode.value) return null;
  const path = getMapBreadcrumb(tree.value, playerNodeId.value);
  const index = path.findIndex(node => node.id === viewNode.value?.id);
  if (index < 0) return null;
  return path[index + 1]?.id ?? playerNodeId.value;
});

const visiblePeople = computed<MapPersonSource[]>(() => {
  const list: MapPersonSource[] = [];
  const view = viewNode.value;
  if (!view) return list;

  if (playerAnchorId.value) {
    list.push({
      id: 'player-current',
      name: data.value.玩家?.姓名 || t('map.legendPlayer'),
      nodeId: playerAnchorId.value,
      isPlayer: true,
      isPresent: true,
    });
  }

  const archives = data.value.人物档案 ?? {};

  for (const [id, npc] of Object.entries(archives)) {
    const location = findMapNodeByName(tree.value, npc.个人信息?.当前位置 || '');
    if (!location || (location.id !== view.id && location.父级 !== view.id)) continue;
    list.push({
      id,
      name: npc.姓名 || id,
      nodeId: location.id,
      isPlayer: false,
      isPresent: false,
    });
  }

  return list;
});

const scene = computed(() =>
  buildMapScene({
    currentNode: viewNode.value,
    currentNodeId: playerAnchorId.value,
    people: visiblePeople.value,
  }),
);

const indoors = computed(() => {
  const level = viewNode.value?.层级;
  return level === '房间' || level === '建筑' || scene.value.footprints.every(item => item.层级 === '房间');
});

// 只用影响画面的地点信息做失效判断。刷新同一份地点、移动人物以及拖动视角都复用底图。
const artworkKey = computed(() => {
  const node = viewNode.value;
  if (!node) return '';
  return JSON.stringify([node.id, node.层级, scene.value.footprints.map(item => [item.id, item.层级, item.描述])]);
});

const landmarks = shallowRef(new Map<string, LandmarkBounds>());
watch([canvas, artworkKey], () => {
  const surface = canvas.value;
  const node = viewNode.value;
  if (!surface || !node) return;
  const map = scene.value;
  const { width, height } = map.grid;
  const scale = Math.ceil(Math.min(1920, Math.max(1280, surface.clientWidth * 2.5)) / width);
  surface.width = Math.round(width * scale);
  surface.height = Math.round(height * scale);
  const ctx = surface.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);
  if (indoors.value) {
    landmarks.value = new Map();
    drawMapInteriors(ctx, map);
    return;
  }
  const seed = stableHash(node.id);
  drawMapTerrain(ctx, map, seed, node.层级);
  drawMapWaterways(ctx, map, seed);
  landmarks.value = drawMapSettlements(ctx, map);
}, { flush: 'post' });

const percent = (ratio: number) => `${ratio * 100}%`;
const planeStyle = computed(() => ({
  width: percent(zoom.value), height: percent(zoom.value),
  left: percent(-panX.value), top: percent(-panY.value),
  '--label-limit': `${viewportWidth.value * 0.6}px`,
}));

// 标签由正文撑开。字体、字号或折行变化时统一测量，平移和缩放只读缓存。
const labelElements = ref<HTMLElement[]>([]);
const labelSizes = shallowRef(new Map<string, { width: number; height: number }>());
useResizeObserver(labelElements, () => {
  labelSizes.value = new Map(labelElements.value.map(el => [
    el.dataset.label!, { width: el.offsetWidth, height: el.offsetHeight },
  ]));
}, { box: 'border-box' });

// 以屏幕像素安放文字。按优先级依次尝试下沿、上沿和内部，窄屏或密集地点让出重叠的字。
const annotations = computed(() => {
  const { grid, footprints, people } = scene.value;
  const width = viewportWidth.value;
  const height = width * grid.height / grid.width;
  const scale = width * zoom.value / grid.width;
  const screenX = (x: number) => x * scale - panX.value * width;
  const screenY = (y: number) => y * scale - panY.value * height;
  // 图钉旋转 45°，占用的是对角线宽度。室外主体也留空，避免人名盖住屋顶。
  const used = people.map(person => {
    const side = person.isPlayer ? 15 : 12;
    const radius = Math.ceil(side / Math.SQRT2);
    return { x: screenX(person.x), y: screenY(person.y) - side * 0.65, halfWidth: radius, halfHeight: radius };
  });
  const buildings = new Map<string, typeof used[number]>();
  for (const item of footprints) {
    const bounds = landmarks.value.get(item.id);
    if (!bounds) continue;
    const box = {
      x: screenX(item.x + (item.width + bounds.left + bounds.right) / 2),
      y: screenY(item.y + (item.height + bounds.top + bounds.bottom) / 2),
      halfWidth: (bounds.right - bounds.left) * scale / 2,
      halfHeight: (bounds.bottom - bounds.top) * scale / 2,
    };
    buildings.set(item.id, box);
    used.push(box);
  }
  function label(key: string, mapX: number, mapY: number, place?: MapFootprint) {
    const size = labelSizes.value.get(key);
    const x = screenX(mapX);
    const y = screenY(mapY);
    if (!size || x < 0 || x > width || y < 0 || y > height) return { visibility: 'hidden' as const };
    const halfWidth = size.width / 2 + 1;
    const halfHeight = size.height / 2 + 1;
    const clampX = (cx: number) => Math.min(width - halfWidth, Math.max(halfWidth, cx));
    const clampY = (cy: number) => Math.min(height - halfHeight, Math.max(halfHeight, cy));
    // 室外优先贴墙脚或屋顶，间隙按屏幕像素计算。两端都挤时再沿侧边寻找空位。
    const mark = place ? buildings.get(place.id) : undefined;
    const candidates: [number, number][] = [];
    if (place && !mark) {
      const inset = Math.max(0, place.height * scale / 2 - halfHeight - 2);
      for (const dy of [inset, -inset, 0]) candidates.push([x, y + dy]);
    } else {
      const anchor = mark ?? { x, y: y - 9, halfWidth: 11, halfHeight: 11 };
      const dx = anchor.halfWidth + halfWidth + 2;
      const dy = anchor.halfHeight + halfHeight + 2;
      const first = place ? dy : -dy;
      for (const shift of [0, -halfWidth * 0.6, halfWidth * 0.6]) {
        candidates.push([anchor.x + shift, anchor.y + first], [anchor.x + shift, anchor.y - first]);
      }
      for (const shift of [0, -halfHeight, halfHeight, -dy, dy]) {
        candidates.push([anchor.x - dx, anchor.y + shift], [anchor.x + dx, anchor.y + shift]);
      }
      // 图钉靠近屋顶或边界时，沿相邻障碍的四边再让一步，优先最近的空位。
      if (!candidates.some(fits)) {
        const nearby: [number, number][] = [];
        for (const other of used) {
          const gapX = other.halfWidth + halfWidth + 1;
          const gapY = other.halfHeight + halfHeight + 1;
          if (Math.abs(other.x - anchor.x) > gapX + dx || Math.abs(other.y - anchor.y) > gapY + dy) continue;
          for (const side of [-1, 1]) {
            const edgeX = other.x + side * gapX;
            const edgeY = other.y + side * gapY;
            nearby.push([edgeX, anchor.y], [anchor.x, edgeY], [edgeX, anchor.y + dy], [edgeX, anchor.y - dy],
              [anchor.x - dx, edgeY], [anchor.x + dx, edgeY]);
          }
        }
        const distance = ([px, py]: [number, number]) => Math.hypot(px - anchor.x, py - anchor.y);
        candidates.length = 0;
        candidates.push(...nearby.filter(point => distance(point) < Math.hypot(dx, dy) + 24).sort((a, b) => distance(a) - distance(b)));
      }
    }
    function fits([px, py]: [number, number]) {
      const cx = clampX(px);
      const cy = clampY(py);
      return !used.some(other => Math.abs(cy - other.y) < halfHeight + other.halfHeight &&
        Math.abs(cx - other.x) < halfWidth + other.halfWidth);
    }
    const spot = candidates.find(fits);
    if (spot) {
      const [px, py] = spot;
      const cx = clampX(px);
      const cy = clampY(py);
      used.push({ x: cx, y: cy, halfWidth, halfHeight });
      return { marginLeft: `${cx - x}px`, marginTop: `${cy - y}px` };
    }
    // 密集时保留悬停、选中和键盘聚焦的显示位置。
    return {
      marginLeft: `${clampX(x) - x}px`, marginTop: `${clampY(y) - y}px`,
      '--label-visibility': 'hidden',
    };
  }
  const position = (x: number, y: number) => ({ left: percent(x / grid.width), top: percent(y / grid.height) });
  const places = footprints.map(item => ({
    item,
    style: { ...position(item.x, item.y), width: percent(item.width / grid.width), height: percent(item.height / grid.height) },
    label: label(`place:${item.id}`, item.x + item.width / 2, item.y + item.height / 2, item),
  }));
  const pins = people.map(person => ({
    person,
    style: position(person.x, person.y),
    label: label(`person:${person.id}`, person.x, person.y),
  }));
  return { places, pins };
});
const places = computed(() => annotations.value.places);
const pins = computed(() => annotations.value.pins);

/** 地点索引：把树拍平成一列，用缩进表示层级 */
const indexItems = computed(() => {
  const out: { node: MapTreeNode; depth: number }[] = [];

  const walk = (node: MapTreeNode) => {
    out.push({ node, depth: node.深度 });
    for (const child of node.子节点) {
      walk(child);
    }
  };

  if (tree.value.根) {
    walk(tree.value.根);
  }

  return out;
});

const refreshDisabled = computed(() => mapStore.isUpdating || isStandaloneGenerationLocked.value);

const updatedAtText = computed(() => {
  if (!mapStore.updatedAt) {
    return t('map.neverUpdated');
  }

  const date = new Date(mapStore.updatedAt);

  if (Number.isNaN(date.getTime())) {
    return t('map.neverUpdated');
  }

  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');

  return `${month}/${day} ${hour}:${minute}`;
});

function levelLabelKey(level: MapLevel): string {
  return `map.level.${level}`;
}

function levelIcon(level: MapLevel): string {
  // 只用在 tabler-inline.css 的 188 个子集里真实存在的图标。子集没有
  // map / home / road / door / compass / route 这些，硬写 className 只会
  // 渲染成空白方框（侧边栏那个「地图」图标不显示就是这么来的）。
  if (level === '世界') return 'ti ti-world';
  if (level === '区域') return 'ti ti-tower';
  if (level === '城市') return 'ti ti-building';
  if (level === '街区') return 'ti ti-stack';
  if (level === '建筑') return 'ti ti-building-bank';
  return 'ti ti-door-enter';
}

/** 面包屑和索引可以直接进入任意一层，包括单个房间。 */
function openNode(nodeId: string) {
  selectedId.value = nodeId;
  viewNodeId.value = nodeId;
  resetView();
}

/** 地图上点击末级地点时先在原图上选中，便于对照详情。 */
function enterOrSelect(nodeId: string) {
  const node = tree.value.节点映射.get(nodeId);

  if (node?.子节点.length) {
    openNode(nodeId);
    return;
  }

  selectedId.value = nodeId;
}

// 位移单位为视口宽/高，画布与点击区域共用这一个平面。
function panTo(x: number, y: number) {
  const limit = zoom.value - 1;
  panX.value = Math.min(limit, Math.max(0, x));
  panY.value = Math.min(limit, Math.max(0, y));
}

function resetView() {
  zoom.value = 1;
  panTo(0, 0);
}

function stepZoom(delta: number, x = 0.5, y = 0.5) {
  const before = zoom.value;
  zoom.value = Math.min(MAX_ZOOM, Math.max(1, before + delta));
  const ratio = zoom.value / before;
  panTo((panX.value + x) * ratio - x, (panY.value + y) * ratio - y);
}

function handleWheel(event: WheelEvent) {
  const rect = viewport.value?.getBoundingClientRect();
  if (!rect || !event.deltaY) return;
  const delta = event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
  if ((delta < 0 && zoom.value === 1) || (delta > 0 && zoom.value === MAX_ZOOM)) return;
  event.preventDefault();
  stepZoom(delta, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
}

function revealOnFocus(event: FocusEvent, item: MapFootprint) {
  if (zoom.value === 1 || !(event.target as HTMLElement).matches(':focus-visible')) return;
  const { width, height } = scene.value.grid;
  panTo((item.x + item.width / 2) * zoom.value / width - 0.5, (item.y + item.height / 2) * zoom.value / height - 0.5);
}

let drag: { id: number; x: number; y: number; panX: number; panY: number } | null = null;
let moved = false;

function handlePointerDown(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return;
  moved = false;
  if (zoom.value <= 1) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, panX: panX.value, panY: panY.value };
  // 让点击留在原来的地点按钮上，拖出视口后仍能收到松手事件。
  (event.target as Element).setPointerCapture(event.pointerId);
}

function handlePointerMove(event: PointerEvent) {
  if (drag?.id !== event.pointerId || !viewport.value) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!moved && Math.hypot(dx, dy) < 4) return;
  moved = true;
  panTo(drag.panX - dx / viewport.value.clientWidth, drag.panY - dy / viewport.value.clientHeight);
}

function handlePointerUp(event: PointerEvent) {
  if (drag?.id === event.pointerId) drag = null;
}

function guardDragClick(event: MouseEvent) {
  if (moved && event.detail) event.stopPropagation();
}

function handleIntervalChange(event: Event) {
  const raw = Number((event.target as HTMLInputElement).value);
  const value = Number.isFinite(raw) ? Math.round(raw) : DEFAULT_MAP_UPDATE_INTERVAL;
  const clamped = Math.min(MAP_UPDATE_INTERVAL_MAX, Math.max(MAP_UPDATE_INTERVAL_MIN, value));

  settingsStore.mapUpdateInterval = clamped;
  (event.target as HTMLInputElement).value = String(clamped);
}

async function handleRefresh() {
  await messageActions.sendStandaloneMapUpdate();
}

// 换一层就把视角复位，免得上一层的缩放位置带过来
watch(effectiveViewNodeId, () => {
  resetView();
});
</script>

<style scoped>
.map-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: var(--ui-text);
}

.map-toolbar,
.map-auto,
.map-card {
  border: 1px solid var(--ui-panel-border);
  border-radius: var(--ui-radius-md);
  background: color-mix(in srgb, var(--ui-panel) 88%, var(--ui-map-ground));
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--ui-text) 4%, transparent);
}

.map-toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 48px;
  padding: 9px 12px;
  border-left: 3px solid var(--ui-line);
}

.map-stat {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--ui-muted);
  font-size: calc(11px * var(--ui-font-scale));
}

.map-stat i {
  color: var(--ui-line);
  font-size: calc(14px * var(--ui-font-scale));
}

.map-stat-num {
  color: var(--ui-text);
  font-size: calc(14px * var(--ui-font-scale));
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.map-stat-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-refresh,
.map-detail-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid color-mix(in srgb, var(--ui-line) 38%, var(--ui-panel-border));
  border-radius: var(--ui-radius-sm);
  background: color-mix(in srgb, var(--ui-line) 12%, var(--ui-panel));
  color: var(--ui-text);
  cursor: pointer;
  transition:
    background var(--motion-fast),
    border-color var(--motion-fast),
    transform var(--motion-fast);
}

.map-refresh {
  flex-shrink: 0;
  margin-left: auto;
  padding: 6px 11px;
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 600;
}

.map-refresh:hover:not(:disabled),
.map-detail-btn:hover {
  border-color: var(--ui-line);
  background: color-mix(in srgb, var(--ui-line) 20%, var(--ui-panel));
}

.map-refresh:active:not(:disabled),
.map-detail-btn:active {
  transform: translateY(1px);
}

.map-refresh:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.map-spin {
  animation: map-spin 1s linear infinite;
}

@keyframes map-spin {
  to {
    transform: rotate(360deg);
  }
}

.map-auto {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 12px;
}

.map-auto-row {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 22px;
}

.map-auto-row + .map-auto-row {
  padding-top: 7px;
  border-top: 1px solid color-mix(in srgb, var(--ui-panel-border) 70%, transparent);
}

.map-auto-label {
  min-width: 68px;
  color: var(--ui-text);
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 600;
}

.map-auto-hint {
  color: var(--ui-muted);
  font-size: calc(10px * var(--ui-font-scale));
  line-height: 1.45;
}

.toggle-switch {
  position: relative;
  display: inline-block;
  width: 38px;
  height: 21px;
  flex-shrink: 0;
}

.toggle-switch input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.toggle-track {
  position: absolute;
  inset: 0;
  border: 1px solid var(--ui-panel-border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ui-text) 14%, var(--ui-panel));
  transition:
    background var(--motion-fast),
    border-color var(--motion-fast);
}

.toggle-track::before {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--ui-text);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--ui-map-ink) 24%, transparent);
  content: '';
  transition:
    transform var(--motion-fast),
    background var(--motion-fast);
}

.toggle-switch input:checked + .toggle-track {
  border-color: var(--ui-line);
  background: color-mix(in srgb, var(--ui-line) 55%, var(--ui-panel));
}

.toggle-switch input:checked + .toggle-track::before {
  transform: translateX(17px);
  background: var(--ui-on-accent);
}

.toggle-switch input:focus-visible + .toggle-track {
  outline: 2px solid var(--ui-line);
  outline-offset: 2px;
}

.map-number {
  width: 62px;
  padding: 4px 7px;
  border: 1px solid var(--ui-panel-border);
  border-radius: var(--ui-radius-sm);
  outline: none;
  background: var(--bg-primary);
  color: var(--ui-text);
  font-size: calc(11px * var(--ui-font-scale));
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.map-number:focus {
  border-color: var(--ui-line);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--ui-line) 18%, transparent);
}

.map-error {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  padding: 8px 11px;
  border: 1px solid color-mix(in srgb, var(--accent-danger) 35%, var(--ui-panel-border));
  border-radius: var(--ui-radius-sm);
  background: color-mix(in srgb, var(--accent-danger) 10%, var(--ui-panel));
  color: var(--accent-danger);
  font-size: calc(11px * var(--ui-font-scale));
}

.map-crumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 3px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--ui-panel-border);
  color: var(--ui-muted);
}

.map-crumb-item {
  max-width: 100%;
  padding: 4px 8px;
  overflow: hidden;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: var(--ui-muted);
  font-size: calc(10px * var(--ui-font-scale));
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color var(--motion-fast),
    background var(--motion-fast),
    border-color var(--motion-fast);
}

.map-crumb-item:hover {
  border-color: color-mix(in srgb, var(--ui-line) 25%, transparent);
  background: color-mix(in srgb, var(--ui-line) 8%, transparent);
  color: var(--ui-text);
}

.map-crumb-item.active {
  border-color: color-mix(in srgb, var(--ui-line) 36%, transparent);
  background: color-mix(in srgb, var(--ui-line) 12%, transparent);
  color: var(--ui-line);
  font-weight: 650;
}

.map-crumb-sep {
  color: var(--ui-dim);
  font-size: calc(10px * var(--ui-font-scale));
}

.map-atlas {
  overflow: hidden;
  border: 1px solid var(--ui-panel-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-map-ground);
}

.map-stage {
  position: relative;
  overflow: clip;
  isolation: isolate;
  user-select: none;
  touch-action: pan-y pinch-zoom;
  -webkit-tap-highlight-color: transparent;
}

.map-stage.can-pan {
  cursor: grab;
  touch-action: none;
}

.map-stage.can-pan:active,
.map-stage.can-pan:active .map-fp-group {
  cursor: grabbing;
}

.map-stage::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: inset 0 0 32px 1px rgb(var(--ui-scrim-rgb) / 0.34);
  content: '';
}

.map-plane {
  position: absolute;
}

.map-plane canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.map-fp-group {
  position: absolute;
  display: block;
  padding: 0;
  overflow: visible;
  border: 0;
  background: transparent;
  color: var(--ui-on-scrim);
  cursor: pointer;
}

/* 按下时缩放会产生新的层叠上下文，让伸到相邻按钮上的地名失去点击。 */
.map-fp-group:active:not(:disabled) {
  transform: none;
}

.map-fp-group::before {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  opacity: 0;
  background: radial-gradient(ellipse, transparent 44%, rgb(var(--ui-on-scrim-accent-rgb) / 0.38) 68%, transparent 72%);
  transition: opacity var(--motion-fast);
  content: '';
}

.map-fp-group:is(:hover, :focus-visible, .selected, .current)::before {
  opacity: 1;
}

.map-fp-label,
.map-person-label {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 50%;
  width: max-content;
  max-width: min(14em, var(--label-limit));
  padding: 2px 5px;
  transform: translate(-50%, -50%);
  border-radius: 2px;
  visibility: var(--label-visibility, visible);
  color: var(--ui-on-scrim);
  background: var(--ui-map-plate);
  font-size: calc(13px * var(--ui-font-scale));
  line-height: 1.25;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: center;
  text-wrap: balance;
  font-weight: 650;
  box-shadow: 0 1px 3px rgb(var(--ui-scrim-rgb) / 0.32);
  pointer-events: none;
}

.map-fp-label {
  pointer-events: auto;
  letter-spacing: 0.06em;
  border-block: 1px solid rgb(var(--ui-on-scrim-accent-rgb) / 0.64);
}

.map-fp-group:is(:hover, :focus-visible, .selected, .current) .map-fp-label {
  z-index: 3;
  visibility: visible;
  color: var(--ui-map-plate);
  background: var(--ui-on-scrim);
}

.map-person-group {
  position: absolute;
  z-index: 2;
  pointer-events: none;
}

.map-person-pin {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border: 2px solid var(--ui-on-scrim);
  border-radius: 50% 50% 50% 0;
  background: var(--ui-map-person);
  box-shadow: 0 1px 4px var(--ui-map-plate);
  transform: translate(-50%, -15%) rotate(-45deg);
}

.player .map-person-pin {
  width: 15px;
  height: 15px;
  background: var(--ui-map-current);
  outline: 1px solid var(--ui-map-plate);
}

.map-person-label {
  font-size: calc(11px * var(--ui-font-scale));
}

.map-compass {
  position: absolute;
  top: 2%;
  right: 2%;
  width: clamp(33px, 8%, 52px);
  color: var(--ui-on-scrim-accent);
  filter: drop-shadow(0 1px 2px var(--ui-map-plate));
  pointer-events: none;
  font: bold 10px Georgia, serif;
}

.map-empty {
  display: grid;
  place-content: center;
  min-height: 200px;
  padding: 20px;
  gap: 8px;
  text-align: center;
  font-size: calc(13px * var(--ui-font-scale));
}

.map-empty i {
  color: var(--ui-line);
  font-size: calc(24px * var(--ui-font-scale));
}

.map-empty p,
.map-empty-hint {
  margin: 0;
}

.map-empty-hint {
  font-size: calc(11px * var(--ui-font-scale));
  color: var(--ui-muted);
}

.map-bar,
.map-zoom-bar {
  display: flex;
  align-items: center;
}

.map-bar {
  flex-wrap: wrap-reverse;
  padding: 5px 8px;
  gap: 6px 12px;
}

.map-zoom-bar {
  margin-left: auto;
  gap: 2px;
}

.map-zoom-btn,
.map-zoom-text {
  display: grid;
  place-items: center;
  padding: 0;
  min-width: 32px;
  height: 32px;
  color: var(--ui-text);
  background: transparent;
  border: 0;
  border-radius: var(--ui-radius-sm);
  font-size: calc(15px * var(--ui-font-scale));
  cursor: pointer;
}

.map-zoom-btn:hover:not(:disabled),
.map-label-toggle[aria-pressed='true'],
.map-zoom-text:hover {
  background: var(--ui-accent-soft);
  color: var(--ui-line);
}

.map-zoom-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.map-zoom-text {
  min-width: 46px;
  font-size: calc(11px * var(--ui-font-scale));
  font-variant-numeric: tabular-nums;
}

.map-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding: 0 3px;
  color: var(--ui-muted);
  font-size: calc(10px * var(--ui-font-scale));
}

.map-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.map-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  border: 1px solid var(--ui-map-ink-muted);
  border-radius: 50%;
  background: var(--ui-map-current);
}

.map-dot.npc {
  background: var(--ui-map-person);
}

.map-dot.building {
  border-radius: 2px;
  background: var(--ui-map-roof);
}

.map-dot.road {
  width: 14px;
  height: 3px;
  border: 0;
  border-radius: 2px;
  background: var(--ui-map-road);
}

.map-next {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 2px 1px;
}

.map-next-label {
  color: var(--ui-muted);
  font-size: calc(10px * var(--ui-font-scale));
  font-weight: 600;
}

.map-next-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.map-chip {
  max-width: 100%;
  padding: 5px 10px;
  overflow: hidden;
  border: 1px solid var(--ui-panel-border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ui-panel) 86%, var(--ui-map-ground));
  color: var(--ui-muted);
  font-size: calc(10px * var(--ui-font-scale));
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color var(--motion-fast),
    border-color var(--motion-fast),
    background var(--motion-fast);
}

.map-chip:hover {
  border-color: color-mix(in srgb, var(--ui-line) 55%, var(--ui-panel-border));
  color: var(--ui-text);
}

.map-chip.active {
  border-color: color-mix(in srgb, var(--ui-line) 64%, var(--ui-panel-border));
  background: color-mix(in srgb, var(--ui-line) 14%, var(--ui-panel));
  color: var(--ui-line);
  font-weight: 650;
}

.map-card {
  padding: 11px 12px;
}

.map-card-head {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--ui-text);
  font-size: calc(12px * var(--ui-font-scale));
  font-weight: 650;
}

.map-card-head > i:first-child {
  color: var(--ui-line);
}

.map-card-head.clickable {
  cursor: pointer;
}

.map-card-arrow {
  margin-left: auto;
  color: var(--ui-dim) !important;
}

.map-detail-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 9px;
}

.map-detail-name {
  color: var(--ui-text);
  font-size: calc(14px * var(--ui-font-scale));
  font-weight: 700;
}

.map-level-tag {
  padding: 2px 8px;
  border: 1px solid color-mix(in srgb, var(--ui-line) 28%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ui-line) 10%, transparent);
  color: var(--ui-line);
  font-size: calc(9px * var(--ui-font-scale));
}

.map-detail-desc {
  margin: 7px 0 0;
  color: var(--ui-muted);
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1.65;
}

.map-detail-hint {
  margin: 5px 0 0;
  color: var(--ui-dim);
  font-size: calc(9px * var(--ui-font-scale));
}

.map-detail-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 10px;
}

.map-detail-btn {
  padding: 5px 10px;
  font-size: calc(10px * var(--ui-font-scale));
}

.map-detail-meta {
  color: var(--ui-dim);
  font-size: calc(10px * var(--ui-font-scale));
}

.map-detail-empty {
  margin: 9px 0 0;
  color: var(--ui-dim);
  font-size: calc(10px * var(--ui-font-scale));
}

.map-index {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 280px;
  margin-top: 9px;
  overflow-y: auto;
  scrollbar-color: var(--ui-panel-border) transparent;
}

.map-index-item {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
  padding-top: 5px;
  padding-right: 7px;
  padding-bottom: 5px;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  background: transparent;
  color: var(--ui-muted);
  font-size: calc(10px * var(--ui-font-scale));
  text-align: left;
  cursor: pointer;
  transition:
    color var(--motion-fast),
    background var(--motion-fast),
    border-color var(--motion-fast);
}

.map-index-item > i:first-child {
  flex-shrink: 0;
  color: var(--ui-dim);
}

.map-index-item:hover {
  background: color-mix(in srgb, var(--ui-line) 8%, transparent);
  color: var(--ui-text);
}

.map-index-item.active {
  border-color: color-mix(in srgb, var(--ui-line) 24%, transparent);
  background: color-mix(in srgb, var(--ui-line) 11%, transparent);
  color: var(--ui-line);
}

.map-index-item.current {
  font-weight: 650;
}

.map-index-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.map-index-here {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--ui-map-current);
}

.map-log {
  max-height: 220px;
  margin: 9px 0 0;
  padding: 9px;
  overflow: auto;
  border: 1px solid var(--ui-panel-border);
  border-radius: var(--ui-radius-sm);
  background: color-mix(in srgb, var(--ui-map-ground) 76%, var(--ui-panel));
  color: var(--ui-muted);
  font-family: var(--font-mono);
  font-size: calc(9px * var(--ui-font-scale));
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-all;
}

@media (max-width: 768px) {
  .map-toolbar {
    gap: 9px;
    padding: 8px 9px;
  }

  .map-stat {
    gap: 4px;
    font-size: calc(10px * var(--ui-font-scale));
  }

  .map-refresh {
    padding-inline: 8px;
  }

}

@media (max-width: 390px) {
  .map-toolbar {
    flex-wrap: wrap;
  }

  .map-stat:nth-child(2) {
    display: none;
  }

  .map-refresh {
    margin-left: auto;
  }

}
</style>
