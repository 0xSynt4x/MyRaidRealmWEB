<template>
  <div class="trace-console">
    <div class="trace-tools">
      <div class="trace-filters" role="group" :aria-label="t('contentCenter.aiDebug.messageListTitle')">
        <button
          v-for="option in filters"
          :key="option.key"
          type="button"
          :aria-pressed="filter === option.key"
          @click="filter = option.key"
        >
          {{ option.label }} <span>{{ option.count }}</span>
        </button>
      </div>
      <label class="trace-search">
        <i class="ti ti-search" aria-hidden="true"></i>
        <input
          v-model.trim="query"
          type="search"
          :aria-label="t('contentCenter.aiDebug.search')"
          :placeholder="t('contentCenter.aiDebug.search')"
        />
      </label>
      <button
        v-if="filter === 'failed' && failuresStore.failures.length"
        type="button"
        class="trace-clear"
        :aria-label="t('contentCenter.aiDebug.failureClearConfirmTitle')"
        :title="t('contentCenter.aiDebug.failureClearConfirmTitle')"
        @click="clearFailures"
      >
        <i class="ti ti-trash" aria-hidden="true"></i>
      </button>
    </div>

    <div v-if="!groups.length" class="trace-empty" role="status">
      <i class="ti ti-bug" aria-hidden="true"></i>
      {{ query ? t('contentCenter.aiDebug.noResults') : t('contentCenter.aiDebug.empty') }}
    </div>
    <section v-for="group in groups" :key="group.date" class="trace-day">
      <h4>{{ group.date }}</h4>
      <article
        v-for="row in group.rows"
        :key="row.id"
        class="trace-row"
        :class="{ 'is-open': selected?.id === row.id, 'has-error': row.failed }"
      >
        <div class="trace-line">
          <button class="trace-identity" type="button" :aria-expanded="selected?.id === row.id" @click="toggle(row)">
            <i :class="['ti', row.failed ? 'ti-alert-triangle' : 'ti-circle-check']" aria-hidden="true"></i>
            <strong v-if="row.message">#{{ row.message.message_id }}</strong>
            <strong v-else>{{ row.failure?.http_status || t('contentCenter.aiDebug.failed') }}</strong>
            <time v-if="row.timestamp" :datetime="row.time">{{ timeFormat.format(row.timestamp) }}</time>
          </button>
          <div class="trace-stages">
            <button
              v-for="pass in row.passes"
              :key="pass.kind"
              type="button"
              :class="['trace-stage', pass.kind, { 'has-error': row.failure || pass.trace.error_message }]"
              :aria-pressed="selected?.id === row.id && activePass?.kind === pass.kind"
              :title="pass.trace.api_label"
              @click="toggle(row, pass.kind)"
            >
              <i :class="['ti', stageLabels[pass.kind].icon]" aria-hidden="true"></i>
              {{ stageLabels[pass.kind].label }}
            </button>
          </div>
          <button
            type="button"
            class="trace-toggle"
            :aria-expanded="selected?.id === row.id"
            :aria-label="t('contentCenter.aiDebug.details')"
            @click="toggle(row)"
          >
            <i class="ti ti-chevron-down" aria-hidden="true"></i>
          </button>
        </div>
        <AiDebugInspector
          v-if="selected?.id === row.id && activePass"
          :key="activePass.kind"
          :trace="activePass.trace"
          :failure="row.failure"
          :final-content="row.message?.raw_content"
        />
      </article>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from '../../i18n';
import { useAiDebugFailuresStore } from '../../stores/aiDebugFailures';
import { useMessagesStore, type MessageRecord } from '../../stores/messages';
import { useNotificationStore } from '../../stores/notification';
import { debugPasses, type DebugPass } from '../../utils/aiDebugTraceView';
import { onDebugFailureAdded, type StandaloneAiDebugFailureRecord } from '../../utils/standaloneAiDebugFailures';
import AiDebugInspector from './AiDebugInspector.vue';

type Row = {
  id: string;
  time: string;
  timestamp: number;
  passes: DebugPass[];
  failed: boolean;
  message?: MessageRecord;
  failure?: StandaloneAiDebugFailureRecord;
};

