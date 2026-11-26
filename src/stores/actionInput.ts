import { defineStore } from 'pinia';
import { ref } from 'vue';

/** 楼层上存的两条附注；两条都为空时楼层不写这个键 */
export type MessageApiNotes = {
  mainApiNote?: string;
  variableApiNote?: string;
};

/**
 * 把两个框的内容整理成楼层上存的形式。
 *
 * 规则只有这一处：首尾空白去掉；全空白的当作没写；两条都没有就返回 undefined（楼层不写这个键）。
 * 发送、编辑保存、重新发送都用它，免得各处判断不一致。
 */
export function normalizeMessageApiNotes(input: {
  mainApiNote?: string | null;
  variableApiNote?: string | null;
}): MessageApiNotes | undefined {
  const mainApiNote = (input.mainApiNote ?? '').trim();
  const variableApiNote = (input.variableApiNote ?? '').trim();
  const notes: MessageApiNotes = {};
  if (mainApiNote) {
    notes.mainApiNote = mainApiNote;
  }
  if (variableApiNote) {
    notes.variableApiNote = variableApiNote;
  }
  return notes.mainApiNote || notes.variableApiNote ? notes : undefined;
}

export const useActionInputStore = defineStore('actionInput', () => {
  const inputText = ref('');

  /**
   * 发送栏的两个附注框：
   * - mainApiNote：只发给正文模型；
   * - variableApiNote：只发给变量更新模型。
   *
   * 这里存的是「草稿」。点发送时内容会存进玩家楼层（见 MessageRecord.api_notes）并随存档走，
   * 然后两个框全清、都折叠。编辑楼层 / 重新发送时会把楼层上的附注回填到这里。
   */
  const mainApiNote = ref('');
  const variableApiNote = ref('');
  const showMainApiNote = ref(false);
  const showVariableApiNote = ref(false);

  function clearMainApiNote() {
    mainApiNote.value = '';
  }

  function clearVariableApiNote() {
    variableApiNote.value = '';
  }

  function toggleMainApiNote() {
    showMainApiNote.value = !showMainApiNote.value;
  }

  function toggleVariableApiNote() {
    showVariableApiNote.value = !showVariableApiNote.value;
  }

  /** 读取两个框的当前内容，整理成楼层上存的形式（全空返回 undefined） */
  function readApiNotes(): MessageApiNotes | undefined {
    return normalizeMessageApiNotes({
      mainApiNote: mainApiNote.value,
      variableApiNote: variableApiNote.value,
    });
  }

  /**
   * 发送后调用：两个框全清并折叠 —— 不管有没有字。
   * 前提是内容已经存进玩家楼层，所以这里不留底。
   */
  function consumeApiNotes() {
    mainApiNote.value = '';
    variableApiNote.value = '';
    showMainApiNote.value = false;
    showVariableApiNote.value = false;
  }

  /**
   * 把楼层上的附注回填进两个框（编辑楼层 / 重新发送时用）。
   * 有内容的框自动展开，没有的收起并清空 —— 保证框里不会残留上一条的附注。
   */
  function fillApiNotes(notes: MessageApiNotes | undefined) {
    mainApiNote.value = notes?.mainApiNote ?? '';
    variableApiNote.value = notes?.variableApiNote ?? '';
    showMainApiNote.value = Boolean(mainApiNote.value);
    showVariableApiNote.value = Boolean(variableApiNote.value);
  }

  function setInputText(text: string) {
    inputText.value = text;
  }

  function appendInputText(text: string) {
    // 如果输入框已有内容,在末尾追加换行符后再追加新文本
    if (inputText.value.trim()) {
      inputText.value = inputText.value + '\n' + text;
    } else {
      inputText.value = text;
    }
  }

  function clearInput() {
    inputText.value = '';
  }

  return {
    inputText,
    setInputText,
    appendInputText,
    clearInput,
    mainApiNote,
    variableApiNote,
    showMainApiNote,
    showVariableApiNote,
    clearMainApiNote,
    clearVariableApiNote,
    toggleMainApiNote,
    toggleVariableApiNote,
    readApiNotes,
    consumeApiNotes,
    fillApiNotes,
  };
});
