import {
  cloneTavernPresetDocument,
  getTavernPromptOrder,
  slimStandaloneTavernPresetDocument,
  standaloneTavernPresetDocument,
  type StandaloneTavernPresetDocument,
  type StandaloneTavernPromptDefinition,
  type StandaloneTavernPromptOrderItem,
} from './standaloneTavernPreset';

// 用模板中的稳定标识关联控件。玩家可以改名、移动规则，原文仍从预设读取。
export const perspectives = [
  '93c7a9a3-9851-4841-989c-9deda94f4ceb',
  '548278ac-9c9d-435e-9741-cf3019453aea',
  '9ea9a595-8e4f-445c-9790-dab5dc62b355',
];
export const customStyleId = 'myraidrealm:writing-style';
export const styles = [
  '7e0d482c-2655-4e7c-95b7-5b6e4ac91d99',
  '30aedd9c-3fe4-4c44-9587-41dbc201563c',
  'd0477dd5-96bd-4dd3-9caa-5858053a8be3',
  '15bc5fdb-d2e7-48f7-a0b3-be75d5591271',
  '7b2128e7-abe4-42ae-baba-e4a30b14c020',
  'd22c80f3-707f-439e-9e12-54e897f6eb6b',
  '3865e9b6-36f7-43e9-92c2-628bf6288dad',
  customStyleId,
];
export const wordCountId = '19cd03f0-39a7-43de-8756-05a14ad984d0';
const styleStart = '0919dc2c-01dc-49e3-bc27-9bd013d96e33';
const styleEnd = 'ee023364-37d8-4481-82ca-76d9bb62c2f2';
const writingEnd = '2f647de9-20bd-4b7f-ad72-010f3eac9ba7';
const hiddenRules = new Set([
  styleStart,
  styleEnd,
  'e2778046-6b5e-413b-8748-951dd49d06a8',
  writingEnd,
  'chatHistory',
  'worldInfoBefore',
  'worldInfoAfter',
  'dialogueExamples',
]);

export function createWritingDraft(source: StandaloneTavernPresetDocument) {
  const document = cloneTavernPresetDocument(slimStandaloneTavernPresetDocument(source));
  const prompts = (document.prompts ??= []);
  let order = getTavernPromptOrder(document);
  if (!order) {
    order = [];
    (document.prompt_order ??= []).push({ order });
  }
  if (!order.length) {
    for (const prompt of prompts) {
      if (prompt?.identifier) order.push({ identifier: prompt.identifier });
    }
  }
  // 只在打开时识别空占位符，编辑过程中删光文字也要保留输入框。
  const placeholders = new Set(
    prompts
      .filter(prompt => typeof prompt?.content !== 'string' || !prompt.content.trim())
      .map(prompt => prompt?.identifier),
  );
  return { document, prompts, order, placeholders };
}

export type WritingDraft = ReturnType<typeof createWritingDraft>;

function validOrderEntry(entry: unknown): entry is { identifier: string; enabled?: boolean } {
  if (!entry || typeof entry !== 'object' || !('identifier' in entry)) return false;
  return (
    typeof entry.identifier === 'string' &&
    !!entry.identifier.trim() &&
    (!('enabled' in entry) || typeof entry.enabled === 'boolean')
  );
}

/** 先检查外部文件再建草稿。文件里的插件配置等无关字段不进入编辑器。 */
export function importWritingDraft(input: unknown): WritingDraft | null {
  if (!input || typeof input !== 'object' || !('prompts' in input) || !Array.isArray(input.prompts)) return null;
  const ids = new Set<string>();
  for (const prompt of input.prompts) {
    if (!validOrderEntry(prompt) || ids.has(prompt.identifier)) return null;
    if ('content' in prompt && typeof prompt.content !== 'string') return null;
    if ('name' in prompt && typeof prompt.name !== 'string') return null;
    if ('role' in prompt && prompt.role !== 'user' && prompt.role !== 'system' && prompt.role !== 'assistant')
      return null;
    if ('marker' in prompt && typeof prompt.marker !== 'boolean') return null;
    if ('system_prompt' in prompt && typeof prompt.system_prompt !== 'boolean') return null;
    ids.add(prompt.identifier);
  }
  if ('prompt_order' in input) {
    if (!Array.isArray(input.prompt_order)) return null;
    for (const group of input.prompt_order) {
      if (!Array.isArray(group?.order)) return null;
      if ('character_id' in group && typeof group.character_id !== 'string' && typeof group.character_id !== 'number')
        return null;
      const seen = new Set<string>();
      for (const item of group.order) {
        if (!validOrderEntry(item) || !ids.has(item.identifier) || seen.has(item.identifier)) return null;
        seen.add(item.identifier);
      }
    }
  }
  const draft = createWritingDraft(input as StandaloneTavernPresetDocument);
  const rules = writingRules(draft);
  if (!rules.length) return null;
  // 只有文本而无开关的外部规则默认启用，保留文件明确指定的关闭状态。
  for (const { item, prompt } of rules) {
    if (item.enabled === undefined && prompt.enabled === undefined) item.enabled = true;
  }
  return draft;
}

