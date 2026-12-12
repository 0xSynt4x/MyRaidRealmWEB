<template>
  <div class="setting-card comfy-card ui-card">
    <h3 class="card-title">
      <i class="ti ti-wand"></i>{{ t('settings.card.imageGeneration') }}
      <SettingsHelp :text="t('settings.imageGeneration.backendHint')" />
    </h3>

    <div class="setting-row">
      <span class="row-label">{{ t('settings.imageGeneration.enable') }}</span>
      <label
        class="toggle-switch"
        :title="
          imageGeneration.enabled
            ? t('settings.imageGeneration.enabledHint')
            : t('settings.imageGeneration.disabledHint')
        "
      >
        <input v-model="imageGeneration.enabled" :aria-label="t('settings.imageGeneration.enable')" type="checkbox" />
        <span class="toggle-track"></span>
      </label>
    </div>

    <!-- 自动生图：开着就「提示词一出来就出图」，关着维持手动点按钮的原样 -->
    <div v-if="imageGeneration.enabled" class="setting-row">
      <span class="row-label">{{ t('settings.imageGeneration.autoGenerate') }}</span>
      <label
        class="toggle-switch"
        :title="
          imageGeneration.autoGenerate
            ? t('settings.imageGeneration.autoGenerateOnHint')
            : t('settings.imageGeneration.autoGenerateOffHint')
        "
      >
        <input
          v-model="imageGeneration.autoGenerate"
          :aria-label="t('settings.imageGeneration.autoGenerate')"
          type="checkbox"
        />
        <span class="toggle-track"></span>
      </label>
    </div>

    <template v-if="imageGeneration.enabled">
      <div class="setting-row">
        <span class="row-label">{{ t('settings.imageGeneration.backend') }}</span>
        <div class="backend-options">
          <label class="backend-option">
            <input v-model="imageGeneration.backend" type="radio" value="comfyui" />
            <span>{{ t('settings.imageGeneration.backendComfyUi') }}</span>
          </label>
          <label class="backend-option">
            <input v-model="imageGeneration.backend" type="radio" value="novelai" />
            <span>{{ t('settings.imageGeneration.backendNovelAi') }}</span>
          </label>
          <label class="backend-option">
            <input v-model="imageGeneration.backend" type="radio" value="nanobanana" />
            <span>{{ t('settings.imageGeneration.backendNanoBanana') }}</span>
          </label>
        </div>
      </div>

      <!-- 提示词语言：AI 在正文里写的生图提示词用中文还是英文。NovelAI 只认英文标签 → 置灰 -->
      <div
        class="setting-row"
        :class="{ 'is-locked': isNovelAiBackend }"
        :title="
          isNovelAiBackend
            ? t('settings.imageGeneration.promptLanguageHintNovelAi')
            : t('settings.imageGeneration.promptLanguageHintComfyUi')
        "
      >
        <span class="row-label">{{ t('settings.imageGeneration.promptLanguage') }}</span>
        <div class="backend-options">
          <label class="backend-option">
            <input v-model="imageGeneration.promptLanguage" type="radio" value="en" :disabled="isNovelAiBackend" />
            <span>{{ t('settings.imageGeneration.promptLanguageEn') }}</span>
          </label>
          <label class="backend-option">
            <input v-model="imageGeneration.promptLanguage" type="radio" value="zh" :disabled="isNovelAiBackend" />
            <span>{{ t('settings.imageGeneration.promptLanguageZh') }}</span>
          </label>
        </div>
      </div>
    </template>

    <!-- ─────────────── 本地 ComfyUI ─────────────── -->
    <template v-if="imageGeneration.enabled && isComfyUiBackend">
      <h4 class="comfy-divider">
        {{ t('settings.group.connection') }}
        <SettingsHelp :text="t('settings.comfyui.localNetworkBody')" />
      </h4>
      <!-- 这条只在 ComfyUI 下显示：不开这个权限，网页根本发不出请求 -->
      <div class="setting-row">
        <span class="row-label">{{ t('settings.comfyui.serverUrl') }}</span>
        <input
          v-model="comfyUi.baseUrl"
          class="text-input"
          type="text"
          spellcheck="false"
          :placeholder="t('settings.comfyui.serverUrlPlaceholder')"
        />
        <button class="chip" :disabled="isTesting" @click="handleTestConnection">
          <i class="ti" :class="isTesting ? 'ti-loader-2 ti-spin' : 'ti-plug'"></i>
          {{ isTesting ? t('settings.comfyui.testing') : t('settings.comfyui.testConnection') }}
        </button>
      </div>

      <p v-if="connectionMessage" class="comfy-status" :class="`comfy-status--${connectionTone}`">
        <i class="ti" :class="connectionTone === 'ok' ? 'ti-circle-check' : 'ti-alert-triangle'"></i>
        <span>{{ connectionMessage }}</span>
      </p>

      <p v-if="analysisMessage" class="comfy-status" :class="`comfy-status--${analysisTone}`">
        <i
          class="ti"
          :class="
            analysisTone === 'ok'
              ? 'ti-circle-check'
              : analysisTone === 'pending'
                ? 'ti-hourglass'
                : 'ti-alert-triangle'
          "
        ></i>
        <span>{{ analysisMessage }}</span>
      </p>

      <p v-if="analysisWarning" class="comfy-status comfy-status--warn">
        <i class="ti ti-alert-triangle"></i>
        <span>{{ analysisWarning }}</span>
      </p>

      <details class="settings-disclosure" :open="!workflowDraft.trim() || analysisTone === 'error'">
        <summary>
          {{ t('settings.comfyui.workflow')
          }}<span class="settings-summary-value">{{ textNodeOptions.length || '—' }}</span>
        </summary>
        <div class="setting-row stacked">
          <span class="row-label">{{ t('settings.comfyui.workflow') }}</span>
          <textarea
            v-model="workflowDraft"
            class="comfy-textarea"
            rows="6"
            spellcheck="false"
            :placeholder="t('settings.comfyui.workflowPlaceholder')"
            @blur="scheduleAnalysis(true)"
          ></textarea>
          <div class="comfy-actions">
            <button class="chip" :disabled="isAnalyzing || !workflowDraft.trim()" @click="handleAnalyze">
              <i class="ti" :class="isAnalyzing ? 'ti-loader-2 ti-spin' : 'ti-refresh'"></i>
              {{ isAnalyzing ? t('settings.comfyui.analyzing') : t('settings.comfyui.reanalyze') }}
            </button>
            <button class="chip" :disabled="!workflowDraft.trim()" @click="handleClearWorkflow">
              <i class="ti ti-trash"></i>{{ t('settings.comfyui.clear') }}
            </button>
          </div>
        </div>

        <template v-if="textNodeOptions.length > 0">
          <div class="setting-row">
            <span class="row-label">{{ t('settings.comfyui.positiveNode') }}</span>
            <select
              v-model="comfyUi.positiveNodeId"
              class="comfy-select"
              :title="t('settings.comfyui.nodeMatchHint')"
              @change="comfyUi.positiveNodeManual = true"
            >
              <option value="">{{ t('settings.comfyui.nodeUnset') }}</option>
              <option v-for="node in textNodeOptions" :key="node.id" :value="node.id" :disabled="node.disabled">
                {{ node.label }}
              </option>
            </select>
          </div>

          <div class="setting-row">
            <span class="row-label">{{ t('settings.comfyui.negativeNode') }}</span>
            <select v-model="comfyUi.negativeNodeId" class="comfy-select">
              <option value="">{{ t('settings.comfyui.nodeNone') }}</option>
              <option v-for="node in textNodeOptions" :key="node.id" :value="node.id" :disabled="node.disabled">
                {{ node.label }}
              </option>
            </select>
          </div>
        </template>
      </details>
      <div class="comfy-divider">{{ t('settings.comfyui.generationSettings') }}</div>

      <div class="setting-row" :title="t('settings.comfyui.overrideSizeOffHint')">
        <span class="row-label">{{ t('settings.comfyui.overrideSize') }}</span>
        <label class="toggle-switch">
          <input v-model="comfyUi.overrideSize" :aria-label="t('settings.comfyui.overrideSize')" type="checkbox" />
          <span class="toggle-track"></span>
        </label>
        <template v-if="comfyUi.overrideSize">
          <input v-model.number="comfyUi.width" class="number-input" type="number" min="64" max="4096" step="64" />
          <span class="row-label sm">{{ t('settings.comfyui.width') }}</span>
          <input v-model.number="comfyUi.height" class="number-input" type="number" min="64" max="4096" step="64" />
          <span class="row-label sm">{{ t('settings.comfyui.height') }}</span>
        </template>
      </div>

      <div
        class="setting-row"
        :title="comfyUi.randomSeed ? t('settings.comfyui.randomSeedOnHint') : t('settings.comfyui.randomSeedOffHint')"
      >
        <span class="row-label">{{ t('settings.comfyui.randomSeed') }}</span>
        <label class="toggle-switch">
          <input v-model="comfyUi.randomSeed" :aria-label="t('settings.comfyui.randomSeed')" type="checkbox" />
          <span class="toggle-track"></span>
        </label>
        <template v-if="!comfyUi.randomSeed">
          <input
            v-model.number="fixedSeedInput"
            class="number-input seed-input"
            type="number"
            min="0"
            step="1"
            :placeholder="t('settings.comfyui.fixedSeedPlaceholder')"
            @blur="ensureFixedSeed"
          />
        </template>
      </div>

      <h4 class="comfy-divider">
        {{ t('settings.comfyui.promptSection') }}
        <SettingsHelp :text="t('settings.comfyui.promptHint')" />
      </h4>

      <div class="setting-row">
        <span class="row-label">{{ t('settings.comfyui.stylePreset') }}</span>
        <select v-model="comfyUi.stylePresetId" class="comfy-select" @change="handleStylePresetChange">
          <option value="none">{{ t('settings.comfyui.stylePreset.none') }}</option>
          <optgroup v-for="group in stylePresetGroups" :key="group.id" :label="t(group.labelKey)">
            <option v-for="preset in group.presets" :key="preset.id" :value="preset.id">
              {{ t(preset.labelKey) }}
            </option>
          </optgroup>
          <option value="custom">{{ t('settings.comfyui.stylePreset.custom') }}</option>
        </select>
      </div>

      <div class="setting-row stacked">
        <span class="row-label">{{ t('settings.comfyui.stylePrompt') }}</span>
        <textarea
          v-model="comfyUi.stylePrompt"
          class="comfy-textarea"
          rows="3"
          spellcheck="false"
          :placeholder="t('settings.comfyui.stylePromptPlaceholder')"
          @input="handleStylePromptInput"
        ></textarea>
      </div>

      <div class="setting-row stacked">
        <span class="row-label">{{ t('settings.comfyui.negativePrompt') }}</span>
        <textarea
          v-model="comfyUi.negativePrompt"
          class="comfy-textarea"
          rows="3"
          spellcheck="false"
          :placeholder="t('settings.comfyui.negativePromptPlaceholder')"
        ></textarea>
      </div>

      <details class="comfy-help settings-disclosure">
        <summary>{{ t('settings.comfyui.helpTitle') }}</summary>
        <p>{{ t('settings.comfyui.helpCors') }}</p>
        <p>{{ t('settings.comfyui.helpWorkflow') }}</p>
        <p>{{ t('settings.comfyui.helpUsage') }}</p>
      </details>
    </template>

    <!-- ─────────────── NovelAI 兼容接口 ─────────────── -->
    <NovelAiSettingsSection v-if="imageGeneration.enabled && isNovelAiBackend" />
    <NanoBananaSettingsSection v-if="imageGeneration.enabled && isNanoBananaBackend" />

    <!-- 云端图片存在本机浏览器里，换机器打开存档看不到 —— 这里给个手动清理入口 -->
    <template v-if="imageGeneration.enabled">
      <details class="settings-disclosure">
        <summary :title="t('settings.imageGeneration.cacheHint')">
          {{ t('settings.imageGeneration.cacheSection')
          }}<span class="settings-summary-value">{{ cacheUsageText }}</span>
        </summary>

        <div class="setting-row">
          <span class="row-label">{{ t('settings.imageGeneration.cacheUsage') }}</span>
          <span class="row-value status">{{ cacheUsageText }}</span>
          <button class="chip" :disabled="cacheUsage.count === 0" @click="browserVisible = true">
            <i class="ti ti-photo"></i>{{ t('settings.imageGeneration.browseCache') }}
          </button>
          <button class="chip" :disabled="isClearingCache" @click="handleClearImageCache">
            <i class="ti" :class="isClearingCache ? 'ti-loader-2 ti-spin' : 'ti-trash'"></i>
            {{ t('settings.imageGeneration.clearCache') }}
          </button>
        </div>
      </details>
    </template>

    <GeneratedImageBrowser :visible="browserVisible" @close="browserVisible = false" @changed="refreshCacheUsage" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import SettingsHelp from '../common/SettingsHelp.vue';
