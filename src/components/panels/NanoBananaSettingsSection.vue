<template>
  <div class="novelai-section">
    <h4 class="comfy-divider">
      {{ t('settings.group.connection') }}
      <SettingsHelp :text="t('settings.nanobanana.connectionHint')" />
    </h4>
    <div class="setting-row">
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

    <div class="setting-row">
      <span class="row-label">{{ t('settings.nanobanana.model') }}</span>
      <input
        v-model="nanoBanana.model"
        class="text-input"
        type="text"
        spellcheck="false"
        :placeholder="NANOBANANA_OFFICIAL_MODEL"
      />
      <button class="chip" :disabled="isFetchingModels" @click="handleFetchModels">
        <i class="ti" :class="isFetchingModels ? 'ti-loader-2 ti-spin' : 'ti-cloud-download'"></i>
        {{ isFetchingModels ? t('settings.nanobanana.fetchingModels') : t('settings.nanobanana.fetchModels') }}
      </button>
    </div>

    <div class="comfy-divider">{{ t('settings.novelai.generationSection') }}</div>
    <div class="setting-row">
      <span class="row-label">{{ t('settings.nanobanana.aspectRatio') }}</span>
      <select v-model="nanoBanana.aspectRatio" class="comfy-select">
        <option v-for="ratio in NANOBANANA_ASPECT_RATIOS" :key="ratio" :value="ratio">{{ ratio }}</option>
      </select>
    </div>
    <div class="setting-row">
      <span class="row-label">{{ t('settings.nanobanana.imageSize') }}</span>
      <select v-model="nanoBanana.imageSize" class="comfy-select">
        <option v-for="size in supportedSizes" :key="size" :value="size">{{ size }}</option>
      </select>
    </div>

    <div class="comfy-divider">{{ t('settings.nanobanana.promptSection') }}</div>

    <div class="setting-row stacked">
      <span class="row-label">{{ t('settings.nanobanana.stylePrompt') }}</span>
      <textarea
        v-model="nanoBanana.stylePrompt"
        class="comfy-textarea"
        rows="3"
        :placeholder="t('settings.nanobanana.stylePromptPlaceholder')"
      ></textarea>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import SettingsHelp from '../common/SettingsHelp.vue';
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
  nanoBanana.value.provider === 'mmsp' ? NANOBANANA_IMAGE_SIZES.slice(0, 2) : NANOBANANA_IMAGE_SIZES,
);

watch(
  () => nanoBanana.value.provider,
  (provider, previousProvider) => {
    const previousDefaultBaseUrl =
      previousProvider === 'mmsp' ? NANOBANANA_MMSP_BASE_URL : NANOBANANA_OFFICIAL_BASE_URL;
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
    notificationStore.error(
      t('settings.nanobanana.fetchModelsFailed', {
        detail: error instanceof Error ? error.message : String(error),
      }),
    );
  } finally {
    isFetchingModels.value = false;
  }
}
</script>
