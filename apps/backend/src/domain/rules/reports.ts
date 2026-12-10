export const reportCatalog = [
  {
    id: 'indicators',
    label: 'Indicadores agregados',
    containsPersonalData: false,
    columns: [
      'indicador',
      'dimensao',
      'valor',
      'denominador',
      'suprimido',
      'dados_insuficientes',
    ],
  },
  {
    id: 'appointments',
    label: 'Agenda operacional',
    containsPersonalData: true,
    columns: [
      'atendimento',
      'inicio',
      'fim',
      'paciente',
      'profissional',
      'especialidade',
      'modalidade',
      'status',
    ],
  },
  {
    id: 'audit',
    label: 'Trilha de auditoria',
    containsPersonalData: true,
    columns: [
      'evento',
      'data',
      'ator',
      'perfis',
      'acao',
      'tipo_recurso',
      'recurso',
      'paciente',
      'ip',
      'cliente',
      'request_id',
      'base_acesso',
      'metadados',
      'urgencia',
      'alteracao_permissao',
    ],
  },
] as const
export type ReportType = (typeof reportCatalog)[number]['id']
export type ReportStatus = 'queued' | 'running' | 'ready' | 'failed'
export type ReportPreview = { columns: string[]; rows: string[][] }
export const reportCatalogVersion = 'operational-v1'
// CSV libraries handle quoting; this additionally neutralizes formulas after whitespace/control prefixes.
export function inertReportCell(value: unknown): string {
  const text = value == null ? '' : String(value)
  // biome-ignore lint/suspicious/noControlCharactersInRegex: CSV security rejects formulas after control characters.
  return /^[\s\u0000-\u001f]*[=+@-]/u.test(text) || /^[\t\r]/u.test(text)
    ? `'${text}`
    : text
}

export function auditFlags(action: string, authorizationBasis = '') {
  return {
    urgency:
      action.startsWith('emergency_access.') ||
      authorizationBasis.startsWith('emergency_access:'),
    permissionChange: [
      'access.roles_changed',
      'access.dpo_changed',
      'access.status_changed',
    ].includes(action),
  }
}