import { useI18n } from '../../i18n';
import { useNotificationStore } from '../../stores/notification';
import { useSettingsStore } from '../../stores/settings';
import {
  analyzeComfyWorkflow,
  convertUiWorkflowToApi,
  createRandomComfySeed,
  detectComfyWorkflowFormat,
  fetchComfyUiObjectInfo,
  fetchComfyUiServerInfo,
  normalizeComfyUiBaseUrl,
} from '../../utils/comfyuiClient';
import {
  COMFYUI_STYLE_PRESETS,
  CUSTOM_STYLE_PRESET_ID,
  getStylePresetPrompt,
  groupStylePresets,
} from '../../utils/comfyuiStylePresets';
import { clearGeneratedImages, formatByteSize, getGeneratedImageStorageUsage } from '../../utils/imageStorage';
import GeneratedImageBrowser from './GeneratedImageBrowser.vue';
import NovelAiSettingsSection from './NovelAiSettingsSection.vue';
import NanoBananaSettingsSection from './NanoBananaSettingsSection.vue';

type Tone = 'ok' | 'error' | 'idle' | 'pending';

const { t } = useI18n();
const settingsStore = useSettingsStore();
const notificationStore = useNotificationStore();
const { comfyUi, imageGeneration } = storeToRefs(settingsStore);

