import { buildCorsRelayUrl, isLocalOrPrivateApiUrl, isSuspectedBrowserCorsFailure } from '../../runtime/corsRelay';
import { consumeMmspStream, normalizeMmspBaseUrl, type MmspEvent } from '../../runtime/mmsp';

export const NANOBANANA_OFFICIAL_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
export const NANOBANANA_OFFICIAL_MODEL = 'gemini-nano-banana-3';
export const NANOBANANA_MMSP_BASE_URL = 'https://go.penguin.ooo/api/v1';
export type NanoBananaProvider = 'mmsp' | 'google-official';

export interface NanoBananaSettings {
  provider: NanoBananaProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  aspectRatio: string;
  imageSize: '1K' | '2K' | '4K' | '8K';
  stylePrompt: string;
}

export const NANOBANANA_ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'] as const;
export const NANOBANANA_IMAGE_SIZES = ['1K', '2K', '4K', '8K'] as const;

export function createDefaultNanoBananaSettings(): NanoBananaSettings {
  return {
    provider: 'mmsp',
    baseUrl: NANOBANANA_MMSP_BASE_URL,
    apiKey: '',
    model: NANOBANANA_OFFICIAL_MODEL,
    aspectRatio: '2:3',
    imageSize: '1K',
    stylePrompt: '',
  };
}

export function normalizeNanoBananaSettings(input?: Partial<NanoBananaSettings> | null): NanoBananaSettings {
  const defaults = createDefaultNanoBananaSettings();
  const provider = input?.provider === 'google-official' ? 'google-official' : 'mmsp';
  const providerDefaultBaseUrl = provider === 'mmsp' ? NANOBANANA_MMSP_BASE_URL : NANOBANANA_OFFICIAL_BASE_URL;
  return {
    provider,
    baseUrl:
      typeof input?.baseUrl === 'string'
        ? input.baseUrl.trim().replace(/\/+$/, '') || providerDefaultBaseUrl
        : providerDefaultBaseUrl,
    apiKey: typeof input?.apiKey === 'string' ? input.apiKey : defaults.apiKey,
    model: typeof input?.model === 'string' && input.model.trim() ? input.model.trim() : defaults.model,
    aspectRatio: NANOBANANA_ASPECT_RATIOS.includes(input?.aspectRatio as (typeof NANOBANANA_ASPECT_RATIOS)[number])
      ? input!.aspectRatio!
      : defaults.aspectRatio,
    imageSize: NANOBANANA_IMAGE_SIZES.includes(input?.imageSize as NanoBananaSettings['imageSize'])
      ? input!.imageSize!
      : defaults.imageSize,
    stylePrompt: typeof input?.stylePrompt === 'string' ? input.stylePrompt : defaults.stylePrompt,
  };
}

export class NanoBananaImageError extends Error {
  constructor(
    readonly code:
      | 'invalid-url'
      | 'unreachable'
      | 'timeout'
      | 'aborted'
      | 'missing-key'
      | 'unauthorized'
      | 'payment-required'
      | 'content-rejected'
      | 'rate-limited'
      | 'bad-response'
      | 'empty-output'
      | 'storage-full',
    message: string,
    readonly detail?: string,
  ) {
    super(message);
    this.name = 'NanoBananaImageError';
  }
}

type NanoBananaEndpointOptions = Pick<NanoBananaSettings, 'provider' | 'baseUrl'>;

export function resolveNanoBananaEndpoint(settings: NanoBananaEndpointOptions): string {
  if (settings.provider === 'google-official') {
    const baseUrl = resolveGoogleApiBaseUrl(settings.baseUrl);
    return /\/interactions$/.test(baseUrl) ? baseUrl : `${baseUrl}/interactions`;
  }
  const baseUrl = normalizeMmspBaseUrl(settings.baseUrl);
  return baseUrl ? `${baseUrl}/stream` : '';
}

function resolveGoogleApiBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '').replace(/\/(interactions|models)$/, '') || NANOBANANA_OFFICIAL_BASE_URL;
}

export function buildNanoBananaRequestBody(settings: NanoBananaSettings, prompt: string): Record<string, unknown> {
  if (settings.provider === 'google-official') {
    return {
      model: settings.model,
      input: prompt,
      response_format: {
        type: 'image',
        mime_type: 'image/png',
        aspect_ratio: settings.aspectRatio,
        image_size: settings.imageSize,
      },
    };
  }
  return {
    model: settings.model,
    messages: [{ role: 'user', content_items: [{ type: 'text.done', text: prompt }] }],
    config: {
      image_config: { aspect_ratio: settings.aspectRatio, resolution: settings.imageSize },
    },
  };
}

