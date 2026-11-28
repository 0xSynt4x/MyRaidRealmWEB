<template>
  <div
    class="message"
    :class="[
      `${message.role}-message`,
      {
        'message--streaming': Boolean(message.is_streaming),
        'message--partial': Boolean(message.is_partial),
      },
    ]"
    :data-message-id="message.message_id"
  >
    <!-- 消息头部 -->
    <div class="message-header">
      <div class="floor-info">
        <span class="floor-text"><i class="ti" :class="floorIconClass"></i>{{ floorText }}</span>
      </div>

      <div v-if="streamStateLabel || variableUpdateStatusInfo" class="message-meta">
        <span v-if="streamStateLabel" class="stream-state-badge">{{ streamStateLabel }}</span>
        <span
          v-if="variableUpdateStatusInfo"
          class="phase-state-badge"
          :class="`phase-state-badge--${variableUpdateStatusInfo.tone}`"
        >
          {{ variableUpdateStatusInfo.label }}
        </span>
      </div>

      <div class="message-actions">
        <!-- 编辑按钮（用户和AI楼层都有，抽奖结果楼层除外） -->
        <button
          v-if="!isLotteryResult"
          class="btn-action btn-edit"
          :title="t('messageCard.editMessage')"
          @click="handleEdit"
        >
          <i class="ti ti-pencil"></i>
        </button>

        <!-- 用户楼层：重新发送按钮 -->
        <button
          v-if="message.role === 'user'"
          class="btn-action btn-resend"
          :title="t('messageCard.resend')"
          :disabled="actionsDisabled"
          @click="handleResend"
        >
          <i class="ti ti-send"></i>
        </button>

        <!-- AI楼层：重新生成按钮（抽奖结果楼层不提供） -->
        <button
          v-if="message.role === 'assistant' && !isLotteryResult"
          class="btn-action btn-regenerate"
          :title="t('messageCard.regenerate')"
          :disabled="actionsDisabled"
          @click="handleRegenerate"
        >
          <i class="ti ti-refresh"></i>
        </button>

        <!-- AI楼层：审稿 + 改稿按钮（只挂最新一条 AI 回复；抽奖结果楼层不提供） -->
        <button
          v-if="message.role === 'assistant' && !isLotteryResult && isLatestAssistantMessage"
          class="btn-action btn-review"
          :title="t('messageCard.reviewStory')"
          :disabled="actionsDisabled"
          @click="handleReviewStory"
        >
          <i class="ti ti-feather"></i>
        </button>

        <!-- AI楼层：正文翻页（多于 1 页时显示；抽奖结果楼层不提供） -->
        <template v-if="hasMultipleBodyPages">
          <button
            class="btn-action btn-page-prev"
            :title="t('messageCard.prevPage')"
            :disabled="actionsDisabled || !canGoPrevPage"
            @click="handlePrevPage"
          >
            <i class="ti ti-chevron-left"></i>
          </button>
          <span
            class="body-page-indicator"
            :title="t('messageCard.pageIndicatorHint', { current: currentBodyPageIndex + 1, total: totalBodyPages })"
          >
            {{ currentBodyPageIndex + 1 }}/{{ totalBodyPages }}
          </span>
          <button
            class="btn-action btn-page-next"
            :title="t('messageCard.nextPage')"
            :disabled="actionsDisabled || !canGoNextPage"
            @click="handleNextPage"
          >
            <i class="ti ti-chevron-right"></i>
          </button>
        </template>

        <!-- 删除按钮（所有楼层都有，抽奖结果楼层除外） -->
        <button
          v-if="!isLotteryResult"
          class="btn-action btn-delete"
          :title="t('messageCard.deleteMessage')"
          :disabled="actionsDisabled"
          @click="handleDelete"
        >
          <i class="ti ti-trash"></i>
        </button>
      </div>
    </div>

    <!-- 消息内容 -->
    <div v-if="!isEditing" class="message-content" :data-size="settingsStore.contentFontSize">
      <template v-if="message.role === 'assistant'">
        <details v-if="thinkFormatted" class="fold-block">
          <summary class="fold-title">
            {{ t('messageCard.thinking') }}
            <span v-if="message.is_streaming" class="inline-stream-indicator">{{ t('messageCard.streaming') }}</span>
            <span v-else-if="message.is_partial" class="inline-stream-indicator inline-stream-indicator--partial">{{
              t('messageCard.partial')
            }}</span>
          </summary>
          <div class="fold-body fold-body--compact text-content" v-html="thinkFormatted"></div>
        </details>
      </template>

      <div v-if="message.is_partial" class="partial-banner">{{ t('messageCard.partialBanner') }}</div>
      <template v-for="(segment, index) in contentSegments" :key="index">
        <div v-if="segment.html" class="text-content" v-html="segment.html"></div>
        <MessageImageSlot
          v-if="segment.prompt"
          :prompt="comfyUiImageGeneration.composePrompt(segment.prompt)"
          :image="segment.image"
          :disabled="imageSlotsDisabled"
          @generate="handleGenerateImage(segment.imageIndex ?? 0, segment.prompt)"
          @cancel="handleCancelImage(segment.imageIndex ?? 0)"
        />
      </template>

      <!-- 玩家楼层：发送时写的附注（有才显示）。跟思考过程 / 小总结同一套「附属内容」样式 -->
      <div v-if="displayApiNotes.length > 0" class="api-notes">
        <div v-for="note in displayApiNotes" :key="note.key" class="api-note">
          <span class="api-note-label">{{ note.label }}</span>
          <span class="api-note-text">{{ note.text }}</span>
        </div>
      </div>

      <template v-if="message.role === 'assistant'">
        <details v-if="summaryFormatted" class="fold-block">
          <summary class="fold-title">
            {{ t('messageCard.summary') }}
            <span v-if="message.is_streaming" class="inline-stream-indicator">{{ t('messageCard.streaming') }}</span>
            <span v-else-if="message.is_partial" class="inline-stream-indicator inline-stream-indicator--partial">{{
              t('messageCard.partial')
            }}</span>
          </summary>
          <div class="fold-body fold-body--compact text-content" v-html="summaryFormatted"></div>
        </details>

        <details v-if="showVariableUpdateSection" class="fold-block">
          <summary class="fold-title">
            {{ t('messageCard.variableUpdate') }}
            <span
              v-if="variableUpdateStatusInfo"
              class="inline-phase-indicator"
              :class="`inline-phase-indicator--${variableUpdateStatusInfo.tone}`"
            >
              {{ variableUpdateStatusInfo.label }}
            </span>
            <button
              v-if="variableUpdateActionLabel && !isLotteryResult"
              class="variable-update-retry"
              :title="variableUpdateActionLabel"
              :disabled="actionsDisabled"
              @click.stop.prevent="handleRetryVariableUpdate"
            >
              <i class="ti ti-refresh"></i>{{ variableUpdateActionLabel }}
            </button>
            <span v-if="message.is_streaming" class="inline-stream-indicator">{{ t('messageCard.streaming') }}</span>
            <span v-else-if="message.is_partial" class="inline-stream-indicator inline-stream-indicator--partial">{{
              t('messageCard.partial')
            }}</span>
          </summary>
          <div class="fold-body fold-body--compact">
            <p v-if="variableUpdateStatusInfo?.hint" class="variable-update-hint">
              {{ variableUpdateStatusInfo.hint }}
            </p>
            <p v-if="message.variable_update_warning" class="variable-update-warning">
              <span class="variable-update-warning-label">{{ t('messageCard.variableUpdateReason') }}</span>
              <span>{{ message.variable_update_warning }}</span>
            </p>
            <div v-if="updateFormatted" class="text-content" v-html="updateFormatted"></div>
          </div>
        </details>
      </template>
    </div>

    <!-- 编辑模式 -->
    <div v-else class="edit-container">
      <textarea
        ref="textareaRef"
        v-model="editContent"
        class="edit-textarea"
        rows="1"
        @input="handleEditInput"
        @keydown.escape="handleCancelEdit"
        @keydown.ctrl.enter="handleSaveEdit"
      ></textarea>
      <!-- 玩家楼层：附注跟正文一起编辑。默认收着，写了才展开 -->
      <div v-if="message.role === 'user'" class="edit-api-notes">
        <div v-for="field in editApiNoteFields" :key="field.key" class="edit-api-note">
          <button type="button" class="edit-api-note-toggle" @click="field.open.value = !field.open.value">
            <i class="ti" :class="field.open.value ? 'ti-chevron-down' : 'ti-chevron-right'"></i>
            <span>{{ field.label() }}</span>
          </button>
          <textarea
            v-if="field.open.value"
            v-model="field.model.value"
            class="edit-textarea edit-api-note-textarea"
            rows="2"
            :placeholder="field.placeholder()"
          ></textarea>
        </div>
      </div>
      <div class="edit-buttons">
        <button class="btn-action btn-save" :title="t('messageCard.saveEdit')" @click="handleSaveEdit">
          <i class="ti ti-check"></i>
        </button>
        <button class="btn-action btn-cancel" :title="t('messageCard.cancelEdit')" @click="handleCancelEdit">
          <i class="ti ti-x"></i>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { notify } from '../../utils/notify';