/** 下半部分按当前后端二选一显示；配置各自记住，切回来不丢 */
const isComfyUiBackend = computed(() => imageGeneration.value.backend === 'comfyui');
const isNovelAiBackend = computed(() => imageGeneration.value.backend === 'novelai');
const isNanoBananaBackend = computed(() => imageGeneration.value.backend === 'nanobanana');

/* ── 云端图片缓存：显示占用 + 一键清空 ── */

const cacheUsage = ref({ count: 0, bytes: 0 });
const isClearingCache = ref(false);
const browserVisible = ref(false);

const cacheUsageText = computed(() =>
  t('settings.imageGeneration.cacheUsageValue', {
    count: cacheUsage.value.count,
    size: formatByteSize(cacheUsage.value.bytes),
  }),
);

async function refreshCacheUsage() {
  try {
    cacheUsage.value = await getGeneratedImageStorageUsage({ refresh: true });
  } catch (error) {
    console.warn('[Image] 统计生图缓存占用失败:', error);
  }
}

async function handleClearImageCache() {
  if (isClearingCache.value) return;

  const confirmed = window.confirm(t('settings.imageGeneration.clearCacheConfirm', { count: cacheUsage.value.count }));
  if (!confirmed) return;

  isClearingCache.value = true;
  try {
    const cleared = await clearGeneratedImages();
    cacheUsage.value = { count: 0, bytes: 0 };
    notificationStore.success(
      t('settings.imageGeneration.clearCacheDone', {
        count: cleared.count,
        size: formatByteSize(cleared.bytes),
      }),
    );
  } catch (error) {
    console.error('[Image] 清空生图缓存失败:', error);
    notificationStore.error(t('settings.imageGeneration.clearCacheFailed'));
  } finally {
    isClearingCache.value = false;
  }
}

