import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { Schema } from '../../schema/schema';
import type { StandaloneAssistantDebugTrace } from '../utils/standaloneAiDebug';
import { getDebugReplies, rememberDebugReplies } from '../utils/standaloneAiDebugHistory';
import { formatMessageContentForDisplay } from '../utils/messageFormatting';
import { normalizeRenderWindow } from './settings';
import { useSettingsStore } from './settings';
import {
  commitStandaloneRuntimeStateFromStores,
  ensureStandaloneRuntimeBootstrapFromStores,
  getStandaloneRuntimeInitialStatData,
  loadStandaloneRuntimeMessages,
  patchStandaloneRuntimeSessionContextFromStores,
  syncStandaloneRuntimeSessionStatDataFromStores,
} from '../utils/standaloneRuntime';
import { loadStandaloneStatData } from '../utils/standaloneStatData';
import {
  composeEditableContent,
  parseStreamingTaggedAssistantReply,
  parseTaggedAssistantReply,
} from '../utils/taggedReply';

/**
 * 前端界面最多显示的消息数量
 * 限制为最近 18 条消息
 */
/**
 * 消息记录类型
 */
export interface MessageGeneratedImage {
  status: 'idle' | 'running' | 'done' | 'error';
  /** 本地 ComfyUI：图片在 ComfyUI 服务上的地址 */
  url?: string;
  filename?: string;
  /**
   * 云端出图：图片存在本机 IndexedDB 里的编号。
   * 旧存档没有这个字段 —— 读取时按「有编号走仓库、无编号走 url」两条路处理。
   */
  imageId?: string;
  prompt: string;
  error?: string;
}

export interface MessageBodyPage {
  text: string;
  raw: string;
  model?: string;
}

export interface MessageRecord {
  message_id: number;
  role: 'user' | 'assistant';
  raw_content: string; // 原始消息内容
  content_text: string; // 提取/过滤后的内容
  /**
   * 正文多页候选或追加页。
   * 为空或 undefined 时代表单页。
   */
  body_pages?: MessageBodyPage[];
  /**
   * 当前查看的正文页码（从 0 开始）。
   */
  body_page_index?: number;
  think_content?: string | null; // 思维链内容
  summary_content?: string | null; // 总结内容
  update_content?: string | null; // 变量更新内容
  action_options?: string[];
  formatted: string; // 格式化后的 HTML
  is_streaming?: boolean;
  is_partial?: boolean;
  createdAt?: string;
  stat_data_snapshot?: ReturnType<typeof Schema.parse>;
  /**
   * 这条回复「主 API 回复完成那一刻」的游戏数据快照 = 本回合变量更新的输入基底。
   *
   * 与 `stat_data_snapshot` 的区别：后者回合收尾会被覆盖成「打完补丁的最终状态」，
   * 而这份只在追加 assistant 消息那一刻写入，之后不再改动；手动刷新变量取基点时读它。
   * 旧存档没有这个键 → undefined，读取方回退到用户消息快照。
   */
  variable_update_base_snapshot?: ReturnType<typeof Schema.parse>;
  variable_update_status?: 'running' | 'success' | 'failed' | 'skipped';
  variable_update_warning?: string | null;
  debug_trace?: StandaloneAssistantDebugTrace;
  generated_images?: MessageGeneratedImage[];
  /**
   * 本次回复实际用到的模型名（服务端响应里回传的那个，不是设置里填的）。
   * 只用于楼层头展示；拿不到或旧存档没有时为 undefined，展示层回退到占位文案。
   */
  model?: string;
  /**
   * 抽奖结果消息标记：为 true 时这条回复只在聊天流展示，不参与剧情历史与前情提要。
   */
  lottery?: boolean;
  /**
   * 这条消息落地时的抽奖进度快照。回退楼层时用它把抽奖次数/保底恢复到当时的值。
   */
  lottery_state_snapshot?: { 保底计数: number };
  /** 抽奖请求的参数快照（次数 / 品质清单 / 抽完后的保底计数），只挂在抽奖请求消息上 */
  lottery_request?: {
    count: number;
    qualities: string[];
    pity_count_after: number;
  };
  /**
   * 玩家发这条消息时在发送栏写的两条附注，只挂在玩家楼层上。
   * - mainApiNote：只发给正文模型；
   * - variableApiNote：只发给变量更新模型。
   * 两条都为空的楼层不写这个键；旧存档没有这个键 = 没有附注。
   * 随楼层进存档，重新生成 / 重试变量更新 / 重新发送都从这里取，不读发送栏。
   */
  api_notes?: {
    mainApiNote?: string;
    variableApiNote?: string;
  };
}

interface MainReplyStreamingContext {
  userMessageId: number | null;
  targetMessageId: number | null;
  isStreaming: boolean;
  hasFormalMessage: boolean;
}

/**
 * 消息状态管理 Store
 *
 * 职责：
 * 1. 统一管理所有消息记录
 * 2. 同步 standalone runtime 本地消息
 * 3. 提供消息的增删改查方法
 */
