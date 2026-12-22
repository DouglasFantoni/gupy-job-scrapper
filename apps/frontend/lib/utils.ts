/**
 * Funções utilitárias reutilizáveis
 */

/**
 * Formata uma string de data para o formato brasileiro
 * @param dateString - String de data no formato ISO ou similar
 * @param includeTime - Se true, inclui hora e minuto
 * @returns String formatada ou '-' se inválida
 */
export function formatDate(dateString?: string | null, includeTime: boolean = false): string {
  if (!dateString) return '-';
  
  try {
    const date = new Date(dateString);
    
    if (includeTime) {
      return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
    
    return date.toLocaleDateString('pt-BR');
  } catch {
    return dateString;
  }
}

/**
 * Parseia uma string de keywords separadas por vírgula
 * Remove espaços, filtra vazios e ordena
 * @param keywords - String de keywords separadas por vírgula
 * @returns Array de keywords normalizadas e ordenadas
 */
export function parseKeywords(keywords: string): string[] {
  if (!keywords) return [];
  return keywords
    .split(',')
    .map(k => k.trim())
    .filter(k => k.length > 0)
    .sort();
}

/**
 * Normaliza keywords para comparação (parseia e ordena)
 * @param keywords - String ou array de keywords
 * @returns Array de keywords normalizadas e ordenadas
 */
export function normalizeKeywords(keywords: string | string[] | undefined | null): string[] {
  if (!keywords) return [];
  
  if (typeof keywords === 'string') {
    return parseKeywords(keywords);
  }
  
  if (Array.isArray(keywords)) {
    return keywords
      .map(k => typeof k === 'string' ? k.trim() : String(k).trim())
      .filter(k => k.length > 0)
      .sort();
  }
  
  return [];
}

/**
 * Compara dois arrays de strings de forma ordenada
 * @param a - Primeiro array
 * @param b - Segundo array
 * @returns True se os arrays contêm os mesmos elementos (ignorando ordem)
 */
export function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  
  return sortedA.every((val, index) => val === sortedB[index]);
}

/**
 * Formata tipos de local de trabalho para exibição
 * @param types - Array de tipos de local de trabalho
 * @param mapping - Mapeamento opcional de tipos para labels
 * @returns String formatada com os tipos ou 'N/A' se vazio
 */
export function formatWorkplaceTypes(
  types: string[] = [],
  mapping: Record<string, string> = {}
): string {
  if (types.length === 0) return 'N/A';
  
  const defaultMapping: Record<string, string> = {
    'remote': 'Remoto',
    'hybrid': 'Híbrido',
    'on-site': 'Presencial',
    ...mapping
  };
  
  return types
    .map(t => defaultMapping[t] || t)
    .join(', ');
}

/**
 * Formata tipos de vaga para exibição
 * @param types - Array de tipos de vaga
 * @param mapping - Mapeamento opcional de tipos para labels
 * @returns String formatada com os tipos ou 'N/A' se vazio
 */
export function formatJobTypes(
  types: string[] = [],
  mapping: Record<string, string> = {}
): string {
  if (types.length === 0) return 'N/A';
  
  const defaultMapping: Record<string, string> = {
    'vacancy_type_effective': 'CLT/Efetiva',
    'vacancy_type_internship': 'Estágio',
    'vacancy_type_temporary': 'Temporária',
    'vacancy_type_talent_pool': 'Banco de Talentos',
    'vacancy_legal_entity': 'Pessoa Jurídica',
    ...mapping
  };
  
  return types
    .map(t => defaultMapping[t] || t)
    .join(', ');
}

/**
 * Verifica se um array está vazio ou undefined
 * @param arr - Array a ser verificado
 * @returns True se o array está vazio ou undefined
 */
export function isEmptyArray(arr: unknown[] | undefined | null): boolean {
  return !arr || arr.length === 0;
}

/**
 * Garante que o valor seja um array
 * @param value - Valor a ser verificado
 * @returns Array garantido
 */
export function ensureArray<T>(value: T[] | undefined | null): T[] {
  return Array.isArray(value) ? value : [];
}

/**
 * Filtra valores falsy de um array e junta com separador
 * @param values - Array de valores
 * @param separator - Separador (padrão: ', ')
 * @param fallback - Valor padrão se o array estiver vazio após filtrar
 * @returns String formatada
 */
export function joinFiltered(values: (string | undefined | null)[], separator: string = ', ', fallback: string = 'N/A'): string {
  const filtered = values.filter(Boolean);
  return filtered.length > 0 ? filtered.join(separator) : fallback;
}

/**
 * Toggle de um item em um array (adiciona se não existe, remove se existe)
 * @param array - Array atual
 * @param item - Item a ser toggleado
 * @returns Novo array com o item toggleado
 */
export function toggleArrayItem<T>(array: T[], item: T): T[] {
  return array.includes(item)
    ? array.filter((t) => t !== item)
    : [...array, item];
}

/**
 * Junta um array de strings com separador
 * @param array - Array de strings
 * @param separator - Separador (padrão: ', ')
 * @returns String formatada
 */
export function joinArray(array: string[] | undefined | null, separator: string = ', '): string {
  if (!array || array.length === 0) return '';
  return array.join(separator);
}


export type VacancySortMode = 'score' | 'recent';

/**
 * Ordena vagas por aderência (maior nota primeiro) ou por data de publicação.
 * Vagas sem nota vão para o fim; empates ficam da mais recente para a mais antiga.
 * Não altera o array recebido.
 */
export function sortVacancies<T extends { score?: number | null; published_date: string }>(
  vacancies: T[],
  mode: VacancySortMode
): T[] {
  const byDate = (a: T, b: T) =>
    (Date.parse(b.published_date) || 0) - (Date.parse(a.published_date) || 0);

  return [...vacancies].sort((a, b) => {
    if (mode === 'score') {
      const scoreA = a.score ?? -1;
      const scoreB = b.score ?? -1;
      if (scoreA !== scoreB) return scoreB - scoreA;
    }
    return byDate(a, b);
  });
}

/**
 * Indica se alguma vaga da lista tem nota de aderência
 */
export function hasScores(vacancies: { score?: number | null }[]): boolean {
  return vacancies.some(v => typeof v.score === 'number');
}

/**
 * Formata a nota de aderência para exibição ("85%" ou "-")
 */
export function formatScore(score?: number | null): string {
  return typeof score === 'number' ? `${score}%` : '-';
}
