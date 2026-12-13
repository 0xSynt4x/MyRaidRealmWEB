<template>
  <div class="content-center-panel">
    <section class="content-tabbar" role="tablist" :aria-label="t('contentCenter.overview.tabAriaLabel')">
      <button
        v-for="card in contentSelectorCards"
        :id="`content-center-tab-${card.tab}`"
        :key="card.tab"
        :class="['content-tab', { active: currentTab === card.tab }]"
        type="button"
        role="tab"
        :aria-selected="currentTab === card.tab"
        :aria-controls="`content-center-panel-${card.tab}`"
        :tabindex="currentTab === card.tab ? 0 : -1"
        @click="currentTab = card.tab"
        @keydown.right.prevent="focusRelativeTab(card.tab, 1)"
        @keydown.down.prevent="focusRelativeTab(card.tab, 1)"
        @keydown.left.prevent="focusRelativeTab(card.tab, -1)"
        @keydown.up.prevent="focusRelativeTab(card.tab, -1)"
        @keydown.home.prevent="focusTab('presets')"
        @keydown.end.prevent="focusLastTab()"
      >
        <span :class="['content-tab-icon', card.tab]"><i :class="card.icon"></i></span>
        <span class="content-tab-copy">
          <span class="content-tab-title">{{ card.title }}</span>
          <span class="content-tab-desc">{{ card.description }}</span>
        </span>
      </button>
    </section>

    <section
      v-show="currentTab === 'presets'"
      id="content-center-panel-presets"
      class="panel-section"
      role="tabpanel"
      aria-labelledby="content-center-tab-presets"
    >
      <WritingPresetEditor />
    </section>

    <section
      v-show="currentTab === 'aiDebug'"
      id="content-center-panel-aiDebug"
      class="panel-section"
      role="tabpanel"
      aria-labelledby="content-center-tab-aiDebug"
    >
      <AiDebugConsole v-if="currentTab === 'aiDebug'" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onActivated, ref } from 'vue';
import { useI18n } from '../../i18n';
import AiDebugConsole from './AiDebugConsole.vue';
import WritingPresetEditor from './WritingPresetEditor.vue';

type ContentCenterTab = 'presets' | 'aiDebug';
const currentTab = ref<ContentCenterTab>('presets');
const { t } = useI18n();
const contentSelectorCards = computed(() => [
  {
    tab: 'presets' as const,
    icon: 'ti ti-stack',
    title: t('contentCenter.tab.presets'),
    description: t('contentCenter.overview.presets'),
  },
  {
    tab: 'aiDebug' as const,
    icon: 'ti ti-bug',
    title: t('contentCenter.tab.aiDebug'),
    description: t('contentCenter.overview.aiDebug'),
  },
]);

function focusTab(tab: ContentCenterTab) {
  currentTab.value = tab;
  void nextTick(() => {
    const tabElement = document.getElementById(`content-center-tab-${tab}`);
    if (tabElement instanceof HTMLButtonElement) {
      tabElement.focus();
    }
  });
}

function focusRelativeTab(fromTab: ContentCenterTab, offset: 1 | -1) {
  const tabOrder: ContentCenterTab[] = ['presets', 'aiDebug'];
  const currentIndex = tabOrder.indexOf(fromTab);
  const nextIndex = (currentIndex + offset + tabOrder.length) % tabOrder.length;
  focusTab(tabOrder[nextIndex]);
}

function focusLastTab() {
  focusTab('aiDebug');
}

onActivated(() => {
  currentTab.value = 'presets';
});
</script>

<style scoped>
.content-center-panel {
  --content-center-surface-radius: var(--ui-radius-md);
  --content-center-surface-border: rgba(var(--accent-primary-rgb), 0.1);
  --content-center-surface-shadow: 0 12px 28px rgba(15, 23, 42, 0.07);
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 100%;
  min-width: 0;
  container-type: inline-size;
}

.content-tabbar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 6px;
  border-radius: var(--content-center-surface-radius);
  border: 1px solid var(--content-center-surface-border);
  background: color-mix(in srgb, var(--card-bg-strong) 86%, transparent);
  box-shadow: var(--content-center-surface-shadow);
}

.content-tab {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--ui-radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--transition-normal),
    background var(--transition-normal),
    box-shadow var(--transition-normal);
}

.content-tab:hover {
  background: rgba(var(--accent-primary-rgb), 0.05);
}

.content-tab.active {
  border-color: rgba(var(--accent-primary-rgb), 0.24);
  background: rgba(var(--accent-primary-rgb), 0.08);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.content-tab:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(var(--accent-primary-rgb), 0.14);
}

.content-tab-icon {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--ui-radius-sm);
  flex-shrink: 0;
  font-size: calc(13px * var(--ui-font-scale));
}

.content-tab-icon.presets {
  background: rgba(var(--accent-secondary-rgb), 0.16);
  color: var(--accent-secondary);
}

.content-tab-icon.aiDebug {
  background: var(--ui-accent-soft);
  color: var(--ui-accent);
}

.content-tab-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.content-tab-title {
  color: var(--text-primary);
  font-size: calc(14px * var(--ui-font-scale));
  font-weight: 600;
  line-height: 1.2;
}

.content-tab.active .content-tab-title {
  color: var(--accent-primary);
}

.content-tab-desc {
  color: var(--text-secondary);
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-section {
  min-width: 0;
}

@container (max-width: 480px) {
  .content-tab { justify-content: center; gap: var(--ui-space-1); padding: var(--ui-space-2); }
  .content-tab-icon { width: 1.6em; height: 1.6em; }
  .content-tab-desc { display: none; }
}
</style>
