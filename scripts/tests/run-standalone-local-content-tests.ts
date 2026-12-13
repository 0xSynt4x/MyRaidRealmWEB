import { badgeTests } from './badge-tests';
import { diceGameTurnIsolationTests } from './dice-game-turn-isolation-tests';
import { novelAiImageTests } from './novel-ai-image-tests';
import { nanoBananaImageTests } from './nano-banana-image-tests';
import { imageGenerationSettingsTests } from './image-generation-settings-tests';
import { settingsPresentationTests } from './settings-presentation-tests';
import assert from 'node:assert/strict';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import {
  lotteryItemSkillRulesTemplate,
  lotteryRequestPromptTemplate,
  variableUpdateRulesTemplate,
} from '../../src/assets/standalone-local-content';
import { legacyWorldbookContentByName } from '../../src/assets/legacy-worldbook-compat';
import { getBuiltInPresets, isWorkshopPreset } from '../../src/utils/preset-groups';
import {
  formatArchiveSummaryForToast,
  clearPendingStandaloneArchiveResume,
  getStandaloneArchiveFeedbackMessageKey,
  healStandaloneArchiveIndex,
  importArchiveFile,
  listStandaloneArchives,
  loadPendingStandaloneArchiveResume,
  pruneStandaloneArchiveDebugTraces,
  restoreStandaloneArchiveById,
  saveStandaloneAutoArchive,
  saveStandaloneArchiveSnapshot,
  type StandaloneArchiveFile,
} from '../../src/utils/archive';
import {
  renderStandaloneLocalContentTemplate,
  type StandaloneLocalContentRenderContext,
} from '../../src/utils/standaloneLocalContentEjs';
import { useMessagesStore, type MessageRecord } from '../../src/stores/messages';
import { debugPasses, hasDebugTrace } from '../../src/utils/aiDebugTraceView';
import { getDebugReplies, rememberDebugReplies, MAX_DEBUG_REPLIES } from '../../src/utils/standaloneAiDebugHistory';
import {
  applyOnlineModeToStandaloneLocalContent,
  applyTextToImageToStandaloneLocalContent,
  applyFixedVariableUpdateStandaloneLocalContent,
  buildWorldDifficultyStandaloneLocalContent,
  getStandaloneBuiltinAssetDefaultContent,
  getStandaloneLocalContentBuiltinRouteOverrides,
  getStandaloneLocalContentManifest,
  inferStandaloneLocalContentKind,
  normalizeLocalContentEntriesInput,
  normalizeStandaloneBuiltinAssetContentOverrides,
  resolveStandaloneLocalContentEntries,
  resolveStandaloneLocalContentBlocks,
} from '../../src/utils/standaloneLocalContent';
import { migrateLegacyPresetLocalContent } from '../../src/utils/legacyPresetCompat';
import { parseStreamingTaggedAssistantReply, parseTaggedAssistantReply } from '../../src/utils/taggedReply';
import {
  getChangelogEntries,
  getCurrentVersion,
  markChangelogSeen,
  shouldShowChangelog,
} from '../../src/utils/changelog';
import { capuaBloodSandPresets } from '../../src/presets/capua-blood-sand';
import type { PresetConfig } from '../../src/presets/types';
import {
  buildMainTurnPrompt,
  cancelStandaloneLocalTurn,
  buildVariableUpdateSecondPassPrompt,
  collectStandalonePriorSummaryItems,
  inspectStandaloneMainChainView,
  runStandaloneLocalTurn,
  type StandaloneLocalTurnInput,
} from '../../src/utils/standaloneLocalTurn';
import { cancelStandaloneMainApiRequest, requestStandaloneMainApiText } from '../../src/utils/standaloneMainApi';
import {
  hasCompleteStandaloneProviderApiConfig,
  requestStandaloneProviderTextCore,
} from '../../runtime/standaloneProviderCore';
import { fetchOpenAiCompatibleModelIds } from '../../src/utils/openAiCompatibleModels';
import {
  applyStandalonePromptMacroReplacements,
  buildStandaloneCurrentStatDataBlock,
} from '../../runtime/standalonePromptUtils';
import {
  buildStandaloneSnapshotForChain,
  isStandaloneSurvivalDisabled,
  normalizeStandaloneSnapshotTrimSettings,
} from '../../runtime/standaloneSnapshotTrim';
import { searchStandaloneBm25, tokenizeStandaloneText } from '../../runtime/standaloneBm25';
import { selectPriorSummaryItemsForPrompt } from '../../runtime/standaloneTurn';
import { applyVariableUpdatePatch, filterVariableUpdatePatch } from '../../src/utils/variableUpdate';
import { resolvePatchTextWithRescue } from '../../src/utils/variableUpdateRescue';
import {
  attachRegisteredWorldbooksToBuiltInPresets,
  createRegisteredWorldbookLocalContentEntries,
  rehydratePresetWithRegisteredWorldbooks,
  registeredWorldbookAssets,
  registeredWorldbookContentByName,
} from '../../src/assets/worldbook-registry';
import {
  resolveMainPassWorldbookPromptFromTrace,
  resolvePreferredVariableDebugPass,
} from '../../src/utils/standaloneAiDebug';
import { formatAuxiliaryContentForDisplay, formatMessageContentForDisplay } from '../../src/utils/messageFormatting';
import {
  createDefaultApiConfig,
  normalizeApiConfig,
  normalizeStandaloneOpenAiApiUrl,
  normalizeStandaloneOpenAiChatCompletionsApiUrl,
  normalizeStandaloneOpenAiModelsApiUrl,
  useSettingsStore,
  resolveStoredStandaloneLocalContentSettings,
} from '../../src/stores/settings';
import { getPresets, loadPresetsBundle } from '../../src/utils/preset-loader';
import { useNotificationStore } from '../../src/stores/notification';
import { useSetupStore } from '../../src/stores/setup';
import { useMessageActions } from '../../src/composables/useMessageActions';
import { normalizeMessageApiNotes, useActionInputStore } from '../../src/stores/actionInput';
import {
  StandaloneRuntimeMessageRecordSchema,
  StandaloneRuntimeMessagesSchema,
} from '../../src/utils/standaloneRuntimeSchemas';
import { useStatDataStore } from '../../src/stores/statData';
import { useLotteryStore } from '../../src/stores/lottery';
import { planLotteryDraw } from '../../src/utils/lottery';
import {
  createSeededStandaloneRuntimeSession,
  loadStandaloneRuntimeMessages,
  clearStandaloneRuntimeState,
  ensureStandaloneRuntimeBootstrap,
  getStandaloneRuntimeContentContext,
  loadStandaloneRuntimeSession,
  patchStandaloneRuntimeSessionContext,
  persistStandaloneRuntimeSession,
  syncStandaloneRuntimeSessionStatData,
} from '../../src/utils/standaloneRuntime';
import { clearStandaloneStatData, loadStandaloneStatData } from '../../src/utils/standaloneStatData';
import {
  archiveStandaloneStageSummary,
  resolveStandaloneStageSummaryProgress,
} from '../../src/utils/stageSummaryArchive';
import { DEFAULT_STAGE_SUMMARY_THRESHOLD, normalizeStageSummaryThreshold } from '../../src/utils/stageSummaryThreshold';
import {
  loadStandaloneTavernPresetLibrary,
  pruneStandaloneTavernPresetLibraryOversizedFields,
  saveImportedStandaloneTavernPreset,
  selectStandaloneTavernPreset,
  updateImportedStandaloneTavernPreset,
  STANDALONE_TAVERN_PRESET_BUILTIN_ID,
  standaloneTavernPresetDocument,
  resolveOrderedStandaloneTavernPrompts,
  type StandaloneTavernPresetDocument,
} from '../../src/utils/standaloneTavernPreset';
import {
  addWritingRule,
  chooseWritingOption,
  createWritingDraft,
  customStyleId,
  importWritingDraft,
  perspectives,
  readWordRange,
  setWordRange,
  styles,
  templateRule,
  wordCountId,
  writingRules,
} from '../../src/utils/writingPreset';

const STANDALONE_ARCHIVE_STORAGE_KEY_PREFIX = 'th1980s:standalone-archive:';
const STANDALONE_ARCHIVE_INDEX_STORAGE_KEY = 'th1980s:standalone-archive-index';
// 预设记忆是「跟着会话走」的：键 = th1980s:selected-preset:<会话id>。
// 没有会话时读取路径直接返回 null，所以测这条必须先把会话造出来。
const STANDALONE_SELECTED_PRESET_STORAGE_KEY_PREFIX = 'th1980s:selected-preset';
const mockEventBus = new Map<string, Array<(payload: unknown) => void>>();

const browserDocument = {
  documentElement: {
    lang: 'zh-CN',
  },
  body: {
    appendChild() {},
    removeChild() {},
  },
  createElement(tagName: string) {
    if (tagName === 'a') {
      return {
        href: '',
        download: '',
        click() {},
      };
    }

    return {
      tagName,
    };
  },
  querySelector() {
    return null;
  },
};

const browserWindow = {
  document: browserDocument,
  parent: {
    document: {
      querySelector() {
        return null;
      },
    },
  },
  location: {
    reload() {
      reloadCallCount += 1;
    },
  },
  dispatchEvent() {
    return true;
  },
  setTimeout,
  clearTimeout,
  frameElement: null,
  innerWidth: 1280,
};

let reloadCallCount = 0;

function getStandaloneTestSchema() {
  return (require('../../schema/schema.ts') as typeof import('../../schema/schema')).Schema;
}

if (typeof globalThis.window === 'undefined') {
  Object.defineProperty(globalThis, 'window', {
    value: browserWindow,
    configurable: true,
  });
}

if (typeof globalThis.document === 'undefined') {
  Object.defineProperty(globalThis, 'document', {
    value: browserDocument,
    configurable: true,
  });
}

if (typeof globalThis.File === 'undefined') {
  class MockFile extends Blob {
    name: string;
    lastModified: number;

    constructor(parts: BlobPart[], fileName: string, options?: BlobPropertyBag) {
      super(parts, options);
      this.name = fileName;
      this.lastModified = Date.now();
    }
  }

  Object.defineProperty(globalThis, 'File', {
    value: MockFile,
    configurable: true,
  });
}

Object.defineProperty(globalThis, 'toastr', {
  value: {
    success() {},
    error() {},
    warning() {},
    info() {},
  },
  configurable: true,
});

function createMemoryStorage() {
  const storage = new Map<string, string>();
  return {
    // 🔴 必须提供 length / key()：存储层「按前缀列出 key」靠遍历这两个成员
    // （见 standaloneStorage 的 listKeysByPrefixAsync / collectLocalKeysByPrefix）。
    // 少了它们，那条路径在测试里会永远返回空，把「查不出来」伪装成「没有数据」。
    get length() {
      return storage.size;
    },
    key(index: number) {
      return [...storage.keys()][index] ?? null;
    },
    getItem(key: string) {
      return storage.has(key) ? storage.get(key)! : null;
    },
    setItem(key: string, value: string) {
      storage.set(key, value);
    },
    removeItem(key: string) {
      storage.delete(key);
    },
    clear() {
      storage.clear();
    },
  };
}

Object.defineProperty(globalThis, 'localStorage', {
  value: createMemoryStorage(),
  configurable: true,
});

Object.defineProperty(globalThis, 'eventOn', {
  value: (eventName: string, handler: (payload: unknown) => void) => {
    const handlers = mockEventBus.get(eventName) ?? [];
    handlers.push(handler);
    mockEventBus.set(eventName, handlers);
    return {
      stop() {
        const currentHandlers = mockEventBus.get(eventName) ?? [];
        mockEventBus.set(
          eventName,
          currentHandlers.filter(item => item !== handler),
        );
      },
    };
  },
  configurable: true,
});

Object.defineProperty(globalThis, 'eventEmit', {
  value: (eventName: string, payload: unknown) => {
    const handlers = mockEventBus.get(eventName) ?? [];
    handlers.forEach(handler => handler(payload));
    return true;
  },
  configurable: true,
});

function resetStandaloneTestEnvironment() {
  reloadCallCount = 0;
  mockEventBus.clear();
  localStorage.clear();
  clearPendingStandaloneArchiveResume();
  clearStandaloneRuntimeState();
  clearStandaloneStatData();
  setActivePinia(createPinia());
}

function createMessage(overrides: Partial<MessageRecord> = {}): MessageRecord {
  return {
    message_id: 1,
    role: 'user',
    raw_content: '测试输入',
    content_text: '测试输入',
    formatted: '测试输入',
    action_options: [],
    ...overrides,
  };
}

function createRenderContext(
  overrides: Partial<StandaloneLocalContentRenderContext> = {},
): StandaloneLocalContentRenderContext {
  const statData = {
    设置: {
      生存系统模式: '生存模式',
      积分系统: {
        商城刷新: false,
      },
    },
    玩家: {
      姓名: '测试玩家',
    },
    人物档案: {
      NPC_1: {
        姓名: '老周',
        _关注: true,
      },
      NPC_2: {
        姓名: '路人甲',
        重要NPC: true,
      },
    },
  };

  return {
    statData,
    messages: [createMessage()],
    latestUserMessage: createMessage(),
    worldDifficulty: '最简单',
    ...overrides,
  };
}

function createMockFetchResponse(input: {
  ok?: boolean;
  status?: number;
  statusText?: string;
  jsonData?: unknown;
  textData?: string;
}): Response {
  const resolvedTextData =
    typeof input.textData === 'string'
      ? input.textData
      : typeof input.jsonData === 'undefined'
        ? ''
        : JSON.stringify(input.jsonData);

  return {
    ok: input.ok ?? true,
    status: input.status ?? 200,
    statusText: input.statusText ?? 'OK',
    async json() {
      return input.jsonData;
    },
    async text() {
      return resolvedTextData;
    },
  } as Response;
}

function createMockStreamingResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach(chunk => controller.enqueue(encoder.encode(chunk)));
        controller.close();
      },
    }),
    async text() {
      return chunks.join('');
    },
  } as Response;
}

function isStandaloneVariableUpdateRequest(body: any): boolean {
  if (!Array.isArray(body?.messages)) {
    return false;
  }

  const messages = body.messages as Array<{ role?: string; content?: string }>;
  const hasAssistantContent = messages.some(item => item?.role === 'assistant' && typeof item.content === 'string');
  const hasMetaSystem = messages.some(
    item => item?.role === 'system' && typeof item.content === 'string' && item.content.includes('[Meta.System]'),
  );
  const lastMessage = messages[messages.length - 1];

  return Boolean(
    hasAssistantContent &&
    hasMetaSystem &&
    lastMessage?.role === 'user' &&
    typeof lastMessage.content === 'string' &&
    lastMessage.content.includes('[本地内容:变量输出格式]'),
  );
}

async function flushScheduledUiEffects(times = 4): Promise<void> {
  for (let index = 0; index < times; index += 1) {
    await new Promise(resolve => setTimeout(resolve, 0));
    await nextTick();
  }
}

async function testPassesThroughPlainText(): Promise<void> {
  const result = renderStandaloneLocalContentTemplate({
    template: '纯文本规则，不需要模板。',
    renderContext: createRenderContext(),
    sourceName: 'plain.txt',
  });

  assert.equal(result.content, '纯文本规则，不需要模板。');
  assert.equal(result.warning, null);
}

function testStandaloneMessageFormattingSupportsRichText(): void {
  const formatted = formatMessageContentForDisplay(
    '# 标题\n\n**加粗** 与 *斜体*\n\n- 条目一\n- 条目二\n\n`代码`',
    'assistant',
    7,
  );

  assert.match(formatted, /<h1>标题<\/h1>/);
  assert.match(formatted, /<strong>加粗<\/strong>/);
  assert.match(formatted, /<em>斜体<\/em>/);
  assert.match(formatted, /<ul><li>条目一<\/li><li>条目二<\/li><\/ul>/);
  assert.match(formatted, /<code>代码<\/code>/);
}

function testStandaloneAuxiliaryFormattingSupportsRichText(): void {
  const formatted = formatAuxiliaryContentForDisplay('> 引用\n\n1. 第一步\n2. 第二步', 8);

  assert.match(formatted, /<blockquote>引用<\/blockquote>/);
  assert.match(formatted, /<ol><li>第一步<\/li><li>第二步<\/li><\/ol>/);
}

function testStandaloneMessageFormattingHighlightsDialogueQuotes(): void {
  const formatted = formatMessageContentForDisplay('“路哥。”她没抬头。\n\n“嗯。”', 'assistant', 9);

  assert.match(formatted, /<span class="quote">“路哥。"?[^<]*?/);
  assert.match(formatted, /<span class="quote">“嗯。”<\/span>/);
}

function testStandaloneMessageFormattingKeepsDialogueColorWithInnerQuotes(): void {
  // 对话里嵌单引号：转义后是 &#39;（含 &），不能切断引号配对，否则颜色会串到别的句子上
  const formatted = formatMessageContentForDisplay(
    '"第二条，"她说，"你们那边说什么？\'吃饭了没\'？跟\'吃了没\'一个意思。"',
    'assistant',
    10,
  );

  assert.match(formatted, /<span class="quote">&quot;第二条，&quot;<\/span>/);
  assert.match(
    formatted,
    /<span class="quote">&quot;你们那边说什么？&#39;吃饭了没&#39;？跟&#39;吃了没&#39;一个意思。&quot;<\/span>/,
  );
}

async function testSupportsRawInterpolationWithoutHtmlEscaping(): Promise<void> {
  const result = renderStandaloneLocalContentTemplate({
    template: '<%= "<contenttext>保留原样</contenttext>" %>',
    renderContext: createRenderContext(),
    sourceName: 'raw-output.txt',
  });

  assert.equal(result.content, '<contenttext>保留原样</contenttext>');
  assert.equal(result.warning, null);
}

async function testSupportsGetvarDefaultsAndLodashRandom(): Promise<void> {
  const result = renderStandaloneLocalContentTemplate({
    template: 'missing=<%= getvar("stat_data.不存在", { defaults: "默认值" }) %>; rand=<%= _.random(2, 2) %>',
    renderContext: createRenderContext(),
    sourceName: 'helpers.txt',
  });

  assert.equal(result.content, 'missing=默认值; rand=2');
  assert.equal(result.warning, null);
}

function testStandalonePromptMacroReplacementHelpers(): void {
  const statData = createRenderContext().statData;
  const replaced = applyStandalonePromptMacroReplacements(
    'snapshot={{format_message_variable::stat_data}}; user={{user}}; char={{char}}; scenario={{scenario}}',
    { statData },
  );

  assert.match(replaced, /"姓名": "测试玩家"/);
  assert.match(replaced, /user=测试玩家/);
  assert.match(replaced, /char=当前角色/);
  assert.match(replaced, /scenario=当前场景/);
  assert.equal(buildStandaloneCurrentStatDataBlock(statData).startsWith('[当前变量快照 stat_data]\n{'), true);

  assert.equal(
    applyStandalonePromptMacroReplacements('scenario={{scenario}}', {
      statData: { 世界: { 空间定位: { 当前位置: '王都商业区' } } },
    }),
    'scenario=王都商业区',
  );

  assert.equal(applyStandalonePromptMacroReplacements('user={{user}}', { statData: {} }), 'user=玩家');
}

function testPriorSummariesOutsideRecentWindowAreInjected(): void {
  const latestUserMessage = createMessage({ message_id: 21, role: 'user', content_text: '本轮输入' });
  const history: MessageRecord[] = [];

  for (let round = 1; round <= 10; round += 1) {
    history.push(
      createMessage({ message_id: round * 2 - 1, role: 'user', content_text: `第${round}轮输入` }),
      createMessage({
        message_id: round * 2,
        role: 'assistant',
        content_text: `第${round}轮正文`,
        summary_content: `第${round}轮总结`,
      }),
    );
  }

  const combined = buildMainTurnPrompt(
    createStandaloneTurnInput({
      messages: [...history, latestUserMessage],
      latestUserMessage,
    }),
  )
    .messages.map(message => message.content)
    .join('\n\n');

  assert.ok(combined.includes('[前情提要]'));
  assert.ok(combined.includes('第1轮总结'));
  assert.ok(combined.includes('第6轮总结'));
  assert.ok(!combined.includes('第7轮总结'));
  assert.ok(combined.includes('第10轮正文'));

  const withoutSummary = buildMainTurnPrompt(
    createStandaloneTurnInput({ messages: [createMessage()], latestUserMessage: createMessage() }),
  )
    .messages.map(message => message.content)
    .join('\n\n');

  assert.ok(!withoutSummary.includes('[前情提要]'));
}

function testStageSummaryReplacesArchivedPriorSummaries(): void {
  const latestUserMessage = createMessage({ message_id: 21, role: 'user', content_text: '本轮输入' });
  const history: MessageRecord[] = [];

  for (let round = 1; round <= 10; round += 1) {
    history.push(
      createMessage({ message_id: round * 2 - 1, role: 'user', content_text: `第${round}轮输入` }),
      createMessage({
        message_id: round * 2,
        role: 'assistant',
        content_text: `第${round}轮正文`,
        summary_content: `第${round}轮总结`,
      }),
    );
  }

  const messages = [...history, latestUserMessage];
  const combined = buildMainTurnPrompt(
    createStandaloneTurnInput({
      messages,
      latestUserMessage,
      stageSummary: '第1、2轮已归档：主角离开村子抵达王都。',
      archivedUntilMessageId: 4,
    }),
  )
    .messages.map(message => message.content)
    .join('\n\n');

  assert.ok(combined.includes('[阶段总结]'));
  assert.ok(combined.includes('第1、2轮已归档：主角离开村子抵达王都。'));
  // 已被阶段总结覆盖的回合不再逐条重复发
  assert.ok(!combined.includes('第1轮总结'));
  assert.ok(!combined.includes('第2轮总结'));
  // 还没归档的照旧进前情提要
  assert.ok(combined.includes('第3轮总结'));
  assert.ok(combined.includes('第6轮总结'));
  assert.ok(!combined.includes('第7轮总结'));

  // 没有阶段总结时只剩前情提要，旧条目照旧全发
  const withoutStage = buildMainTurnPrompt(createStandaloneTurnInput({ messages, latestUserMessage }))
    .messages.map(message => message.content)
    .join('\n\n');

  assert.ok(!withoutStage.includes('[阶段总结]'));
  assert.ok(withoutStage.includes('第1轮总结'));
}

function testStageSummaryThresholdNormalization(): void {
  assert.equal(DEFAULT_STAGE_SUMMARY_THRESHOLD, 100);
  assert.equal(normalizeStageSummaryThreshold(undefined), 100);
  assert.equal(normalizeStageSummaryThreshold(100), 100);
  assert.equal(normalizeStageSummaryThreshold('200'), 200);
  assert.equal(normalizeStageSummaryThreshold(300), 300);
  assert.equal(normalizeStageSummaryThreshold(500), 500);
  // 不在档位里的值一律回退默认档
  assert.equal(normalizeStageSummaryThreshold(123), 100);
  assert.equal(normalizeStageSummaryThreshold(-5), 100);
  assert.equal(normalizeStageSummaryThreshold(Number.NaN), 100);
  assert.equal(normalizeStageSummaryThreshold('abc'), 100);
}

function testCollectStandalonePriorSummaryItemsSharesWindowWithPrompt(): void {
  const messages: MessageRecord[] = [];

  for (let round = 1; round <= 10; round += 1) {
    messages.push(
      createMessage({ message_id: round * 2 - 1, role: 'user', content_text: `第${round}轮输入` }),
      createMessage({
        message_id: round * 2,
        role: 'assistant',
        content_text: `第${round}轮正文`,
        summary_content: `第${round}轮总结`,
      }),
    );
  }

  assert.deepEqual(
    collectStandalonePriorSummaryItems({ messages }).map(item => item.messageId),
    [2, 4, 6, 8, 10, 12],
  );

  // 推进水位线后，已归档的不再算作待归档
  assert.deepEqual(
    collectStandalonePriorSummaryItems({ messages, archivedUntilMessageId: 4 }).map(item => item.messageId),
    [6, 8, 10, 12],
  );

  // 缺小总结、或只有空白小总结的回合不算数
  const mixedSummaries: MessageRecord[] = [];
  for (let messageId = 1; messageId <= 12; messageId += 1) {
    const summary = messageId === 1 ? undefined : messageId === 2 ? '   ' : `第${messageId}条总结`;
    mixedSummaries.push(createMessage({ message_id: messageId, role: 'assistant', summary_content: summary }));
  }

  assert.deepEqual(
    collectStandalonePriorSummaryItems({ messages: mixedSummaries }).map(item => item.messageId),
    [3, 4],
  );
}

async function testArchiveStandaloneStageSummaryCompressesPendingSummaries(): Promise<void> {
  const seeded = await seedStandaloneArchiveScenario({
    playerName: '阶段归档角色',
    sendFullPreset: true,
  });
  const { messagesStore, settingsStore } = seeded;

  // 补到 10 轮：每轮 = 玩家输入 + AI 正文（AI 那侧带小总结）
  for (let round = 2; round <= 10; round += 1) {
    messagesStore.appendStandaloneMessage({
      role: 'user',
      raw_content: `第${round}轮输入`,
      content_text: `第${round}轮输入`,
      formatted: `第${round}轮输入`,
      action_options: [],
      stat_data_snapshot: seeded.statData,
    });
    messagesStore.appendStandaloneMessage({
      role: 'assistant',
      raw_content: `<contenttext>第${round}轮正文</contenttext>`,
      content_text: `第${round}轮正文`,
      formatted: `第${round}轮正文`,
      action_options: [],
      summary_content: `第${round}轮总结`,
      stat_data_snapshot: seeded.statData,
    });
  }
  await nextTick();

  // 默认阈值 100：只有 6 条待归档，不该提示
  const before = resolveStandaloneStageSummaryProgress();
  assert.equal(before.threshold, 100);
  assert.equal(before.pendingCount, 6);
  assert.equal(before.archivedCount, 0);
  assert.equal(before.isDue, false);

  // 阈值降到 5 就该提示了
  assert.equal(resolveStandaloneStageSummaryProgress(5).isDue, true);

  const originalFetch = globalThis.fetch;
  let capturedBody: { messages?: Array<{ role: string; content: string }> } = {};
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    capturedBody = JSON.parse(String(init?.body ?? '{}'));
    return createMockFetchResponse({
      jsonData: { choices: [{ message: { content: '  合并后的阶段总结  ' } }] },
    });
  }) as typeof fetch;

  try {
    const outcome = await archiveStandaloneStageSummary();

    assert.equal(outcome.archivedCount, 6);
    assert.equal(outcome.stageSummary, '合并后的阶段总结');
    assert.equal(outcome.archivedUntilMessageId, 11);

    // 确实把「旧阶段总结占位 + 这 6 条」一起送进了主 API
    const sentText = (capturedBody.messages ?? []).map(message => message.content).join('\n');
    assert.ok(sentText.includes('（无，这是第一次归档）'));
    assert.ok(sentText.includes('阶段归档角色的剧情总结'));
    assert.ok(sentText.includes('第6轮总结'));
  } finally {
    globalThis.fetch = originalFetch;
  }

  // 归档后：水位线推进，待归档清零，已归档 6 条
  const after = resolveStandaloneStageSummaryProgress();
  assert.equal(after.pendingCount, 0);
  assert.equal(after.archivedCount, 6);
  assert.equal(after.archivedUntilMessageId, 11);
  assert.equal(after.stageSummary, '合并后的阶段总结');
  assert.equal(after.isDue, false);

  // 落进会话，刷新/读档都还在
  const session = loadStandaloneRuntimeSession();
  assert.equal(session?.stage_summary, '合并后的阶段总结');
  assert.equal(session?.stage_summary_archived_until_message_id, 11);

  const savedEntry = await saveStandaloneArchiveSnapshot();
  const payload = readStoredArchivePayload(savedEntry.id);
  assert.equal(payload.session.stage_summary, '合并后的阶段总结');
  assert.equal(payload.session.stage_summary_archived_until_message_id, 11);

  // 提示词换成「一段阶段总结」，不再逐条发旧小总结
  const latestUserMessage = [...messagesStore.messages].reverse().find(message => message.role === 'user');
  assert.ok(latestUserMessage);

  const combined = buildMainTurnPrompt(
    createStandaloneTurnInput({
      messages: messagesStore.messages,
      latestUserMessage,
      stageSummary: after.stageSummary,
      archivedUntilMessageId: after.archivedUntilMessageId,
    }),
  )
    .messages.map(message => message.content)
    .join('\n\n');

  assert.ok(combined.includes('[阶段总结]'));
  assert.ok(combined.includes('合并后的阶段总结'));
  assert.ok(!combined.includes('[前情提要]'));
  assert.ok(!combined.includes('阶段归档角色的剧情总结'));
  assert.ok(!combined.includes('第6轮总结'));

  // 再点一次：没有新内容，不该白花一次主 API 调用
  let secondFetchCallCount = 0;
  globalThis.fetch = (async () => {
    secondFetchCallCount += 1;
    return createMockFetchResponse({ jsonData: { choices: [{ message: { content: '不该被调用' } }] } });
  }) as typeof fetch;

  try {
    const secondOutcome = await archiveStandaloneStageSummary();
    assert.equal(secondOutcome.archivedCount, 0);
    assert.equal(secondFetchCallCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }

  // 阈值改成 200 也要能存下来
  settingsStore.stageSummaryThreshold = 200;
  assert.equal(resolveStandaloneStageSummaryProgress().threshold, 200);
}

function testAssistantApiDebugTracePreferredOverLegacyVariablePass(): void {
  const preferred = resolvePreferredVariableDebugPass({
    variable_update_pass: {
      api_label: 'openai_compatible:legacy-variable-pass',
      api_mode: 'openai_compatible',
      requested_at: '2026-04-12T16:00:00.000Z',
      transport_mode: 'non_streaming',
      request_messages: [{ role: 'user', content: '旧变量更新请求' }],
      request_body_text: '{"model":"legacy"}',
      raw_response_text: 'legacy response',
      extracted_text: '<UpdateVariable>[]</UpdateVariable>',
      error_message: null,
    },
    assistant_api_pass: {
      api_label: 'openai_compatible:assistant-api-pass',
      api_mode: 'openai_compatible',
      requested_at: '2026-04-12T16:01:00.000Z',
      transport_mode: 'streaming',
      request_messages: [{ role: 'user', content: '辅助 API 真实请求' }],
      request_body_text: '{"model":"assistant"}',
      raw_response_text: 'assistant response',
      extracted_text: '<UpdateVariable>[{"op":"replace","path":"/玩家/姓名","value":"辅助优先"}]</UpdateVariable>',
      error_message: null,
    },
  });

  assert.equal(preferred?.api_label, 'openai_compatible:assistant-api-pass');
  assert.equal(preferred?.request_messages[0]?.content, '辅助 API 真实请求');
}

function testRegisteredWorldbookRegistryIncludesAllCurrentEntries(): void {
  assert.equal(registeredWorldbookAssets.length, 11);
  assert.ok(registeredWorldbookAssets.some(asset => asset.name === '[WB]卡普阿的荣耀：血与沙'));
  assert.ok(registeredWorldbookAssets.some(asset => asset.name === '[WB]高考模拟器'));
  assert.ok(registeredWorldbookAssets.some(asset => asset.name === '[WB]火星采矿站人机共居'));
  assert.ok(registeredWorldbookAssets.some(asset => asset.name === '[WB]SongDynasty'));
  assert.ok(registeredWorldbookAssets.some(asset => asset.name === '[WB]明星志愿-未央市'));
  assert.match(registeredWorldbookContentByName['[WB]卡普阿的荣耀：血与沙'] ?? '', /卡普阿/);
  assert.match(registeredWorldbookContentByName['[WB]SongDynasty'] ?? '', /合道真气获取/);
  assert.match(registeredWorldbookContentByName['[WB]明星志愿-未央市'] ?? '', /未央市/);
  assert.equal(
    registeredWorldbookContentByName['[WB]激流·黄金时代:1980s'],
    registeredWorldbookContentByName['[WB]激流·黄金时代1980s'],
  );
}

function testPresetGroupHelpersSplitBuiltInAndWorkshopPresets(): void {
  const builtInPreset = {
    id: 'reform-era-1980s',
    name: '激流·黄金时代1980s',
    icon: '🌊',
    category: '测试',
    tags: [],
    description: '内置测试预设',
    config: {} as PresetConfig['config'],
  };
  const workshopPreset = {
    id: 'yiren-zhixia',
    name: '一人之下',
    icon: '🧪',
    category: '测试',
    tags: [],
    description: '创意工坊测试预设',
    config: {} as PresetConfig['config'],
  };
  const presets = [builtInPreset, workshopPreset];

  assert.equal(isWorkshopPreset(workshopPreset), true);
  assert.deepEqual(
    getBuiltInPresets(presets).map(preset => preset.id),
    ['reform-era-1980s'],
  );
  assert.deepEqual(
    presets.filter(preset => isWorkshopPreset(preset)).map(preset => preset.id),
    ['yiren-zhixia'],
  );
}

function testRegisteredWorldbookEntriesNormalizeToMainWorldbookLocalContent(): void {
  const entries = createRegisteredWorldbookLocalContentEntries([
    '[WB]卡普阿的荣耀：血与沙',
    '[WB]卡普阿的荣耀：血与沙',
  ]);
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.name, '[WB]卡普阿的荣耀：血与沙');
  assert.equal(entries[0]?.kind, 'worldbook');
  assert.equal(entries[0]?.route, 'main');
  assert.equal(entries[0]?.enabled, true);
  assert.match(entries[0]?.content ?? '', /卡普阿/);
}

