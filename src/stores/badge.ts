import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

export type BadgeTab =
  | 'shop'
  | 'business'
  | 'players'
  | 'notebook'
  | 'characters'
  | 'world'
  | 'publicOpinion'
  | 'todoSummary'
  | 'riskOpportunity';

interface BadgeCounts {
  shop: number;
  business: number;
  players: number;
  notebook: number;
  characters: number;
  world: number;
  publicOpinion: number;
  todoSummary: number;
  riskOpportunity: number;
}

interface BadgeSnapshot {
  shopItems: Record<string, unknown>;
  shopSkills: Record<string, unknown>;
  inventoryDetails: Record<string, unknown>;
  businessIntel: Record<string, unknown>;
  businessEnterprise: Record<string, unknown>;
  playerSkills: Record<string, unknown>;
  playerItems: Record<string, unknown>;
  notebookCrisis: Record<string, unknown>;
  notebookOpportunity: Record<string, unknown>;
  notebookTodo: Record<string, unknown>;
  charactersRecord: Record<string, unknown>;
  worldState: Record<string, unknown>;
  publicOpinion: Record<string, unknown>;
}

type BadgePulseStates = Record<BadgeTab, boolean>;
type BadgeChangedKeys = Record<BadgeTab, string[]>;
type BadgeMutedTabs = Record<BadgeTab, boolean>;

interface BadgePersistedState {
  counts: BadgeCounts;
  snapshot: BadgeSnapshot | null;
  pulseStates?: BadgePulseStates;
  changedKeys?: BadgeChangedKeys;
  unreadKeys?: BadgeChangedKeys;
  scopeId?: string | null;
}

const STORAGE_KEY = 'tavern_helper_1980s_left_sidebar_badges';

function defaultCounts(): BadgeCounts {
  return {
    shop: 0,
    business: 0,
    players: 0,
    notebook: 0,
    characters: 0,
    world: 0,
    publicOpinion: 0,
    todoSummary: 0,
    riskOpportunity: 0,
  };
}

function emptySnapshot(): BadgeSnapshot {
  return {
    shopItems: {},
    shopSkills: {},
    inventoryDetails: {},
    businessIntel: {},
    businessEnterprise: {},
    playerSkills: {},
    playerItems: {},
    notebookCrisis: {},
    notebookOpportunity: {},
    notebookTodo: {},
    charactersRecord: {},
    worldState: {},
    publicOpinion: {},
  };
}

function defaultPulseStates(): BadgePulseStates {
  return {
    shop: false,
    business: false,
    players: false,
    notebook: false,
    characters: false,
    world: false,
    publicOpinion: false,
    todoSummary: false,
    riskOpportunity: false,
  };
}

function defaultChangedKeys(): BadgeChangedKeys {
  return {
    shop: [],
    business: [],
    players: [],
    notebook: [],
    characters: [],
    world: [],
    publicOpinion: [],
    todoSummary: [],
    riskOpportunity: [],
  };
}

function defaultMutedTabs(): BadgeMutedTabs {
  return {
    shop: false,
    business: false,
    players: false,
    notebook: false,
    characters: false,
    world: false,
    publicOpinion: false,
    todoSummary: false,
    riskOpportunity: false,
  };
}

function toRecord(value: unknown): Record<string, unknown> {
  return _.isPlainObject(value) ? (value as Record<string, unknown>) : {};
}

function pickDefinedEntries(entries: Array<[string, unknown]>): Record<string, unknown> {
  return entries.reduce<Record<string, unknown>>((acc, [key, value]) => {
    if (!_.isNil(value)) {
      acc[key] = _.cloneDeep(value);
    }
    return acc;
  }, {});
}

