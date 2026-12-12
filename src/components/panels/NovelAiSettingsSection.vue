<template>
  <div class="novelai-section">
    <h4 class="comfy-divider">
      {{ t('settings.group.connection') }}
      <SettingsHelp :text="[t('settings.novelai.testHint'), t('settings.novelai.manualHint')].join('\n\n')" />
    </h4>
    <!-- 地址与 Key -->
    <div class="setting-row">
      <span class="row-label">{{ t('settings.novelai.baseUrl') }}</span>
      <input
        v-model="novelAi.baseUrl"
        class="text-input"
        type="text"
        spellcheck="false"
        :placeholder="t('settings.novelai.baseUrlPlaceholder')"
      />
      <button class="chip" @click="handleFillOfficial">
        <i class="ti ti-cloud-download"></i>{{ t('settings.novelai.fillOfficial') }}
      </button>
    </div>

    <div class="setting-row">
      <span class="row-label">{{ t('settings.novelai.apiKey') }}</span>
      <input
        v-model="novelAi.apiKey"
        class="text-input"
        type="password"
        spellcheck="false"
        autocomplete="off"
        :placeholder="t('settings.novelai.apiKeyPlaceholder')"
      />
      <button class="chip" :disabled="isTesting" @click="handleTestConnection">
        <i class="ti" :class="isTesting ? 'ti-loader-2 ti-spin' : 'ti-plug'"></i>
        {{ isTesting ? t('settings.novelai.testing') : t('settings.novelai.testConnection') }}
      </button>
    </div>

    <p v-if="connectionMessage" class="comfy-status" :class="`comfy-status--${connectionTone}`">
      <i class="ti" :class="connectionTone === 'ok' ? 'ti-circle-check' : 'ti-alert-triangle'"></i>
      <span>{{ connectionMessage }}</span>
    </p>

    <div class="setting-row">
      <span class="row-label">{{ t('settings.novelai.model') }}</span>
      <select v-model="modelSelectValue" class="comfy-select">
        <optgroup v-if="fetchedModels.length > 0" :label="t('settings.novelai.optionGroup.fetched')">
          <option v-for="model in fetchedModels" :key="model" :value="model">{{ model }}</option>
        </optgroup>
        <optgroup :label="t('settings.novelai.optionGroup.builtin')">
          <option v-for="model in NOVELAI_MODEL_OPTIONS" :key="model" :value="model">{{ model }}</option>
        </optgroup>
        <option :value="CUSTOM_OPTION_VALUE">{{ t('settings.novelai.customOption') }}</option>
      </select>
      <button class="chip" :disabled="isFetchingModels" @click="handleFetchModels">
        <i class="ti" :class="isFetchingModels ? 'ti-loader-2 ti-spin' : 'ti-cloud-download'"></i>
        {{ isFetchingModels ? t('settings.novelai.fetchingModels') : t('settings.novelai.fetchModels') }}
      </button>
    </div>

    <div v-if="isCustomModel" class="setting-row">
      <span class="row-label">{{ t('settings.novelai.customValue') }}</span>
      <input
        v-model="novelAi.model"
        class="text-input"
        type="text"
        spellcheck="false"
        :placeholder="DEFAULT_NOVELAI_MODEL"
      />
    </div>

    <p v-if="modelMessage" class="comfy-status" :class="`comfy-status--${modelTone}`">
      <i class="ti" :class="modelTone === 'ok' ? 'ti-circle-check' : 'ti-alert-triangle'"></i>
      <span>{{ modelMessage }}</span>
    </p>

    <h4 class="comfy-divider">
      {{ t('settings.novelai.generationSection') }}
      <SettingsHelp
        :id="`${fieldId}-size-hint`"
        :text="
          [
            t('settings.novelai.size') + '：' + t(`settings.novelai.sizeHint.${novelAiChannel}`),
            t('settings.novelai.steps') + '：' + t('settings.novelai.stepsHint'),
            t('settings.novelai.scale') + '：' + t('settings.novelai.scaleHint'),
          ].join('\n\n')
        "
      />
    </h4>
    <div class="setting-row">
      <span class="row-label">{{ t('settings.novelai.size') }}</span>
      <div class="size-options">
        <label v-for="option in novelAiSizeOptions" :key="option.id" class="size-option">
          <input v-model="novelAi.sizeId" type="radio" :value="option.id" />
          <span>{{ option.width }}×{{ option.height }}</span>
        </label>
        <label class="size-option">
          <input v-model="novelAi.sizeId" type="radio" value="custom" />
          <span>{{ t('settings.novelai.customSize') }}</span>
        </label>
      </div>
    </div>

    <template v-if="novelAi.sizeId === 'custom'">
      <div class="settings-parameter-grid">
        <div class="setting-row">
          <label class="row-label" :for="`${fieldId}-width`">{{ t('settings.novelai.width') }}</label>
          <input
            :id="`${fieldId}-width`"
            v-model.number="novelAi.customWidth"
            class="number-input size-input"
            type="number"
            :min="novelAiChannel === 'official' ? 64 : 1"
            :step="novelAiChannel === 'official' ? 64 : 1"
            required
            :aria-invalid="showSizeError || undefined"
            :aria-describedby="`${fieldId}-size-hint${showSizeError ? ` ${fieldId}-size-error` : ''}`"
            @blur="sizeTouched = true"
          />
        </div>
        <div class="setting-row">
          <label class="row-label" :for="`${fieldId}-height`">{{ t('settings.novelai.height') }}</label>
          <input
            :id="`${fieldId}-height`"
            v-model.number="novelAi.customHeight"
            class="number-input size-input"
            type="number"
            :min="novelAiChannel === 'official' ? 64 : 1"
            :step="novelAiChannel === 'official' ? 64 : 1"
            required
            :aria-invalid="showSizeError || undefined"
            :aria-describedby="`${fieldId}-size-hint${showSizeError ? ` ${fieldId}-size-error` : ''}`"
            @blur="sizeTouched = true"
          />
        </div>
      </div>
      <p v-if="showSizeError" :id="`${fieldId}-size-error`" class="comfy-status comfy-status--error" role="alert">
        {{ t(`settings.novelai.sizeError.${novelAiChannel}`) }}
      </p>
    </template>

    <div class="settings-parameter-grid">
      <div class="setting-row">
        <span class="row-label">{{ t('settings.novelai.steps') }}</span>
        <input v-model.number="novelAi.steps" class="number-input" type="number" min="1" max="50" step="1" />
      </div>

      <div class="setting-row">
        <span class="row-label">{{ t('settings.novelai.scale') }}</span>
        <input v-model.number="novelAi.scale" class="number-input" type="number" min="0" max="20" step="0.5" />
      </div>
    </div>

    <details class="settings-disclosure">
      <summary>{{ t('settings.novelai.advanced') }}</summary>
      <div class="setting-row">
        <span class="row-label">{{ t('settings.novelai.sampler') }}</span>
        <select v-model="samplerSelectValue" class="comfy-select" :title="t('settings.novelai.samplerHint')">
          <optgroup
            v-for="group in samplerGroups"
            :key="group.id"
            :label="t(`settings.novelai.optionGroup.${group.id}`)"
          >
            <option v-for="option in group.options" :key="option" :value="option">{{ option }}</option>
          </optgroup>
          <option :value="CUSTOM_OPTION_VALUE">{{ t('settings.novelai.customOption') }}</option>
        </select>
      </div>

      <div v-if="isCustomSampler" class="setting-row">
        <span class="row-label">{{ t('settings.novelai.customValue') }}</span>
        <input
          v-model="novelAi.sampler"
          class="text-input"
          type="text"
          spellcheck="false"
          :placeholder="DEFAULT_NOVELAI_SAMPLER"
        />
      </div>

      <div class="setting-row">
        <span class="row-label">{{ t('settings.novelai.noiseSchedule') }}</span>
        <select v-model="noiseScheduleSelectValue" class="comfy-select">
          <optgroup
            v-for="group in noiseScheduleGroups"
            :key="group.id"
            :label="t(`settings.novelai.optionGroup.${group.id}`)"
          >
            <option v-for="option in group.options" :key="option" :value="option">{{ option }}</option>
          </optgroup>
          <option :value="CUSTOM_OPTION_VALUE">{{ t('settings.novelai.customOption') }}</option>
        </select>
      </div>

      <div v-if="isCustomNoiseSchedule" class="setting-row">
        <span class="row-label">{{ t('settings.novelai.customValue') }}</span>
        <input
          v-model="novelAi.noiseSchedule"
          class="text-input"
          type="text"
          spellcheck="false"
          :placeholder="DEFAULT_NOVELAI_NOISE_SCHEDULE"
        />
      </div>

      <div class="setting-row">
        <span class="row-label">{{ t('settings.novelai.cfgRescale') }}</span>
        <input
          v-model.number="novelAi.cfgRescale"
          class="number-input"
          type="number"
          min="0"
          max="1"
          step="0.05"
          :title="t('settings.novelai.cfgRescaleHint')"
        />
      </div>
    </details>
    <h4 class="comfy-divider">
      {{ t('settings.novelai.promptSection') }}
      <SettingsHelp
        :id="`${fieldId}-prompt-hint`"
        :text="
          [
            t('settings.novelai.positivePrompt') + '：' + t('settings.novelai.positivePromptHint'),
            t('settings.novelai.negativePrompt') + '：' + t('settings.novelai.negativePromptHint'),
            !officialQualityPrompt ? t('settings.novelai.unknownModelPrompts') : '',
          ]
            .filter(Boolean)
            .join('\n\n')
        "
      />
    </h4>

    <div class="setting-row stacked">
      <div class="settings-field-head">
        <label class="row-label" :for="`${fieldId}-positive`">{{ t('settings.novelai.positivePrompt') }}</label>
        <button class="chip" :disabled="!officialQualityPrompt" @click="novelAi.positivePrompt = officialQualityPrompt">
          {{ t('settings.novelai.fillQualityPrompt') }}
        </button>
      </div>
      <textarea
        :id="`${fieldId}-positive`"
        v-model="novelAi.positivePrompt"
        class="comfy-textarea"
        rows="3"
        spellcheck="false"
        :aria-describedby="`${fieldId}-prompt-hint`"
        :placeholder="t('settings.novelai.positivePromptPlaceholder')"
      ></textarea>
    </div>

    <div class="setting-row stacked">
      <div class="settings-field-head">
        <label class="row-label" :for="`${fieldId}-style`">{{ t('settings.novelai.stylePrompt') }}</label>
        <select
          v-model="novelAi.stylePresetId"
          class="comfy-select"
          :aria-label="t('settings.novelai.stylePreset')"
          :title="t('settings.novelai.stylePreset')"
          @change="handleStylePresetChange"
        >
          <option :value="NO_STYLE_PRESET_ID">{{ t('settings.comfyui.stylePreset.none') }}</option>
          <optgroup v-for="group in stylePresetGroups" :key="group.id" :label="t(group.labelKey)">
            <option v-for="preset in group.presets" :key="preset.id" :value="preset.id">
              {{ t(preset.labelKey) }}
            </option>
          </optgroup>
          <option :value="CUSTOM_STYLE_PRESET_ID">{{ t('settings.comfyui.stylePreset.custom') }}</option>
        </select>
      </div>
      <textarea
        :id="`${fieldId}-style`"
        v-model="novelAi.stylePrompt"
        class="comfy-textarea"
        rows="3"
        spellcheck="false"
        :placeholder="t('settings.novelai.stylePromptPlaceholder')"
        @input="handleStylePromptInput"
      ></textarea>
    </div>

    <div class="setting-row stacked">
      <div class="settings-field-head">
        <label class="row-label" :for="`${fieldId}-negative`">{{ t('settings.novelai.negativePrompt') }}</label>
        <select
          :id="`${fieldId}-preset`"
          v-model="novelAi.ucPreset"
          class="comfy-select"
          :aria-label="t('settings.novelai.ucPreset')"
          :title="t('settings.novelai.ucPreset')"
          @change="handleNegativePresetChange"
        >
          <option
            v-for="value in NOVELAI_UC_PRESET_VALUES"
            :key="value"
            :value="value"
            :disabled="value !== 4 && !officialQualityPrompt"
          >
            {{ t(`settings.novelai.ucPreset.${UC_PRESET_KEYS[value]}`) }}
          </option>
          <option value="custom">{{ t('settings.novelai.ucPreset.custom') }}</option>
        </select>
      </div>
      <textarea
        :id="`${fieldId}-negative`"
        v-model="novelAi.negativePrompt"
        class="comfy-textarea"
        rows="3"
        spellcheck="false"
        :placeholder="t('settings.novelai.negativePromptPlaceholder')"
        :aria-describedby="`${fieldId}-prompt-hint`"
        @input="novelAi.ucPreset = 'custom'"
      ></textarea>
    </div>

    <details class="comfy-help settings-disclosure">
      <summary>{{ t('settings.novelai.helpTitle') }}</summary>
      <p>{{ t('settings.novelai.helpAddress') }}</p>
      <p>{{ t('settings.novelai.helpParams') }}</p>
      <p>{{ t('settings.novelai.helpSize') }}</p>
      <p>{{ t('settings.novelai.helpKey') }}</p>
    </details>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { storeToRefs } from 'pinia';