function testBuiltInPresetWorldbookAutoAttachUsesRegistry(): void {
  const presets = attachRegisteredWorldbooksToBuiltInPresets([
    {
      id: 'spartacus-ludus-capua',
      name: '卡普阿的荣耀：血与沙',
      icon: '🗡️',
      category: '测试',
      tags: [],
      description: '测试卡普阿世界书自动挂接',
      config: {} as PresetConfig['config'],
    },
    {
      id: 'gaokao-simulator',
      name: '百日誓师!高考!',
      icon: '📚',
      category: '测试',
      tags: [],
      description: '测试高考世界书自动挂接',
      config: {} as PresetConfig['config'],
      localContentEntries: [
        {
          name: '[WB]高考模拟器',
          content: registeredWorldbookContentByName['[WB]高考模拟器'],
          kind: 'worldbook',
          route: 'main',
          enabled: true,
        },
      ],
    },
    {
      id: 'unmatched-preset',
      name: '无匹配预设',
      icon: '🧪',
      category: '测试',
      tags: [],
      description: '不应自动得到任何世界书',
      config: {} as PresetConfig['config'],
    },
  ]);

  const capuaPreset = presets.find(preset => preset.id === 'spartacus-ludus-capua');
  const gaokaoPreset = presets.find(preset => preset.id === 'gaokao-simulator');
  const unmatchedPreset = presets.find(preset => preset.id === 'unmatched-preset');

  assert.ok(capuaPreset?.localContentEntries?.some(entry => entry.name === '[WB]卡普阿的荣耀：血与沙'));
  assert.equal(gaokaoPreset?.localContentEntries?.filter(entry => entry.name === '[WB]高考模拟器').length, 1);
  assert.equal(unmatchedPreset?.localContentEntries?.length ?? 0, 0);
}

function testPresetRehydrateUsesBuiltInIdMappingAndPreservesExistingEntries(): void {
  const editedContent = '这是用户本地修改过的高考世界书内容';
  const rehydratedPreset = rehydratePresetWithRegisteredWorldbooks({
    id: 'gaokao-simulator',
    name: '百日誓师!高考!',
    icon: '📚',
    category: '测试',
    tags: [],
    description: '验证内置 id 恢复路径。',
    config: {} as PresetConfig['config'],
    localContentEntries: [
      {
        name: '[WB]高考模拟器',
        content: editedContent,
        kind: 'worldbook',
        route: 'main',
        enabled: true,
      },
      {
        name: '已有补充说明',
        content: '保留原有本地条目',
        route: 'main',
        enabled: true,
      },
    ],
  });

  assert.equal(rehydratedPreset.localContentEntries?.filter(entry => entry.name === '[WB]高考模拟器').length, 1);
  assert.equal(
    rehydratedPreset.localContentEntries?.find(entry => entry.name === '[WB]高考模拟器')?.content,
    editedContent,
  );
  assert.equal(
    rehydratedPreset.localContentEntries?.find(entry => entry.name === '[WB]高考模拟器')?.registeredWorldbookName,
    '[WB]高考模拟器',
  );
  assert.ok(rehydratedPreset.localContentEntries?.some(entry => entry.name === '已有补充说明'));

  const missingWorldbookPreset = rehydratePresetWithRegisteredWorldbooks({
    id: 'gaokao-simulator',
    name: '百日誓师!高考!',
    icon: '📚',
    category: '测试',
    tags: [],
    description: '验证缺失时会补回内置世界书。',
    config: {} as PresetConfig['config'],
  });

  assert.ok(missingWorldbookPreset.localContentEntries?.some(entry => entry.name === '[WB]高考模拟器'));
}

function testPresetRehydrateSupportsExplicitRegisteredWorldbookMetadata(): void {
  const preset = rehydratePresetWithRegisteredWorldbooks({
    id: 'future-explicit-wb-preset',
    name: '未来预设',
    icon: '🧪',
    category: '测试',
    tags: [],
    description: '验证显式 metadata 恢复路径。',
    config: {} as PresetConfig['config'],
    registeredWorldbookNames: ['[WB]激流·黄金时代:1980s'],
  });

  assert.deepEqual(preset.registeredWorldbookNames, ['[WB]激流·黄金时代:1980s']);
  assert.equal(preset.localContentEntries?.length, 1);
  assert.equal(preset.localContentEntries?.[0]?.name, '[WB]激流·黄金时代1980s');
  assert.equal(preset.localContentEntries?.[0]?.content, registeredWorldbookContentByName['[WB]激流·黄金时代1980s']);
}

function testPresetRehydrateAppendsCanonicalRegisteredEntryWhenOnlySameNamedNonWorldbookExists(): void {
  const preset = rehydratePresetWithRegisteredWorldbooks({
    id: 'gaokao-simulator',
    name: '百日誓师!高考!',
    icon: '📚',
    category: '测试',
    tags: [],
    description: '验证同名非正式条目不会阻止补回正式 WB。',
    config: {} as PresetConfig['config'],
    localContentEntries: [
      {
        name: '[WB]高考模拟器',
        content: '只是一个同名说明，不是正式世界书。',
        kind: 'general',
        route: 'shared',
        enabled: true,
      },
    ],
  });

  assert.equal(preset.localContentEntries?.filter(entry => entry.name === '[WB]高考模拟器').length, 2);
  assert.ok(
    preset.localContentEntries?.some(
      entry =>
        entry.registeredWorldbookName === '[WB]高考模拟器' &&
        entry.content === registeredWorldbookContentByName['[WB]高考模拟器'],
    ),
  );
}

function testResolveMainPassWorldbookPromptFromTracePrefersActualSentSnapshot(): void {
  const prompt = resolveMainPassWorldbookPromptFromTrace({
    main_pass: {
      api_label: 'openai_compatible:test-main-pass',
      api_mode: 'openai_compatible',
      requested_at: '2026-04-15T00:00:00.000Z',
      transport_mode: 'non_streaming',
      request_messages: [
        { role: 'system', content: '系统协议消息' },
        { role: 'user', content: '[当前变量快照 stat_data]\n{"玩家":{"姓名":"测试玩家"}}' },
        {
          role: 'user',
          content: ['[本地内容:[WB]高考模拟器]', '[WB]高考模拟器', '这里是实际发送出去的世界书正文。'].join('\n'),
        },
        { role: 'assistant', content: '最近历史' },
        { role: 'user', content: '最新输入' },
      ],
      request_body_text: '{"model":"test-main-pass"}',
      raw_response_text: '{"choices":[{"message":{"content":"<contenttext>正文</contenttext>"}}]}',
      extracted_text: '<contenttext>正文</contenttext>',
      error_message: null,
    },
  });

  assert.match(prompt, /实际发送出去的世界书正文/);
  assert.match(prompt, /\[WB\]高考模拟器/);
}

async function testRendersLotteryRequestPromptTemplate(): Promise<void> {
  const template = lotteryRequestPromptTemplate;
  const result = renderStandaloneLocalContentTemplate({
    template,
    renderContext: createRenderContext({
      // 品质清单由前端算好后经 extraVars 注入，抽奖提示词只负责渲染它
      extraVars: { lottery: { qualities: ['传说', '普通', '精良'] } },
    }),
    sourceName: 'lottery-request-prompt.txt',
  });

  assert.equal(result.warning, null);
  assert.ok(result.content.includes('本次为独立抽奖环节，不是剧情回合'));
  assert.ok(result.content.includes('第1次：【传说】'));
  assert.ok(result.content.includes('第2次：【普通】'));
  assert.ok(result.content.includes('第3次：【精良】'));
  assert.ok(result.content.includes('按顺序列出 3 次结果'));
  assert.ok(!result.content.includes('<%'));
}

async function testRendersVariableUpdateRulesTemplate(): Promise<void> {
  const template = variableUpdateRulesTemplate;
  const result = renderStandaloneLocalContentTemplate({
    template,
    renderContext: createRenderContext(),
    sourceName: '[mvu_update]变量更新规则.txt',
  });

  assert.equal(result.warning, null);
  assert.ok(result.content.includes('当前模式: 生存模式'));
  assert.ok(result.content.includes('人物档案.NPC_1.生存状态（老周，全部4项）'));
  assert.ok(!result.content.includes('<%_'));
  assert.ok(!result.content.includes('_%>'));
}

async function testFallsBackToRawTemplateOnRenderError(): Promise<void> {
  const template = '<% const broken = ; %>';
  const result = renderStandaloneLocalContentTemplate({
    template,
    renderContext: createRenderContext(),
    sourceName: 'broken-template.txt',
  });

  assert.equal(result.content, template);
  assert.ok(result.warning?.startsWith('模板渲染失败：'));
}

async function testResolvesPresetAwareLocalContentEntries(): Promise<void> {
  const preset: PresetConfig = {
    id: 'preset-test',
    name: '测试预设',
    icon: '🧪',
    category: '测试分类',
    tags: ['测试'],
    description: '用于测试本地内容合并。',
    config: {} as PresetConfig['config'],
    localContentEntries: [
      {
        name: '预设附加规则',
        content: '来自预设的附加内容',
        route: 'main',
        enabled: true,
      },
    ],
  };

  const entries = resolveStandaloneLocalContentEntries({
    preset,
    enabledMap: {
      'main-api-prompt': false,
    },
  });

  const builtinEntry = entries.find(entry => entry.id === 'main-api-prompt');
  const presetEntry = entries.find(entry => entry.title === '预设附加规则');

  assert.ok(builtinEntry);
  assert.equal(builtinEntry.enabled, true);
  assert.equal(builtinEntry.sourceName, '[mvu_plot]不更新变量.md');
  assert.ok(presetEntry);
  assert.equal(presetEntry.sourceKind, 'preset');
  assert.equal(presetEntry.enabled, true);
  assert.equal(presetEntry.route, 'main');
  assert.equal(presetEntry.kind, 'general');
}

async function testOpeningPresetLocalContentDoesNotMasqueradeAsTavernPresetFlow(): Promise<void> {
  const preset: PresetConfig = {
    id: 'preset-action-options-test',
    name: '测试开局模板',
    icon: '📘',
    category: '测试分类',
    tags: ['测试'],
    description: '验证开局模板附带内容不会被误当成酒馆预设来源。',
    config: {} as PresetConfig['config'],
    localContentEntries: [
      {
        name: '行动选项规则',
        content: '这是一段来自开局模板的附带内容。',
        route: 'main',
        enabled: true,
      },
    ],
  };

  const entries = resolveStandaloneLocalContentEntries({
    preset,
    enabledMap: {},
  });

  const presetEntry = entries.find(entry => entry.title === '行动选项规则');

  assert.ok(presetEntry);
  assert.equal(presetEntry.sourceKind, 'preset');
  assert.equal(presetEntry.sourceName, '测试开局模板 / 行动选项规则');
  assert.equal(presetEntry.kind, 'general');
}

async function testInfersFormalKindsForLegacyAndExplicitLocalContentEntries(): Promise<void> {
  assert.equal(inferStandaloneLocalContentKind({ name: '[WB]高考模拟器' }), 'worldbook');
  assert.equal(inferStandaloneLocalContentKind({ name: '[mvu_plot]抽奖规则' }), 'plot_rule');
  assert.equal(
    inferStandaloneLocalContentKind({
      name: '变量补充检查',
      route: 'variable_update',
    }),
    'variable_update_rule',
  );
  assert.equal(inferStandaloneLocalContentKind({ name: '普通补充说明', route: 'main' }), 'general');

  const preset: PresetConfig = {
    id: 'preset-kind-test',
    name: '正式分类测试',
    icon: '🧪',
    category: '测试分类',
    tags: ['测试'],
    description: '验证本地内容正式分类字段。',
    config: {} as PresetConfig['config'],
    localContentEntries: [
      {
        name: '[WB]开局背景',
        content: '世界书正文',
        route: 'main',
        enabled: true,
      },
      {
        name: '变量补充检查',
        content: '变量更新时使用',
        route: 'variable_update',
        enabled: true,
      },
    ],
  };

  const entries = resolveStandaloneLocalContentEntries({
    preset,
    enabledMap: {},
  });

  assert.equal(entries.find(entry => entry.title === '[WB]开局背景')?.kind, 'worldbook');
  assert.equal(entries.find(entry => entry.title === '变量补充检查')?.kind, 'variable_update_rule');
}

async function testAppliesVariableUpdateModeToStandaloneLocalContent(): Promise<void> {
  const baseEnabledMap = {
    'variable-update-format': false,
    'variable-update-rules': false,
    'variable-update-thought-template': true,
    'main-api-prompt': true,
  };

  const fixedEnabledMap = applyFixedVariableUpdateStandaloneLocalContent(baseEnabledMap);
  assert.equal(fixedEnabledMap['variable-update-format'], true);
  assert.equal(fixedEnabledMap['variable-update-rules'], true);
  assert.equal('variable-update-thought-template' in fixedEnabledMap, false);
  assert.equal(fixedEnabledMap['main-api-prompt'], true);
}

async function testNormalizesStoredStandaloneLocalContentSettingsFromMode(): Promise<void> {
  const settings = resolveStoredStandaloneLocalContentSettings({
    storedSettings: {
      enabledAssets: {
        'variable-update-format': true,
        'variable-update-rules': true,
        'variable-update-thought-template': true,
        'plot-text-to-image': false,
        'plot-online-mode': false,
        'main-api-prompt': true,
      },
    },
    imagePromptEnabled: true,
    onlineModeEnabled: true,
  });

  assert.equal(settings.enabledAssets['variable-update-format'], true);
  assert.equal(settings.enabledAssets['variable-update-rules'], true);
  assert.equal('variable-update-thought-template' in settings.enabledAssets, false);
  assert.equal(settings.enabledAssets['plot-text-to-image'], true);
  assert.equal(settings.enabledAssets['plot-online-mode'], true);
  assert.equal(settings.enabledAssets['main-api-prompt'], true);
}

async function testMigratesKnownLegacyWorldbookEntriesFromCompatAssets(): Promise<void> {
  const migrationResult = migrateLegacyPresetLocalContent({
    localContentEntries: normalizeLocalContentEntriesInput([
      {
        name: '已有附加条目',
        content: '保留已有内容',
        route: 'main',
        enabled: true,
      },
    ]),
    worldbookEntries: ['[mvu_plot] [WB]高考模拟器', '[WB]1990·温馨小屋'],
  });

  assert.equal(migrationResult.warnings.length, 0);
  assert.equal(migrationResult.localContentEntries.length, 3);

  const gaokaoEntry = migrationResult.localContentEntries.find(entry => entry.name === '[WB]高考模拟器');
  const familyEntry = migrationResult.localContentEntries.find(entry => entry.name === '[WB]1990·温馨小屋');

  assert.ok(gaokaoEntry);
  assert.equal(gaokaoEntry?.kind, 'worldbook');
  assert.equal(gaokaoEntry?.route, 'main');
  assert.equal(gaokaoEntry?.enabled, true);
  assert.equal(gaokaoEntry?.content.trim(), legacyWorldbookContentByName['[WB]高考模拟器'].trim());
  assert.ok(gaokaoEntry?.content.includes('高考模拟器'));

  assert.ok(familyEntry);
  assert.equal(familyEntry?.content.trim(), legacyWorldbookContentByName['[WB]1990·温馨小屋'].trim());
  assert.ok(familyEntry?.content.includes('1990·温馨小屋'));
}

async function testWarnsOnUnknownLegacyWorldbookEntriesWithoutDroppingExistingContent(): Promise<void> {
  const migrationResult = migrateLegacyPresetLocalContent({
    localContentEntries: [
      {
        name: '已有条目',
        content: '已有正文',
        route: 'main',
        enabled: true,
      },
    ],
    worldbookEntries: ['[WB]不存在的老世界书'],
  });

  assert.equal(migrationResult.localContentEntries.length, 1);
  assert.equal(migrationResult.localContentEntries[0]?.name, '已有条目');
  assert.deepEqual(migrationResult.warnings, [
    {
      code: 'legacy_worldbook_entries_unresolved',
      entryNames: ['[WB]不存在的老世界书'],
    },
  ]);
}

function createStandaloneTurnInput(overrides: Partial<StandaloneLocalTurnInput> = {}): StandaloneLocalTurnInput {
  return {
    mainApis: [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://example.com/v1',
        key: 'test-key',
        model: 'test-model',
        source: 'openai_compatible',
      },
    ],
    assistantApis: [],
    statData: createRenderContext().statData as StandaloneLocalTurnInput['statData'],
    messages: [createMessage()],
    latestUserMessage: createMessage(),
    worldDifficulty: '最简单',
    localContentEnabledMap: {
      'main-api-prompt': true,
      'current-stat-snapshot': true,
      'plot-world-difficulty': true,
      'variable-update-format': true,
      'variable-update-rules': true,
    },
    localContentBuiltinRouteOverrides: getStandaloneLocalContentBuiltinRouteOverrides(),
    selectedPreset: null,
    ...overrides,
  };
}

function collectPromptMessagesByRole(
  prompt: { messages: Array<{ role: string; content: string }> },
  role: string,
): string[] {
  return prompt.messages.filter(message => message.role === role).map(message => message.content);
}

/**
 * 发送栏两个附注框的分流：正文要求只进正文链、变量要求只进变量链，
 * 空白不发，也不写进消息记录（不会变成下一轮的历史）。
 */
async function testSendBarApiNotesRouteToTheirOwnChains(): Promise<void> {
  // 本轮输入带一句独有的话：历史里那条是通用测试文字，按文字找只会命中末尾这条
  const latestUserMessage = createMessage({
    message_id: 2,
    raw_content: '本轮独有的玩家输入',
    content_text: '本轮独有的玩家输入',
    formatted: '本轮独有的玩家输入',
  });
  const baseInput = createStandaloneTurnInput({ latestUserMessage });
  const mainNote = '这段写冷一点，别替我做决定';
  const variableNote = '这轮重点盯好感度和时间';

  // 两条都写：各进各的链，互不串台
  const mainPrompt = buildMainTurnPrompt({ ...baseInput, mainApiNote: mainNote, variableApiNote: variableNote });
  const mainMessages = mainPrompt.messages;
  const lastMain = mainMessages[mainMessages.length - 1];
  assert.equal(lastMain?.role, 'user');
  assert.ok(lastMain?.content.includes(mainNote), '正文链末尾应带正文附加要求');
  assert.ok(!mainMessages.some(message => message.content.includes(variableNote)), '变量要求不得进正文链');

  // 附注单独成条，且是整条链的最后一条：排在玩家输入与所有预设规则之后，
  // 这样它盖得过前面的格式规则，不会被后面的内容冲淡。
  const latestUserIndex = mainMessages.findIndex(
    message => message.role === 'user' && message.content === latestUserMessage.content_text,
  );
  assert.ok(latestUserIndex >= 0, '正文链里应能找到本轮玩家输入');
  assert.ok(latestUserIndex < mainMessages.length - 1, '附注必须排在本轮玩家输入之后');
  assert.ok(lastMain?.content.includes('[玩家附加要求]'), '附注应带标题、单独成条');

  const secondPass = buildVariableUpdateSecondPassPrompt({
    statData: baseInput.statData,
    latestUserMessage: baseInput.latestUserMessage,
    assistantContentText: '测试正文',
    messages: baseInput.messages,
    worldDifficulty: baseInput.worldDifficulty,
    localContentEnabledMap: baseInput.localContentEnabledMap,
    variableApiNote: variableNote,
  });
  const metaSystem = secondPass.messages.find(message => message.role === 'system');
  assert.ok(metaSystem?.content.includes(variableNote), '变量要求应进变量链的元指令');
  assert.ok(!secondPass.messages.some(message => message.content.includes(mainNote)), '正文要求不得进变量链');
  // 元指令的硬性要求仍在附注之后，格式约束没被挤掉
  assert.ok(metaSystem?.content.indexOf(variableNote) < metaSystem?.content.indexOf('硬性要求'));

  // 空白＝不发：两个链都回到原样
  const blankMain = buildMainTurnPrompt({ ...baseInput, mainApiNote: '   ' });
  const blankSecondPass = buildVariableUpdateSecondPassPrompt({
    statData: baseInput.statData,
    latestUserMessage: baseInput.latestUserMessage,
    assistantContentText: '测试正文',
    messages: baseInput.messages,
    worldDifficulty: baseInput.worldDifficulty,
    localContentEnabledMap: baseInput.localContentEnabledMap,
    variableApiNote: '  ',
  });
  const plainMain = buildMainTurnPrompt(baseInput);
  assert.equal(blankMain.messages.length, plainMain.messages.length, '空白附注不得多出一段');
  assert.ok(
    !blankSecondPass.messages.some(message => message.content.includes('[玩家附加要求]')),
    '空白变量要求不得留下标题',
  );

  // 链路视图：写了才多出「正文附加要求」一段，且排在最后
  const viewWithout = inspectStandaloneMainChainView();
  const viewWith = inspectStandaloneMainChainView({ mainApiNote: mainNote });
  assert.ok(!viewWithout.entries.some(entry => entry.key === 'main_api_note'));
  const noteEntry = viewWith.entries.find(entry => entry.key === 'main_api_note');
  assert.ok(noteEntry, '写了正文要求时链路视图应多出一段');
  assert.equal(noteEntry.orderIndex, viewWith.entries.length - 1);
  assert.equal(noteEntry.role, 'user');

  // 不残留：附注不进消息记录，下一轮的最近历史里不会出现它
  const nextTurn = buildMainTurnPrompt({
    ...baseInput,
    messages: [...baseInput.messages, baseInput.latestUserMessage],
    mainApiNote: '',
  });
  assert.ok(
    !nextTurn.messages.some(message => message.content.includes('[玩家附加要求]')),
    '下一轮历史里不得残留上一轮的附注',
  );
}

/**
 * 附注存进玩家楼层后的三层保证：
 * 1) 存档校验不丢键、读回来内容不变；全空不写键；旧存档没这个键也能读；
 * 2) 发送后发送栏两个框全清并折叠；
 * 3) 清空之后请求里仍带着附注 —— 证明链路是从楼层取的，不是从发送栏取的。
 */
async function testApiNotesLiveOnUserMessageAndSurviveArchiveRoundTrip(): Promise<void> {
  // ---- 1) 存档校验 ----
  const baseRecord = {
    message_id: 7,
    role: 'user' as const,
    raw_content: '走进酒馆',
    content_text: '走进酒馆',
    formatted: '走进酒馆',
    stat_data_snapshot: undefined,
    variable_update_base_snapshot: undefined,
    debug_trace: undefined,
  };
  const withNotes = StandaloneRuntimeMessageRecordSchema.parse({
    ...baseRecord,
    api_notes: { mainApiNote: '正文写冷一点', variableApiNote: '盯好感度' },
  });
  assert.deepEqual(
    withNotes.api_notes,
    { mainApiNote: '正文写冷一点', variableApiNote: '盯好感度' },
    '校验不得丢掉附注',
  );

  const legacy = StandaloneRuntimeMessageRecordSchema.parse(baseRecord);
  assert.equal(legacy.api_notes, undefined, '旧存档没有这个键，读出来应是没有附注');

  const emptied = StandaloneRuntimeMessageRecordSchema.parse({ ...baseRecord, api_notes: undefined });
  assert.equal(emptied.api_notes, undefined, '附注全删后应保持为空');

  // 整份消息列表过一遍校验再序列化，附注仍在（落盘走的就是这条路）
  const roundTripped = JSON.parse(
    JSON.stringify(
      StandaloneRuntimeMessagesSchema.parse({
        session_id: 's-api-notes',
        next_message_id: 8,
        records: [withNotes, legacy],
      }),
    ),
  );
  assert.deepEqual(roundTripped.records[0].api_notes, {
    mainApiNote: '正文写冷一点',
    variableApiNote: '盯好感度',
  });
  assert.equal(roundTripped.records[1].api_notes, undefined);

  // ---- 2) + 3) 发送流程 ----
  resetStandaloneTestEnvironment();
  const mainNote = '这段只给正文';
  const variableNote = '这段只给变量';
  const mainRequests: any[] = [];
  const variableRequests: any[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (url: any, init?: any) => {
    let body: any = {};
    try {
      body = JSON.parse(String(init?.body ?? '{}'));
    } catch {
      body = {};
    }
    const messages: Array<{ role?: string; content?: string }> = Array.isArray(body.messages) ? body.messages : [];
    const isVariableUpdate = isStandaloneVariableUpdateRequest(body);
    (isVariableUpdate ? variableRequests : mainRequests).push(messages);

    if (isVariableUpdate) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content: '<UpdateVariable><Analysis>ok</Analysis><JSONPatch>[]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          { message: { content: '<contenttext>正文已到达</contenttext><action_options>1. 继续</action_options>' } },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actionInputStore = useActionInputStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-api-notes.example.com/v1/chat/completions',
      key: 'main-api-notes-key',
      model: 'main-api-notes-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-api-notes.example.com/v1/chat/completions',
        key: 'assistant-api-notes-key',
        model: 'assistant-api-notes-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    actionInputStore.mainApiNote = mainNote;
    actionInputStore.variableApiNote = variableNote;
    actionInputStore.showMainApiNote = true;
    actionInputStore.showVariableApiNote = false;

    const sent = await actions.sendStandaloneUserMessage('测试附注存进楼层', 'api_notes_test');
    assert.equal(sent, true, '发送应成功');

    // 发送栏：两个框全清并折叠
    assert.equal(actionInputStore.mainApiNote, '', '发送后正文框应清空');
    assert.equal(actionInputStore.variableApiNote, '', '发送后变量框应清空');
    assert.equal(actionInputStore.showMainApiNote, false, '发送后正文框应折叠');
    assert.equal(actionInputStore.showVariableApiNote, false, '发送后变量框应折叠');

    // 楼层：附注存在玩家楼层上
    const userMessage = messagesStore.messages.find(message => message.role === 'user');
    assert.ok(userMessage, '应有玩家楼层');
    assert.deepEqual(
      userMessage?.api_notes,
      { mainApiNote: mainNote, variableApiNote: variableNote },
      '附注应存进玩家楼层',
    );

    // 请求：发送栏已清空，但两条链各自仍带着自己的附注（= 从楼层取的）
    assert.ok(mainRequests.length > 0, '应发出正文请求');
    const mainJoined = mainRequests
      .flat()
      .map(item => item.content ?? '')
      .join('\n');
    assert.ok(mainJoined.includes(mainNote), '正文请求应带正文附注');
    assert.ok(!mainJoined.includes(variableNote), '正文请求不得带变量附注');

    assert.ok(variableRequests.length > 0, '应发出变量更新请求');
    const variableJoined = variableRequests
      .flat()
      .map(item => item.content ?? '')
      .join('\n');
    assert.ok(variableJoined.includes(variableNote), '变量请求应带变量附注');
    assert.ok(!variableJoined.includes(mainNote), '变量请求不得带正文附注');
  } finally {
    globalThis.fetch = originalFetch;
  }

  // ---- 没写附注的楼层不写这个键 ----
  const emptyNotes = normalizeMessageApiNotes({ mainApiNote: '   ', variableApiNote: '' });
  assert.equal(emptyNotes, undefined, '两条都空应返回 undefined');
  const oneNote = normalizeMessageApiNotes({ mainApiNote: ' 只有正文 ', variableApiNote: '  ' });
  assert.deepEqual(oneNote, { mainApiNote: '只有正文' }, '应去掉首尾空白、只留有内容的那条');
}

async function testRemovedVariableUpdateThoughtTemplateStaysOutOfManifestAndPrompts(): Promise<void> {
  const manifest = getStandaloneLocalContentManifest();
  assert.equal(
    manifest.some(entry => entry.id === 'variable-update-thought-template'),
    false,
  );
  assert.equal(
    manifest.some(entry => entry.title === '变量更新思路参考'),
    false,
  );

  const input = createStandaloneTurnInput({
    localContentEnabledMap: {
      ...createStandaloneTurnInput().localContentEnabledMap,
      'variable-update-thought-template': true,
    },
  });

  const mainPrompt = buildMainTurnPrompt(input);
  const secondPassPrompt = buildVariableUpdateSecondPassPrompt({
    statData: input.statData,
    latestUserMessage: input.latestUserMessage,
    assistantContentText: '测试正文',
    messages: input.messages,
    worldDifficulty: input.worldDifficulty,
    localContentEnabledMap: input.localContentEnabledMap,
    selectedPreset: input.selectedPreset,
  });
  const secondPassCombined = secondPassPrompt.messages.map(message => message.content).join('\n\n');

  const mainPromptCombined = mainPrompt.messages.map(message => message.content).join('\n\n');

  assert.ok(!mainPromptCombined.includes('变量更新思路参考'));
  assert.ok(!mainPromptCombined.includes('[本地内容:变量更新思路参考]'));
  assert.ok(!secondPassCombined.includes('变量更新思路参考'));
  assert.ok(!secondPassCombined.includes('[本地内容:变量更新思路参考]'));
}

function createArchivePreset(overrides: Partial<PresetConfig> = {}): PresetConfig {
  return {
    id: 'archive-preset',
    name: '本地存档测试预设',
    icon: '💾',
    category: '测试分类',
    tags: ['archive'],
    description: '验证 standalone 存档保存与恢复。',
    config: getStandaloneTestSchema().parse({}) as PresetConfig['config'],
    localContentEntries: [
      {
        name: '[WB]存档测试条目',
        content: '来自存档预设的本地条目',
        kind: 'worldbook',
        route: 'main',
        enabled: true,
      },
    ],
    ...overrides,
  };
}

function createArchiveStatData(playerName: string) {
  const statData = getStandaloneTestSchema().parse({}) as StandaloneLocalTurnInput['statData'];
  statData.玩家.姓名 = playerName;
  statData.世界.空间定位.当前位置 = `${playerName}的基地`;
  statData.世界.时间系统.当前时间 = `${playerName}时间`;
  return statData;
}

function createAssistantReply(contentText: string, playerName: string): string {
  return [
    `<contenttext>${contentText}</contenttext>`,
    '<summary>阶段总结</summary>',
    '<UpdateVariable><Analysis>test-analysis</Analysis><JSONPatch>[]</JSONPatch></UpdateVariable>',
    `<StatusBlock>{"玩家":{"姓名":"${playerName}"}}</StatusBlock>`,
    '<action_options>1. 测试动作</action_options>',
  ].join('');
}

function readStoredArchivePayload(archiveId: string): StandaloneArchiveFile {
  const stored = localStorage.getItem(`${STANDALONE_ARCHIVE_STORAGE_KEY_PREFIX}${archiveId}`);
  assert.ok(stored, `expected standalone archive payload for ${archiveId}`);
  return JSON.parse(stored) as StandaloneArchiveFile;
}

async function seedStandaloneArchiveScenario(input: {
  playerName: string;
  sendFullPreset: boolean;
  presetName?: string;
}) {
  resetStandaloneTestEnvironment();

  const statData = createArchiveStatData(input.playerName);
  const selectedPreset = createArchivePreset({
    id: `${input.playerName}-preset`,
    name: input.presetName ?? `${input.playerName}预设`,
    config: statData as PresetConfig['config'],
  });
  const standaloneLocalContent = resolveStoredStandaloneLocalContentSettings({
    storedSettings: {
      enabledAssets: {
        'main-api-prompt': true,
        'plot-online-mode': true,
      },
    },
    imagePromptEnabled: true,
    onlineModeEnabled: true,
  });

  const settingsStore = useSettingsStore();
  const setupStore = useSetupStore();
  const messagesStore = useMessagesStore();

  setupStore.selectedPreset = selectedPreset;
  Object.assign(setupStore.config, statData);
  settingsStore.standaloneLocalContent = standaloneLocalContent;
  settingsStore.mainApi = {
    ...settingsStore.mainApi,
    ...createDefaultApiConfig(),
    apiurl: 'https://main-archive.example.com/v1/chat/completions',
    key: 'main-archive-key',
    model: 'main-archive-model',
    source: 'openai_compatible',
  };
  settingsStore.assistantApis = [
    {
      ...createDefaultApiConfig(),
      apiurl: 'https://assistant-archive.example.com/v1/chat/completions',
      key: 'assistant-archive-key',
      model: 'assistant-archive-model',
      source: 'openai_compatible',
    },
  ];

  ensureStandaloneRuntimeBootstrap(statData, {
    preset: selectedPreset,
    standaloneLocalContent,
    sendFullPreset: true,
  });
  syncStandaloneRuntimeSessionStatData(statData, {
    preset: selectedPreset,
    standaloneLocalContent,
    sendFullPreset: true,
  });

  messagesStore.appendStandaloneMessage({
    role: 'user',
    raw_content: `${input.playerName}的开局输入`,
    content_text: `${input.playerName}的开局输入`,
    formatted: `${input.playerName}的开局输入`,
    action_options: [],
    stat_data_snapshot: statData,
  });
  messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: `<contenttext>${input.playerName}的第一段剧情</contenttext>`,
    content_text: `${input.playerName}的第一段剧情`,
    formatted: `${input.playerName}的第一段剧情`,
    action_options: ['继续调查', '立刻休息'],
    summary_content: `${input.playerName}的剧情总结`,
    stat_data_snapshot: statData,
  });

  await nextTick();

  return {
    statData,
    selectedPreset,
    standaloneLocalContent,
    settingsStore,
    setupStore,
    messagesStore,
  };
}

