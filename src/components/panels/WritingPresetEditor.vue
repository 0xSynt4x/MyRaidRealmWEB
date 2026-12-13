<template>
  <div class="writing-presets">
    <template v-if="!draft">
      <section class="writing-card current-preset">
        <div class="writing-head">
          <div>
            <span class="caption">{{ t('contentCenter.presets.active') }}</span>
            <h4>{{ presetName(active) }}</h4>
          </div>
          <button v-if="active.kind === 'imported'" type="button" class="ghost-btn" @click="startEdit(active)">
            {{ t('contentCenter.presets.edit') }}
          </button>
        </div>
        <dl class="writing-facts">
          <div v-for="fact in facts" :key="fact.label">
            <dt>{{ fact.label }}</dt>
            <dd>{{ fact.value }}</dd>
          </div>
        </dl>
        <button ref="copyButton" type="button" class="primary-btn" @click="startEdit(active, true)">
          {{ t('contentCenter.presets.copy') }}
        </button>
      </section>
      <section class="writing-card">
        <div class="writing-head">
          <h4>{{ t('contentCenter.presets.library') }}</h4>
          <button type="button" class="ghost-btn" :disabled="importing" @click="fileInput?.click()">
            <i class="ti ti-file-import" aria-hidden="true"></i>{{ t('contentCenter.presets.import') }}
          </button>
          <input ref="fileInput" hidden type="file" accept=".json,application/json" @change="importFile" />
        </div>
        <ul>
          <li v-for="{ preset, summary } in libraryRows" :key="preset.id" class="library-row">
            <button
              class="preset-select"
              type="button"
              :aria-pressed="preset.id === active.id"
              @click="activate(preset)"
            >
              <span
                ><strong>{{ presetName(preset) }}</strong
                ><small>{{ summary }}</small></span
              >
              <span class="state">{{
                preset.id === active.id ? t('contentCenter.presets.active') : t('contentCenter.presets.use')
              }}</span>
            </button>
            <div v-if="preset.kind === 'imported'" class="rule-actions">
              <button
                :id="`${fieldId}-edit-${preset.id}`"
                type="button"
                class="ghost-btn"
                :aria-label="t('contentCenter.presets.editItem', { name: presetName(preset) })"
                @click="startEdit(preset)"
              >
                {{ t('contentCenter.presets.editShort') }}
              </button>
              <button
                type="button"
                class="ghost-btn"
                :aria-label="t('contentCenter.presets.remove', { name: presetName(preset) })"
                @click="removePreset(preset)"
              >
                {{ t('common.delete') }}
              </button>
            </div>
          </li>
        </ul>
        <p class="caption">{{ t('contentCenter.presets.importHint') }}</p>
      </section>
    </template>

    <form v-else class="writing-card" aria-labelledby="writing-title" @submit.prevent="save">
      <div class="writing-head">
        <h4 id="writing-title" ref="formTitle" tabindex="-1">{{ title }}</h4>
        <button type="button" class="ghost-btn" @click="closeEditor">{{ t('common.cancel') }}</button>
      </div>
      <label class="field"
        >{{ t('contentCenter.presets.name') }}
        <input v-model="name" name="name" required pattern=".*\S.*" />
      </label>
      <fieldset>
        <legend>{{ t('contentCenter.presets.perspective') }}</legend>
        <div class="seg-control">
          <label v-if="allowOriginalView" :class="{ chosen: perspective === '' }">
            <input
              type="radio"
              name="perspective"
              value=""
              :checked="perspective === ''"
              @change="chooseWritingOption(draft, perspectives, '')"
            />
            {{ t('contentCenter.presets.original') }}
          </label>
          <label v-for="(id, index) in perspectives" :key="id" :class="{ chosen: perspective === id }">
            <input
              type="radio"
              name="perspective"
              :value="id"
              :checked="perspective === id"
              @change="chooseWritingOption(draft, perspectives, id)"
            />
            {{ perspectiveLabels[index] }}
          </label>
        </div>
        <p class="sample" aria-live="polite">{{ example }}</p>
      </fieldset>
      <label class="field"
        >{{ t('contentCenter.presets.style') }}
        <select
          name="style"
          :value="style"
          @change="chooseWritingOption(draft, styles, ($event.target as HTMLSelectElement).value)"
        >
          <option v-if="style === null" disabled :value="null">{{ t('contentCenter.presets.multiple') }}</option>
          <option value="">{{ t('contentCenter.presets.defaultStyle') }}</option>
          <option v-for="id in styles" :key="id" :value="id">{{ styleName(id) }}</option>
        </select>
      </label>
      <div class="field">
        <label :for="`${fieldId}-style`">{{ t('contentCenter.presets.styleText') }}</label>
        <textarea
          :id="`${fieldId}-style`"
          ref="styleInput"
          v-model="styleText"
          name="styleText"
          :rows="style ? 6 : 3"
          :disabled="style === null"
          :placeholder="style === null ? t('contentCenter.presets.multiple') : t('contentCenter.presets.styleHint')"
          :aria-invalid="styleInvalid"
          @input="styleInvalid = false"
        />
        <p v-if="styleInvalid" role="alert">{{ t('contentCenter.presets.emptyStyle') }}</p>
      </div>
      <fieldset v-if="range">
        <legend>{{ t('contentCenter.presets.length') }}</legend>
        <label class="check"
          ><input v-model="limitLength" type="checkbox" name="limit" />{{ t('contentCenter.presets.useRange') }}</label
        >
        <div v-if="limitLength" class="word-range">
          <label class="field"
            >{{ t('contentCenter.presets.min')
            }}<input v-model.number="range.min" name="min" type="number" min="1" required
          /></label>
          <label class="field"
            >{{ t('contentCenter.presets.max')
            }}<input v-model.number="range.max" name="max" type="number" :min="range.min || 1" required
          /></label>
        </div>
      </fieldset>
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="submit" class="primary-btn">
        {{ editingInactive ? t('common.save') : t('contentCenter.presets.save') }}
      </button>
      <details class="advanced">
        <summary>{{ t('contentCenter.presets.advanced') }}</summary>
        <div class="rules">
          <button type="button" class="ghost-btn" @click="addRule">{{ t('contentCenter.presets.add') }}</button>
          <details
            v-for="(rule, index) in advancedRules"
            :key="rule.id"
            class="rule"
            :open="rule.id === lastAdded"
            :data-rule="rule.id"
          >
            <summary>
              {{ rule.prompt.name || (rule.id === customStyleId ? styleName(rule.id) : t('contentCenter.presets.rule')) }}
              <small>{{ rule.enabled ? t('common.enabled') : t('common.disabled') }}</small>
            </summary>
            <div class="rule-editor">
              <label v-if="!isChoice(rule.id)" class="check">
                <input type="checkbox" :checked="rule.enabled" @change="toggleRule(rule)" />{{
                  t('contentCenter.presets.enable')
                }}
              </label>
              <label class="field">{{ t('contentCenter.presets.rule') }}<input v-model="rule.prompt.name" /></label>
              <label v-if="rule.id !== 'main'" class="field"
                >{{ t('contentCenter.presets.role') }}
                <select
                  :value="rule.prompt.role || (rule.prompt.system_prompt ? 'system' : 'user')"
                  @change="changeRole(rule, $event)"
                >
                  <option value="user">{{ t('contentCenter.presets.user') }}</option>
                  <option value="system">{{ t('contentCenter.presets.system') }}</option>
                  <option value="assistant">{{ t('contentCenter.presets.assistant') }}</option>
                </select>
              </label>
              <label v-if="!styles.includes(rule.id)" class="field"
                >{{ t('contentCenter.presets.text') }}<textarea v-model="rule.prompt.content" rows="6" />
              </label>
              <div v-if="rule.id !== 'main'" class="rule-actions">
                <button type="button" class="ghost-btn" :disabled="!canMove(index, -1)" @click="moveRule(index, -1)">
                  {{ t('contentCenter.presets.up') }}
                </button>
                <button type="button" class="ghost-btn" :disabled="!canMove(index, 1)" @click="moveRule(index, 1)">
                  {{ t('contentCenter.presets.down') }}
                </button>
                <button
                  v-if="rule.id.startsWith('custom:') || rule.id.startsWith('custom_prompt_')"
                  type="button"
                  class="ghost-btn"
                  @click="deleteRule(rule)"
                >
                  {{ t('common.delete') }}
                </button>
              </div>
            </div>
          </details>
        </div>
      </details>
    </form>
    <p v-if="status" role="status">{{ status }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onActivated, ref, shallowRef, useId, watch } from 'vue';
