import notificationDoneUrl from '../assets/audio/notification-done.wav?url';

/**
 * 模块级 `<audio>` 单例。`playNotificationSound` 用它播提示音；
 * 不挂到任何组件上——composable 没模板，不能照搬首页那种 `<audio ref="...">`。
 * 用户可以「换主题 / 切场景」之间反复触发「AI 请求结束」回调，
 * 多个并发请求会撞一起，所以只留一个实例，currentTime 归 0 重头放即可。
 */
let notificationAudio: HTMLAudioElement | null = null;

/**
 * 模块级暴露的兜底入口：任何想「AI 请求结束后播一声」的地方都能直接调，
 * 不必拿到 `useMessageActions` 实例。范式跟函数内一致，autoplay 被拒就静默。
 *
 * 守卫 `Audio` 是否存在：SSR / node 测试 / 旧 webview 这类没构造器
 * 的环境下，`new Audio` 是同步 `ReferenceError`，直接 return，提示音是
 * 锦上添花不能让它拖累主链路。autoplay 拒绝、文件解码失败等异步问题
 * 走 `.catch` 静默吞。
 */
export function playNotificationSoundStandalone(): void {
  if (typeof Audio === 'undefined') {
    return;
  }
  if (!notificationAudio) {
    notificationAudio = new Audio(notificationDoneUrl);
    notificationAudio.preload = 'auto';
    notificationAudio.volume = 0.5;
  }
  const audio = notificationAudio;
  try {
    audio.currentTime = 0;
  } catch {
    /* 见上 */
  }
  void audio.play().catch(() => {
    /* 见上 */
  });
}
