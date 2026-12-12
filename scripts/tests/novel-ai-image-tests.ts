import assert from 'node:assert/strict';
import { createDefaultNovelAiSettings, resolveNovelAiSize } from '../../src/stores/settings';
import { generateNovelAiImage, type NovelAiGenerateOptions } from '../../src/utils/novelAiImageClient';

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
  assert.equal(body.parameters.ucPreset, 0);
  assert.equal(body.parameters.qualityToggle, true);
  assert.equal('v4_prompt' in body.parameters, false);
  assert.equal('v4_negative_prompt' in body.parameters, false);
}

async function testLegacyOfficialRequestStaysUnchanged(): Promise<void> {
  const { body } = await captureRequest({ model: 'nai-diffusion-3' });
  assert.equal('v4_prompt' in body.parameters, false);
  assert.equal('v4_negative_prompt' in body.parameters, false);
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

export const novelAiImageTests = [
  ['novelai official structured prompts match generation contract', testOfficialStructuredPrompts],
  ['novelai compatible request preserves existing parameters', testCompatibleRequestStaysUnchanged],
  ['novelai legacy official request preserves existing parameters', testLegacyOfficialRequestStaysUnchanged],
  ['novelai sizes follow official or compatible channel', testSizesFollowChannel],
] as const;
