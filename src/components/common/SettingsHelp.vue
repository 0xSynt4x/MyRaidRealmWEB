<template>
  <span class="settings-help" @mouseenter="show" @mouseleave="scheduleClose">
    <button
      ref="trigger"
      type="button"
      class="settings-help-trigger"
      :aria-label="t('settings.help')"
      :aria-expanded="opened"
      :aria-controls="helpId"
      @focus="show"
      @blur="scheduleClose"
      @click.stop="pin"
    >
      ?
    </button>
    <span
      :id="helpId"
      ref="tip"
      popover="manual"
      role="tooltip"
      class="settings-help-content"
      :class="{ 'is-open': opened }"
      :style="position"
      @mouseenter="cancelClose"
      @mouseleave="scheduleClose"
      >{{ text }}</span
    >
  </span>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useI18n } from '../../i18n';

const props = defineProps<{ text: string; id?: string }>();
const { t } = useI18n();
const generatedId = useId();
const helpId = props.id ?? `settings-help-${generatedId}`;
const trigger = ref<HTMLButtonElement | null>(null);
const tip = ref<HTMLElement | null>(null);
const opened = ref(false);
const position = ref({ left: '0px', top: '0px' });
let pinned = false;
let closeTimer: ReturnType<typeof setTimeout> | undefined;

function cancelClose() {
  clearTimeout(closeTimer);
}
async function show() {
  cancelClose();
  opened.value = true;
  await nextTick();
  if (!opened.value || !trigger.value || !tip.value) return;
  document.dispatchEvent(new CustomEvent('settings-help-open', { detail: helpId }));
  if (tip.value.showPopover && !tip.value.matches(':popover-open')) tip.value.showPopover();
  const rect = trigger.value.getBoundingClientRect();
  const width = tip.value.offsetWidth;
  const height = tip.value.offsetHeight;
  position.value = {
    left: `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`,
    top: `${Math.max(8, rect.bottom + height + 12 > window.innerHeight ? rect.top - height - 8 : rect.bottom + 8)}px`,
  };
}
function close() {
  cancelClose();
  pinned = false;
  opened.value = false;
  tip.value?.hidePopover?.();
}
function scheduleClose() {
  cancelClose();
  if (!pinned) closeTimer = setTimeout(close, 160);
}
function pin() {
  pinned = true;
  void show();
}
function onPointer(event: PointerEvent) {
  if (!trigger.value?.contains(event.target as Node) && !tip.value?.contains(event.target as Node)) close();
}
function onOtherHelp(event: Event) {
  if ((event as CustomEvent<string>).detail !== helpId && opened.value) close();
}
function onScroll(event: Event) {
  if (opened.value && !tip.value?.contains(event.target as Node)) close();
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') close();
}
onMounted(() => {
  document.addEventListener('settings-help-open', onOtherHelp);
  document.addEventListener('scroll', onScroll, true);
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', close);
});
onBeforeUnmount(() => {
  close();
  document.removeEventListener('settings-help-open', onOtherHelp);
  document.removeEventListener('scroll', onScroll, true);
  document.removeEventListener('pointerdown', onPointer);
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', close);
});
</script>

<style scoped>
.settings-help {
  display: inline-flex;
  align-items: center;
  flex: 0 0 28px;
  margin-inline-start: auto;
  background: none;
  -webkit-text-fill-color: currentColor;
  vertical-align: middle;
}
.settings-help-trigger {
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  background: transparent;
  font: inherit;
  font-size: calc(12px * var(--ui-font-scale));
  color: var(--ui-muted);
  line-height: 1;
  font-weight: 600;
  -webkit-text-fill-color: currentColor;
  cursor: help;
}
.settings-help-trigger:hover,
.settings-help-trigger:focus-visible {
  color: var(--ui-accent);
  border-color: var(--ui-accent);
}
.settings-help-content {
  display: none;
  position: fixed;
  inset: auto;
  margin: 0;
  z-index: 10000;
  box-sizing: border-box;
  width: max-content;
  max-width: min(340px, calc(100vw - 16px));
  max-height: calc(100dvh - 16px);
  overflow-y: auto;
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-line-soft);
  border-radius: var(--ui-radius-sm);
  background: var(--bg-card-solid);
  color: var(--ui-text);
  white-space: pre-line;
  text-align: start;
  font: normal calc(12px * var(--ui-font-scale))/1.65 var(--font-base);
  -webkit-text-fill-color: currentColor;
  box-shadow: var(--shadow-md);
}
.settings-help-content.is-open {
  display: block;
}
</style>
