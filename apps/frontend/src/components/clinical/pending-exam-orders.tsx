'use client'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import { exams, type PendingExamPage } from '@/services/exams'
import { clinicalDate } from './clinical-record-shell'

export function PendingExamOrders({
  patientId,
  zone,
  epoch = 0,
  onDenied,
}: {
  patientId?: string
  zone: string
  epoch?: number
  onDenied?: (cause: unknown) => void
}) {
  const [data, setData] = useState<PendingExamPage | null>(null),
    [error, setError] = useState(false),
    [more, setMore] = useState(false),
    [retry, setRetry] = useState(0)
  const generation = useRef(0)
  useEffect(() => {
    void epoch
    void retry
    const controller = new AbortController()
    const version = ++generation.current
    setData(null)
    setError(false)
    setMore(false)
    void exams
      .pending(patientId, undefined, controller.signal)
      .then((value) => {
        if (generation.current === version) setData(value)
      })
      .catch((cause) => {
        if (generation.current !== version) return
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status) &&
          onDenied
        )
          onDenied(cause)
        else setError(true)
      })
    return () => {
      generation.current++
      controller.abort()
    }
  }, [patientId, epoch, retry, onDenied])
  async function next() {
    if (!data?.nextCursor || more) return
    const version = generation.current
    setMore(true)
    try {
      const value = await exams.pending(patientId, data.nextCursor)
      if (version === generation.current)
        setData((old) =>
          old
            ? {
                ...value,
                items: [
                  ...old.items,
                  ...value.items.filter(
                    (i) => !old.items.some((o) => o.orderId === i.orderId),
                  ),
                ],
              }
            : old,
        )
    } catch (cause) {
      if (version !== generation.current) return
      setData(null)
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 502].includes(cause.status) &&
        onDenied
      )
        onDenied(cause)
      else setError(true)
    } finally {
      if (version === generation.current) setMore(false)
    }
  }
  return (
    <section
      aria-label="Pendências de resultados de exames"
      className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <AlertTriangle
            className="size-5 shrink-0 text-status-warning-foreground"
            aria-hidden="true"
          />
          Resultados pendentes
        </h2>
        <Button variant="outline" onClick={() => setRetry((v) => v + 1)}>
          <RefreshCw aria-hidden="true" className="size-4" />
          Atualizar pendências
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Pedidos solicitados por você, ainda sem resultado após o prazo
        configurado pela clínica.
      </p>
      {error ? (
        <ErrorState
          title="Não foi possível conferir as pendências"
          nextStep="Tente atualizar. A ausência desta lista não significa que todos os resultados foram recebidos."
          onRetry={() => setRetry((v) => v + 1)}
        />
      ) : !data ? (
        <LoadingState label="Conferindo pendências autorizadas…" />
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Prazo vigente: {data.thresholdDays} dias · Conferido em{' '}
            {clinicalDate(data.asOf, zone)}
          </p>
          {!data.items.length ? (
            <EmptyState
              title="Nenhum resultado pendente neste prazo"
              description="A lista considera somente seus pedidos sem resultado, não anulados e com acesso clínico autorizado."
            />
          ) : (
            <ul
              aria-label="Pedidos com resultado pendente"
              className="space-y-3"
            >
              {data.items.map((item) => (
                <li
                  key={item.orderId}
                  className="space-y-3 rounded-xl border border-border p-4"
                >
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge tone="warning" label="Resultado pendente" />
                    <StatusBadge
                      tone={
                        item.signatureStatus === 'issued_dev'
                          ? 'warning'
                          : 'success'
                      }
                      label={
                        item.signatureStatus === 'issued_dev'
                          ? 'Sem validade jurídica'
                          : 'Assinatura válida'
                      }
                    />
                  </div>
                  <p className="break-words text-sm font-semibold">
                    {item.patient.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Pedido de {clinicalDate(item.orderedAt, zone)}
                  </p>
                  <Link
                    className={buttonVariants({ variant: 'outline' })}
                    href={`/prontuarios/${item.patient.id}/exames?documentId=${item.documentId}`}
                  >
                    Consultar pedido
                    <span className="sr-only"> de {item.patient.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {data.nextCursor && (
            <Button
              variant="outline"
              disabled={more}
              onClick={() => void next()}
            >
              {more ? 'Carregando…' : 'Carregar mais pendências'}
            </Button>
          )}
        </>
      )}
    </section>
  )
}