import { useComfyUiImageGeneration } from '../../composables/useComfyUiImageGeneration';
import { useMessageActions } from '../../composables/useMessageActions';
import { useI18n } from '../../i18n';
import type { MessageRecord } from '../../stores/messages';
import { useMessagesStore } from '../../stores/messages';
import { useSettingsStore } from '../../stores/settings';
import { useStatDataStore } from '../../stores/statData';
import { normalizeMessageApiNotes } from '../../stores/actionInput';
import { formatAuxiliaryContentForDisplay, splitMessageContentSegments } from '../../utils/messageFormatting';
import { parseTaggedAssistantReply, composeEditableContent } from '../../utils/taggedReply';
import MessageImageSlot from './MessageImageSlot.vue';

const props = defineProps<{
  message: MessageRecord;
}>();

const messagesStore = useMessagesStore();
const actions = useMessageActions();
const statDataStore = useStatDataStore();
const settingsStore = useSettingsStore();
const { t } = useI18n();
const actionsDisabled = computed(() => messagesStore.isStandaloneGenerationLocked);
// 抽奖结果楼层：不提供编辑 / 重新生成 / 删除 —— 要重来就点上面那条抽奖请求的「重新发送」
const isLotteryResult = computed(() => Boolean(props.message.lottery) && props.message.role === 'assistant');
const comfyUiImageGeneration = useComfyUiImageGeneration();