import { useI18n } from '../../i18n';
import { useNotificationStore } from '../../stores/notification';
import {
  deleteImportedStandaloneTavernPreset,
  getStandaloneTavernPresetLibraryItems,
  loadStandaloneTavernPresetLibrary,
  resolveOrderedStandaloneTavernPrompts,
  saveImportedStandaloneTavernPreset,
  selectStandaloneTavernPreset,
  updateImportedStandaloneTavernPreset,
  type StandaloneTavernPresetLibraryItem as Preset,
} from '../../utils/standaloneTavernPreset';
import {
  addWritingRule,
  chooseWritingOption,
  createWritingDraft,
  customStyleId,
  importWritingDraft,
  perspectives,
  readWordRange,
  setWordRange,
  styles,
  templateRule,
  wordCountId,
  writingRules,
  type WritingDraft,
} from '../../utils/writingPreset';

type Rule = ReturnType<typeof writingRules>[number];
const { t } = useI18n();
const fieldId = useId();
const notification = useNotificationStore();
const stored = shallowRef(loadStandaloneTavernPresetLibrary());
const library = computed(() => getStandaloneTavernPresetLibraryItems(stored.value));
const active = computed(
  () => library.value.find(preset => preset.id === stored.value.activePresetId) ?? library.value[0],
);
const draft = ref<WritingDraft | null>(null);
const name = ref('');
const title = ref('');
const editId = ref('');
const editingInactive = computed(() => !!editId.value && editId.value !== active.value.id);
const lastAdded = ref('');
const error = ref('');
const status = ref('');
const importing = ref(false);
const range = ref<ReturnType<typeof readWordRange>>(null);
const limitLength = ref(false);
const allowOriginalView = ref(false);
const fileInput = ref<HTMLInputElement>();
const formTitle = ref<HTMLElement>();
const copyButton = ref<HTMLButtonElement>();
const styleInput = ref<HTMLTextAreaElement>();
const styleInvalid = ref(false);
const perspectiveLabels = computed(() => [
  t('contentCenter.presets.first'),
  t('contentCenter.presets.second'),
  t('contentCenter.presets.third'),
]);
const rules = computed(() => (draft.value ? writingRules(draft.value) : []));
const perspective = computed(() => selected(rules.value, perspectives));
const style = computed(() => selected(rules.value, styles));
const styleRule = computed(() => rules.value.find(rule => rule.id === style.value));
const styleText = computed({
  get: () => styleRule.value?.prompt.content ?? '',
  set(value: string) {
    if (!draft.value || style.value === null) return;
    if (!style.value && value.trim()) chooseWritingOption(draft.value, styles, customStyleId);
    if (styleRule.value) styleRule.value.prompt.content = value;
  },
});
watch(style, () => (styleInvalid.value = false));
const example = computed(() => {
  if (perspective.value === null) return t('contentCenter.presets.multiple');
  return (
    [
      t('contentCenter.presets.sampleFirst'),
      t('contentCenter.presets.sampleSecond'),
      t('contentCenter.presets.sampleThird'),
    ][perspectives.indexOf(perspective.value)] ?? t('contentCenter.presets.original')
  );
});
const advancedRules = computed(() =>
  rules.value.filter(rule => {
    if (rule.id === wordCountId && range.value) return false;
    return !isChoice(rule.id) || rule.enabled;
  }),
);
const libraryRows = computed(() =>
  library.value.map(preset => {
    const facts = describe(preset);
    return { preset, facts, summary: facts.map(fact => fact.value).join(' · ') };
  }),
);
const facts = computed(() => libraryRows.value.find(row => row.preset.id === active.value.id)?.facts ?? []);

