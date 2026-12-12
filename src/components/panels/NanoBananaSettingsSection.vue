<template>
  <div class="novelai-section">
    <div class="setting-row stacked">
      <span class="row-label">{{ t('settings.nanobanana.provider') }}</span>
      <div class="backend-options">
        <label class="backend-option">
          <input v-model="nanoBanana.provider" type="radio" value="mmsp" />
          <span>{{ t('settings.nanobanana.providerMmsp') }}</span>
        </label>
        <label class="backend-option">
          <input v-model="nanoBanana.provider" type="radio" value="google-official" />
          <span>{{ t('settings.nanobanana.providerGoogle') }}</span>
        </label>
      </div>
    </div>

    <div class="setting-row">
      <span class="row-label">{{ t('settings.nanobanana.baseUrl') }}</span>
      <input
        v-model="nanoBanana.baseUrl"
        class="text-input"
        type="text"
        spellcheck="false"
        :placeholder="defaultBaseUrl"
      />
      <button class="chip" @click="handleFillBaseUrl">
        <i class="ti ti-link"></i>{{ t('settings.nanobanana.useDefault') }}
      </button>
    </div>

    <div class="setting-row">
      <span class="row-label">{{ t('settings.nanobanana.apiKey') }}</span>
      <input
        v-model="nanoBanana.apiKey"
        class="text-input"
        type="password"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('settings.nanobanana.apiKeyPlaceholder')"
      />
      <button class="chip" :disabled="isTesting" @click="handleTestConnection">
        <i class="ti" :class="isTesting ? 'ti-loader-2 ti-spin' : 'ti-plug'"></i>
        {{ isTesting ? t('settings.nanobanana.testing') : t('settings.nanobanana.testConnection') }}
      </button>
    </div>

    <p v-if="connectionMessage" class="comfy-status" :class="`comfy-status--${connectionTone}`">
      <i class="ti" :class="connectionTone === 'ok' ? 'ti-circle-check' : 'ti-alert-triangle'"></i>
      <span>{{ connectionMessage }}</span>
    </p>

    <p class="comfy-hint">
      <i class="ti ti-info-circle"></i>
      <span>{{ t('settings.nanobanana.connectionHint') }}</span>
    </p>

    <div class="setting-row">
      <span class="row-label">{{ t('settings.nanobanana.model') }}</span>
      <input v-model="nanoBanana.model" class="text-input" type="text" spellcheck="false" :placeholder="NANOBANANA_OFFICIAL_MODEL" />
      <button class="chip" :disabled="isFetchingModels" @click="handleFetchModels">
        <i class="ti" :class="isFetchingModels ? 'ti-loader-2 ti-spin' : 'ti-cloud-download'"></i>
        {{ isFetchingModels ? t('settings.nanobanana.fetchingModels') : t('settings.nanobanana.fetchModels') }}
      </button>
    </div>

    <div class="setting-row">
      <span class="row-label">{{ t('settings.nanobanana.aspectRatio') }}</span>
      <select v-model="nanoBanana.aspectRatio" class="comfy-select">
        <option v-for="ratio in NANOBANANA_ASPECT_RATIOS" :key="ratio" :value="ratio">{{ ratio }}</option>
      </select>
      <span class="row-label">{{ t('settings.nanobanana.imageSize') }}</span>
      <select v-model="nanoBanana.imageSize" class="comfy-select">
        <option v-for="size in supportedSizes" :key="size" :value="size">{{ size }}</option>
      </select>
    </div>

    <div class="comfy-divider">{{ t('settings.nanobanana.promptSection') }}</div>

    <div class="setting-row stacked">
      <span class="row-label">{{ t('settings.nanobanana.stylePrompt') }}</span>
      <textarea v-model="nanoBanana.stylePrompt" class="comfy-textarea" rows="3" :placeholder="t('settings.nanobanana.stylePromptPlaceholder')"></textarea>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from '../../i18n';
import { useNotificationStore } from '../../stores/notification';
import { useSettingsStore } from '../../stores/settings';
import {
  fetchNanoBananaModels,
  NANOBANANA_ASPECT_RATIOS,
  NANOBANANA_IMAGE_SIZES,
  NANOBANANA_MMSP_BASE_URL,
  NANOBANANA_OFFICIAL_BASE_URL,
  NANOBANANA_OFFICIAL_MODEL,
  testNanoBananaConnection,
  type NanoBananaConnectionStatus,
} from '../../utils/nanoBananaImageClient';

const { t } = useI18n();
const settingsStore = useSettingsStore();
const notificationStore = useNotificationStore();
const { nanoBanana } = storeToRefs(settingsStore);
const isTesting = ref(false);
const isFetchingModels = ref(false);
const connectionTone = ref<'ok' | 'error' | 'idle'>('idle');
const connectionMessage = ref('');

const defaultBaseUrl = computed(() =>
  nanoBanana.value.provider === 'mmsp' ? NANOBANANA_MMSP_BASE_URL : NANOBANANA_OFFICIAL_BASE_URL,
);
const supportedSizes = computed(() =>
  nanoBanana.value.provider === 'mmsp'
    ? NANOBANANA_IMAGE_SIZES.slice(0, 2)
    : NANOBANANA_IMAGE_SIZES,
);