// 正文按生图提示词切开，提示词位置换成图片槽。
// 图片状态从仓库取：正文还在流式、正式楼层没落地时，也能读到暂存里的出图进度。
const contentSegments = computed(() =>
  splitMessageContentSegments(props.message.content_text ?? '').map(segment => ({
    ...segment,
    image: segment.prompt
      ? messagesStore.getGeneratedImage(props.message.message_id, segment.imageIndex ?? 0)
      : undefined,
  })),
);
// 生成中（正文流式 / 变量更新）也允许出图：图按「楼层号 + 第几张」索引，落地后照样对得上
const imageSlotsDisabled = computed(() => !comfyUiImageGeneration.isReady.value);

function handleGenerateImage(imageIndex: number, prompt: string) {
  void comfyUiImageGeneration.generateForMessage(props.message.message_id, imageIndex, prompt);
}

function handleCancelImage(imageIndex: number) {
  comfyUiImageGeneration.cancelGeneration(props.message.message_id, imageIndex);
}

/**
 * 只收「写完整」的 image###...### —— 流式写到一半的残句拿去出图只会出废图。
 * 与正文切分用同一套匹配规则，保证序号能对上图片槽。
 */
function collectClosedImagePrompts(contentText: string): string[] {
  const cleaned = contentText.replace(/<imgthink>[\s\S]*?<\/imgthink>/gi, '');
  const prompts: string[] = [];
  const pattern = /image###\s*([\s\S]*?)\s*###/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(cleaned)) !== null) {
    const prompt = match[1].trim();
    if (prompt) prompts.push(prompt);
  }
  return prompts;
}

// 自动生图：开着时正文里一出现提示词就出图，不用手点。
// 两个触发来源：
//   ① 流式 —— 逐段吐字，提示词一写闭合就能提前出图；
//   ② 落地 —— 接口不支持流式（一次性回完整 JSON）时没有流式投影层，靠「刚落地」信号补上。
// 只在这条消息「正在生成或刚落地」时跑 —— 否则打开旧存档会把历史提示词一次性全灌进出图队列。
// immediate 是必需的：非流式下消息先落地、卡片随后才挂载，只靠值变化触发会漏掉那一次。
watch(
  [
    () => props.message.content_text,
    () => props.message.is_streaming,
    () => settingsStore.imageGeneration.autoGenerate,
    () => messagesStore.lastSettledMessageId,
  ],
  () => {
    const justSettled = messagesStore.lastSettledMessageId === props.message.message_id;
    if (!props.message.is_streaming && !justSettled) return;
    if (!settingsStore.imageGeneration.enabled || !settingsStore.imageGeneration.autoGenerate) return;
    if (!comfyUiImageGeneration.isReady.value) return;

    collectClosedImagePrompts(props.message.content_text ?? '').forEach((prompt, index) => {
      // 已有图 / 正在出图就不重复触发（出图状态是同步写回的，所以这条判据能挡住流式刷新带来的重复）
      const existing = messagesStore.getGeneratedImage(props.message.message_id, index);
      if (existing && existing.status !== 'idle') return;
      void comfyUiImageGeneration.generateForMessage(props.message.message_id, index, prompt);
    });
  },
  { immediate: true },
);

const thinkFormatted = computed(() => {
  if (props.message.role !== 'assistant') return '';
  const content = props.message.think_content?.trim();
  if (!content) return '';
  return formatAuxiliaryContentForDisplay(content, props.message.message_id);
});

const summaryFormatted = computed(() => {
  if (props.message.role !== 'assistant') return '';
  const content = props.message.summary_content?.trim();
  if (!content) return '';
  return formatAuxiliaryContentForDisplay(content, props.message.message_id);
});

const streamStateLabel = computed(() => {
  if (props.message.role !== 'assistant') return '';
  if (props.message.is_streaming) return t('messageCard.streamingWithDots');
  if (props.message.is_partial) return t('messageCard.partialPreview');
  return '';
});

const variableUpdateStatusInfo = computed<null | {
  label: string;
  hint: string;
  tone: 'info' | 'success' | 'danger' | 'neutral';
}>(() => {
  if (props.message.role !== 'assistant') return null;

  switch (props.message.variable_update_status) {
    case 'running':
      return {
        label: t('messageCard.variableUpdateStatusRunning'),
        hint: t('messageCard.variableUpdateHintRunning'),
        tone: 'info',
      };
    case 'success':
      return {
        label: t('messageCard.variableUpdateStatusSuccess'),
        hint: t('messageCard.variableUpdateHintSuccess'),
        tone: 'success',
      };
    case 'failed':
      return {
        label: t('messageCard.variableUpdateStatusFailed'),
        hint: t('messageCard.variableUpdateHintFailed'),
        tone: 'danger',
      };
    case 'skipped':
      return {
        label: t('messageCard.variableUpdateStatusSkipped'),
        hint: t('messageCard.variableUpdateHintSkipped'),
        tone: 'neutral',
      };
    default:
      return null;
  }
});

