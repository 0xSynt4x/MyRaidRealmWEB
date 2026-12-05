import assert from 'node:assert/strict';
import { createPinia, disposePinia, setActivePinia } from 'pinia';
import { useBadgeStore, type BadgeTab } from '../../src/stores/badge';
import { useLayoutStore } from '../../src/stores/layout';
import { useStatDataStore } from '../../src/stores/statData';
import { clearStandaloneStatData, persistStandaloneStatData } from '../../src/utils/standaloneStatData';
import { clearStandaloneRuntimeState } from '../../src/utils/standaloneRuntime';
import { Schema } from '../../schema/schema';

const STORAGE_KEY = 'tavern_helper_1980s_left_sidebar_badges';
type BadgeStore = ReturnType<typeof useBadgeStore>;

async function withBadges(execute: (store: BadgeStore) => void | Promise<void>): Promise<void> {
  localStorage.clear();
  clearStandaloneRuntimeState();
  clearStandaloneStatData();
  const pinia = createPinia();
  setActivePinia(pinia);
  const store = useBadgeStore();
  try {
    await execute(store);
  } finally {
    // Let the store's scheduled persistence finish before another test clears storage.
    await new Promise(resolve => setTimeout(resolve, 0));
    disposePinia(pinia);
  }
}

const recordCases: Array<[BadgeTab, string[], string]> = [
  ['shop', ['商城', '物品'], '物品:甲'],
  ['business', ['玩家', '库存详情'], '库存:甲'],
  ['players', ['玩家', '物品栏'], '物品:甲'],
  ['notebook', ['玩家', '记事本', '待办事项'], '待办:甲'],
  ['characters', ['人物档案'], '甲'],
  ['todoSummary', ['玩家', '记事本', '待办事项'], '甲'],
  ['riskOpportunity', ['玩家', '记事本', '潜在危机'], '危机:甲'],
];

function recordData(path: string[], entries: Record<string, unknown>) {
  return _.set({}, path, entries);
}

async function testRepeatedUpdatesCountUniqueUnreadEntries(): Promise<void> {
  const cases: Array<[BadgeTab, (value: number) => unknown]> = [
    ['shop', value => ({ 商城: { 物品: { 苹果: { 价格: value } } } })],
    ['business', value => ({ 玩家: { 库存详情: { 苹果: { 数量: value } } } })],
    ['notebook', value => ({ 玩家: { 记事本: { 待办事项: { 采购: { 进度: value } } } } })],
    ['todoSummary', value => ({ 玩家: { 记事本: { 待办事项: { 采购: { 进度: value } } } } })],
    ['riskOpportunity', value => ({ 玩家: { 记事本: { 潜在危机: { 缺货: { 程度: value } } } } })],
    ['world', value => ({ 世界: { 社会环境: { 社会氛围: String(value) } } })],
    ['publicOpinion', value => ({ 世界: { 信息层级: { 本地消息: String(value) } } })],
  ];
  for (const [tab, data] of cases) {
    await withBadges(store => {
      store.ensureInitialized({});
      store.applyDataChange(data(1));
      store.applyDataChange(data(2));
      store.applyDataChange(data(2));
      assert.equal(store.getBadgeCount(tab), 1, tab);
    });
  }
}

async function testPendingHighlightsSurviveLaterBatches(): Promise<void> {
  for (const [tab, path, changedKey] of recordCases) {
    await withBadges(store => {
      store.ensureInitialized({});
      store.applyDataChange(recordData(path, { 甲: 1 }));
      store.applyDataChange(recordData(path, { 甲: 1, 乙: 2 }));
      assert.equal(store.getBadgeCount(tab), 2, tab);
      assert.equal(store.isChangedKey(tab, changedKey), true, tab);
    });
  }
}

async function testDeletedEntriesStopCounting(): Promise<void> {
  for (const [tab, path, changedKey] of recordCases) {
    await withBadges(store => {
      store.ensureInitialized({});
      store.applyDataChange(recordData(path, { 甲: 1 }));
      store.applyDataChange({});
      assert.equal(store.getBadgeCount(tab), 0, tab);
      assert.equal(store.isChangedKey(tab, changedKey), false, tab);
      assert.equal(store.isPulsing(tab), false, tab);
    });
  }
}

async function testDismissingOneEntryUpdatesCount(): Promise<void> {
  await withBadges(store => {
    store.ensureInitialized({});
    store.applyDataChange({ 商城: { 物品: { 甲: 1, 乙: 2 } } });
    store.dismissChangedKey('shop', '物品:甲');
    store.dismissChangedKey('shop', '物品:甲');
    assert.equal(store.getBadgeCount('shop'), 1);
    assert.equal(store.isChangedKey('shop', '物品:乙'), true);
    store.dismissChangedKey('shop', '物品:乙');
    assert.equal(store.getBadgeCount('shop'), 0);
    assert.equal(store.isPulsing('shop'), false);
  });
}

