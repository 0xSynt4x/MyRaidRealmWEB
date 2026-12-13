<template>
  <div class="inspector">
    <details class="connection">
      <summary>
        <span>{{ trace.api_label || trace.api_mode }}</span>
        <code v-if="status">HTTP {{ status }}</code>
        <i aria-hidden="true" class="ti ti-chevron-down"></i>
      </summary>
      <dl>
        <dt>{{ t('contentCenter.aiDebug.metaRequestedAt') }}</dt>
        <dd>{{ requestedAt }}</dd>
        <dt>{{ t('contentCenter.aiDebug.metaApiMode') }}</dt>
        <dd>{{ trace.api_mode }}</dd>
        <dt>{{ t('contentCenter.aiDebug.metaTransport') }}</dt>
        <dd>{{ transportModeLabel(trace.transport_mode) }}<span v-if="trace.via_relay"> · {{ t('contentCenter.aiDebug.metaViaRelay') }}</span></dd>
        <template v-if="trace.api_url">
          <dt>{{ t('contentCenter.aiDebug.metaApiUrl') }}</dt>
          <dd>{{ trace.api_url }}</dd>
        </template>
      </dl>
    </details>
    <div v-if="failure" class="attempt">
      {{ t('contentCenter.aiDebug.failureAttemptLabel', { index: failure.attempt, total: failure.total_attempts }) }}
    </div>
    <div v-if="active" class="view-bar">
      <div class="views" role="group" :aria-label="t('contentCenter.aiDebug.details')">
        <button
          v-for="view in views"
          :key="view.key"
          type="button"
          :aria-pressed="active.key === view.key"
          :class="{ error: view.key === 'error' }"
          @click="chosen = view.key"
        >{{ view.label }}</button>
      </div>
      <button
        type="button"
        class="copy"
        :title="t('contentCenter.aiDebug.copy')"
        :aria-label="t('contentCenter.aiDebug.copy')"
        @click="copy"
      ><i class="ti ti-copy" aria-hidden="true"></i></button>
    </div>
    <div v-if="active" :key="active.key" class="reader" tabindex="0" role="region" :aria-label="active.label">
      <template v-if="active.key === 'messages'">
        <section v-for="item in messages" :key="item.index" class="sent-message">
          <h5 :class="item.roleTone">{{ item.roleLabel }} <small>#{{ item.index }}</small></h5>
          <pre>{{ item.content }}</pre>
        </section>
      </template>
      <template v-else-if="active.key === 'body'">
        <dl v-if="body.summaryRows.length">
          <template v-for="item in body.summaryRows" :key="item.label">
            <dt>{{ item.label }}</dt><dd>{{ item.value }}</dd>
          </template>
        </dl>
        <details v-if="body.summaryRows.length" class="payload">
          <summary>{{ t('contentCenter.aiDebug.source') }}</summary>
          <pre>{{ active.text }}</pre>
        </details>
        <pre v-else>{{ active.text }}</pre>
      </template>
      <pre v-else :class="{ error: active.key === 'error', raw: active.key === 'raw' }">{{ active.text }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from '../../i18n';
import { useNotificationStore } from '../../stores/notification';
import { buildReadableDebugRequestBodyView, buildReadableDebugRequestMessages, readableDebugPassResponse, transportModeLabel } from '../../utils/aiDebugTraceView';
import type { StandaloneAiDebugPassTrace } from '../../utils/standaloneAiDebug';
import type { StandaloneAiDebugFailureRecord } from '../../utils/standaloneAiDebugFailures';

const props = defineProps<{
  trace: StandaloneAiDebugPassTrace;
  failure?: StandaloneAiDebugFailureRecord;
  finalContent?: string;
}>();
const { t, locale } = useI18n();
const notifications = useNotificationStore();
const chosen = ref('');
const status = computed(() => props.failure?.http_status ?? props.trace.http_status);
const requestedAt = computed(() => {
  const date = new Date(props.trace.requested_at);
  return Number.isNaN(date.getTime()) ? props.trace.requested_at : date.toLocaleString(locale.value);
});
const messages = computed(() => buildReadableDebugRequestMessages(props.trace.request_messages));
const body = computed(() => buildReadableDebugRequestBodyView(props.trace.request_body_text));
const views = computed(() => {
  const trace = props.trace;
  const sections = [];
  if (trace.error_message || props.failure) {
    sections.push({key: 'error', label: t('contentCenter.aiDebug.errorLabel'), text: trace.error_message || t('contentCenter.aiDebug.failureSectionTitle')});
  }
  if (trace.request_messages?.length) {
    sections.push({key: 'messages', label: t('contentCenter.aiDebug.requestMessagesTitle'), text: ''});
  }
  if (trace.request_body_text) {
    sections.push({key: 'body', label: t('contentCenter.aiDebug.requestBodyTitle'), text: trace.request_body_text});
  }
  if (trace.extracted_text || trace.raw_response_text) {
    const response = readableDebugPassResponse(trace);
    if (response !== t('common.notAvailable')) {
      sections.push({key: 'response', label: t('contentCenter.aiDebug.response'), text: response});
    }
    if (trace.raw_response_text && response !== trace.raw_response_text) {
      sections.push({key: 'raw', label: t('contentCenter.aiDebug.rawResponseTitle'), text: trace.raw_response_text});
    }
  }
  if (props.finalContent) {
    sections.push({key: 'final', label: t('contentCenter.aiDebug.finalRawContentTitle'), text: props.finalContent});
  }
  return sections;
});
const active = computed(() => views.value.find(view => view.key === chosen.value) ?? views.value[0]);

async function copy() {
  const text = active.value.key === 'messages' ? JSON.stringify(props.trace.request_messages, null, 2) : active.value.text;
  try {
    await navigator.clipboard.writeText(text);
    notifications.success(t('contentCenter.aiDebug.copied'));
  } catch {
    notifications.error(t('contentCenter.aiDebug.copyFailed'));
  }
}
</script>

<style scoped>
.inspector { padding: var(--ui-space-3); min-width: 0; }
.connection summary, .view-bar, .views, button { display: flex; align-items: center; gap: var(--ui-space-2); }
summary, button { cursor: pointer; color: inherit; font: inherit; }
summary, button, .reader { border-radius: var(--ui-radius-sm); }
:is(summary, button, .reader):focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
.connection summary { list-style: none; min-height: 2.6em; }
.connection summary::-webkit-details-marker { display: none; }
.connection summary span { flex: 1; overflow-wrap: anywhere; font-weight: 600; }
.connection[open] summary i { transform: rotate(180deg); }
code, small, .payload pre, .raw { font-family: var(--font-mono); }
code, .attempt, dt, small { color: var(--ui-muted); font-size: calc(var(--ui-fs-label) * var(--ui-font-scale)); }
dl { display: grid; grid-template-columns: fit-content(40%) minmax(0, 1fr); gap: var(--ui-space-2) var(--ui-space-4); margin: var(--ui-space-2) 0; }
dd, dt { margin: 0; overflow-wrap: anywhere; }
.view-bar { justify-content: space-between; margin-block: var(--ui-space-2); border-bottom: 1px solid var(--trace-rule); }
.views { flex-wrap: wrap; gap: var(--ui-space-1); }
button {
  justify-content: center;
  border: 0;
  padding: var(--ui-space-2);
  background: transparent;
  color: var(--ui-muted);
  min-height: 2.7em;
}
button[aria-pressed='true'] { color: var(--ui-accent); font-weight: 600; box-shadow: inset 0 -2px currentColor; border-radius: 0; }
button:hover { color: var(--ui-text); background: var(--trace-inset); }
.copy { color: var(--ui-text); font-size: 1.12em; }
.reader {
  max-height: min(46vh, 34em);
  overflow: auto;
  overscroll-behavior: contain;
  padding: var(--ui-space-3);
  color: var(--ui-text);
  background: var(--trace-inset);
  user-select: text;
  -webkit-user-select: text;
}
pre { margin: 0; font: inherit; font-size: calc(var(--ui-fs-opt) * var(--ui-font-scale)); line-height: 1.75; white-space: pre-wrap; overflow-wrap: anywhere; }
.error, button.error[aria-pressed='true'] { color: var(--trace-danger); }
.sent-message + .sent-message { border-top: 1px solid var(--trace-rule); margin-top: var(--ui-space-3); padding-top: var(--ui-space-3); }
h5 { margin: 0 0 var(--ui-space-1); font-size: inherit; color: var(--ui-accent); }
h5.user { color: var(--trace-good); }
h5.assistant { color: var(--accent-secondary); }
.payload summary { padding-block: var(--ui-space-2); color: var(--ui-accent); }
@container (max-width: 530px) {
  .inspector { padding: var(--ui-space-2); }
  button { padding-inline: var(--ui-space-1); }
  .reader { padding: var(--ui-space-2); }
}
</style>