function presetName(preset: Preset) {
  return preset.sourceName.replace(/\.json$/i, '') || preset.sourceName;
}

function styleName(id: string) {
  if (id === customStyleId) return t('contentCenter.presets.customStyle');
  return (templateRule(id).name ?? '').replace(/^✍️\s*/, '');
}

function selected(entries: Pick<Rule, 'id' | 'enabled'>[], group: string[]) {
  const choices = entries.filter(rule => rule.enabled && group.includes(rule.id));
  return choices.length > 1 ? null : (choices[0]?.id ?? '');
}

function isChoice(id: string) {
  return perspectives.includes(id) || styles.includes(id);
}

function describe(preset: Preset) {
  const prompts = resolveOrderedStandaloneTavernPrompts(preset.document);
  const entries = prompts.map(prompt => ({ id: prompt.identifier ?? '', enabled: prompt.enabledInOrder }));
  const view = selected(entries, perspectives);
  const chosenStyle = selected(entries, styles);
  const length = entries.some(rule => rule.enabled && rule.id === wordCountId) && readWordRange({ prompts });
  return [
    {
      label: t('contentCenter.presets.perspective'),
      value:
        view === null
          ? t('contentCenter.presets.multiple')
          : (perspectiveLabels.value[perspectives.indexOf(view)] ?? t('contentCenter.presets.original')),
    },
    {
      label: t('contentCenter.presets.style'),
      value:
        chosenStyle === null
          ? t('contentCenter.presets.multiple')
          : chosenStyle
            ? styleName(chosenStyle)
            : t('contentCenter.presets.defaultStyle'),
    },
    {
      label: t('contentCenter.presets.length'),
      value: length ? t('contentCenter.presets.range', { ...length }) : t('contentCenter.presets.original'),
    },
  ];
}

