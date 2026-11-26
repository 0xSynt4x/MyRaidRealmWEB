import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useActionInputStore = defineStore('actionInput', () => {
  const inputText = ref('');

  /**
   * 发送栏的两个附注框（只存内存、不进存档）：
   * - mainApiNote：只发给正文模型；
   * - variableApiNote：只发给变量更新模型。
   * 两个框是否展开也记在这里，收起不清字。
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
  };
});
