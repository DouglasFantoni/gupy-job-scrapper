/**
 * Funções utilitárias para formatação e processamento de texto
 */

// Constantes
const SECTION_KEYWORDS = [
  'Responsabilidades e atribuições',
  'Requisitos e qualificações',
  'Informações adicionais',
  'Diferenciais',
  'Benefícios',
  'Responsabilidades',
  'Requisitos',
  'Informações'
] as const;

const EMOJI_PATTERN = '[🎯💡🏥🔐🍽️🚌💰💪🎉🎁💻🤩✨🧡🚀]';
const MAX_PARAGRAPH_LENGTH = 300;
const LONG_TEXT_THRESHOLD = 500;
const MARK_CLASSES = 'bg-yellow-200 text-yellow-900 font-semibold px-1 rounded-sm';

// Regex pré-compilados
const REGEX_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;
const REGEX_HTML_TAG = /<[^>]+>/g;
const REGEX_PUNCTUATION_ONLY = /^[.!?]$/;
const REGEX_SENTENCE_SPLIT = /([.!?])\s+(?=[A-Z])/;
const REGEX_SENTENCE_SPLIT_LOOSE = /([.!?])\s+/;

// Tipos
type HTMLPart = { type: 'tag' | 'text'; content: string };

/**
 * Escapa caracteres especiais de regex em uma string
 */
function escapeRegex(str: string): string {
  return str.replace(REGEX_SPECIAL_CHARS, '\\$&');
}

/**
 * Divide HTML em partes (tags e texto) para processamento seguro
 */
function splitHTMLParts(html: string): HTMLPart[] {
  const parts: HTMLPart[] = [];
  let currentIndex = 0;
  let match: RegExpExecArray | null;
  
  while ((match = REGEX_HTML_TAG.exec(html)) !== null) {
    if (match.index > currentIndex) {
      const textContent = html.substring(currentIndex, match.index);
      if (textContent) {
        parts.push({ type: 'text', content: textContent });
      }
    }
    parts.push({ type: 'tag', content: match[0] });
    currentIndex = match.index + match[0].length;
  }
  
  if (currentIndex < html.length) {
    const textContent = html.substring(currentIndex);
    if (textContent) {
      parts.push({ type: 'text', content: textContent });
    }
  }
  
  return parts;
}

/**
 * Destaca palavras-chave em um HTML, preservando as tags HTML existentes
 * @param html - String HTML onde as palavras-chave serão destacadas
 * @param keywords - Array de palavras-chave para destacar
 * @returns HTML com palavras-chave destacadas usando <mark>
 */
export function highlightKeywords(html: string, keywords: string[]): string {
  if (!html || !keywords || keywords.length === 0) return html;
  
  const escapedKeywords = keywords
    .map(k => k.trim())
    .filter(k => k.length > 0)
    .map(escapeRegex);
  
  if (escapedKeywords.length === 0) return html;
  
  const parts = splitHTMLParts(html);
  const keywordRegex = new RegExp(`(?<![\\p{L}\\p{N}_])(${escapedKeywords.join('|')})(?![\\p{L}\\p{N}_])`, 'giu');
  
  const highlightedParts = parts.map(part => {
    if (part.type === 'tag') {
      return part.content;
    }
    
    return part.content.replace(keywordRegex, (match) => {
      return `<mark class="${MARK_CLASSES}">${match}</mark>`;
    });
  });
  
  return highlightedParts.join('');
}

/**
 * Sanitiza HTML removendo scripts, iframes e eventos inline
 */
function sanitizeHTML(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[^>]*>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '');
}

/**
 * Converte tags HTML para quebras de linha
 */
function convertHTMLToBreaks(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<\/div>/gi, '\n')
    .replace(/<div[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '');
}

/**
 * Decodifica entidades HTML comuns
 */
function decodeHTMLEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

/**
 * Re-encoda caracteres especiais para segurança XSS
 */
function encodeSpecialChars(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Reagrupa partes de texto separadas por pontuação, preservando a pontuação
 */
function regroupTextParts(parts: string[]): string[] {
  const regrouped: string[] = [];
  
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    
    if (REGEX_PUNCTUATION_ONLY.test(trimmed)) {
      if (regrouped.length > 0) {
        regrouped[regrouped.length - 1] += trimmed;
      }
    } else {
      regrouped.push(trimmed);
    }
  }
  
  return regrouped;
}

/**
 * Divide parágrafos longos em parágrafos menores
 */
function splitLongParagraphs(paragraphs: string[]): string[] {
  const result: string[] = [];
  
  for (const para of paragraphs) {
    if (para.length > MAX_PARAGRAPH_LENGTH) {
      const subParas = para.split(REGEX_SENTENCE_SPLIT_LOOSE).filter(p => p.trim().length > 0);
      const regrouped = regroupTextParts(subParas);
      result.push(...regrouped.filter(p => p.trim().length > 0));
    } else {
      result.push(para);
    }
  }
  
  return result;
}

/**
 * Divide texto em seções baseado em palavras-chave de seção
 */
