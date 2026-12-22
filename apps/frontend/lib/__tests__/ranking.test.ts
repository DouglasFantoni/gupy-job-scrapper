/**
 * Testes da ordenação e exibição da nota de aderência
 */
import { formatScore, hasScores, sortVacancies } from '../utils';

const vacancy = (id: number, score: number | null | undefined, published_date: string) => ({
  id,
  score,
  published_date,
});

describe('sortVacancies', () => {
  const list = [
    vacancy(1, 20, '2026-12-20T00:00:00Z'),
    vacancy(2, 90, '2026-12-10T00:00:00Z'),
    vacancy(3, null, '2026-12-21T00:00:00Z'),
    vacancy(4, 90, '2026-12-15T00:00:00Z'),
  ];

  it('ordena por nota, com empate pela data mais recente e sem nota no fim', () => {
    expect(sortVacancies(list, 'score').map(v => v.id)).toEqual([4, 2, 1, 3]);
  });

  it('ordena por data quando o modo é recent', () => {
    expect(sortVacancies(list, 'recent').map(v => v.id)).toEqual([3, 1, 4, 2]);
  });

  it('não altera o array original', () => {
    const before = list.map(v => v.id);
    sortVacancies(list, 'score');
    expect(list.map(v => v.id)).toEqual(before);
  });

  it('trata nota zero como nota, não como ausência', () => {
    const items = [vacancy(1, undefined, '2026-12-20T00:00:00Z'), vacancy(2, 0, '2026-12-01T00:00:00Z')];
    expect(sortVacancies(items, 'score').map(v => v.id)).toEqual([2, 1]);
  });
});

describe('hasScores', () => {
  it('é true quando alguma vaga tem nota, inclusive zero', () => {
    expect(hasScores([{ score: null }, { score: 0 }])).toBe(true);
  });

  it('é false quando nenhuma tem nota', () => {
    expect(hasScores([{ score: null }, {}])).toBe(false);
    expect(hasScores([])).toBe(false);
  });
});

describe('formatScore', () => {
  it('formata número como porcentagem', () => {
    expect(formatScore(85)).toBe('85%');
    expect(formatScore(0)).toBe('0%');
  });

  it('mostra traço sem nota', () => {
    expect(formatScore(null)).toBe('-');
    expect(formatScore(undefined)).toBe('-');
  });
});