async function testReadingPreservesHighlightsWithoutRecountingThem(): Promise<void> {
  await withBadges(store => {
    store.ensureInitialized({});
    store.applyDataChange({ 商城: { 物品: { 甲: 1 } } });
    store.markAsRead('shop');
    assert.equal(store.isChangedKey('shop', '物品:甲'), true);
    store.applyDataChange({ 商城: { 物品: { 甲: 1, 乙: 2 } } });
    assert.equal(store.getBadgeCount('shop'), 1);
    assert.equal(store.isChangedKey('shop', '物品:甲'), true);
    store.applyDataChange({ 商城: { 物品: { 甲: 3, 乙: 2 } } });
    assert.equal(store.getBadgeCount('shop'), 2);
  });
}

async function testMutedPanelsDoNotAccumulateUnreadCounts(): Promise<void> {
  for (const [tab, path] of recordCases) {
    await withBadges(store => {
      store.ensureInitialized({});
      store.setTabMuted(tab, true);
      store.applyDataChange(recordData(path, { 甲: 1 }));
      assert.equal(store.getBadgeCount(tab), 0, tab);
      store.setTabMuted(tab, false);
      store.applyDataChange(recordData(path, { 甲: 1, 乙: 2 }));
      assert.equal(store.getBadgeCount(tab), 1, tab);
    });
  }
}

async function testReloadReconcilesLegacyCountsAndResetsVisibility(): Promise<void> {
  await withBadges(async store => {
    store.ensureInitialized({});
    store.applyDataChange({ 商城: { 物品: { 甲: 1 } } });
    await new Promise(resolve => setTimeout(resolve, 0));
    const legacy = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    delete legacy.unreadKeys;
    legacy.counts.shop = 99;
    legacy.mutedTabs = { world: true };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy));
    const reloadedPinia = createPinia();
    const reloaded = useBadgeStore(reloadedPinia);
    try {
      reloaded.ensureInitialized({ 商城: { 物品: { 甲: 1 } } });
      assert.equal(reloaded.getBadgeCount('shop'), 1);
      assert.equal(reloaded.isTabMuted('world'), false);
    } finally {
      await new Promise(resolve => setTimeout(resolve, 0));
      disposePinia(reloadedPinia);
    }
  });
}

async function testArchiveRestoreDoesNotCreateUpdates(): Promise<void> {
  await withBadges(store => {
    const statDataStore = useStatDataStore();
    store.applyDataChange({ 商城: { 物品: { 旧物品: 1 } } });
    persistStandaloneStatData(Schema.parse({ 世界: { 社会环境: { 社会氛围: '存档中的社会氛围' } } }));
    statDataStore.refreshData('archive_restore');
    assert.equal(store.getBadgeCount('shop'), 0);
    assert.equal(store.getBadgeCount('world'), 0);
    statDataStore.refreshData();
    assert.equal(store.getBadgeCount('world'), 0);
  });
}

async function testOpeningCharacterShortcutMarksRead(): Promise<void> {
  await withBadges(store => {
    store.ensureInitialized({});
    store.applyDataChange({ 人物档案: { 甲: {} } });
    const layout = useLayoutStore();
    layout.openCharacterPanelWithNpc('甲');
    assert.equal(layout.overlayPanel, 'characters');
    assert.equal(store.getBadgeCount('characters'), 0);
  });
}

async function testVisiblePanelResumesCountingAfterClosing(): Promise<void> {
  await withBadges(async store => {
    store.ensureInitialized({});
    const layout = useLayoutStore();
    await layout.toggleOverlayPanel('shop');
    store.applyDataChange({ 商城: { 物品: { 甲: 1 } } });
    assert.equal(store.getBadgeCount('shop'), 0);
    assert.equal(store.isChangedKey('shop', '物品:甲'), true);
    await layout.closeOverlayPanel();
    store.applyDataChange({ 商城: { 物品: { 甲: 2 } } });
    assert.equal(store.getBadgeCount('shop'), 1);
    await layout.toggleOverlayPanel('shop');
    assert.equal(store.getBadgeCount('shop'), 0);
    await layout.toggleOverlayPanel('notebook');
    store.applyDataChange({ 商城: { 物品: { 甲: 3 } } });
    assert.equal(store.getBadgeCount('shop'), 1);
  });
}

