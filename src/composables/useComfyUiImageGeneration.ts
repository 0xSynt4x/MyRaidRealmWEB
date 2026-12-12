import { computed } from 'vue';
import { useI18n } from '../i18n';
import { useMessagesStore, type MessageGeneratedImage } from '../stores/messages';
import { useNotificationStore } from '../stores/notification';
import {
  DEFAULT_NOVELAI_MODEL,
  DEFAULT_NOVELAI_NOISE_SCHEDULE,
  DEFAULT_NOVELAI_SAMPLER,
  resolveNovelAiSize,
  useSettingsStore,
} from '../stores/settings';
import {
  ComfyUiError,
  detectComfyWorkflowFormat,
  fetchEnumOptions,
  generateComfyUiImage,
} from '../utils/comfyuiClient';
import { createGeneratedImageId, estimateDataUrlByteSize, saveGeneratedImage } from '../utils/imageStorage';
import { composeImageStylePrompt } from '../utils/imageStylePresets';
import { NovelAiImageError, generateNovelAiImage, isValidNovelAiSize, resolveNovelAiChannel } from '../utils/novelAiImageClient';
import { composeNovelAiPrompt } from '../utils/novelAiPromptPresets';
import { NanoBananaImageError, generateNanoBananaImage } from '../utils/nanoBananaImageClient';

/**
 * 驱动「点一下 → 按当前后端出图 → 结果写回消息记录」这条链路。
 *
 * 🔴 文件名保持 `useComfyUiImageGeneration` 是历史原因（改名会牵动消息组件的引用），
 * 但它的职责已经升级成**两条后端共用的出图入口**：按设置里的后端分发请求。
 *
 * 两条后端的产物形态不同：
 * - 本地 ComfyUI：图留在 ComfyUI 的 output 目录，消息里只存**地址**
 * - 云端 NovelAI：拿到的是图片数据本身，存进本机 IndexedDB，消息里只存**编号**
 */
