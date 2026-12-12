import assert from 'node:assert/strict';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import {
  createDefaultComfyUiSettings,
  createDefaultNovelAiSettings,
  useSettingsStore,
  type ImageBackend,
} from '../../src/stores/settings';
import { createDefaultNanoBananaSettings } from '../../src/utils/nanoBananaImageClient';

const STORAGE_KEY = 'tavern_helper_settings_诸界穿越模拟器_NW';
const BACKENDS: ImageBackend[] = ['comfyui', 'novelai', 'nanobanana'];

async function withSettings(
  initial: Record<string, unknown>,
  run: (settings: ReturnType<typeof useSettingsStore>, reload: () => ReturnType<typeof useSettingsStore>) => Promise<void>,
): Promise<void> {
  const previousPinia = getActivePinia();
  const previousStorage = localStorage.getItem(STORAGE_KEY);
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ imageGenerationSettingsVersion: 1, ...initial }));
  let testPinia = createPinia();
  setActivePinia(testPinia);
  let settings = useSettingsStore(testPinia);
  try {
    await run(settings, () => {
      settings.$dispose();
      testPinia = createPinia();
      setActivePinia(testPinia);
      settings = useSettingsStore(testPinia);
      return settings;
    });
  } finally {
    settings.$dispose();
    setActivePinia(previousPinia);
    if (previousStorage === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, previousStorage);
  }
}

async function testBackendParametersSurviveSwitchingAndReload(): Promise<void> {
  const workflowJson = JSON.stringify({ sampler: { inputs: { steps: 8, cfg: 1 } } });
  await withSettings({ comfyUi: { workflowJson } }, async (settings, reload) => {
    assert.equal(settings.novelAi.steps, 28);
    assert.equal(settings.novelAi.scale, 5);
    settings.imageGeneration.enabled = true;
    settings.comfyUi.baseUrl = 'http://127.0.0.1:8188';
    settings.comfyUi.overrideSize = true;
    settings.comfyUi.width = 1024;
    settings.comfyUi.height = 768;
    Object.assign(settings.novelAi, {
      baseUrl: 'https://image.novelai.net',
      apiKey: 'novelai-offline-placeholder',
      model: 'nai-diffusion-4-5-full',
      steps: 20,
      scale: 7,
      sizeId: 'portrait',
      sampler: 'k_euler_ancestral',
      noiseSchedule: 'karras',
    });
    Object.assign(settings.nanoBanana, {
      baseUrl: 'https://images.example/api/v1',
      apiKey: 'nanobanana-offline-placeholder',
      model: 'nano-test-model',
      aspectRatio: '16:9',
      imageSize: '2K',
    });
    const snapshot = () => JSON.parse(JSON.stringify({
      comfyUi: settings.comfyUi,
      novelAi: settings.novelAi,
      nanoBanana: settings.nanoBanana,
    }));
    const expected = snapshot();
    for (const backend of [...BACKENDS, ...BACKENDS].reverse()) {
      settings.imageGeneration.backend = backend;
      await nextTick();
      assert.deepEqual(snapshot(), expected);
    }
    const restored = reload();
    assert.deepEqual(JSON.parse(JSON.stringify({
      comfyUi: restored.comfyUi,
      novelAi: restored.novelAi,
      nanoBanana: restored.nanoBanana,
    })), expected);
    assert.equal(restored.comfyUi.workflowJson, workflowJson);
    assert.equal(restored.novelAi.steps, 20);
    assert.equal(restored.novelAi.scale, 7);
  });
}