async function testSaveStandaloneArchiveSnapshotPersistsIndexAndPayload(): Promise<void> {
  const { setupStore } = await seedStandaloneArchiveScenario({
    playerName: '存档保存测试',
    sendFullPreset: true,
  });

  const entry = await saveStandaloneArchiveSnapshot();
  const archives = listStandaloneArchives();
  const payload = readStoredArchivePayload(entry.id);

  assert.equal(archives.length, 1);
  assert.equal(archives[0]?.id, entry.id);
  assert.equal(entry.presetName, setupStore.selectedPreset?.name ?? '');
  assert.equal(entry.messageCount, 2);
  assert.equal(payload.archiveId, entry.id);
  assert.equal(payload.version, '3.0.0');
  assert.equal(payload.currentChatId, payload.session.id);
  assert.deepEqual(payload.currentMessageIds, [0, 1]);
  assert.equal(payload.floorSnapshots.length, 2);
  assert.deepEqual(
    payload.floorSnapshots.map(snapshot => snapshot.message_id),
    payload.currentMessageIds,
  );
  assert.equal(payload.floorSnapshots[1]?.content_text, '存档保存测试的第一段剧情');
  assert.equal(payload.floorSnapshots[1]?.stat_data_snapshot?.玩家?.姓名, '存档保存测试');
  assert.equal(payload.currentVariableSnapshot.玩家.姓名, '存档保存测试');
  assert.equal(payload.selectedPreset?.id, setupStore.selectedPreset?.id ?? '');
  assert.equal(payload.sendFullPreset, true);
  assert.equal(payload.standaloneLocalContent?.enabledAssets['plot-online-mode'], true);
  assert.equal(payload.session.stat_data.玩家.姓名, '存档保存测试');
  assert.match(entry.summary, /存档保存测试/);
}

async function testRestoreStandaloneArchiveRestoresRuntimeAndStores(): Promise<void> {
  const seeded = await seedStandaloneArchiveScenario({
    playerName: '恢复前角色',
    sendFullPreset: true,
    presetName: '恢复前预设',
  });
  const savedEntry = await saveStandaloneArchiveSnapshot();

  seeded.setupStore.selectedPreset = createArchivePreset({
    id: 'mutated-preset',
    name: '被覆盖的预设',
    config: createArchiveStatData('被覆盖角色') as PresetConfig['config'],
  });
  seeded.settingsStore.standaloneLocalContent = {
    enabledAssets: {
      'main-api-prompt': false,
      'plot-online-mode': false,
    },
  };
  seeded.settingsStore.mainApi = {
    ...seeded.settingsStore.mainApi,
  };
  seeded.messagesStore.clearMessages();

  const mutatedStatData = createArchiveStatData('被覆盖角色');
  ensureStandaloneRuntimeBootstrap(mutatedStatData, {
    preset: seeded.setupStore.selectedPreset,
    standaloneLocalContent: seeded.settingsStore.standaloneLocalContent,
    sendFullPreset: true,
  });
  syncStandaloneRuntimeSessionStatData(mutatedStatData, {
    preset: seeded.setupStore.selectedPreset,
    standaloneLocalContent: seeded.settingsStore.standaloneLocalContent,
    sendFullPreset: true,
  });

  const restoreOutcome = await restoreStandaloneArchiveById(savedEntry.id);
  await flushScheduledUiEffects();

  const restoredSession = loadStandaloneRuntimeSession();
  const restoredMessages = loadStandaloneRuntimeMessages();

  assert.ok(restoredSession);
  assert.ok(restoredMessages);
  assert.deepEqual(restoreOutcome, {
    archiveId: savedEntry.id,
    resumedImmediately: true,
    requiresSettingsResume: false,
  });
  assert.equal(reloadCallCount, 0);
  assert.equal(seeded.setupStore.selectedPreset?.name, '恢复前预设');
  assert.equal(seeded.settingsStore.standaloneLocalContent.enabledAssets['plot-online-mode'], false);
  assert.equal('variable-update-thought-template' in seeded.settingsStore.standaloneLocalContent.enabledAssets, false);
  assert.equal(restoredSession.stat_data.玩家.姓名, '恢复前角色');
  assert.equal(loadStandaloneStatData().玩家.姓名, '恢复前角色');
  assert.equal(seeded.setupStore.config.玩家.姓名, '恢复前角色');
  assert.equal(restoredMessages.records.length, 2);
  assert.equal(restoredMessages.records[1]?.content_text, '恢复前角色的第一段剧情');
  assert.equal(seeded.messagesStore.messages.length, 2);
  assert.equal(seeded.messagesStore.messages[1]?.content_text, '恢复前角色的第一段剧情');
}

async function testImportStandaloneArchiveFileWritesListAndRestoresState(): Promise<void> {
  await seedStandaloneArchiveScenario({
    playerName: '导入来源角色',
    sendFullPreset: true,
    presetName: '导入来源预设',
  });
  const savedEntry = await saveStandaloneArchiveSnapshot();
  const exportedPayload = readStoredArchivePayload(savedEntry.id);

  resetStandaloneTestEnvironment();
  const settingsStore = useSettingsStore();
  const setupStore = useSetupStore();
  const messagesStore = useMessagesStore();

  settingsStore.mainApi = {
    ...createDefaultApiConfig(),
    apiurl: 'https://main-import.example.com/v1/chat/completions',
    key: 'main-import-key',
    model: 'main-import-model',
    source: 'openai_compatible',
  };
  settingsStore.assistantApis = [
    {
      ...createDefaultApiConfig(),
      apiurl: 'https://assistant-import.example.com/v1/chat/completions',
      key: 'assistant-import-key',
      model: 'assistant-import-model',
      source: 'openai_compatible',
    },
  ];

  const importFile = new File([JSON.stringify(exportedPayload)], 'standalone-archive.json', {
    type: 'application/json',
  });
  const restoreOutcome = await importArchiveFile(importFile);
  await flushScheduledUiEffects();

  const archives = listStandaloneArchives();
  const restoredSession = loadStandaloneRuntimeSession();

  assert.equal(archives.length, 1);
  assert.equal(archives[0]?.id, exportedPayload.archiveId);
  assert.equal(exportedPayload.currentChatId, exportedPayload.session.id);
  assert.deepEqual(exportedPayload.currentMessageIds, [0, 1]);
  assert.deepEqual(restoreOutcome, {
    archiveId: exportedPayload.archiveId,
    resumedImmediately: true,
    requiresSettingsResume: false,
  });
  assert.equal(reloadCallCount, 0);
  assert.ok(restoredSession);
  assert.equal(restoredSession.stat_data.玩家.姓名, '导入来源角色');
  assert.equal(setupStore.selectedPreset?.name, '导入来源预设');
  assert.equal(setupStore.config.玩家.姓名, '导入来源角色');
  assert.equal('variable-update-thought-template' in settingsStore.standaloneLocalContent.enabledAssets, false);
  assert.equal(messagesStore.messages.length, 2);
  assert.equal(messagesStore.messages[1]?.content_text, '导入来源角色的第一段剧情');
}

async function testSetupStoreRestoreRehydratesStoredBuiltInPreset(): Promise<void> {
  resetStandaloneTestEnvironment();

  // 先把会话造出来并落盘，再往「这个会话作用域」下写预设记忆。
  // 少了会话这一步，读取路径拿不到键、直接返回 null（产品是有意这么设计的：
  // 选预设发生在点「开始游戏」之前，那时还没会话，写了也会落到兜底作用域）。
  const session = createSeededStandaloneRuntimeSession({});
  persistStandaloneRuntimeSession(session);

  localStorage.setItem(
    `${STANDALONE_SELECTED_PRESET_STORAGE_KEY_PREFIX}:${session.id}`,
    JSON.stringify({
      id: 'china-1990s-family',
      name: '温馨小屋',
      icon: '🏠',
      category: '测试',
      tags: ['内置'],
      description: '验证本地记忆恢复时补回 WB。',
      config: getStandaloneTestSchema().parse({}),
    } satisfies PresetConfig),
  );

  const setupStore = useSetupStore();

  assert.equal(setupStore.selectedPreset?.id, 'china-1990s-family');
  assert.ok(setupStore.selectedPreset?.localContentEntries?.some(entry => entry.name === '[WB]1990·温馨小屋'));
}

async function testSetupStoreImportPresetRehydratesRegisteredWorldbooks(): Promise<void> {
  resetStandaloneTestEnvironment();
  const setupStore = useSetupStore();
  const importedPresetFile = new File(
    [
      JSON.stringify({
        id: 'future-imported-preset',
        name: '导入未来预设',
        icon: '📥',
        category: '测试',
        tags: ['导入'],
        description: '验证导入预设时补回 metadata 世界书。',
        config: getStandaloneTestSchema().parse({}),
        registeredWorldbookNames: ['[WB]乐吧欢乐公寓'],
      }),
    ],
    'imported-preset.json',
    { type: 'application/json' },
  );

  const imported = await setupStore.importPreset(importedPresetFile);

  assert.equal(imported, true);
  assert.equal(setupStore.selectedPreset?.id, 'future-imported-preset');
  assert.deepEqual(setupStore.selectedPreset?.registeredWorldbookNames, ['[WB]乐吧欢乐公寓']);
  assert.ok(setupStore.selectedPreset?.localContentEntries?.some(entry => entry.name === '[WB]乐吧欢乐公寓'));
}

async function testSetupStoreAiGeneratedPresetRehydratesRegisteredWorldbooks(): Promise<void> {
  resetStandaloneTestEnvironment();
  const setupStore = useSetupStore();
  const applied = await setupStore.applyAiGeneratedConfig(
    JSON.stringify({
      id: 'ai-generated-future-preset',
      name: 'AI 生成未来预设',
      icon: '🤖',
      category: '测试',
      tags: ['AI'],
      description: '验证 AI 生成预设时补回 metadata 世界书。',
      config: getStandaloneTestSchema().parse({}),
      registeredWorldbookNames: ['[WB]火星采矿站人机共居'],
    }),
  );

  assert.equal(applied, true);
  assert.equal(setupStore.selectedPreset?.id, 'ai-generated-future-preset');
  assert.deepEqual(setupStore.selectedPreset?.registeredWorldbookNames, ['[WB]火星采矿站人机共居']);
  assert.ok(setupStore.selectedPreset?.localContentEntries?.some(entry => entry.name === '[WB]火星采矿站人机共居'));
}

async function testArchiveRestoreRehydratesRegisteredWorldbooksForStoredPreset(): Promise<void> {
  resetStandaloneTestEnvironment();
  const settingsStore = useSettingsStore();
  const setupStore = useSetupStore();
  const messagesStore = useMessagesStore();
  const statData = createArchiveStatData('归档恢复角色');

  settingsStore.mainApi = {
    ...settingsStore.mainApi,
    ...createDefaultApiConfig(),
    apiurl: 'https://archive-restore.example.com/v1/chat/completions',
    key: 'archive-restore-key',
    model: 'archive-restore-model',
    source: 'openai_compatible',
  };
  settingsStore.assistantApis = [
    {
      ...createDefaultApiConfig(),
      apiurl: 'https://archive-restore-assistant.example.com/v1/chat/completions',
      key: 'archive-restore-assistant-key',
      model: 'archive-restore-assistant-model',
      source: 'openai_compatible',
    },
  ];

  setupStore.selectedPreset = {
    id: 'gaokao-simulator',
    name: '百日誓师!高考!',
    icon: '📚',
    category: '测试',
    tags: ['归档'],
    description: '验证归档恢复时补回内置 WB。',
    config: statData as PresetConfig['config'],
  };
  Object.assign(setupStore.config, statData);

  ensureStandaloneRuntimeBootstrap(statData, {
    preset: setupStore.selectedPreset,
    standaloneLocalContent: settingsStore.standaloneLocalContent,
    sendFullPreset: true,
  });
  syncStandaloneRuntimeSessionStatData(statData, {
    preset: setupStore.selectedPreset,
    standaloneLocalContent: settingsStore.standaloneLocalContent,
    sendFullPreset: true,
  });

  messagesStore.appendStandaloneMessage({
    role: 'user',
    raw_content: '归档恢复输入',
    content_text: '归档恢复输入',
    formatted: '归档恢复输入',
    action_options: [],
    stat_data_snapshot: statData,
  });
  messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: '<contenttext>归档恢复正文</contenttext>',
    content_text: '归档恢复正文',
    formatted: '归档恢复正文',
    action_options: [],
    stat_data_snapshot: statData,
  });
  await nextTick();

  const savedEntry = await saveStandaloneArchiveSnapshot();

  setupStore.selectedPreset = null;
  messagesStore.clearMessages();

  await restoreStandaloneArchiveById(savedEntry.id);
  await flushScheduledUiEffects();

  assert.equal(setupStore.selectedPreset?.id, 'gaokao-simulator');
  assert.ok(setupStore.selectedPreset?.localContentEntries?.some(entry => entry.name === '[WB]高考模拟器'));
}

async function testRestoreStandaloneArchiveRequiresApiSetupBeforeResumingOnCleanBrowser(): Promise<void> {
  const seeded = await seedStandaloneArchiveScenario({
    playerName: '待补接口角色',
    sendFullPreset: true,
    presetName: '待补接口预设',
  });
  const savedEntry = await saveStandaloneArchiveSnapshot();
  const payload = readStoredArchivePayload(savedEntry.id);

  resetStandaloneTestEnvironment();
  localStorage.setItem(`th1980s:standalone-archive:${savedEntry.id}`, JSON.stringify(payload));

  const setupStore = useSetupStore();
  const messagesStore = useMessagesStore();

  const restoreOutcome = await restoreStandaloneArchiveById(savedEntry.id);
  await flushScheduledUiEffects();

  const pendingResume = loadPendingStandaloneArchiveResume();
  const restoredSession = loadStandaloneRuntimeSession();

  assert.ok(pendingResume);
  assert.equal(pendingResume?.archiveId, savedEntry.id);
  assert.equal(setupStore.currentPage, 'settings');
  assert.ok(restoredSession);
  assert.equal(restoredSession?.stat_data.玩家.姓名, '待补接口角色');
  assert.equal(messagesStore.messages.length, 2);
  assert.equal(messagesStore.messages[1]?.content_text, '待补接口角色的第一段剧情');
  assert.deepEqual(restoreOutcome, {
    archiveId: savedEntry.id,
    resumedImmediately: false,
    requiresSettingsResume: true,
  });
  assert.equal(reloadCallCount, 0);

  void seeded;
}

async function testImportStandaloneArchiveRequiresApiSetupBeforeResumingOnCleanBrowser(): Promise<void> {
  await seedStandaloneArchiveScenario({
    playerName: '导入待补接口角色',
    sendFullPreset: true,
    presetName: '导入待补接口预设',
  });
  const savedEntry = await saveStandaloneArchiveSnapshot();
  const exportedPayload = readStoredArchivePayload(savedEntry.id);

  resetStandaloneTestEnvironment();
  const setupStore = useSetupStore();
  const messagesStore = useMessagesStore();

  const importFile = new File([JSON.stringify(exportedPayload)], 'standalone-archive-clean-browser.json', {
    type: 'application/json',
  });
  const restoreOutcome = await importArchiveFile(importFile);
  await flushScheduledUiEffects();

  const pendingResume = loadPendingStandaloneArchiveResume();
  const restoredSession = loadStandaloneRuntimeSession();

  assert.ok(pendingResume);
  assert.equal(pendingResume?.archiveId, exportedPayload.archiveId);
  assert.equal(exportedPayload.currentChatId, exportedPayload.session.id);
  assert.deepEqual(exportedPayload.currentMessageIds, [0, 1]);
  assert.equal(setupStore.currentPage, 'settings');
  assert.ok(restoredSession);
  assert.equal(restoredSession?.stat_data.玩家.姓名, '导入待补接口角色');
  assert.equal(messagesStore.messages.length, 2);
  assert.equal(messagesStore.messages[1]?.content_text, '导入待补接口角色的第一段剧情');
  assert.deepEqual(restoreOutcome, {
    archiveId: exportedPayload.archiveId,
    resumedImmediately: false,
    requiresSettingsResume: true,
  });
  assert.equal(reloadCallCount, 0);
}

function testPendingArchiveResumeStateRoundTrip(): void {
  resetStandaloneTestEnvironment();

  localStorage.setItem(
    'th1980s:standalone-archive-pending-resume',
    JSON.stringify({ archiveId: 'pending-archive-id', restoredAt: '2026-04-07T00:00:00.000Z' }),
  );

  const pendingResume = loadPendingStandaloneArchiveResume();
  assert.ok(pendingResume);
  assert.equal(pendingResume?.archiveId, 'pending-archive-id');

  clearPendingStandaloneArchiveResume();
  assert.equal(loadPendingStandaloneArchiveResume(), null);
}

async function testImportStandaloneArchiveRejectsOldArchiveVersion(): Promise<void> {
  resetStandaloneTestEnvironment();

  const legacyArchivePayload = {
    version: '2.1.0',
    mode: 'standalone-runtime',
    archiveId: 'legacy-archive-id',
    createdAt: '2026-04-08T00:00:00.000Z',
    summary: '旧版存档',
    sourceChatId: 'legacy-chat-id',
    sourceMessageId: 1,
    session: createSeededStandaloneRuntimeSession(createArchiveStatData('旧版角色')),
    messages: {
      session_id: 'legacy-chat-id',
      next_message_id: 2,
      records: [],
    },
    selectedPreset: null,
    standaloneLocalContent: {
      enabledAssets: {},
    },
    sendFullPreset: true,
  } satisfies Record<string, unknown>;

  const importFile = new File([JSON.stringify(legacyArchivePayload)], 'legacy-standalone-archive.json', {
    type: 'application/json',
  });

  await assert.rejects(importArchiveFile(importFile), /当前仅支持导入这套完整快照归档文件，不支持旧版存档文件/);
  assert.equal(listStandaloneArchives().length, 0);
}

async function testHealStandaloneArchiveIndexRemovesDanglingEntries(): Promise<void> {
  await seedStandaloneArchiveScenario({ playerName: '自检角色', sendFullPreset: true });
  const savedEntry = await saveStandaloneArchiveSnapshot();
  assert.equal(listStandaloneArchives().length, 1);

  // 造出「目录里有、正文没了」：正文被删掉，目录那行还在。
  localStorage.removeItem(`${STANDALONE_ARCHIVE_STORAGE_KEY_PREFIX}${savedEntry.id}`);

  await healStandaloneArchiveIndex();

  assert.equal(listStandaloneArchives().length, 0, '指向不存在正文的目录项应被移除');
}

async function testHealStandaloneArchiveIndexRecoversOrphanPayloads(): Promise<void> {
  await seedStandaloneArchiveScenario({ playerName: '孤儿角色', sendFullPreset: true });
  const savedEntry = await saveStandaloneArchiveSnapshot();
  const payload = readStoredArchivePayload(savedEntry.id);

  // 造出「正文在、目录里没有」：目录被清空，正文还留在盘上。
  localStorage.setItem(STANDALONE_ARCHIVE_INDEX_STORAGE_KEY, JSON.stringify([]));
  assert.equal(listStandaloneArchives().length, 0);

  await healStandaloneArchiveIndex();

  const healed = listStandaloneArchives();
  assert.equal(healed.length, 1, '孤儿正文应被捞回列表，而不是删掉');
  assert.equal(healed[0]?.id, payload.archiveId);
}

async function testHealStandaloneArchiveIndexLeavesConsistentStateUntouched(): Promise<void> {
  await seedStandaloneArchiveScenario({ playerName: '正常角色', sendFullPreset: true });
  await saveStandaloneArchiveSnapshot();
  const indexBefore = localStorage.getItem(STANDALONE_ARCHIVE_INDEX_STORAGE_KEY);

  await healStandaloneArchiveIndex();

  assert.equal(
    localStorage.getItem(STANDALONE_ARCHIVE_INDEX_STORAGE_KEY),
    indexBefore,
    '目录与正文一致时，自检不应改写目录',
  );
  assert.equal(listStandaloneArchives().length, 1);
}

async function testVariableUpdateFormatPromptBlockAlwaysPresentInFixedMode(): Promise<void> {
  const enabledInput = createStandaloneTurnInput();
  const enabledMainPrompt = buildMainTurnPrompt(enabledInput);
  const enabledSecondPassPrompt = buildVariableUpdateSecondPassPrompt({
    statData: enabledInput.statData,
    latestUserMessage: enabledInput.latestUserMessage,
    assistantContentText: '测试正文',
    messages: enabledInput.messages,
    worldDifficulty: enabledInput.worldDifficulty,
    localContentEnabledMap: enabledInput.localContentEnabledMap,
    localContentBuiltinRouteOverrides: enabledInput.localContentBuiltinRouteOverrides,
    selectedPreset: enabledInput.selectedPreset,
  });

  const enabledMainPromptCombined = enabledMainPrompt.messages.map(message => message.content).join('\n\n');

  assert.equal((enabledMainPromptCombined.match(/\[本地内容:变量输出格式\]/g) ?? []).length, 0);
  assert.equal(enabledSecondPassPrompt.messages[0]?.role, 'user');
  assert.ok(enabledSecondPassPrompt.messages[0]?.content.includes('[当前变量快照 stat_data]'));
  assert.equal(enabledSecondPassPrompt.messages[1]?.role, 'assistant');
  assert.equal(enabledSecondPassPrompt.messages[1]?.content, '测试正文');
  assert.equal(enabledSecondPassPrompt.messages[2]?.role, 'user');
  assert.equal(enabledSecondPassPrompt.messages[2]?.content, enabledInput.latestUserMessage.content_text);
  assert.equal(enabledSecondPassPrompt.messages[3]?.role, 'system');
  assert.ok(enabledSecondPassPrompt.messages[3]?.content.includes('[Meta.System]'));
  assert.equal(enabledSecondPassPrompt.messages[4]?.role, 'user');
  assert.ok(enabledSecondPassPrompt.messages[4]?.content.includes('[本地内容:变量输出格式]'));
  assert.ok(enabledSecondPassPrompt.messages[4]?.content.includes('[本地内容:变量更新规则]'));
}

async function testStandaloneFeatureLocalContentBlocksFollowDedicatedToggles(): Promise<void> {
  const baseEnabledMap = {
    'main-api-prompt': true,
    'current-stat-snapshot': true,
    'plot-world-difficulty': true,
    'plot-text-to-image': false,
    'plot-online-mode': false,
    'variable-update-format': true,
    'variable-update-rules': true,
  };

  const enabledMap = applyOnlineModeToStandaloneLocalContent(
    applyTextToImageToStandaloneLocalContent(baseEnabledMap, true),
    true,
  );
  const enabledBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap,
    renderContext: createRenderContext(),
    preset: null,
  });

  assert.ok(enabledBlocks.some(block => block.includes('[本地内容:文生图格式规则]')));
  assert.ok(enabledBlocks.some(block => block.includes('[本地内容:多人联机规则]')));

  const disabledBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap: baseEnabledMap,
    renderContext: createRenderContext(),
    preset: null,
  });

  assert.ok(!disabledBlocks.some(block => block.includes('[本地内容:文生图格式规则]')));
  assert.ok(!disabledBlocks.some(block => block.includes('[本地内容:多人联机规则]')));
}

async function testSystemLocalContentEntriesAcceptPlayerBodyOverrides(): Promise<void> {
  const enabledMap = {
    'main-api-prompt': true,
    'current-stat-snapshot': false,
    'plot-world-difficulty': false,
    'variable-update-format': true,
    'variable-update-rules': true,
  };
  const builtinContentOverrides = normalizeStandaloneBuiltinAssetContentOverrides({
    'main-api-prompt': '玩家改过的主回复规则',
    'variable-update-rules': '玩家改过的变量更新规则',
    // 世界难度按难度现算、清单外的 id 也不该生效
    'plot-world-difficulty': '不该生效',
    'not-a-real-asset': '不该生效',
  });

  assert.deepEqual(Object.keys(builtinContentOverrides).sort(), ['main-api-prompt', 'variable-update-rules']);

  const manifest = getStandaloneLocalContentManifest(builtinContentOverrides);
  assert.equal(manifest.find(asset => asset.id === 'main-api-prompt')?.rawContent, '玩家改过的主回复规则');
  // 没改的条目仍拿内置原文
  assert.ok((manifest.find(asset => asset.id === 'variable-update-format')?.rawContent ?? '').length > 0);

  const mainBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap,
    renderContext: createRenderContext(),
    preset: null,
    builtinContentOverrides,
  });
  assert.ok(mainBlocks.some(block => block.includes('玩家改过的主回复规则')));
  assert.ok(!mainBlocks.some(block => block.includes('玩家改过的变量更新规则')));

  const variableUpdateEntries = resolveStandaloneLocalContentEntries({
    preset: null,
    enabledMap,
    builtinContentOverrides,
  });
  assert.equal(
    variableUpdateEntries.find(asset => asset.id === 'variable-update-rules')?.rawContent,
    '玩家改过的变量更新规则',
  );

  // 空串 = 这条不发送（渲染结果为空 → 整个块被丢掉），不是回退默认值
  const blankedBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap,
    renderContext: createRenderContext(),
    preset: null,
    builtinContentOverrides: { 'main-api-prompt': '' },
  });
  assert.ok(!blankedBlocks.some(block => block.includes('[本地内容:主回复标签规则]')));

  // 存设置时照样归一：老存档没有这个字段 → 空表
  const normalizedSettings = resolveStoredStandaloneLocalContentSettings({
    storedSettings: { builtinAssetContentOverrides: builtinContentOverrides },
  });
  assert.deepEqual(normalizedSettings.builtinAssetContentOverrides, builtinContentOverrides);

  const legacySettings = resolveStoredStandaloneLocalContentSettings({ storedSettings: {} });
  assert.deepEqual(legacySettings.builtinAssetContentOverrides, {});

  // 出厂正文要能取回：界面拿它判断「是不是改回了原样」，一样就不留覆盖
  const defaultMainApiPrompt = getStandaloneLocalContentManifest().find(
    asset => asset.id === 'main-api-prompt',
  )?.rawContent;
  assert.equal(getStandaloneBuiltinAssetDefaultContent('main-api-prompt'), defaultMainApiPrompt);
  assert.notEqual(defaultMainApiPrompt, '玩家改过的主回复规则');
  assert.equal(getStandaloneBuiltinAssetDefaultContent('not-a-real-asset'), undefined);
}

async function testTextToImageLocalContentAssetsSwitchWithBackend(): Promise<void> {
  const baseEnabledMap = {
    'main-api-prompt': true,
    'plot-text-to-image': false,
    'plot-text-to-image-nai': false,
    'plot-online-mode': false,
  };

  // 生图总开关关着：两条规则都关（AI 不写提示词）
  const off = applyTextToImageToStandaloneLocalContent(baseEnabledMap, false, 'novelai');
  assert.equal(off['plot-text-to-image'], false);
  assert.equal(off['plot-text-to-image-nai'], false);

  // 开 + 后端 NovelAI：只开标签流那条
  const novelAiOn = applyTextToImageToStandaloneLocalContent(baseEnabledMap, true, 'novelai');
  assert.equal(novelAiOn['plot-text-to-image'], false);
  assert.equal(novelAiOn['plot-text-to-image-nai'], true);

  // 开 + 后端 ComfyUI：只开自然语言那条
  const comfyUiOn = applyTextToImageToStandaloneLocalContent(baseEnabledMap, true, 'comfyui');
  assert.equal(comfyUiOn['plot-text-to-image'], true);
  assert.equal(comfyUiOn['plot-text-to-image-nai'], false);

  // 从 NovelAI 切回 ComfyUI：绝不允许两条同时开着
  const switched = applyTextToImageToStandaloneLocalContent(novelAiOn, true, 'comfyui');
  assert.equal(switched['plot-text-to-image'], true);
  assert.equal(switched['plot-text-to-image-nai'], false);
}

async function testNovelAiTextToImageBlockFollowsSelectedBackend(): Promise<void> {
  const baseEnabledMap = {
    'main-api-prompt': true,
    'plot-text-to-image': false,
    'plot-text-to-image-nai': false,
  };

  const novelAiBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap: applyTextToImageToStandaloneLocalContent(baseEnabledMap, true, 'novelai'),
    renderContext: createRenderContext(),
    preset: null,
  });

  assert.ok(novelAiBlocks.some(block => block.includes('[本地内容:文生图格式规则（NovelAI）]')));
  assert.ok(!novelAiBlocks.some(block => block.includes('[本地内容:文生图格式规则]')));
  assert.ok(novelAiBlocks.some(block => block.includes('Danbooru')));

  const comfyUiBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap: applyTextToImageToStandaloneLocalContent(baseEnabledMap, true, 'comfyui'),
    renderContext: createRenderContext(),
    preset: null,
  });

  assert.ok(comfyUiBlocks.some(block => block.includes('[本地内容:文生图格式规则]')));
  assert.ok(!comfyUiBlocks.some(block => block.includes('[本地内容:文生图格式规则（NovelAI）]')));
}

async function testStoredStandaloneLocalContentSettingsHonourNovelAiBackend(): Promise<void> {
  const settings = resolveStoredStandaloneLocalContentSettings({
    storedSettings: { enabledAssets: {} },
    imagePromptEnabled: true,
    imageBackend: 'novelai',
    onlineModeEnabled: false,
  });

  assert.equal(settings.enabledAssets['plot-text-to-image-nai'], true);
  assert.equal(settings.enabledAssets['plot-text-to-image'], false);

  // 老存档迁移：没有 imageBackend 字段时按 ComfyUI 处理，行为与改动前一致
  const legacy = resolveStoredStandaloneLocalContentSettings({
    storedSettings: { enabledAssets: {} },
    imagePromptEnabled: true,
    onlineModeEnabled: false,
  });

  assert.equal(legacy.enabledAssets['plot-text-to-image'], true);
  assert.equal(legacy.enabledAssets['plot-text-to-image-nai'], false);
}

async function testBuildsWorldDifficultyStandaloneLocalContent(): Promise<void> {
  const easiest = buildWorldDifficultyStandaloneLocalContent('最简单');
  const hell = buildWorldDifficultyStandaloneLocalContent('地狱');

  assert.ok(easiest.includes('当前世界难度：最简单'));
  assert.ok(easiest.includes('新手保护优先'));
  assert.ok(hell.includes('当前世界难度：地狱'));
  assert.ok(hell.includes('高压生存'));
  assert.notEqual(easiest, hell);
}

async function testWorldDifficultyBlocksFollowSelectedDifficulty(): Promise<void> {
  const enabledMap = {
    'main-api-prompt': true,
    'current-stat-snapshot': true,
    'plot-world-difficulty': true,
    'plot-text-to-image': false,
    'plot-online-mode': false,
    'variable-update-format': true,
    'variable-update-rules': true,
  };

  const easiestBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap,
    renderContext: createRenderContext({ worldDifficulty: '最简单' }),
    preset: null,
  });
  const hellBlocks = resolveStandaloneLocalContentBlocks({
    route: 'main',
    enabledMap,
    renderContext: createRenderContext({ worldDifficulty: '地狱' }),
    preset: null,
  });

  assert.ok(easiestBlocks.some(block => block.includes('[本地内容:世界难度规则]')));
  assert.ok(easiestBlocks.some(block => block.includes('当前世界难度：最简单')));
  assert.ok(easiestBlocks.some(block => block.includes('新手保护优先')));
  assert.ok(hellBlocks.some(block => block.includes('当前世界难度：地狱')));
  assert.ok(hellBlocks.some(block => block.includes('高压生存')));
  assert.ok(!hellBlocks.some(block => block.includes('新手保护优先')));
}

async function testMainPromptIncludesSelectedWorldDifficultyBlock(): Promise<void> {
  const input = createStandaloneTurnInput({
    worldDifficulty: '困难',
  });

  const prompt = buildMainTurnPrompt(input);

  const promptCombined = prompt.messages.map(message => message.content).join('\n\n');

  assert.ok(promptCombined.includes('[本地内容:世界难度规则]'));
  assert.ok(promptCombined.includes('当前世界难度：困难'));
  assert.ok(promptCombined.includes('资源偏紧'));
}

async function testMainPromptStillRequiresActionOptionsWithoutLocalActionOptionAsset(): Promise<void> {
  const input = createStandaloneTurnInput();
  const prompt = buildMainTurnPrompt(input);
  const systemMessages = collectPromptMessagesByRole(prompt, 'system').join('\n\n');

  assert.ok(systemMessages.includes('<action_options>'));
  assert.ok(systemMessages.includes('3 到 5 行可选行动'));
  assert.ok(!systemMessages.includes('[本地内容:行动选项生成器]'));
}

async function testMainPromptAlwaysIncludesRequiredMainReplyRule(): Promise<void> {
  const input = createStandaloneTurnInput({
    localContentEnabledMap: {
      'main-api-prompt': false,
      'current-stat-snapshot': true,
      'plot-world-difficulty': true,
      'variable-update-format': true,
      'variable-update-rules': true,
    },
  });
  const prompt = buildMainTurnPrompt(input);
  const systemMessages = collectPromptMessagesByRole(prompt, 'system').join('\n\n');

  assert.ok(systemMessages.includes('[本地内容:主回复标签规则]'));
  assert.ok(systemMessages.includes('你必须用 <contenttext>  </contenttext> 标签包裹正文'));
  assert.ok(systemMessages.includes('you should NOT output the update variable commands in the next reply'));
}

/**
 * ⚠️ 未注册（2026-09-29 扫描发现）：期望与当前提示词组装不符 ——
 * 首条 system 消息已不含 `[原版预设:主系统提示词]`，夹具里的 `世界` 字段也早已从
 * `createRenderContext()` 移除（已就地修掉后者）。
 * 它想覆盖的「不重复注入映射预设块」已由 `testMainPromptSkipsDuplicatedMappedPresetSections` 覆盖。
 * 要复活它，需按当前 `buildMainTurnPrompt` 的真实输出重写断言。
 */