/**
 * 简易 JSON 语法高亮：将 JSON 字符串转换为带颜色 span 的 HTML
 */
function highlightJson(json: string): string {
  // 转义 HTML 特殊字符
  const escapeHtml = (s: string) => s.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>');

  return json.replace(
    /("(?:\\.|[^"\\])*")\s*(:)?|(\b(?:true|false|null)\b)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([[\]{}])|([,:])/g,
    (match, str?: string, colon?: string, bool?: string, num?: string, bracket?: string, punct?: string) => {
      if (str) {
        const escaped = escapeHtml(str);
        if (colon) {
          // JSON key
          return `<span class="json-key">${escaped}</span><span class="json-punct">:</span>`;
        }
        // JSON string value
        return `<span class="json-string">${escaped}</span>`;
      }
      if (bool) return `<span class="json-bool">${escapeHtml(bool)}</span>`;
      if (num) return `<span class="json-number">${escapeHtml(num)}</span>`;
      if (bracket) return `<span class="json-bracket">${escapeHtml(bracket)}</span>`;
      if (punct) return `<span class="json-punct">${escapeHtml(punct)}</span>`;
      return escapeHtml(match);
    },
  );
}

const updateFormatted = computed(() => {
  if (props.message.role !== 'assistant') return '';
  const content = props.message.update_content?.trim();
  if (!content) return '';

  const parsedReply = parseTaggedAssistantReply(props.message.raw_content);

  let html = '';

  // 分析部分：复用独立页的辅助内容格式化
  if (parsedReply.updateAnalysis?.trim()) {
    const analysisMarkdown = `**${t('messageCard.analysis')}:**\n${parsedReply.updateAnalysis.trim()}`;
    html += formatAuxiliaryContentForDisplay(analysisMarkdown, props.message.message_id);
  }

  // JSON 部分：使用自定义语法高亮
  if (parsedReply.updateJsonPatchText?.trim()) {
    const highlighted = highlightJson(parsedReply.updateJsonPatchText.trim());
    html += `<pre class="json-highlight"><code>${highlighted}</code></pre>`;
  }

  // fallback：都没匹配到时使用原始内容
  if (!html) {
    html = formatAuxiliaryContentForDisplay(content, props.message.message_id);
  }

  return html;
});

const showVariableUpdateSection = computed(() => {
  if (props.message.role !== 'assistant') return false;
  return Boolean(updateFormatted.value || variableUpdateStatusInfo.value || props.message.variable_update_warning);
});

// 重跑入口只挂在「最新一条 AI 回复」上。
// 重跑是以「这条回复之前的快照」为基线重新算一遍的：对历史楼层重跑，收尾会把存档按那层重写，
// 后面楼层已经演进的进度会被倒回去。所以非最新楼层即使失败也不给这个按钮。
const isLatestAssistantMessage = computed(() => {
  if (props.message.role !== 'assistant') return false;
  const latestAssistant = messagesStore.messages.filter(message => message.role === 'assistant').slice(-1)[0];
  return latestAssistant?.message_id === props.message.message_id;
});

// 失败给「重试」、成功给「刷新变量」：两种状态干的是同一件事（重跑这条回复的变量更新），共用这个按钮位。
// 更新中不给入口（正跑着没得点），已跳过也不给（这回合本就不该更新）。
const variableUpdateActionLabel = computed(() => {
  if (!isLatestAssistantMessage.value) return '';
  if (props.message.variable_update_status === 'failed') return t('messageCard.variableUpdateRetry');
  if (props.message.variable_update_status === 'success') return t('messageCard.variableUpdateRefresh');
  return '';
});

function handleRetryVariableUpdate() {
  void actions.refreshLatestAssistantVariableUpdate('message_card_retry_variable_update');
}

// 审稿 + 改稿：审最新一条 AI 回复的正文，再按审稿意见改一遍（只改文字表面）。
// 审稿 / 改稿的请求与返回进控制台，问题清单不给玩家看。
function handleReviewStory() {
  void actions.refreshLatestAssistantStoryReview('message_card_review_story');
}

// 正文多页翻页
const bodyPages = computed(() => props.message.body_pages ?? []);
const totalBodyPages = computed(() => bodyPages.value.length);
const currentBodyPageIndex = computed(() => {
  if (totalBodyPages.value <= 1) return 0;
  const idx = props.message.body_page_index ?? 0;
  return Math.max(0, Math.min(idx, totalBodyPages.value - 1));
});
const hasMultipleBodyPages = computed(() => {
  return props.message.role === 'assistant' && !isLotteryResult.value && totalBodyPages.value > 1;
});
const canGoPrevPage = computed(() => currentBodyPageIndex.value > 0);
const canGoNextPage = computed(() => currentBodyPageIndex.value < totalBodyPages.value - 1);

function handlePrevPage() {
  if (!canGoPrevPage.value || actionsDisabled.value) return;
  messagesStore.switchMessageBodyPage(props.message.message_id, currentBodyPageIndex.value - 1);
}

function handleNextPage() {
  if (!canGoNextPage.value || actionsDisabled.value) return;
  messagesStore.switchMessageBodyPage(props.message.message_id, currentBodyPageIndex.value + 1);
}