// 统计要把图读出来量一遍，别卡住设置面板的首帧 —— 让出一帧再算
onMounted(() => {
  window.setTimeout(() => {
    void refreshCacheUsage();
  }, 0);
});

const workflowDraft = ref(comfyUi.value.workflowJson);
const isTesting = ref(false);
const isAnalyzing = ref(false);
const connectionTone = ref<Tone>('idle');
const connectionMessage = ref('');
const analysisTone = ref<Tone>('idle');
const analysisMessage = ref('');
const analysisWarning = ref('');
const textNodeOptions = ref<{ id: string; label: string; disabled: boolean }[]>([]);
const stylePresetGroups = groupStylePresets(COMFYUI_STYLE_PRESETS);

/** 固定种子输入框：空串 / 负数一律落成 null（设置里 null 表示留空） */
const fixedSeedInput = computed<number | null>({
  get: () => comfyUi.value.fixedSeed,
  set: value => {
    comfyUi.value.fixedSeed = normalizeSeedInput(value);
  },
});

function normalizeSeedInput(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return null;
  return Math.floor(numeric);
}

/** 关掉随机种子后，留空就补一个随机种子填进去 —— 种子完全由前端给，不读工作流 */
function ensureFixedSeed() {
  if (comfyUi.value.randomSeed || comfyUi.value.fixedSeed !== null) return;
  comfyUi.value.fixedSeed = createRandomComfySeed();
}