async function testMainPromptUsesOrderedMessagesAndStatSnapshotWithoutDuplicatedMappedBlocks(): Promise<void> {
  const input = createStandaloneTurnInput({
    statData: createRenderContext({
      statData: {
        ...createRenderContext().statData,
        世界: {
          空间定位: {
            当前位置: '中国某市-测试地点',
          },
        },
        玩家: {
          ...createRenderContext().statData.玩家,
          姓名: '测试玩家',
          当前目标: '先活下来',
        },
        人物档案: {
          NPC_1: {
            姓名: '测试NPC',
            种族: '人类',
            性别: '女',
            年龄: 20,
            社会身份: {
              职业: '店员',
            },
            关系数据: {
              好感度: 10,
            },
            个人信息: {
              外貌: '短发，神情警惕',
              表性格: '谨慎',
              里性格: '其实很好奇',
              当前想法: '先观察对方',
              当前穿着: '蓝色外套',
              当前位置: '街边小店',
              当前状态: '营业中',
            },
          },
        },
      },
    }).statData as StandaloneLocalTurnInput['statData'],
    messages: [
      createMessage({ message_id: 1, role: 'user', content_text: '第一句', raw_content: '第一句' }),
      createMessage({ message_id: 2, role: 'assistant', content_text: '第二句', raw_content: '第二句' }),
    ],
    latestUserMessage: createMessage({
      message_id: 3,
      role: 'user',
      content_text: '第三句输入',
      raw_content: '第三句输入',
    }),
  });

  const prompt = buildMainTurnPrompt(input);

  assert.ok(Array.isArray(prompt.messages));
  assert.ok(prompt.messages.length > 4);
  assert.equal(prompt.messages[0]?.role, 'system');
  assert.ok(prompt.messages[0]?.content.includes('[原版预设:主系统提示词]'));
  assert.equal(prompt.messages[0]?.content.includes('[当前变量快照 stat_data]'), false);

  const promptCombined = prompt.messages.map(message => `[${message.role}]\n${message.content}`).join('\n\n');
  assert.ok(promptCombined.includes('[当前变量快照 stat_data]'));
  assert.equal(promptCombined.match(/\[当前变量快照 stat_data\]/g)?.length ?? 0, 1);
  assert.ok(promptCombined.includes('[本地内容:[WB]运行时条目]') || promptCombined.includes('[WB]'));
  assert.ok(promptCombined.includes('测试NPC'));
  assert.ok(promptCombined.includes('谨慎'));
  assert.ok(promptCombined.includes('中国某市-测试地点'));
  assert.ok(promptCombined.includes('测试玩家'));
  assert.ok(!promptCombined.includes('[原版预设:Char Description]'));
  assert.ok(!promptCombined.includes('[原版预设:Char Personality]'));
  assert.ok(!promptCombined.includes('[原版预设:Scenario]'));
  assert.ok(!promptCombined.includes('[原版预设:Persona Description]'));
  assert.equal(prompt.messages.at(-1)?.role, 'user');
  assert.equal(prompt.messages.at(-1)?.content, '第三句输入');
}

async function testMainPromptSkipsDuplicatedMappedPresetSections(): Promise<void> {
  const prompt = buildMainTurnPrompt(createStandaloneTurnInput());
  const orderedTitles = prompt.messages
    .map(message => {
      const match = message.content.match(/\[原版预设:([^\]]+)\]/);
      return match?.[1] ?? null;
    })
    .filter((title): title is string => Boolean(title));

  assert.equal(orderedTitles.includes('Char Description'), false);
  assert.equal(orderedTitles.includes('Char Personality'), false);
  assert.equal(orderedTitles.includes('Scenario'), false);
  assert.equal(orderedTitles.includes('Persona Description'), false);
  assert.equal(orderedTitles.includes('Chat History'), false);
}

async function testBuiltInCapuaPresetCarriesRegisteredWorldbookIntoMainPrompt(): Promise<void> {
  const builtInPresets = attachRegisteredWorldbooksToBuiltInPresets(capuaBloodSandPresets);
  assert.equal(builtInPresets.length, 1);

  const capuaPreset = builtInPresets[0]!;
  assert.ok(capuaPreset.localContentEntries?.some(entry => entry.name === '[WB]卡普阿的荣耀：血与沙'));

  const input = createStandaloneTurnInput({
    selectedPreset: capuaPreset,
  });

  const prompt = buildMainTurnPrompt(input);
  const combined = prompt.messages.map(message => `[${message.role}]\n${message.content}`).join('\n\n');

  assert.match(combined, /\[WB\]卡普阿的荣耀：血与沙/);
}

async function testPresetLoaderForceReloadBypassesResolvedCache(): Promise<void> {
  resetStandaloneTestEnvironment();

  const originalCreateElement = browserDocument.createElement;
  const originalHead = (browserDocument as typeof browserDocument & { head?: { appendChild(node: any): void } }).head;
  let loadStep = 0;

  (browserDocument as typeof browserDocument & { head: { appendChild(node: any): void } }).head = {
    appendChild(node: any) {
      loadStep += 1;
      window.__TH1980S_PRESETS__ = [
        {
          id: `preset-${loadStep}`,
          name: `预设-${loadStep}`,
          icon: '🧪',
          category: '测试',
          tags: [],
          description: `第 ${loadStep} 次加载`,
          config: {} as PresetConfig['config'],
        },
      ];
      node.onload?.();
    },
  };

  browserDocument.createElement = ((tagName: string) => {
    if (tagName === 'script') {
      return {
        tagName,
        src: '',
        async: true,
        dataset: {} as Record<string, string>,
        onload: undefined as (() => void) | undefined,
        onerror: undefined as ((error: unknown) => void) | undefined,
        remove() {},
      };
    }

    return originalCreateElement.call(browserDocument, tagName);
  }) as typeof browserDocument.createElement;

  try {
    const first = await loadPresetsBundle(true);
    const second = await loadPresetsBundle(true);

    assert.equal(first[0]?.id, 'preset-1');
    assert.equal(second[0]?.id, 'preset-2');
    assert.equal(getPresets()[0]?.id, 'preset-2');
  } finally {
    browserDocument.createElement = originalCreateElement;
    if (originalHead) {
      (browserDocument as typeof browserDocument & { head: { appendChild(node: any): void } }).head = originalHead;
    }
  }
}

async function testVariableUpdateSecondPassUsesSharedStatBlockAndAssistantBeforeUser(): Promise<void> {
  const input = createStandaloneTurnInput({
    selectedPreset: {
      id: 'variable-pass-order',
      name: '变量更新顺序测试',
      icon: '🧪',
      category: '测试',
      tags: [],
      description: '验证辅助链路顺序。',
      config: {} as PresetConfig['config'],
      localContentEntries: [
        {
          name: '[WB]变量世界书',
          content: '变量更新世界书内容',
          kind: 'worldbook',
          route: 'variable_update',
          enabled: true,
        },
        {
          name: '[mvu_update]变量更新规则',
          content: '变量更新规则正文',
          kind: 'variable_update_rule',
          route: 'variable_update',
          enabled: true,
        },
      ],
    },
  });

  const prompt = buildVariableUpdateSecondPassPrompt({
    statData: input.statData,
    latestUserMessage: input.latestUserMessage,
    assistantContentText: '主回复正文内容',
    messages: input.messages,
    worldDifficulty: input.worldDifficulty,
    localContentEnabledMap: input.localContentEnabledMap,
    localContentBuiltinRouteOverrides: input.localContentBuiltinRouteOverrides,
    selectedPreset: input.selectedPreset,
  });

  assert.equal(prompt.messages[0]?.content.includes('[当前变量快照 stat_data]'), true);

  const assistantIndex = prompt.messages.findIndex(
    message => message.role === 'assistant' && message.content === '主回复正文内容',
  );
  const latestUserIndex = prompt.messages.findIndex(
    message => message.role === 'user' && message.content === input.latestUserMessage.content_text,
  );

  assert.ok(assistantIndex > -1);
  assert.ok(latestUserIndex > assistantIndex);
}

async function testStandaloneRuntimeSessionPersistsFormalContentContext(): Promise<void> {
  clearStandaloneRuntimeState();

  const statData = createRenderContext().statData as StandaloneLocalTurnInput['statData'];
  ensureStandaloneRuntimeBootstrap(statData);

  const preset: PresetConfig = {
    id: 'runtime-context-preset',
    name: '运行时快照预设',
    icon: '🗂️',
    category: '测试分类',
    tags: ['runtime'],
    description: '验证 runtime session 的正式内容上下文字段。',
    config: {} as PresetConfig['config'],
    localContentEntries: [
      {
        name: '[WB]运行时条目',
        content: '世界书正文',
        kind: 'worldbook',
        route: 'main',
        enabled: true,
      },
    ],
  };

  const standaloneLocalContent = resolveStoredStandaloneLocalContentSettings({
    storedSettings: undefined,
    imagePromptEnabled: true,
    onlineModeEnabled: false,
  });

  patchStandaloneRuntimeSessionContext({
    preset,
    standaloneLocalContent,
    sendFullPreset: true,
  });

  syncStandaloneRuntimeSessionStatData(statData, {
    preset,
    standaloneLocalContent,
    sendFullPreset: true,
  });

  const session = loadStandaloneRuntimeSession();
  assert.ok(session);
  assert.equal(session.preset_meta?.id, 'runtime-context-preset');
  assert.equal(session.preset_meta?.name, '运行时快照预设');
  assert.equal(session.prompt_assets?.mode, 'full');
  assert.ok(Array.isArray(session.worldbook_context));
  assert.ok(session.worldbook_context.some(entry => entry.id === 'main-api-prompt'));
  assert.ok(session.worldbook_context.some(entry => entry.kind === 'worldbook'));

  const runtimeContentContext = getStandaloneRuntimeContentContext();
  assert.equal(runtimeContentContext.presetMeta?.id, 'runtime-context-preset');
  assert.equal(runtimeContentContext.promptAssets?.mode, 'full');
  assert.ok(runtimeContentContext.worldbookContext.some(entry => entry.kind === 'worldbook'));
}

async function testStandaloneMainApiOpenAiRequestContract(): Promise<void> {
  let capturedUrl = '';
  let capturedOptions: RequestInit | undefined;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedOptions = init;
    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: '主 API 回复文本',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const api = {
      ...createDefaultApiConfig(),
      apiurl: 'https://example.com/v1',
      key: 'test-key',
      model: 'gpt-test',
      source: 'openai_compatible' as const,
    };

    const result = await requestStandaloneMainApiText({
      api,
      prompt: {
        systemPrompt: '系统规则',
        userPrompt: '用户输入',
      },
      requestId: 'main-api-contract-openai',
    });

    assert.equal(result, '主 API 回复文本');
    assert.equal(capturedUrl, 'https://example.com/v1/chat/completions');
    assert.equal(capturedOptions?.method, 'POST');
    assert.equal((capturedOptions?.headers as Record<string, string>)['Content-Type'], 'application/json');
    assert.equal((capturedOptions?.headers as Record<string, string>).Authorization, 'Bearer test-key');

    const body = JSON.parse(String(capturedOptions?.body ?? '{}'));
    assert.equal(body.model, 'gpt-test');
    assert.equal(body.temperature, 1);
    assert.deepEqual(body.messages, [
      { role: 'system', content: '系统规则' },
      { role: 'user', content: '用户输入' },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreStreamingRequestContract(): Promise<void> {
  let capturedOptions: RequestInit | undefined;
  let latestPartialText = '';
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    capturedOptions = init;
    return createMockStreamingResponse([
      'data: {"choices":[{"delta":{"content":"<UpdateVariable>"}}]}\n',
      'data: {"choices":[{"delta":{"content":"[]"}}]}\n',
      'data: {"choices":[{"delta":{"content":"</UpdateVariable>"}}]}\n',
      'data: [DONE]\n',
    ]);
  }) as typeof fetch;

  try {
    const reply = await requestStandaloneProviderTextCore({
      api: {
        apiurl: 'https://assistant-stream.example.com/v1/chat/completions',
        key: 'assistant-stream-key',
        model: 'assistant-stream-model',
        source: 'openai_compatible',
      },
      prompt: {
        messages: [{ role: 'user', content: '请输出变量更新' }],
      },
      signal: new AbortController().signal,
      logPrefix: '[StandaloneProviderCoreTest]',
      onPartialText(text) {
        latestPartialText = text;
      },
    });

    const body = JSON.parse(String(capturedOptions?.body ?? '{}'));
    assert.equal(body.stream, true);
    assert.equal(reply.text, '<UpdateVariable>[]</UpdateVariable>');
    assert.equal(latestPartialText, '<UpdateVariable>[]</UpdateVariable>');
    assert.equal(reply.debugTrace.transport_mode, 'streaming');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreFailsOnFirstTokenTimeout(): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const signal = init?.signal as AbortSignal | null | undefined;
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          // 一直不出字；只有请求被掐断时流才报错，复刻真实 fetch 被 abort 的行为
          signal?.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')), {
            once: true,
          });
        },
      }),
      async text() {
        return '';
      },
    } as Response;
  }) as typeof fetch;

  try {
    await assert.rejects(
      () =>
        requestStandaloneProviderTextCore({
          api: {
            apiurl: 'https://stalled-stream.example.com/v1/chat/completions',
            key: 'stalled-key',
            model: 'stalled-model',
            source: 'openai_compatible',
          },
          prompt: {
            messages: [{ role: 'user', content: '请输出正文' }],
          },
          signal: new AbortController().signal,
          logPrefix: '[StandaloneProviderCoreTimeoutTest]',
          onPartialText() {},
          firstTokenTimeoutMs: 1000,
        }),
      (error: unknown) =>
        (error instanceof Error ? error.message : String(error)) === 'standalone_first_token_timeout:1',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreKeepsWaitingAfterFirstToken(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const encoder = new TextEncoder();
  globalThis.fetch = (async () => ({
    ok: true,
    status: 200,
    statusText: 'OK',
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        // 首字立刻到，之后隔一段（超过首字超时值）才收尾：不该被判失败
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"首字"}}]}\n'));
        setTimeout(() => {
          controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"收尾"}}]}\n'));
          controller.enqueue(encoder.encode('data: [DONE]\n'));
          controller.close();
        }, 1200);
      },
    }),
    async text() {
      return '';
    },
  })) as typeof fetch;

  try {
    const reply = await requestStandaloneProviderTextCore({
      api: {
        apiurl: 'https://slow-but-alive.example.com/v1/chat/completions',
        key: 'slow-key',
        model: 'slow-model',
        source: 'openai_compatible',
      },
      prompt: {
        messages: [{ role: 'user', content: '请输出正文' }],
      },
      signal: new AbortController().signal,
      logPrefix: '[StandaloneProviderCoreFirstTokenTest]',
      onPartialText() {},
      firstTokenTimeoutMs: 1000,
    });

    assert.equal(reply.text, '首字收尾');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreSupportsApiWithoutKey(): Promise<void> {
  let capturedOptions: RequestInit | undefined;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    capturedOptions = init;
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: '无密钥接口回复',
            },
          },
        ],
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    );
  }) as typeof fetch;

  try {
    const api = {
      apiurl: 'https://no-key.example.com/v1/chat/completions',
      key: '',
      model: 'no-key-model',
      source: 'openai_compatible' as const,
    };

    assert.equal(hasCompleteStandaloneProviderApiConfig(api), true);

    const reply = await requestStandaloneProviderTextCore({
      api,
      prompt: {
        messages: [{ role: 'user', content: '无密钥请求' }],
      },
      signal: new AbortController().signal,
      logPrefix: '[StandaloneProviderCoreNoKeyTest]',
    });

    const headers = capturedOptions?.headers as Record<string, string>;
    assert.equal(headers['Content-Type'], 'application/json');
    assert.equal('Authorization' in headers, false);
    assert.equal(reply.text, '无密钥接口回复');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreFallsBackWhenStreamingReturnsWholeJson(): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    createMockStreamingResponse([
      JSON.stringify({
        choices: [
          {
            message: {
              content: '<UpdateVariable>[{"op":"replace","path":"/玩家/姓名","value":"整包回退成功"}]</UpdateVariable>',
            },
          },
        ],
      }),
    ])) as typeof fetch;

  try {
    const reply = await requestStandaloneProviderTextCore({
      api: {
        apiurl: 'https://assistant-fallback.example.com/v1/chat/completions',
        key: 'assistant-fallback-key',
        model: 'assistant-fallback-model',
        source: 'openai_compatible',
      },
      prompt: {
        messages: [{ role: 'user', content: '请输出变量更新' }],
      },
      signal: new AbortController().signal,
      logPrefix: '[StandaloneProviderCoreFallbackTest]',
      onPartialText() {},
    });

    assert.match(reply.text, /整包回退成功/);
    assert.equal(reply.debugTrace.transport_mode, 'streaming');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function testStandaloneOpenAiApiUrlNormalization(): void {
  assert.equal(normalizeStandaloneOpenAiApiUrl('https://example.com/v1'), 'https://example.com/v1');
  assert.equal(normalizeStandaloneOpenAiApiUrl('https://example.com/v1/'), 'https://example.com/v1');
  assert.equal(normalizeStandaloneOpenAiApiUrl('https://example.com/v1/chat/completions'), 'https://example.com/v1');
  assert.equal(normalizeStandaloneOpenAiApiUrl('https://example.com/v1/models'), 'https://example.com/v1');
  assert.equal(normalizeStandaloneOpenAiApiUrl('https://generativelanguage.googleapis.com/v1beta/models'), '');

  assert.equal(
    normalizeStandaloneOpenAiChatCompletionsApiUrl('https://example.com/v1'),
    'https://example.com/v1/chat/completions',
  );
  assert.equal(
    normalizeStandaloneOpenAiChatCompletionsApiUrl('https://example.com/v1/chat/completions'),
    'https://example.com/v1/chat/completions',
  );
  assert.equal(
    normalizeStandaloneOpenAiChatCompletionsApiUrl('https://example.com/v1/models'),
    'https://example.com/v1/chat/completions',
  );

  assert.equal(normalizeStandaloneOpenAiModelsApiUrl('https://example.com/v1'), 'https://example.com/v1/models');
  assert.equal(normalizeStandaloneOpenAiModelsApiUrl('https://example.com/v1/'), 'https://example.com/v1/models');
  assert.equal(
    normalizeStandaloneOpenAiModelsApiUrl('https://example.com/v1/chat/completions'),
    'https://example.com/v1/models',
  );
  assert.equal(normalizeStandaloneOpenAiModelsApiUrl('https://example.com/v1/models'), 'https://example.com/v1/models');
}

async function testStandaloneMainApiRequestNormalizesRuntimeApiUrl(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';

  globalThis.fetch = (async (input: string | URL | Request) => {
    capturedUrl = String(input);
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: '运行时归一化成功',
            },
          },
        ],
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    );
  }) as typeof fetch;

  try {
    const result = await requestStandaloneMainApiText({
      api: {
        ...createDefaultApiConfig(),
        apiurl: 'https://example.com/v1',
        key: 'runtime-key',
        model: 'runtime-model',
        source: 'openai_compatible',
      },
      prompt: {
        systemPrompt: '系统规则',
        userPrompt: '用户输入',
      },
      requestId: 'runtime-normalize-openai',
    });

    assert.equal(result, '运行时归一化成功');
    assert.equal(capturedUrl, 'https://example.com/v1/chat/completions');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testOpenAiCompatibleModelsUseSillyTavernBackendWhenAvailable(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const originalSillyTavern = (globalThis as any).SillyTavern;
  let capturedUrl = '';
  let capturedBody: any;

  (globalThis as any).SillyTavern = {
    getRequestHeaders: () => ({
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': 'csrf-test',
    }),
  };

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedBody = JSON.parse(String(init?.body ?? '{}'));
    return createMockFetchResponse({
      jsonData: {
        data: [{ id: 'backend-model' }],
      },
    });
  }) as typeof fetch;

  try {
    const models = await fetchOpenAiCompatibleModelIds({
      apiurl: 'https://example.com/v1/chat/completions',
      key: 'backend-key',
    });

    assert.deepEqual(models, ['backend-model']);
    assert.equal(capturedUrl, '/api/backends/chat-completions/status');
    assert.equal(capturedBody.chat_completion_source, 'custom');
    assert.equal(capturedBody.custom_url, 'https://example.com/v1');
    assert.equal(capturedBody.custom_include_headers, 'Authorization: Bearer backend-key');
  } finally {
    globalThis.fetch = originalFetch;
    (globalThis as any).SillyTavern = originalSillyTavern;
  }
}

async function testOpenAiCompatibleModelsFallbackToDirectFetch(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const originalSillyTavern = (globalThis as any).SillyTavern;
  let capturedUrl = '';
  let capturedHeaders: any;

  delete (globalThis as any).SillyTavern;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedHeaders = init?.headers;
    return createMockFetchResponse({
      jsonData: {
        data: [{ id: 'direct-model' }],
      },
    });
  }) as typeof fetch;

  try {
    const models = await fetchOpenAiCompatibleModelIds({
      apiurl: 'https://example.com/v1',
      key: 'direct-key',
    });

    assert.deepEqual(models, ['direct-model']);
    assert.equal(capturedUrl, 'https://example.com/v1/models');
    assert.equal(capturedHeaders.Authorization, 'Bearer direct-key');
  } finally {
    globalThis.fetch = originalFetch;
    (globalThis as any).SillyTavern = originalSillyTavern;
  }
}

