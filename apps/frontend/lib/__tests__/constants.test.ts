/**
 * Testes para frontend/lib/constants
 */
import {
  WORKPLACE_TYPES,
  JOB_TYPES,
  WORKPLACE_TYPE_LABELS,
  JOB_TYPE_LABELS,
  WORKPLACE_TYPE_OPTIONS,
  JOB_TYPE_OPTIONS
} from '../constants';

describe('constants', () => {
  describe('WORKPLACE_TYPES', () => {
    it('should contain valid workplace types', () => {
      expect(WORKPLACE_TYPES).toContain('remote');
      expect(WORKPLACE_TYPES).toContain('hybrid');
      expect(WORKPLACE_TYPES).toContain('on-site');
      expect(WORKPLACE_TYPES).toHaveLength(3);
    });
  });

  describe('JOB_TYPES', () => {
    it('should contain valid job types', () => {
      expect(JOB_TYPES).toContain('vacancy_type_effective');
      expect(JOB_TYPES).toContain('vacancy_type_internship');
      expect(JOB_TYPES).toContain('vacancy_type_outsource');
      expect(JOB_TYPES).toContain('vacancy_type_apprentice');
      expect(JOB_TYPES).toContain('vacancy_type_associate');
      expect(JOB_TYPES).toContain('vacancy_type_autonomous');
      expect(JOB_TYPES).toContain('vacancy_type_summer');
      expect(JOB_TYPES).toHaveLength(10);
    });
  });

  describe('WORKPLACE_TYPE_LABELS', () => {
    it('should have correct labels', () => {
      expect(WORKPLACE_TYPE_LABELS['remote']).toBe('Remoto');
      expect(WORKPLACE_TYPE_LABELS['hybrid']).toBe('Híbrido');
      expect(WORKPLACE_TYPE_LABELS['on-site']).toBe('Presencial');
    });
  });

  describe('JOB_TYPE_LABELS', () => {
    it('should have correct labels', () => {
      expect(JOB_TYPE_LABELS['vacancy_type_effective']).toBe('CLT/Efetiva');
      expect(JOB_TYPE_LABELS['vacancy_type_internship']).toBe('Estágio');
      expect(JOB_TYPE_LABELS['vacancy_type_outsource']).toBe('Terceirizado');
      expect(JOB_TYPE_LABELS['vacancy_type_apprentice']).toBe('Jovem Aprendiz');
      expect(JOB_TYPE_LABELS['vacancy_type_associate']).toBe('Associado');
      expect(JOB_TYPE_LABELS['vacancy_type_autonomous']).toBe('Autônomo');
      expect(JOB_TYPE_LABELS['vacancy_type_summer']).toBe('Summer Job');
    });
  });

  describe('WORKPLACE_TYPE_OPTIONS', () => {
    it('should have value and label for each option', () => {
      WORKPLACE_TYPE_OPTIONS.forEach(option => {
        expect(option).toHaveProperty('value');
        expect(option).toHaveProperty('label');
      });
    });
  });

  describe('JOB_TYPE_OPTIONS', () => {
    it('should have value and label for each option', () => {
      JOB_TYPE_OPTIONS.forEach(option => {
        expect(option).toHaveProperty('value');
        expect(option).toHaveProperty('label');
      });
    });
  });
});

