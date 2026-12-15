import { describe, expect, it } from 'vitest';
import { pickVoice, type VoiceInfo } from './speech-voice';

const voice = (name: string, lang: string, localService = true): VoiceInfo => ({ name, lang, localService });

describe('pickVoice', () => {
  it('takes a Russian woman’s voice for Russian text, not the default English one', () => {
    const voices = [voice('Samantha', 'en-US'), voice('Yuri', 'ru-RU'), voice('Milena', 'ru-RU')];
    expect(pickVoice(voices, 'ru-RU')?.name).toBe('Milena');
  });

  it('prefers the Premium or Enhanced build of a voice', () => {
    const voices = [voice('Milena', 'ru-RU'), voice('Milena (Enhanced)', 'ru-RU'), voice('Katya (Premium)', 'ru_RU')];
    expect(pickVoice(voices, 'ru-RU')?.name).toBe('Katya (Premium)');
  });

  it('prefers a voice on the device over a network one of the same kind', () => {
    const voices = [voice('Google US English Female', 'en-US', false), voice('Samantha', 'en-US')];
    expect(pickVoice(voices, 'en-US')?.name).toBe('Samantha');
  });

  it('never takes a sound effect or a robotic Eloquence voice while a real one exists', () => {
    const voices = [voice('Bubbles', 'en-US'), voice('Flo (English (US))', 'en-US'), voice('Daniel', 'en-GB'), voice('Samantha', 'en-US')];
    expect(pickVoice(voices, 'en-US')?.name).toBe('Samantha');
    expect(pickVoice([voice('Flo (English (US))', 'en-US'), voice('Daniel', 'en-GB')], 'en-US')?.name).toBe('Daniel');
  });

  it('falls back to any voice of the language, and to none without one', () => {
    expect(pickVoice([voice('Yuri', 'ru-RU')], 'ru-RU')?.name).toBe('Yuri');
    expect(pickVoice([voice('Samantha', 'en-US')], 'ru-RU')).toBeNull();
  });
});