async function testStandaloneProviderCoreRetriesViaRelayWhenDirectFetchRejected(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const capturedUrls: string[] = [];

  globalThis.fetch = (async (input: string | URL | Request) => {
    capturedUrls.push(String(input));
    // 第一发直连：复刻浏览器被跨域拦掉时的表现 —— fetch 直接 reject，一个字都没拿到。
    if (capturedUrls.length === 1) {
      throw new TypeError('Failed to fetch');
    }
    return createMockFetchResponse({
      jsonData: { choices: [{ message: { content: '经中转拿到的正文' } }] },
    });
  }) as typeof fetch;

  try {
    const reply = await requestStandaloneProviderTextCore({
      api: {
        apiurl: 'https://no-cors.example.com/v1',
        key: 'relay-key',
        model: 'relay-model',
        source: 'openai_compatible',
      },
      prompt: {
        messages: [{ role: 'user', content: '请输出正文' }],
      },
      signal: new AbortController().signal,
      logPrefix: '[StandaloneProviderCoreRelayTest]',
      corsRelayEnabled: true,
    });

    assert.equal(reply.text, '经中转拿到的正文');
    assert.equal(capturedUrls.length, 2, '直连失败后应当只补发一次中转');
    assert.equal(capturedUrls[0], 'https://no-cors.example.com/v1/chat/completions');
    assert.ok(
      capturedUrls[1].includes(
        `/api/relay?target=${encodeURIComponent('https://no-cors.example.com/v1/chat/completions')}`,
      ),
      `中转地址应带上原地址：${capturedUrls[1]}`,
    );
    assert.equal(reply.debugTrace.via_relay, true);
    assert.equal(reply.debugTrace.api_url, capturedUrls[1]);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreSkipsRelayWhenDisabled(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;

  globalThis.fetch = (async () => {
    fetchCount += 1;
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;

  try {
    await assert.rejects(
      () =>
        requestStandaloneProviderTextCore({
          api: {
            apiurl: 'https://no-cors.example.com/v1',
            key: 'relay-key',
            model: 'relay-model',
            source: 'openai_compatible',
          },
          prompt: {
            messages: [{ role: 'user', content: '请输出正文' }],
          },
          signal: new AbortController().signal,
          logPrefix: '[StandaloneProviderCoreRelayOffTest]',
        }),
      (error: unknown) => (error instanceof Error ? error.message : String(error)) === 'Failed to fetch',
    );

    // 开关没开时行为必须与加中转之前完全一致：只发一次，原样抛错。
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreSkipsRelayOnHttpError(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;

  globalThis.fetch = (async () => {
    fetchCount += 1;
    // 上游确实收到了请求（密钥错 / 模型名错），不该重发 —— 重发既没用也可能重复计费。
    return createMockFetchResponse({ ok: false, status: 401, statusText: 'Unauthorized', textData: 'invalid key' });
  }) as typeof fetch;

  try {
    await assert.rejects(
      () =>
        requestStandaloneProviderTextCore({
          api: {
            apiurl: 'https://no-cors.example.com/v1',
            key: 'bad-key',
            model: 'relay-model',
            source: 'openai_compatible',
          },
          prompt: {
            messages: [{ role: 'user', content: '请输出正文' }],
          },
          signal: new AbortController().signal,
          logPrefix: '[StandaloneProviderCoreRelayHttpErrorTest]',
          corsRelayEnabled: true,
        }),
      (error: unknown) => (error instanceof Error ? error.message : '').startsWith('HTTP 401'),
    );

    assert.equal(fetchCount, 1, 'HTTP 错误说明请求已发出，不应改走中转重发');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreSkipsRelayForLocalApiUrl(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;

  globalThis.fetch = (async () => {
    fetchCount += 1;
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;

  try {
    await assert.rejects(
      () =>
        requestStandaloneProviderTextCore({
          api: {
            apiurl: 'http://127.0.0.1:8188/v1',
            key: 'local-key',
            model: 'local-model',
            source: 'openai_compatible',
          },
          prompt: {
            messages: [{ role: 'user', content: '请输出正文' }],
          },
          signal: new AbortController().signal,
          logPrefix: '[StandaloneProviderCoreRelayLocalTest]',
          corsRelayEnabled: true,
        }),
      (error: unknown) => (error instanceof Error ? error.message : String(error)) === 'Failed to fetch',
    );

    // 本机地址云端中转也到不了，白试一次只是拖慢报错。
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneProviderCoreSkipsRelayOnPlayerAbort(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;

  globalThis.fetch = (async () => {
    fetchCount += 1;
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;

  const controller = new AbortController();
  controller.abort();

  try {
    await assert.rejects(() =>
      requestStandaloneProviderTextCore({
        api: {
          apiurl: 'https://no-cors.example.com/v1',
          key: 'relay-key',
          model: 'relay-model',
          source: 'openai_compatible',
        },
        prompt: {
          messages: [{ role: 'user', content: '请输出正文' }],
        },
        signal: controller.signal,
        logPrefix: '[StandaloneProviderCoreRelayAbortTest]',
        corsRelayEnabled: true,
      }),
    );

    // 玩家自己掐的不算跨域失败，不能顺手改成中转又发一次。
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testOpenAiCompatibleModelsRetriesViaRelayWhenDirectFetchRejected(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const originalSillyTavern = (globalThis as any).SillyTavern;
  const capturedUrls: string[] = [];

  delete (globalThis as any).SillyTavern;

  globalThis.fetch = (async (input: string | URL | Request) => {
    capturedUrls.push(String(input));
    if (capturedUrls.length === 1) {
      throw new TypeError('Failed to fetch');
    }
    return createMockFetchResponse({ jsonData: { data: [{ id: 'relayed-model' }] } });
  }) as typeof fetch;

  try {
    const models = await fetchOpenAiCompatibleModelIds(
      { apiurl: 'https://no-cors.example.com/v1', key: 'relay-key' },
      { corsRelayEnabled: true },
    );

    assert.deepEqual(models, ['relayed-model']);
    assert.equal(capturedUrls.length, 2);
    assert.equal(capturedUrls[0], 'https://no-cors.example.com/v1/models');
    assert.ok(capturedUrls[1].includes('/api/relay?target='));
  } finally {
    globalThis.fetch = originalFetch;
    (globalThis as any).SillyTavern = originalSillyTavern;
  }
}

function testNormalizeApiConfigForcesOpenAiCompatibleMode(): void {
  const config = normalizeApiConfig({
    apiurl: 'https://example.com/v1',
    key: 'legacy-key',
    model: 'legacy-model',
    source: 'openai_compatible',
  });

  assert.equal(config.source, 'openai_compatible');
  assert.equal(config.apiurl, 'https://example.com/v1');

  const migratedGoogleConfig = normalizeApiConfig({
    apiurl: 'https://generativelanguage.googleapis.com/v1beta/models',
    key: 'google-key',
    model: 'gemini-test',
  });

  assert.equal(migratedGoogleConfig.source, 'openai_compatible');
  assert.equal(migratedGoogleConfig.apiurl, '');
}

async function testStandaloneMainApiAbortContract(): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    void input;
    return new Promise<Response>((_, reject) => {
      const signal = init?.signal;
      if (signal) {
        signal.addEventListener('abort', () => {
          reject(new Error('aborted-by-test'));
        });
      }
    });
  }) as typeof fetch;

  try {
    const api = {
      ...createDefaultApiConfig(),
      apiurl: 'https://example.com/v1',
      key: 'abort-key',
      model: 'abort-model',
      source: 'openai_compatible' as const,
    };

    const pending = requestStandaloneMainApiText({
      api,
      prompt: {
        systemPrompt: '系统规则',
        userPrompt: '用户输入',
      },
      requestId: 'abort-main-api',
    });

    assert.equal(cancelStandaloneMainApiRequest('abort-main-api'), true);
    await assert.rejects(pending, error => error instanceof Error && error.message === 'standalone_main_api_aborted');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnAbortContract(): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    void input;
    return new Promise<Response>((_, reject) => {
      const signal = init?.signal;
      if (signal) {
        signal.addEventListener('abort', () => {
          reject(new Error('aborted-by-test'));
        });
      }
    });
  }) as typeof fetch;

  try {
    const pending = runStandaloneLocalTurn(createStandaloneTurnInput());
    cancelStandaloneLocalTurn();
    await assert.rejects(pending, error => error instanceof Error && error.message === 'standalone_local_turn_aborted');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneMainApiHttpErrorIncludesRawDetails(): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    createMockFetchResponse({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      textData: '{"error":"invalid_request"}',
    })) as typeof fetch;

  try {
    const api = {
      ...createDefaultApiConfig(),
      apiurl: 'https://example.com/v1',
      key: 'error-key',
      model: 'error-model',
      source: 'openai_compatible' as const,
    };

    await assert.rejects(
      requestStandaloneMainApiText({
        api,
        prompt: {
          systemPrompt: '系统规则',
          userPrompt: '用户输入',
        },
        requestId: 'http-error-main-api',
      }),
      error =>
        error instanceof Error &&
        error.message.includes('HTTP 400 Bad Request') &&
        error.message.includes('{"error":"invalid_request"}'),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnSkipsVariableUpdateWhenMainApiFails(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let variableUpdateRequestCount = 0;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    if (isStandaloneVariableUpdateRequest(body)) {
      variableUpdateRequestCount += 1;
      throw new Error('variable update should not run when main api fails');
    }

    return createMockFetchResponse({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      textData: '{"error":"main_failed"}',
    });
  }) as typeof fetch;

  try {
    await assert.rejects(
      runStandaloneLocalTurn(
        createStandaloneTurnInput({
          assistantApis: [
            {
              ...createDefaultApiConfig(),
              apiurl: 'https://assistant-after-main-fail.example.com/v1/chat/completions',
              key: 'assistant-after-main-fail-key',
              model: 'assistant-after-main-fail-model',
              source: 'openai_compatible',
            },
          ],
        }),
      ),
      error => error instanceof Error && error.message.includes('HTTP 502 Bad Gateway'),
    );
    assert.equal(variableUpdateRequestCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnSkipsVariableUpdateWhenMainReplyHasNoContent(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let variableUpdateRequestCount = 0;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    if (isStandaloneVariableUpdateRequest(body)) {
      variableUpdateRequestCount += 1;
      throw new Error('variable update should not run when main reply has no content');
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content:
                '<UpdateVariable><Analysis>main only update</Analysis><JSONPatch>[]</JSONPatch></UpdateVariable>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    await assert.rejects(
      runStandaloneLocalTurn(
        createStandaloneTurnInput({
          assistantApis: [
            {
              ...createDefaultApiConfig(),
              apiurl: 'https://assistant-after-empty-main.example.com/v1/chat/completions',
              key: 'assistant-after-empty-main-key',
              model: 'assistant-after-empty-main-model',
              source: 'openai_compatible',
            },
          ],
        }),
      ),
      error => error instanceof Error && error.message.includes('主 API 未返回正文内容'),
    );
    assert.equal(variableUpdateRequestCount, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnUsesAssistantApiFallbackForSecondPass(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const requestBodies: Array<{ url: string; body: any }> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body ?? '{}'));
    requestBodies.push({ url, body });

    if (isStandaloneVariableUpdateRequest(body)) {
      if (url.includes('assistant-a.example.com')) {
        throw new Error('assistant-a failed');
      }

      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>only english analysis here</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"二阶段补写成功"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: '<contenttext>第一段正文</contenttext><action_options>1. 继续观察</action_options>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const outcome = await runStandaloneLocalTurn(
      createStandaloneTurnInput({
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-a.example.com/v1/chat/completions',
            key: 'assistant-a-key',
            model: 'assistant-a-model',
            source: 'openai_compatible',
          },
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-b.example.com/v1/chat/completions',
            key: 'assistant-b-key',
            model: 'assistant-b-model',
            source: 'openai_compatible',
          },
        ],
      }),
    );

    assert.equal(outcome.assistantMessage.content_text, '第一段正文');
    assert.equal(outcome.assistantMessage.variable_update_status, 'running');
    assert.equal(outcome.usedApiLabel, 'openai_compatible:test-model');

    const finalized = await outcome.finalizeVariableUpdate;

    assert.equal(finalized.variableUpdateApplied, true);
    assert.equal(finalized.variableUpdateWarning, null);
    assert.equal(finalized.variableUpdateStatus, 'success');
    assert.equal(finalized.nextStatData.玩家.姓名, '二阶段补写成功');
    assert.match(finalized.usedApiLabel, /openai_compatible:test-model/);
    assert.match(finalized.usedApiLabel, /openai_compatible:assistant-b-model/);

    const secondPassRequests = requestBodies.filter(item => isStandaloneVariableUpdateRequest(item.body));
    assert.equal(secondPassRequests.length, 2);
    assert.equal(secondPassRequests[0]?.url, 'https://assistant-a.example.com/v1/chat/completions');
    assert.equal(secondPassRequests[1]?.url, 'https://assistant-b.example.com/v1/chat/completions');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnIgnoresMainApiUpdateVariableAndStillUsesAssistantSecondPass(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const requestBodies: Array<{ url: string; body: any }> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body ?? '{}'));
    requestBodies.push({ url, body });

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>only english analysis here</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"辅助接口最终结果"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content:
                '<contenttext>主接口正文</contenttext><UpdateVariable><Analysis>only english analysis here</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"主接口不应生效"}]</JSONPatch></UpdateVariable><action_options>1. 继续观察</action_options>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const outcome = await runStandaloneLocalTurn(
      createStandaloneTurnInput({
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-only.example.com/v1/chat/completions',
            key: 'assistant-key',
            model: 'assistant-model',
            source: 'openai_compatible',
          },
        ],
      }),
    );

    assert.equal(outcome.assistantMessage.content_text, '主接口正文');
    assert.equal(outcome.assistantMessage.variable_update_status, 'running');

    const finalized = await outcome.finalizeVariableUpdate;

    assert.equal(finalized.nextStatData.玩家.姓名, '辅助接口最终结果');
    assert.equal(finalized.variableUpdateApplied, true);
    assert.equal(finalized.variableUpdateWarning, null);
    assert.equal(finalized.variableUpdateStatus, 'success');
    assert.ok(!outcome.assistantMessage.raw_content.includes('主接口不应生效'));
    assert.ok(finalized.assistantMessage.raw_content.includes('辅助接口最终结果'));

    const secondPassRequests = requestBodies.filter(item => isStandaloneVariableUpdateRequest(item.body));
    assert.equal(secondPassRequests.length, 1);
    assert.equal(secondPassRequests[0]?.url, 'https://assistant-only.example.com/v1/chat/completions');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnExposesMainReplyBeforeVariableUpdateCompletes(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let resolveSecondPassResponse: ((value: Response) => void) | null = null;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return await new Promise<Response>(resolve => {
        resolveSecondPassResponse = resolve;
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: '<contenttext>先显示这段正文</contenttext><action_options>1. 继续观察</action_options>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const pendingOutcome = runStandaloneLocalTurn(
      createStandaloneTurnInput({
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-delayed.example.com/v1/chat/completions',
            key: 'assistant-delayed-key',
            model: 'assistant-delayed-model',
            source: 'openai_compatible',
          },
        ],
      }),
    );

    const outcome = await pendingOutcome;
    assert.equal(outcome.assistantMessage.content_text, '先显示这段正文');
    assert.equal(outcome.assistantMessage.variable_update_status, 'running');

    let finalized = false;
    const finalizedPromise = outcome.finalizeVariableUpdate.then(result => {
      finalized = true;
      return result;
    });

    await flushScheduledUiEffects();
    assert.equal(finalized, false);
    assert.ok(resolveSecondPassResponse);

    const secondPassResolver: (value: Response) => void =
      resolveSecondPassResponse ??
      (() => {
        throw new Error('expected delayed second-pass resolver');
      });

    secondPassResolver(
      createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>only english analysis here</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"延迟完成"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      }),
    );

    const finalizedOutcome = await finalizedPromise;
    assert.equal(finalizedOutcome.variableUpdateStatus, 'success');
    assert.equal(finalizedOutcome.nextStatData.玩家.姓名, '延迟完成');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnStreamsPartialMainReplyBeforeCompletion(): Promise<void> {
  const originalFetch = globalThis.fetch;
  const streamedSnapshots: string[] = [];

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>only english analysis here</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"流式收尾成功"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return new Response(
      [
        'data: {"choices":[{"delta":{"content":"<contenttext>先"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"显示"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"正文</contenttext><summary>阶段总结</summary>"}}]}\n\n',
        'data: [DONE]\n\n',
      ].join(''),
      {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
        },
      },
    );
  }) as typeof fetch;

  try {
    const outcome = await runStandaloneLocalTurn({
      ...createStandaloneTurnInput({
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-stream.example.com/v1/chat/completions',
            key: 'assistant-stream-key',
            model: 'assistant-stream-model',
            source: 'openai_compatible',
          },
        ],
      }),
      onMainReplyPartialText: text => {
        streamedSnapshots.push(text);
      },
    });

    assert.ok(streamedSnapshots.length >= 2);
    assert.equal(streamedSnapshots[0], '<contenttext>先');
    assert.equal(
      streamedSnapshots[streamedSnapshots.length - 1],
      '<contenttext>先显示正文</contenttext><summary>阶段总结</summary>',
    );
    assert.equal(outcome.assistantMessage.content_text, '先显示正文');
    assert.equal(outcome.assistantMessage.summary_content, '阶段总结');

    const finalized = await outcome.finalizeVariableUpdate;
    assert.equal(finalized.variableUpdateStatus, 'success');
    assert.equal(finalized.nextStatData.玩家.姓名, '流式收尾成功');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnCapturesDebugTraceForBothPasses(): Promise<void> {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        textData: JSON.stringify({
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>trace second pass</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"调试记录已补齐"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        }),
      });
    }

    return createMockFetchResponse({
      textData: JSON.stringify({
        choices: [
          {
            message: {
              content: '<contenttext>调试页正文</contenttext><summary>调试页摘要</summary>',
            },
          },
        ],
      }),
    });
  }) as typeof fetch;

  try {
    const outcome = await runStandaloneLocalTurn(
      createStandaloneTurnInput({
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-debug.example.com/v1/chat/completions',
            key: 'assistant-debug-key',
            model: 'assistant-debug-model',
            source: 'openai_compatible',
          },
        ],
      }),
    );

    assert.ok(outcome.assistantMessage.debug_trace?.main_pass);
    assert.equal(outcome.assistantMessage.debug_trace?.main_pass?.request_messages[0]?.role, 'system');
    assert.match(outcome.assistantMessage.debug_trace?.main_pass?.request_body_text ?? '', /"messages":\[/);
    assert.match(outcome.assistantMessage.debug_trace?.main_pass?.raw_response_text ?? '', /调试页正文/);
    assert.equal(
      outcome.assistantMessage.debug_trace?.main_pass?.extracted_text,
      '<contenttext>调试页正文</contenttext><summary>调试页摘要</summary>',
    );

    const finalized = await outcome.finalizeVariableUpdate;

    assert.ok(finalized.assistantMessage.debug_trace?.main_pass);
    assert.ok(finalized.assistantMessage.debug_trace?.variable_update_pass);
    assert.equal(finalized.assistantMessage.debug_trace?.variable_update_pass?.request_messages.at(-1)?.role, 'user');
    assert.match(
      finalized.assistantMessage.debug_trace?.variable_update_pass?.request_body_text ?? '',
      /assistant-debug-model/,
    );
    assert.match(
      finalized.assistantMessage.debug_trace?.variable_update_pass?.raw_response_text ?? '',
      /调试记录已补齐/,
    );
    assert.match(finalized.assistantMessage.raw_content, /调试记录已补齐/);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneMessageActionsProjectStreamingPreviewWithoutMutatingStatData(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;

  // 这条测的是「流式预览期间不许动真实变量」，先种一份已知的变量快照才有东西可对照
  // （不种的话读出来是空名字，那条断言等于没测）。
  ensureStandaloneRuntimeBootstrap(createRenderContext().statData as StandaloneLocalTurnInput['statData']);

  // 假请求要「正文片段先到、[DONE] 一直吊着不吐」。整段一次读完的话，
  // 断言还没跑这一轮就已经收尾（流式投影层被清掉），只能读到 undefined。
  // 吊住之后「正文已到、流还没结束」这个中间态就稳定可观察，不用赌 flush 几次。
  let releaseStreamEnd: (() => void) | null = null;
  let streamEndReleased = false;
  const holdStreamEnd = new Promise<void>(resolve => {
    releaseStreamEnd = resolve;
  });
  const releaseMainReplyStream = () => {
    if (streamEndReleased) {
      return;
    }

    streamEndReleased = true;
    releaseStreamEnd?.();
  };

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>only english analysis here</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"动作流式最终成功"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    const encoder = new TextEncoder();
    const streamChunks = [
      'data: {"choices":[{"delta":{"content":"<contenttext>流式"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"正文</contenttext><summary>临时总结</summary>"}}]}\n\n',
    ];
    let deliveredChunkCount = 0;

    return new Response(
      new ReadableStream<Uint8Array>({
        async pull(controller) {
          if (deliveredChunkCount < streamChunks.length) {
            controller.enqueue(encoder.encode(streamChunks[deliveredChunkCount]));
            deliveredChunkCount += 1;
            return;
          }

          await holdStreamEnd;
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        },
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
        },
      },
    );
  }) as typeof fetch;

  let pendingSend: Promise<boolean> | null = null;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-stream.example.com/v1/chat/completions',
      key: 'main-stream-key',
      model: 'main-stream-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-stream.example.com/v1/chat/completions',
        key: 'assistant-stream-key',
        model: 'assistant-stream-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    const sendPromise = actions.sendStandaloneUserMessage('请继续剧情', 'streaming_preview_test');
    pendingSend = sendPromise;
    // 先让两段正文片段流进来
    await flushScheduledUiEffects();
    // 🔴 流式投影是「120ms 防抖」之后才刷到界面上的，只 flush 微任务等不到它，
    // 必须真等过那个防抖窗口。用模块加载时抓死的定时器，免得被别的测试改过的 setTimeout 影响。
    await new Promise<void>(resolve => {
      standaloneTestSetTimeout(resolve, 150);
    });

    assert.equal(messagesStore.streamingRecord?.content_text, '流式正文');
    assert.equal(messagesStore.streamingRecord?.summary_content, '临时总结');
    assert.equal(messagesStore.streamingRecord?.is_streaming, true);
    assert.equal(loadStandaloneStatData().玩家.姓名, '测试玩家');

    // 中间态断言完了，放行 [DONE] 让这一轮正常收尾。
    releaseMainReplyStream();

    const sendResult = await sendPromise;
    pendingSend = null;
    assert.equal(sendResult, true);
    assert.equal(messagesStore.streamingRecord, null);

    const lastAssistantMessage = messagesStore.messages
      .filter(message => message.role === 'assistant')
      .slice()
      .reverse()[0];
    assert.equal(lastAssistantMessage?.content_text, '流式正文');
    assert.equal(lastAssistantMessage?.summary_content, '临时总结');
    assert.equal(lastAssistantMessage?.variable_update_status, 'success');
    assert.equal(loadStandaloneStatData().玩家.姓名, '动作流式最终成功');
  } finally {
    // 断言失败时这一轮还在跑：先放行、再取消。不收拾干净它会一直占着模块级的
    // 「正在生成」状态，后面所有回合测试都会报「已有独立模式生成任务正在进行中」。
    releaseMainReplyStream();

    if (pendingSend) {
      pendingSend.catch(() => {});
      cancelStandaloneLocalTurn();
      await flushScheduledUiEffects();
    }

    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnAbortAfterMainReplyStillRejectsFinalize(): Promise<void> {
  const originalFetch = globalThis.fetch;
  let resolveSecondPassResponse: ((value: Response) => void) | null = null;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return await new Promise<Response>((resolve, reject) => {
        resolveSecondPassResponse = resolve;
        // 真实 fetch 收到取消信号会立刻中断，假请求也必须照做。
        // 少了这段，这条测试会一直等一个永远不来的结果，把后面所有测试一起拖死。
        const signal = init?.signal;
        signal?.addEventListener('abort', () => {
          const reason = signal.reason;
          reject(reason instanceof Error ? reason : new Error(String(reason ?? 'aborted-by-test')));
        });
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: '<contenttext>正文先到</contenttext><action_options>1. 继续观察</action_options>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const outcome = await runStandaloneLocalTurn(
      createStandaloneTurnInput({
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-delayed.example.com/v1/chat/completions',
            key: 'assistant-delayed-key',
            model: 'assistant-delayed-model',
            source: 'openai_compatible',
          },
        ],
      }),
    );

    assert.equal(outcome.assistantMessage.content_text, '正文先到');
    assert.equal(outcome.assistantMessage.variable_update_status, 'running');
    assert.equal(resolveSecondPassResponse, null);
    await flushScheduledUiEffects();
    assert.ok(resolveSecondPassResponse);

    cancelStandaloneLocalTurn();

    await assert.rejects(
      outcome.finalizeVariableUpdate,
      error => error instanceof Error && /aborted/i.test(error.message),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnMarksSkippedWhenAssistantApiMissing(): Promise<void> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: '<contenttext>只有主回复</contenttext>',
            },
          },
        ],
      },
    })) as typeof fetch;

  try {
    const outcome = await runStandaloneLocalTurn(createStandaloneTurnInput());
    const finalized = await outcome.finalizeVariableUpdate;

    assert.equal(outcome.assistantMessage.variable_update_status, 'running');
    assert.equal(finalized.variableUpdateApplied, false);
    assert.equal(finalized.variableUpdateStatus, 'failed');
    assert.match(finalized.variableUpdateWarning ?? '', /未找到已保存且完整可用的辅助 API 配置/);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testManualRefreshLatestAssistantVariableUpdateRunsSecondPass(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (!isStandaloneVariableUpdateRequest(body)) {
      throw new Error('expected variable update second pass request');
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content:
                '<UpdateVariable><Analysis>only english analysis here</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"手动刷新后结果"}]</JSONPatch></UpdateVariable>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main.example.com/v1/chat/completions',
      key: 'main-key',
      model: 'main-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant.example.com/v1/chat/completions',
        key: 'assistant-key',
        model: 'assistant-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    messagesStore.appendStandaloneMessage({
      role: 'user',
      raw_content: '我想继续推进剧情',
      content_text: '我想继续推进剧情',
      formatted: '我想继续推进剧情',
      action_options: [],
    });
    const assistantMessage = messagesStore.appendStandaloneMessage({
      role: 'assistant',
      raw_content: '<contenttext>这里是现有正文</contenttext>',
      content_text: '这里是现有正文',
      formatted: '这里是现有正文',
      action_options: [],
      variable_update_status: 'failed',
      variable_update_warning: '旧错误',
    });

    const refreshed = await actions.refreshLatestAssistantVariableUpdate();
    assert.equal(refreshed, true);

    const updatedMessage = messagesStore.getMessage(assistantMessage.message_id);
    assert.equal(updatedMessage?.variable_update_status, 'success');
    assert.equal(updatedMessage?.variable_update_warning, null);
    assert.ok(updatedMessage?.raw_content.includes('手动刷新后结果'));

    const statData = loadStandaloneStatData();
    assert.equal(statData.玩家.姓名, '手动刷新后结果');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testManualRefreshLatestAssistantVariableUpdateFailureClearsRunningState(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async () =>
    createMockFetchResponse({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      textData: 'assistant upstream error',
    })) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-timeout.example.com/v1/chat/completions',
      key: 'main-timeout-key',
      model: 'main-timeout-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-timeout.example.com/v1/chat/completions',
        key: 'assistant-timeout-key',
        model: 'assistant-timeout-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    messagesStore.appendStandaloneMessage({
      role: 'user',
      raw_content: '我想继续推进剧情',
      content_text: '我想继续推进剧情',
      formatted: '我想继续推进剧情',
      action_options: [],
    });
    const assistantMessage = messagesStore.appendStandaloneMessage({
      role: 'assistant',
      raw_content: '<contenttext>这里是现有正文</contenttext>',
      content_text: '这里是现有正文',
      formatted: '这里是现有正文',
      action_options: [],
      variable_update_status: 'failed',
      variable_update_warning: '旧错误',
    });

    // 补写请求失败不再抛错，只是把失败写进 warning 后走完收尾，所以流程本身返回 true。
    const refreshed = await actions.refreshLatestAssistantVariableUpdate('manual_variable_refresh_failure');
    assert.equal(refreshed, true);
    await flushScheduledUiEffects(8);

    const updatedMessage = messagesStore.getMessage(assistantMessage.message_id);
    assert.equal(updatedMessage?.variable_update_status, 'failed');
    assert.equal(messagesStore.standaloneAssistantGenerationBusy, false);
    assert.equal(messagesStore.hasRunningVariableUpdate, false);
    assert.equal(messagesStore.isStandaloneGenerationLocked, false);
    assert.match(updatedMessage?.variable_update_warning ?? '', /HTTP 500/);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnAppliesPatchOntoLiveStatDataReadAtApplyTime(): Promise<void> {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>apply onto live state</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"补丁结果"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [{ message: { content: '<contenttext>正文</contenttext>' } }],
      },
    });
  }) as typeof fetch;

  try {
    const inputStatData = createArchiveStatData('发送时角色');
    const liveStatData = createArchiveStatData('发送时角色');
    // 模拟「辅助 API 生成期间玩家在前端改了数据」：只改 live，输入快照保持不动。
    liveStatData.世界.空间定位.当前位置 = '生成期间前端改的基地';

    const outcome = await runStandaloneLocalTurn(
      createStandaloneTurnInput({
        statData: inputStatData,
        readLiveStatData: () => liveStatData,
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-live.example.com/v1/chat/completions',
            key: 'assistant-live-key',
            model: 'assistant-live-model',
            source: 'openai_compatible',
          },
        ],
      }),
    );

    const finalized = await outcome.finalizeVariableUpdate;

    assert.equal(finalized.variableUpdateApplied, true);
    assert.equal(finalized.variableUpdateStatus, 'success');
    // 补丁生效
    assert.equal(finalized.nextStatData.玩家.姓名, '补丁结果');
    // 前端改动保留 —— 证明补丁打在 readLiveStatData() 上，而不是输入快照上
    assert.equal(finalized.nextStatData.世界.空间定位.当前位置, '生成期间前端改的基地');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneLocalTurnFallsBackToInputStatDataWhenLiveReaderMissing(): Promise<void> {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>no live reader</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"缺省补丁结果"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [{ message: { content: '<contenttext>正文</contenttext>' } }],
      },
    });
  }) as typeof fetch;

  try {
    const inputStatData = createArchiveStatData('缺省角色');

    const outcome = await runStandaloneLocalTurn(
      createStandaloneTurnInput({
        statData: inputStatData,
        assistantApis: [
          {
            ...createDefaultApiConfig(),
            apiurl: 'https://assistant-default.example.com/v1/chat/completions',
            key: 'assistant-default-key',
            model: 'assistant-default-model',
            source: 'openai_compatible',
          },
        ],
      }),
    );

    const finalized = await outcome.finalizeVariableUpdate;

    assert.equal(finalized.variableUpdateApplied, true);
    assert.equal(finalized.nextStatData.玩家.姓名, '缺省补丁结果');
    // 不传 readLiveStatData 时应用基底回退到 input.statData，其余字段保持输入快照原样
    assert.equal(finalized.nextStatData.世界.空间定位.当前位置, '缺省角色的基地');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testManualRefreshLatestAssistantVariableUpdatePrefersStoredBaseSnapshot(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (!isStandaloneVariableUpdateRequest(body)) {
      throw new Error('expected variable update second pass request');
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content:
                '<UpdateVariable><Analysis>refresh from stored base</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"刷新结果"}]</JSONPatch></UpdateVariable>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-base.example.com/v1/chat/completions',
      key: 'main-base-key',
      model: 'main-base-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-base.example.com/v1/chat/completions',
        key: 'assistant-base-key',
        model: 'assistant-base-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    const userSnapshot = createArchiveStatData('用户快照角色');
    const storedBaseSnapshot = createArchiveStatData('基底角色');

    messagesStore.appendStandaloneMessage({
      role: 'user',
      raw_content: '我想继续推进剧情',
      content_text: '我想继续推进剧情',
      formatted: '我想继续推进剧情',
      action_options: [],
      stat_data_snapshot: userSnapshot,
    });
    const assistantMessage = messagesStore.appendStandaloneMessage({
      role: 'assistant',
      raw_content: '<contenttext>这里是现有正文</contenttext>',
      content_text: '这里是现有正文',
      formatted: '这里是现有正文',
      action_options: [],
      variable_update_status: 'failed',
      variable_update_warning: '旧错误',
      stat_data_snapshot: storedBaseSnapshot,
      variable_update_base_snapshot: storedBaseSnapshot,
    });

    const refreshed = await actions.refreshLatestAssistantVariableUpdate('manual_variable_refresh_stored_base');
    assert.equal(refreshed, true);

    const statData = loadStandaloneStatData();
    assert.equal(statData.玩家.姓名, '刷新结果');
    // 基点必须是消息上存的 variable_update_base_snapshot（'基底角色的基地'），
    // 而不是用户消息快照（'用户快照角色的基地'），也不是当前数据。
    assert.equal(statData.世界.空间定位.当前位置, '基底角色的基地');
    assert.equal(messagesStore.getMessage(assistantMessage.message_id)?.variable_update_status, 'success');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneResendPrefersSelectedUserMessageSnapshot(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;
  const expectedSnapshot = createArchiveStatData('重发前角色');
  const runtimeStatData = createArchiveStatData('当前运行时角色');
  let mainRequestBody: any = null;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>resend second pass</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"重发后角色"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    mainRequestBody = body;
    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: createAssistantReply('重发后的正文', '重发前角色'),
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const notificationStore = useNotificationStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-resend.example.com/v1/chat/completions',
      key: 'main-resend-key',
      model: 'main-resend-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-resend.example.com/v1/chat/completions',
        key: 'assistant-resend-key',
        model: 'assistant-resend-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    syncStandaloneRuntimeSessionStatData(expectedSnapshot, {
      preset: null,
      standaloneLocalContent: settingsStore.standaloneLocalContent,
      sendFullPreset: true,
    });

    const userMessage = messagesStore.appendStandaloneMessage({
      role: 'user',
      raw_content: '请重新发送这一层',
      content_text: '请重新发送这一层',
      formatted: '请重新发送这一层',
      action_options: [],
      stat_data_snapshot: expectedSnapshot,
    });
    messagesStore.appendStandaloneMessage({
      role: 'assistant',
      raw_content: createAssistantReply('旧回复正文', '旧回复角色'),
      content_text: '旧回复正文',
      formatted: '旧回复正文',
      action_options: ['1. 旧动作'],
      stat_data_snapshot: createArchiveStatData('旧回复角色'),
      variable_update_status: 'success',
    });

    syncStandaloneRuntimeSessionStatData(runtimeStatData, {
      preset: null,
      standaloneLocalContent: settingsStore.standaloneLocalContent,
      sendFullPreset: true,
    });

    const resendPromise = actions.resend(userMessage.message_id);
    notificationStore.resolveConfirm(true);
    const resent = await resendPromise;

    assert.equal(resent, true);
    assert.ok(mainRequestBody);
    const serializedMainMessages = JSON.stringify(mainRequestBody.messages);
    assert.match(serializedMainMessages, /请重新发送这一层/);
    assert.match(serializedMainMessages, /重发前角色/);
    assert.doesNotMatch(serializedMainMessages, /当前运行时角色/);

    const resentUser = messagesStore.messages.find(
      message => message.role === 'user' && message.raw_content === '请重新发送这一层',
    );
    assert.ok(resentUser);
    assert.equal(resentUser?.stat_data_snapshot?.玩家?.姓名, '重发前角色');
    assert.equal(loadStandaloneStatData().玩家.姓名, '重发后角色');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneRegeneratePrefersSelectedAssistantMessageSnapshot(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;
  const userSnapshot = createArchiveStatData('生成前角色');
  const assistantSnapshot = createArchiveStatData('目标AI快照');
  const runtimeStatData = createArchiveStatData('当前运行时AI角色');
  let mainRequestBody: any = null;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>regenerate second pass</Analysis><JSONPatch>[{"op":"replace","path":"/玩家/姓名","value":"重新生成后角色"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    mainRequestBody = body;
    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: createAssistantReply('重新生成正文', '目标AI快照'),
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const notificationStore = useNotificationStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-regenerate.example.com/v1/chat/completions',
      key: 'main-regenerate-key',
      model: 'main-regenerate-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-regenerate.example.com/v1/chat/completions',
        key: 'assistant-regenerate-key',
        model: 'assistant-regenerate-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    syncStandaloneRuntimeSessionStatData(userSnapshot, {
      preset: null,
      standaloneLocalContent: settingsStore.standaloneLocalContent,
      sendFullPreset: true,
    });

    messagesStore.appendStandaloneMessage({
      role: 'user',
      raw_content: '请重新生成上一条回复',
      content_text: '请重新生成上一条回复',
      formatted: '请重新生成上一条回复',
      action_options: [],
      stat_data_snapshot: userSnapshot,
    });
    const assistantMessage = messagesStore.appendStandaloneMessage({
      role: 'assistant',
      raw_content: createAssistantReply('旧AI正文', '目标AI快照'),
      content_text: '旧AI正文',
      formatted: '旧AI正文',
      action_options: ['1. 旧AI动作'],
      stat_data_snapshot: assistantSnapshot,
      variable_update_status: 'success',
    });

    syncStandaloneRuntimeSessionStatData(runtimeStatData, {
      preset: null,
      standaloneLocalContent: settingsStore.standaloneLocalContent,
      sendFullPreset: true,
    });

    const regeneratePromise = actions.regenerate(assistantMessage.message_id);
    notificationStore.resolveConfirm(true);
    const regenerated = await regeneratePromise;

    assert.equal(regenerated, true);
    assert.ok(mainRequestBody);
    assert.match(JSON.stringify(mainRequestBody.messages), /目标AI快照/);
    assert.doesNotMatch(JSON.stringify(mainRequestBody.messages), /当前运行时AI角色/);
    assert.equal(loadStandaloneStatData().玩家.姓名, '重新生成后角色');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneDeleteBlocksFormalDeletionWithoutSnapshot(): Promise<void> {
  resetStandaloneTestEnvironment();

  const settingsStore = useSettingsStore();
  const setupStore = useSetupStore();
  const messagesStore = useMessagesStore();
  const actions = useMessageActions();

  settingsStore.mainApi = {
    ...createDefaultApiConfig(),
    apiurl: 'https://main-delete.example.com/v1/chat/completions',
    key: 'main-delete-key',
    model: 'main-delete-model',
    source: 'openai_compatible',
    saved: true,
  };
  setupStore.selectedPreset = null;

  const existingSnapshot = createArchiveStatData('删除前角色');
  syncStandaloneRuntimeSessionStatData(existingSnapshot, {
    preset: null,
    standaloneLocalContent: settingsStore.standaloneLocalContent,
    sendFullPreset: true,
  });

  const userMessage = messagesStore.appendStandaloneMessage({
    role: 'user',
    raw_content: '测试删除保护',
    content_text: '测试删除保护',
    formatted: '测试删除保护',
    action_options: [],
    stat_data_snapshot: existingSnapshot,
  });
  messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: createAssistantReply('正式AI正文', '正式AI角色'),
    content_text: '正式AI正文',
    formatted: '正式AI正文',
    action_options: ['1. 正式动作'],
    variable_update_status: 'success',
    stat_data_snapshot: createArchiveStatData('正式AI角色'),
  });

  const formalUserMessage = messagesStore.getMessage(userMessage.message_id);
  assert.ok(formalUserMessage);
  if (formalUserMessage) {
    formalUserMessage.stat_data_snapshot = undefined;
  }

  const deleted = await actions.deleteFromHere(userMessage.message_id, true);
  assert.equal(deleted, false);
  assert.equal(messagesStore.messages.length, 2);
  assert.equal(loadStandaloneStatData().玩家.姓名, '删除前角色');
}

function testLotteryItemSkillRulesStayInSyncWithVariableUpdateRules(): void {
  // 抽奖请求单独抄了一份「物品与技能规则」（它不带 variable-update-rules）。
  // 两份的关键定义必须逐字一致：改了一处忘了另一处，这条会红。
  const sharedDefinitions = [
    "'普通' | '精良' | '稀有' | '史诗' | '传说'",
    '- 品质只能是: 普通/精良/稀有/史诗/传说 五个等级之一',
    '- ⚠️ 必须使用完整对象格式',
    '- 随身携带可即时使用:装备/证件/少量消耗品/工具/任务道具',
    "- 物品名称中绝对不可以包含'.'",
    '- ❌排除:大宗货物/商业库存/大型资产/生产设施',
    '特殊属性: string;  // 特殊效果或属性,初次生成后不可更改',
  ];

  for (const definition of sharedDefinitions) {
    assert.ok(
      variableUpdateRulesTemplate.includes(definition),
      `variable-update-rules.txt 缺少共享定义：${definition}`,
    );
    assert.ok(
      lotteryItemSkillRulesTemplate.includes(definition),
      `lottery-item-skill-rules.txt 缺少共享定义：${definition}`,
    );
  }

  // 技能生成时机一句两份**有意不同**：主链按「行动」、抽奖按「剧情」。
  // 不做一致性断言，但两份各自的表述仍要守住，谁误改都会红。
  assert.ok(
    variableUpdateRulesTemplate.includes('- 根据行动自动生成,名称具体(如"单手剑术")'),
    'variable-update-rules.txt 缺少技能生成时机的表述',
  );
  assert.ok(
    lotteryItemSkillRulesTemplate.includes('- 根据剧情生成,名称具体(如"单手剑术")'),
    'lottery-item-skill-rules.txt 缺少技能生成时机的表述',
  );
}

function testPlanLotteryDrawPityBoundaries(): void {
  const allQualities = new Set(['普通', '精良', '稀有', '史诗', '传说']);

  // 单抽：累计正好踩到阈值倍数才触发保底，触发后进度归零
  const singlePity = planLotteryDraw({ count: 1, pityCountBefore: 99 });
  assert.equal(singlePity.pityTriggered, true);
  assert.equal(singlePity.pityCountAfter, 0);
  assert.equal(singlePity.qualities[0], '传说');

  const singleMiss = planLotteryDraw({ count: 1, pityCountBefore: 0 });
  assert.equal(singleMiss.pityTriggered, false);
  assert.equal(singleMiss.pityCountAfter, 1);
  assert.ok(allQualities.has(singleMiss.qualities[0]!));

  // 十连跨阈值：本次跨越即触发，只在第 1 次强制传说，其余照常随机
  const crossing = planLotteryDraw({ count: 10, pityCountBefore: 95 });
  assert.equal(crossing.pityTriggered, true);
  assert.equal(crossing.qualities.length, 10);
  assert.equal(crossing.qualities[0], '传说');
  assert.equal(crossing.pityCountAfter, 5);
  for (const quality of crossing.qualities) {
    assert.ok(allQualities.has(quality));
  }

  // 十连正好踩到阈值：进度归零
  const exact = planLotteryDraw({ count: 10, pityCountBefore: 90 });
  assert.equal(exact.pityTriggered, true);
  assert.equal(exact.pityCountAfter, 0);

  // 十连未跨阈值：不触发，进度照常累加
  const noCross = planLotteryDraw({ count: 10, pityCountBefore: 50 });
  assert.equal(noCross.pityTriggered, false);
  assert.equal(noCross.pityCountAfter, 60);

  // 非法入参兜底：次数至少 1，进度不为负
  const clamped = planLotteryDraw({ count: 0, pityCountBefore: -5 });
  assert.equal(clamped.qualities.length, 1);
  assert.equal(clamped.pityTriggered, false);
  assert.equal(clamped.pityCountAfter, 1);
}

async function testLotteryPityRollsBackWithTimeline(): Promise<void> {
  resetStandaloneTestEnvironment();

  const settingsStore = useSettingsStore();
  const messagesStore = useMessagesStore();
  const lotteryStore = useLotteryStore();
  const actions = useMessageActions();

  // 抽奖进度要写进会话存档，没有会话时写入会失败，先建一个
  syncStandaloneRuntimeSessionStatData(createArchiveStatData('抽奖回退角色'), {
    preset: null,
    standaloneLocalContent: settingsStore.standaloneLocalContent,
    sendFullPreset: true,
  });

  messagesStore.appendStandaloneMessage({
    role: 'user',
    raw_content: '开场',
    content_text: '开场',
    formatted: '开场',
    action_options: [],
    stat_data_snapshot: createArchiveStatData('抽奖回退角色'),
  });
  messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: createAssistantReply('开场回复', '抽奖回退角色'),
    content_text: '开场回复',
    formatted: '开场回复',
    action_options: [],
    stat_data_snapshot: createArchiveStatData('抽奖回退角色'),
  });

  const firstLottery = messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: '抽奖结果一',
    content_text: '抽奖结果一',
    formatted: '抽奖结果一',
    action_options: [],
    lottery: true,
    lottery_state_snapshot: { 保底计数: 3 },
    stat_data_snapshot: createArchiveStatData('抽奖后一'),
  });
  const secondLottery = messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: '抽奖结果二',
    content_text: '抽奖结果二',
    formatted: '抽奖结果二',
    action_options: [],
    lottery: true,
    lottery_state_snapshot: { 保底计数: 5 },
    stat_data_snapshot: createArchiveStatData('抽奖后二'),
  });

  lotteryStore.applyState({ 保底计数: 5 });
  assert.equal(lotteryStore.pityCount, 5);

  // 删掉最后一条抽奖层：进度退回上一条抽奖层的快照
  assert.equal(await actions.deleteFromHere(secondLottery.message_id, true), true);
  assert.equal(lotteryStore.pityCount, 3);

  // 再删掉剩下的抽奖层：已无抽奖记录可依据，进度归零
  assert.equal(await actions.deleteFromHere(firstLottery.message_id, true), true);
  assert.equal(lotteryStore.pityCount, 0);
}

