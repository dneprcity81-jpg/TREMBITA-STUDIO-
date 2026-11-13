import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { buildFallbackStudioResponse } from '../src/assistant/localAssistant';

test('offline assistant preserves tempo, EQ, spatial and chord commands', () => {
  expect(buildFallbackStudioResponse('темп 110 BPM', {}, 'ru').actions)
    .toContainEqual({ type: 'bpm', value: 110 });
  expect(buildFallbackStudioResponse('сделай вокал громче', {}, 'ru').actions)
    .toContainEqual({ type: 'stem_volume', stemType: 'lead_vocals', value: 1.2 });
  expect(buildFallbackStudioResponse('додай концертний зал', {}, 'uk').actions)
    .toContainEqual({ type: 'audio_fx_preset', preset: 'concert_hall' });
  expect(buildFallbackStudioResponse('add chord Dm', {}, 'en').actions)
    .toContainEqual({ type: 'add_chord', chord: 'Dm', bar: 4 });
  expect(buildFallbackStudioResponse('Hello', {}, 'en').actions).toEqual([]);
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByTitle('Play', { exact: true }).waitFor();
  for (let i = 0; i < 3; i++) await page.getByTitle('Мова / Язык / Language', { exact: true }).click();
});

test('all studio views render and transport plays without runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const title of ['DAW Timeline', 'Studio Mixing', 'AI Mastering', 'Harmony & Chords', 'Metronome & BPM', 'Stem Mixer']) {
    await page.getByTitle(title, { exact: true }).click();
    await expect(page.getByTitle(title, { exact: true })).toHaveClass(/btn-active-orange/);
  }
  await page.getByTitle('Play', { exact: true }).click();
  await expect(page.getByTitle('Pause', { exact: true })).toBeVisible();
  await page.getByTitle('Pause', { exact: true }).click();
  await expect(page.getByTitle('Play', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('production assistant changes BPM without a Vite backend', async ({ page }) => {
  await page.getByTitle('ІІ Звукорежисер TREMBITA', { exact: true }).click();
  const input = page.getByPlaceholder(/Describe desired sound/);
  await input.fill('темп 110 BPM');
  await input.press('Enter');
  await expect(page.locator('header')).toContainText('110 BPM');
  await expect(page.getByText(/^Установлен темп 110 BPM/)).toBeVisible();
});

test('Android safe areas keep transport and assistant clear of system bars', async ({ page }) => {
  await page.evaluate(() => {
    document.documentElement.classList.add('native-app');
    document.documentElement.style.setProperty('--safe-area-inset-top', '32px');
    document.documentElement.style.setProperty('--safe-area-inset-bottom', '24px');
  });
  const header = await page.locator('header').boundingBox();
  const play = await page.getByTitle('Play', { exact: true }).boundingBox();
  expect(header!.y).toBeGreaterThanOrEqual(32);
  expect(play!.y + play!.height).toBeLessThanOrEqual(page.viewportSize()!.height - 24);
  await page.getByTitle('ІІ Звукорежисер TREMBITA', { exact: true }).click();
  const input = await page.getByPlaceholder(/Describe desired sound/).boundingBox();
  expect(input!.y + input!.height).toBeLessThanOrEqual(page.viewportSize()!.height - 24);
});

test('audio import persists and exports actual WAV, MIDI and ZIP files', async ({ page }) => {
  const sampleRate = 22050;
  const samples = sampleRate;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples * 2, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24); wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) wav.writeInt16LE(Math.round(Math.sin(i * 2 * Math.PI * 440 / sampleRate) * 6000), 44 + i * 2);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'smoke-tone.wav', mimeType: 'audio/wav', buffer: wav });
  await expect(page.locator('header')).toContainText('smoke-tone', { timeout: 60_000 });
  await page.reload();
  await expect(page.locator('header')).toContainText('smoke-tone', { timeout: 30_000 });
  await page.getByTitle('Експорт треку', { exact: true }).click();

  for (const [button, magic, extension] of [
    [/^Download WAV/, 'RIFF', '.wav'],
    [/Експорт гармонії та темпу в MIDI/, 'MThd', '.mid'],
    [/Всі 8 стемів у ZIP/, 'PK', '.zip'],
  ] as const) {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: button }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toMatch(new RegExp(`\\${extension}$`));
    const file = await readFile((await download.path())!);
    expect(file.subarray(0, magic.length).toString()).toBe(magic);
    expect(file.length).toBeGreaterThan(40);
  }
});

test('source archive remains available in the production build', async ({ page }) => {
  await page.getByTitle('Вихідний код / Завантажити ZIP', { exact: true }).click();
  const link = page.locator('a[download="TREMBITA-source-code.zip"]');
  await expect(link).toBeVisible();
  const pending = page.waitForEvent('download');
  await link.click();
  const file = await readFile((await (await pending).path())!);
  expect(file.subarray(0, 2).toString()).toBe('PK');
  expect(file.length).toBeGreaterThan(50_000);
});