export function writingRules(draft: WritingDraft) {
  const definitions = new Map(draft.prompts.map(prompt => [prompt?.identifier, prompt]));
  return draft.order.flatMap((item, index) => {
    const id = item?.identifier;
    const prompt = definitions.get(id);
    if (typeof id !== 'string' || !prompt || prompt.marker || hiddenRules.has(id) || draft.placeholders.has(id))
      return [];
    return [{ id, prompt, item, index, enabled: item.enabled ?? prompt.enabled ?? false }];
  });
}

export function templateRule(id: string): StandaloneTavernPromptDefinition {
  if (id === customStyleId) return { identifier: id, role: 'user', content: '' };
  return standaloneTavernPresetDocument.prompts!.find(prompt => prompt.identifier === id)!;
}

function insertWritingRule(draft: WritingDraft, item: StandaloneTavernPromptOrderItem) {
  const isStyle = styles.includes(item.identifier ?? '');
  const index = draft.order.findIndex(
    entry =>
      (isStyle && entry?.identifier === styleEnd) ||
      entry?.identifier === writingEnd ||
      entry?.identifier === 'chatHistory',
  );
  draft.order.splice(index < 0 ? draft.order.length : index, 0, item);
}

export function addWritingRule(draft: WritingDraft, prompt: StandaloneTavernPromptDefinition) {
  draft.prompts.push(prompt);
  insertWritingRule(draft, { identifier: prompt.identifier, enabled: true });
}

function setTemplateRule(draft: WritingDraft, id: string, enabled: boolean) {
  let prompt = draft.prompts.find(entry => entry?.identifier === id);
  if (!prompt && !enabled) return;
  if (!prompt) {
    prompt = { ...templateRule(id) };
    draft.prompts.push(prompt);
  } else if (enabled && draft.placeholders.delete(id)) {
    prompt.content = templateRule(id).content;
  }
  const items = draft.order.filter(entry => entry?.identifier === id);
  if (!items.length && enabled) insertWritingRule(draft, { identifier: id, enabled });
  for (const item of items) item.enabled = enabled;
  prompt.enabled = enabled;
}

export function chooseWritingOption(draft: WritingDraft, group: string[], selected: string) {
  for (const id of group) setTemplateRule(draft, id, id === selected);
  if (group === styles) {
    // 只有带原配文风首尾的模板才联动这两条，避免把它们追加到外部规则之后。
    for (const id of [styleStart, styleEnd]) {
      if (draft.order.some(entry => entry?.identifier === id)) setTemplateRule(draft, id, Boolean(selected));
    }
  }
}

const wordRange = /(\d+)(\s*到\s*)(\d+)(?=\s*字)/;

export function readWordRange(draft: Pick<WritingDraft, 'prompts'>) {
  const rule = draft.prompts.find(prompt => prompt?.identifier === wordCountId) ?? templateRule(wordCountId);
  const match = typeof rule.content === 'string' && rule.content.match(wordRange);
  return match ? { min: Number(match[1]), max: Number(match[3]) } : null;
}

export function setWordRange(draft: WritingDraft, min: number, max: number) {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 1 || max < min) return false;
  const previous = readWordRange(draft);
  if (!previous) return false;
  const unchanged = previous.min === min && previous.max === max;
  if (unchanged && writingRules(draft).some(rule => rule.id === wordCountId && rule.enabled)) return true;
  setTemplateRule(draft, wordCountId, true);
  if (unchanged) return true;
  const rule = draft.prompts.find(prompt => prompt.identifier === wordCountId)!;
  rule.content = rule.content!.replace(wordRange, (_, _low, separator) => `${min}${separator}${max}`);
  return true;
}