async function testStandaloneMessageActionsClearBusyStateAfterVariableUpdateFailure(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>failure path</Analysis><JSONPatch>[{"op":"replace","path":"/当前位置","value":"失败路径"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: '<contenttext>主回复已到达</contenttext><action_options>1. 继续观察</action_options>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-variable-failure.example.com/v1/chat/completions',
      key: 'main-variable-failure-key',
      model: 'main-variable-failure-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-variable-failure.example.com/v1/chat/completions',
        key: 'assistant-variable-failure-key',
        model: 'assistant-variable-failure-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    const sent = await actions.sendStandaloneUserMessage('测试变量失败后的收尾', 'variable_update_failure_test');

    assert.equal(sent, true);
    assert.equal(messagesStore.standaloneAssistantGenerationBusy, false);
    assert.equal(messagesStore.hasRunningVariableUpdate, false);
    assert.equal(messagesStore.isStandaloneGenerationLocked, false);

    const lastAssistantMessage = messagesStore.messages
      .filter(message => message.role === 'assistant')
      .slice()
      .reverse()[0];

    assert.ok(lastAssistantMessage);
    assert.equal(lastAssistantMessage?.content_text, '主回复已到达');
    assert.equal(lastAssistantMessage?.variable_update_status, 'failed');
    assert.match(lastAssistantMessage?.variable_update_warning ?? '', /Object target key does not exist|当前位置/);
    // 报错必须能定位：带上「第 N/M 条补丁（操作 + 完整路径）」，而不是只有一句「补丁无法应用」。
    assert.match(lastAssistantMessage?.variable_update_warning ?? '', /第 \d+\/\d+ 条补丁（.+）无法应用：/);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneMessageActionsClearBusyStateWhenSuccessSideEffectThrows(): Promise<void> {
  // 回归测试：主+副 API 都成功、变量更新成功写入消息后，若成功收尾里的副作用（如 refreshData）抛错，
  // 发送按钮仍必须恢复闲置态（busy 标志全部清零）。这是 “显示成功但按钮仍灰” bug 的锁定用例。
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content:
                  '<UpdateVariable><Analysis>ok</Analysis><JSONPatch>[{"op":"replace","path":"/当前位置","value":"成功路径"}]</JSONPatch></UpdateVariable>',
              },
            },
          ],
        },
      });
    }

    return createMockFetchResponse({
      jsonData: {
        choices: [
          {
            message: {
              content: '<contenttext>主回复已到达</contenttext><action_options>1. 继续观察</action_options>',
            },
          },
        ],
      },
    });
  }) as typeof fetch;

  const statDataStore = useStatDataStore();
  const originalRefreshData = statDataStore.refreshData;
  statDataStore.refreshData = (() => {
    throw new Error('injected refreshData failure');
  }) as typeof statDataStore.refreshData;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-side-effect.example.com/v1/chat/completions',
      key: 'main-side-effect-key',
      model: 'main-side-effect-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-side-effect.example.com/v1/chat/completions',
        key: 'assistant-side-effect-key',
        model: 'assistant-side-effect-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    const sent = await actions.sendStandaloneUserMessage('测试成功收尾副作用抛错', 'success_side_effect_test');

    // 即便 refreshData 抛错，发送流程也应完成，且所有忙碌标志清零，按钮恢复。
    assert.equal(sent, true);
    assert.equal(messagesStore.standaloneAssistantGenerationBusy, false);
    assert.equal(messagesStore.standaloneMainGenerationBusy, false);
    assert.equal(messagesStore.hasRunningVariableUpdate, false);
    assert.equal(messagesStore.isStandaloneGenerationLocked, false);

    const lastAssistantMessage = messagesStore.messages
      .filter(message => message.role === 'assistant')
      .slice()
      .reverse()[0];

    assert.ok(lastAssistantMessage);
    // 消息状态应已翻出 running（成功写入发生在副作用抛错之前）。
    assert.notEqual(lastAssistantMessage?.variable_update_status, 'running');
  } finally {
    statDataStore.refreshData = originalRefreshData;
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneMessageActionsClearBusyStateAfterVariableUpdateRequestFailure(): Promise<void> {
  resetStandaloneTestEnvironment();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));

    if (isStandaloneVariableUpdateRequest(body)) {
      return Promise.resolve(
        createMockFetchResponse({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          textData: 'assistant upstream error',
        }),
      );
    }

    return Promise.resolve(
      createMockFetchResponse({
        jsonData: {
          choices: [
            {
              message: {
                content: '<contenttext>主回复已到达</contenttext><action_options>1. 继续观察</action_options>',
              },
            },
          ],
        },
      }),
    );
  }) as typeof fetch;

  try {
    const settingsStore = useSettingsStore();
    const setupStore = useSetupStore();
    const messagesStore = useMessagesStore();
    const actions = useMessageActions();

    settingsStore.mainApi = {
      ...createDefaultApiConfig(),
      apiurl: 'https://main-variable-timeout.example.com/v1/chat/completions',
      key: 'main-variable-timeout-key',
      model: 'main-variable-timeout-model',
      source: 'openai_compatible',
      saved: true,
    };
    settingsStore.assistantApis = [
      {
        ...createDefaultApiConfig(),
        apiurl: 'https://assistant-variable-timeout.example.com/v1/chat/completions',
        key: 'assistant-variable-timeout-key',
        model: 'assistant-variable-timeout-model',
        source: 'openai_compatible',
        saved: true,
      },
    ];
    setupStore.selectedPreset = null;

    const sent = await actions.sendStandaloneUserMessage(
      '测试变量失败后的收尾',
      'variable_update_request_failure_test',
    );
    assert.equal(sent, true);
    await flushScheduledUiEffects(8);

    assert.equal(messagesStore.standaloneAssistantGenerationBusy, false);
    assert.equal(messagesStore.hasRunningVariableUpdate, false);
    assert.equal(messagesStore.isStandaloneGenerationLocked, false);

    const lastAssistantMessage = messagesStore.messages
      .filter(message => message.role === 'assistant')
      .slice()
      .reverse()[0];

    assert.ok(lastAssistantMessage);
    assert.equal(lastAssistantMessage?.content_text, '主回复已到达');
    assert.equal(lastAssistantMessage?.variable_update_status, 'failed');
    assert.match(lastAssistantMessage?.variable_update_warning ?? '', /HTTP 500/);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testStandaloneStatDataFallsBackFromLegacyStorageIntoRuntimeSession(): Promise<void> {
  resetStandaloneTestEnvironment();
  const legacyOnlyStatData = createArchiveStatData('旧存储角色');
  localStorage.setItem('th1980s:standalone-stat-data', JSON.stringify(legacyOnlyStatData));

  const loaded = loadStandaloneStatData();
  const runtimeSession = loadStandaloneRuntimeSession();

  assert.equal(loaded.玩家.姓名, '旧存储角色');
  assert.ok(runtimeSession);
  assert.equal(runtimeSession?.stat_data.玩家.姓名, '旧存储角色');
}

async function testLoadStandaloneMessagesRepairsMissingSnapshotsAndRegeneratesFormattedHtml(): Promise<void> {
  resetStandaloneTestEnvironment();

  const statData = createArchiveStatData('缺快照角色');
  ensureStandaloneRuntimeBootstrap(statData, {
    preset: null,
    standaloneLocalContent: resolveStoredStandaloneLocalContentSettings({
      storedSettings: { enabledAssets: {} },
      imagePromptEnabled: false,
      onlineModeEnabled: false,
    }),
    sendFullPreset: true,
  });

  localStorage.setItem(
    'th1980s:standalone-runtime-messages',
    JSON.stringify({
      session_id: loadStandaloneRuntimeSession()!.id,
      next_message_id: 2,
      records: [
        {
          message_id: 0,
          role: 'user',
          raw_content: '第一条用户消息',
          content_text: '第一条用户消息',
          formatted: '<img src=x onerror=alert(1)>',
          action_options: [],
          createdAt: '2026-04-15T00:00:00.000Z',
        },
        {
          message_id: 1,
          role: 'assistant',
          raw_content: '<contenttext>第二条助手消息</contenttext>',
          content_text: '第二条助手消息',
          formatted: '<script>alert(2)</script>',
          action_options: [],
          createdAt: '2026-04-15T00:00:01.000Z',
        },
      ],
    }),
  );

  const messagesStore = useMessagesStore();
  messagesStore.loadAllMessages();

  assert.equal(messagesStore.messages.length, 2);
  assert.equal(messagesStore.messages[0]?.stat_data_snapshot?.玩家?.姓名, '缺快照角色');
  assert.equal(messagesStore.messages[1]?.stat_data_snapshot?.玩家?.姓名, '缺快照角色');
  assert.doesNotMatch(messagesStore.messages[0]?.formatted ?? '', /onerror|<img/i);
  assert.doesNotMatch(messagesStore.messages[1]?.formatted ?? '', /<script/i);
  assert.match(messagesStore.messages[1]?.formatted ?? '', /第二条助手消息/);
}

function testArchiveSummaryToastFormattingEscapesHtml(): void {
  assert.equal(
    formatArchiveSummaryForToast('<img src=x onerror=alert(1)>&"\''),
    '&lt;img src=x onerror=alert(1)&gt;&amp;&quot;&#39;',
  );
}

function testArchiveFeedbackMessageKeySelection(): void {
  assert.equal(
    getStandaloneArchiveFeedbackMessageKey({
      scope: 'setup',
      mode: 'restore',
      outcome: {
        archiveId: 'archive-1',
        resumedImmediately: true,
        requiresSettingsResume: false,
      },
    }),
    'setup.standalone.archiveRestoreResumeNow',
  );
  assert.equal(
    getStandaloneArchiveFeedbackMessageKey({
      scope: 'setup',
      mode: 'import',
      outcome: {
        archiveId: 'archive-2',
        resumedImmediately: false,
        requiresSettingsResume: true,
      },
    }),
    'setup.standalone.archiveImportNeedsSettings',
  );
  assert.equal(
    getStandaloneArchiveFeedbackMessageKey({
      scope: 'contentCenter',
      mode: 'restore',
      outcome: {
        archiveId: 'archive-3',
        resumedImmediately: true,
        requiresSettingsResume: false,
      },
    }),
    'contentCenter.archiveRestoreResumeNow',
  );
  assert.equal(
    getStandaloneArchiveFeedbackMessageKey({
      scope: 'contentCenter',
      mode: 'import',
      outcome: {
        archiveId: 'archive-4',
        resumedImmediately: false,
        requiresSettingsResume: true,
      },
    }),
    'contentCenter.archiveImportNeedsSettings',
  );
}

function testDebugReplyWindow(): void {
  resetStandaloneTestEnvironment();
  const pass = {
    api_label: 'mock', api_mode: 'mock', requested_at: '2026-12-13T20:14:55.594Z',
    transport_mode: 'non_streaming' as const, request_messages: [], request_body_text: '{}',
    raw_response_text: '{}', extracted_text: 'ok',
  };
  const rows = Array.from({ length: MAX_DEBUG_REPLIES + 1 }, (_, message_id) => createMessage({
    role: 'assistant', message_id, createdAt: pass.requested_at, debug_trace: { review_pass: pass },
  }));
  assert.ok(hasDebugTrace(rows[0]));
  assert.ok(hasDebugTrace(createMessage({ debug_trace: { revise_pass: pass } })));
  assert.equal(hasDebugTrace(createMessage({ debug_trace: {} })), false);
  rememberDebugReplies('one', rows);
  const restored = rows.map(row => ({ ...row, debug_trace: undefined }));
  const latest = restored.at(-1)!;
  const replies = getDebugReplies('one', [...restored, createMessage({role: 'assistant'}), createMessage()]);
  assert.equal(replies.length, MAX_DEBUG_REPLIES);
  assert.equal(replies[0].message_id, latest.message_id);
  assert.equal(getDebugReplies('two', restored).length, 0);
  assert.equal(getDebugReplies('one', [{ ...latest, createdAt: '2026-12-13T20:15:00Z' }]).length, 0);
  rememberDebugReplies('one', [{ ...latest, debug_trace: { revise_pass: pass } }]);
  assert.deepEqual(debugPasses(getDebugReplies('one', [latest])[0]).map(p => p.kind), ['review', 'revise']);
  assert.equal(latest.debug_trace, undefined);
  const mixed = createMessage({role: 'assistant', debug_trace: {
    main_pass: pass, variable_update_pass: pass, assistant_api_pass: {...pass, api_label: 'preferred'},
  }});
  assert.equal(debugPasses(mixed).length, 2);
  assert.equal(debugPasses(mixed)[1].trace.api_label, 'preferred');
  const large = {
    ...pass,
    request_body_text: 'x'.repeat(200000),
    request_messages: [{ role: 'user' as const, content: 'input'.repeat(50000) }],
    extracted_text: 'reply'.repeat(50000),
  };
  const oversized = { ...latest, debug_trace: { main_pass: large, variable_update_pass: large } };
  rememberDebugReplies('one', [oversized]);
  const saved = getDebugReplies('one', [latest])[0];
  assert.deepEqual(debugPasses(saved).map(p => p.kind), ['main', 'variable', 'review', 'revise']);
  assert.match(saved.debug_trace!.main_pass!.extracted_text, /^reply.*已截断/s);
  assert.equal(large.extracted_text.length, 250000);
  assert.ok((localStorage.getItem('th1980s:standalone-ai-debug-history') ?? '').length <= 160000);
}

async function testStandaloneArchiveRoundTripDropsDebugTrace(): Promise<void> {
  const seeded = await seedStandaloneArchiveScenario({
    playerName: '调试归档角色',
    sendFullPreset: true,
    presetName: '调试归档预设',
  });

  const assistantMessage = seeded.messagesStore.messages.find(message => message.role === 'assistant');
  assert.ok(assistantMessage);
  seeded.messagesStore.patchMessageRecord(assistantMessage!.message_id, {
    debug_trace: {
      main_pass: {
        api_label: 'openai_compatible:archive-main-model',
        api_mode: 'openai_compatible',
        requested_at: '2026-04-09T00:00:00.000Z',
        transport_mode: 'non_streaming',
        request_messages: [
          { role: 'system', content: '系统归档调试' },
          { role: 'user', content: '用户归档调试' },
        ],
        request_body_text: '{"model":"archive-main-model"}',
        raw_response_text: '{"choices":[{"message":{"content":"<contenttext>归档前正文</contenttext>"}}]}',
        extracted_text: '<contenttext>归档前正文</contenttext>',
        error_message: null,
      },
      variable_update_pass: {
        api_label: 'openai_compatible:archive-assistant-model',
        api_mode: 'openai_compatible',
        requested_at: '2026-04-09T00:01:00.000Z',
        transport_mode: 'non_streaming',
        request_messages: [{ role: 'user', content: '变量更新归档调试' }],
        request_body_text: '{"model":"archive-assistant-model"}',
        raw_response_text: '{"choices":[{"message":{"content":"<UpdateVariable>[]</UpdateVariable>"}}]}',
        extracted_text: '<UpdateVariable>[]</UpdateVariable>',
        error_message: null,
      },
      assistant_api_pass: {
        api_label: 'openai_compatible:archive-script-assistant-model',
        api_mode: 'openai_compatible',
        requested_at: '2026-04-09T00:02:00.000Z',
        transport_mode: 'streaming',
        request_messages: [
          { role: 'user', content: '[当前变量快照 stat_data]\n{"玩家":{"姓名":"调试归档角色"}}' },
          { role: 'assistant', content: '主回复正文' },
          { role: 'user', content: '[mvu_update] 规则' },
        ],
        request_body_text: '{"model":"archive-script-assistant-model"}',
        raw_response_text:
          '{"choices":[{"message":{"content":"<UpdateVariable>[{\"op\":\"replace\",\"path\":\"/玩家/姓名\",\"value\":\"辅助归档成功\"}]</UpdateVariable>"}}]}',
        extracted_text:
          '<UpdateVariable>[{"op":"replace","path":"/玩家/姓名","value":"辅助归档成功"}]</UpdateVariable>',
        error_message: null,
      },
    },
  });

  const savedEntry = await saveStandaloneArchiveSnapshot();
  const autoEntry = await saveStandaloneAutoArchive();
  assert.equal(loadStandaloneRuntimeMessages()?.records.find(row => row.role === 'assistant')?.debug_trace, undefined);
  seeded.messagesStore.loadAllMessages();
  assert.equal(seeded.messagesStore.debugReplies[0]?.debug_trace?.main_pass?.api_label, 'openai_compatible:archive-main-model');
  for (const entry of [savedEntry, autoEntry]) {
    seeded.messagesStore.clearMessages();
    await restoreStandaloneArchiveById(entry.id);
    await flushScheduledUiEffects();

    const restoredAssistantMessage = seeded.messagesStore.messages.find(message => message.role === 'assistant');
    assert.ok(restoredAssistantMessage?.content_text);
    assert.equal(restoredAssistantMessage.debug_trace, undefined);
    const replies = seeded.messagesStore.debugReplies;
    assert.equal(replies.length, 1);
    assert.deepEqual(debugPasses(replies[0]).map(p => p.kind), ['main', 'variable']);
    assert.equal(replies[0].debug_trace?.main_pass?.request_messages[0].content, '系统归档调试');
  }
  const main = seeded.messagesStore.debugReplies[0].debug_trace!.main_pass!;
  seeded.messagesStore.patchMessageRecord(assistantMessage.message_id, {
    debug_trace: { review_pass: { ...main, api_label: 'review' } },
  });
  seeded.messagesStore.loadAllMessages();
  assert.deepEqual(debugPasses(seeded.messagesStore.debugReplies[0]).map(p => p.kind), ['main', 'variable', 'review']);
}

function testMessagesStoreAssistantApiDebugTraceEventBridge(): void {
  resetStandaloneTestEnvironment();
  const messagesStore = useMessagesStore();
  messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: '<contenttext>测试正文</contenttext>',
    content_text: '测试正文',
    formatted: '测试正文',
    action_options: [],
  });

  messagesStore.setupEventListeners();

  eventEmit('assistant_api_debug_trace_updated', {
    source: 'assistant_api',
    message_id: 0,
    debug_trace: {
      assistant_api_pass: {
        api_label: 'openai_compatible:event-bridge-model',
        api_mode: 'openai_compatible',
        requested_at: '2026-04-12T17:40:00.000Z',
        transport_mode: 'non_streaming',
        request_messages: [{ role: 'user', content: '事件桥测试' }],
        request_body_text: '{"model":"event-bridge-model"}',
        raw_response_text: '<UpdateVariable>[]</UpdateVariable>',
        extracted_text: '<UpdateVariable>[]</UpdateVariable>',
        error_message: null,
      },
    },
  });

  const updatedMessage = messagesStore.getMessage(0);
  assert.equal(updatedMessage?.debug_trace?.assistant_api_pass?.api_label, 'openai_compatible:event-bridge-model');
}

/**
 * 老数据自愈：流式响应的原始抄本（整条 SSE 转录，体积可达正文上百倍）在读到时就该被抹掉，
 * 而非流式的原始响应要保留——否则会把有用的排查信息一起清掉。
 */
function testMessagesStorePrunesLegacyStreamingRawResponseText(): void {
  resetStandaloneTestEnvironment();
  const messagesStore = useMessagesStore();

  messagesStore.appendStandaloneMessage({
    role: 'assistant',
    raw_content: '<contenttext>自愈正文</contenttext>',
    content_text: '自愈正文',
    formatted: '自愈正文',
    action_options: [],
  });

  const legacyStreamTranscript = `${'data: {"choices":[{"delta":{"content":"一"}}]}\n'.repeat(50)}data: [DONE]\n`;
  messagesStore.patchMessageRecord(0, {
    debug_trace: {
      main_pass: {
        api_label: 'openai_compatible:legacy-stream-model',
        api_mode: 'openai_compatible',
        requested_at: '2026-09-01T00:00:00.000Z',
        transport_mode: 'streaming',
        request_messages: [{ role: 'user', content: '老数据' }],
        request_body_text: '{"model":"legacy-stream-model"}',
        raw_response_text: legacyStreamTranscript,
        extracted_text: '自愈正文',
        error_message: null,
      },
      variable_update_pass: {
        api_label: 'openai_compatible:legacy-non-stream-model',
        api_mode: 'openai_compatible',
        requested_at: '2026-09-01T00:01:00.000Z',
        transport_mode: 'non_streaming',
        request_messages: [{ role: 'user', content: '老数据' }],
        request_body_text: '{"model":"legacy-non-stream-model"}',
        raw_response_text: '{"choices":[{"message":{"content":"<UpdateVariable>[]</UpdateVariable>"}}]}',
        extracted_text: '<UpdateVariable>[]</UpdateVariable>',
        error_message: null,
      },
    },
  });

  // 模拟升级前仍将调试内容写在运行消息里的版本。
  const legacy = loadStandaloneRuntimeMessages()!;
  legacy.records[0].debug_trace = messagesStore.getMessage(0)!.debug_trace;
  localStorage.setItem('th1980s:standalone-runtime-messages', JSON.stringify(legacy));
  localStorage.removeItem('th1980s:standalone-ai-debug-history');
  messagesStore.loadAllMessages();

  const reloaded = messagesStore.debugReplies[0];
  assert.equal(reloaded?.debug_trace?.main_pass?.raw_response_text, '');
  assert.equal(
    reloaded?.debug_trace?.variable_update_pass?.raw_response_text,
    '{"choices":[{"message":{"content":"<UpdateVariable>[]</UpdateVariable>"}}]}',
  );

  // 盘上也要跟着瘦下来，不能只在内存里清
  const persisted = JSON.parse(localStorage.getItem('th1980s:standalone-runtime-messages') ?? '{}') as {
    records?: Array<{ debug_trace?: { main_pass?: { raw_response_text?: string } } }>;
  };
  assert.equal(persisted.records?.[0]?.debug_trace, undefined);
  messagesStore.loadAllMessages();
  assert.equal(messagesStore.debugReplies[0]?.debug_trace?.main_pass?.raw_response_text, '');
}

async function testAssistantApiMalformedReplyTraceIsDroppedFromArchive(): Promise<void> {
  const seeded = await seedStandaloneArchiveScenario({
    playerName: '坏格式调试角色',
    sendFullPreset: true,
    presetName: '坏格式调试预设',
  });

  const assistantMessage = seeded.messagesStore.messages.find(message => message.role === 'assistant');
  assert.ok(assistantMessage);

  seeded.messagesStore.patchMessageRecord(assistantMessage!.message_id, {
    debug_trace: {
      assistant_api_pass: {
        api_label: 'openai_compatible:malformed-reply-model',
        api_mode: 'openai_compatible',
        requested_at: '2026-04-12T17:41:00.000Z',
        transport_mode: 'streaming',
        request_messages: [{ role: 'user', content: '坏格式回复调试' }],
        request_body_text: '{"model":"malformed-reply-model"}',
        raw_response_text: '<Analysis>坏格式</Analysis>',
        extracted_text: '<Analysis>坏格式</Analysis>',
        error_message: '辅助 API 回复中未找到 <UpdateVariable> 标签内容',
      },
    },
  });

  const savedEntry = await saveStandaloneArchiveSnapshot();
  seeded.messagesStore.clearMessages();

  await restoreStandaloneArchiveById(savedEntry.id);
  await flushScheduledUiEffects();

  const restoredAssistantMessage = seeded.messagesStore.messages.find(message => message.role === 'assistant');
  // 存档不打包调试记录：坏格式回复的排查信息同样不进存档
  assert.ok(restoredAssistantMessage);
  assert.equal(restoredAssistantMessage?.debug_trace, undefined);
}

/**
 * 老存档自愈：历史存档里打包的调试记录在启动时被剔掉，且只跑一次（靠标记跳过）。
 */
async function testStandaloneArchiveDebugTracesArePrunedOnStartup(): Promise<void> {
  resetStandaloneTestEnvironment();
  await seedStandaloneArchiveScenario({
    playerName: '自愈存档角色',
    sendFullPreset: true,
    presetName: '自愈存档预设',
  });

  const savedEntry = await saveStandaloneArchiveSnapshot();
  const storageKey = `th1980s:standalone-archive:${savedEntry.id}`;

  const injectLegacyDebugTrace = () => {
    const payload = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as {
      floorSnapshots?: Array<Record<string, unknown>>;
    };
    payload.floorSnapshots?.forEach(snapshot => {
      snapshot.debug_trace = {
        main_pass: {
          api_label: 'openai_compatible:legacy-archive-model',
          api_mode: 'openai_compatible',
          requested_at: '2026-09-01T00:00:00.000Z',
          transport_mode: 'streaming',
          request_messages: [{ role: 'user', content: '老存档' }],
          request_body_text: '{"model":"legacy-archive-model"}',
          raw_response_text: 'data: {"choices":[{"delta":{"content":"一"}}]}\n',
          extracted_text: '老存档正文',
          error_message: null,
        },
      };
    });
    localStorage.setItem(storageKey, JSON.stringify(payload));
  };

  injectLegacyDebugTrace();
  await pruneStandaloneArchiveDebugTraces();

  const prunedPayload = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as {
    floorSnapshots?: Array<{ debug_trace?: unknown }>;
  };
  assert.ok(prunedPayload.floorSnapshots?.length);
  assert.ok(prunedPayload.floorSnapshots?.every(snapshot => !snapshot.debug_trace));

  // 只跑一次：留了标记，之后再塞老数据也不会被处理
  injectLegacyDebugTrace();
  await pruneStandaloneArchiveDebugTraces();
  const untouchedPayload = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as {
    floorSnapshots?: Array<{ debug_trace?: unknown }>;
  };
  assert.ok(untouchedPayload.floorSnapshots?.some(snapshot => snapshot.debug_trace));
}

async function testWritingPresetEnding(): Promise<void> {
  resetStandaloneTestEnvironment();
  const retired = new Set(['547f9afc-dc18-47a9-9ef9-5c2424bac440', 'a0ec4c1c-01d0-49af-9411-7e85a742fe6b']);
  const { prompts, prompt_order } = standaloneTavernPresetDocument;
  assert.ok(!prompts!.some(prompt => retired.has(prompt.identifier!)));
  assert.ok(!prompt_order!.some(group => group.order!.some(item => retired.has(item.identifier!))));
  const ordered = resolveOrderedStandaloneTavernPrompts();
  const ending = ordered[ordered.length - 1];
  assert.equal(ending.identifier, '47f77220-9dcb-49c4-a47a-3b3bf3a5a727');
  assert.equal(ending.enabledInOrder, true);
  const messages = buildMainTurnPrompt(createStandaloneTurnInput()).messages;
  assert.deepEqual(messages[messages.length - 1], { role: 'user', content: '开始回复' });
  assert.equal(messages.filter(message => message.content === '开始回复').length, 1);
}

async function testWritingPresetTemplate(): Promise<void> {
  resetStandaloneTestEnvironment();
  const original = JSON.stringify(standaloneTavernPresetDocument);
  const draft = createWritingDraft(standaloneTavernPresetDocument);
  const enabled = (group: string[]) => writingRules(draft).filter(rule => rule.enabled && group.includes(rule.id)).map(rule => rule.id);
  assert.deepEqual(enabled(perspectives), [perspectives[2]]);
  assert.deepEqual(enabled(styles), []);
  assert.deepEqual(readWordRange(draft), { min: 300, max: 1200 });
  for (const id of perspectives) {
    chooseWritingOption(draft, perspectives, id);
    assert.deepEqual(enabled(perspectives), [id]);
  }
  chooseWritingOption(draft, perspectives, perspectives[1]);
  chooseWritingOption(draft, styles, styles[0]);
  chooseWritingOption(draft, styles, styles[1]);
  assert.deepEqual(enabled(styles), [styles[1]]);
  chooseWritingOption(draft, styles, '');
  assert.deepEqual(enabled(styles), []);
  chooseWritingOption(draft, styles, styles[1]);
  assert.equal(setWordRange(draft, 600, 500), false);
  assert.equal(setWordRange(draft, 0, 500), false);
  assert.equal(setWordRange(draft, 1.5, 500), false);
  assert.deepEqual(readWordRange(draft), { min: 300, max: 1200 });
  assert.equal(setWordRange(draft, 500, 900), true);
  addWritingRule(draft, { identifier: 'custom:test', content: 'PLAYER_CUSTOM_RULE', role: 'user' });
  assert.equal(JSON.stringify(standaloneTavernPresetDocument), original);
  assert.deepEqual(loadStandaloneTavernPresetLibrary(), {
    activePresetId: STANDALONE_TAVERN_PRESET_BUILTIN_ID, importedPresets: [],
  });
  try {
    const saved = saveImportedStandaloneTavernPreset({ sourceName: 'my preset', document: draft.document, activate: true });
    assert.equal(loadStandaloneTavernPresetLibrary().activePresetId, saved.id);
    chooseWritingOption(draft, perspectives, perspectives[0]);
    const text = buildMainTurnPrompt(createStandaloneTurnInput()).messages.map(message => message.content).join('\n');
    assert.ok(text.includes(templateRule(perspectives[1]).content!));
    assert.ok(!text.includes(templateRule(perspectives[2]).content!));
    assert.ok(text.includes(templateRule(styles[1]).content!));
    assert.ok(text.includes(templateRule('8d5683c4-35f8-4935-9c6c-9d553cfdde57').content!));
    assert.match(text, /500\s*到\s*900/);
    assert.ok(text.includes('PLAYER_CUSTOM_RULE'));

    selectStandaloneTavernPreset(STANDALONE_TAVERN_PRESET_BUILTIN_ID);
    const edited = createWritingDraft(saved.document);
    const style = writingRules(edited).find(rule => rule.id === styles[1])!;
    style.prompt.content = 'MY_EDITED_STYLE';
    chooseWritingOption(edited, styles, styles[0]);
    chooseWritingOption(edited, styles, styles[1]);
    updateImportedStandaloneTavernPreset({ presetId: saved.id, document: edited.document });
    const library = loadStandaloneTavernPresetLibrary();
    assert.equal(library.activePresetId, STANDALONE_TAVERN_PRESET_BUILTIN_ID);
    assert.equal(library.importedPresets.length, 1);
    assert.equal(JSON.stringify(standaloneTavernPresetDocument), original);
    selectStandaloneTavernPreset(saved.id);
    const messages = buildMainTurnPrompt(createStandaloneTurnInput()).messages;
    assert.equal(messages.filter(message => message.content === 'MY_EDITED_STYLE').length, 1);
    assert.ok(!messages.some(message => message.content === templateRule(styles[1]).content));

    chooseWritingOption(edited, styles, customStyleId);
    const customStyle = writingRules(edited).find(rule => rule.id === customStyleId)!;
    customStyle.prompt.content = 'MY_CUSTOM_STYLE';
    updateImportedStandaloneTavernPreset({ presetId: saved.id, document: edited.document });
    const customMessages = buildMainTurnPrompt(createStandaloneTurnInput()).messages;
    const styleIndex = customMessages.findIndex(message => message.content === 'MY_CUSTOM_STYLE');
    assert.ok(styleIndex > 0);
    assert.equal(customMessages[styleIndex].role, 'user');
    assert.equal(customMessages[styleIndex + 1].content, templateRule('ee023364-37d8-4481-82ca-76d9bb62c2f2').content);
    assert.ok(!customMessages.some(message => message.content === 'MY_EDITED_STYLE'));
  } finally {
    resetStandaloneTestEnvironment();
  }
}

async function testWritingPresetImport(): Promise<void> {
  const prompts = [{ identifier: 'other', content: 'OTHER' }, { identifier: 'rule', content: 'FROM_FILE' }];
  const document = { prompts, prompt_order: [
    { character_id: 100000, order: [{ identifier: 'other', enabled: true }] },
    { character_id: '100001', order: [{ identifier: 'rule', enabled: true }] },
  ] };
  const draft = importWritingDraft(document);
  assert.ok(draft);
  assert.deepEqual(resolveOrderedStandaloneTavernPrompts(draft.document).map(rule => rule.identifier), ['rule']);
  chooseWritingOption(draft, perspectives, perspectives[0]);
  chooseWritingOption(draft, styles, styles[0]);
  assert.ok(setWordRange(draft, 300, 700));
  assert.deepEqual(writingRules(draft).filter(rule => rule.enabled).map(rule => rule.id), ['rule', perspectives[0], styles[0], wordCountId]);
  const first = writingRules(draft)[0];
  first.prompt.content = '';
  assert.equal(writingRules(draft)[0].id, 'rule');
  assert.equal(prompts[1].content, 'FROM_FILE');
  const customRange = createWritingDraft({ prompts: [{ identifier: wordCountId, content: '2 到 3 段', enabled: true }] });
  assert.equal(readWordRange(customRange), null);
  assert.equal(setWordRange(customRange, 200, 800), false);
  assert.equal(customRange.prompts[0].content, '2 到 3 段');
  const simple = importWritingDraft({ prompts: [{ identifier: 'only', content: 'SINGLE' }] });
  assert.ok(simple && writingRules(simple)[0].enabled);
  for (const invalid of [null, {}, { prompts: [null] }, { prompts: [prompts[0], prompts[0]] },
    { prompts: [{ identifier: 'empty', content: '  ' }] }, { prompts: [{ identifier: 'rule', content: 42 }] },
    { prompts, prompt_order: [{ order: [{ identifier: 'missing' }] }] },
    { prompts, prompt_order: [{ order: [{ identifier: 'rule', enabled: 'false' }] }] },
  ]) assert.equal(importWritingDraft(invalid), null);
}

async function testWritingPresetHistory(): Promise<void> {
  resetStandaloneTestEnvironment();
  const prior = createMessage({ message_id: 1, role: 'assistant', content_text: 'PREVIOUS_TURN' });
  const latest = createMessage({ message_id: 2, content_text: 'CURRENT_TURN' });
  const input = createStandaloneTurnInput({ messages: [prior, latest], latestUserMessage: latest, mainApiNote: 'NOTE_END' });
  try {
    for (const slots of [[], [false], [true], [true, true]]) {
      const item = saveImportedStandaloneTavernPreset({
        sourceName: 'history-test',
        document: {
          prompts: [
            { identifier: 'chatHistory', marker: true },
            { identifier: 'rule', role: 'user', content: 'RULE_TEXT' },
          ],
          prompt_order: [{ order: [
            ...slots.map(enabled => ({ identifier: 'chatHistory', enabled })),
            { identifier: 'rule', enabled: true },
          ] }],
        },
      });
      selectStandaloneTavernPreset(item.id);
      const text = buildMainTurnPrompt(input).messages.map(message => message.content);
      const turns = text.filter(value => ['PREVIOUS_TURN', 'CURRENT_TURN', 'RULE_TEXT'].includes(value));
      assert.deepEqual(turns, slots.includes(true)
        ? ['PREVIOUS_TURN', 'CURRENT_TURN', 'RULE_TEXT']
        : ['RULE_TEXT', 'PREVIOUS_TURN', 'CURRENT_TURN']);
      assert.ok(text[text.length - 1].includes('NOTE_END'));
    }
  } finally {
    selectStandaloneTavernPreset(STANDALONE_TAVERN_PRESET_BUILTIN_ID);
  }
}