const { t, locale } = useI18n();
const messages = useMessagesStore();
const failuresStore = useAiDebugFailuresStore();
const notifications = useNotificationStore();
const query = ref('');
const filter = ref<'all' | 'replies' | 'failed'>('all');
const selection = ref<{ id: string; kind: DebugPass['kind'] } | null>(null);
const stageLabels = computed(() => ({
  main: { label: t('contentCenter.aiDebug.passMainShort'), icon: 'ti-send' },
  variable: { label: t('contentCenter.aiDebug.passVariableUpdateShort'), icon: 'ti-refresh' },
  review: { label: t('contentCenter.aiDebug.passReviewTitle'), icon: 'ti-search' },
  revise: { label: t('contentCenter.aiDebug.passReviseTitle'), icon: 'ti-feather' },
  lottery: { label: t('contentCenter.aiDebug.lottery'), icon: 'ti-dice' },
  map: { label: t('contentCenter.aiDebug.map'), icon: 'ti-map-pin' },
}));
const timeFormat = computed(() => new Intl.DateTimeFormat(locale.value, { timeStyle: 'medium', hour12: false }));
const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }));

const rows = computed(() => {
  const entries: Row[] = messages.debugReplies.map(message => {
    const passes = debugPasses(message);
    const time = passes.reduce((latest, pass) => {
      const requested = pass.trace.requested_at;
      return Date.parse(requested) > (Date.parse(latest) || 0) ? requested : latest;
    }, message.createdAt ?? '');
    return {
      id: `reply-${message.message_id}-${message.createdAt}`,
      message,
      passes,
      time,
      timestamp: Date.parse(time) || 0,
      failed: passes.some(pass => !!pass.trace.error_message),
    };
  });
  const failureKinds = { main_pass: 'main', variable_update_pass: 'variable', lottery_pass: 'lottery', map_pass: 'map' } as const;
  for (const failure of failuresStore.failures) {
    entries.push({
      id: `failure-${failure.id}`,
      failure,
      passes: [{ kind: failureKinds[failure.pass], trace: failure.trace }],
      time: failure.occurred_at,
      timestamp: Date.parse(failure.occurred_at) || 0,
      failed: true,
    });
  }
  return entries.sort((a, b) => b.timestamp - a.timestamp);
});

const matches = computed(() => {
  const needle = query.value.toLowerCase();
  if (!needle) return rows.value;
  return rows.value.filter(row => {
    const fields = [row.message && `#${row.message.message_id}`, row.message?.model, row.failure?.http_status];
    return fields.some(value => value != null && String(value).toLowerCase().includes(needle)) ||
      row.passes.some(({ kind, trace }) =>
        [stageLabels.value[kind].label, trace.api_label, trace.error_message].some(value => value?.toLowerCase().includes(needle)),
      );
  });
});

const filters = computed(() => [
  { key: 'all', label: t('contentCenter.aiDebug.all'), count: matches.value.length },
  { key: 'replies', label: t('contentCenter.aiDebug.replies'), count: matches.value.filter(row => row.message).length },
  { key: 'failed', label: t('contentCenter.aiDebug.failed'), count: matches.value.filter(row => row.failed).length },
] as const);
const filtered = computed(() => matches.value.filter(row => {
  if (filter.value === 'replies') return !!row.message;
  if (filter.value === 'failed') return row.failed;
  return true;
}));
const groups = computed(() => {
  const days = new Map<string, Row[]>();
  for (const row of filtered.value) {
    const date = row.timestamp ? dateFormat.value.format(row.timestamp) : t('common.notAvailable');
    if (!days.has(date)) days.set(date, []);
    days.get(date)!.push(row);
  }
  return Array.from(days, ([date, rows]) => ({ date, rows }));
});
const selected = computed(() => filtered.value.find(row => row.id === selection.value?.id));
const activePass = computed(() => selected.value?.passes.find(pass => pass.kind === selection.value?.kind));
watch(activePass, pass => {
  if (!pass) selection.value = null;
});

function toggle(row: Row, kind?: DebugPass['kind']) {
  if (selected.value?.id === row.id && (!kind || activePass.value?.kind === kind)) {
    selection.value = null;
    return;
  }
  const first = row.passes.find(pass => pass.trace.error_message) ?? row.passes[0];
  selection.value = { id: row.id, kind: kind ?? first.kind };
}

async function clearFailures() {
  if (await notifications.confirm({
    title: t('contentCenter.aiDebug.failureClearConfirmTitle'),
    message: t('contentCenter.aiDebug.failureClearConfirmMessage'),
    type: 'warning',
  })) failuresStore.clear();
}

onMounted(() => failuresStore.refresh());
onUnmounted(onDebugFailureAdded(failuresStore.refresh));
</script>

