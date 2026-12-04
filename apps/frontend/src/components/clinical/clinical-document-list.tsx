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
import { useClinicalToolNavigation } from './tool-navigation'

const statusLabels = {
  draft: 'Rascunho',
  issued_dev: 'Emitido em desenvolvimento',
  issued_valid: 'Emitido',
  voided: 'Anulado',
}
export function ClinicalDocumentList({
  epoch,
  selectedId,
  typeCode = 'prescription',
}: {
  epoch: number
  selectedId?: string
  typeCode?: ClinicalDocument['typeCode']
}) {
  const { header, clinicTimeZone, fail } = useClinicalRecord()
  const toolHref = useClinicalToolNavigation(header.patient.id)
  const exam = typeCode === 'exam_order'
  const textual = typeCode !== 'prescription' && !exam
  const plural = textual
    ? 'documentos'
    : exam
      ? 'pedidos de exames'
      : 'prescrições'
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
      .list(header.patient.id, typeCode, status || undefined)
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
  }, [header.patient.id, status, epoch, retry, fail, typeCode])
  async function next() {
    if (!data?.nextCursor || more) return
    const current = generation.current
    setMore(true)
    try {
      const value = await clinicalDocuments.list(
        header.patient.id,
        typeCode,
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
          {textual
            ? 'Documentos do paciente'
            : exam
              ? 'Pedidos de exames do paciente'
              : 'Prescrições do paciente'}
        </h2>
        <div className="grid gap-2">
          <Label htmlFor="prescription-status-filter">
            {textual
              ? 'Estado do documento'
              : exam
                ? 'Estado do pedido'
                : 'Estado da prescrição'}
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
          title={`Não foi possível listar ${plural}`}
          nextStep="Tente atualizar. O documento em edição foi mantido."
          onRetry={() => setRetry((v) => v + 1)}
        />
      ) : !data ? (
        <LoadingState
          label={
            textual
              ? 'Carregando documentos autorizados…'
              : exam
                ? 'Carregando pedidos de exames autorizados…'
                : 'Carregando prescrições autorizadas…'
          }
        />
      ) : !data.items.length ? (
        <EmptyState
          title={
            textual
              ? 'Nenhum documento neste filtro'
              : exam
                ? 'Nenhum pedido neste filtro'
                : 'Nenhuma prescrição neste filtro'
          }
          description={
            textual
              ? 'Rascunhos são visíveis somente ao seu autor. Altere o filtro ou selecione um atendimento próprio em andamento ou concluído.'
              : 'Rascunhos são visíveis somente ao seu autor. Altere o filtro ou inicie um novo documento durante o atendimento.'
          }
        />
      ) : (
        <ul
          aria-label={
            textual
              ? 'Documentos registrados'
              : exam
                ? 'Pedidos de exames registrados'
                : 'Prescrições registradas'
          }
          className="space-y-3"
        >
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
              {exam && (
                <p className="text-sm">
                  {item.status === 'draft'
                    ? 'Pedido ainda não emitido'
                    : item.examOrder?.resultReceivedAt
                      ? `Resultado recebido em ${clinicalDate(item.examOrder.resultReceivedAt, clinicTimeZone)}`
                      : 'Sem resultado recebido'}
                </p>
              )}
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
                href={toolHref(
                  textual ? 'documents' : exam ? 'exams' : 'prescription',
                  {
                    documentId: item.documentId,
                    ...(textual ? { typeCode: item.typeCode } : {}),
                  },
                )}
                className={buttonVariants({ variant: 'outline' })}
              >
                {item.status === 'draft'
                  ? 'Retomar rascunho'
                  : textual
                    ? 'Consultar documento'
                    : exam
                      ? 'Consultar pedido'
                      : 'Consultar prescrição'}
              </Link>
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
          {more ? 'Carregando…' : `Carregar ${plural} anteriores`}
        </Button>
      )}
    </section>
  )
}