// AI 楼层的名称：优先用本次回复实际用到的模型名，拿不到才回退到占位文案
// 服务端回传的名字可能带目录前缀（例如「[公益]官方/deepseek」），只取最后一段
const assistantFloorName = computed(() => {
  const segments = (props.message.model ?? '').split('/').filter(Boolean);
  return segments[segments.length - 1] || t('messageCard.ai');
});

// 楼层文本（简化格式：#楼层号 + 图标 + 名称）
const floorText = computed(() => {
  if (props.message.role === 'user') {
    // 从本地状态读取玩家姓名
    const playerName = statDataStore.data.玩家.姓名 || t('messageCard.player');
    return `#${props.message.message_id} ${playerName}`;
  }
  return `#${props.message.message_id} ${assistantFloorName.value}`;
});

const floorIconClass = computed(() => (props.message.role === 'user' ? 'ti-user' : 'ti-robot'));

// 编辑状态
const isEditing = computed(() => messagesStore.isEditing(props.message.message_id));
const editContent = ref('');
const textareaRef = ref<HTMLTextAreaElement | null>(null);

// 编辑框自适应高度：一步写到位，不先塌成 auto。
// 框比屏幕高时，先设 auto 会让整页高度猛减、触发自动滚动拉底，光标视口就被推到这条回复顶端。
function resizeEditTextarea() {
  const textarea = textareaRef.value;
  if (!textarea) {
    return;
  }

  const nextHeight = textarea.scrollHeight;
  const current = parseFloat(textarea.style.height);
  // scrollHeight 是整数像素；高度没变就不写，避免每次输入都触发一次重排
  if (current === nextHeight) {
    return;
  }

  textarea.style.height = `${nextHeight}px`;
}

// 监听编辑状态变化，初始化编辑内容
watch(isEditing, editing => {
  if (editing) {
    // 编辑框 = 正文 + 小总结（小总结用它原本的 <summary> 标签包着，跟正文同一个框）
    editContent.value = composeEditableContent(props.message);
    // 玩家楼层：附注编辑框用楼层上存的内容初始化；有内容的那个自动展开
    for (const field of editApiNoteFields) {
      const text = props.message.api_notes?.[field.key] ?? '';
      field.model.value = text;
      field.open.value = Boolean(text);
    }
    nextTick(() => {
      resizeEditTextarea();
      textareaRef.value?.focus();
      textareaRef.value?.select();
    });
  }
});

watch(editContent, content => {
  if (isEditing.value) {
    messagesStore.setEditingDraftContent(content);
  }
});

// 事件处理
function handleEdit() {
  actions.startEdit(props.message.message_id);
}

// ===== 玩家楼层的附注（只发给正文模型 / 只发给变量更新模型） =====
// 标题与占位文字复用发送栏那两个框的文案，两处口径一致
const editApiNoteFields = [
  {
    key: 'mainApiNote' as const,
    label: () => t('actionBar.mainApiNoteTitle'),
    placeholder: () => t('actionBar.mainApiNotePlaceholder'),
    model: ref(''),
    open: ref(false),
  },
  {
    key: 'variableApiNote' as const,
    label: () => t('actionBar.variableApiNoteTitle'),
    placeholder: () => t('actionBar.variableApiNotePlaceholder'),
    model: ref(''),
    open: ref(false),
  },
];

/** 楼层上存着的附注，整理成「标签 + 正文」用于显示；没有就不显示 */
const displayApiNotes = computed(() => {
  const notes = props.message.api_notes;
  if (!notes) {
    return [];
  }
  return [
    { key: 'mainApiNote', text: notes.mainApiNote, label: t('actionBar.mainApiNoteTitle') },
    { key: 'variableApiNote', text: notes.variableApiNote, label: t('actionBar.variableApiNoteTitle') },
  ].filter((note): note is { key: string; text: string; label: string } => Boolean(note.text?.trim()));
});

/** 编辑框里当前的附注，整理成楼层上存的形式（全空 = undefined，楼层去掉这个键） */
function readEditedApiNotes() {
  return normalizeMessageApiNotes({
    mainApiNote: editApiNoteFields[0].model.value,
    variableApiNote: editApiNoteFields[1].model.value,
  });
}

function handleDelete() {
  actions.deleteFromHere(props.message.message_id);
}

function handleRegenerate() {
  actions.regenerate(props.message.message_id);
}

async function handleResend() {
  // 若当前楼层正在编辑，先应用编辑内容，再执行重新发送
  if (isEditing.value) {
    const saved = await actions.editMessage(props.message.message_id, editContent.value, {
      apiNotes: readEditedApiNotes(),
    });
    if (!saved) {
      notify.error(t('messageCard.editSaveFailed'));
      return;
    }
  }

  await actions.resend(props.message.message_id);
}

async function handleSaveEdit() {
  await actions.editMessage(props.message.message_id, editContent.value, { apiNotes: readEditedApiNotes() });
}

function handleCancelEdit() {
  actions.cancelEdit();
}

function handleEditInput() {
  resizeEditTextarea();
}
</script>

