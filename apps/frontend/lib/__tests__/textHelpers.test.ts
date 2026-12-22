import { formatDescription, highlightKeywords } from '../textHelpers';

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

  it('highlights keywords with & and < against the escaped text', () => {
    const result = highlightKeywords('<p>Vaga na C&amp;A com P&amp;D e x &lt; y</p>', ['C&A', 'P&D', 'x < y']);
    expect(result).toContain('>C&amp;A</mark>');
    expect(result).toContain('>P&amp;D</mark>');
    expect(result).toContain('>x &lt; y</mark>');
  });

  it('never highlights inside an HTML entity', () => {
    const result = highlightKeywords('<p>C&amp;A &lt;b&gt;</p>', ['amp', 'lt', 'gt']);
    expect(result).not.toContain('<mark');
    expect(result).toBe('<p>C&amp;A &lt;b&gt;</p>');
  });

  it('highlights .NET inside ASP.NET but not java inside javascript', () => {
    const result = highlightKeywords('<p>ASP.NET e javascript</p>', ['.NET', 'java']);
    expect(result).toContain('ASP<mark');
    expect(result).toContain('>.NET</mark>');
    expect(result).not.toContain('>java</mark>');
  });

  it('prefers the longest keyword', () => {
    const result = highlightKeywords('<p>React Native</p>', ['React', 'React Native']);
    expect(result).toContain('>React Native</mark>');
  });
});

describe('formatDescription', () => {
  it('escapes scripts and event handlers even when they match a keyword', () => {
    const description = 'Use &lt;script&gt;alert(1)&lt;/script&gt; e &lt;img src=x onerror=alert(1)&gt; com React';
    const html = formatDescription(description, ['<script>', '<img src=x onerror=alert(1)>', 'React']);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/<img/i);
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('>React</mark>');

    const container = document.createElement('div');
    container.innerHTML = html;
    expect(container.querySelector('script, img, [onerror]')).toBeNull();
  });

  it('drops raw script and img tags from the description', () => {
    const html = formatDescription('<p>Vaga</p><script>alert(1)</script><img src=x onerror="alert(1)">', ['Vaga']);
    const container = document.createElement('div');
    container.innerHTML = html;
    expect(container.querySelector('script, img, [onerror]')).toBeNull();
    expect(container.querySelector('mark')?.textContent).toBe('Vaga');
  });
});
