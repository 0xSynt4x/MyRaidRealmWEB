/** MMSP HTTP 协议：不依赖 SDK，供文字和生图共用。 */
export function normalizeMmspBaseUrl(rawUrl: string | undefined): string {
  return (rawUrl ?? '').trim().replace(/\/+$/, '').replace(/\/(stream|models)$/, '');
}

export function buildMmspTextRequest(
  model: string,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
) {
  const systemPrompt = messages.filter(message => message.role === 'system').map(message => message.content).join('\n\n');
  return {
    model,
    messages: messages.filter(message => message.role !== 'system').map(message => ({
      role: message.role,
      content_items: [{ type: 'text.done', text: message.content }],
    })),
    // MMSP 的 Google 客户端不接受 temperature，沿用上游默认采样参数。
    config: systemPrompt ? { system_prompt: systemPrompt } : {},
  };
}

export class MmspStreamError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'MmspStreamError';
  }
}

export type MmspEvent = {
  event_type?: string;
  content_items?: { type?: string; text?: string; mime_type?: string; data?: string }[];
  model?: string;
  finish_reason?: string;
};

/** .done 包含完整内容，不能再追加到 .delta 后面；stop 才代表成功结束。 */
export async function consumeMmspStream(response: Response, onEvent: (event: MmspEvent) => void): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) throw new MmspStreamError('MMSP 响应没有数据流');
  const decoder = new TextDecoder();
  let buffer = '';
  let stopped = false;
  let ended = false;

  function processFrame(frame: string) {
    const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n').trim();
    if (!data) return;
    if (data === '[DONE]') { ended = true; return; }
    let event;
    try { event = JSON.parse(data); } catch { throw new MmspStreamError('MMSP 返回了无效的流数据'); }
    if (event?.error) {
      throw new MmspStreamError(
        String(event.error.message ?? event.error),
        Number(event.error.status ?? event.error.code) || undefined,
      );
    }
    if (stopped || !event || typeof event !== 'object') return;
    if (event.event_type === 'stop') stopped = true;
    onEvent(event);
  }

  try {
    while (!ended) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? '';
      for (const frame of frames) processFrame(frame);
      if (done) { if (buffer.trim()) processFrame(buffer); break; }
    }
    if (!stopped) throw new MmspStreamError('MMSP 连接提前结束，未收到完成事件');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function readMmspTextResponse(response: Response, onPartialText?: (text: string) => void) {
  let completedText = '';
  let pendingText = '';
  let model: string | undefined;
  await consumeMmspStream(response, event => {
    if (event.model) model = event.model;
    for (const item of event.content_items ?? []) {
      if (item.type === 'text.delta' && typeof item.text === 'string') {
        pendingText += item.text;
        if (item.text) onPartialText?.(completedText + pendingText);
      } else if (item.type === 'text.done' && typeof item.text === 'string') {
        completedText += item.text;
        pendingText = '';
        if (item.text) onPartialText?.(completedText);
      }
    }
  });
  const text = completedText + pendingText;
  if (!text.trim()) throw new MmspStreamError('MMSP 响应中没有正文');
  return { text, model };
}