/**
 * 导入预设时只留用得上的字段：提示词条目 + 排序表，原始预设里的 extensions 不落盘。
 * 那些扩展字段（正则脚本、内嵌世界书、插件配置）我们一处都没读，单份能占近 1 MB。
 */
async function testImportedTavernPresetDropsUnusedTopLevelFields(): Promise<void> {
  resetStandaloneTestEnvironment();

  const fatDocument = {
    prompts: [{ identifier: 'main', name: '主提示词', enabled: true, role: 'system', content: '正文内容' }],
    prompt_order: [{ order: [{ identifier: 'main', enabled: true }] }],
    extensions: { regex_scripts: [{ scriptName: '大脚本', findRegex: 'x'.repeat(5000) }] },
  } as unknown as StandaloneTavernPresetDocument;

  saveImportedStandaloneTavernPreset({ sourceName: '带扩展字段的预设.json', document: fatDocument });

  const library = loadStandaloneTavernPresetLibrary();
  assert.equal(library.importedPresets.length, 1);
  const savedDocument = library.importedPresets[0].document as Record<string, unknown>;
  assert.deepEqual(Object.keys(savedDocument).sort(), ['prompt_order', 'prompts']);
  assert.equal(savedDocument.extensions, undefined);
  // 提示词内容原样保留
  assert.equal((savedDocument.prompts as Array<{ content: string }>)[0].content, '正文内容');
}

/**
 * 预设库自愈：老数据里整份存盘的预设，启动时被裁掉冗余字段，且只跑一次（靠标记跳过）。
 */
async function testStandaloneTavernPresetLibraryIsSlimmedOnStartup(): Promise<void> {
  resetStandaloneTestEnvironment();

  const legacyLibrary = {
    activePresetId: 'builtin:standalone-main',
    importedPresets: [
      {
        id: 'imported:legacy:1',
        sourceName: '老预设.json',
        importedAt: '2026-09-01T00:00:00.000Z',
        document: {
          prompts: [{ identifier: 'main', name: '主提示词', enabled: true, role: 'system', content: '老正文' }],
          prompt_order: [{ order: [{ identifier: 'main', enabled: true }] }],
          extensions: { blob: 'z'.repeat(20000) },
        },
      },
    ],
  };
  const storageKey = 'th1980s:standalone-tavern-preset-library';
  localStorage.setItem(storageKey, JSON.stringify(legacyLibrary));

  pruneStandaloneTavernPresetLibraryOversizedFields();

  const slimmed = loadStandaloneTavernPresetLibrary();
  assert.equal(slimmed.importedPresets.length, 1);
  const slimmedDocument = slimmed.importedPresets[0].document as Record<string, unknown>;
  assert.deepEqual(Object.keys(slimmedDocument).sort(), ['prompt_order', 'prompts']);
  assert.equal((slimmedDocument.prompts as Array<{ content: string }>)[0].content, '老正文');

  // 只跑一次：留了标记，之后再塞老数据也不会被处理
  localStorage.setItem(storageKey, JSON.stringify(legacyLibrary));
  pruneStandaloneTavernPresetLibraryOversizedFields();
  const untouched = loadStandaloneTavernPresetLibrary();
  const untouchedDocument = untouched.importedPresets[0].document as Record<string, unknown>;
  assert.ok(untouchedDocument.extensions);
}

/**
 * 单条测试的超时上限。
 *
 * 为什么必须有：一旦有测试挂住（比如死等一个永远不来的结果），
 * 没有超时的话，事件循环一空 node 就以「成功」退出，**后面所有测试被静默吞掉、
 * CI 还显示绿**。加上它，挂住的测试会变成一条明确的失败，后面的照跑。
 *
 * 可用 STANDALONE_TEST_TIMEOUT_MS 临时覆盖。
 */
const STANDALONE_TEST_TIMEOUT_MS = Number(process.env.STANDALONE_TEST_TIMEOUT_MS) || 90_000;

/**
 * 看门狗必须用「测试跑之前就抓好的」定时器。
 *
 * 有些测试会替换 `globalThis.setTimeout`（例如快进防抖窗口）；
 * 如果看门狗现取 `setTimeout`，就会被它们顺手改掉，秒判「超时」——
 * 变成被测对象把裁判也一起改了。这里在模块加载时就抓死。
 */
const standaloneTestSetTimeout = globalThis.setTimeout;

