import { describe, expect, it } from 'vitest';
import { speakableText } from './speakable-text';

describe('speakableText', () => {
  it('reads Markdown as plain words and drops emoji', () => {
    const text = 'Привет, Даниил! 👋\n\n- **Искать вакансии** — по [сайтам](https://example.com)\n1. `remote`';
    expect(speakableText(text)).toBe('Привет, Даниил!\nИскать вакансии — по сайтам\nremote');
  });

  it('says the name as Хайра in Russian and Hyra in English', () => {
    expect(speakableText('Я Хира, а по-английски Hira.')).toBe('Я Хайра, а по-английски Хайра.');
    expect(speakableText('I am Hira.')).toBe('I am Hyra.');
  });
});