// 一关掉开关就把种子补成可见的，省得对着空框发懵
watch(
  () => comfyUi.value.randomSeed,
  random => {
    if (!random) ensureFixedSeed();
  },
);

/** 换预置就把它的文本填进画风框（自定义 / 不用时清空或保留原文） */
function handleStylePresetChange() {
  comfyUi.value.stylePrompt = getStylePresetPrompt(comfyUi.value.stylePresetId);
}

/** 手改画风内容就切成「自定义」，免得下拉显示的名字和实际内容对不上 */
function handleStylePromptInput() {
  if (comfyUi.value.stylePresetId !== CUSTOM_STYLE_PRESET_ID) {
    comfyUi.value.stylePresetId = CUSTOM_STYLE_PRESET_ID;
  }
}

/** 粘贴后自动解析的防抖计时器 */
let analysisTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => comfyUi.value.workflowJson,
  value => {
    if (value !== workflowDraft.value) {
      workflowDraft.value = value;
    }
  },
);

// 粘进框里就自动解析，不用点按钮
watch(workflowDraft, value => {
  if (value === comfyUi.value.workflowJson) return;
  scheduleAnalysis();
});

// 打开生图总开关、或从 NovelAI 切回 ComfyUI 时，顺手把还没转成功的工作流再转一次
watch([() => imageGeneration.value.enabled, isComfyUiBackend], ([enabled, comfyUiActive]) => {
  if (enabled && comfyUiActive && workflowDraft.value.trim() && analysisTone.value !== 'ok') {
    scheduleAnalysis(true);
  }
});

onUnmounted(() => {
  if (analysisTimer) {
    clearTimeout(analysisTimer);
    analysisTimer = null;
  }
});