<style scoped>
/* ===== 消息卡片 - 增强玻璃拟态 ===== */
.message {
  margin-bottom: var(--ui-msg-gap);
  padding: var(--ui-msg-pad-y) var(--ui-msg-pad-x);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-surface-1);
  transition: background var(--transition-normal);
  animation: messageSlideIn 0.5s var(--ease-out-expo) forwards;
}

/* 流式 / 部分完成：原来靠左侧边框色提示，边框去掉后改用底色微调 */
.message--streaming.assistant-message {
  background: rgba(var(--accent-success-rgb), 0.055);
}

.message--partial.assistant-message {
  background: rgba(var(--accent-warning-rgb), 0.055);
}

/* 消息入场动画 - 增强 */
@keyframes messageSlideIn {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.message:hover {
  background: var(--ui-surface-2);
}

.btn-action:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

/* 用户消息 - 强调色底 */
.user-message {
  background: var(--ui-surface-me);
}

.user-message:hover {
  background: rgba(var(--accent-primary-rgb), 0.09);
}

/* AI 消息 - 中性白底 */
.assistant-message {
  background: var(--ui-surface-1);
}

.message--streaming.assistant-message .message-header {
  color: var(--accent-success);
}

.message--partial.assistant-message .message-header {
  color: var(--accent-warning);
}

/* 消息头部 */
.message-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 0 6px;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: calc(11px * var(--ui-font-scale));
  letter-spacing: 0.14em;
  color: var(--ui-dim);
}

.floor-info {
  display: flex;
  align-items: center;
  min-width: 0;
}

.floor-text {
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.message-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.stream-state-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ui-panel);
  border: 1px solid var(--ui-line-soft);
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 700;
  white-space: nowrap;
}

.phase-state-badge,
.inline-phase-indicator {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 700;
  white-space: nowrap;
}

.phase-state-badge--info,
.inline-phase-indicator--info {
  background: var(--tag-status-info-bg);
  border-color: var(--tag-status-info-border);
  color: var(--tag-status-info-text);
}

.phase-state-badge--success,
.inline-phase-indicator--success {
  background: var(--tag-status-success-bg);
  border-color: var(--tag-status-success-border);
  color: var(--tag-status-success-text);
}

.phase-state-badge--danger,
.inline-phase-indicator--danger {
  background: var(--tag-status-danger-bg);
  border-color: var(--tag-status-danger-border);
  color: var(--tag-status-danger-text);
}

.phase-state-badge--neutral,
.inline-phase-indicator--neutral {
  background: var(--tag-status-neutral-bg);
  border-color: var(--tag-status-neutral-border);
  color: var(--tag-status-neutral-text);
}

/* 变量更新入口（失败=重试 / 成功=刷新变量）：跟出图槽那排按钮同一套观感（描边胶囊 + 悬停转主色） */
.variable-update-retry {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  font-family: inherit;
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 500;
  line-height: inherit;
  color: var(--text-secondary);
  background: transparent;
  border: 1px solid var(--card-border);
  border-radius: 999px;
  cursor: pointer;
  transition: all var(--motion-fast);
}

.variable-update-retry i {
  font-size: calc(12px * var(--ui-font-scale));
}

.variable-update-retry:hover:not(:disabled) {
  color: var(--accent-primary);
  border-color: rgba(var(--accent-primary-rgb), 0.4);
}

.variable-update-retry:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 操作按钮 - 微交互动画 */
.message-actions {
  display: flex;
  gap: 6px;
  align-items: center;
}

.body-page-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: max(26px, var(--touch-target-min));
  padding: 0 4px;
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 600;
  color: var(--ui-muted);
  user-select: none;
  white-space: nowrap;
}

.message-actions button {
  width: max(26px, var(--touch-target-min));
  height: max(26px, var(--touch-target-min));
  padding: 0;
  border: 1px solid var(--ui-line-soft);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-panel);
  backdrop-filter: blur(8px);
  color: var(--ui-muted);
  cursor: pointer;
  transition: all var(--motion-fast);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

/* 涟漪效果背景 */
.message-actions button::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, rgba(var(--accent-primary-rgb), 0.22) 0%, transparent 70%);
  opacity: 0;
  transform: scale(0);
  transition: all 0.4s ease;
}

.message-actions button:hover::before {
  opacity: 1;
  transform: scale(2);
}

.message-actions button:hover {
  transform: scale(1.15) translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  background: var(--ui-accent-soft);
  border-color: var(--ui-accent);
  color: var(--ui-accent);
}

.message-actions button:active {
  transform: scale(0.95);
}