export interface NanoBananaGeneratedImage {
  dataUrl: string;
  mimeType: string;
}

type ImagePayload = { data?: unknown; mime_type?: unknown; mimeType?: unknown; type?: unknown };

function imageFromPayload(image: ImagePayload): NanoBananaGeneratedImage | null {
  if (typeof image.data !== 'string' || !image.data.trim()) return null;
  const mimeType = typeof image.mime_type === 'string'
    ? image.mime_type
    : typeof image.mimeType === 'string' ? image.mimeType : 'image/png';
  if (!/^image\/[\w.+-]+$/i.test(mimeType)) return null;
  return { dataUrl: `data:${mimeType};base64,${image.data}`, mimeType };
}

export function extractOfficialNanoBananaImage(payload: unknown): NanoBananaGeneratedImage | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const directImage = record.output_image;
  if (directImage && typeof directImage === 'object') {
    const image = imageFromPayload(directImage as ImagePayload);
    if (image) return image;
  }
  if (Array.isArray(record.steps)) {
    for (const step of record.steps) {
      if (!step || typeof step !== 'object') continue;
      const stepRecord = step as Record<string, unknown>;
      if (stepRecord.type !== 'model_output' || !Array.isArray(stepRecord.content)) continue;
      for (const content of stepRecord.content) {
        if (!content || typeof content !== 'object') continue;
        const imageRecord = content as ImagePayload;
        if (imageRecord.type !== 'image') continue;
        const image = imageFromPayload(imageRecord);
        if (image) return image;
      }
    }
  }
  return null;
}

async function responseError(response: Response): Promise<NanoBananaImageError> {
  const text = await response.text().catch(() => '');
  let detail = text.trim().slice(0, 1000);
  try {
    const payload = JSON.parse(text);
    detail = String(payload?.error?.message ?? payload?.error ?? payload?.message ?? detail).slice(0, 1000);
  } catch {
    // Keep the plain-text error returned by proxies and providers.
  }
  const status = response.status;
  const code = status === 401 || status === 403 ? 'unauthorized'
    : status === 402 ? 'payment-required'
      : status === 429 ? 'rate-limited'
        : status === 400 || status === 422 ? 'content-rejected'
          : 'bad-response';
  return new NanoBananaImageError(code, `HTTP ${status}`, detail);
}

export interface GenerateNanoBananaImageOptions {
  settings: NanoBananaSettings;
  prompt: string;
  signal?: AbortSignal;
  corsRelayEnabled?: boolean;
  timeoutMs?: number;
}

async function postImageRequest(endpoint: string, options: GenerateNanoBananaImageOptions, signal: AbortSignal): Promise<Response> {
  const { settings } = options;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: settings.provider === 'mmsp' ? 'text/event-stream' : 'application/json',
  };
  if (settings.provider === 'mmsp') headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  else {
    headers['x-goog-api-key'] = settings.apiKey.trim();
    headers['Api-Revision'] = '2026-05-20';
  }

  const send = (url: string) => fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(buildNanoBananaRequestBody(settings, options.prompt)),
    signal,
  });

  try {
    return await send(endpoint);
  } catch (error) {
    if (signal.aborted || !options.corsRelayEnabled || isLocalOrPrivateApiUrl(endpoint) || !isSuspectedBrowserCorsFailure(error)) {
      throw error;
    }
    return send(buildCorsRelayUrl(endpoint, globalThis.location?.origin));
  }
}