import SettingsHelp from '../common/SettingsHelp.vue';
import { useI18n } from '../../i18n';
import {
  DEFAULT_NOVELAI_MODEL,
  DEFAULT_NOVELAI_NOISE_SCHEDULE,
  DEFAULT_NOVELAI_SAMPLER,
  getNovelAiSizeOptions,
  NOVELAI_UC_PRESET_VALUES,
  useSettingsStore,
} from '../../stores/settings';
import { CUSTOM_STYLE_PRESET_ID, NO_STYLE_PRESET_ID } from '../../utils/comfyuiStylePresets';
import { getImageStylePresets, getImageStylePresetPrompt, groupStylePresets } from '../../utils/imageStylePresets';
import {
  fetchNovelAiModels,
  isValidNovelAiSize,
  NOVELAI_MODEL_OPTIONS,
  NOVELAI_NOISE_SCHEDULE_GROUPS,
  NOVELAI_OFFICIAL_BASE_URL,
  NOVELAI_SAMPLER_GROUPS,
  resolveNovelAiChannel,
  testNovelAiConnection,
} from '../../utils/novelAiImageClient';
import { getNovelAiQualityPrompt, getNovelAiNegativePrompt } from '../../utils/novelAiPromptPresets';

type Tone = 'ok' | 'error' | 'idle';