.message-actions button i {
  font-size: calc(14px * var(--ui-font-scale));
  position: relative;
  z-index: 1;
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.message-actions button:hover i {
  transform: scale(1.1);
}

/* 重新发送按钮 - 飞出动画 */
.btn-resend:hover {
  background: rgba(59, 130, 246, 0.5) !important;
}

.btn-resend:hover i {
  animation: fly 0.4s ease-out;
}

@keyframes fly {
  0% {
    transform: translate(0, 0);
  }
  50% {
    transform: translate(3px, -3px);
  }
  100% {
    transform: translate(0, 0);
  }
}

/* 重新生成按钮 - 旋转动画 */
.btn-regenerate:hover {
  background: rgba(16, 185, 129, 0.5) !important;
}

.btn-regenerate:hover i {
  animation: spin 0.6s ease-in-out;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* 删除按钮特殊样式 */
.btn-delete:hover {
  background: rgba(239, 68, 68, 0.5) !important;
}

/* 编辑按钮特殊样式 */
.btn-edit:hover {
  background: rgba(251, 191, 36, 0.5) !important;
}

/* 消息内容 */
.message-content {
  padding: 0;
  font-family: var(--font-base);
  font-size: var(--text-base);
  /* 行距跟随设置里的五档（--line-height-base，由 .app-container 的 data-line 决定）。
     原来这里写死 1.8，设置里的行距滑块怎么拖都没反应。 */
  line-height: var(--line-height-base);
  letter-spacing: 0.03em;
  color: var(--text-primary);
  white-space: normal;
  word-break: break-word;
  /* 去掉了写死的深色投影：没有背景图时它只会让浅色主题的字发虚。
     以后做背景图层时再按主题补回来。 */
}

/* 正文档位：默认档（2）落在 17px，即参照站的正文大小。
   档位均匀铺开 15→23，最小档也保证可读。
   ⚠️ 刻意不乘 --ui-font-scale：正文大小只由「正文字号」滑块决定，
   否则调「界面字号」会连带把正文一起放大，两个滑块互相干扰。 */
.message-content[data-size='1'] {
  font-size: 15px;
}

.message-content[data-size='2'] {
  font-size: 17px;
}

.message-content[data-size='3'] {
  font-size: 19px;
}

.message-content[data-size='4'] {
  font-size: 21px;
}

.message-content[data-size='5'] {
  font-size: 23px;
}

/* 内心独白：*文字* 会被富文本渲染成 <em>（见 utils/messageFormatting.ts）。
   用斜体 + 次要色跟叙述正文拉开层次，不靠图标。 */
.text-content :deep(em) {
  font-style: italic;
  color: var(--text-secondary);
}

.partial-banner {
  margin-bottom: 10px;
  padding: 6px 10px;
  border-radius: var(--ui-radius-sm);
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.24);
  color: #b45309;
  font-size: calc(12px * var(--ui-font-scale));
  font-weight: 600;
}

.inline-stream-indicator {
  display: inline-flex;
  align-items: center;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(var(--accent-success-rgb), 0.12);
  color: var(--accent-success);
  font-size: calc(11px * var(--ui-font-scale));
  font-weight: 700;
}

.inline-stream-indicator--partial {
  background: rgba(245, 158, 11, 0.14);
  color: #b45309;
}

.variable-update-hint,
.variable-update-warning {
  margin: 0 0 8px;
  font-size: var(--text-xs);
  line-height: 1.45;
}

.variable-update-hint {
  color: var(--text-secondary);
}

.variable-update-warning {
  color: var(--tag-status-danger-text);
}

.variable-update-warning-label {
  font-weight: 700;
}

/* ===== 玩家楼层的附注 =====
   也是「附属内容」，照折叠块同一套语言：左侧一条细线、无外框无底色，字号小一档。 */
.api-notes {
  margin-top: 10px;
  padding-left: 8px;
  border-left: 1px solid var(--ui-line-soft);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.api-note {
  font-size: var(--text-xs);
  line-height: 1.45;
  color: var(--text-secondary);
  overflow-wrap: anywhere;
}

.api-note-label {
  margin-right: 6px;
  font-weight: 600;
  color: var(--accent-primary);
}

/* 编辑态里的附注：标题行可点开合，输入框复用 .edit-textarea */
.edit-api-notes {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.edit-api-note-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 0;
  border: none;
  background: transparent;
  color: var(--accent-primary);
  font-family: var(--font-base);
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}

.edit-api-note-toggle i {
  font-size: var(--text-sm);
}

.edit-api-note-textarea {
  margin-top: 4px;
  font-size: var(--text-sm);
}

/* 折叠区块 - 玻璃拟态 */
/* 折叠块（思考过程 / 总结）：去掉外框、底色和模糊，
   只留一条左侧细线表示「这是附属内容」，正文本体直接坐在底色上。 */
.fold-block {
  margin-bottom: 3px;
  border: 0;
  border-left: 1px solid var(--ui-line-soft);
  background: transparent;
  overflow: hidden;
  transition: border-color var(--motion-normal);
}

.fold-block:hover {
  border-left-color: var(--accent-secondary);
}

.fold-block:last-child {
  margin-bottom: 0;
}

.text-content + .fold-block {
  margin-top: 10px;
}

.fold-title {
  cursor: pointer;
  padding: 4px 8px;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--accent-primary);
  list-style: none;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.fold-title::marker {
  color: var(--accent-primary);
}

.fold-block[open] .fold-title {
  color: var(--accent-primary);
}

.fold-body {
  padding: 4px 8px 6px;
  border-top: 1px solid var(--card-border);
  background: var(--bg-primary);
}

/* 折叠展开正文紧凑化：仅作用于思考过程/小总结/变量更新 */
.fold-body--compact {
  font-size: 0.875em;
  line-height: 1.2;
}

.fold-body--compact :deep(p),
.fold-body--compact :deep(li) {
  line-height: 1.2;
  margin-top: 0.25em;
  margin-bottom: 0.25em;
}

.fold-body--compact :deep(ul),
.fold-body--compact :deep(ol) {
  margin-top: 0.35em;
  margin-bottom: 0.35em;
}

.fold-body--compact :deep(pre),
.fold-body--compact :deep(code),
.fold-body--compact :deep(table),
.fold-body--compact :deep(blockquote),
.fold-body--compact :deep(.json-highlight) {
  font-size: inherit;
  line-height: 1.2;
}

/* 编辑模式样式 - 发光边框 */
.edit-container {
  padding: 12px 16px;
}

.edit-textarea {
  width: 100%;
  min-height: 44px;
  padding: 12px;
  border: 1px solid var(--control-border);
  border-radius: var(--ui-radius-md);
  background: var(--control-bg);
  backdrop-filter: var(--glass-blur-light);
  -webkit-backdrop-filter: var(--glass-blur-light);
  color: var(--text-primary);
  font-family: var(--font-base);
  font-size: var(--text-base);
  line-height: 1.5;
  resize: none;
  overflow-y: hidden;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  box-sizing: border-box;
  /* 只过渡边框与阴影；高度不参与动画，否则每次输入都拖一个动画尾巴 */
  transition:
    border-color var(--motion-fast),
    box-shadow var(--motion-fast);
}

.edit-textarea:focus {
  outline: none;
  border-color: rgba(var(--accent-primary-rgb), 0.48);
  box-shadow: var(--control-focus-ring), var(--glow-primary);
}

/* 编辑按钮 - 纯图标微交互 */
.edit-buttons {
  display: flex;
  gap: 12px;
  margin-top: 12px;
  justify-content: flex-end;
}

.edit-buttons button {
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.edit-buttons button::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, rgba(var(--accent-primary-rgb), 0.22) 0%, transparent 70%);
  opacity: 0;
  transform: scale(0);
  transition: all 0.4s ease;
}

.edit-buttons button:hover::before {
  opacity: 1;
  transform: scale(2);
}

.edit-buttons button i {
  font-size: calc(18px * var(--ui-font-scale));
  position: relative;
  z-index: 1;
}

.edit-buttons button:hover {
  transform: scale(1.1) translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
}

.edit-buttons button:active {
  transform: scale(0.95);
}

.btn-save {
  background: var(--accent-success) !important;
  color: #15120d !important;
}

.btn-save:hover {
  box-shadow: var(--glow-success) !important;
}

.btn-cancel {
  background: linear-gradient(135deg, var(--text-secondary) 0%, var(--text-tertiary) 100%) !important;
  color: var(--ui-on-accent) !important;
}

.btn-cancel:hover {
  opacity: 0.85;
}

/* 响应式 */
@media (max-width: 768px) {
  .message {
    margin-bottom: var(--ui-space-4);
    /* 左右内边距由 .message 统一提供，header 不再自己加 */
    padding: var(--ui-space-4) var(--ui-space-3);
  }

  .message-header {
    padding: 0 0 6px;
    flex-wrap: nowrap; /* 禁止换行 */
    gap: 6px;
  }

  .floor-info {
    flex: 1;
    min-width: 0; /* 允许收缩 */
  }

  .floor-text {
    font-size: calc(11px * var(--ui-font-scale));
  }

  .message-meta {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
    margin-left: 0;
  }

  .message-actions {
    flex-shrink: 0; /* 不收缩 */
    gap: 4px;
  }

  .phase-state-badge,
  .inline-phase-indicator,
  .stream-state-badge {
    padding: 1px 6px;
    font-size: calc(10px * var(--ui-font-scale));
  }

  .message-actions button {
    width: 26px;
    height: 26px;
    border-radius: var(--ui-radius-sm);
  }

  .message-actions button i {
    font-size: calc(11px * var(--ui-font-scale));
  }

  .message-content {
    padding: 10px;
  }

  .fold-title {
    padding: 4px 8px;
  }

  .fold-body {
    padding: 4px 8px 6px;
  }

  .edit-buttons {
    gap: 8px;
    margin-top: 8px;
  }

  .edit-buttons button {
    width: 34px;
    height: 34px;
    border-radius: var(--ui-radius-sm);
  }

  .edit-buttons button i {
    font-size: calc(14px * var(--ui-font-scale));
  }
}

@media (max-width: 480px) {
  .message {
    margin-bottom: 8px;
    border-radius: var(--ui-radius-sm);
  }

  .message-header {
    padding: 5px 8px;
  }

  .floor-text {
    font-size: calc(10px * var(--ui-font-scale));
  }

  .message-actions button {
    width: 24px;
    height: 24px;
  }

  .message-actions button i {
    font-size: calc(10px * var(--ui-font-scale));
  }

  .message-content {
    padding: 8px;
    font-size: calc(13px * var(--ui-font-scale));
  }

  .variable-update-hint,
  .variable-update-warning {
    font-size: calc(11px * var(--ui-font-scale));
  }

  .fold-title {
    padding: 3px 6px;
  }

  .fold-body {
    padding: 3px 6px 4px;
  }

  .edit-buttons button {
    width: 32px;
    height: 32px;
  }

  .edit-buttons button i {
    font-size: calc(13px * var(--ui-font-scale));
  }
}
</style>
