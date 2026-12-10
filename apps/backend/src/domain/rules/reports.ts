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