/**
 * 「自定义」在下拉里的哨兵值 —— 它本身不是一个候选名。
 * 选中它就把字段清空、露出下面的手填框。
 */
const CUSTOM_OPTION_VALUE = '__custom__';

const { t } = useI18n();
const settingsStore = useSettingsStore();
const { novelAi } = storeToRefs(settingsStore);
const fieldId = useId();
const sizeTouched = ref(false);
const officialQualityPrompt = computed(() => getNovelAiQualityPrompt(novelAi.value.model));
const showSizeError = computed(
  () =>
    sizeTouched.value &&
    !isValidNovelAiSize(novelAi.value.customWidth, novelAi.value.customHeight, novelAiChannel.value),
);

const stylePresetGroups = groupStylePresets(getImageStylePresets('novelai'));
const isTesting = ref(false);
const connectionTone = ref<Tone>('idle');
const connectionMessage = ref('');

/** 从站点问回来的模型名（拿不到就是空），和内置候选合在一起给下拉用 */
const fetchedModels = ref<string[]>([]);
const isFetchingModels = ref(false);
const modelTone = ref<Tone>('idle');
const modelMessage = ref('');

const modelCandidates = computed(() => [...new Set([...fetchedModels.value, ...NOVELAI_MODEL_OPTIONS])]);