export const useMessagesStore = defineStore('messages', () => {
  // ========== 状态 ==========
  const messages = ref<MessageRecord[]>([]);
  const messageSessionId = ref('');
  const debugReplies = computed(() => getDebugReplies(messageSessionId.value, messages.value));
  const isLoading = ref(false);
  const editingMessageId = ref<number | null>(null);
  const editingDraftContent = ref('');
  const standaloneMainGenerationBusy = ref(false);
  const standaloneAssistantGenerationBusy = ref(false);

  // 主 API 流式投影层（只影响可视层，不污染正式 messages 语义）
  const isStreaming = ref(false);
  const streamingMessageId = ref<number | null>(null);
  const streamingRawContent = ref('');
  const streamingRecord = ref<MessageRecord | null>(null);
  /**
   * 流式期间出的图先落在这里。
   * 正文还在流式时正式楼层还没落地，图片记录直接写 messages 会找不到楼层而被丢掉 ——
   * 先按楼层号暂存，等正式楼层落地再并回去，这样「生成中点出图」才不会白出。
   */
  const streamingImages = ref<Record<number, MessageGeneratedImage[]>>({});
  /**
   * 刚刚落地到正式楼层的消息号。
   *
   * 流式投影层只覆盖「逐段吐字」这一种传输方式：接口不支持流式、一次性回完整 JSON 时，
   * 逐段回调一次都不触发，投影层压根不建立，组件里盯 is_streaming 的自动生图也就不会跑。
   * 「落地」是流式与非流式两条路径的公共终点，所以在这里留一个信号，
   * 让自动生图不依赖传输方式。
   *
   * 只在本次运行时真正落地时才置位；加载存档会置回 null，避免历史消息被误判成「刚落地」。
   */
  const lastSettledMessageId = ref<number | null>(null);
  const mainReplyContext = ref<MainReplyStreamingContext>({
    userMessageId: null,
    targetMessageId: null,
    isStreaming: false,
    hasFormalMessage: false,
  });
  let pendingStreamingText = '';
  let streamingFlushTimer: number | null = null;

  // ========== 计算属性 ==========
  /**
   * 界面渲染层数：正文区最多画最近多少条消息（设置里可调，0 = 不限制）。
   * 只截「画出来」的这一层 —— messages 本身仍是全量，回退 / 重新生成 / 上下文组装都不受影响。
   */
  const displayWindow = computed(() => normalizeRenderWindow(useSettingsStore().renderWindow));

  const visibleMessages = computed<MessageRecord[]>(() => {
    // 只画最近 N 层：楼层多了全量渲染会把输入、流式、开档一起拖垮
    const windowSize = displayWindow.value;
    const fullList = dedupeMessageRecords(messages.value);
    const baseList =
      windowSize > 0 && fullList.length > windowSize ? fullList.slice(fullList.length - windowSize) : fullList;

    if (!streamingRecord.value) {
      return baseList;
    }

    const merged = [...baseList];
    const existingIndex = merged.findIndex(message => message.message_id === streamingRecord.value?.message_id);

    if (existingIndex !== -1) {
      merged[existingIndex] = streamingRecord.value;
      return merged;
    }

    merged.push(streamingRecord.value);
    return merged;
  });

  const isEmpty = computed(() => visibleMessages.value.length === 0);
  const lastMessageId = computed(() => {
    if (messages.value.length === 0) return -1;
    return Math.max(...messages.value.map(m => m.message_id));
  });
  const hasRunningVariableUpdate = computed(() =>
    messages.value.some(message => message.role === 'assistant' && message.variable_update_status === 'running'),
  );
  const isStandaloneGenerationLocked = computed(
    () =>
      standaloneMainGenerationBusy.value || standaloneAssistantGenerationBusy.value || hasRunningVariableUpdate.value,
  );

  // ========== 工具函数 ==========

  function formatMessageContent(contentText: string, role: 'user' | 'assistant', messageId: number): string {
    return formatMessageContentForDisplay(contentText, role, messageId);
  }

  function normalizeRecordForDisplay(record: MessageRecord): MessageRecord {
    const nextContentText = record.content_text ?? '';
    return {
      ...record,
      formatted: formatMessageContent(nextContentText, record.role, record.message_id),
      variable_update_warning: record.variable_update_warning ?? null,
    };
  }

  /**
   * 抹掉老数据里「流式响应的原始抄本」。
   *
   * 老版本会把整条 SSE 的逐字节转录存进调试记录（一个字要裹 150-200 字节的 JSON 包装），
   * 体积可达正文的上百倍。读到老数据时顺手清掉，紧接着的写回就完成了自愈，
   * 用户不需要做任何操作。
   *
   * 只清流式：非流式的原始响应本来就是一次完整 JSON，不大且排查时有用，保留。
   */
  function pruneOversizedStreamingRawFromTrace(
    trace: StandaloneAssistantDebugTrace | undefined,
  ): StandaloneAssistantDebugTrace | undefined {
    if (!trace) {
      return trace;
    }

    let pruned = false;
    for (const pass of [
      trace.main_pass,
      trace.variable_update_pass,
      trace.assistant_api_pass,
      trace.review_pass,
      trace.revise_pass,
    ]) {
      if (pass && pass.transport_mode === 'streaming' && pass.raw_response_text) {
        pass.raw_response_text = '';
        pruned = true;
      }
    }

    if (pruned) {
      console.info('[MessagesStore] 已抹掉老数据里流式响应的原始抄本');
    }

    return trace;
  }

  function loadStandaloneMessages() {
    const { messages: bootstrappedMessages } = ensureStandaloneRuntimeBootstrapFromStores(loadStandaloneStatData());
    const runtimeMessages = loadStandaloneRuntimeMessages() ?? bootstrappedMessages;
    const normalizedRecords: MessageRecord[] = runtimeMessages.records.map(record => {
      const pages = record.body_pages && record.body_pages.length > 0 ? [...record.body_pages] : undefined;
      let pageIndex = typeof record.body_page_index === 'number' ? record.body_page_index : 0;
      let contentText = record.content_text;
      let rawContent = record.raw_content;
      let model = record.model;

      if (pages) {
        if (pageIndex < 0 || pageIndex >= pages.length) {
          pageIndex = Math.max(0, Math.min(pageIndex, pages.length - 1));
        }
        const currentPage = pages[pageIndex];
        if (currentPage) {
          contentText = currentPage.text;
          rawContent = currentPage.raw;
          if (currentPage.model) {
            model = currentPage.model;
          }
        }
      }

      return {
        ...(record as MessageRecord),
        content_text: contentText,
        raw_content: rawContent,
        model,
        body_pages: pages,
        body_page_index: pages ? pageIndex : undefined,
        action_options: record.action_options ?? [],
        createdAt: record.createdAt ?? new Date().toISOString(),
        stat_data_snapshot:
          typeof record.stat_data_snapshot === 'undefined' ? undefined : Schema.parse(record.stat_data_snapshot),
        variable_update_base_snapshot:
          typeof record.variable_update_base_snapshot === 'undefined'
            ? undefined
            : Schema.parse(record.variable_update_base_snapshot),
        debug_trace: pruneOversizedStreamingRawFromTrace((record as MessageRecord).debug_trace),
      };
    });
    const displayWindow = normalizeRenderWindow(useSettingsStore().renderWindow);
    // 开档提速：只给窗口内的楼层做格式化，窗口外的层界面上根本不画，那段纯展示准备工作直接跳过。
    // 全量 formatMessageContent 是开档卡顿的大头 —— 1200 层每层都要过一遍富文本转换。
    const displayReadyRecords = normalizedRecords.map((record, index) =>
      displayWindow > 0 && index < normalizedRecords.length - displayWindow
        ? { ...record, formatted: '' }
        : normalizeRecordForDisplay(record),
    );
    messages.value = repairStandaloneSnapshots(dedupeMessageRecords(displayReadyRecords));
    settleInterruptedGeneratedImages();
    // 换存档 / 重载窗口时清掉落地信号：否则历史消息里恰好同号的那条会被当成「刚落地」，
    // 把旧提示词一股脑拉去出图。
    lastSettledMessageId.value = null;
    rememberDebugReplies(runtimeMessages.session_id, normalizedRecords, true);
    persistStandaloneMessagesState();
    isLoading.value = false;
    console.info(`[MessagesStore] standalone 消息已加载 count=${messages.value.length}`);
  }

  /**
   * 加载时收口：存档里残留的「正在生成」图片状态一律翻成「已放弃」。
   * 出图请求只活在内存里，刷新 / 重开之后早已不在，这种状态永远不会被翻页；
   * 「放弃」又是靠掐断请求实现的，没有请求就点不动 —— 不收口就永远卡在生成中。
   * 只在加载这一刻做：正在跑的请求不经过这里，不会被误伤。
   */
  function settleInterruptedGeneratedImages() {
    const canceledText =
      useSettingsStore().locale === 'en' ? 'Canceled - you can generate again' : '已放弃，可重新生成';
    let settledCount = 0;

    messages.value.forEach(message => {
      if (!message.generated_images?.some(image => image.status === 'running')) return;

      message.generated_images = message.generated_images.map(image =>
        image.status === 'running' ? { ...image, status: 'error' as const, error: canceledText } : image,
      );
      settledCount += 1;
    });

    if (settledCount > 0) {
      console.info(`[MessagesStore] 已收口 ${settledCount} 层残留的「正在生成」图片状态 reason=interrupted_on_load`);
    }
  }

  function persistStandaloneMessagesState() {
    const bootstrap = ensureStandaloneRuntimeBootstrapFromStores(loadStandaloneStatData());
    const committed = commitStandaloneRuntimeStateFromStores({
      statData: bootstrap.session.stat_data,
      messages: {
        session_id: bootstrap.session.id,
        next_message_id: messages.value.reduce((max, item) => Math.max(max, item.message_id), -1) + 1,
        records: messages.value.map(item => ({
          ...item,
          // 请求只在本机调试历史中落盘，避免随每次消息更新反复写入。
          debug_trace: undefined,
          body_pages: item.body_pages ? item.body_pages.map(page => ({ ...page })) : undefined,
          body_page_index: item.body_pages && item.body_pages.length > 0 ? (item.body_page_index ?? 0) : undefined,
          action_options: item.action_options ?? [],
          stat_data_snapshot: item.stat_data_snapshot ? Schema.parse(item.stat_data_snapshot) : undefined,
          // 运行时消息 schema 把这个键定成「必需但可为 undefined」，所以这里显式赋一次；
          // 只靠 `...item` 展开会带出 `MessageRecord` 上的 optional 语义，与 schema 输出类型对不上。
          variable_update_base_snapshot:
            typeof item.variable_update_base_snapshot === 'undefined'
              ? undefined
              : Schema.parse(item.variable_update_base_snapshot),
          createdAt: item.createdAt ?? new Date().toISOString(),
        })),
      },
    });
    messageSessionId.value = committed.session.id;
  }

  function appendStandaloneMessage(record: Omit<MessageRecord, 'message_id'>): MessageRecord {
    const nextMessageId = messages.value.reduce((max, item) => Math.max(max, item.message_id), -1) + 1;
    // 🔴 前提：调用方（发送回合的 append 处）抓的 `variable_update_base_snapshot` 必须与
    // runtime 在 finalize 起点 `readLiveStatData()` 读到的值相等 —— 从本函数到这里之间不写 session，
    // 两者读的是同一份数据。日后若在中间插入 session 写入，会让「辅助 API 输入基底」与
    // 「应用基底」静默错位，务必同步检查。
    const nextRecord = normalizeRecordForDisplay({
      ...record,
      action_options: record.action_options ?? [],
      createdAt: record.createdAt ?? new Date().toISOString(),
      stat_data_snapshot: Schema.parse(record.stat_data_snapshot ?? resolveLatestStandaloneStatSnapshot()),
      variable_update_base_snapshot:
        typeof record.variable_update_base_snapshot === 'undefined'
          ? undefined
          : Schema.parse(record.variable_update_base_snapshot),
      message_id: nextMessageId,
    });

    messages.value = dedupeMessageRecords([...messages.value, nextRecord]);
    persistStandaloneMessagesState();
    if (nextRecord.debug_trace) rememberDebugReplies(messageSessionId.value, [nextRecord]);
    console.info(`[MessagesStore] standalone 追加本地消息 message_id=${nextMessageId} role=${nextRecord.role}`);
    return nextRecord;
  }

  function dedupeMessageRecords(records: MessageRecord[]): MessageRecord[] {
    const dedupedMap = new Map<number, MessageRecord>();
    records.forEach(record => {
      dedupedMap.set(record.message_id, record);
    });

    const deduped = [...dedupedMap.values()].sort((a, b) => a.message_id - b.message_id);
    if (deduped.length !== records.length) {
      console.warn(
        `[MessagesStore] 检测到重复 message_id，已执行去重 original=${records.length} deduped=${deduped.length}`,
      );
    }

    return deduped;
  }

  function resolveLatestStandaloneStatSnapshot(): ReturnType<typeof Schema.parse> {
    const latestSnapshot = messages.value
      .slice()
      .reverse()
      .find(record => record.stat_data_snapshot)?.stat_data_snapshot;

    if (latestSnapshot) {
      return Schema.parse(latestSnapshot);
    }

    return Schema.parse(loadStandaloneStatData());
  }

  function repairStandaloneSnapshots(records: MessageRecord[]): MessageRecord[] {
    let currentSnapshot = Schema.parse(getStandaloneRuntimeInitialStatData());

    return records.map(record => {
      const snapshot = Schema.parse(record.stat_data_snapshot ?? currentSnapshot);
      currentSnapshot = snapshot;
      return {
        ...record,
        stat_data_snapshot: snapshot,
      };
    });
  }

  function resolveRollbackStandaloneStatData(): ReturnType<typeof Schema.parse> {
    const lastSnapshot = messages.value
      .slice()
      .reverse()
      .find(record => record.stat_data_snapshot)?.stat_data_snapshot;

    if (lastSnapshot) {
      return Schema.parse(lastSnapshot);
    }

    return Schema.parse(getStandaloneRuntimeInitialStatData());
  }

  function syncStandaloneStatSnapshotAfterTimelineChange(reason: string) {
    // 回退到剩余楼层的旧快照：所有字段（含积分 / 商城刷新 / 签到日期）一起回退，
    // 保证「回滚 = 回到过去」—— 资源与物品不会脱钩（买了东西回滚，物品和积分一起回来）。
    const rollbackStatData = resolveRollbackStandaloneStatData();
    syncStandaloneRuntimeSessionStatDataFromStores(rollbackStatData);
    console.info(`[MessagesStore] standalone 时间线回退后已恢复本地 stat_data reason=${reason}`);
  }

  function syncStandaloneRuntimeContentContext(reason = 'messages_store_sync') {
    patchStandaloneRuntimeSessionContextFromStores();
    console.info(`[MessagesStore] standalone 内容上下文已同步 reason=${reason}`);
  }

  function resetMainReplyContext(reason = 'manual') {
    const previousContext = mainReplyContext.value;
    mainReplyContext.value = {
      userMessageId: null,
      targetMessageId: null,
      isStreaming: false,
      hasFormalMessage: false,
    };
    streamingMessageId.value = null;
    console.info(
      `[MessagesStore] 已重置主回复上下文 reason=${reason} previous_user_message_id=${previousContext.userMessageId ?? 'none'} previous_target_message_id=${previousContext.targetMessageId ?? 'none'} previous_has_formal=${previousContext.hasFormalMessage}`,
    );
  }

  function lockMainReplyTarget(userMessageId: number, reason = 'message_sent') {
    const targetMessageId = Math.max(0, userMessageId + 1);
    const previousContext = mainReplyContext.value;
    mainReplyContext.value = {
      userMessageId,
      targetMessageId,
      isStreaming: false,
      hasFormalMessage: false,
    };
    streamingMessageId.value = targetMessageId;
    console.info(
      `[MessagesStore] 已锁定主回复目标楼层 reason=${reason} user_message_id=${userMessageId} target_message_id=${targetMessageId} previous_user_message_id=${previousContext.userMessageId ?? 'none'} previous_target_message_id=${previousContext.targetMessageId ?? 'none'}`,
    );
  }

  function getLockedAssistantMessageId(): number | null {
    const targetMessageId = mainReplyContext.value.targetMessageId;
    if (targetMessageId === null) {
      console.warn('[MessagesStore] 当前没有已锁定的主回复目标楼层，跳过流式预览投影');
      return null;
    }

    streamingMessageId.value = targetMessageId;
    return targetMessageId;
  }

  function buildStreamingRecord(
    rawContent: string,
    options: { isPartial?: boolean; isStreaming?: boolean } = {},
  ): MessageRecord | null {
    const { isPartial = false, isStreaming: isStreamingRecord = true } = options;
    const parsedReply = parseStreamingTaggedAssistantReply(rawContent);
    const hasDisplayContent = Boolean(
      parsedReply.contentText || parsedReply.thinkContent || parsedReply.summaryContent || parsedReply.updateContent,
    );

    if (!hasDisplayContent) {
      return null;
    }

    const messageId = getLockedAssistantMessageId();
    if (messageId === null) {
      return null;
    }

    return {
      message_id: messageId,
      role: 'assistant',
      raw_content: rawContent,
      content_text: parsedReply.contentText,
      think_content: parsedReply.thinkContent,
      summary_content: parsedReply.summaryContent,
      update_content: parsedReply.updateContent,
      action_options: parsedReply.actionOptions,
      formatted: formatMessageContent(parsedReply.contentText, 'assistant', messageId),
      is_streaming: isStreamingRecord,
      is_partial: isPartial,
      createdAt: new Date().toISOString(),
      stat_data_snapshot: resolveLatestStandaloneStatSnapshot(),
      variable_update_warning: null,
    };
  }

  function clearScheduledStreamingFlush() {
    if (streamingFlushTimer !== null) {
      window.clearTimeout(streamingFlushTimer);
      streamingFlushTimer = null;
    }
    pendingStreamingText = '';
  }

  function flushStreamingProjection(reason = 'scheduled') {
    if (!isStreaming.value || !pendingStreamingText) {
      if (streamingFlushTimer !== null) {
        window.clearTimeout(streamingFlushTimer);
        streamingFlushTimer = null;
      }
      return;
    }

    if (streamingFlushTimer !== null) {
      window.clearTimeout(streamingFlushTimer);
      streamingFlushTimer = null;
    }

    streamingRawContent.value = pendingStreamingText;
    streamingRecord.value = buildStreamingRecord(pendingStreamingText, { isStreaming: true, isPartial: false });
    console.info(`[MessagesStore] 已刷新流式投影 reason=${reason}`);
  }

  function scheduleStreamingProjectionFlush(streamText: string) {
    if (!isStreaming.value) {
      return;
    }

    pendingStreamingText = streamText;
    if (streamingFlushTimer !== null) {
      return;
    }

    streamingFlushTimer = window.setTimeout(() => {
      flushStreamingProjection('scheduled_timer');
    }, 120);
  }

  function clearStreamingState(reason = 'manual', options: { preserveMainReplyContext?: boolean } = {}) {
    const { preserveMainReplyContext = false } = options;
    clearScheduledStreamingFlush();
    isStreaming.value = false;
    streamingRawContent.value = '';
    streamingRecord.value = null;

    if (preserveMainReplyContext) {
      mainReplyContext.value = {
        ...mainReplyContext.value,
        isStreaming: false,
      };
      streamingMessageId.value = mainReplyContext.value.targetMessageId;
    } else {
      resetMainReplyContext(`${reason}:reset_context`);
    }

    console.info(
      `[MessagesStore] 已清理流式投影层 reason=${reason} preserve_main_reply_context=${preserveMainReplyContext}`,
    );
  }

  function isPartialPreviewMessage(message_id: number): boolean {
    const currentStreamingRecord = streamingRecord.value;
    if (!currentStreamingRecord?.is_partial) {
      return false;
    }

    if (currentStreamingRecord.message_id !== message_id) {
      return false;
    }

    return !messages.value.some(message => message.message_id === message_id);
  }

  function clearPartialPreview(reason = 'manual_partial_preview_clear') {
    if (!streamingRecord.value?.is_partial) {
      return;
    }

    clearStreamingState(reason);
  }

  function beginStreamingSession(reason = 'generation_started') {
    clearStreamingState(`${reason}:reset_previous`, { preserveMainReplyContext: true });
    isStreaming.value = true;
    mainReplyContext.value = {
      ...mainReplyContext.value,
      isStreaming: true,
      hasFormalMessage: false,
    };

    if (mainReplyContext.value.targetMessageId === null) {
      streamingMessageId.value = null;
      console.warn(`[MessagesStore] 已进入流式状态但尚未锁定主回复目标楼层 reason=${reason}`);
      return;
    }

    streamingMessageId.value = mainReplyContext.value.targetMessageId;
    console.info(
      `[MessagesStore] 已进入流式状态 reason=${reason} target_message_id=${mainReplyContext.value.targetMessageId}`,
    );
  }

  function updateStandaloneStreamingPreview(rawContent: string, reason = 'streaming_update') {
    if (!mainReplyContext.value.targetMessageId) {
      console.warn(`[MessagesStore] 收到流式正文但未锁定目标楼层 reason=${reason}`);
      return;
    }

    if (!isStreaming.value) {
      beginStreamingSession(`${reason}:auto_begin`);
    }

    scheduleStreamingProjectionFlush(rawContent);
  }

  function keepStreamingPreviewAsPartial(reason = 'generation_stopped') {
    if (!streamingRawContent.value) {
      clearStreamingState(`${reason}:empty_raw_content`);
      return;
    }

    const partialRecord = buildStreamingRecord(streamingRawContent.value, {
      isStreaming: false,
      isPartial: true,
    });

    if (!partialRecord) {
      clearStreamingState(`${reason}:no_display_content`);
      return;
    }

    isStreaming.value = false;
    mainReplyContext.value = {
      ...mainReplyContext.value,
      isStreaming: false,
    };
    streamingRecord.value = partialRecord;
    console.info(`[MessagesStore] 已保留未完成流式预览 reason=${reason} message_id=${partialRecord.message_id}`);
  }

  function settleStreamingWithFormalMessage(message_id: number): boolean {
    const record = messages.value.find(message => message.message_id === message_id);
    if (!record || record.role !== 'assistant') {
      return false;
    }

    const targetMessageId = mainReplyContext.value.targetMessageId;
    if (targetMessageId === null || message_id !== targetMessageId) {
      return false;
    }

    mainReplyContext.value = {
      ...mainReplyContext.value,
      isStreaming: false,
      hasFormalMessage: true,
    };

    // 正式楼层已经在 messages 里了 —— 把流式期间出的图并回去，再撤掉投影层
    mergeStreamingImagesIntoMessage(message_id);
    // 落地信号：自动生图据此触发一次。放在清流式状态之前 —— 清完投影层组件会切到正式楼层，
    // 但这一步同步置位，卡片重新渲染时能立刻读到。
    lastSettledMessageId.value = message_id;
    clearStreamingState(`formal_message_received:${message_id}`);
    return true;
  }

  // ========== 核心方法 ==========
  function syncVisibleWindow(reason = 'manual') {
    console.info(`[MessagesStore] standalone 重载本地消息窗口 reason=${reason}`);
    loadStandaloneMessages();
  }

  /**
   * 加载历史消息
   */
  function loadAllMessages() {
    loadStandaloneMessages();
  }

  /**
   * 删除消息（仅从本地状态删除，不调用酒馆 API）
   * 用于删除操作发起后的乐观更新；最终仍应调用 syncVisibleWindow 重新按真实聊天记录回补窗口
   */
  function removeMessage(message_id: number) {
    dropStreamingImages(message_id);
    const index = messages.value.findIndex(m => m.message_id === message_id);
    if (index !== -1) {
      messages.value.splice(index, 1);
      if (editingMessageId.value === message_id) {
        editingMessageId.value = null;
        editingDraftContent.value = '';
      }
      console.info(`[MessagesStore] 本地移除消息 ${message_id}`);
      persistStandaloneMessagesState();
      syncStandaloneStatSnapshotAfterTimelineChange(`remove:${message_id}`);
    }
  }

  /**
   * 批量删除消息（仅从本地状态删除）
   * 用于删除操作发起后的乐观更新；最终仍应调用 syncVisibleWindow 重新按真实聊天记录回补窗口
   */
  function removeMessages(message_ids: number[]) {
    message_ids.forEach(dropStreamingImages);
    messages.value = messages.value.filter(m => !message_ids.includes(m.message_id));
    if (editingMessageId.value !== null && message_ids.includes(editingMessageId.value)) {
      editingMessageId.value = null;
      editingDraftContent.value = '';
    }
    console.info(`[MessagesStore] 本地批量移除消息: ${message_ids.join(', ')}`);
    persistStandaloneMessagesState();
    syncStandaloneStatSnapshotAfterTimelineChange(`remove_many:${message_ids.join(',')}`);
  }

  /**
   * 更新消息内容
   *
   * @param message_id 消息楼层号
   * @param contentText 显示的内容（content_text）
   * @param rawContent 原始内容（raw_content），如果不提供则使用 contentText
   */
  function updateMessage(message_id: number, contentText: string, rawContent?: string) {
    const record = messages.value.find(m => m.message_id === message_id);
    if (record) {
      const nextRawContent = rawContent ?? contentText;
      record.raw_content = nextRawContent;
      record.content_text = contentText;
      if (record.body_pages && record.body_pages.length > 0) {
        const pageIdx = Math.max(0, Math.min(record.body_page_index ?? 0, record.body_pages.length - 1));
        const updatedPages = [...record.body_pages];
        updatedPages[pageIdx] = {
          ...updatedPages[pageIdx],
          text: contentText,
          raw: nextRawContent,
        };
        record.body_pages = updatedPages;
      }
      if (record.role === 'assistant') {
        const parsedReply = parseTaggedAssistantReply(nextRawContent);
        record.think_content = parsedReply.thinkContent;
        record.summary_content = parsedReply.summaryContent;
        record.update_content = parsedReply.updateContent;
        record.action_options = parsedReply.actionOptions;
      }
      record.stat_data_snapshot = Schema.parse(record.stat_data_snapshot ?? resolveLatestStandaloneStatSnapshot());
      record.formatted = formatMessageContent(contentText, record.role, message_id);
      console.info(`[MessagesStore] 更新消息 ${message_id}`);
      persistStandaloneMessagesState();
    }
  }

  function patchMessageRecord(message_id: number, patch: Partial<MessageRecord>) {
    const index = messages.value.findIndex(message => message.message_id === message_id);
    if (index === -1) {
      return;
    }

    const currentRecord = messages.value[index]!;
    const nextRawContent = patch.raw_content ?? currentRecord.raw_content;
    const nextContentText = patch.content_text ?? currentRecord.content_text;
    const nextSnapshot = Schema.parse(
      patch.stat_data_snapshot ?? currentRecord.stat_data_snapshot ?? resolveLatestStandaloneStatSnapshot(),
    );

    let nextRecord: MessageRecord = normalizeRecordForDisplay({
      ...currentRecord,
      ...patch,
      message_id: currentRecord.message_id,
      role: currentRecord.role,
      raw_content: nextRawContent,
      content_text: nextContentText,
      stat_data_snapshot: nextSnapshot,
      action_options: patch.action_options ?? currentRecord.action_options ?? [],
    });

    if (patch.body_pages === undefined && nextRecord.body_pages && nextRecord.body_pages.length > 0) {
      const pageIdx = Math.max(0, Math.min(nextRecord.body_page_index ?? 0, nextRecord.body_pages.length - 1));
      const updatedPages = [...nextRecord.body_pages];
      updatedPages[pageIdx] = {
        ...updatedPages[pageIdx],
        text: nextContentText,
        raw: nextRawContent,
      };
      nextRecord.body_pages = updatedPages;
    }

    if (currentRecord.role === 'assistant') {
      const parsedReply = parseTaggedAssistantReply(nextRawContent);
      nextRecord = normalizeRecordForDisplay({
        ...nextRecord,
        think_content: parsedReply.thinkContent,
        summary_content: parsedReply.summaryContent,
        update_content: parsedReply.updateContent,
        action_options: parsedReply.actionOptions,
      });
    }

    messages.value.splice(index, 1, nextRecord);
    console.info(`[MessagesStore] 局部更新消息 ${message_id}`);
    persistStandaloneMessagesState();
    if (patch.debug_trace) rememberDebugReplies(messageSessionId.value, [nextRecord]);
  }

  /**
   * 切换某条消息的正文页码
   */
  function switchMessageBodyPage(message_id: number, targetIndex: number): boolean {
    const record = messages.value.find(m => m.message_id === message_id);
    if (!record || !record.body_pages || record.body_pages.length <= 1) {
      return false;
    }
    if (targetIndex < 0 || targetIndex >= record.body_pages.length) {
      return false;
    }
    if (targetIndex === record.body_page_index) {
      return true;
    }

    const targetPage = record.body_pages[targetIndex];
    if (!targetPage) {
      return false;
    }

    const patch: Partial<MessageRecord> = {
      body_page_index: targetIndex,
      content_text: targetPage.text,
      raw_content: targetPage.raw,
      model: targetPage.model ?? record.model,
    };

    if (record.role === 'assistant') {
      const parsedReply = parseTaggedAssistantReply(targetPage.raw);
      patch.think_content = parsedReply.thinkContent;
      patch.summary_content = parsedReply.summaryContent;
      patch.update_content = parsedReply.updateContent;
      patch.action_options = parsedReply.actionOptions;
    }

    patchMessageRecord(message_id, patch);
    console.info(`[MessagesStore] 切换消息 ${message_id} 正文页至 ${targetIndex + 1}/${record.body_pages.length}`);
    return true;
  }

  /**
   * 为某条消息追加一页正文（例如改稿产物）
   */
  function appendMessageBodyPage(message_id: number, page: MessageBodyPage, switchNow: boolean = false): boolean {
    const record = messages.value.find(m => m.message_id === message_id);
    if (!record) {
      return false;
    }

    const currentPages =
      record.body_pages && record.body_pages.length > 0
        ? [...record.body_pages]
        : [{ text: record.content_text, raw: record.raw_content, model: record.model }];

    currentPages.push({ ...page });
    const targetIndex = switchNow ? currentPages.length - 1 : (record.body_page_index ?? 0);

    const patch: Partial<MessageRecord> = {
      body_pages: currentPages,
      body_page_index: targetIndex,
    };

    if (switchNow) {
      patch.content_text = page.text;
      patch.raw_content = page.raw;
      if (page.model) {
        patch.model = page.model;
      }
      if (record.role === 'assistant') {
        const parsedReply = parseTaggedAssistantReply(page.raw);
        patch.think_content = parsedReply.thinkContent;
        patch.summary_content = parsedReply.summaryContent;
        patch.update_content = parsedReply.updateContent;
        patch.action_options = parsedReply.actionOptions;
      }
    }

    patchMessageRecord(message_id, patch);
    console.info(`[MessagesStore] 追加消息 ${message_id} 正文页，当前共 ${currentPages.length} 页`);
    return true;
  }

  /**
   * 填充并发初始候选正文页
   */
  function appendInitialMessageBodyPages(message_id: number, additionalPages: MessageBodyPage[]): boolean {
    if (!additionalPages || additionalPages.length === 0) {
      return false;
    }
    const record = messages.value.find(m => m.message_id === message_id);
    if (!record) {
      return false;
    }

    const currentPages =
      record.body_pages && record.body_pages.length > 0
        ? [...record.body_pages]
        : [{ text: record.content_text, raw: record.raw_content, model: record.model }];

    for (const page of additionalPages) {
      if (page && page.text && page.text.trim()) {
        currentPages.push({ ...page });
      }
    }

    if (currentPages.length <= 1) {
      return false;
    }

    patchMessageRecord(message_id, {
      body_pages: currentPages,
      body_page_index: record.body_page_index ?? 0,
    });
    console.info(`[MessagesStore] 填充并发初始候选正文页 message_id=${message_id} totalPages=${currentPages.length}`);
    return true;
  }

  /**
   * 获取指定消息
   */
  function getMessage(message_id: number): MessageRecord | undefined {
    return messages.value.find(m => m.message_id === message_id);
  }

  /**
   * 取某楼某张图的当前状态。
   * 正式楼层优先；正文还在流式、楼层没落地时回落到暂存 —— 影子层也要能显示出图进度。
   */
  function getGeneratedImage(message_id: number, imageIndex: number): MessageGeneratedImage | undefined {
    const formal = messages.value.find(message => message.message_id === message_id)?.generated_images?.[imageIndex];
    if (formal) return formal;
    return streamingImages.value[message_id]?.[imageIndex];
  }

  /**
   * 写回某楼某张图的生成状态。
   * 正式楼层在 → 直接改正式记录；不在（正文还在流式）→ 先暂存，等落地时并回。
   */
  function writeGeneratedImage(message_id: number, imageIndex: number, patch: Partial<MessageGeneratedImage>) {
    const mergeInto = (list: MessageGeneratedImage[]) => {
      const next = [...list];
      while (next.length <= imageIndex) next.push({ status: 'idle', prompt: '' });
      next[imageIndex] = { ...next[imageIndex], ...patch };
      return next;
    };

    const current = messages.value.find(message => message.message_id === message_id);
    if (current) {
      patchMessageRecord(message_id, { generated_images: mergeInto(current.generated_images ?? []) });
      return;
    }

    streamingImages.value = {
      ...streamingImages.value,
      [message_id]: mergeInto(streamingImages.value[message_id] ?? []),
    };
  }

  /** 正式楼层落地时，把流式期间暂存的图片记录并回正式楼层 */
  function mergeStreamingImagesIntoMessage(message_id: number) {
    const pending = streamingImages.value[message_id];
    if (!pending) return;

    const rest = { ...streamingImages.value };
    delete rest[message_id];
    streamingImages.value = rest;

    const record = messages.value.find(message => message.message_id === message_id);
    if (!record) return;

    const merged = [...(record.generated_images ?? [])];
    pending.forEach((image, index) => {
      if (!image) return;
      while (merged.length <= index) merged.push({ status: 'idle', prompt: '' });
      merged[index] = { ...merged[index], ...image };
    });

    patchMessageRecord(message_id, { generated_images: merged });
    console.info(`[MessagesStore] 已把流式期间生成的图片并回正式楼层 message_id=${message_id}`);
  }

  /** 丢楼时顺手清掉它的流式图片暂存，别在内存里留孤儿记录 */
  function dropStreamingImages(message_id: number) {
    if (!streamingImages.value[message_id]) return;
    const rest = { ...streamingImages.value };
    delete rest[message_id];
    streamingImages.value = rest;
  }

  /**
   * 清空所有消息
   */
  function clearMessages() {
    messages.value = [];
    editingMessageId.value = null;
    editingDraftContent.value = '';
    streamingImages.value = {};
    lastSettledMessageId.value = null;
    clearStreamingState('clear_messages');
    console.info('[MessagesStore] 清空所有消息');
    persistStandaloneMessagesState();
  }

  function setStandaloneMainGenerationBusy(active: boolean) {
    standaloneMainGenerationBusy.value = active;
  }

  function setStandaloneAssistantGenerationBusy(active: boolean) {
    standaloneAssistantGenerationBusy.value = active;
  }

  function clearStandaloneGenerationBusy() {
    standaloneMainGenerationBusy.value = false;
    standaloneAssistantGenerationBusy.value = false;
  }

  // ========== 编辑状态管理 ==========

  function startEditing(message_id: number) {
    editingMessageId.value = message_id;
    const record = getMessage(message_id);
    // 草稿从一开始就按编辑框的形态存（正文 + 小总结），
    // 否则「打开编辑框、一个字没改就发送」会把小总结当成被删掉而抹掉
    editingDraftContent.value = record ? composeEditableContent(record) : '';
  }

  function setEditingDraftContent(content: string) {
    editingDraftContent.value = content;
  }

  function stopEditing() {
    editingMessageId.value = null;
    editingDraftContent.value = '';
  }

  function isEditing(message_id: number): boolean {
    return editingMessageId.value === message_id;
  }

  function setupEventListeners() {
    console.info('[MessagesStore] 注册辅助 API 调试记录监听');

    if (typeof eventOn !== 'function') {
      return;
    }

    eventOn('assistant_api_debug_trace_updated', (payload: unknown) => {
      if (!payload || typeof payload !== 'object') {
        return;
      }

      const messageId = (payload as { message_id?: unknown }).message_id;
      const debugTrace = (payload as { debug_trace?: StandaloneAssistantDebugTrace }).debug_trace;
      if (typeof messageId !== 'number' || !debugTrace) {
        return;
      }

      patchMessageRecord(messageId, {
        debug_trace: debugTrace,
      });
      console.info(`[MessagesStore] 已同步辅助 API 调试记录 message_id=${messageId}`);
    });
  }

  return {
    // 状态
    messages,
    debugReplies,
    visibleMessages,
    isLoading,
    editingMessageId,
    editingDraftContent,
    standaloneMainGenerationBusy,
    standaloneAssistantGenerationBusy,
    isStreaming,
    streamingMessageId,
    streamingRawContent,
    streamingRecord,
    lastSettledMessageId,

    // 计算属性
    isEmpty,
    lastMessageId,
    hasRunningVariableUpdate,
    isStandaloneGenerationLocked,

    // 方法
    loadAllMessages,
    syncVisibleWindow,
    removeMessage,
    removeMessages,
    updateMessage,
    patchMessageRecord,
    switchMessageBodyPage,
    appendMessageBodyPage,
    appendInitialMessageBodyPages,
    getMessage,
    getGeneratedImage,
    writeGeneratedImage,
    clearMessages,
    setStandaloneMainGenerationBusy,
    setStandaloneAssistantGenerationBusy,
    clearStandaloneGenerationBusy,
    appendStandaloneMessage,
    lockMainReplyTarget,
    beginStreamingSession,
    updateStandaloneStreamingPreview,
    flushStreamingProjection,
    keepStreamingPreviewAsPartial,
    settleStreamingWithFormalMessage,
    isPartialPreviewMessage,
    clearPartialPreview,
    clearStreamingState,
    syncStandaloneRuntimeContentContext,

    // 编辑状态
    startEditing,
    setEditingDraftContent,
    stopEditing,
    isEditing,

    // 事件
    setupEventListeners,
  };
});