function toStringArray(value: unknown): string[] {
  if (!_.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function createSnapshot(data: any): BadgeSnapshot {
  const world = data?.世界;
  const worldInfo = world?.信息层级;

  return {
    shopItems: _.cloneDeep(toRecord(data?.商城?.物品)),
    shopSkills: _.cloneDeep(toRecord(data?.商城?.技能)),
    inventoryDetails: _.cloneDeep(toRecord(data?.玩家?.库存详情)),
    businessIntel: _.cloneDeep(toRecord(data?.玩家?.商业情报)),
    businessEnterprise: _.cloneDeep(toRecord(data?.玩家?.经营实体)),
    playerSkills: _.cloneDeep(toRecord(data?.玩家?.技能系统)),
    playerItems: _.cloneDeep(toRecord(data?.玩家?.物品栏)),
    notebookCrisis: _.cloneDeep(toRecord(data?.玩家?.记事本?.潜在危机)),
    notebookOpportunity: _.cloneDeep(toRecord(data?.玩家?.记事本?.当前机遇)),
    notebookTodo: _.cloneDeep(toRecord(data?.玩家?.记事本?.待办事项)),
    charactersRecord: _.cloneDeep(toRecord(data?.人物档案)),
    worldState: pickDefinedEntries([
      ['力量体系', world?.力量体系],
      ['玩法侧重', world?.玩法侧重],
      ['权力结构', world?.社会环境?.权力结构],
      ['社会氛围', world?.社会环境?.社会氛围],
      ['主流价值观', world?.社会环境?.主流价值观],
      ['运行规则', world?.运行规则?.length ? world.运行规则 : undefined],
      ['叙事玩法', world?.叙事玩法],
      ['区域特征', world?.空间定位?.区域特征],
    ]),
    publicOpinion: pickDefinedEntries([
      ['全局重大事件', worldInfo?.全局重大事件],
      ['势力动态', worldInfo?.势力动态],
      ['区域事件', worldInfo?.区域事件],
      ['本地消息', worldInfo?.本地消息],
      ['圈内传闻', worldInfo?.圈内传闻],
    ]),
  };
}

function getSnapshotKeys(snapshot: BadgeSnapshot): BadgeChangedKeys {
  const prefixedKeys = (record: Record<string, unknown>, prefix: string) =>
    Object.keys(record).map(key => `${prefix}:${key}`);
  const riskKeys = [
    ...prefixedKeys(snapshot.notebookCrisis, '危机'),
    ...prefixedKeys(snapshot.notebookOpportunity, '机遇'),
  ];

  return {
    shop: [...prefixedKeys(snapshot.shopItems, '物品'), ...prefixedKeys(snapshot.shopSkills, '技能')],
    business: [
      ...prefixedKeys(snapshot.inventoryDetails, '库存'),
      ...prefixedKeys(snapshot.businessIntel, '情报'),
      ...prefixedKeys(snapshot.businessEnterprise, '实体'),
    ],
    players: [...prefixedKeys(snapshot.playerSkills, '技能'), ...prefixedKeys(snapshot.playerItems, '物品')],
    notebook: [...riskKeys, ...prefixedKeys(snapshot.notebookTodo, '待办')],
    characters: Object.keys(snapshot.charactersRecord),
    world: Object.keys(snapshot.worldState),
    publicOpinion: Object.keys(snapshot.publicOpinion),
    todoSummary: Object.keys(snapshot.notebookTodo),
    riskOpportunity: riskKeys,
  };
}

function diffRecordAddedOnlyKeys(oldRecord: Record<string, unknown>, newRecord: Record<string, unknown>): string[] {
  const changedKeys: string[] = [];

  Object.keys(newRecord).forEach(key => {
    if (!_.has(oldRecord, key)) {
      changedKeys.push(key);
    }
  });

  return changedKeys;
}

function diffRecordAddedOrModifiedKeys(
  oldRecord: Record<string, unknown>,
  newRecord: Record<string, unknown>,
): string[] {
  const keys = new Set([...Object.keys(oldRecord), ...Object.keys(newRecord)]);
  const changedKeys: string[] = [];

  keys.forEach(key => {
    const hasOld = _.has(oldRecord, key);
    const hasNew = _.has(newRecord, key);

    // 仅统计新增或修改，不统计删除
    if (!hasOld && hasNew) {
      changedKeys.push(key);
      return;
    }

    if (hasOld && !hasNew) {
      return;
    }

    if (!_.isEqual(oldRecord[key], newRecord[key])) {
      changedKeys.push(key);
    }
  });

  return changedKeys;
}

function normalizePersistedState(raw: unknown): BadgePersistedState {
  const counts = _.isPlainObject(raw) ? _.get(raw, 'counts', {}) : {};
  const snapshot = _.isPlainObject(raw) ? _.get(raw, 'snapshot', null) : null;

  const pulseStates = _.isPlainObject(raw) ? _.get(raw, 'pulseStates', {}) : {};
  const changedKeys = _.isPlainObject(raw) ? _.get(raw, 'changedKeys', {}) : {};
  const hasPulseStates = _.isPlainObject(raw) && _.has(raw, 'pulseStates');
  const unreadKeys = _.isPlainObject(raw) ? _.get(raw, 'unreadKeys') : undefined;

  const normalizedCounts: BadgeCounts = {
    shop: Math.max(0, Number(_.get(counts, 'shop', 0)) || 0),
    business: Math.max(0, Number(_.get(counts, 'business', 0)) || 0),
    players: Math.max(0, Number(_.get(counts, 'players', 0)) || 0),
    notebook: Math.max(0, Number(_.get(counts, 'notebook', 0)) || 0),
    characters: Math.max(0, Number(_.get(counts, 'characters', 0)) || 0),
    world: Math.max(0, Number(_.get(counts, 'world', 0)) || 0),
    publicOpinion: Math.max(0, Number(_.get(counts, 'publicOpinion', 0)) || 0),
    todoSummary: Math.max(0, Number(_.get(counts, 'todoSummary', 0)) || 0),
    riskOpportunity: Math.max(0, Number(_.get(counts, 'riskOpportunity', 0)) || 0),
  };

  const state: BadgePersistedState = {
    counts: normalizedCounts,
    snapshot: _.isPlainObject(snapshot)
      ? {
          shopItems: toRecord(_.get(snapshot, 'shopItems', {})),
          shopSkills: toRecord(_.get(snapshot, 'shopSkills', {})),
          inventoryDetails: toRecord(_.get(snapshot, 'inventoryDetails', {})),
          businessIntel: toRecord(_.get(snapshot, 'businessIntel', {})),
          businessEnterprise: toRecord(_.get(snapshot, 'businessEnterprise', {})),
          playerSkills: toRecord(_.get(snapshot, 'playerSkills', {})),
          playerItems: toRecord(_.get(snapshot, 'playerItems', {})),
          notebookCrisis: toRecord(_.get(snapshot, 'notebookCrisis', {})),
          notebookOpportunity: toRecord(_.get(snapshot, 'notebookOpportunity', {})),
          notebookTodo: toRecord(_.get(snapshot, 'notebookTodo', {})),
          charactersRecord: toRecord(_.get(snapshot, 'charactersRecord', {})),
          worldState: toRecord(_.get(snapshot, 'worldState', {})),
          publicOpinion: toRecord(_.get(snapshot, 'publicOpinion', {})),
        }
      : null,
    pulseStates: {
      shop: hasPulseStates ? Boolean(_.get(pulseStates, 'shop', false)) : normalizedCounts.shop > 0,
      business: hasPulseStates ? Boolean(_.get(pulseStates, 'business', false)) : normalizedCounts.business > 0,
      players: hasPulseStates ? Boolean(_.get(pulseStates, 'players', false)) : normalizedCounts.players > 0,
      notebook: hasPulseStates ? Boolean(_.get(pulseStates, 'notebook', false)) : normalizedCounts.notebook > 0,
      characters: hasPulseStates ? Boolean(_.get(pulseStates, 'characters', false)) : normalizedCounts.characters > 0,
      world: hasPulseStates ? Boolean(_.get(pulseStates, 'world', false)) : normalizedCounts.world > 0,
      publicOpinion: hasPulseStates
        ? Boolean(_.get(pulseStates, 'publicOpinion', false))
        : normalizedCounts.publicOpinion > 0,
      todoSummary: hasPulseStates
        ? Boolean(_.get(pulseStates, 'todoSummary', false))
        : normalizedCounts.todoSummary > 0,
      riskOpportunity: hasPulseStates
        ? Boolean(_.get(pulseStates, 'riskOpportunity', false))
        : normalizedCounts.riskOpportunity > 0,
    },
    changedKeys: {
      shop: toStringArray(_.get(changedKeys, 'shop')),
      business: toStringArray(_.get(changedKeys, 'business')),
      players: toStringArray(_.get(changedKeys, 'players')),
      notebook: toStringArray(_.get(changedKeys, 'notebook')),
      characters: toStringArray(_.get(changedKeys, 'characters')),
      world: toStringArray(_.get(changedKeys, 'world')),
      publicOpinion: toStringArray(_.get(changedKeys, 'publicOpinion')),
      todoSummary: toStringArray(_.get(changedKeys, 'todoSummary')),
      riskOpportunity: toStringArray(_.get(changedKeys, 'riskOpportunity')),
    },
    unreadKeys: defaultChangedKeys(),
    scopeId: typeof _.get(raw, 'scopeId') === 'string' ? _.get(raw, 'scopeId') : null,
  };

  const validKeys = getSnapshotKeys(state.snapshot ?? emptySnapshot());
  for (const tab of Object.keys(state.counts) as BadgeTab[]) {
    const valid = new Set(validKeys[tab]);
    state.changedKeys![tab] = _.uniq(state.changedKeys![tab]).filter(key => valid.has(key));
    // 旧版只有累计次数和最近一批提示，迁移时以仍可定位的未读条目为准。
    const pending = _.isPlainObject(unreadKeys)
      ? toStringArray(_.get(unreadKeys, tab))
      : state.counts[tab] > 0
        ? state.changedKeys![tab]
        : [];
    state.unreadKeys![tab] = _.uniq(pending).filter(key => valid.has(key));
    state.counts[tab] = state.unreadKeys![tab].length;
    state.pulseStates![tab] = state.counts[tab] > 0 && state.pulseStates![tab];
  }
  return state;
}

export const useBadgeStore = defineStore('badge', () => {
  const badgeCounts = ref<BadgeCounts>(defaultCounts());
  const previousSnapshot = ref<BadgeSnapshot | null>(null);
  const pulseStates = ref<BadgePulseStates>(defaultPulseStates());
  const changedKeys = ref<BadgeChangedKeys>(defaultChangedKeys());
  // 未读计数与条目高亮分开：打开面板清零数字后，仍可查看更新位置。
  const unreadKeys = ref<BadgeChangedKeys>(defaultChangedKeys());
  const mutedTabs = ref<BadgeMutedTabs>(defaultMutedTabs());
  const initialized = ref(false);
  let currentScopeId: string | null = null;
  let saveStateTimer: number | null = null;
  let lastSavedPayload = '';

  const shopBadge = computed(() => badgeCounts.value.shop);
  const businessBadge = computed(() => badgeCounts.value.business);

  function buildPersistedState(): BadgePersistedState {
    return {
      counts: badgeCounts.value,
      snapshot: previousSnapshot.value,
      pulseStates: pulseStates.value,
      changedKeys: changedKeys.value,
      unreadKeys: unreadKeys.value,
      scopeId: currentScopeId,
    };
  }

  function flushStateSave() {
    saveStateTimer = null;

    const payload = buildPersistedState();
    const serializedPayload = JSON.stringify(payload);
    if (serializedPayload === lastSavedPayload) {
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, serializedPayload);
      lastSavedPayload = serializedPayload;
    } catch (error) {
      console.warn('[BadgeStore] 保存角标状态失败:', error);
    }
  }

  function saveState() {
    if (saveStateTimer !== null) {
      return;
    }

    saveStateTimer = window.setTimeout(() => {
      flushStateSave();
    }, 0);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const persisted = normalizePersistedState(raw ? JSON.parse(raw) : null);
      badgeCounts.value = persisted.counts;
      previousSnapshot.value = persisted.snapshot;
      pulseStates.value = persisted.pulseStates ?? defaultPulseStates();
      changedKeys.value = persisted.changedKeys ?? defaultChangedKeys();
      unreadKeys.value = persisted.unreadKeys ?? defaultChangedKeys();
      currentScopeId = persisted.scopeId ?? null;
      // 面板是否可见只属于当前页面，不能沿用刷新前的展开状态。
      mutedTabs.value = defaultMutedTabs();
      lastSavedPayload = raw ?? '';
    } catch (error) {
      console.warn('[BadgeStore] 读取角标状态失败，回退默认值:', error);
      badgeCounts.value = defaultCounts();
      previousSnapshot.value = null;
      pulseStates.value = defaultPulseStates();
      changedKeys.value = defaultChangedKeys();
      unreadKeys.value = defaultChangedKeys();
      mutedTabs.value = defaultMutedTabs();
      currentScopeId = null;
      lastSavedPayload = '';
    }

    initialized.value = true;
  }

  function ensureInitialized(initialData: any, scopeId?: string) {
    if (!initialized.value) {
      loadState();
    }

    if (scopeId !== undefined && scopeId !== currentScopeId) {
      resetForData(initialData, scopeId);
      return;
    }

    if (!previousSnapshot.value) {
      previousSnapshot.value = createSnapshot(initialData);
      saveState();
    }
  }

  function applyDataChange(newData: any, scopeId?: string) {
    ensureInitialized(newData, scopeId);

    const oldSnapshot = previousSnapshot.value ?? emptySnapshot();
    const newSnapshot = createSnapshot(newData);

    const shopChangedKeys = [
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.shopItems, newSnapshot.shopItems).map(key => `物品:${key}`),
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.shopSkills, newSnapshot.shopSkills).map(key => `技能:${key}`),
    ];

    const businessChangedKeys = [
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.inventoryDetails, newSnapshot.inventoryDetails).map(
        key => `库存:${key}`,
      ),
      ...diffRecordAddedOnlyKeys(oldSnapshot.businessIntel, newSnapshot.businessIntel).map(key => `情报:${key}`),
      ...diffRecordAddedOnlyKeys(oldSnapshot.businessEnterprise, newSnapshot.businessEnterprise).map(
        key => `实体:${key}`,
      ),
    ];

    const playersChangedKeys = [
      ...diffRecordAddedOnlyKeys(oldSnapshot.playerSkills, newSnapshot.playerSkills).map(key => `技能:${key}`),
      ...diffRecordAddedOnlyKeys(oldSnapshot.playerItems, newSnapshot.playerItems).map(key => `物品:${key}`),
    ];

    const notebookChangedKeys = [
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.notebookCrisis, newSnapshot.notebookCrisis).map(
        key => `危机:${key}`,
      ),
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.notebookOpportunity, newSnapshot.notebookOpportunity).map(
        key => `机遇:${key}`,
      ),
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.notebookTodo, newSnapshot.notebookTodo).map(key => `待办:${key}`),
    ];

    const todoSummaryChangedKeys = diffRecordAddedOrModifiedKeys(oldSnapshot.notebookTodo, newSnapshot.notebookTodo);

    const riskOpportunityChangedKeys = [
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.notebookCrisis, newSnapshot.notebookCrisis).map(
        key => `危机:${key}`,
      ),
      ...diffRecordAddedOrModifiedKeys(oldSnapshot.notebookOpportunity, newSnapshot.notebookOpportunity).map(
        key => `机遇:${key}`,
      ),
    ];

    const charactersChangedKeys = diffRecordAddedOnlyKeys(oldSnapshot.charactersRecord, newSnapshot.charactersRecord);

    const worldChangedKeys = diffRecordAddedOrModifiedKeys(oldSnapshot.worldState, newSnapshot.worldState);

    const publicOpinionChangedKeys = diffRecordAddedOrModifiedKeys(
      oldSnapshot.publicOpinion,
      newSnapshot.publicOpinion,
    );
    const changes: BadgeChangedKeys = {
      shop: shopChangedKeys,
      business: businessChangedKeys,
      players: playersChangedKeys,
      notebook: notebookChangedKeys,
      characters: charactersChangedKeys,
      world: worldChangedKeys,
      publicOpinion: publicOpinionChangedKeys,
      todoSummary: todoSummaryChangedKeys,
      riskOpportunity: riskOpportunityChangedKeys,
    };
    const validKeys = getSnapshotKeys(newSnapshot);
    for (const tab of Object.keys(changes) as BadgeTab[]) {
      const valid = new Set(validKeys[tab]);
      changedKeys.value[tab] = _.uniq([...changedKeys.value[tab], ...changes[tab]]).filter(key => valid.has(key));
      unreadKeys.value[tab] = mutedTabs.value[tab]
        ? []
        : _.uniq([...unreadKeys.value[tab], ...changes[tab]]).filter(key => valid.has(key));
      badgeCounts.value[tab] = unreadKeys.value[tab].length;
      pulseStates.value[tab] = badgeCounts.value[tab] > 0 && (pulseStates.value[tab] || changes[tab].length > 0);
    }

    previousSnapshot.value = newSnapshot;
    saveState();
  }

  /** 读档、开新局或回退剧情时建立新基线，不把历史内容当作新通知。 */
  function resetForData(data: any, scopeId?: string) {
    if (!initialized.value) loadState();
    badgeCounts.value = defaultCounts();
    previousSnapshot.value = createSnapshot(data);
    pulseStates.value = defaultPulseStates();
    changedKeys.value = defaultChangedKeys();
    unreadKeys.value = defaultChangedKeys();
    if (scopeId !== undefined) currentScopeId = scopeId;
    saveState();
  }

  /**
   * 重置角标对比基线（不改变角标计数）
   * 用于“发送消息前”记录一份当前快照，后续在远端更新后只对比本次增量。
   */
  function resetComparisonBaseline(data: any) {
    ensureInitialized(data);
    previousSnapshot.value = createSnapshot(data);
    saveState();
  }

  function markAsRead(tab: BadgeTab) {
    if (!initialized.value) loadState();
    unreadKeys.value[tab] = [];
    badgeCounts.value[tab] = 0;
    pulseStates.value[tab] = false;
    saveState();
  }

  function setTabMuted(tab: BadgeTab, muted: boolean) {
    if (!initialized.value) loadState();
    mutedTabs.value[tab] = muted;
    if (muted) {
      markAsRead(tab);
    }
  }

  function isTabMuted(tab: BadgeTab): boolean {
    return Boolean(mutedTabs.value[tab]);
  }

  function clearPulse(tab: BadgeTab) {
    if (!pulseStates.value[tab]) return;
    pulseStates.value[tab] = false;
    saveState();
  }

  function dismissChangedKey(tab: BadgeTab, key: string) {
    if (!changedKeys.value[tab].length) return;
    changedKeys.value[tab] = changedKeys.value[tab].filter(item => item !== key);
    unreadKeys.value[tab] = unreadKeys.value[tab].filter(item => item !== key);
    badgeCounts.value[tab] = unreadKeys.value[tab].length;
    if (badgeCounts.value[tab] === 0) pulseStates.value[tab] = false;
    saveState();
  }

  function isPulsing(tab: BadgeTab): boolean {
    return badgeCounts.value[tab] > 0 && pulseStates.value[tab];
  }

  function isChangedKey(tab: BadgeTab, key: string): boolean {
    return changedKeys.value[tab].includes(key);
  }

  function getBadgeCount(tab: BadgeTab): number {
    return badgeCounts.value[tab] ?? 0;
  }

  return {
    badgeCounts,
    shopBadge,
    businessBadge,
    pulseStates,
    changedKeys,
    unreadKeys,
    mutedTabs,
    ensureInitialized,
    applyDataChange,
    resetComparisonBaseline,
    resetForData,
    markAsRead,
    clearPulse,
    dismissChangedKey,
    setTabMuted,
    isTabMuted,
    isPulsing,
    isChangedKey,
    getBadgeCount,
  };
});
