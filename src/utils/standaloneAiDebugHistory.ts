import type { MessageRecord } from '../stores/messages';
import { hasDebugTrace } from './aiDebugTraceView';
import { mergeStandaloneAssistantDebugTrace, type StandaloneAiDebugPassTrace, type StandaloneAssistantDebugTrace } from './standaloneAiDebug';
import { STANDALONE_FAILURE_TRUNCATION_MARK } from './standaloneAiDebugFailures';
import { StandaloneRuntimeMessageRecordSchema } from './standaloneRuntimeSchemas';
import { getStandaloneStorageMode, readStorageSync, writeStorageSync } from './standaloneStorage';

const HISTORY_KEY = 'th1980s:standalone-ai-debug-history';
export const MAX_DEBUG_REPLIES = 30;
type TraceSource = Pick<MessageRecord, 'role' | 'message_id' | 'createdAt' | 'debug_trace'>;
type Snapshot = { key: string; trace: StandaloneAssistantDebugTrace };
const traceSchema = StandaloneRuntimeMessageRecordSchema.shape.debug_trace;

// 回退后楼层号会复用。创建时间在同一条回复的变量更新、审改和读档过程中保持不变。
function replyKey(sessionId: string, message: TraceSource) {
  return JSON.stringify([sessionId, message.message_id, message.createdAt]);
}

function readHistory(): Snapshot[] {
  const history = readStorageSync<Snapshot[]>(HISTORY_KEY);
  if (!Array.isArray(history)) return [];
  return history.slice(-MAX_DEBUG_REPLIES).filter(item =>
    typeof item?.key === 'string' && item.trace && traceSchema.safeParse(item.trace).success,
  );
}

// 超长记录给每个环节留出空间。再次检查序列化长度，兼顾换行、引号等 JSON 转义。
function compactPass(pass: StandaloneAiDebugPassTrace, limit: number): StandaloneAiDebugPassTrace {
  const clip = (text: string, length: number) =>
    text.length <= length ? text : text.slice(0, length) + STANDALONE_FAILURE_TRUNCATION_MARK;
  let remaining = limit;
  const messages = [];
  for (const message of pass.request_messages) {
    const content = clip(message.content, Math.max(0, remaining));
    messages.push({ role: message.role, content });
    remaining -= content.length + 40;
    if (remaining <= 0) {
      if (content === message.content && messages.length < pass.request_messages.length) {
        messages[messages.length - 1].content += STANDALONE_FAILURE_TRUNCATION_MARK;
      }
      break;
    }
  }
  return {
    ...pass,
    api_label: clip(pass.api_label, 256),
    api_mode: clip(pass.api_mode, 128),
    api_url: pass.api_url && clip(pass.api_url, 1024),
    request_messages: messages,
    request_body_text: clip(pass.request_body_text, limit),
    raw_response_text: clip(pass.raw_response_text, limit),
    extracted_text: clip(pass.extracted_text, limit),
    error_message: pass.error_message && clip(pass.error_message, limit),
  };
}

function fitTrace(trace: StandaloneAssistantDebugTrace, budget: number) {
  const passes = Object.entries(trace).filter(([, pass]) => pass);
  let limit = Math.floor(budget / (passes.length * 5));
  let result = trace;
  while (JSON.stringify(result).length > budget && limit > 0) {
    result = Object.fromEntries(passes.map(([key, pass]) => [key, compactPass(pass, limit)]));
    limit = Math.floor(limit / 2);
  }
  return result;
}

/** 单独留一份给控制台。优先保留完整请求，特别大的回复沿用失败记录的截断标记。 */
export function rememberDebugReplies(sessionId: string, messages: readonly TraceSource[], onlyMissing = false) {
  const traced = messages.filter(message => message.role === 'assistant' && message.createdAt && hasDebugTrace(message));
  if (!sessionId || !traced.length) return;
  try {
    const history = readHistory();
    // 按序列化后的字符数限额。降级到 localStorage 时给正常游戏数据留足空间。
    const limit = getStandaloneStorageMode() === 'indexeddb' ? 6_000_000 : 160_000;
    const snapshots = new Map(history.map(item => [item.key, item]));
    let changed = false;
    for (const message of traced.slice(-MAX_DEBUG_REPLIES)) {
      const key = replyKey(sessionId, message);
      const previous = snapshots.get(key);
      if (onlyMissing && previous) continue;
      // 解析成普通对象再写 IndexedDB，避免审改时把 Vue 响应式代理一同传给结构化克隆。
      const parsed = traceSchema.safeParse(message.debug_trace);
      if (!parsed.success || !parsed.data) continue;
      for (const pass of Object.values(parsed.data)) {
        if (pass?.transport_mode === 'streaming') pass.raw_response_text = '';
      }
      const merged = mergeStandaloneAssistantDebugTrace(previous?.trace, parsed.data);
      if (!merged) continue;
      const trace = fitTrace(merged, Math.min(limit - 1024, 600_000));
      snapshots.delete(key);
      snapshots.set(key, { key, trace });
      changed = true;
    }
    if (!changed) return;
    let remaining = limit - 2;
    const latest = [...snapshots.values()].reverse().slice(0, MAX_DEBUG_REPLIES).filter(item => {
      const size = JSON.stringify(item).length + 1;
      if (size > remaining) return false;
      remaining -= size;
      return true;
    });
    writeStorageSync(HISTORY_KEY, latest.reverse());
  } catch (error) {
    console.warn('[AiDebug] 保存本地请求记录失败', error);
  }
}

/** 合并只作用于调试视图，存档和游戏消息本身不挂回历史请求。 */
export function getDebugReplies(sessionId: string, messages: readonly MessageRecord[]): MessageRecord[] {
  const history = new Map(readHistory().map(item => [item.key, item.trace]));
  const replies: MessageRecord[] = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.role !== 'assistant') continue;
    const saved = history.get(replyKey(sessionId, message));
    const debug_trace = saved ? mergeStandaloneAssistantDebugTrace(saved, message.debug_trace ?? {}) : message.debug_trace;
    if (hasDebugTrace({ debug_trace })) replies.push({ ...message, debug_trace });
  }
  return replies;
}
