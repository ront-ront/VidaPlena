'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import { type ExamResultPage, exams } from '@/services/exams'
import { clinicalDate, useClinicalRecord } from './clinical-record-shell'
import { ExamResultFiles } from './exam-result-files'

export function ExamResultsList({
  epoch,
  orderId,
}: {
  epoch: number
  orderId?: string
}) {
  const { header, clinicTimeZone, fail } = useClinicalRecord()
  const [data, setData] = useState<ExamResultPage | null>(null),
    [error, setError] = useState(false),
    [onlyOrder, setOnlyOrder] = useState(false),
    [retry, setRetry] = useState(0),
    [more, setMore] = useState(false)
  const generation = useRef(0),
    filter = onlyOrder ? orderId : undefined
  useEffect(() => {
    void epoch
    void retry
    const version = ++generation.current,
      controller = new AbortController()
    setData(null)
    setError(false)
    setMore(false)
    void exams
      .results(header.patient.id, filter, undefined, controller.signal)
      .then((value) => {
        if (generation.current === version) setData(value)
      })
      .catch((cause) => {
        if (generation.current !== version) return
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status)
        )
          fail(cause)
        else setError(true)
      })
    return () => {
      generation.current++
      controller.abort()
    }
  }, [header.patient.id, filter, epoch, retry, fail])
  async function next() {
    if (!data?.nextCursor || more) return
    const version = generation.current
    setMore(true)
    try {
      const value = await exams.results(
        header.patient.id,
        filter,
        data.nextCursor,
      )
      if (version === generation.current)
        setData((old) =>
          old
            ? {
                ...value,
                items: [
                  ...old.items,
                  ...value.items.filter(
                    (i) => !old.items.some((o) => o.id === i.id),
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
        [401, 403, 404, 502].includes(cause.status)
      )
        fail(cause)
      else setError(true)
    } finally {
      if (version === generation.current) setMore(false)
    }
  }
  return (
    <section
      aria-label="Resultados de exames"
      className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Resultados anexados</h2>
        <Button variant="outline" onClick={() => setRetry((v) => v + 1)}>
          Atualizar resultados
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Resultados associados a pedidos e arquivos de origem externa. A recepção
        ou o paciente faz o envio pelo fluxo de anexação.
      </p>
      {orderId && (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={onlyOrder}
            onChange={(e) => setOnlyOrder(e.target.checked)}
          />
          Somente resultados deste pedido
        </label>
      )}
      {error ? (
        <ErrorState
          title="Não foi possível listar os resultados"
          nextStep="Tente atualizar os arquivos. O formulário do pedido foi mantido."
          onRetry={() => setRetry((v) => v + 1)}
        />
      ) : !data ? (
        <LoadingState label="Carregando resultados autorizados…" />
      ) : !data.items.length ? (
        <EmptyState
          title="Nenhum resultado neste filtro"
          description="O recebimento aparecerá aqui após um envio válido. Nenhum resultado é criado automaticamente."
        />
      ) : (
        <ul
          aria-label="Resultados anexados ao prontuário"
          className="space-y-4"
        >
          {data.items.map((result) => (
            <li
              key={result.id}
              className="space-y-3 rounded-xl border border-border p-4"
            >
              <StatusBadge
                tone={result.origin === 'external' ? 'neutral' : 'info'}
                label={
                  result.origin === 'external'
                    ? 'Origem externa'
                    : 'Associado ao pedido'
                }
              />
              <p className="text-sm">
                Recebido em {clinicalDate(result.receivedAt, clinicTimeZone)}
              </p>
              <p className="break-words text-sm text-muted-foreground">
                {result.requester
                  ? `Solicitante: ${result.requester.name}`
                  : 'Sem solicitante local — resultado externo'}
              </p>
              {result.orderDocumentId && (
                <Link
                  href={`/prontuarios/${header.patient.id}/exames?documentId=${result.orderDocumentId}`}
                  className={buttonVariants({ variant: 'outline' })}
                >
                  Abrir pedido associado
                </Link>
              )}
              <ExamResultFiles key={result.file.id} result={result} />
            </li>
          ))}
        </ul>
      )}
      {data?.nextCursor && (
        <Button
          className="h-auto min-h-11 max-w-full whitespace-normal"
          variant="outline"
          disabled={more}
          onClick={() => void next()}
        >
          {more ? 'Carregando…' : 'Carregar resultados anteriores'}
        </Button>
      )}
    </section>
  )
}