function refresh() {
  stored.value = loadStandaloneTavernPresetLibrary();
}
onActivated(refresh);

function openDraft(copy: WritingDraft, initialName: string, heading: string, id = '') {
  name.value = initialName;
  editId.value = id;
  title.value = heading;
  range.value = readWordRange(copy);
  const entries = writingRules(copy);
  limitLength.value = entries.some(rule => rule.id === wordCountId && rule.enabled);
  allowOriginalView.value = selected(entries, perspectives) === '';
  lastAdded.value = error.value = status.value = '';
  draft.value = copy;
  void nextTick(() => formTitle.value?.focus());
}

function startEdit(preset: Preset, copy = false) {
  const base = presetName(preset);
  const initialName = copy ? t('contentCenter.presets.copyName', { name: base }) : base;
  let unique = initialName;
  for (let n = 2; copy && library.value.some(item => presetName(item) === unique); n++) unique = `${initialName} ${n}`;
  openDraft(
    createWritingDraft(preset.document),
    unique,
    copy ? t('contentCenter.presets.customize', { name: base }) : t('contentCenter.presets.edit'),
    copy ? '' : preset.id,
  );
}

function closeEditor() {
  draft.value = null;
  status.value = '';
  void nextTick(() => {
    const editButton = document.getElementById(`${fieldId}-edit-${editId.value}`);
    (editButton ?? copyButton.value)?.focus();
  });
}

