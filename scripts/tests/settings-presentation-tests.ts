import assert from 'node:assert/strict';
import { createPinia, getActivePinia, setActivePinia } from 'pinia';
import { useSettingsStore } from '../../src/stores/settings';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const STORAGE_KEY = 'tavern_helper_settings_诸界穿越模拟器_NW';
async function testBackgroundStorageFailurePreservesPreviousImage() {
  const pinia = getActivePinia();
  const previous = localStorage.getItem(STORAGE_KEY);
  const originalSet = localStorage.setItem;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ imageGenerationSettingsVersion: 1 }));
  setActivePinia(createPinia());
  const settings = useSettingsStore();
  try {
    const url = 'data:image/png;base64,local-image';
    assert.equal(settings.setBackgroundImageUrl(url), true);
    assert.equal(settings.backgroundImage.imageUrl, url);
    assert.equal(JSON.parse(localStorage.getItem(STORAGE_KEY)!).backgroundImage.imageUrl, url);
    const stateBefore = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    const previousWarn = console.warn;
    try {
      console.warn = () => {};
      localStorage.setItem = () => {
        throw new DOMException('Storage quota', 'QuotaExceededError');
      };
      assert.equal(settings.setBackgroundImageUrl('data:image/png;base64,replacement'), false);
      assert.equal(settings.backgroundImage.imageUrl, url);
      assert.deepEqual(JSON.parse(localStorage.getItem(STORAGE_KEY)!), stateBefore);
      assert.equal(settings.setBackgroundImageUrl(''), false);
      assert.equal(settings.backgroundImage.imageUrl, url);
    } finally {
      localStorage.setItem = originalSet;
      console.warn = previousWarn;
    }
    assert.equal(settings.setBackgroundImageUrl(''), true);
    assert.equal(settings.backgroundImage.imageUrl, '');
  } finally {
    settings.$dispose();
    setActivePinia(pinia);
    if (previous === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, previous);
  }
}
function testNotificationSoundDurationAndAudibleTail() {
  const wav = readFileSync(resolve(__dirname, '../../src/assets/audio/notification-done.wav'));
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  const rate = wav.readUInt32LE(24);
  const channels = wav.readUInt16LE(22);
  const bits = wav.readUInt16LE(34);
  const bytes = wav.readUInt32LE(40);
  const duration = bytes / ((rate * channels * bits) / 8);
  assert.ok(duration >= 1 && duration <= 2, `duration ${duration}`);
  let peak = 0;
  for (let i = 44 + Math.floor(rate * 1.1) * 2; i < 44 + bytes; i += 2)
    peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
  assert.ok(peak > 100, 'Sound must still be audible after one second, rather than silence padding');
}
export const settingsPresentationTests = [
  [
    'background local image save is atomic when browser storage fails',
    testBackgroundStorageFailurePreservesPreviousImage,
  ],
  ['notification chime lasts at least one second with an audible tail', testNotificationSoundDurationAndAudibleTail],
] as const;