/** 防抖：停手 600ms 后才解析，避免每敲一个字都跑一遍 */
function scheduleAnalysis(immediate = false) {
  if (analysisTimer) {
    clearTimeout(analysisTimer);
    analysisTimer = null;
  }

  if (immediate) {
    commitWorkflow();
    void runAnalysis(true);
    return;
  }

  analysisTimer = setTimeout(() => {
    analysisTimer = null;
    commitWorkflow();
    void runAnalysis(true);
  }, 600);
}

function commitWorkflow() {
  if (comfyUi.value.workflowJson === workflowDraft.value) return;
  comfyUi.value.workflowJson = workflowDraft.value;
  comfyUi.value.workflowApiJson = '';
  // 换了工作流就等于换了一批节点，之前手选的正向节点不再作数
  comfyUi.value.positiveNodeManual = false;
  textNodeOptions.value = [];
  analysisTone.value = 'idle';
  analysisMessage.value = '';
  analysisWarning.value = '';
}

function buildNodeOptions(nodes: { id: string; classType: string; preview: string; writable: boolean }[]) {
  return nodes.map(node => ({
    id: node.id,
    label: t('settings.comfyui.nodeOption', {
      id: node.id,
      type: node.classType || 'node',
      preview: node.preview || t('settings.comfyui.nodeEmptyPreview'),
    }),
    // 装不了提示词的节点列出来但不给选，免得选完出图才报错
    disabled: !node.writable,
  }));
}

/** 界面格式转不了时统一走这个「等着」状态，而不是报错 */
function setWaitingForServer() {
  textNodeOptions.value = [];
  analysisTone.value = 'pending';
  analysisMessage.value = t('settings.comfyui.analysisWaitingServer');
}

async function runAnalysis(silent: boolean) {
  const source = workflowDraft.value;
  if (!source.trim()) {
    textNodeOptions.value = [];
    if (!silent) {
      analysisTone.value = 'error';
      analysisMessage.value = t('settings.comfyui.analysisNoWorkflow');
      return;
    }
    analysisTone.value = 'idle';
    analysisMessage.value = '';
    analysisWarning.value = '';
    return;
  }

  analysisWarning.value = '';

  const format = detectComfyWorkflowFormat(source);
  if (format === 'invalid') {
    textNodeOptions.value = [];
    analysisTone.value = 'error';
    analysisMessage.value = t('settings.comfyui.analysisInvalidJson');
    return;
  }

  // 界面格式要先转成 API 格式：得靠 ComfyUI 的节点定义才能把参数对上号
  let apiSource = source;
  if (format === 'ui') {
    if (!comfyUi.value.baseUrl.trim()) {
      setWaitingForServer();
      return;
    }

    isAnalyzing.value = true;
    try {
      const objectInfo = await fetchComfyUiObjectInfo(comfyUi.value.baseUrl);
      const converted = convertUiWorkflowToApi(JSON.parse(source), objectInfo);
      if (!converted.ok) {
        textNodeOptions.value = [];
        analysisTone.value = 'error';
        analysisMessage.value =
          converted.error === 'workflow-unknown-nodes'
            ? t('settings.comfyui.analysisUnknownNodes')
            : t('settings.comfyui.analysisInvalidJson');
        return;
      }
      apiSource = JSON.stringify(converted.workflow);
      comfyUi.value.workflowApiJson = apiSource;
    } catch {
      // 连不上 ComfyUI 不算错——等它起来会自动重试
      setWaitingForServer();
      return;
    } finally {
      isAnalyzing.value = false;
    }
  } else {
    comfyUi.value.workflowApiJson = '';
  }

  const result = analyzeComfyWorkflow(apiSource);
  if (!result.ok) {
    textNodeOptions.value = [];
    analysisTone.value = 'error';
    analysisMessage.value =
      result.error === 'workflow-invalid-json'
        ? t('settings.comfyui.analysisInvalidJson')
        : t('settings.comfyui.analysisNoTextNode');
    return;
  }

  textNodeOptions.value = buildNodeOptions(result.textNodes);

  const knownIds = new Set(result.textNodes.map(node => node.id));
  // 玩家已经手动指定过、而且那个节点还在，就继续用他的选择
  const reusedPositive = comfyUi.value.positiveNodeManual && knownIds.has(comfyUi.value.positiveNodeId);
  const nextPositive = reusedPositive ? comfyUi.value.positiveNodeId : result.positiveNodeId;
  const nextNegative = knownIds.has(comfyUi.value.negativeNodeId)
    ? comfyUi.value.negativeNodeId
    : result.negativeNodeId;

  comfyUi.value.positiveNodeId = nextPositive;
  comfyUi.value.negativeNodeId = nextNegative === nextPositive ? '' : nextNegative;

  analysisTone.value = 'ok';
  const positiveText = nextPositive || t('settings.comfyui.nodeUnset');
  const negativeText = nextNegative || t('settings.comfyui.nodeNone');
  if (!nextPositive) {
    analysisMessage.value = t('settings.comfyui.analysisPickManually');
  } else if (reusedPositive) {
    analysisMessage.value = t('settings.comfyui.analysisManual', { positive: positiveText, negative: negativeText });
  } else if (result.positiveDetected) {
    analysisMessage.value = t('settings.comfyui.analysisOk', { positive: positiveText, negative: negativeText });
  } else {
    analysisMessage.value = t('settings.comfyui.analysisGuess', { positive: positiveText });
  }

  const hasWritableNode = result.textNodes.some(node => node.writable);
  if (!hasWritableNode) {
    analysisWarning.value = t('settings.comfyui.warningNoWritableNode');
  } else {
    analysisWarning.value = result.hasSaveImage ? '' : t('settings.comfyui.warningNoSaveImage');
  }
}