function save() {
  const current = draft.value;
  if (!current) return;
  const sourceName = name.value.trim();
  if (!sourceName) return;
  if (perspective.value === null || style.value === null) {
    error.value = t('contentCenter.presets.multiple');
    return;
  }
  if (style.value && !styleText.value.trim()) {
    error.value = '';
    styleInvalid.value = true;
    styleInput.value?.focus();
    return;
  }
  if (range.value && limitLength.value && !setWordRange(current, range.value.min, range.value.max)) {
    error.value = t('contentCenter.presets.invalidLength');
    return;
  }
  if (range.value && !limitLength.value) {
    const length = rules.value.find(rule => rule.id === wordCountId);
    if (length?.enabled) toggleRule(length);
  }
  if (rules.value.some(rule => rule.enabled && !rule.prompt.content?.trim())) {
    error.value = t('contentCenter.presets.missingText');
    return;
  }
  if (!rules.value.some(rule => rule.enabled)) {
    error.value = t('contentCenter.presets.empty');
    return;
  }
  const payload = { sourceName, document: current.document };
  if (editId.value) updateImportedStandaloneTavernPreset({ ...payload, presetId: editId.value });
  else saveImportedStandaloneTavernPreset({ ...payload, activate: true });
  refresh();
  closeEditor();
  status.value = t(editingInactive.value ? 'contentCenter.presets.updated' : 'contentCenter.presets.saved', {
    name: sourceName,
  });
}

function activate(preset: Preset) {
  if (active.value.id === preset.id) return;
  selectStandaloneTavernPreset(preset.id);
  refresh();
  status.value = '';
}

async function removePreset(preset: Preset) {
  const confirmed = await notification.confirm({
    title: t('common.delete'),
    message: t('contentCenter.presets.confirm', { name: presetName(preset) }),
    type: 'warning',
  });
  if (!confirmed) return;
  deleteImportedStandaloneTavernPreset(preset.id);
  refresh();
  status.value = '';
}

async function importFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  input.value = '';
  importing.value = true;
  try {
    const imported = importWritingDraft(JSON.parse(await file.text()));
    if (draft.value) return;
    if (!imported) {
      status.value = t('contentCenter.presets.invalid');
      return;
    }
    openDraft(imported, file.name.replace(/\.json$/i, '') || file.name, t('contentCenter.presets.importTitle'));
  } catch {
    status.value = t('contentCenter.presets.invalid');
  } finally {
    importing.value = false;
  }
}

function addRule() {
  if (!draft.value) return;
  lastAdded.value = `custom:${Date.now()}`;
  addWritingRule(draft.value, {
    identifier: lastAdded.value,
    name: t('contentCenter.presets.newRule'),
    role: 'user',
    content: '',
    enabled: true,
  });
  void nextTick(() =>
    formTitle.value
      ?.closest('form')
      ?.querySelector<HTMLTextAreaElement>(`[data-rule="${lastAdded.value}"] textarea`)
      ?.focus(),
  );
}

function toggleRule(rule: Rule) {
  rule.item.enabled = rule.prompt.enabled = !rule.enabled;
}

function changeRole(rule: Rule, event: Event) {
  const role = (event.target as HTMLSelectElement).value;
  if (role !== 'system' && role !== 'user' && role !== 'assistant') return;
  rule.prompt.role = role;
  rule.prompt.system_prompt = role === 'system';
}

function canMove(index: number, direction: number) {
  const current = advancedRules.value[index];
  const neighbor = advancedRules.value[index + direction];
  // 不跨越隐藏的历史位置、文风及写作要求首尾。
  return neighbor && neighbor.id !== 'main' && neighbor.index === current.index + direction;
}

function moveRule(index: number, direction: number) {
  if (!draft.value || !canMove(index, direction)) return;
  const order = draft.value.order;
  const from = advancedRules.value[index].index;
  const to = advancedRules.value[index + direction].index;
  order.splice(to, 0, ...order.splice(from, 1));
}

function deleteRule(rule: Rule) {
  if (!draft.value) return;
  const { document, prompts, order } = draft.value;
  order.splice(rule.index, 1);
  if (!document.prompt_order?.some(group => group?.order?.some(item => item?.identifier === rule.id))) {
    prompts.splice(prompts.indexOf(rule.prompt), 1);
  }
}
</script>