export async function generateNanoBananaImage(options: GenerateNanoBananaImageOptions): Promise<NanoBananaGeneratedImage> {
  const endpoint = resolveNanoBananaEndpoint(options.settings);
  let parsed: URL | null = null;
  try { parsed = new URL(endpoint); } catch { /* The URL is checked below. */ }
  if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) {
    throw new NanoBananaImageError('invalid-url', 'invalid-url');
  }
  if (!options.settings.apiKey.trim()) throw new NanoBananaImageError('missing-key', 'missing-key');
  if (!options.settings.model.trim()) throw new NanoBananaImageError('bad-response', 'missing-model');

  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), options.timeoutMs ?? 180_000);
  const abortFromCaller = () => timeoutController.abort();
  options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  if (options.signal?.aborted) abortFromCaller();

  try {
    const response = await postImageRequest(endpoint, options, timeoutController.signal);
    if (!response.ok) throw await responseError(response);

    if (options.settings.provider === 'mmsp') {
      let image: NanoBananaGeneratedImage | null = null;
      await consumeMmspStream(response, (event: MmspEvent) => {
        for (const item of event.content_items ?? []) {
          if (item.type === 'inline_data.done') image ??= imageFromPayload(item);
        }
      });
      if (!image) throw new NanoBananaImageError('empty-output', 'missing-image');
      return image;
    }

    const payload = await response.json();
    const image = extractOfficialNanoBananaImage(payload);
    if (!image) {
      const detail = typeof payload?.error?.message === 'string' ? payload.error.message : undefined;
      throw new NanoBananaImageError('empty-output', 'missing-image', detail);
    }
    return image;
  } catch (error) {
    if (error instanceof NanoBananaImageError) throw error;
    if (options.signal?.aborted) throw new NanoBananaImageError('aborted', 'aborted');
    if (timeoutController.signal.aborted) throw new NanoBananaImageError('timeout', 'timeout');
    if (error instanceof TypeError) throw new NanoBananaImageError('unreachable', 'network-error', error.message);
    throw new NanoBananaImageError(
      'bad-response',
      'bad-response',
      error instanceof Error ? error.message : String(error),
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

export type NanoBananaConnectionStatus = 'ok' | 'unreachable' | 'invalid-url' | 'unauthorized';

/** GET model metadata only: confirms that the configured URL/key work without generating or billing an image. */
export async function testNanoBananaConnection(settings: NanoBananaSettings, corsRelayEnabled = false): Promise<NanoBananaConnectionStatus> {
  const modelUrl = settings.provider === 'mmsp'
    ? `${normalizeMmspBaseUrl(settings.baseUrl)}/models`
    : `${resolveGoogleApiBaseUrl(settings.baseUrl)}/models`;
  let parsed: URL | null = null;
  try { parsed = new URL(modelUrl); } catch { /* The URL is checked below. */ }
  if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) return 'invalid-url';
  const headers: Record<string, string> = {};
  if (settings.provider === 'mmsp') headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  else headers['x-goog-api-key'] = settings.apiKey.trim();

  try {
    const send = (url: string) => fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
    let response: Response;
    try {
      response = await send(modelUrl);
    } catch (error) {
      if (!corsRelayEnabled || isLocalOrPrivateApiUrl(modelUrl) || !isSuspectedBrowserCorsFailure(error)) throw error;
      response = await send(buildCorsRelayUrl(modelUrl, globalThis.location?.origin));
    }
    if (response.status === 401 || response.status === 403 || (settings.provider === 'google-official' && response.status === 400)) {
      return 'unauthorized';
    }
    return 'ok';
  } catch {
    return 'unreachable';
  }
}

export async function fetchNanoBananaModels(settings: NanoBananaSettings, corsRelayEnabled = false): Promise<string[]> {
  const modelUrl = settings.provider === 'mmsp'
    ? `${normalizeMmspBaseUrl(settings.baseUrl)}/models`
    : `${resolveGoogleApiBaseUrl(settings.baseUrl)}/models`;
  let parsed: URL | null = null;
  try { parsed = new URL(modelUrl); } catch { /* The URL is checked below. */ }
  if (!parsed || (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')) {
    throw new NanoBananaImageError('invalid-url', 'invalid-url');
  }
  const headers: Record<string, string> = {};
  if (settings.provider === 'mmsp') headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  else headers['x-goog-api-key'] = settings.apiKey.trim();
  let response: Response;
  const send = (url: string) => fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  try {
    try { response = await send(modelUrl); }
    catch (error) {
      if (!corsRelayEnabled || isLocalOrPrivateApiUrl(modelUrl) || !isSuspectedBrowserCorsFailure(error)) throw error;
      response = await send(buildCorsRelayUrl(modelUrl, globalThis.location?.origin));
    }
  } catch (error) {
    throw new NanoBananaImageError('unreachable', 'network-error', error instanceof Error ? error.message : String(error));
  }
  if (!response.ok) throw await responseError(response);
  const payload = await response.json();
  const models = settings.provider === 'mmsp' ? payload?.data : payload?.models;
  return Array.isArray(models)
    ? [...new Set(models.flatMap((model: any) => {
      const id = typeof model === 'string' ? model : typeof model?.id === 'string' ? model.id : model?.name;
      return typeof id === 'string' ? [id.replace(/^models\//, '')] : [];
    }))]
    : [];
}