watch(
  () => nanoBanana.value.provider,
  (provider, previousProvider) => {
    const previousDefaultBaseUrl = previousProvider === 'mmsp' ? NANOBANANA_MMSP_BASE_URL : NANOBANANA_OFFICIAL_BASE_URL;
    const nextDefaultBaseUrl = provider === 'mmsp' ? NANOBANANA_MMSP_BASE_URL : NANOBANANA_OFFICIAL_BASE_URL;
    if (!nanoBanana.value.baseUrl || nanoBanana.value.baseUrl === previousDefaultBaseUrl) {
      nanoBanana.value.baseUrl = nextDefaultBaseUrl;
    }
    if (provider === 'mmsp' && ['4K', '8K'].includes(nanoBanana.value.imageSize)) {
      nanoBanana.value.imageSize = '2K';
    }
  },
);

function handleFillBaseUrl() {
  nanoBanana.value.baseUrl = defaultBaseUrl.value;
}

async function handleTestConnection() {
  isTesting.value = true;
  connectionTone.value = 'idle';
  connectionMessage.value = '';
  try {
    const result: NanoBananaConnectionStatus = await testNanoBananaConnection(
      nanoBanana.value,
      settingsStore.apiCorsRelay,
    );
    connectionTone.value = result === 'ok' ? 'ok' : 'error';
    connectionMessage.value = t(`settings.nanobanana.test.${result}`);
  } finally {
    isTesting.value = false;
  }
}

async function handleFetchModels() {
  isFetchingModels.value = true;
  try {
    const models = await fetchNanoBananaModels(nanoBanana.value, settingsStore.apiCorsRelay);
    if (models.length === 0) throw new Error(t('settings.nanobanana.noModels'));
    if (models.includes(NANOBANANA_OFFICIAL_MODEL)) nanoBanana.value.model = NANOBANANA_OFFICIAL_MODEL;
    notificationStore.success(t('settings.nanobanana.modelsLoaded', { count: models.length }));
  } catch (error) {
    notificationStore.error(t('settings.nanobanana.fetchModelsFailed', {
      detail: error instanceof Error ? error.message : String(error),
    }));
  } finally {
    isFetchingModels.value = false;
  }
}
</script>

<style scoped>
.setting-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
}

.setting-row + .setting-row {
  border-top: 1px solid var(--card-border);
}

.setting-row.stacked {
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.backend-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.row-label {
  min-width: 70px;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}

.backend-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid var(--card-border);
  border-radius: 999px;
  background: var(--bg-primary);
  color: var(--text-secondary);
  cursor: pointer;
  font-size: calc(12px * var(--ui-font-scale));
  transition: all var(--motion-fast);
}

.backend-option:hover {
  border-color: rgba(var(--accent-primary-rgb), 0.4);
}

.backend-option:has(input:checked) {
  border-color: rgba(var(--accent-primary-rgb), 0.5);
  background: rgba(var(--accent-primary-rgb), 0.08);
  color: var(--accent-primary);
}

.backend-option input {
  margin: 0;
  accent-color: var(--accent-primary);
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border: 1px solid var(--card-border);
  border-radius: 999px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  flex-shrink: 0;
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 500;
  transition: all var(--motion-fast);
}

.chip:hover:not(:disabled) {
  border-color: rgba(var(--accent-primary-rgb), 0.4);
  color: var(--accent-primary);
}

.chip:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.text-input,
.comfy-select,
.comfy-textarea {
  padding: 5px 8px;
  border: 1px solid var(--card-border);
  border-radius: var(--ui-radius-sm);
  outline: none;
  background: var(--input-bg, var(--card-border));
  color: var(--text-primary);
  font-size: var(--text-sm);
  transition: border-color var(--motion-fast);
}

.text-input {
  flex: 1;
  min-width: 0;
}

.comfy-select {
  flex: 1;
  min-width: 0;
  background: var(--bg-card-solid);
}

.comfy-textarea {
  width: 100%;
  resize: vertical;
  font-family: var(--font-mono, monospace);
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1.5;
}

.text-input:focus,
.comfy-select:focus,
.comfy-textarea:focus {
  border-color: rgba(var(--accent-primary-rgb), 0.5);
}

.comfy-status {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 6px 0;
  font-size: calc(11px * var(--ui-font-scale));
}

.comfy-status--ok {
  color: var(--success-color, #4ade80);
}

.comfy-status--error {
  color: var(--error-color, #fb7185);
}

.comfy-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 8px 0;
  color: var(--text-secondary);
  font-size: calc(11px * var(--ui-font-scale));
  line-height: 1.5;
}

.comfy-divider {
  padding: 8px 0;
  margin-top: 4px;
  border-top: 1px solid var(--card-border);
  color: var(--text-secondary);
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 600;
}

.backend-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.backend-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border: 1px solid var(--card-border);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  cursor: pointer;
  font-size: var(--text-sm);
}

.backend-option:has(input:checked) {
  border-color: var(--accent-primary);
  color: var(--text-primary);
}
</style>