<style scoped>
.writing-presets,
.writing-card,
.field,
.rules,
.rule-editor,
.preset-select > span:first-child {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3);
  min-width: 0;
}
.writing-presets {
  --content-center-soft-fill: rgba(var(--accent-primary-rgb), 0.045);
  font-size: calc(13px * var(--ui-font-scale));
  color: var(--ui-text);
  line-height: var(--ui-leading-ui);
  overflow-wrap: anywhere;
}
.writing-card {
  padding: var(--ui-space-4);
  border: 1px solid var(--content-center-surface-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-surface-2);
  box-shadow: var(--content-center-surface-shadow);
}
.current-preset {
  background: var(--content-center-soft-fill);
}
.writing-head,
.library-row,
.preset-select,
.check,
.rule-actions {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  justify-content: space-between;
}
.writing-head,
.library-row,
.rule-actions {
  flex-wrap: wrap;
}
h4,
p,
ul,
dl,
dd,
fieldset {
  margin: 0;
  padding: 0;
}
h4 {
  font-size: calc(16px * var(--ui-font-scale));
}
small,
dt,
.caption {
  font-size: calc(12px * var(--ui-font-scale));
  color: var(--ui-muted);
}
.writing-facts,
.word-range,
.seg-control {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8em), 1fr));
  gap: var(--ui-space-2);
}
dd {
  margin-top: var(--ui-space-1);
  font-weight: 600;
}
button,
input,
select,
textarea {
  font: inherit;
  color: inherit;
  box-sizing: border-box;
}
button,
summary,
.seg-control label,
.check {
  cursor: pointer;
}
button,
.seg-control label {
  border: 1px solid var(--ui-line-soft);
  background: transparent;
  border-radius: var(--ui-radius-sm);
  padding: var(--ui-space-2) var(--ui-space-3);
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
.primary-btn {
  background: var(--ui-accent);
  color: var(--ui-on-accent);
  font-weight: 600;
  min-height: 2.9em;
}
.ghost-btn {
  flex-shrink: 0;
}
.ghost-btn i {
  margin-inline-end: var(--ui-space-1);
}
.ghost-btn:hover:not(:disabled),
.seg-control .chosen,
.preset-select:hover {
  background: var(--ui-accent-soft);
}
.chosen,
.preset-select[aria-pressed='true'] .state {
  color: var(--ui-accent);
  font-weight: 600;
}
.preset-select {
  flex: 1 1 14em;
  min-width: 0;
  text-align: start;
  border: 0;
  padding-inline: var(--ui-space-2);
}
.library-row > .rule-actions {
  margin-inline-start: auto;
  padding-block: var(--ui-space-1);
}
.preset-select > span:first-child,
.field {
  gap: var(--ui-space-1);
}
.state {
  flex-shrink: 0;
}
.library-row + .library-row,
.advanced,
.rule {
  border-top: 1px solid var(--ui-line-soft);
}
.field input,
select,
textarea {
  width: 100%;
  min-width: 0;
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-line-soft);
  border-radius: var(--ui-radius-sm);
  background: var(--content-center-soft-fill);
}
option {
  background: var(--card-bg-strong);
}
fieldset {
  min-width: 0;
  border: 0;
}
legend {
  padding: 0;
  margin-bottom: var(--ui-space-2);
}
.seg-control label,
.check {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-1);
}
.check,
.rule-actions {
  justify-content: flex-start;
}
input[type='radio'],
input[type='checkbox'] {
  accent-color: var(--ui-accent);
  margin: 0;
}
.sample,
.word-range,
.rule-editor {
  margin-top: var(--ui-space-2);
}
.sample {
  padding-inline-start: var(--ui-space-3);
  border-inline-start: 2px solid var(--ui-accent);
  line-height: var(--ui-leading-reading);
  color: var(--ui-muted);
}
summary {
  padding-block: var(--ui-space-3);
}
.advanced > summary {
  font-weight: 600;
}
.rule small {
  margin-inline-start: var(--ui-space-2);
}
textarea {
  resize: vertical;
  line-height: var(--ui-leading-reading);
}
:is(button, input, select, textarea, summary):focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 2px;
}
@media (pointer: coarse) {
  button,
  .seg-control label,
  .check {
    min-height: 48px;
  }
}
</style>