function isCandidate(candidates: readonly string[], value: string): boolean {
  return candidates.includes(value);
}

/**
 * 当前地址属于哪个渠道（官方 / 兼容站）—— 按域名自动判，玩家不用选。
 * 只用来决定「采样器与调度该显示哪一组候选」。
 */
const novelAiChannel = computed(() => resolveNovelAiChannel(novelAi.value.baseUrl));
const novelAiSizeOptions = computed(() => getNovelAiSizeOptions(novelAiChannel.value));

/**
 * 候选组按渠道收窄 —— 减少「填了兼容站却挑官方采样器名」这类错配
 * （实测兼容站对 `k_euler_ancestral` 会回退成 `euler`）。
 *
 * 🔴 当前值永远并进本组：老配置里存的可能是另一组的名字，
 * 直接过滤掉会让它掉成「自定义…」、看着像配置坏了。
 */
function narrowGroups(
  groups: readonly { id: 'official' | 'compat'; options: readonly string[] }[],
  currentValue: string,
): { id: 'official' | 'compat'; options: readonly string[] }[] {
  return groups
    .filter(group => group.id === novelAiChannel.value)
    .map(group => {
      const current = currentValue.trim();
      if (current && !group.options.includes(current)) {
        return { id: group.id, options: [...group.options, current] };
      }
      return group;
    });
}

const samplerGroups = computed(() => narrowGroups(NOVELAI_SAMPLER_GROUPS, novelAi.value.sampler));
const noiseScheduleGroups = computed(() => narrowGroups(NOVELAI_NOISE_SCHEDULE_GROUPS, novelAi.value.noiseSchedule));

/** 本渠道的候选（扁平）—— 用来判断当前值算不算候选 */
const samplerCandidates = computed(() => samplerGroups.value.flatMap(group => group.options));
const noiseScheduleCandidates = computed(() => noiseScheduleGroups.value.flatMap(group => group.options));

