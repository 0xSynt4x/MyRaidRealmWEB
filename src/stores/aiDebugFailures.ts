import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  clearStandaloneAiDebugFailures,
  loadStandaloneAiDebugFailures,
  type StandaloneAiDebugFailureRecord,
} from '../utils/standaloneAiDebugFailures';

/**
 * AI 调试页「失败的请求」列表。
 *
 * 只做一层响应式包装：真正的读写都在 `utils/standaloneAiDebugFailures` 的纯数据层里。
 * 控制台打开时刷新一次，展示期间订阅运行时新增的失败请求。
 */
export const useAiDebugFailuresStore = defineStore('ai-debug-failures', () => {
  const failures = ref<StandaloneAiDebugFailureRecord[]>(loadStandaloneAiDebugFailures());

  function refresh() {
    failures.value = loadStandaloneAiDebugFailures();
  }

  function clear() {
    clearStandaloneAiDebugFailures();
    failures.value = [];
  }

  return { failures, refresh, clear };
});