function withStandaloneTestTimeout(promise: Promise<void>, label: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = standaloneTestSetTimeout(() => {
      reject(new Error(`测试超时（${STANDALONE_TEST_TIMEOUT_MS}ms 内没有结束）：${label}`));
    }, STANDALONE_TEST_TIMEOUT_MS);

    promise.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      error => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

type StandaloneTestGlobalSnapshot = {
  fetch: typeof globalThis.fetch;
  setTimeout: typeof globalThis.setTimeout;
  windowSetTimeout: typeof globalThis.setTimeout | undefined;
};

/**
 * 跑挂的测试走不到自己的 `finally`，会把改过的全局（假请求、被压成 0ms 的定时器）
 * 泄漏给后面所有测试，让失败原因没法读。所以每条测试前后都整体还原一次。
 */
function captureStandaloneTestGlobals(): StandaloneTestGlobalSnapshot {
  const windowLike = (globalThis as { window?: { setTimeout?: typeof globalThis.setTimeout } }).window;

  return {
    fetch: globalThis.fetch,
    setTimeout: globalThis.setTimeout,
    windowSetTimeout: windowLike?.setTimeout,
  };
}

function restoreStandaloneTestGlobals(snapshot: StandaloneTestGlobalSnapshot): void {
  globalThis.fetch = snapshot.fetch;
  globalThis.setTimeout = snapshot.setTimeout;

  const windowLike = (globalThis as { window?: { setTimeout?: typeof globalThis.setTimeout } }).window;
  if (windowLike && snapshot.windowSetTimeout) {
    windowLike.setTimeout = snapshot.windowSetTimeout;
  }
}

function testStandaloneSnapshotTrimFollowsChainRules(): void {
  const statData = {
    设置: { 生存系统模式: '生存模式', 积分系统: { $内部标记: 3, 商城刷新: true } },
    世界: { $time: 1, 时间系统: { 当前时间: '1985-03-12' } },
    玩家: { 姓名: '测试玩家', 生存状态: { 血量: 90, 体力值: 70, 饥饿值: 60, 口渴值: 50 } },
    人物档案: {
      NPC_1: { 姓名: '老周', 重要NPC: true, 生存状态: { 血量: 80, 体力值: 60, 饥饿值: 40, 口渴值: 30 }, $time: 2 },
      NPC_2: { 姓名: '王丽', 重要NPC: false, _关注: false, 生存状态: { 血量: 50, 体力值: 40 }, $time: 3 },
      NPC_3: { 姓名: '陈叔', 重要NPC: false, _关注: false, 生存状态: { 血量: 30, 体力值: 20 }, $time: 4 },
    },
    商城: { 物品: { 商品1: { 价格: 100 } }, 技能: { 技能1: { 价格: 500 } } },
  };

  const settings = normalizeStandaloneSnapshotTrimSettings({});
  const main = buildStandaloneSnapshotForChain({ statData, settings, chain: 'main' });
  const update = buildStandaloneSnapshotForChain({
    statData,
    settings,
    chain: 'variable_update',
    texts: ['老周推门进来，把帽子放在柜台上。'],
  });

  const mainSnapshot = main.snapshot as Record<string, any>;
  const updateSnapshot = update.snapshot as Record<string, any>;

  // 两条链都带缩进输出（compact=false，嵌套层级可见）、都剔 `$` 前缀（含内层）、商城都只留两个空路径
  assert.equal(main.compact, false);
  assert.equal(update.compact, false);
  assert.equal('$time' in (mainSnapshot['世界'] as Record<string, unknown>), false);
  assert.equal('$time' in (mainSnapshot['人物档案']['NPC_1'] as Record<string, unknown>), false);
  assert.deepEqual(mainSnapshot['商城'], { 物品: {}, 技能: {} });
  assert.deepEqual(updateSnapshot['商城'], { 物品: {}, 技能: {} });

  // 正文链：不裁 NPC、剔除「设置」
  assert.equal('设置' in mainSnapshot, false);
  assert.deepEqual(Object.keys(mainSnapshot['人物档案']), ['NPC_1', 'NPC_2', 'NPC_3']);

  // 辅助链：保留「设置」（模型要回写积分开关），但「设置」内部的 `$` 字段同样剔除
  assert.equal('设置' in updateSnapshot, true);
  assert.deepEqual(Object.keys(updateSnapshot['设置']['积分系统']), ['商城刷新']);
  // 辅助链：只留在场 NPC —— 老周被正文提到；另外两人不在场被裁
  assert.deepEqual(Object.keys(updateSnapshot['人物档案']), ['NPC_1']);

  // 生存模式：两条链都全留生存状态
  assert.deepEqual(Object.keys(mainSnapshot['玩家']['生存状态']), ['血量', '体力值', '饥饿值', '口渴值']);

  // 真状态与存档一个字节都不能动
  assert.deepEqual(Object.keys(statData['人物档案']), ['NPC_1', 'NPC_2', 'NPC_3']);
  assert.equal(statData['设置']['积分系统']['$内部标记'], 3);
  assert.equal(statData['世界']['$time'], 1);
}

function testStandaloneSnapshotTrimRemovesCompletedTodosFromModelSnapshots(): void {
  const statData = {
    设置: { 生存系统模式: '关闭' },
    玩家: {
      姓名: '测试玩家',
      记事本: {
        待办事项: {
          已完成事项: { 状态: '已完成' },
          进行中事项: { 状态: '进行中' },
          已取消事项: { 状态: '已取消' },
          未标状态事项: {},
        },
      },
    },
  };
  const settings = normalizeStandaloneSnapshotTrimSettings({});

  for (const chain of ['main', 'variable_update'] as const) {
    const snapshot = buildStandaloneSnapshotForChain({ statData, settings, chain }).snapshot as Record<string, any>;
    const todos = snapshot['玩家']['记事本']['待办事项'];

    assert.deepEqual(Object.keys(todos), ['进行中事项', '已取消事项', '未标状态事项']);
  }

  // 过滤仅作用于独立快照，不能删除玩家存档里的事项。
  assert.ok(statData['玩家']['记事本']['待办事项']['已完成事项']);
}

function testStandaloneSnapshotTrimKeepsEveryNpcWhenNothingMatches(): void {
  const statData = {
    设置: { 生存系统模式: '关闭' },
    玩家: { 姓名: '测试玩家', 生存状态: { 血量: 90 } },
    人物档案: {
      NPC_1: { 姓名: '老周' },
      NPC_2: { 姓名: '王丽' },
    },
  };
  const settings = normalizeStandaloneSnapshotTrimSettings({});

  // 正文里一个名字都没提到 → 整轮不裁 NPC
  const noMatch = buildStandaloneSnapshotForChain({
    statData,
    settings,
    chain: 'variable_update',
    texts: ['她靠在窗边，没有回头。'],
  }).snapshot as Record<string, any>;
  assert.deepEqual(Object.keys(noMatch['人物档案']), ['NPC_1', 'NPC_2']);

  // 待扫描文本为空 → 同样不裁
  const noText = buildStandaloneSnapshotForChain({
    statData,
    settings,
    chain: 'variable_update',
    texts: [],
  }).snapshot as Record<string, any>;
  assert.deepEqual(Object.keys(noText['人物档案']), ['NPC_1', 'NPC_2']);

  // 生存关闭 → 玩家与 NPC 的生存状态整块不发
  assert.equal('生存状态' in noMatch['玩家'], false);
}

function testStandaloneSnapshotTrimSurvivalModes(): void {
  const settings = normalizeStandaloneSnapshotTrimSettings({});
  const buildFor = (mode: string) =>
    buildStandaloneSnapshotForChain({
      statData: {
        设置: { 生存系统模式: mode },
        玩家: { 姓名: '测试玩家', 生存状态: { 血量: 90, 体力值: 70, 饥饿值: 60, 口渴值: 50 } },
        人物档案: {
          NPC_1: { 姓名: '老周', 生存状态: { 血量: 80, 体力值: 60, 饥饿值: 40, 口渴值: 30 } },
        },
      },
      settings,
      chain: 'main',
    }).snapshot as Record<string, any>;

  const basic = buildFor('基础模式');
  assert.deepEqual(Object.keys(basic['玩家']['生存状态']), ['血量', '体力值']);
  assert.deepEqual(Object.keys(basic['人物档案']['NPC_1']['生存状态']), ['血量', '体力值']);

  const off = buildFor('关闭');
  assert.equal('生存状态' in off['玩家'], false);
  assert.equal('生存状态' in off['人物档案']['NPC_1'], false);

  const full = buildFor('生存模式');
  assert.deepEqual(Object.keys(full['玩家']['生存状态']), ['血量', '体力值', '饥饿值', '口渴值']);

  assert.equal(isStandaloneSurvivalDisabled({ 设置: { 生存系统模式: '关闭' } }), true);
  assert.equal(isStandaloneSurvivalDisabled({ 设置: { 生存系统模式: '基础模式' } }), false);
  assert.equal(isStandaloneSurvivalDisabled({}), true);
}

function testStandaloneSnapshotTrimAlwaysApplies(): void {
  const statData = {
    设置: { 生存系统模式: '关闭' },
    玩家: { 姓名: '测试玩家', 生存状态: { 血量: 90, 体力值: 70, 饥饿值: 60, 口渴值: 50 } },
    人物档案: { NPC_1: { 姓名: '老周', $time: 2 }, NPC_2: { 姓名: '王丽', $time: 3 } },
    商城: { 物品: { 商品1: { 价格: 100 } }, 技能: { 技能1: { 价格: 500 } } },
    $foo: 1,
  };
  const settings = normalizeStandaloneSnapshotTrimSettings({});

  // 正文链：带缩进输出、剔 `$` 前缀、剔「设置」、商城塌成两个空路径、生存状态按模式裁
  const main = buildStandaloneSnapshotForChain({ statData, settings, chain: 'main' });
  const mainSnapshot = main.snapshot as Record<string, any>;
  assert.equal(main.compact, false);
  assert.equal('$foo' in mainSnapshot, false);
  assert.equal('$time' in mainSnapshot['人物档案']['NPC_1'], false);
  assert.equal('设置' in mainSnapshot, false);
  assert.deepEqual(mainSnapshot['商城'], { 物品: {}, 技能: {} });
  assert.equal('生存状态' in mainSnapshot['玩家'], false);
  // 正文链不裁 NPC
  assert.deepEqual(Object.keys(mainSnapshot['人物档案']), ['NPC_1', 'NPC_2']);

  // 辅助链：保留「设置」，按在场名单裁 NPC
  const update = buildStandaloneSnapshotForChain({
    statData,
    settings,
    chain: 'variable_update',
    texts: ['老周推门进来。'],
  });
  const updateSnapshot = update.snapshot as Record<string, any>;
  assert.equal('设置' in updateSnapshot, true);
  assert.deepEqual(Object.keys(updateSnapshot['人物档案']), ['NPC_1']);

  // 真状态一个字节都不能动
  assert.equal(statData['玩家']['生存状态']['血量'], 90);
  assert.equal(statData['$foo'], 1);
  assert.equal(statData['商城']['物品']['商品1']['价格'], 100);
  assert.deepEqual(Object.keys(statData['人物档案']), ['NPC_1', 'NPC_2']);
}

function testStandaloneSnapshotTrimDefaultsToEnabled(): void {
  // 用户开关默认打开；缺失或无效的旧设置不改变发送行为。
  assert.equal(normalizeStandaloneSnapshotTrimSettings({}).trimNpc, true);
  assert.equal(normalizeStandaloneSnapshotTrimSettings({ trimNpc: false }).trimNpc, false);
  assert.equal(normalizeStandaloneSnapshotTrimSettings({ trimNpc: 'yes' }).trimNpc, true);

  // 关掉「只发在场 NPC」后辅助链也不裁 NPC —— 其余裁剪照旧
  const statData = {
    设置: { 生存系统模式: '关闭' },
    玩家: { 姓名: '测试玩家', 生存状态: { 血量: 90 } },
    人物档案: { NPC_1: { 姓名: '老周' }, NPC_2: { 姓名: '王丽' } },
    $foo: 1,
  };
  const snapshot = buildStandaloneSnapshotForChain({
    statData,
    settings: normalizeStandaloneSnapshotTrimSettings({ trimNpc: false }),
    chain: 'variable_update',
    texts: ['老周推开门。'],
  }).snapshot as Record<string, any>;

  assert.deepEqual(Object.keys(snapshot['人物档案']), ['NPC_1', 'NPC_2']);
  assert.equal('设置' in snapshot, true);
  assert.equal('$foo' in snapshot, false);
  assert.equal('生存状态' in snapshot['玩家'], false);
}

function testPlayerDataTogglesOnlyTrimStoryPrompts(): void {
  const statData = getStandaloneTestSchema().parse({
    玩家: {
      姓名: '测试玩家',
      技能系统: { 独有技能标记: { 品质: '普通', 描述: '技能描述标记' } },
      物品栏: { 独有物品标记: { 数量: 2 } },
    },
  });
  const before = JSON.stringify(statData);
  const message = createMessage({ stat_data_snapshot: statData, variable_update_base_snapshot: statData });
  const messagesBefore = JSON.stringify(message);

  for (const sendPlayerSkills of [true, false]) {
    for (const sendPlayerItems of [true, false]) {
      const snapshotTrim = normalizeStandaloneSnapshotTrimSettings({ sendPlayerSkills, sendPlayerItems });
      const input = createStandaloneTurnInput({
        statData,
        snapshotTrim,
        messages: [message],
        localContentCustomEntries: normalizeLocalContentEntriesInput([
          { name: '快照宏测试', content: '{{format_message_variable::stat_data}}', route: 'shared', enabled: true },
        ]),
      });
      const main = buildMainTurnPrompt(input)
        .messages.map(item => item.content)
        .join('\n');
      assert.equal(main.includes('独有技能标记'), sendPlayerSkills);
      assert.equal(main.includes('独有物品标记'), sendPlayerItems);
      const update = buildVariableUpdateSecondPassPrompt({ ...input, assistantContentText: '正文' })
        .messages.map(item => item.content)
        .join('\n');
      assert.ok(update.includes('独有技能标记'));
      assert.ok(update.includes('独有物品标记'));

      const otherRequest = buildStandaloneSnapshotForChain({
        statData,
        settings: snapshotTrim,
        chain: 'main',
        preservePlayerData: true,
      }).snapshot;
      assert.ok(JSON.stringify(otherRequest).includes('独有技能标记'));
      assert.ok(JSON.stringify(otherRequest).includes('独有物品标记'));
    }
  }
  assert.equal(JSON.stringify(statData), before);
  assert.equal(JSON.stringify(message), messagesBefore);
}

async function testPlayerDataTogglesPersistAndDefaultToSending(): Promise<void> {
  resetStandaloneTestEnvironment();
  const key = 'tavern_helper_settings_诸界穿越模拟器_NW';
  localStorage.setItem(key, JSON.stringify({ snapshotTrim: { trimNpc: false } }));
  const settings = useSettingsStore();
  assert.deepEqual(settings.snapshotTrim, { trimNpc: false, sendPlayerSkills: true, sendPlayerItems: true });
  settings.snapshotTrim.sendPlayerSkills = false;
  settings.snapshotTrim.sendPlayerItems = false;
  await nextTick();
  const stored = JSON.parse(localStorage.getItem(key) ?? '{}');
  assert.deepEqual(stored.snapshotTrim, { trimNpc: false, sendPlayerSkills: false, sendPlayerItems: false });
  setActivePinia(createPinia());
  assert.deepEqual(useSettingsStore().snapshotTrim, stored.snapshotTrim);
  assert.deepEqual(normalizeStandaloneSnapshotTrimSettings({ sendPlayerSkills: 'false', sendPlayerItems: null }), {
    trimNpc: true,
    sendPlayerSkills: true,
    sendPlayerItems: true,
  });
}

async function testPlayerDataTogglesStillAllowVariableSkillAndItemChanges(): Promise<void> {
  resetStandaloneTestEnvironment();
  const statData = getStandaloneTestSchema().parse({
    玩家: {
      技能系统: { 旧技能标记: { 品质: '普通' } },
      物品栏: { 消耗物品标记: { 数量: 2 }, 移除物品标记: { 数量: 1 } },
    },
  });
  const before = JSON.stringify(statData);
  const patch = [
    { op: 'remove', path: '/玩家/技能系统/旧技能标记' },
    { op: 'insert', path: '/玩家/技能系统/新技能标记', value: { 品质: '精良' } },
    { op: 'delta', path: '/玩家/物品栏/消耗物品标记/数量', value: -1 },
    { op: 'remove', path: '/玩家/物品栏/移除物品标记' },
    { op: 'insert', path: '/玩家/物品栏/新物品标记', value: { 数量: 3 } },
  ];
  const requests: string[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    requests.push(JSON.stringify(body.messages));
    const content = isStandaloneVariableUpdateRequest(body)
      ? `<UpdateVariable><Analysis>测试变量增减</Analysis><JSONPatch>${JSON.stringify(patch)}</JSONPatch></UpdateVariable>`
      : '<contenttext>继续剧情。</contenttext>';
    return createMockFetchResponse({ jsonData: { choices: [{ message: { content } }] } });
  }) as typeof fetch;
  try {
    const input = createStandaloneTurnInput({
      statData,
      snapshotTrim: normalizeStandaloneSnapshotTrimSettings({ sendPlayerSkills: false, sendPlayerItems: false }),
    });
    input.assistantApis = input.mainApis;
    const outcome = await runStandaloneLocalTurn(input);
    const finalized = await outcome.finalizeVariableUpdate;
    assert.equal(requests.length, 2);
    assert.ok(!requests[0].includes('旧技能标记'));
    assert.ok(!requests[0].includes('消耗物品标记'));
    assert.ok(requests[1].includes('旧技能标记'));
    assert.ok(requests[1].includes('消耗物品标记'));
    assert.equal(finalized.variableUpdateStatus, 'success');
    assert.equal(finalized.variableUpdateApplied, true);
    assert.deepEqual(Object.keys(finalized.nextStatData.玩家.技能系统), ['新技能标记']);
    assert.equal(finalized.nextStatData.玩家.物品栏.消耗物品标记.数量, 1);
    assert.equal(finalized.nextStatData.玩家.物品栏.新物品标记.数量, 3);
    assert.equal('移除物品标记' in finalized.nextStatData.玩家.物品栏, false);
    assert.equal(JSON.stringify(statData), before);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function testStandaloneBm25SearchAndTokenize(): void {
  const tokens = tokenizeStandaloneText('测试英文 hello world 123 与中文血玉佩，张掌柜在客栈');
  assert.ok(tokens.includes('hello'));
  assert.ok(tokens.includes('world'));
  assert.ok(tokens.includes('123'));
  assert.ok(tokens.includes('血玉'));
  assert.ok(tokens.includes('玉佩'));
  assert.ok(tokens.includes('掌柜'));
  // 停用词被过滤
  assert.ok(!tokens.includes('在'));
  assert.ok(!tokens.includes('与'));

  const docs = [
    { id: 1, text: '第1回：老周在田间耕作，偶遇路过的商队。' },
    { id: 2, text: '第2回：张掌柜在破庙偶遇重伤的主角，交出血玉佩相认。' },
    { id: 3, text: '第3回：主角在客栈饮酒休息，向小二打听京城消息。' },
  ];

  const results = searchStandaloneBm25(docs, '破庙里的血玉佩，找张掌柜');
  assert.ok(results.length > 0);
  assert.equal(results[0].id, 2);
  assert.ok(results[0].score > 0);
}

function testStandalonePriorSummaryBm25Recall(): void {
  const latestUserMessage = createMessage({
    message_id: 31,
    role: 'user',
    content_text: '掌柜的，你还记得当年在破庙托付给我的血玉佩吗？',
  });
  const history: MessageRecord[] = [];

  for (let round = 1; round <= 15; round += 1) {
    let summary = `第${round}轮：主角在城中游历，处理各种琐碎日常事务。`;
    if (round === 3) {
      summary = '第3轮：张掌柜在城郊破庙托付血玉佩给主角，约定日后以此为凭。';
    }
    history.push(
      createMessage({ message_id: round * 2 - 1, role: 'user', content_text: `第${round}轮输入` }),
      createMessage({
        message_id: round * 2,
        role: 'assistant',
        content_text: `第${round}轮正文`,
        summary_content: summary,
      }),
    );
  }

  const combined = buildMainTurnPrompt(
    createStandaloneTurnInput({
      messages: [...history, latestUserMessage],
      latestUserMessage,
    }),
  )
    .messages.map(message => message.content)
    .join('\n\n');

  assert.ok(combined.includes('[前情提要]'));
  // 关键远期记忆（第3轮血玉佩）必须被成功召回
  assert.ok(combined.includes('破庙托付血玉佩'));
  // 最近 2 轮未归档小总结作为保底也应在其中（第10轮、第11轮未归档）
  assert.ok(combined.includes('第11轮：主角在城中游历'));
  // 中间无关琐事（如第5轮）不应全塞进来
  assert.ok(!combined.includes('第5轮：主角在城中游历'));
}

function testStandaloneSnapshotTrimSlimsAbsentNpcs(): void {
  const statData = {
    设置: { 生存系统模式: '关闭' },
    世界: {
      空间定位: { 当前位置: '悦来客栈·大堂' },
    },
    玩家: { 姓名: '测试玩家' },
    人物档案: {
      NPC_1: {
        姓名: '老周',
        重要NPC: false,
        个人信息: {
          当前位置: '悦来客栈·大堂',
          当前想法: '想跟主角喝一杯',
          心理创伤: '早年战乱丧妻',
        },
        重要经历: ['曾被流马贼抢劫'],
      },
      NPC_2: {
        姓名: '王丽',
        重要NPC: false,
        个人信息: {
          当前位置: '城南药铺',
          当前想法: '药草快卖完了',
          心理创伤: '害怕打雷',
        },
        重要经历: ['救治过中毒猎户'],
      },
      NPC_3: {
        姓名: '赵六',
        重要NPC: true,
        个人信息: {
          当前位置: '边境荒漠',
          当前想法: '准备深入大漠寻宝',
          心理创伤: '被同门背叛',
        },
        重要经历: ['在大漠击退狼群'],
      },
    },
    商城: { 物品: {}, 技能: {} },
  };

  const settings = normalizeStandaloneSnapshotTrimSettings({});
  const result = buildStandaloneSnapshotForChain({
    statData,
    settings,
    chain: 'main',
    texts: ['我看着王丽，问她药方准备得怎么样了。'],
  });

  const snapshot = result.snapshot as Record<string, any>;
  const npcs = snapshot['人物档案'];

  assert.deepEqual(Object.keys(npcs), ['NPC_1', 'NPC_2', 'NPC_3']);

  // 在场 NPC（老周同场景、王丽名字提及）深层字段保留
  assert.equal(npcs['NPC_1']['个人信息']['当前想法'], '想跟主角喝一杯');
  assert.deepEqual(npcs['NPC_1']['重要经历'], ['曾被流马贼抢劫']);
  assert.equal(npcs['NPC_2']['个人信息']['当前想法'], '药草快卖完了');
  assert.deepEqual(npcs['NPC_2']['重要经历'], ['救治过中毒猎户']);

  // 不在场 NPC（赵六）深层冗余字段被瘦身清除
  assert.equal('当前想法' in npcs['NPC_3']['个人信息'], false);
  assert.equal('心理创伤' in npcs['NPC_3']['个人信息'], false);
  assert.equal('重要经历' in npcs['NPC_3'], false);
  assert.equal(npcs['NPC_3']['姓名'], '赵六');
  assert.equal(npcs['NPC_3']['个人信息']['当前位置'], '边境荒漠');
}

function testStandalonePatchGuardDropsUnderscoreAndSurvivalPaths(): void {
  const patch = [
    { op: 'replace' as const, path: '/玩家/生存状态/血量', value: 1 },
    { op: 'delta' as const, path: '/人物档案/NPC_1/_关注', value: 1 },
    { op: 'replace' as const, path: '/人物档案/NPC_1/关系数据/好感度', value: 40 },
    { op: 'move' as const, from: '/人物档案/NPC_1/_关注', to: '/人物档案/NPC_1/关系数据/好感度' },
  ];
  const readTarget = (operation: (typeof patch)[number]): string =>
    'path' in operation ? operation.path : operation.from;

  // 只拦生存状态
  const survivalOnly = filterVariableUpdatePatch(patch, { blockUnderscoreKeys: false, blockSurvivalPaths: true });
  assert.deepEqual(survivalOnly.map(readTarget), [
    '/人物档案/NPC_1/_关注',
    '/人物档案/NPC_1/关系数据/好感度',
    '/人物档案/NPC_1/_关注',
  ]);

  // 两个护栏都开 → 只剩那条正常的好感度写入
  const both = filterVariableUpdatePatch(patch, { blockUnderscoreKeys: true, blockSurvivalPaths: true });
  assert.deepEqual(both.map(readTarget), ['/人物档案/NPC_1/关系数据/好感度']);

  // 都不开 → 原样返回
  assert.equal(filterVariableUpdatePatch(patch, { blockUnderscoreKeys: false, blockSurvivalPaths: false }), patch);
}

/**
 * 补丁格式修复层：只整形外壳，不碰内容。
 *
 * 覆盖三条：① 合法补丁原样放行（不进修复层）② 五种外壳畸形能救回
 * ③ 值里本来就有的中文标点必须逐字保留 ④ 结构非法（缺 op）不该硬救。
 */
function testVariableUpdatePatchTextRescue(): void {
  const timePath = '/世界/时间系统/当前时间';
  const eraPath = '/世界/时间系统/纪元名称';
  const op = `{"op":"replace","path":"${timePath}","value":"1985-03-02"}`;
  const good = `[${op}]`;

  // ① 合法补丁：不该被当成修复对象，内容逐字不变
  const plain = resolvePatchTextWithRescue(good);
  assert.equal(plain.rescued, false);
  assert.deepEqual(plain.steps, []);
  assert.equal(plain.text, good);

  // ② 五种外壳畸形各来一个
  const cases: Array<[string, string, string]> = [
    ['代码围栏', '```json\n' + good + '\n```', '去掉代码围栏'],
    ['全角标点', `［{"op"："replace"，"path"："${timePath}"，"value"："1985-03-02"}］`, '全角标点转半角'],
    ['夹带说明文字', `好的，本回合变量更新如下：\n${good}\n以上。`, '抠出 JSON 内容'],
    ['行注释', `[\n// 本回合时间推进\n${op}\n]`, '去掉注释'],
    ['块注释', `[/* 时间推进 */${op}]`, '去掉注释'],
    ['尾逗号', `[${op},]`, '去掉多余的逗号'],
  ];

  for (const [name, malformed, expectedStep] of cases) {
    const resolution = resolvePatchTextWithRescue(malformed);
    assert.equal(resolution.rescued, true, `${name} 应该被救回`);
    assert.ok(resolution.steps.includes(expectedStep), `${name} 的留痕应包含「${expectedStep}」`);
    // 救回后必须能通过项目真实的补丁校验，并且内容与期望一致
    assert.deepEqual(JSON.parse(resolution.text), [{ op: 'replace', path: timePath, value: '1985-03-02' }]);
  }

  // ③ 值里本来就有中文标点：只去尾逗号，值必须逐字保留
  const valueWithPunctuation = `[{"op":"replace","path":"${eraPath}","value":"他说：“好，明天见”"},]`;
  const preserved = resolvePatchTextWithRescue(valueWithPunctuation);
  assert.equal(preserved.rescued, true);
  assert.deepEqual(preserved.steps, ['去掉多余的逗号']);
  assert.deepEqual(JSON.parse(preserved.text), [{ op: 'replace', path: eraPath, value: '他说：“好，明天见”' }]);

  // ④ 模型把数组包在对象里 → 取出里层数组，并留下说明
  const wrapped = `{"patch":${good}}`;
  const unwrapped = resolvePatchTextWithRescue(wrapped);
  assert.equal(unwrapped.rescued, true);
  assert.deepEqual(unwrapped.steps, ['取出被包住的补丁数组']);
  assert.deepEqual(JSON.parse(unwrapped.text), [{ op: 'replace', path: timePath, value: '1985-03-02' }]);

  // ⑤ 结构非法（JSON 合法但缺 op）：不该硬救，应原样交回让上层按原有口径报错
  const invalidStructure = `[{"path":"${timePath}","value":"1985-03-02"}]`;
  const notRescued = resolvePatchTextWithRescue(invalidStructure);
  assert.equal(notRescued.rescued, false);
  assert.deepEqual(notRescued.steps, []);
  assert.equal(notRescued.text, invalidStructure);
}

/**
 * 补丁报错必须能一眼定位（而不是只说「键不存在」）。
 *
 * 覆盖三条真实踩过的坑：
 * ① `replace` 打到一个「挂在下层对象里」的键 —— 报错要写出正确路径，
 *    否则看着像字段名写错，来回找也看不出问题；
 * ② 下一层有多个同名键（歧义）—— 宁可不给路径，也不能给错的（给错 = 引导改坏数据）；
 * ③ `insert` 打到一个已存在的键 —— 报错要指明改用 replace / 换编号。
 */
function testVariableUpdatePatchErrorHints(): void {
  const state = getStandaloneTestSchema().parse({
    人物档案: {
      NPC_1: { 姓名: '甲' },
      NPC_2: { 姓名: '乙' },
    },
  });

  const readError = (patch: unknown): string => {
    try {
      applyVariableUpdatePatch(state, patch as Parameters<typeof applyVariableUpdatePatch>[1]);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
    throw new Error('预期这条补丁会失败，但它通过了');
  };

  // ① 下一层里唯一命中 → 直接给出正确路径
  const nested = readError([{ op: 'replace', path: '/人物档案/NPC_1/当前状态', value: '在文渊阁' }]);
  assert.match(nested, /Object target key does not exist: 当前状态/);
  assert.match(nested, /正确路径应为 \/人物档案\/NPC_1\/个人信息\/当前状态/);
  assert.match(nested, /replace 只能改已存在的键/);

  // ② 两个 NPC 里都有「生存状态」→ 有歧义，不给路径
  const ambiguous = readError([{ op: 'replace', path: '/人物档案/生存状态', value: 'x' }]);
  assert.match(ambiguous, /Object target key does not exist: 生存状态/);
  assert.equal(ambiguous.includes('正确路径'), false);

  // ③ insert 打到已存在的键 → 指明改用 replace
  const existing = readError([{ op: 'insert', path: '/人物档案/NPC_2', value: { 姓名: '丙' } }]);
  assert.match(existing, /Object target key already exists: NPC_2/);
  assert.match(existing, /覆盖已存在的对象请用 replace/);
}

/**
 * 补丁路径修复：漏写中间层时按数据实际结构补回来（不限定根）。
 *
 * 覆盖：
 * ① 漏 `个人信息` 层 → 补全，且补全后的补丁真能写进正确位置（值不变）；
 * ② 漏 `关系数据` 层（好感度）同样能补；
 * ③ 玩家侧漏 `货币资源` / `生存状态` 层 → 补全；
 * ④ 世界侧漏 `时间系统` 层 → 补全；
 * ⑤ 本来就对的路径、顶层合法字段 → 不动（不误伤）；
 * ⑥ 补不了的情形（字段不存在 / 断点不止一处 / 没给数据）原样放行，让上层按原口径报错。
 */
function testVariableUpdatePatchMissingLayerRescue(): void {
  const state = getStandaloneTestSchema().parse({
    玩家: { 姓名: '测试' },
    人物档案: {
      NPC_1: { 姓名: '甲' },
    },
  });

  // ① 漏 `个人信息` 层 → 补全
  const missingInfo = `[{"op":"replace","path":"/人物档案/NPC_1/当前状态","value":"在文渊阁"}]`;
  const infoResolved = resolvePatchTextWithRescue(missingInfo, state);
  assert.equal(infoResolved.rescued, true);
  assert.deepEqual(infoResolved.steps, ['补全漏写的中间层']);
  assert.deepEqual(JSON.parse(infoResolved.text), [
    { op: 'replace', path: '/人物档案/NPC_1/个人信息/当前状态', value: '在文渊阁' },
  ]);

  const afterInfo = applyVariableUpdatePatch(state, JSON.parse(infoResolved.text));
  const npc = (afterInfo.人物档案 as Record<string, any>).NPC_1;
  assert.equal(npc.个人信息.当前状态, '在文渊阁');

  // ② 漏 `关系数据` 层 → 补全
  const missingRelation = `[{"op":"delta","path":"/人物档案/NPC_1/好感度","value":5}]`;
  const relationResolved = resolvePatchTextWithRescue(missingRelation, state);
  assert.equal(relationResolved.rescued, true);
  assert.deepEqual(JSON.parse(relationResolved.text), [
    { op: 'delta', path: '/人物档案/NPC_1/关系数据/好感度', value: 5 },
  ]);

  // ③ 玩家侧：漏 `货币资源` / `生存状态` 层
  const playerCases: Array<[string, string]> = [
    ['/玩家/主货币/数量', '/玩家/货币资源/主货币/数量'],
    ['/玩家/血量', '/玩家/生存状态/血量'],
  ];
  for (const [wrong, right] of playerCases) {
    const resolved = resolvePatchTextWithRescue(`[{"op":"replace","path":"${wrong}","value":1}]`, state);
    assert.equal(resolved.rescued, true, `${wrong} 应该被补全`);
    assert.deepEqual(JSON.parse(resolved.text), [{ op: 'replace', path: right, value: 1 }]);
  }

  // ④ 世界侧：漏 `时间系统` 层
  const worldResolved = resolvePatchTextWithRescue(
    `[{"op":"replace","path":"/世界/当前时间","value":"1985-03-02"}]`,
    state,
  );
  assert.equal(worldResolved.rescued, true);
  assert.deepEqual(JSON.parse(worldResolved.text), [
    { op: 'replace', path: '/世界/时间系统/当前时间', value: '1985-03-02' },
  ]);

  // ⑤ 本来就对的路径 / 顶层合法字段：不动
  const alreadyCorrect = `[{"op":"replace","path":"/人物档案/NPC_1/个人信息/当前状态","value":"在文渊阁"}]`;
  const correctResolved = resolvePatchTextWithRescue(alreadyCorrect, state);
  assert.equal(correctResolved.rescued, false);
  assert.equal(correctResolved.text, alreadyCorrect);
  assert.equal(
    resolvePatchTextWithRescue(`[{"op":"replace","path":"/人物档案/NPC_1/姓名","value":"乙"}]`, state).rescued,
    false,
  );
  assert.equal(resolvePatchTextWithRescue(`[{"op":"replace","path":"/玩家/姓名","value":"乙"}]`, state).rescued, false);

  // ⑥-1 字段名本身就不存在 → 不动
  const unknownField = `[{"op":"replace","path":"/人物档案/NPC_1/不存在的字段","value":"x"}]`;
  assert.equal(resolvePatchTextWithRescue(unknownField, state).rescued, false);

  // ⑥-2 断点不止一处（补一层仍解析不到）→ 不动，保留原报错
  assert.equal(
    resolvePatchTextWithRescue(`[{"op":"replace","path":"/玩家/主货币/数量/数值","value":1}]`, state).rescued,
    false,
  );

  // ⑥-3 没给数据 → 不动（保持旧行为）
  assert.equal(resolvePatchTextWithRescue(missingInfo).rescued, false);
}

function testVariableUpdateFormatHidesSurvivalRulesByMode(): void {
  const enabledMap = { 'variable-update-format': true, 'variable-update-rules': false };
  // 只取「变量输出格式」这一块 —— 同一次请求里还有当前变量快照块，它天然带「生存系统模式」字样，
  // 混在一起断言会误判。
  const renderFor = (mode: string): string => {
    const blocks = resolveStandaloneLocalContentBlocks({
      route: 'variable_update',
      enabledMap,
      preset: null,
      renderContext: {
        statData: { 设置: { 生存系统模式: mode }, 玩家: { 姓名: '测试玩家' } },
        messages: [],
        latestUserMessage: null,
        worldDifficulty: '普通',
      },
    });
    return blocks.filter(block => block.startsWith('[本地内容:变量输出格式]')).join('\n');
  };

  const off = renderFor('关闭');
  assert.ok(off.includes('变量输出格式'));
  assert.equal(off.includes('生存'), false);
  assert.equal(off.toLowerCase().includes('survival'), false);

  // 开启（基础 / 生存）：都保留生存自检那句。
  // 具体字段清单（血量 / 体力 / 饥饿 / 口渴）在 variable-update-rules 里按模式切换，
  // 本文件只留一句笼统约束，故两种开启模式的输出一致。
  for (const mode of ['基础模式', '生存模式']) {
    assert.ok(renderFor(mode).includes('survival changes must match action logic'));
  }
}

/**
 * 正文标签补齐（完整回复）：模型偶尔漏写 `<contenttext>` 包裹，正文裸在
 * `</analysis_block>` 与 `<summary>` 之间。
 *
 * 覆盖四条：① 带标签时行为不变 ② 漏写包裹时按非正文块边界把正文框回来
 * ③ `<texttoimage>` 只去外衣、里面的生图提示词保留 ④ 标签在但内容为空时不乱兜底。
 */
function testTaggedReplyRescuesMissingContentTextWrapper(): void {
  // ① 正常带标签：解析结果与老口径一致
  const tagged = parseTaggedAssistantReply('<contenttext>正文</contenttext>\n<summary>总结</summary>');
  assert.equal(tagged.contentText, '正文');
  assert.equal(tagged.summaryContent, '总结');

  // ② 漏写包裹：正文夹在 </analysis_block> 与 <summary> 之间
  const bare = [
    '<analysis_block>',
    '[场景锚定]',
    '</analysis_block>',
    '正文第一段。',
    '',
    '正文第二段。',
    '<summary>',
    '- 时间：1990年5月14日',
    '</summary>',
    '<action_options>',
    '1. 老实回答',
    '2. 试探性提议',
    '</action_options>',
  ].join('\n');

  const rescued = parseTaggedAssistantReply(bare);
  assert.equal(rescued.contentText, '正文第一段。\n\n正文第二段。');
  assert.equal(rescued.thinkContent, '[场景锚定]');
  assert.equal(rescued.summaryContent, '- 时间：1990年5月14日');
  assert.deepEqual(rescued.actionOptions, ['1. 老实回答', '2. 试探性提议']);

  // ③ <texttoimage> 是生图内容块的外衣：只去标签，image### 提示词留在正文里
  const withImageWrapper = [
    '正文段落。',
    '<texttoimage>',
    'image### a young man ###',
    '</texttoimage>',
    '<summary>总结</summary>',
  ].join('\n');
  assert.equal(parseTaggedAssistantReply(withImageWrapper).contentText, '正文段落。\n\nimage### a young man ###');

  // ④ 标签在、内容为空：不拿别的块来凑，正文就该是空
  const emptyTagged = parseTaggedAssistantReply('<contenttext></contenttext>\n<summary>只有总结</summary>');
  assert.equal(emptyTagged.contentText, '');
  assert.equal(emptyTagged.summaryContent, '只有总结');
}

/**
 * 正文标签补齐（流式）：流式输出中途块可能还没闭合，
 * 那种半截块不能闪进正文预览。
 */
function testStreamingTaggedReplyRescuesMissingContentTextWrapper(): void {
  // ① 正文已吐完，<summary> 刚开头还没闭合 → 从开标签处截断
  const partialSummary = '<analysis_block>思考</analysis_block>\n正文。\n<summary>\n- 时间：1990';
  assert.equal(parseStreamingTaggedAssistantReply(partialSummary).contentText, '正文。');

  // ② 行动选项半截同理
  const partialOptions = '<analysis_block>思考</analysis_block>\n正文。\n<action_options>\n1. 选项';
  assert.equal(parseStreamingTaggedAssistantReply(partialOptions).contentText, '正文。');

  // ③ 正文标签开了没闭合 → 沿用原有「未闭合开标签」口径
  assert.equal(parseStreamingTaggedAssistantReply('<contenttext>正文还没写完').contentText, '正文还没写完');

  // ④ 正文标签已闭合、后面接思考块 → 只留正文
  const doneContent = '<contenttext>正文。</contenttext>\n<analysis_block>后续思考';
  assert.equal(parseStreamingTaggedAssistantReply(doneContent).contentText, '正文。');
}

/**
 * 思维链标签别名：模型不写 `<analysis_block>` 而写
 * `<reasoning>` / `<think>` / `<thinking>` 时，同样要认成思维链、且不能漏进正文。
 */
function testTaggedReplySupportsThinkTagAliases(): void {
  for (const tag of ['reasoning', 'think', 'thinking']) {
    // ① 完整回复：别名块进思维链，正文里不残留
    const raw = `<contenttext>正文。</contenttext>\n<${tag}>思考内容</${tag}>\n<summary>总结</summary>`;
    const parsed = parseTaggedAssistantReply(raw);
    assert.equal(parsed.contentText, '正文。', `${tag}: 正文`);
    assert.equal(parsed.thinkContent, '思考内容', `${tag}: 思维链`);
    assert.equal(parsed.summaryContent, '总结', `${tag}: 小总结`);

    // ② 漏写正文包裹：别名块要能当正文边界被剥掉
    const bare = `<${tag}>思考内容</${tag}>\n正文。\n<summary>总结</summary>`;
    assert.equal(parseTaggedAssistantReply(bare).contentText, '正文。', `${tag}: 裸正文补齐`);

    // ③ 流式：别名块只吐了一半，不能闪进正文预览
    const partial = `<${tag}>思考中\n正文。`;
    assert.equal(parseStreamingTaggedAssistantReply(partial).contentText, '', `${tag}: 流式截断`);

    // ④ 流式：别名块已闭合，思维链要能取到
    const closed = `<${tag}>思考内容</${tag}>\n正文。`;
    assert.equal(parseStreamingTaggedAssistantReply(closed).thinkContent, '思考内容', `${tag}: 流式思维链`);
  }

  // ⑤ `<think>` 与 `<thinking>` 同现时互不串味（少了 \b 会把 </thinking> 当成 </think>）
  const mixed = '<think>短思考</think>\n<thinking>长思考</thinking>\n正文。';
  const mixedParsed = parseTaggedAssistantReply(mixed);
  assert.equal(mixedParsed.contentText, '正文。');
  assert.equal(mixedParsed.thinkContent, '短思考\n\n长思考');
}

function testChangelogVisibilityTracksNotesNotAppVersion(): void {
  resetStandaloneTestEnvironment();
  const runtime = globalThis as typeof globalThis & { __APP_VERSION__: string };
  const originalVersion = runtime.__APP_VERSION__;
  assert.equal(getCurrentVersion(), originalVersion);
  assert.equal(shouldShowChangelog(), true);
  assert.ok(getChangelogEntries()[0]?.items.length);

  markChangelogSeen();
  assert.equal(shouldShowChangelog(), false);
  assert.notEqual(localStorage.getItem('th1980s:changelog-seen-version'), originalVersion);

  runtime.__APP_VERSION__ = '99.99.99';
  try {
    assert.equal(getCurrentVersion(), '99.99.99');
    assert.equal(shouldShowChangelog(), false);
  } finally {
    runtime.__APP_VERSION__ = originalVersion;
  }
}

async function run(): Promise<void> {
  const tests = [
    ...badgeTests,
    ...diceGameTurnIsolationTests,
    ...novelAiImageTests,
    ...nanoBananaImageTests,
    ...imageGenerationSettingsTests,
    ...settingsPresentationTests,
    ['changelog visibility tracks player notes, not app version', testChangelogVisibilityTracksNotesNotAppVersion],
    ['passes through plain text', testPassesThroughPlainText],
    ['standalone message formatting supports rich text', testStandaloneMessageFormattingSupportsRichText],
    ['standalone auxiliary formatting supports rich text', testStandaloneAuxiliaryFormattingSupportsRichText],
    [
      'standalone message formatting highlights dialogue quotes',
      testStandaloneMessageFormattingHighlightsDialogueQuotes,
    ],
    [
      'standalone message formatting keeps dialogue color with inner quotes',
      testStandaloneMessageFormattingKeepsDialogueColorWithInnerQuotes,
    ],
    ['supports raw interpolation without html escaping', testSupportsRawInterpolationWithoutHtmlEscaping],
    ['supports getvar defaults and lodash random', testSupportsGetvarDefaultsAndLodashRandom],
    ['standalone prompt macro helpers', testStandalonePromptMacroReplacementHelpers],
    ['prior summaries outside recent window are injected', testPriorSummariesOutsideRecentWindowAreInjected],
    ['stage summary replaces archived prior summaries', testStageSummaryReplacesArchivedPriorSummaries],
    ['stage summary threshold normalization', testStageSummaryThresholdNormalization],
    [
      'collect prior summary items shares window with prompt',
      testCollectStandalonePriorSummaryItemsSharesWindowWithPrompt,
    ],
    ['archive stage summary compresses pending summaries', testArchiveStandaloneStageSummaryCompressesPendingSummaries],
    [
      'assistant api debug trace preferred over legacy variable pass',
      testAssistantApiDebugTracePreferredOverLegacyVariablePass,
    ],
    [
      'variable update second pass uses shared stat block and assistant before user',
      testVariableUpdateSecondPassUsesSharedStatBlockAndAssistantBeforeUser,
    ],
    [
      'registered worldbook registry includes all current entries',
      testRegisteredWorldbookRegistryIncludesAllCurrentEntries,
    ],
    ['preset group helpers split built-in and workshop presets', testPresetGroupHelpersSplitBuiltInAndWorkshopPresets],
    [
      'registered worldbook entries normalize to main worldbook local content',
      testRegisteredWorldbookEntriesNormalizeToMainWorldbookLocalContent,
    ],
    ['built-in preset worldbook auto attach uses registry', testBuiltInPresetWorldbookAutoAttachUsesRegistry],
    [
      'preset rehydrate uses built-in id mapping and preserves existing entries',
      testPresetRehydrateUsesBuiltInIdMappingAndPreservesExistingEntries,
    ],
    [
      'preset rehydrate supports explicit registered worldbook metadata',
      testPresetRehydrateSupportsExplicitRegisteredWorldbookMetadata,
    ],
    [
      'preset rehydrate appends canonical registered entry when same-named non-worldbook exists',
      testPresetRehydrateAppendsCanonicalRegisteredEntryWhenOnlySameNamedNonWorldbookExists,
    ],
    [
      'main pass worldbook prompt from trace prefers actual sent snapshot',
      testResolveMainPassWorldbookPromptFromTracePrefersActualSentSnapshot,
    ],
    ['messages store assistant api debug trace event bridge', testMessagesStoreAssistantApiDebugTraceEventBridge],
    ['renders lottery request prompt template', testRendersLotteryRequestPromptTemplate],
    ['renders variable update rules template', testRendersVariableUpdateRulesTemplate],
    ['falls back to raw template on render error', testFallsBackToRawTemplateOnRenderError],
    ['resolves preset-aware local content entries', testResolvesPresetAwareLocalContentEntries],
    [
      'opening preset local content does not masquerade as Tavern preset flow',
      testOpeningPresetLocalContentDoesNotMasqueradeAsTavernPresetFlow,
    ],
    [
      'infers formal kinds for legacy and explicit local content entries',
      testInfersFormalKindsForLegacyAndExplicitLocalContentEntries,
    ],
    ['applies variable update mode to standalone local content', testAppliesVariableUpdateModeToStandaloneLocalContent],
    [
      'normalizes stored standalone local content settings from mode',
      testNormalizesStoredStandaloneLocalContentSettingsFromMode,
    ],
    [
      'migrates known legacy worldbook entries from compat assets',
      testMigratesKnownLegacyWorldbookEntriesFromCompatAssets,
    ],
    [
      'warns on unknown legacy worldbook entries without dropping existing content',
      testWarnsOnUnknownLegacyWorldbookEntriesWithoutDroppingExistingContent,
    ],
    [
      'variable update format prompt block stays out of main prompt but present in second pass',
      testVariableUpdateFormatPromptBlockAlwaysPresentInFixedMode,
    ],
    [
      'removed variable update thought template stays out of manifest and prompts',
      testRemovedVariableUpdateThoughtTemplateStaysOutOfManifestAndPrompts,
    ],
    [
      'standalone feature local content blocks follow dedicated toggles',
      testStandaloneFeatureLocalContentBlocksFollowDedicatedToggles,
    ],
    [
      'system local content entries accept player body overrides',
      testSystemLocalContentEntriesAcceptPlayerBodyOverrides,
    ],
    ['text to image local content assets switch with backend', testTextToImageLocalContentAssetsSwitchWithBackend],
    ['novelai text to image block follows selected backend', testNovelAiTextToImageBlockFollowsSelectedBackend],
    [
      'stored local content settings honour novelai backend',
      testStoredStandaloneLocalContentSettingsHonourNovelAiBackend,
    ],
    ['builds world difficulty standalone local content', testBuildsWorldDifficultyStandaloneLocalContent],
    ['world difficulty blocks follow selected difficulty', testWorldDifficultyBlocksFollowSelectedDifficulty],
    ['main prompt includes selected world difficulty block', testMainPromptIncludesSelectedWorldDifficultyBlock],
    [
      'main prompt still requires action options without local action option asset',
      testMainPromptStillRequiresActionOptionsWithoutLocalActionOptionAsset,
    ],
    ['main prompt always includes required main reply rule', testMainPromptAlwaysIncludesRequiredMainReplyRule],
    ['send bar api notes route to their own chains', testSendBarApiNotesRouteToTheirOwnChains],
    [
      'api notes live on user message and survive archive round trip',
      testApiNotesLiveOnUserMessageAndSurviveArchiveRoundTrip,
    ],
    ['main prompt skips duplicated mapped preset sections', testMainPromptSkipsDuplicatedMappedPresetSections],
    [
      'built-in capua preset carries registered worldbook into main prompt',
      testBuiltInCapuaPresetCarriesRegisteredWorldbookIntoMainPrompt,
    ],
    ['preset loader force reload bypasses resolved cache', testPresetLoaderForceReloadBypassesResolvedCache],
    [
      'standalone runtime session persists formal content context',
      testStandaloneRuntimeSessionPersistsFormalContentContext,
    ],
    ['standalone main api openai request contract', testStandaloneMainApiOpenAiRequestContract],
    ['standalone provider core streaming request contract', testStandaloneProviderCoreStreamingRequestContract],
    ['standalone provider core fails on first token timeout', testStandaloneProviderCoreFailsOnFirstTokenTimeout],
    [
      'standalone provider core retries via relay when direct fetch rejected',
      testStandaloneProviderCoreRetriesViaRelayWhenDirectFetchRejected,
    ],
    ['standalone provider core skips relay when disabled', testStandaloneProviderCoreSkipsRelayWhenDisabled],
    ['standalone provider core skips relay on http error', testStandaloneProviderCoreSkipsRelayOnHttpError],
    ['standalone provider core skips relay for local api url', testStandaloneProviderCoreSkipsRelayForLocalApiUrl],
    ['standalone provider core skips relay on player abort', testStandaloneProviderCoreSkipsRelayOnPlayerAbort],
    ['standalone provider core keeps waiting after first token', testStandaloneProviderCoreKeepsWaitingAfterFirstToken],
    ['standalone provider core supports api without key', testStandaloneProviderCoreSupportsApiWithoutKey],
    [
      'standalone provider core falls back when streaming returns whole json',
      testStandaloneProviderCoreFallsBackWhenStreamingReturnsWholeJson,
    ],
    ['standalone openai api url normalization', testStandaloneOpenAiApiUrlNormalization],
    ['standalone main api request normalizes runtime api url', testStandaloneMainApiRequestNormalizesRuntimeApiUrl],
    [
      'openai compatible models use sillytavern backend when available',
      testOpenAiCompatibleModelsUseSillyTavernBackendWhenAvailable,
    ],
    ['openai compatible models fallback to direct fetch', testOpenAiCompatibleModelsFallbackToDirectFetch],
    [
      'openai compatible models retries via relay when direct fetch rejected',
      testOpenAiCompatibleModelsRetriesViaRelayWhenDirectFetchRejected,
    ],
    ['normalize api config forces openai compatible mode', testNormalizeApiConfigForcesOpenAiCompatibleMode],
    ['standalone main api abort contract', testStandaloneMainApiAbortContract],
    ['standalone local turn abort contract', testStandaloneLocalTurnAbortContract],
    ['standalone main api http error includes raw details', testStandaloneMainApiHttpErrorIncludesRawDetails],
    [
      'standalone local turn skips variable update when main api fails',
      testStandaloneLocalTurnSkipsVariableUpdateWhenMainApiFails,
    ],
    [
      'standalone local turn skips variable update when main reply has no content',
      testStandaloneLocalTurnSkipsVariableUpdateWhenMainReplyHasNoContent,
    ],
    [
      'standalone local turn uses assistant api fallback for second pass',
      testStandaloneLocalTurnUsesAssistantApiFallbackForSecondPass,
    ],
    [
      'standalone local turn ignores main api variable update and still uses assistant second pass',
      testStandaloneLocalTurnIgnoresMainApiUpdateVariableAndStillUsesAssistantSecondPass,
    ],
    [
      'standalone local turn exposes main reply before variable update completes',
      testStandaloneLocalTurnExposesMainReplyBeforeVariableUpdateCompletes,
    ],
    [
      'standalone local turn streams partial main reply before completion',
      testStandaloneLocalTurnStreamsPartialMainReplyBeforeCompletion,
    ],
    [
      'standalone local turn captures debug trace for both passes',
      testStandaloneLocalTurnCapturesDebugTraceForBothPasses,
    ],
    [
      'standalone local turn abort after main reply still rejects finalize',
      testStandaloneLocalTurnAbortAfterMainReplyStillRejectsFinalize,
    ],
    [
      'standalone message actions project streaming preview without mutating stat data',
      testStandaloneMessageActionsProjectStreamingPreviewWithoutMutatingStatData,
    ],
    [
      'standalone local turn marks variable update failure when assistant api is missing',
      testStandaloneLocalTurnMarksSkippedWhenAssistantApiMissing,
    ],
    [
      'manual refresh latest assistant variable update runs second pass',
      testManualRefreshLatestAssistantVariableUpdateRunsSecondPass,
    ],
    [
      'manual refresh latest assistant variable update failure clears running state',
      testManualRefreshLatestAssistantVariableUpdateFailureClearsRunningState,
    ],
    [
      'standalone local turn applies patch onto live stat data read at apply time',
      testStandaloneLocalTurnAppliesPatchOntoLiveStatDataReadAtApplyTime,
    ],
    [
      'standalone local turn falls back to input stat data when live reader missing',
      testStandaloneLocalTurnFallsBackToInputStatDataWhenLiveReaderMissing,
    ],
    [
      'manual refresh latest assistant variable update prefers stored base snapshot',
      testManualRefreshLatestAssistantVariableUpdatePrefersStoredBaseSnapshot,
    ],
    ['standalone resend prefers selected user snapshot', testStandaloneResendPrefersSelectedUserMessageSnapshot],
    [
      'standalone regenerate prefers selected assistant snapshot',
      testStandaloneRegeneratePrefersSelectedAssistantMessageSnapshot,
    ],
    [
      'standalone message actions clear busy state after variable update failure',
      testStandaloneMessageActionsClearBusyStateAfterVariableUpdateFailure,
    ],
    [
      'standalone message actions clear busy state when success side effect throws',
      testStandaloneMessageActionsClearBusyStateWhenSuccessSideEffectThrows,
    ],
    [
      'standalone message actions clear busy state after variable update request failure',
      testStandaloneMessageActionsClearBusyStateAfterVariableUpdateRequestFailure,
    ],
    [
      'standalone delete blocks formal deletion without snapshot',
      testStandaloneDeleteBlocksFormalDeletionWithoutSnapshot,
    ],
    [
      'standalone stat data falls back from legacy storage into runtime session',
      testStandaloneStatDataFallsBackFromLegacyStorageIntoRuntimeSession,
    ],
    [
      'standalone messages repair missing snapshots and regenerate formatted html',
      testLoadStandaloneMessagesRepairsMissingSnapshotsAndRegeneratesFormattedHtml,
    ],
    ['archive summary toast formatting escapes html', testArchiveSummaryToastFormattingEscapesHtml],
    ['archive feedback message key selection', testArchiveFeedbackMessageKeySelection],
    ['standalone archive round trip drops debug trace', testStandaloneArchiveRoundTripDropsDebugTrace],
    ['debug trace window includes reviews and isolates sessions and branches', testDebugReplyWindow],
    [
      'assistant api malformed reply trace is dropped from archive',
      testAssistantApiMalformedReplyTraceIsDroppedFromArchive,
    ],
    ['messages store prunes legacy streaming raw response text', testMessagesStorePrunesLegacyStreamingRawResponseText],
    ['standalone archive debug traces are pruned on startup', testStandaloneArchiveDebugTracesArePrunedOnStartup],
    ['built-in writing preset sends its ending once as a user message and omits retired rules', testWritingPresetEnding],
    ['writing preset starts from a complete isolated template and reaches the main request', testWritingPresetTemplate],
    ['writing preset validates imports and preserves external rules', testWritingPresetImport],
    ['writing preset keeps history and input exactly once', testWritingPresetHistory],
    ['imported tavern preset drops unused top level fields', testImportedTavernPresetDropsUnusedTopLevelFields],
    ['standalone tavern preset library is slimmed on startup', testStandaloneTavernPresetLibraryIsSlimmedOnStartup],
    [
      'save standalone archive snapshot persists index and payload',
      testSaveStandaloneArchiveSnapshotPersistsIndexAndPayload,
    ],
    ['restore standalone archive restores runtime and stores', testRestoreStandaloneArchiveRestoresRuntimeAndStores],
    [
      'import standalone archive file writes local list and restores state',
      testImportStandaloneArchiveFileWritesListAndRestoresState,
    ],
    ['setup store restore rehydrates stored built-in preset', testSetupStoreRestoreRehydratesStoredBuiltInPreset],
    [
      'setup store import preset rehydrates registered worldbooks',
      testSetupStoreImportPresetRehydratesRegisteredWorldbooks,
    ],
    [
      'setup store ai generated preset rehydrates registered worldbooks',
      testSetupStoreAiGeneratedPresetRehydratesRegisteredWorldbooks,
    ],
    [
      'archive restore rehydrates registered worldbooks for stored preset',
      testArchiveRestoreRehydratesRegisteredWorldbooksForStoredPreset,
    ],
    [
      'restore standalone archive requires api setup before resuming on clean browser',
      testRestoreStandaloneArchiveRequiresApiSetupBeforeResumingOnCleanBrowser,
    ],
    [
      'import standalone archive requires api setup before resuming on clean browser',
      testImportStandaloneArchiveRequiresApiSetupBeforeResumingOnCleanBrowser,
    ],
    ['import standalone archive rejects old archive version', testImportStandaloneArchiveRejectsOldArchiveVersion],
    ['archive self check removes dangling index entries', testHealStandaloneArchiveIndexRemovesDanglingEntries],
    ['archive self check recovers orphan payloads', testHealStandaloneArchiveIndexRecoversOrphanPayloads],
    [
      'archive self check leaves consistent state untouched',
      testHealStandaloneArchiveIndexLeavesConsistentStateUntouched,
    ],
    ['pending archive resume state round trip', testPendingArchiveResumeStateRoundTrip],
    ['snapshot trim follows chain rules', testStandaloneSnapshotTrimFollowsChainRules],
    [
      'completed todos are trimmed from model snapshots',
      testStandaloneSnapshotTrimRemovesCompletedTodosFromModelSnapshots,
    ],
    ['snapshot trim keeps every npc when nothing matches', testStandaloneSnapshotTrimKeepsEveryNpcWhenNothingMatches],
    ['snapshot trim survival modes', testStandaloneSnapshotTrimSurvivalModes],
    ['snapshot trim always applies', testStandaloneSnapshotTrimAlwaysApplies],
    ['snapshot trim defaults to enabled', testStandaloneSnapshotTrimDefaultsToEnabled],
    ['player data toggles only trim story prompts', testPlayerDataTogglesOnlyTrimStoryPrompts],
    ['player data toggles persist and default to sending', testPlayerDataTogglesPersistAndDefaultToSending],
    [
      'player data toggles still allow variable skill and item changes',
      testPlayerDataTogglesStillAllowVariableSkillAndItemChanges,
    ],
    ['bm25 search and tokenize', testStandaloneBm25SearchAndTokenize],
    ['prior summary bm25 recall', testStandalonePriorSummaryBm25Recall],
    ['snapshot trim slims absent npcs', testStandaloneSnapshotTrimSlimsAbsentNpcs],
    ['patch guard drops underscore and survival paths', testStandalonePatchGuardDropsUnderscoreAndSurvivalPaths],
    ['variable update patch text rescue', testVariableUpdatePatchTextRescue],
    ['variable update patch missing layer rescue', testVariableUpdatePatchMissingLayerRescue],
    ['variable update patch error hints', testVariableUpdatePatchErrorHints],
    ['tagged reply rescues missing contenttext wrapper', testTaggedReplyRescuesMissingContentTextWrapper],
    [
      'streaming tagged reply rescues missing contenttext wrapper',
      testStreamingTaggedReplyRescuesMissingContentTextWrapper,
    ],
    ['tagged reply supports think tag aliases', testTaggedReplySupportsThinkTagAliases],
    ['variable update format hides survival rules by mode', testVariableUpdateFormatHidesSurvivalRulesByMode],
    [
      'lottery item skill rules stay in sync with variable update rules',
      testLotteryItemSkillRulesStayInSyncWithVariableUpdateRules,
    ],
    ['plan lottery draw pity boundaries', testPlanLotteryDrawPityBoundaries],
    ['lottery pity rolls back with timeline', testLotteryPityRollsBackWithTimeline],
  ] as const;

  const filter = process.env.TEST_FILTER?.trim();
  const runnableTests = filter ? tests.filter(([label]) => label.includes(filter)) : tests;

  if (filter && runnableTests.length === 0) {
    throw new Error(`No tests matched TEST_FILTER=${filter}`);
  }

  const passedLabels: string[] = [];
  const failedResults: Array<{ label: string; error: unknown }> = [];

  for (const [label, execute] of runnableTests) {
    const globalsBeforeTest = captureStandaloneTestGlobals();

    try {
      await withStandaloneTestTimeout(
        (async () => {
          await execute();
        })(),
        label,
      );
      passedLabels.push(label);
      console.info(`✔ ${label}`);
    } catch (error) {
      failedResults.push({ label, error });
      console.error(`✖ ${label}`);
      console.error(error instanceof Error ? (error.stack ?? error.message) : error);
    } finally {
      restoreStandaloneTestGlobals(globalsBeforeTest);
    }
  }

  if (failedResults.length > 0) {
    console.error('');
    console.error(`失败的测试（${failedResults.length} 条）：`);
    failedResults.forEach(({ label }) => console.error(`  ✖ ${label}`));
    process.exitCode = 1;
  }

  console.info(`1980s-NW standalone renderer tests: 通过 ${passedLabels.length} / 共 ${runnableTests.length}`);
}

void run().catch(error => {
  console.error('1980s-NW standalone renderer tests failed.');
  console.error(error);
  process.exitCode = 1;
});