async function testBackendPreferencesAreIndependent(): Promise<void> {
  await withSettings({
    imageGeneration: { enabled: true, backend: 'comfyui', autoGenerate: true, promptLanguage: 'zh' },
  }, async (settings, reload) => {
    settings.imageGeneration.backend = 'novelai';
    // 切换当下就要切到新渠道，避免同一轮自动生图读到旧渠道的开关。
    assert.equal(settings.imageGeneration.autoGenerate, false);
    assert.equal(settings.imageGeneration.promptLanguage, 'en');
    settings.imageGeneration.autoGenerate = true;
    settings.imageGeneration.backend = 'nanobanana';
    assert.equal(settings.imageGeneration.autoGenerate, false);
    assert.equal(settings.imageGeneration.promptLanguage, 'en');
    settings.imageGeneration.promptLanguage = 'zh';
    settings.imageGeneration.backend = 'comfyui';
    assert.equal(settings.imageGeneration.autoGenerate, true);
    assert.equal(settings.imageGeneration.promptLanguage, 'zh');
    settings.imageGeneration.autoGenerate = false;
    settings.imageGeneration.backend = 'novelai';
    assert.equal(settings.imageGeneration.autoGenerate, true);
    assert.equal(settings.imageGeneration.promptLanguage, 'en');
    await nextTick();

    const restored = reload();
    for (const backend of BACKENDS) {
      restored.imageGeneration.backend = backend;
      assert.equal(restored.imageGeneration.enabled, true);
      assert.equal(restored.imageGeneration.autoGenerate, backend === 'novelai');
      assert.equal(restored.imageGeneration.promptLanguage, backend === 'novelai' ? 'en' : 'zh');
    }
    await nextTick();
  });
}

async function testLegacyPreferencesOnlyMigrateToTheirOwnBackend(): Promise<void> {
  for (const selected of BACKENDS) {
    await withSettings({
      imageGeneration: { enabled: true, backend: selected, autoGenerate: true, promptLanguage: 'zh' },
    }, async settings => {
      for (const backend of BACKENDS) {
        settings.imageGeneration.backend = backend;
        assert.equal(settings.imageGeneration.autoGenerate, backend === selected);
        assert.equal(settings.imageGeneration.promptLanguage, backend === selected && backend !== 'novelai' ? 'zh' : 'en');
      }
      await nextTick();
    });
  }
  await withSettings({ comfyUi: { enabled: true } }, async settings => {
    assert.equal(settings.imageGeneration.enabled, true);
    assert.equal(settings.imageGeneration.backend, 'comfyui');
    assert.equal(settings.novelAi.steps, 28);
    assert.equal(settings.novelAi.scale, 5);
  });
}

async function testUpgradeResetsParametersOnceAndPreservesConnections(): Promise<void> {
  const workflowJson = JSON.stringify({ sampler: { inputs: { steps: 8, cfg: 1 } } });
  const connection = {
    baseUrl: 'http://127.0.0.1:8288',
    workflowJson,
    workflowApiJson: workflowJson,
    positiveNodeId: 'positive',
    positiveNodeManual: true,
    negativeNodeId: 'negative',
  };
  for (const provider of ['mmsp', 'google-official'] as const) {
    await withSettings({
      imageGenerationSettingsVersion: undefined,
      theme: 'dark',
      imageGeneration: { enabled: true, backend: 'novelai', autoGenerate: true, promptLanguage: 'zh' },
      imageGenerationBackendPreferences: {
        comfyui: { autoGenerate: true, promptLanguage: 'zh' },
        novelai: { autoGenerate: true, promptLanguage: 'zh' },
        nanobanana: { autoGenerate: true, promptLanguage: 'zh' },
      },
      comfyUi: {
        ...connection,
        overrideSize: true,
        width: 2048,
        height: 1536,
        randomSeed: false,
        fixedSeed: 123,
        stylePresetId: 'custom',
        stylePrompt: 'old-style',
        negativePrompt: 'old-negative',
      },
      novelAi: {
        baseUrl: 'https://image.novelai.net',
        apiKey: 'novelai-offline-placeholder',
        model: 'old-model',
        steps: 8,
        scale: 1,
        sampler: 'res_multistep',
        noiseSchedule: 'normal',
        sizeId: 'landscape',
        ucPreset: 4,
        qualityToggle: false,
        cfgRescale: 1,
        negativePrompt: 'old-negative',
        stylePresetId: 'custom',
        stylePrompt: 'old-style',
      },
      nanoBanana: {
        provider,
        baseUrl: 'https://images.example/api/v1',
        apiKey: 'nanobanana-offline-placeholder',
        model: 'old-model',
        aspectRatio: '16:9',
        imageSize: '2K',
        stylePrompt: 'old-style',
      },
    }, async (settings, reload) => {
      assert.equal(settings.theme, 'dark');
      assert.deepEqual(JSON.parse(JSON.stringify(settings.comfyUi)), {
        ...createDefaultComfyUiSettings(),
        ...connection,
      });
      assert.deepEqual(JSON.parse(JSON.stringify(settings.novelAi)), {
        ...createDefaultNovelAiSettings(),
        baseUrl: 'https://image.novelai.net',
        apiKey: 'novelai-offline-placeholder',
      });
      assert.deepEqual(JSON.parse(JSON.stringify(settings.nanoBanana)), {
        ...createDefaultNanoBananaSettings(),
        provider,
        baseUrl: 'https://images.example/api/v1',
        apiKey: 'nanobanana-offline-placeholder',
      });
      // 不操作设置直接重载，迁移仍必须已完成并落盘。
      const restored = reload();
      assert.equal(restored.novelAi.steps, 28);
      assert.equal(JSON.parse(localStorage.getItem(STORAGE_KEY)!).imageGenerationSettingsVersion, 1);
      for (const backend of BACKENDS) {
        restored.imageGeneration.backend = backend;
        assert.equal(restored.imageGeneration.enabled, true);
        assert.equal(restored.imageGeneration.autoGenerate, false);
        assert.equal(restored.imageGeneration.promptLanguage, 'en');
      }
      restored.novelAi.steps = 20;
      restored.novelAi.scale = 7;
      restored.comfyUi.width = 640;
      restored.nanoBanana.aspectRatio = '16:9';
      restored.imageGeneration.autoGenerate = true;
      await nextTick();
      const reopened = reload();
      assert.equal(reopened.novelAi.steps, 20);
      assert.equal(reopened.novelAi.scale, 7);
      assert.equal(reopened.comfyUi.width, 640);
      assert.equal(reopened.nanoBanana.aspectRatio, '16:9');
      assert.equal(reopened.imageGeneration.autoGenerate, true);
      assert.equal(reopened.comfyUi.workflowJson, workflowJson);
    });
  }
}

