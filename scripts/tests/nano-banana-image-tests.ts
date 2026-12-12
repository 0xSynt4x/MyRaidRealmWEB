import assert from 'node:assert/strict';
import { requestStandaloneProviderTextCore } from '../../runtime/standaloneProviderCore';
import { buildMmspTextRequest, normalizeMmspBaseUrl } from '../../runtime/mmsp';
import {
  buildNanoBananaRequestBody,
  createDefaultNanoBananaSettings,
  extractOfficialNanoBananaImage,
  fetchNanoBananaModels,
  generateNanoBananaImage,
  resolveNanoBananaEndpoint,
  testNanoBananaConnection,
} from '../../src/utils/nanoBananaImageClient';
import type { NanoBananaSettings } from '../../src/utils/nanoBananaImageClient';

function withFetch<T>(mock: typeof fetch, run: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  return run().finally(() => { globalThis.fetch = originalFetch; });
}

function mmspStream(events: unknown[]): Response {
  return new Response(`${events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('')}data: [DONE]\n\n`, {
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

async function testMmsPTextStreamAndLegacyOpenAiRequest(): Promise<void> {
  assert.equal(normalizeMmspBaseUrl(' https://go.penguin.ooo/api/v1/stream/ '), 'https://go.penguin.ooo/api/v1');
  assert.deepEqual(
    buildMmspTextRequest('gemini-3.5-flash', [
      { role: 'system', content: 'System guidance' },
      { role: 'user', content: 'Hello' },
    ]),
    {
      model: 'gemini-3.5-flash',
      messages: [{ role: 'user', content_items: [{ type: 'text.done', text: 'Hello' }] }],
      config: { system_prompt: 'System guidance' },
    },
  );

  let mmspRequest: { url: string; init?: RequestInit } | undefined;
  const mmspReply = await withFetch(async (input, init) => {
    mmspRequest = { url: String(input), init };
    return mmspStream([
      { event_type: 'delta', content_items: [{ type: 'text.delta', text: 'MMSP_' }] },
      { event_type: 'delta', content_items: [{ type: 'text.done', text: 'MMSP_OK' }] },
      { event_type: 'stop', content_items: [], finish_reason: 'stop' },
    ]);
  }, () => requestStandaloneProviderTextCore({
    api: { apiurl: 'https://go.penguin.ooo/api/v1', key: 'test-key', model: 'gemini-3.5-flash', source: 'mmsp' },
    prompt: { systemPrompt: 'Be concise', userPrompt: 'Say the readiness token.' },
    signal: new AbortController().signal,
    logPrefix: '[test]',
    onPartialText: () => undefined,
  }));

  assert.equal(mmspRequest?.url, 'https://go.penguin.ooo/api/v1/stream');
  assert.equal(new Headers(mmspRequest?.init?.headers).get('Authorization'), 'Bearer test-key');
  assert.equal(new Headers(mmspRequest?.init?.headers).get('Accept'), 'text/event-stream');
  assert.equal(mmspReply.text, 'MMSP_OK');
  assert.equal(mmspReply.debugTrace.api_mode, 'mmsp');

  let legacyBody: any;
  await withFetch(async (_input, init) => {
    legacyBody = JSON.parse(String(init?.body));
    return Response.json({ choices: [{ message: { content: 'OpenAI compatible reply' } }] });
  }, async () => {
    const reply = await requestStandaloneProviderTextCore({
      api: { apiurl: 'https://openai-compatible.example', key: 'test-key', model: 'legacy-model', source: 'openai_compatible' },
      prompt: { systemPrompt: 'Existing system', userPrompt: 'Existing request' },
      signal: new AbortController().signal,
      logPrefix: '[test]',
    });
    assert.equal(reply.text, 'OpenAI compatible reply');
  });
  assert.deepEqual(legacyBody.messages, [
    { role: 'system', content: 'Existing system' },
    { role: 'user', content: 'Existing request' },
  ]);
  assert.equal(legacyBody.stream, false);
}

async function testNanoBananaMmsPRequestAndImages(): Promise<void> {
  const settings: NanoBananaSettings = {
    ...createDefaultNanoBananaSettings(),
    provider: 'mmsp',
    baseUrl: 'https://go.penguin.ooo/api/v1',
    apiKey: 'test-key',
    aspectRatio: '3:2',
    imageSize: '2K',
  };
  assert.equal(resolveNanoBananaEndpoint(settings), 'https://go.penguin.ooo/api/v1/stream');
  assert.deepEqual(buildNanoBananaRequestBody(settings, 'quiet landscape'), {
    model: 'gemini-nano-banana-3',
    messages: [{ role: 'user', content_items: [{ type: 'text.done', text: 'quiet landscape' }] }],
    config: { image_config: { aspect_ratio: '3:2', resolution: '2K' } },
  });

  let request: { url: string; init?: RequestInit } | undefined;
  const image = await withFetch(async (input, init) => {
    request = { url: String(input), init };
    return mmspStream([
      { event_type: 'delta', content_items: [{ type: 'inline_data.delta', mime_type: 'image/png', data: 'not-used' }] },
      { event_type: 'delta', content_items: [{ type: 'inline_data.done', mime_type: 'image/png', data: 'aGVsbG8=' }] },
      { event_type: 'stop', content_items: [], finish_reason: 'stop' },
    ]);
  }, () => generateNanoBananaImage({ settings, prompt: 'quiet landscape' }));

  assert.equal(request?.url, 'https://go.penguin.ooo/api/v1/stream');
  assert.equal(new Headers(request?.init?.headers).get('Authorization'), 'Bearer test-key');
  assert.equal(image.dataUrl, 'data:image/png;base64,aGVsbG8=');
  assert.equal(image.mimeType, 'image/png');
}

async function testOfficialGoogleInteractionRequestAndResponse(): Promise<void> {
  const settings: NanoBananaSettings = {
    ...createDefaultNanoBananaSettings(),
    provider: 'google-official',
    baseUrl: '',
    apiKey: 'google-test-key',
    aspectRatio: '16:9',
    imageSize: '4K',
  };
  assert.equal(resolveNanoBananaEndpoint(settings), 'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.deepEqual(buildNanoBananaRequestBody(settings, 'paint a quiet landscape'), {
    model: 'gemini-nano-banana-3',
    input: 'paint a quiet landscape',
    response_format: { type: 'image', mime_type: 'image/png', aspect_ratio: '16:9', image_size: '4K' },
  });
  const generated = extractOfficialNanoBananaImage({
    steps: [{ type: 'model_output', content: [{ type: 'image', mime_type: 'image/jpeg', data: 'aGVsbG8=' }] }],
  });
  assert.deepEqual(generated, { dataUrl: 'data:image/jpeg;base64,aGVsbG8=', mimeType: 'image/jpeg' });

  let request: { url: string; init?: RequestInit } | undefined;
  const image = await withFetch(async (input, init) => {
    request = { url: String(input), init };
    return Response.json({
      steps: [{ type: 'model_output', content: [{ type: 'image', mime_type: 'image/png', data: 'aGVsbG8=' }] }],
    });
  }, () => generateNanoBananaImage({ settings, prompt: 'paint a quiet landscape' }));

  assert.equal(request?.url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(new Headers(request?.init?.headers).get('x-goog-api-key'), 'google-test-key');
  assert.equal(new Headers(request?.init?.headers).get('Api-Revision'), '2026-05-20');
  assert.equal(image.dataUrl, 'data:image/png;base64,aGVsbG8=');
}

async function testNanoBananaModelsAndConnectionChecks(): Promise<void> {
  const settings: NanoBananaSettings = {
    ...createDefaultNanoBananaSettings(),
    baseUrl: 'https://go.penguin.ooo/api/v1',
    apiKey: 'test-key',
  };
  let requestedUrl = '';
  await withFetch(async input => {
    requestedUrl = String(input);
    return Response.json({ data: [{ id: 'gemini-nano-banana-3' }, { id: 'gemini-3.5-flash' }] });
  }, async () => {
    assert.deepEqual(await fetchNanoBananaModels(settings), ['gemini-nano-banana-3', 'gemini-3.5-flash']);
  });
  assert.equal(requestedUrl, 'https://go.penguin.ooo/api/v1/models');

  const status = await withFetch(async () => new Response(null, { status: 401 }), () =>
    testNanoBananaConnection(settings),
  );
  assert.equal(status, 'unauthorized');
}

export const nanoBananaImageTests = [
  ['MMSP text streaming works and existing OpenAI-compatible requests stay unchanged', testMmsPTextStreamAndLegacyOpenAiRequest],
  ['Nano Banana MMSP settings produce a stored image from streamed image data', testNanoBananaMmsPRequestAndImages],
  ['official Nano Banana uses Google Interactions image requests and responses', testOfficialGoogleInteractionRequestAndResponse],
  ['Nano Banana model-list and connection checks do not generate images', testNanoBananaModelsAndConnectionChecks],
] as const;
