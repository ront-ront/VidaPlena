'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { selectClass } from '@/components/ui/select'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import {
  type ClinicalDocument,
  type ClinicalDocumentPage,
  clinicalDocuments,
  documentLegalLabel,
} from '@/services/clinical-documents'
import { clinicalDate, useClinicalRecord } from './clinical-record-shell'

const statusLabels = {
  draft: 'Rascunho',
  issued_dev: 'Emitido em desenvolvimento',
  issued_valid: 'Emitido',
  voided: 'Anulado',
}
export function ClinicalDocumentList({
  epoch,
  selectedId,
}: {
  epoch: number
  selectedId?: string
}) {
  const { header, clinicTimeZone, fail } = useClinicalRecord()
  const [status, setStatus] = useState<'' | ClinicalDocument['status']>(''),
    [retry, setRetry] = useState(0),
    [data, setData] = useState<ClinicalDocumentPage | null>(null),
    [error, setError] = useState(false),
    [more, setMore] = useState(false)
  const generation = useRef(0)
  useEffect(() => {
    void epoch
    void retry
    let active = true
    generation.current++
    setData(null)
    setError(false)
    setMore(false)
    void clinicalDocuments
      .list(header.patient.id, 'prescription', status || undefined)
      .then((value) => {
        if (active) setData(value)
      })
      .catch((cause) => {
        if (!active) return
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status)
        )
          fail(cause)
        else setError(true)
      })
    return () => {
      active = false
      generation.current++
    }
  }, [header.patient.id, status, epoch, retry, fail])
  async function next() {
    if (!data?.nextCursor || more) return
    const current = generation.current
    setMore(true)
    try {
      const value = await clinicalDocuments.list(
        header.patient.id,
        'prescription',
        status || undefined,
        data.nextCursor,
      )
      if (current === generation.current)
        setData((old) =>
          old
            ? {
                ...value,
                items: [
                  ...old.items,
                  ...value.items.filter(
                    (i) =>
                      !old.items.some((o) => o.documentId === i.documentId),
                  ),
                ],
              }
            : old,
        )
    } catch (cause) {
      if (current === generation.current) {
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status)
        )
          fail(cause)
        else {
          setError(true)
          setData(null)
        }
      }
    } finally {
      if (current === generation.current) setMore(false)
    }
  }
  return (
    <section
      className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
      aria-labelledby="prescriptions-list-title"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="prescriptions-list-title" className="text-lg font-semibold">
          Prescrições do paciente
        </h2>
        <div className="grid gap-2">
          <Label htmlFor="prescription-status-filter">
            Estado da prescrição
          </Label>
          <select
            id="prescription-status-filter"
            className={selectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
          >
            <option value="">Todos os estados</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error ? (
        <ErrorState
          title="Não foi possível listar as prescrições"
          nextStep="Tente atualizar. O documento em edição foi mantido."
          onRetry={() => setRetry((v) => v + 1)}
        />
      ) : !data ? (
        <LoadingState label="Carregando prescrições autorizadas…" />
      ) : !data.items.length ? (
        <EmptyState
          title="Nenhuma prescrição neste filtro"
          description="Rascunhos são visíveis somente ao seu autor. Altere o filtro ou inicie uma nova prescrição durante o atendimento."
        />
      ) : (
        <ul aria-label="Prescrições registradas" className="space-y-3">
          {data.items.map((item) => (
            <li
              key={item.documentId}
              className="space-y-3 rounded-xl border border-border p-4"
            >
              <div className="flex flex-wrap gap-2">
                <StatusBadge
                  tone={
                    item.status === 'voided'
                      ? 'neutral'
                      : item.status === 'draft'
                        ? 'info'
                        : item.signature?.legalValidity
                          ? 'success'
                          : 'warning'
                  }
                  label={statusLabels[item.status]}
                />
                <StatusBadge
                  tone={
                    item.signature?.legalValidity && item.status !== 'voided'
                      ? 'success'
                      : 'warning'
                  }
                  label={documentLegalLabel(item)}
                />
              </div>
              <p className="text-sm">
                {item.typeLabel} ·{' '}
                {clinicalDate(item.issuedAt ?? item.savedAt, clinicTimeZone)}
              </p>
              <p className="break-words text-xs text-muted-foreground">
                {item.signature
                  ? `Emitido por ${item.signature.signer.name}`
                  : 'Rascunho do próprio autor'}{' '}
                · exigência:{' '}
                {item.requiredSignatureLevel === 'qualified'
                  ? 'assinatura qualificada'
                  : 'assinatura simples'}
              </p>
              <Link
                aria-current={
                  selectedId === item.documentId ? 'true' : undefined
                }
                href={`/prontuarios/${header.patient.id}/prescricao?documentId=${item.documentId}`}
                className={buttonVariants({ variant: 'outline' })}
              >
                {item.status === 'draft'
                  ? 'Retomar rascunho'
                  : 'Consultar prescrição'}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data?.nextCursor && (
        <Button variant="outline" disabled={more} onClick={() => void next()}>
          {more ? 'Carregando…' : 'Carregar prescrições anteriores'}
        </Button>
      )}
    </section>
  )
}