async function testReloadPreservesUnreadAndReadHighlightsSeparately(): Promise<void> {
  await withBadges(async store => {
    const data = { 商城: { 物品: { 甲: 1, 乙: 2 } } };
    store.ensureInitialized({}, 'session-1');
    store.applyDataChange({ 商城: { 物品: { 甲: 1 } } }, 'session-1');
    store.markAsRead('shop');
    store.applyDataChange(data, 'session-1');
    store.clearPulse('shop');
    await new Promise(resolve => setTimeout(resolve, 0));
    const reloadedPinia = createPinia();
    const reloaded = useBadgeStore(reloadedPinia);
    try {
      reloaded.applyDataChange(data, 'session-1');
      assert.equal(reloaded.getBadgeCount('shop'), 1);
      assert.equal(reloaded.isPulsing('shop'), false);
      assert.equal(reloaded.isChangedKey('shop', '物品:甲'), true);
      reloaded.applyDataChange({ 商城: { 物品: { 甲: 3, 乙: 2 } } }, 'session-1');
      assert.equal(reloaded.getBadgeCount('shop'), 2);
      assert.equal(reloaded.isPulsing('shop'), true);
    } finally {
      await new Promise(resolve => setTimeout(resolve, 0));
      disposePinia(reloadedPinia);
    }
  });
}

async function testSessionSwitchEstablishesNewBaseline(): Promise<void> {
  await withBadges(store => {
    store.ensureInitialized({}, 'session-1');
    const data = { 商城: { 物品: { 甲: 1 } } };
    store.applyDataChange(data, 'session-1');
    assert.equal(store.getBadgeCount('shop'), 1);
    store.applyDataChange(data, 'session-2');
    assert.equal(store.getBadgeCount('shop'), 0);
    assert.equal(store.isChangedKey('shop', '物品:甲'), false);
    store.applyDataChange({ 商城: { 物品: { 甲: 2 } } }, 'session-2');
    assert.equal(store.getBadgeCount('shop'), 1);
  });
}

async function testTimelineRestoreDoesNotCreateUpdates(): Promise<void> {
  for (const reason of ['regenerate:restore_snapshot', 'standalone_timeline_change:delete', 'setup.start-game']) {
    await withBadges(store => {
      const statDataStore = useStatDataStore();
      persistStandaloneStatData(Schema.parse({ 世界: { 社会环境: { 社会氛围: '恢复的旧状态' } } }));
      statDataStore.refreshData(reason);
      assert.equal(store.getBadgeCount('world'), 0, reason);
      persistStandaloneStatData(Schema.parse({ 世界: { 社会环境: { 社会氛围: '新的剧情状态' } } }));
      statDataStore.refreshData('variable_update_success');
      assert.equal(store.getBadgeCount('world'), 1, reason);
    });
  }
}

async function testAddOnlyCategoriesKeepExistingBehavior(): Promise<void> {
  await withBadges(store => {
    const data = (value: number) => ({
      玩家: {
        技能系统: { 谈判: value },
        物品栏: { 苹果: value },
        商业情报: { 商情: value },
        经营实体: { 小店: value },
      },
      人物档案: { 甲: { 好感: value } },
    });
    store.ensureInitialized(data(1));
    store.applyDataChange(data(2));
    for (const tab of ['players', 'business', 'characters'] as const) {
      assert.equal(store.getBadgeCount(tab), 0, tab);
    }
  });
}

async function testSameNamedEntriesInDifferentCategoriesCountSeparately(): Promise<void> {
  await withBadges(store => {
    store.ensureInitialized({});
    store.applyDataChange({ 商城: { 物品: { 同名: 1 }, 技能: { 同名: 1 } } });
    assert.equal(store.getBadgeCount('shop'), 2);
    store.dismissChangedKey('shop', '物品:同名');
    assert.equal(store.getBadgeCount('shop'), 1);
    assert.equal(store.isChangedKey('shop', '技能:同名'), true);
  });
}

export const badgeTests = [
  ['badge repeated updates count unique unread entries', testRepeatedUpdatesCountUniqueUnreadEntries],
  ['badge pending highlights survive later batches', testPendingHighlightsSurviveLaterBatches],
  ['badge deleted entries stop counting', testDeletedEntriesStopCounting],
  ['badge dismissing one entry updates count', testDismissingOneEntryUpdatesCount],
  ['badge reading preserves highlights without recounting them', testReadingPreservesHighlightsWithoutRecountingThem],
  ['badge muted panels do not accumulate unread counts', testMutedPanelsDoNotAccumulateUnreadCounts],
  ['badge reload reconciles legacy counts and resets visibility', testReloadReconcilesLegacyCountsAndResetsVisibility],
  ['badge archive restore does not create updates', testArchiveRestoreDoesNotCreateUpdates],
  ['badge opening character shortcut marks read', testOpeningCharacterShortcutMarksRead],
  ['badge visible panel resumes counting after closing', testVisiblePanelResumesCountingAfterClosing],
  [
    'badge reload preserves unread and read highlights separately',
    testReloadPreservesUnreadAndReadHighlightsSeparately,
  ],
  ['badge session switch establishes new baseline', testSessionSwitchEstablishesNewBaseline],
  ['badge timeline restore does not create updates', testTimelineRestoreDoesNotCreateUpdates],
  ['badge add-only categories keep existing behavior', testAddOnlyCategoriesKeepExistingBehavior],
  [
    'badge same-named entries in different categories count separately',
    testSameNamedEntriesInDifferentCategoriesCountSeparately,
  ],
] as const;