/**
 * 「候选下拉 + 自定义手填」三处共用的双向绑定。
 *
 * 字段里存的**始终是最终要发出去的字符串**，下拉只负责显示：
 * 值是候选之一就显示那个候选，否则显示「自定义…」并露出下面的手填框。
 * 这样手填的值不会被下拉吃掉，也不用额外存一份「当前是不是自定义」的状态。
 */
function createCandidateSelection(
  getValue: () => string,
  setValue: (value: string) => void,
  getCandidates: () => readonly string[],
) {
  return computed({
    get: () => (isCandidate(getCandidates(), getValue()) ? getValue() : CUSTOM_OPTION_VALUE),
    set: (value: string) => setValue(value === CUSTOM_OPTION_VALUE ? '' : value),
  });
}

const modelSelectValue = createCandidateSelection(
  () => novelAi.value.model,
  value => {
    novelAi.value.model = value;
  },
  () => modelCandidates.value,
);

const samplerSelectValue = createCandidateSelection(
  () => novelAi.value.sampler,
  value => {
    novelAi.value.sampler = value;
  },
  () => samplerCandidates.value,
);

const noiseScheduleSelectValue = createCandidateSelection(
  () => novelAi.value.noiseSchedule,
  value => {
    novelAi.value.noiseSchedule = value;
  },
  () => noiseScheduleCandidates.value,
);

const isCustomModel = computed(() => !isCandidate(modelCandidates.value, novelAi.value.model));
const isCustomSampler = computed(() => !isCandidate(samplerCandidates.value, novelAi.value.sampler));
const isCustomNoiseSchedule = computed(() => !isCandidate(noiseScheduleCandidates.value, novelAi.value.noiseSchedule));

/** ucPreset 的档位名，顺序与 NOVELAI_UC_PRESET_VALUES 对齐 */
const UC_PRESET_KEYS: Record<number, string> = {
  0: 'heavy',
  1: 'light',
  3: 'human',
  4: 'none',
};

function handleFillOfficial() {
  novelAi.value.baseUrl = NOVELAI_OFFICIAL_BASE_URL;
}

function handleNegativePresetChange() {
  if (novelAi.value.ucPreset !== 'custom') {
    novelAi.value.negativePrompt = getNovelAiNegativePrompt(novelAi.value.model, novelAi.value.ucPreset);
  }
}

/** 换预置就把它的文本填进画风框 */
function handleStylePresetChange() {
  novelAi.value.stylePrompt = getImageStylePresetPrompt('novelai', novelAi.value.stylePresetId);
}

/** 手改画风内容就切成「自定义」，免得下拉显示的名字和实际内容对不上 */
function handleStylePromptInput() {
  if (novelAi.value.stylePresetId !== CUSTOM_STYLE_PRESET_ID) {
    novelAi.value.stylePresetId = CUSTOM_STYLE_PRESET_ID;
  }
}

async function handleTestConnection() {
  if (isTesting.value) return;

  isTesting.value = true;
  connectionTone.value = 'idle';
  connectionMessage.value = '';

  try {
    const status = await testNovelAiConnection(novelAi.value.baseUrl);
    if (status === 'ok') {
      connectionTone.value = 'ok';
      connectionMessage.value = t('settings.novelai.testOk');
    } else if (status === 'invalid-url') {
      connectionTone.value = 'error';
      connectionMessage.value = t('settings.novelai.testInvalidUrl');
    } else {
      connectionTone.value = 'error';
      connectionMessage.value = t('settings.novelai.testUnreachable');
    }
  } finally {
    isTesting.value = false;
  }
}

/**
 * 问站点要模型名单。
 *
 * 官方没有这个接口、兼容站也未必有 —— **拿不到就直说拿不到**，
 * 让玩家手填，不要编一份假名单糊弄人。
 */
async function handleFetchModels() {
  if (isFetchingModels.value) return;

  isFetchingModels.value = true;
  modelTone.value = 'idle';
  modelMessage.value = '';

  try {
    const result = await fetchNovelAiModels(novelAi.value.baseUrl, novelAi.value.apiKey);

    if (result.ok) {
      fetchedModels.value = result.models;
      modelTone.value = 'ok';
      modelMessage.value = t('settings.novelai.fetchModelsOk', { count: result.models.length });
      return;
    }

    modelTone.value = 'error';
    modelMessage.value = t(`settings.novelai.fetchModelsFailed.${result.reason}`);
  } finally {
    isFetchingModels.value = false;
  }
}
</script>

<style scoped>
.size-input {
  min-width: 0;
  width: 88px;
}
</style>
