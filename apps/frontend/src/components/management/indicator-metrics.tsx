import { Card } from '@/components/ui/card'
import type {
  IndicatorMetric,
  Indicators,
} from '@/services/management-indicators'

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const percent = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
})
export function metricVisible(metric: IndicatorMetric) {
  return (
    !metric.suppressed &&
    !metric.insufficientData &&
    metric.value !== null &&
    metric.denominator !== null &&
    metric.denominator > 0
  )
}
function value(metric: IndicatorMetric, ratio = false) {
  if (metric.suppressed) return 'Dados insuficientes para exibição'
  if (!metricVisible(metric)) return 'Sem dados suficientes'
  return ratio
    ? percent.format(metric.value ?? 0)
    : number.format(metric.value ?? 0)
}
export function IndicatorCard({
  title,
  metric,
  denominator,
}: {
  title: string
  metric: IndicatorMetric
  denominator: string
}) {
  return (
    <Card className="space-y-3">
      <h2 className="text-base font-semibold">{title}</h2>
      <p
        className={
          metricVisible(metric)
            ? 'text-3xl font-semibold tabular-nums tracking-tight'
            : 'text-base font-medium text-muted-foreground'
        }
      >
        {value(metric, true)}
      </p>
      <p className="text-sm leading-6 text-muted-foreground">
        {metricVisible(metric)
          ? `Base: ${number.format(metric.denominator ?? 0)} ${denominator}.`
          : metric.suppressed
            ? 'Este indicador está protegido para evitar a identificação de pessoas.'
            : 'Não há base suficiente para calcular este indicador neste período.'}
      </p>
    </Card>
  )
}
export function IndicatorVolumes({ data }: { data: Indicators }) {
  const visible = data.visitsBySpecialty.filter((row) =>
    metricVisible(row.metric),
  )
  const maximum = Math.max(1, ...visible.map((row) => row.metric.value ?? 0))
  return (
    <div className="grid min-w-0 gap-5 xl:grid-cols-2">
      <Card className="min-w-0 space-y-5">
        <h2 className="font-heading text-xl font-semibold">
          Atendimentos por especialidade
        </h2>
        {visible.length > 0 && (
          <div aria-hidden="true" className="space-y-4">
            {visible.map((row) => (
              <div key={row.specialtyId}>
                <div className="mb-2 flex justify-between gap-3 text-sm">
                  <span className="min-w-0 break-words">{row.label}</span>
                  <span className="tabular-nums">
                    {number.format(row.metric.value ?? 0)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.min(100, ((row.metric.value ?? 0) / maximum) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="mb-3 text-left text-sm text-muted-foreground">
              Tabela equivalente ao gráfico · atendimentos concluídos
            </caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-3 pr-3 font-semibold">
                  Especialidade
                </th>
                <th scope="col" className="py-3 pr-3 text-right font-semibold">
                  Atendimentos
                </th>
                <th scope="col" className="py-3 text-right font-semibold">
                  Total do período
                </th>
              </tr>
            </thead>
            <tbody>
              {data.visitsBySpecialty.map((row) => (
                <tr
                  key={row.specialtyId}
                  className="border-b border-border last:border-0"
                >
                  <th
                    scope="row"
                    className="max-w-52 break-words py-3 pr-3 font-medium"
                  >
                    {row.label}
                  </th>
                  <td className="py-3 pr-3 text-right tabular-nums">
                    {value(row.metric)}
                  </td>
                  <td className="py-3 text-right tabular-nums">
                    {metricVisible(row.metric)
                      ? number.format(row.metric.denominator ?? 0)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data.visitsBySpecialty.length && (
          <p className="text-sm text-muted-foreground">
            Sem distribuição por especialidade neste período.
          </p>
        )}
      </Card>
      <Card className="min-w-0 space-y-5">
        <h2 className="font-heading text-xl font-semibold">
          Presencial e online
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Participação de cada modalidade nos atendimentos concluídos.
        </p>
        <div aria-hidden="true" className="space-y-4">
          {data.visitsByModality
            .filter((row) => metricVisible(row.metric))
            .map((row) => (
              <div key={row.modality}>
                <div className="mb-2 flex justify-between gap-3 text-sm">
                  <span>{row.label}</span>
                  <span className="tabular-nums">
                    {value(row.metric, true)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{
                      width: `${Math.min(100, (row.metric.value ?? 0) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
        </div>
        <table className="w-full text-left text-sm">
          <caption className="mb-3 text-left text-muted-foreground">
            Tabela equivalente ao gráfico · modalidades
          </caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-3 pr-3 font-semibold">
                Modalidade
              </th>
              <th scope="col" className="py-3 pr-3 text-right font-semibold">
                Participação
              </th>
              <th scope="col" className="py-3 text-right font-semibold">
                Base de atendimentos
              </th>
            </tr>
          </thead>
          <tbody>
            {data.visitsByModality.map((row) => (
              <tr
                key={row.modality}
                className="border-b border-border last:border-0"
              >
                <th scope="row" className="py-3 pr-3 font-medium">
                  {row.label}
                </th>
                <td className="py-3 pr-3 text-right tabular-nums">
                  {value(row.metric, true)}
                </td>
                <td className="py-3 text-right tabular-nums">
                  {metricVisible(row.metric)
                    ? number.format(row.metric.denominator ?? 0)
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.visitsByModality.length && (
          <p className="text-sm text-muted-foreground">
            Sem distribuição por modalidade neste período.
          </p>
        )}
      </Card>
    </div>
  )
}
export function IndicatorProductivity({ data }: { data: Indicators }) {
  return (
    <Card className="min-w-0 space-y-4">
      <h2 className="font-heading text-xl font-semibold">
        Atendimentos por profissional
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="mb-3 text-left text-muted-foreground">
            Produtividade no período · somente atendimentos concluídos
          </caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-3 pr-3 font-semibold">
                Profissional
              </th>
              <th scope="col" className="py-3 pr-3 text-right font-semibold">
                Atendimentos concluídos
              </th>
              <th scope="col" className="py-3 text-right font-semibold">
                Dias no período
              </th>
            </tr>
          </thead>
          <tbody>
            {data.productivity.map((row) => (
              <tr
                key={row.professionalId}
                className="border-b border-border last:border-0"
              >
                <th
                  scope="row"
                  className="max-w-72 break-words py-3 pr-3 font-medium"
                >
                  {row.label}
                </th>
                <td className="py-3 pr-3 text-right tabular-nums">
                  {value(row.metric)}
                </td>
                <td className="py-3 text-right tabular-nums">
                  {metricVisible(row.metric)
                    ? number.format(row.metric.denominator ?? 0)
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.productivity.length && (
        <p className="text-sm text-muted-foreground">
          Sem produtividade disponível neste período.
        </p>
      )}
    </Card>
  )
}
