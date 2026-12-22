/**
 * Testes para frontend/lib/utils
 */
import {
  formatDate,
  parseKeywords,
  normalizeKeywords,
  arraysEqual,
  formatWorkplaceTypes,
  formatJobTypes,
  isEmptyArray,
  ensureArray,
  joinFiltered,
  toggleArrayItem,
  joinArray
} from '../utils';

describe('utils', () => {
  describe('formatDate', () => {
    it('should return "-" for null/undefined', () => {
      expect(formatDate(null)).toBe('-');
      expect(formatDate(undefined)).toBe('-');
    });

    it('should format valid date', () => {
      const date = '2024-01-15T10:30:00Z';
      const result = formatDate(date);
      expect(result).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    });

    it('should include time when requested', () => {
      const date = '2024-01-15T10:30:00Z';
      const result = formatDate(date, true);
      expect(result).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    });
  });

  describe('parseKeywords', () => {
    it('should return empty array for empty string', () => {
      expect(parseKeywords('')).toEqual([]);
    });

    it('should parse single keyword', () => {
      expect(parseKeywords('python')).toEqual(['python']);
    });

    it('should parse multiple keywords', () => {
      const result = parseKeywords('python, django, react');
      expect(result).toEqual(['django', 'python', 'react']); // sorted
    });

    it('should trim and filter empty keywords', () => {
      const result = parseKeywords(' python , , django ');
      expect(result).toEqual(['django', 'python']);
    });
  });

  describe('normalizeKeywords', () => {
    it('should handle string input', () => {
      const result = normalizeKeywords('python, django');
      expect(result).toEqual(['django', 'python']);
    });

    it('should handle array input', () => {
      const result = normalizeKeywords(['python', 'django']);
      expect(result).toEqual(['django', 'python']);
    });

    it('should handle null/undefined', () => {
      expect(normalizeKeywords(null)).toEqual([]);
      expect(normalizeKeywords(undefined)).toEqual([]);
    });
  });

  describe('arraysEqual', () => {
    it('should return true for equal arrays', () => {
      expect(arraysEqual(['a', 'b'], ['b', 'a'])).toBe(true);
    });

    it('should return false for different arrays', () => {
      expect(arraysEqual(['a', 'b'], ['a', 'c'])).toBe(false);
    });

    it('should return false for different lengths', () => {
      expect(arraysEqual(['a'], ['a', 'b'])).toBe(false);
    });
  });

  describe('formatWorkplaceTypes', () => {
    it('should return N/A for empty array', () => {
      expect(formatWorkplaceTypes([])).toBe('N/A');
    });

    it('should format single type', () => {
      expect(formatWorkplaceTypes(['remote'])).toBe('Remoto');
    });

    it('should format multiple types', () => {
      expect(formatWorkplaceTypes(['remote', 'hybrid'])).toBe('Remoto, Híbrido');
    });
  });

  describe('formatJobTypes', () => {
    it('should return N/A for empty array', () => {
      expect(formatJobTypes([])).toBe('N/A');
    });

    it('should format job types', () => {
      expect(formatJobTypes(['vacancy_type_effective'])).toBe('CLT/Efetiva');
    });

    it('should format the new job types', () => {
      expect(formatJobTypes(['vacancy_type_outsource', 'vacancy_type_apprentice', 'vacancy_type_summer']))
        .toBe('Terceirizado, Jovem Aprendiz, Summer Job');
    });
  });

  describe('isEmptyArray', () => {
    it('should return true for empty array', () => {
      expect(isEmptyArray([])).toBe(true);
    });

    it('should return true for null/undefined', () => {
      expect(isEmptyArray(null)).toBe(true);
      expect(isEmptyArray(undefined)).toBe(true);
    });

    it('should return false for non-empty array', () => {
      expect(isEmptyArray([1, 2])).toBe(false);
    });
  });

  describe('ensureArray', () => {
    it('should return array as is', () => {
      expect(ensureArray([1, 2])).toEqual([1, 2]);
    });

    it('should return empty array for null/undefined', () => {
      expect(ensureArray(null)).toEqual([]);
      expect(ensureArray(undefined)).toEqual([]);
    });
  });

  describe('joinFiltered', () => {
    it('should filter falsy values and join', () => {
      expect(joinFiltered(['a', '', 'b', null, 'c'])).toBe('a, b, c');
    });

    it('should return fallback for empty result', () => {
      expect(joinFiltered([null, undefined, ''])).toBe('N/A');
    });
  });

  describe('toggleArrayItem', () => {
    it('should add item if not present', () => {
      expect(toggleArrayItem(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
    });

    it('should remove item if present', () => {
      expect(toggleArrayItem(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
    });
  });

  describe('joinArray', () => {
    it('should join array with separator', () => {
      expect(joinArray(['a', 'b', 'c'])).toBe('a, b, c');
    });

    it('should return empty string for empty array', () => {
      expect(joinArray([])).toBe('');
      expect(joinArray(null)).toBe('');
      expect(joinArray(undefined)).toBe('');
    });
  });
});