<style scoped>
.trace-console {
  --trace-danger: color-mix(in srgb, var(--accent-danger) 73%, var(--ui-text));
  --trace-good: color-mix(in srgb, var(--accent-success) 78%, var(--ui-text));
  --trace-rule: color-mix(in srgb, var(--ui-text) 13%, transparent);
  --trace-inset: color-mix(in srgb, var(--ui-text) 5%, transparent);
  color: var(--ui-text);
  font-size: calc(var(--ui-fs-body) * var(--ui-font-scale));
  line-height: var(--ui-leading-ui);
  min-width: 0;
}
.trace-tools, .trace-filters, .trace-search, .trace-line, .trace-stages, button, h4, .trace-empty {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
}
button, input {
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  min-width: 0;
}
button {
  justify-content: center;
  cursor: pointer;
  padding: 0;
  min-height: 2.6em;
  border-radius: var(--ui-radius-sm);
}
button:focus-visible, .trace-search:focus-within {
  outline: 2px solid var(--ui-accent);
  outline-offset: 1px;
}
.trace-tools { flex-wrap: wrap; justify-content: space-between; }
.trace-filters, .trace-search {
  border: 1px solid var(--trace-rule);
  border-radius: var(--ui-radius-md);
  background: var(--trace-inset);
}
.trace-filters { padding: var(--ui-space-1); gap: var(--ui-space-1); flex-wrap: wrap; }
.trace-filters button { padding-inline: var(--ui-space-3); font-weight: 600; flex: auto; }
.trace-filters span, .trace-identity, time { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.trace-filters span { font-size: .92em; }
.trace-filters [aria-pressed='true'] { background: var(--ui-accent); color: var(--ui-on-accent); }
.trace-search { padding-inline: var(--ui-space-3); min-height: 3.2em; flex: 1 1 12em; max-width: 22em; }
.trace-search i { font-size: 1.2em; color: var(--ui-muted); }
.trace-search input { width: 100%; outline: 0; padding-block: var(--ui-space-2); }
.trace-search input::placeholder { color: var(--ui-muted); }
.trace-clear, .trace-toggle { flex: none; width: 2.5em; }
.trace-clear { color: var(--trace-danger); }
.trace-day h4 {
  margin: var(--ui-space-4) 0 var(--ui-space-2);
  font-size: calc(var(--ui-fs-label) * var(--ui-font-scale));
  font-weight: 500;
  color: var(--ui-muted);
}
.trace-day h4::after { content: ''; flex: 1; height: 1px; background: var(--trace-rule); }
.trace-row { position: relative; border-radius: var(--ui-radius-md); }
.trace-row + .trace-row { margin-top: var(--ui-space-1); }
.trace-row.is-open { background: var(--ui-surface-2); box-shadow: inset 0 0 0 1px var(--trace-rule); }
.trace-line { padding: var(--ui-space-2); border-radius: inherit; }
.is-open .trace-line { background: var(--ui-accent-soft); border-radius: var(--ui-radius-md) var(--ui-radius-md) 0 0; }
.trace-identity { min-width: max-content; justify-content: start; padding-inline: var(--ui-space-1); }
.trace-identity i { color: var(--trace-good); font-size: 1.3em; }
.trace-identity strong { min-width: 4.5ch; text-align: start; }
.trace-identity time { color: var(--ui-muted); font-size: .94em; }
.trace-stages { flex: 1; flex-wrap: wrap; gap: var(--ui-space-1); }
.trace-stage {
  gap: var(--ui-space-1);
  padding-inline: var(--ui-space-2);
  color: var(--ui-text);
  font-size: calc(12px * var(--ui-font-scale));
}
.trace-stage i { color: var(--ui-accent); font-size: 1.15em; }
.trace-stage.variable i { color: var(--trace-good); }
.trace-stage.review i, .trace-stage.revise i { color: var(--accent-secondary); }
.trace-row.has-error .trace-identity i, .trace-row.has-error strong, .trace-stage.has-error i { color: var(--trace-danger); }
.trace-stage[aria-pressed='true'] { background: var(--card-bg-strong); box-shadow: inset 0 0 0 1px var(--trace-rule); font-weight: 600; }
.trace-toggle { color: var(--ui-muted); }
.is-open .trace-toggle i { transform: rotate(180deg); }
.trace-empty { flex-direction: column; padding: var(--ui-space-6); color: var(--ui-muted); }
.trace-empty i { font-size: 2em; }
@media (hover: hover) {
  .trace-row:not(.is-open):hover, button:hover { background: var(--trace-inset); }
}
@container (max-width: 530px) {
  .trace-filters { flex: 1 0 100%; }
  .trace-filters button { padding-inline: var(--ui-space-1); gap: var(--ui-space-1); }
  .trace-search { max-width: none; }
  .trace-line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0; }
  .trace-identity { justify-content: start; }
  .trace-identity time { margin-left: auto; }
  .trace-toggle { grid-area: 1 / 2; }
  .trace-stages { grid-column: 1 / -1; }
}
</style>