export function useComfyUiImageGeneration() {
  const { t } = useI18n();
  const settingsStore = useSettingsStore();
  const messagesStore = useMessagesStore();
  const notificationStore = useNotificationStore();

  /** 生图总开关（两条后端共用） */
  const isEnabled = computed(() => settingsStore.imageGeneration.enabled);
  /** 当前生效的后端 */
  const backend = computed(() => settingsStore.imageGeneration.backend);
  const isNovelAi = computed(() => backend.value === 'novelai');
  const isNanoBanana = computed(() => backend.value === 'nanobanana');

  /**
   * 正在出图的每一张，各自挂一个中止开关（键 = 「楼层号:第几张」）。
   * 玩家在「生成中」那一格点「放弃」时用它掐断请求 —— 两条后端的客户端都认这个开关。
   */
  const runningControllers = new Map<string, AbortController>();

  function generationKey(messageId: number, imageIndex: number): string {
    return `${messageId}:${imageIndex}`;
  }

  const hasWorkflow = computed(() => Boolean(settingsStore.comfyUi.workflowJson.trim()));
  const hasPositiveNode = computed(() => Boolean(settingsStore.comfyUi.positiveNodeId));
  const hasNovelAiBaseUrl = computed(() => Boolean(settingsStore.novelAi.baseUrl.trim()));
  const hasNovelAiApiKey = computed(() => Boolean(settingsStore.novelAi.apiKey.trim()));
  const hasNanoBananaApiKey = computed(() => Boolean(settingsStore.nanoBanana.apiKey.trim()));
  const hasNanoBananaBaseUrl = computed(() =>
    settingsStore.nanoBanana.provider === 'google-official' || Boolean(settingsStore.nanoBanana.baseUrl.trim()),
  );

  /**
   * 出图按钮是否可用 —— 按当前后端判断。
   * 选了 NovelAI 但没填地址或 Key，按钮就该是灰的。
   */
  const isReady = computed(() => {
    if (!isEnabled.value) return false;
    if (isNovelAi.value) {
      const config = settingsStore.novelAi;
      const channel = resolveNovelAiChannel(config.baseUrl);
      const size = resolveNovelAiSize(config.sizeId, channel, config);
      return hasNovelAiBaseUrl.value && hasNovelAiApiKey.value && isValidNovelAiSize(size.width, size.height, channel);
    }
    if (isNanoBanana.value) return hasNanoBananaBaseUrl.value && hasNanoBananaApiKey.value;
    return hasWorkflow.value && hasPositiveNode.value;
  });

  /**
   * 把「画风预置」和 AI 写的场景拼成最终正向提示词。
   * 展示与实际提交共用这一个函数，避免「看到的」和「发出去的」对不上。
   */
  function composePrompt(scenePrompt: string): string {
    if (isNovelAi.value) {
      const { stylePrompt, positivePrompt } = settingsStore.novelAi;
      return composeNovelAiPrompt(stylePrompt, scenePrompt, positivePrompt);
    }
    const stylePrompt = isNanoBanana.value ? settingsStore.nanoBanana.stylePrompt : settingsStore.comfyUi.stylePrompt;
    return composeImageStylePrompt(stylePrompt, scenePrompt);
  }

  function describeComfyUiError(error: ComfyUiError): string {
    switch (error.code) {
      case 'unreachable':
      case 'cors':
        return t('comfyuiError.unreachable');
      case 'timeout':
        return t('comfyuiError.timeout');
      case 'invalid-url':
        return t('comfyuiError.invalidUrl');
      case 'invalid-node':
        return t('comfyuiError.invalidNode');
      case 'invalid-workflow':
        return t('comfyuiError.invalidWorkflow');
      case 'no-output':
        return t('comfyuiError.noOutput');
      case 'aborted':
        return t('comfyuiError.aborted');
      case 'execution-failed':
        return t('comfyuiError.executionFailed', { detail: error.message });
      default:
        return t('comfyuiError.unknown');
    }
  }

  function describeNovelAiError(error: NovelAiImageError): string {
    // 站点不一定给原因，占位符必须有东西可填
    const detail = { detail: error.detail || t('novelaiError.noDetail') };

    switch (error.code) {
      case 'invalid-url':
        return t('novelaiError.invalidUrl');
      case 'invalid-size':
        return t('novelaiError.invalidSize');
      case 'unreachable':
        return t('novelaiError.unreachable');
      case 'timeout':
        return t('novelaiError.timeout');
      case 'aborted':
        return t('novelaiError.aborted');
      case 'missing-key':
        return t('novelaiError.missingKey');
      case 'unauthorized':
        // 站点返回的原始说明必须带出去 —— 它常直接写明原因（token 无效 / 来源不被允许 等），
        // 只回一句「Key 无效」会把最有用的排查线索吞掉。
        return t('novelaiError.unauthorized', detail);
      case 'payment-required':
        return t('novelaiError.paymentRequired');
      case 'content-rejected':
        return t('novelaiError.contentRejected', detail);
      case 'rate-limited':
        // 与「配置错了」区分开：这条是等一会儿就好，重配参数没用
        return t('novelaiError.rateLimited');
      case 'empty-output':
        return t('novelaiError.emptyOutput');
      case 'storage-full':
        return t('novelaiError.storageFull');
      case 'bad-response':
        return t('novelaiError.badResponse', detail);
      default:
        return t('novelaiError.unknown');
    }
  }

  function describeError(error: unknown): string {
    if (error instanceof NovelAiImageError) return describeNovelAiError(error);
    if (error instanceof NanoBananaImageError) return describeNanoBananaError(error);
    if (error instanceof ComfyUiError) return describeComfyUiError(error);
    return isNovelAi.value ? t('novelaiError.unknown') : isNanoBanana.value ? t('nanoBananaError.unknown') : t('comfyuiError.unknown');
  }

  function describeNanoBananaError(error: NanoBananaImageError): string {
    const detail = { detail: error.detail || t('nanoBananaError.noDetail') };
    switch (error.code) {
      case 'invalid-url': return t('nanoBananaError.invalidUrl');
      case 'unreachable': return t('nanoBananaError.unreachable', detail);
      case 'timeout': return t('nanoBananaError.timeout');
      case 'aborted': return t('nanoBananaError.aborted');
      case 'missing-key': return t('nanoBananaError.missingKey');
      case 'unauthorized': return t('nanoBananaError.unauthorized', detail);
      case 'payment-required': return t('nanoBananaError.paymentRequired');
      case 'content-rejected': return t('nanoBananaError.contentRejected', detail);
      case 'rate-limited': return t('nanoBananaError.rateLimited');
      case 'empty-output': return t('nanoBananaError.emptyOutput', detail);
      case 'storage-full': return t('novelaiError.storageFull');
      case 'bad-response': return t('nanoBananaError.badResponse', detail);
    }
  }

  /**
   * 找工作流里那个「管比例、不管宽高」的分辨率选择器类名 —— 用来去 ComfyUI 问它的真实档位表。
   * 认不出来就返回空，让客户端退回内置标准档位名。
   */
  function findAspectSizeNodeType(workflow: Record<string, unknown>): string {
    for (const node of Object.values(workflow)) {
      if (!node || typeof node !== 'object') continue;
      const record = node as Record<string, unknown>;
      const classType = typeof record.class_type === 'string' ? record.class_type : '';
      if (!/resolution|aspect/i.test(classType)) continue;
      const inputs = record.inputs;
      if (!inputs || typeof inputs !== 'object') continue;
      if ('aspect_ratio' in (inputs as Record<string, unknown>)) return classType;
    }
    return '';
  }

  /**
   * 图片状态统一交给消息仓库写。
   * 正式楼层在 → 直接改；正文还在流式、楼层没落地 → 先暂存，等落地再并回 ——
   * 这样「生成中点出图」不会因为写不到楼层而白出。
   */
  function writeImageRecord(messageId: number, imageIndex: number, patch: Partial<MessageGeneratedImage>) {
    messagesStore.writeGeneratedImage(messageId, imageIndex, patch);
  }

  /** 本地 ComfyUI 那条路：结果只存图片地址 */
  async function generateWithComfyUi(
    messageId: number,
    imageIndex: number,
    finalPrompt: string,
    signal: AbortSignal,
  ) {
    const config = settingsStore.comfyUi;

    /**
     * 工作流准备不了时的统一出口。
     * 🔴 这里**不能**只弹个提示就 return —— 调用方已经把这张标成「生成中」了，
     * 静默返回会让它永远转圈（再点也只是重新标一次「生成中」）。必须落成「失败」。
     */
    const failWorkflow = (message: string) => {
      writeImageRecord(messageId, imageIndex, { status: 'error', prompt: finalPrompt, error: message });
      notificationStore.error(message);
    };

    // 界面格式的工作流要先解析过一次、转成 API 格式才能提交
    const apiSource = config.workflowApiJson.trim() || config.workflowJson;
    if (detectComfyWorkflowFormat(apiSource) !== 'api') {
      failWorkflow(t('comfyuiError.workflowNotParsed'));
      return;
    }

    let workflow: Record<string, unknown>;
    try {
      workflow = JSON.parse(apiSource) as Record<string, unknown>;
    } catch {
      failWorkflow(t('comfyuiError.invalidWorkflow'));
      return;
    }

    /**
     * 分辨率选择器的档位名是节点定义的**枚举表**，不是自由文本。
     * 这里先去 ComfyUI 问真实选项；问不到就传空，由客户端退回内置标准档位名。
     * 🔴 绝不能自己拼档位名 —— 拼错一个括号就对不上表项，选择器算不出宽高，
     * 空 latent 拿不到尺寸，整条推理断掉，而 ComfyUI 仍报「执行成功」。
     */
    let aspectChoices: string[] | undefined;
    if (config.overrideSize) {
      const selectorType = findAspectSizeNodeType(workflow);
      if (selectorType) {
        aspectChoices = (await fetchEnumOptions(config.baseUrl, selectorType, 'aspect_ratio', signal)) ?? undefined;
      }
    }

    const images = await generateComfyUiImage({
      baseUrl: config.baseUrl,
      workflow,
      positiveNodeId: config.positiveNodeId,
      negativeNodeId: config.negativeNodeId || undefined,
      prompt: finalPrompt,
      negativePrompt: config.negativePrompt.trim() || undefined,
      width: config.overrideSize ? config.width : undefined,
      height: config.overrideSize ? config.height : undefined,
      aspectChoices,
      randomSeed: config.randomSeed,
      fixedSeed: config.fixedSeed,
      signal,
    });

    const first = images[0];
    if (!first) {
      throw new ComfyUiError('no-output', 'empty');
    }

    writeImageRecord(messageId, imageIndex, {
      status: 'done',
      url: first.url,
      filename: first.filename,
      prompt: finalPrompt,
      error: undefined,
    });
  }

  /** NovelAI 那条路：图存进本机仓库，消息里只留编号 */
  async function generateWithNovelAi(
    messageId: number,
    imageIndex: number,
    finalPrompt: string,
    signal: AbortSignal,
  ) {
    const config = settingsStore.novelAi;
    const size = resolveNovelAiSize(config.sizeId, resolveNovelAiChannel(config.baseUrl), config);

    const images = await generateNovelAiImage({
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      prompt: finalPrompt,
      negativePrompt: config.negativePrompt,
      model: config.model.trim() || DEFAULT_NOVELAI_MODEL,
      width: size.width,
      height: size.height,
      steps: config.steps,
      scale: config.scale,
      // 三个「下拉 + 自定义」字段可能停在空的自定义框上 —— 空值一律落回默认，别把空串发出去
      sampler: config.sampler.trim() || DEFAULT_NOVELAI_SAMPLER,
      noiseSchedule: config.noiseSchedule.trim() || DEFAULT_NOVELAI_NOISE_SCHEDULE,
      cfgRescale: config.cfgRescale,
      signal,
    });

    const first = images[0];
    if (!first) {
      throw new NovelAiImageError('empty-output', 'empty');
    }

    const imageId = createGeneratedImageId();

    try {
      await saveGeneratedImage({
        id: imageId,
        dataUrl: first.dataUrl,
        mimeType: first.mimeType,
        prompt: finalPrompt,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      // 图已经拿到了，只是存不下 —— 说清是「存储满了」而不是「出图失败」
      console.warn('[Image] 云端图片写入本机仓库失败:', error, {
        byteSize: estimateDataUrlByteSize(first.dataUrl),
      });
      throw new NovelAiImageError('storage-full', 'save-failed', String((error as Error)?.message ?? error));
    }

    writeImageRecord(messageId, imageIndex, {
      status: 'done',
      imageId,
      prompt: finalPrompt,
      url: undefined,
      filename: undefined,
      error: undefined,
    });
  }

  /** MMSP / Google Nano Banana：图片也进入本机图片缓存，消息仅保存图片编号。 */
  async function generateWithNanoBanana(
    messageId: number,
    imageIndex: number,
    finalPrompt: string,
    signal: AbortSignal,
  ) {
    const generated = await generateNanoBananaImage({
      settings: settingsStore.nanoBanana,
      prompt: finalPrompt,
      signal,
      corsRelayEnabled: settingsStore.apiCorsRelay,
    });
    const imageId = createGeneratedImageId();
    try {
      await saveGeneratedImage({
        id: imageId,
        dataUrl: generated.dataUrl,
        mimeType: generated.mimeType,
        prompt: finalPrompt,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      console.warn('[Image] Nano Banana 图片写入本机仓库失败:', error, {
        byteSize: estimateDataUrlByteSize(generated.dataUrl),
      });
      throw new NanoBananaImageError('storage-full', 'save-failed', String((error as Error)?.message ?? error));
    }
    writeImageRecord(messageId, imageIndex, {
      status: 'done', imageId, prompt: finalPrompt, url: undefined, filename: undefined, error: undefined,
    });
  }

  async function generateForMessage(messageId: number, imageIndex: number, prompt: string) {
    if (!isEnabled.value) {
      notificationStore.warning(t('comfyuiError.notEnabled'));
      return;
    }
    if (isNovelAi.value && hasNovelAiBaseUrl.value && hasNovelAiApiKey.value) {
      const config = settingsStore.novelAi;
      const channel = resolveNovelAiChannel(config.baseUrl);
      const size = resolveNovelAiSize(config.sizeId, channel, config);
      if (!isValidNovelAiSize(size.width, size.height, channel)) {
        notificationStore.warning(t('novelaiError.invalidSize'));
        return;
      }
    }
    if (!isReady.value) {
      notificationStore.warning(isNovelAi.value
        ? t('novelaiError.notConfigured')
        : isNanoBanana.value ? t('nanoBananaError.notConfigured') : t('comfyuiError.notConfigured'));
      return;
    }

    // 画风预置 + AI 写的场景 = 真正提交的正向提示词
    const finalPrompt = composePrompt(prompt);

    const key = generationKey(messageId, imageIndex);
    const controller = new AbortController();
    runningControllers.set(key, controller);

    writeImageRecord(messageId, imageIndex, { status: 'running', prompt: finalPrompt, error: undefined });

    try {
      if (isNovelAi.value) {
        await generateWithNovelAi(messageId, imageIndex, finalPrompt, controller.signal);
      } else if (isNanoBanana.value) {
        await generateWithNanoBanana(messageId, imageIndex, finalPrompt, controller.signal);
      } else {
        await generateWithComfyUi(messageId, imageIndex, finalPrompt, controller.signal);
      }
    } catch (error) {
      // 这一次已经被新的一次生成顶掉了，就不要再回写状态
      if (runningControllers.get(key) !== controller) return;

      if (controller.signal.aborted) {
        // 玩家点了「放弃」—— 落成「已放弃」，不弹错误通知（界面上已经写明）。
        // 🔴 不能落回 idle：正文还在流式的话，自动生图会立刻把同一张又拉起来。
        writeImageRecord(messageId, imageIndex, {
          status: 'error',
          prompt: finalPrompt,
          error: t('messageImage.canceled'),
        });
      } else {
        const message = describeError(error);
        writeImageRecord(messageId, imageIndex, { status: 'error', prompt: finalPrompt, error: message });
        notificationStore.error(message);
      }
    } finally {
      if (runningControllers.get(key) === controller) {
        runningControllers.delete(key);
      }
    }
  }

  /** 放弃这一张的出图：掐断正在跑的请求，界面会落成「已放弃」并可重试 */
  function cancelGeneration(messageId: number, imageIndex: number) {
    runningControllers.get(generationKey(messageId, imageIndex))?.abort();
  }

  return {
    isEnabled,
    isReady,
    backend,
    isNovelAi,
    isNanoBanana,
    composePrompt,
    generateForMessage,
    cancelGeneration,
    describeError,
  };
}