async function handleAnalyze() {
  commitWorkflow();
  await runAnalysis(false);
  if (analysisTone.value === 'ok') {
    notificationStore.success(t('settings.comfyui.analyzeDone'));
  }
}

function handleClearWorkflow() {
  workflowDraft.value = '';
  commitWorkflow();
  comfyUi.value.positiveNodeId = '';
  comfyUi.value.positiveNodeManual = false;
  comfyUi.value.negativeNodeId = '';
  textNodeOptions.value = [];
  analysisTone.value = 'idle';
  analysisMessage.value = '';
  analysisWarning.value = '';
}

async function handleTestConnection() {
  const normalized = normalizeComfyUiBaseUrl(comfyUi.value.baseUrl);
  if (!normalized) {
    connectionTone.value = 'error';
    connectionMessage.value = t('settings.comfyui.urlRequired');
    return;
  }

  comfyUi.value.baseUrl = normalized;
  isTesting.value = true;
  try {
    const info = await fetchComfyUiServerInfo(normalized);
    connectionTone.value = 'ok';
    connectionMessage.value = t('settings.comfyui.connected', {
      version: info.comfyuiVersion,
      device: info.deviceName,
      vram: info.vramTotalMb,
    });
    // 连上了就顺手把一直等着转换的工作流转掉
    if (analysisTone.value === 'pending') {
      scheduleAnalysis(true);
    }
  } catch {
    connectionTone.value = 'error';
    connectionMessage.value = t('settings.comfyui.connectFailed');
  } finally {
    isTesting.value = false;
  }
}

const hasStoredWorkflow = computed(() => Boolean(comfyUi.value.workflowJson.trim()));

onMounted(() => {
  ensureFixedSeed();
  if (hasStoredWorkflow.value) {
    void runAnalysis(true);
  }
});
</script>

<style scoped>
.comfy-actions {
  display: flex;
  gap: var(--ui-space-2);
}
</style>
