import assert from 'node:assert/strict';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import {
  createDefaultNovelAiSettings,
  normalizeNovelAiSettings,
  resolveNovelAiSize,
  useSettingsStore,
} from '../../src/stores/settings';
import { generateNovelAiImage, isValidNovelAiSize, type NovelAiGenerateOptions } from '../../src/utils/novelAiImageClient';
import { composeNovelAiPrompt, getNovelAiQualityPrompt, getNovelAiNegativePrompt, NOVELAI_UC_PRESET_VALUES } from '../../src/utils/novelAiPromptPresets';
import { useComfyUiImageGeneration } from '../../src/composables/useComfyUiImageGeneration';

async function captureRequest(overrides: Partial<NovelAiGenerateOptions> = {}) {
  const originalFetch = globalThis.fetch;
  let endpoint = '';
  let body: Record<string, any> | undefined;
  globalThis.fetch = async (input, init) => {
    endpoint = String(input);
    body = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ images: ['iVBORw0KGgo='] }), {
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const defaults = createDefaultNovelAiSettings();
    await generateNovelAiImage({
      ...defaults,
      baseUrl: 'https://image.novelai.net',
      apiKey: 'offline-test-placeholder',
      prompt: 'a red apple on a table',
      negativePrompt: 'blurry',
      ...resolveNovelAiSize(defaults.sizeId, 'official'),
      ...overrides,
    });
    assert.ok(body);
    return { endpoint, body };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testOfficialStructuredPrompts(): Promise<void> {
  for (const model of ['nai-diffusion-4-5-full', 'nai-diffusion-5-full']) {
    const { endpoint, body } = await captureRequest({ model });
    assert.equal(endpoint, 'https://image.novelai.net/ai/generate-image');
    assert.equal(body.model, model);
    assert.equal(body.parameters.params_version, 4);
    assert.equal(body.parameters.n_samples, 1);
    assert.deepEqual(body.parameters.v4_prompt, {
      caption: { base_caption: body.input, char_captions: [] },
      use_coords: false,
      use_order: true,
    });
    assert.deepEqual(body.parameters.v4_negative_prompt, {
      caption: { base_caption: 'blurry', char_captions: [] },
      legacy_uc: false,
    });
  }
}

async function testCompatibleRequestStaysUnchanged(): Promise<void> {
  const { body } = await captureRequest({ baseUrl: 'https://compatible.example', width: 920, height: 1536 });
  assert.equal(body.parameters.width, 920);
  assert.equal(body.parameters.height, 1536);
  assert.equal(body.parameters.negative_prompt, 'blurry');
  assert.equal(body.parameters.ucPreset, 4);
  assert.equal(body.parameters.qualityToggle, false);
  assert.equal('v4_prompt' in body.parameters, false);
  assert.equal('v4_negative_prompt' in body.parameters, false);
}

async function testLegacyOfficialRequestStaysUnchanged(): Promise<void> {
  const { body } = await captureRequest({ model: 'nai-diffusion-3' });
  assert.equal('v4_prompt' in body.parameters, false);
  assert.equal('v4_negative_prompt' in body.parameters, false);
}

async function testOfficialRequestNormalizesCompatibleSampling(): Promise<void> {
  const { body } = await captureRequest({ sampler: 'euler_ancestral', noiseSchedule: 'normal' });
  assert.equal(body.parameters.sampler, 'k_euler_ancestral');
  assert.equal(body.parameters.noise_schedule, 'karras');

  const compatible = await captureRequest({
    baseUrl: 'https://compatible.example',
    sampler: 'euler_ancestral',
    noiseSchedule: 'normal',
  });
  assert.equal(compatible.body.parameters.sampler, 'euler_ancestral');
  assert.equal(compatible.body.parameters.noise_schedule, 'normal');
}

function testOfficialSettingsNormalizeCompatibleSampling(): void {
  const settings = normalizeNovelAiSettings({
    baseUrl: 'https://image.novelai.net',
    sampler: 'euler_ancestral',
    noiseSchedule: 'normal',
  });
  assert.equal(settings.sampler, 'k_euler_ancestral');
  assert.equal(settings.noiseSchedule, 'karras');

  const unsupported = normalizeNovelAiSettings({
    ...settings,
    sampler: 'res_multistep',
    noiseSchedule: 'sgm_uniform',
  });
  assert.equal(unsupported.sampler, 'k_euler_ancestral');
  assert.equal(unsupported.noiseSchedule, 'karras');

  const custom = normalizeNovelAiSettings({ ...settings, sampler: 'custom_sampler', noiseSchedule: 'custom_schedule' });
  assert.equal(custom.sampler, 'custom_sampler');
  assert.equal(custom.noiseSchedule, 'custom_schedule');

  const official = normalizeNovelAiSettings({ ...settings, sampler: 'k_dpmpp_2m', noiseSchedule: 'native' });
  assert.equal(official.sampler, 'k_dpmpp_2m');
  assert.equal(official.noiseSchedule, 'native');
}

async function testChangingToOfficialUpdatesSampling(): Promise<void> {
  const previousPinia = getActivePinia();
  setActivePinia(createPinia());
  const settings = useSettingsStore();
  try {
    settings.novelAi.baseUrl = 'https://compatible.example';
    settings.novelAi.sampler = 'euler_ancestral';
    settings.novelAi.noiseSchedule = 'normal';
    await nextTick();
    assert.equal(settings.novelAi.sampler, 'euler_ancestral');
    assert.equal(settings.novelAi.noiseSchedule, 'normal');

    settings.novelAi.baseUrl = 'https://image.novelai.net';
    await nextTick();
    assert.equal(settings.novelAi.sampler, 'k_euler_ancestral');
    assert.equal(settings.novelAi.noiseSchedule, 'karras');
  } finally {
    settings.$dispose();
    setActivePinia(previousPinia);
  }
}

async function testServerErrorIsNotRetried(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    return new Response(JSON.stringify({ message: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const defaults = createDefaultNovelAiSettings();
    await assert.rejects(
      generateNovelAiImage({
        ...defaults,
        baseUrl: 'https://image.novelai.net',
        apiKey: 'offline-test-placeholder',
        prompt: 'a red apple on a table',
        ...resolveNovelAiSize(defaults.sizeId, 'official'),
      }),
      error => {
        assert.equal((error as { code?: string }).code, 'bad-response');
        assert.equal((error as { detail?: string }).detail, 'Internal Server Error');
        return true;
      },
    );
    assert.equal(requestCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function testSizesFollowChannel(): void {
  assert.deepEqual(resolveNovelAiSize('portrait', 'official'), {
    id: 'portrait',
    width: 832,
    height: 1216,
  });
  assert.deepEqual(resolveNovelAiSize('landscape', 'official'), {
    id: 'landscape',
    width: 1216,
    height: 832,
  });
  assert.deepEqual(resolveNovelAiSize('square', 'official'), {
    id: 'square',
    width: 1024,
    height: 1024,
  });
  assert.equal(resolveNovelAiSize('portrait', 'compat').width, 920);
  assert.equal(resolveNovelAiSize('landscape').height, 920);
}

function testVisiblePromptsMigrateWithoutLosingEdits(): void {
  const legacy = normalizeNovelAiSettings({ qualityToggle: true, ucPreset: 1, negativePrompt: 'my negative' });
  assert.equal(legacy.positivePrompt, getNovelAiQualityPrompt(legacy.model));
  assert.equal(legacy.negativePrompt, `${getNovelAiNegativePrompt(legacy.model, 1)}, my negative`);
  assert.deepEqual(normalizeNovelAiSettings(legacy), legacy, 'normalizing again must not duplicate preset words');

  const edited = normalizeNovelAiSettings({
    ...legacy, positivePrompt: 'my quality', negativePrompt: 'my edited negative', stylePresetId: 'custom', stylePrompt: 'my style',
  });
  assert.equal(edited.positivePrompt, 'my quality');
  assert.equal(edited.negativePrompt, 'my edited negative');
  assert.equal(edited.stylePrompt, 'my style');
  assert.equal(normalizeNovelAiSettings({ ...edited, positivePrompt: '', negativePrompt: '' }).negativePrompt, '');
  assert.equal(normalizeNovelAiSettings({ qualityToggle: false, ucPreset: 4 }).positivePrompt, '');
  assert.deepEqual(NOVELAI_UC_PRESET_VALUES, [0, 1, 3, 4]);
  assert.equal(getNovelAiNegativePrompt(edited.model, 4), '');
  assert.notEqual(getNovelAiNegativePrompt('nai-diffusion-5-full', 1), getNovelAiNegativePrompt('nai-diffusion-4-5-full', 1));
  assert.equal(getNovelAiQualityPrompt('unverified-model'), '');
  assert.equal(getNovelAiNegativePrompt('unverified-model', 0), '');
}

async function testVisiblePromptsAreExactlyWhatIsSent(): Promise<void> {
  const previousPinia = getActivePinia();
  setActivePinia(createPinia());
  const settings = useSettingsStore();
  try {
    settings.imageGeneration.enabled = true;
    settings.imageGeneration.backend = 'novelai';
    settings.novelAi.baseUrl = 'https://image.novelai.net';
    settings.novelAi.apiKey = 'offline-placeholder';
    settings.novelAi.stylePrompt = 'my style';
    settings.novelAi.positivePrompt = 'my quality';
    settings.novelAi.negativePrompt = 'my negative';
    const generation = useComfyUiImageGeneration();
    const preview = generation.composePrompt('my scene');
    assert.equal(preview, 'my style, my scene, my quality');
    const { body } = await captureRequest({ prompt: preview, negativePrompt: settings.novelAi.negativePrompt });
    assert.equal(body.input, preview);
    assert.equal(body.parameters.v4_prompt.caption.base_caption, preview);
    assert.equal(body.parameters.negative_prompt, 'my negative');
    assert.equal(body.parameters.v4_negative_prompt.caption.base_caption, 'my negative');
    assert.equal(body.parameters.ucPreset, 4);
    assert.equal(body.parameters.qualityToggle, false);
    settings.novelAi.positivePrompt = '';
    assert.equal(generation.composePrompt('my scene'), 'my style, my scene');
    assert.equal(composeNovelAiPrompt('', ' my scene ', ''), 'my scene');
    const emptyNegative = await captureRequest({ prompt: 'my scene', negativePrompt: '' });
    assert.equal(emptyNegative.body.parameters.v4_negative_prompt.caption.base_caption, '');
    assert.equal(emptyNegative.body.parameters.negative_prompt, '');
    settings.novelAi.sizeId = 'custom';
    settings.novelAi.customWidth = 1000;
    assert.equal(generation.isReady.value, false);
    settings.novelAi.customWidth = 1024;
    settings.novelAi.customHeight = 1024;
    assert.equal(generation.isReady.value, true);
  } finally {
    await nextTick();
    settings.$dispose();
    setActivePinia(previousPinia);
  }
}

async function testInvalidDimensionsNeverReachNetwork(): Promise<void> {
  const invalidSizes = [[0, 1024], [1000, 1024], [1024.5, 1024], [2048, 2048], [NaN, 1024], [Infinity, 1024]];
  for (const [width, height] of invalidSizes) {
    assert.equal(isValidNovelAiSize(width, height, 'official'), false);
  }
  assert.equal(isValidNovelAiSize(1536, 2048, 'official'), true);
  assert.equal(isValidNovelAiSize(64, 64, 'official'), true);
  assert.equal(isValidNovelAiSize(920, 1536, 'compat'), true);
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('invalid size reached network'); };
  try {
    for (const [width, height] of invalidSizes) {
      await assert.rejects(generateNovelAiImage({
        ...createDefaultNovelAiSettings(), baseUrl: 'https://image.novelai.net', apiKey: 'offline-placeholder',
        prompt: 'my scene', width, height,
      }), error => (error as { code?: string }).code === 'invalid-size');
    }
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
  const custom = normalizeNovelAiSettings({ sizeId: 'custom', customWidth: 1536, customHeight: 2048 });
  assert.deepEqual(resolveNovelAiSize('custom', 'official', custom), { id: 'custom', width: 1536, height: 2048 });
  const { body } = await captureRequest({ width: custom.customWidth, height: custom.customHeight });
  assert.equal(body.parameters.width, 1536);
  assert.equal(body.parameters.height, 2048);
}

export const novelAiImageTests = [
  ['novelai official structured prompts match generation contract', testOfficialStructuredPrompts],
  ['novelai compatible request preserves existing parameters', testCompatibleRequestStaysUnchanged],
  ['novelai legacy official request preserves existing parameters', testLegacyOfficialRequestStaysUnchanged],
  ['novelai official requests normalize compatible sampling', testOfficialRequestNormalizesCompatibleSampling],
  ['novelai official settings normalize compatible sampling', testOfficialSettingsNormalizeCompatibleSampling],
  ['novelai switching to official updates visible sampling', testChangingToOfficialUpdatesSampling],
  ['novelai server errors are not retried', testServerErrorIsNotRetried],
  ['novelai sizes follow official or compatible channel', testSizesFollowChannel],
  ['novelai visible prompts migrate without losing edits', testVisiblePromptsMigrateWithoutLosingEdits],
  ['novelai visible prompt preview is exactly what is sent', testVisiblePromptsAreExactlyWhatIsSent],
  ['novelai invalid custom dimensions never reach network', testInvalidDimensionsNeverReachNetwork],
] as const;