function splitIntoSections(text: string): string[] {
  const escapedKeywords = SECTION_KEYWORDS.map(escapeRegex);
  const sectionPattern = new RegExp(
    `(${escapedKeywords.join('|')})[^:]*:`,
    'gi'
  );
  
  const matches = [...text.matchAll(sectionPattern)];
  
  if (matches.length === 0) {
    // Se não há seções, divide por sentenças
    const sentences = text.split(REGEX_SENTENCE_SPLIT).filter(p => p.trim().length > 0);
    return regroupTextParts(sentences);
  }
  
  const paragraphs: string[] = [];
  let lastIndex = 0;
  
  matches.forEach((match, index) => {
    const matchIndex = match.index || 0;
    
    // Processa texto antes da seção
    if (matchIndex > lastIndex) {
      const beforeText = text.substring(lastIndex, matchIndex).trim();
      if (beforeText) {
        const initialParagraphs = beforeText.split(REGEX_SENTENCE_SPLIT).filter(p => p.trim().length > 0);
        const regrouped = regroupTextParts(initialParagraphs);
        const split = splitLongParagraphs(regrouped);
        paragraphs.push(...split);
      }
    }
    
    // Adiciona a seção
    const nextMatchIndex = index < matches.length - 1 
      ? (matches[index + 1].index || text.length)
      : text.length;
    const sectionText = text.substring(matchIndex, nextMatchIndex).trim();
    if (sectionText) paragraphs.push(sectionText);
    
    lastIndex = nextMatchIndex;
  });
  
  // Processa texto restante
  if (lastIndex < text.length) {
    const remainingText = text.substring(lastIndex).trim();
    if (remainingText) paragraphs.push(remainingText);
  }
  
  return paragraphs;
}

/**
 * Aplica quebras de linha e formatação em um parágrafo
 */
function formatParagraph(para: string): string {
  let withBreaks = para.replace(/\n/g, '<br>');
  
  // Quebras após ponto e vírgula
  withBreaks = withBreaks.replace(/;\s+([A-Z])/g, ';<br>$1');
  withBreaks = withBreaks.replace(new RegExp(`;\\s*(${EMOJI_PATTERN})`, 'g'), ';<br>$1');
  withBreaks = withBreaks.replace(new RegExp(`;([A-Z${EMOJI_PATTERN}])`, 'g'), ';<br>$1');
  
  // Quebras antes de emojis
  withBreaks = withBreaks.replace(new RegExp(`([.!?])\\s*(${EMOJI_PATTERN})`, 'g'), '$1<br>$2');
  withBreaks = withBreaks.replace(new RegExp(`([a-z])(${EMOJI_PATTERN})`, 'g'), '$1<br>$2');
  
  // Quebras antes de hashtags
  withBreaks = withBreaks.replace(/([.!?])\s*(#[A-Za-z]+)/g, '$1<br>$2');
  
  // Quebras após pontuação forte
  withBreaks = withBreaks.replace(/([!?])\s+([A-Z][a-z])/g, '$1<br>$2');
  
  // Destaque de títulos em maiúsculas
  withBreaks = withBreaks.replace(/([.!?])\s+([A-Z][A-Z\s]{2,}[!?:]?)([a-z])/g, '$1<br><strong>$2</strong>$3');
  
  // Força quebras em textos muito longos sem quebras
  if (withBreaks.length > LONG_TEXT_THRESHOLD && !withBreaks.includes('<br>')) {
    withBreaks = withBreaks.replace(/([.!?])\s+([A-Z][a-z])/g, '$1<br><br>$2');
  }
  
  return `<p>${withBreaks}</p>`;
}

/**
 * Formata a descrição de uma vaga, aplicando sanitização, estruturação em parágrafos
 * e quebras de linha apropriadas
 * @param description - String HTML da descrição da vaga
 * @param keywords - Array opcional de palavras-chave para destacar
 * @returns HTML formatado da descrição
 */
export function formatDescription(description: string, keywords: string[] = []): string {
  if (!description || typeof description !== 'string') {
    return '<p>Sem descrição disponível.</p>';
  }
  
  // Pipeline de processamento
  let processed = sanitizeHTML(description);
  processed = convertHTMLToBreaks(processed);
  processed = decodeHTMLEntities(processed);
  processed = encodeSpecialChars(processed);
  
  // Divide em parágrafos iniciais
  let paragraphs = processed.split(/\n\n+/).filter(p => p.trim().length > 0);
  
  // Se houver apenas um parágrafo, tenta dividir em seções ou sentenças
  if (paragraphs.length === 1) {
    paragraphs = splitIntoSections(paragraphs[0]);
  }
  
  // Aplica formatação final
  const formatted = paragraphs
    .map(para => para.trim())
    .filter(para => para.length > 0)
    .map(formatParagraph)
    .join('');
  
  const finalFormatted = formatted || '<p>Sem descrição disponível.</p>';
  
  // Aplica destaque de palavras-chave se fornecido
  return keywords.length > 0 
    ? highlightKeywords(finalFormatted, keywords)
    : finalFormatted;
}
