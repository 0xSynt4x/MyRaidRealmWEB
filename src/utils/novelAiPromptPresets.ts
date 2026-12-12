/** 官方文本预设仅用于填入编辑框，请求本身不再启用隐藏的自动预设。
 * 来源：https://docs.novelai.net/en/image/qualitytags
 *       https://docs.novelai.net/en/image/undesiredcontent
 */
export type NovelAiUcPreset = 0 | 1 | 3 | 4 | 'custom';
export const NOVELAI_UC_PRESET_VALUES = [0, 1, 3, 4] as const;

const FULL_HEAVY = 'lowres, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, dithering, halftone, screentone, multiple views, logo, too many watermarks, negative space, blank page';
const FULL_LIGHT = 'lowres, artistic error, scan artifacts, worst quality, bad quality, jpeg artifacts, multiple views, very displeasing, too many watermarks, negative space, blank page';
const CURATED_HEAVY = 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, negative space, blank page';
const CURATED_LIGHT = 'blurry, lowres, upscaled, artistic error, scan artifacts, jpeg artifacts, logo, too many watermarks, negative space, blank page';
const CURATED_HUMAN = 'blurry, lowres, upscaled, artistic error, film grain, scan artifacts, bad anatomy, bad hands, worst quality, bad quality, jpeg artifacts, very displeasing, chromatic aberration, halftone, multiple views, logo, too many watermarks, @_@, mismatched pupils, glowing eyes, negative space, blank page';

export function getNovelAiQualityPrompt(model: string): string {
  switch (model.trim()) {
    case 'nai-diffusion-4-5-full': return 'location, very aesthetic, masterpiece, no text';
    case 'nai-diffusion-4-5-curated': return 'location, masterpiece, no text, -0.8::feet::, rating:general';
    case 'nai-diffusion-5-full':
    case 'nai-diffusion-5-curated': return 'very aesthetic, masterpiece, no text';
    default: return '';
  }
}

export function getNovelAiNegativePrompt(model: string, preset: NovelAiUcPreset): string {
  if (preset === 4 || preset === 'custom' || !getNovelAiQualityPrompt(model)) return '';
  if (model.trim() === 'nai-diffusion-4-5-curated') {
    return preset === 0 ? CURATED_HEAVY : preset === 1 ? CURATED_LIGHT : CURATED_HUMAN;
  }
  if (preset === 1) {
    return model.trim().startsWith('nai-diffusion-5-')
      ? 'lowres, bad hands, bad anatomy, artistic error, sepia, white haze, worst quality, very displeasing, jpeg artifacts, 0::ai-generated::'
      : FULL_LIGHT;
  }
  return preset === 0 ? FULL_HEAVY : `${FULL_HEAVY}, @_@, mismatched pupils, glowing eyes, bad anatomy`;
}

/** 与界面展示共用：画风、场景、正向质量词各拼入一次。 */
export function composeNovelAiPrompt(style: string, scene: string, positive: string): string {
  return [style, scene, positive].map(text => text.trim()).filter(Boolean).join(', ');
}
