'use client'

import { Download, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/status-badge'
import { publicEnv } from '@/services/env'
import type { IndicatorOption } from '@/services/management-indicators'
import type { ReportJob } from '@/services/reports'
import { useReportJob } from './use-report-job'

export const reportStatus = {
  queued: 'Na fila',
  running: 'Em preparação',
  ready: 'Pronto',
  failed: 'Indisponível',
} as const
const failureText: Record<NonNullable<ReportJob['errorCode']>, string> = {
  EXPIRED:
    'O prazo deste arquivo terminou. Gere um novo relatório para obter dados atuais.',
  AUTHORIZATION_CHANGED:
    'As condições de acesso mudaram. O resultado anterior foi removido. Revise as permissões e gere um novo relatório.',
  FILE_UNAVAILABLE:
    'O arquivo não está mais disponível. Gere um novo relatório.',
  FILE_TOO_LARGE:
    'O arquivo excede o limite permitido. Reduza o período ou selecione mais filtros e gere novamente.',
  GENERATION_FAILED:
    'Não foi possível concluir a geração. Tente um novo pedido ou procure a administração.',
}
const columnLabels: Record<string, string> = {
  indicador: 'Indicador',
  dimensao: 'Dimensão',
  valor: 'Valor',
  denominador: 'Base',
  suprimido: 'Suprimido',
  dados_insuficientes: 'Dados insuficientes',
  atendimento: 'Atendimento',
  inicio: 'Início',
  fim: 'Fim',
  paciente: 'Paciente',
  profissional: 'Profissional',
  especialidade: 'Especialidade',
  modalidade: 'Modalidade',
  status: 'Situação',
}
export function reportPeriod(filters: ReportJob['filters']) {
  return `${filters.from.split('-').reverse().join('/')} a ${filters.to.split('-').reverse().join('/')}`
}
export function ReportResult({
  id,
  onDenied,
  options,
}: {
  id: string
  onDenied: () => void
  options: { specialties: IndicatorOption[]; professionals: IndicatorOption[] }
}) {
  const { job, error, busy, page, refresh, download } = useReportJob(
    id,
    onDenied,
  )
  const pageSize = publicEnv.NEXT_PUBLIC_REPORT_PREVIEW_PAGE_ROWS,
    rows = job?.preview?.rows ?? [],
    pages = Math.ceil(rows.length / pageSize)
  return (
    <section
      aria-labelledby="report-result-heading"
      className="min-w-0 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="report-result-heading"
          className="font-heading text-xl font-semibold"
        >
          Pedido selecionado
        </h2>
        <Button variant="outline" onClick={() => refresh()} disabled={busy}>
          <RefreshCw aria-hidden="true" />
          Atualizar pedido
        </Button>
      </div>
      {busy && <LoadingState label="Conferindo o pedido e suas permissões…" />}
      {error && (
        <ErrorState
          title="Pedido indisponível"
          nextStep={error}
          onRetry={() => refresh()}
        />
      )}
      {job && (
        <Card className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-semibold">
                {job.type === 'appointments'
                  ? 'Agenda de atendimentos'
                  : 'Indicadores agregados'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {reportPeriod(job.filters)}
              </p>
              <p className="break-all text-xs text-muted-foreground">
                Protocolo: {job.jobId}
              </p>
              <p className="break-words text-xs text-muted-foreground">
                Especialidade:{' '}
                {job.filters.specialtyId
                  ? (options.specialties.find(
                      (item) => item.id === job.filters.specialtyId,
                    )?.label ?? job.filters.specialtyId)
                  : 'Todas'}
                {' · '}Profissional:{' '}
                {job.filters.professionalId
                  ? (options.professionals.find(
                      (item) => item.id === job.filters.professionalId,
                    )?.label ?? job.filters.professionalId)
                  : 'Todos'}
              </p>
            </div>
            <StatusBadge
              tone={
                job.status === 'ready'
                  ? 'success'
                  : job.status === 'failed'
                    ? 'error'
                    : 'info'
              }
              label={reportStatus[job.status]}
            />
          </div>
          {(job.status === 'queued' || job.status === 'running') && (
            <p
              role="status"
              aria-live="polite"
              className="text-sm leading-6 text-muted-foreground"
            >
              Seu pedido está sendo preparado. Você pode sair desta página e
              voltar pelo histórico. O aviso de pronto será entregue no portal e
              no e-mail ativo, conforme suas preferências.
            </p>
          )}
          {job.status === 'failed' && (
            <ErrorState
              title="Arquivo indisponível"
              nextStep={failureText[job.errorCode ?? 'GENERATION_FAILED']}
            />
          )}
          {job.status === 'ready' && job.preview && (
            <>
              <SuccessNotice
                title="Relatório pronto para baixar"
                description="O download confere novamente suas permissões e obtém um link atualizado."
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {job.rowCount?.toLocaleString('pt-BR')} linhas no arquivo CSV
                  · prévia de {rows.length.toLocaleString('pt-BR')} linhas.
                </p>
                <Button onClick={() => void download()} disabled={busy}>
                  <Download aria-hidden="true" />
                  Baixar CSV
                </Button>
              </div>
              {rows.length ? (
                <>
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">
                        Prévia do relatório · {reportPeriod(job.filters)} ·
                        página {page + 1} de {pages}
                      </caption>
                      <thead className="bg-muted">
                        <tr>
                          {job.preview.columns.map((column) => (
                            <th
                              key={column}
                              scope="col"
                              className="whitespace-nowrap px-4 py-3 font-semibold"
                            >
                              {columnLabels[column] ?? column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {rows
                          .slice(page * pageSize, (page + 1) * pageSize)
                          .map((row, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: posição estável na fotografia imutável da prévia.
                            <tr key={page * pageSize + index}>
                              {row.map((cell, column) => (
                                <td
                                  key={job.preview?.columns[column]}
                                  className="max-w-72 break-words px-4 py-3 align-top"
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  <nav
                    aria-label="Páginas da prévia"
                    className="flex flex-wrap items-center justify-between gap-3"
                  >
                    <p className="text-sm text-muted-foreground">
                      Página {page + 1} de {pages}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        disabled={busy || page === 0}
                        onClick={() => refresh(page - 1)}
                      >
                        Anterior
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busy || page + 1 >= pages}
                        onClick={() => refresh(page + 1)}
                      >
                        Próxima
                      </Button>
                    </div>
                  </nav>
                </>
              ) : (
                <EmptyState
                  title="Nenhuma linha na prévia"
                  description="O arquivo pode ser baixado. Para outro recorte, ajuste os filtros e gere um novo relatório."
                />
              )}
            </>
          )}
        </Card>
      )}
    </section>
  )
}
