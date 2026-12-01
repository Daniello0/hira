import { describe, expect, it } from 'vitest';
import { escapeHtml } from './write-qrels-labeling-html';

describe('escapeHtml', () => {
  it('escapes characters that break HTML', () => {
    expect(escapeHtml(`a & b <tag> "q"`)).toBe('a &amp; b &lt;tag&gt; &quot;q&quot;');
  });
});