async function testNovelAiEditablePromptsAndCustomSizeSurviveReload(): Promise<void> {
  await withSettings({}, async (settings, reload) => {
    const originalQuality = settings.novelAi.positivePrompt;
    settings.novelAi.model = 'nai-diffusion-4-5-curated';
    assert.notEqual(settings.novelAi.positivePrompt, originalQuality, 'untouched defaults should follow the model');
    Object.assign(settings.novelAi, {
      positivePrompt: 'player positive', negativePrompt: 'player negative', ucPreset: 'custom',
      stylePrompt: 'player style', stylePresetId: 'custom',
      sizeId: 'custom', customWidth: 1536, customHeight: 2048,
    });
    settings.novelAi.model = 'nai-diffusion-5-full';
    assert.equal(settings.novelAi.positivePrompt, 'player positive');
    assert.equal(settings.novelAi.negativePrompt, 'player negative');
    for (const backend of BACKENDS) settings.imageGeneration.backend = backend;
    await nextTick();
    const restored = reload();
    assert.equal(restored.novelAi.positivePrompt, 'player positive');
    assert.equal(restored.novelAi.negativePrompt, 'player negative');
    assert.equal(restored.novelAi.stylePrompt, 'player style');
    assert.equal(restored.novelAi.ucPreset, 'custom');
    assert.equal(restored.novelAi.sizeId, 'custom');
    assert.equal(restored.novelAi.customWidth, 1536);
    assert.equal(restored.novelAi.customHeight, 2048);
    restored.novelAi.positivePrompt = '';
    restored.novelAi.negativePrompt = '';
    restored.novelAi.stylePrompt = '';
    await nextTick();
    const cleared = reload();
    assert.equal(cleared.novelAi.positivePrompt, '');
    assert.equal(cleared.novelAi.negativePrompt, '');
    assert.equal(cleared.novelAi.stylePrompt, '');
  });
}

export const imageGenerationSettingsTests = [
  ['image settings backend parameters survive switching and reload', testBackendParametersSurviveSwitchingAndReload],
  ['image settings backend preferences are independent', testBackendPreferencesAreIndependent],
  ['image settings legacy preferences only migrate to their own backend', testLegacyPreferencesOnlyMigrateToTheirOwnBackend],
  ['image settings upgrade resets parameters once and preserves connections', testUpgradeResetsParametersOnceAndPreservesConnections],
  ['image settings novelai editable prompts and custom size survive reload', testNovelAiEditablePromptsAndCustomSizeSurviveReload],
] as const;
