/**
 * Constantes e mapeamentos reutilizáveis
 */

export const WORKPLACE_TYPES = ['remote', 'hybrid', 'on-site'] as const;
export type WorkplaceType = typeof WORKPLACE_TYPES[number];

export const JOB_TYPES = [
  'vacancy_type_effective',
  'vacancy_type_internship',
  'vacancy_type_temporary',
  'vacancy_type_talent_pool',
  'vacancy_legal_entity',
  'vacancy_type_outsource',
  'vacancy_type_apprentice',
  'vacancy_type_associate',
  'vacancy_type_autonomous',
  'vacancy_type_summer'
] as const;
export type JobType = typeof JOB_TYPES[number];

/**
 * Mapeamento de tipos de local de trabalho para nomes amigáveis
 */
export const WORKPLACE_TYPE_LABELS: Record<WorkplaceType, string> = {
  'remote': 'Remoto',
  'hybrid': 'Híbrido',
  'on-site': 'Presencial'
};

/**
 * Mapeamento de tipos de vaga para nomes amigáveis
 */
export const JOB_TYPE_LABELS: Record<JobType, string> = {
  'vacancy_type_effective': 'CLT/Efetiva',
  'vacancy_type_internship': 'Estágio',
  'vacancy_type_temporary': 'Temporária',
  'vacancy_type_talent_pool': 'Banco de Talentos',
  'vacancy_legal_entity': 'Pessoa Jurídica',
  'vacancy_type_outsource': 'Terceirizado',
  'vacancy_type_apprentice': 'Jovem Aprendiz',
  'vacancy_type_associate': 'Associado',
  'vacancy_type_autonomous': 'Autônomo',
  'vacancy_type_summer': 'Summer Job'
};

/**
 * Opções de tipos de local de trabalho para formulários
 */
export const WORKPLACE_TYPE_OPTIONS = WORKPLACE_TYPES.map(type => ({
  value: type,
  label: WORKPLACE_TYPE_LABELS[type]
}));

/**
 * Opções de tipos de vaga para formulários
 */
export const JOB_TYPE_OPTIONS = JOB_TYPES.map(type => ({
  value: type,
  label: JOB_TYPE_LABELS[type]
}));

/**
 * Lista de estados brasileiros (nome completo)
 */
export const BRAZILIAN_STATES = [
  'Acre',
  'Alagoas',
  'Amapá',
  'Amazonas',
  'Bahia',
  'Ceará',
  'Distrito Federal',
  'Espírito Santo',
  'Goiás',
  'Maranhão',
  'Mato Grosso',
  'Mato Grosso do Sul',
  'Minas Gerais',
  'Pará',
  'Paraíba',
  'Paraná',
  'Pernambuco',
  'Piauí',
  'Rio de Janeiro',
  'Rio Grande do Norte',
  'Rio Grande do Sul',
  'Rondônia',
  'Roraima',
  'Santa Catarina',
  'São Paulo',
  'Sergipe',
  'Tocantins'
] as const;

/**
 * Opções de estados para formulários (com opção vazia)
 */
export const STATE_OPTIONS = [
  { value: '', label: 'Selecione um estado' },
  ...BRAZILIAN_STATES.map(state => ({
    value: state,
    label: state
  }))
];

