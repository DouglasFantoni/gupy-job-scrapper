import { highlightKeywords } from '../textHelpers';

describe('highlightKeywords', () => {
  it('highlights plain keywords without touching tags', () => {
    const result = highlightKeywords('<p class="react">Vaga React</p>', ['react']);
    expect(result).toContain('<mark');
    expect(result).toContain('>React</mark>');
    expect(result).toContain('<p class="react">');
  });

  it('highlights keywords with non-word characters', () => {
    const result = highlightKeywords('<p>Experiência com C#, .NET e C++</p>', ['C#', '.NET', 'C++']);
    expect(result).toContain('>C#</mark>');
    expect(result).toContain('>.NET</mark>');
    expect(result).toContain('>C++</mark>');
  });

  it('does not highlight keywords inside other words', () => {
    expect(highlightKeywords('<p>Javascript e reactive</p>', ['java', 'react'])).not.toContain('<mark');
  });

  it('uses rounded-sm on the mark', () => {
    expect(highlightKeywords('<p>react</p>', ['react'])).toContain('rounded-sm');
  });
});
