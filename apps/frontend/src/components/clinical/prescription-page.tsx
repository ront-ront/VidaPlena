'use client'
import {
  AlertTriangle,
  CopyPlus,
  FilePenLine,
  RefreshCw,
  Save,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { StatusBadge } from '@/components/ui/status-badge'
import { Textarea } from '@/components/ui/textarea'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import {
  attachClinicalForm,
  confirmLeavingEvolution,
  readClinicalFormBuffer,
  writeClinicalFormBuffer,
} from '@/lib/evolution-workspace'
import { ApiError } from '@/services/api-client'
import {
  type ClinicalDocument,
  clinicalDocuments,
  documentLegalLabel,
  type documentTypesSchema,
} from '@/services/clinical-documents'
import { clinicalRecords } from '@/services/clinical-records'
import {
  type Medication,
  type PrescriptionAllergyReview,
  type PrescriptionDocument,
  prescriptionDocument,
  prescriptionInput,
  prescriptions,
} from '@/services/prescriptions'
import { professionalSchedule } from '@/services/schedule'
import { ClinicalDocumentList } from './clinical-document-list'
import {
  ClinicalDocumentEvidence,
  ClinicalDocumentFiles,
} from './clinical-document-view'
import { useClinicalRecord } from './clinical-record-shell'
import { ClinicalConfirmation } from './evolution-controls'
import {
  MedicationSearch,
  newPrescriptionRow,
  PrescriptionItems,
  type PrescriptionRow,
  PrescriptionSummary,
  prescriptionPayload,
  prescriptionRows,
  prescriptionRowsSchema,
} from './prescription-items'
import { useClinicalToolNavigation } from './tool-navigation'

const comparison = (rows: PrescriptionRow[]) =>
  JSON.stringify(prescriptionPayload(rows))
const matchLabels = {
  matched_substance: 'Substância associada ao item prescrito',
  unmapped_alert: 'Alerta sem associação estruturada verificada',
  unmapped_item: 'Item sem associação estruturada verificada',
  no_catalog_match:
    'Sem associação no catálogo; mantém aviso e avaliação clínica',
}
export function PrescriptionPage({ documentId }: { documentId?: string }) {
  const { user } = useAuth(),
    { header, clinicTimeZone, fail } = useClinicalRecord(),
    router = useRouter()
  const toolHref = useClinicalToolNavigation(header.patient.id)
  const current = header.currentEncounter
  const during =
    header.linkBasis.kind === 'care_link' &&
    header.linkBasis.scope === 'during' &&
    current?.status === 'in_progress'
  const key = `prescription:${user?.id}:${header.patient.id}:${documentId ?? `new:${current?.id ?? 'none'}`}`
  const [context, setContext] = useState<{
      professionalId: string
      catalog: z.infer<typeof documentTypesSchema>
    } | null>(null),
    [document, setDocument] = useState<PrescriptionDocument | null>(null),
    [rows, setRows] = useState<PrescriptionRow[]>([]),
    [saved, setSaved] = useState(comparison([])),
    [loaded, setLoaded] = useState(false),
    [loadError, setLoadError] = useState(false),
    [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false),
    [message, setMessage] = useState(''),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [conflict, setConflict] = useState<PrescriptionDocument | null>(null),
    [review, setReview] = useState<PrescriptionAllergyReview | null>(null),
    [acknowledged, setAcknowledged] = useState<string[]>([]),
    [epoch, setEpoch] = useState(0),
    [listEpoch, setListEpoch] = useState(0),
    [substitute, setSubstitute] = useState<PrescriptionDocument | null>(null),
    [replaceOpen, setReplaceOpen] = useState(false),
    [replaceReason, setReplaceReason] = useState('')
  usePanelGuard(false, busy)
  const dirty = comparison(rows) !== saved
  useEffect(() => attachClinicalForm(key), [key])
  useEffect(() => {
    if (loaded && user)
      writeClinicalFormBuffer(key, user.id, dirty ? rows : undefined)
  }, [loaded, user, key, dirty, rows])
  useEffect(() => {
    void epoch
    if (header.linkBasis.scope === 'pre') return
    let active = true
    setLoaded(false)
    setLoadError(false)
    setConflict(null)
    setReview(null)
    setMessage('')
    if (documentId && !z.uuid().safeParse(documentId).success) {
      setLoadError(true)
      return
    }
    void Promise.all([
      clinicalDocuments.types(),
      professionalSchedule.ownProfile(),
      documentId
        ? prescriptions.read(header.patient.id, documentId)
        : Promise.resolve(null),
      clinicalRecords.header(header.patient.id),
    ])
      .then(([catalog, profile, value, authorized]) => {
        if (!active) return
        if (
          authorized.linkBasis.id !== header.linkBasis.id ||
          authorized.linkBasis.kind !== header.linkBasis.kind ||
          authorized.linkBasis.scope !== header.linkBasis.scope ||
          authorized.currentEncounter?.id !== current?.id ||
          authorized.currentEncounter?.status !== current?.status ||
          Date.parse(authorized.linkBasis.expiresAt) <= Date.now()
        ) {
          fail(new ApiError(404, 'NOT_FOUND_OR_FORBIDDEN'))
          return
        }
        const serverRows = value ? prescriptionRows(value.payload) : [],
          cached = prescriptionRowsSchema.safeParse(readClinicalFormBuffer(key))
        setContext({ professionalId: profile.id, catalog })
        setDocument(value)
        setSaved(comparison(serverRows))
        setUnknown(false)
        setErrors({})
        if (
          cached.success &&
          comparison(cached.data) !== comparison(serverRows)
        ) {
          setRows(cached.data)
          setMessage(
            'Há um formulário não sincronizado nesta aba. Confira o conteúdo persistido antes de continuar.',
          )
          if (value) setConflict(value)
        } else setRows(serverRows)
        setLoaded(true)
      })
      .catch((cause) => {
        if (!active) return
        if (cause instanceof ApiError && [401, 403, 502].includes(cause.status))
          fail(cause)
        else setLoadError(true)
      })
    return () => {
      active = false
    }
  }, [
    header.patient.id,
    header.linkBasis.id,
    header.linkBasis.kind,
    header.linkBasis.scope,
    current?.id,
    current?.status,
    documentId,
    key,
    epoch,
    fail,
  ])
  function accept(value: ClinicalDocument) {
    const parsed = prescriptionDocument(value),
      next = prescriptionRows(parsed.payload)
    writeClinicalFormBuffer(key, user?.id ?? '', undefined)
    setDocument(parsed)
    setRows(next)
    setSaved(comparison(next))
    setConflict(null)
    setUnknown(false)
    setErrors({})
    setReview(null)
    return parsed
  }
  async function reload() {
    if (!document) {
      setEpoch((v) => v + 1)
      setListEpoch((v) => v + 1)
      return
    }
    const remote = await prescriptions.read(
      header.patient.id,
      document.documentId,
    )
    if (dirty) {
      setConflict(remote)
      setMessage(
        'Compare o conteúdo local com a versão persistida antes de continuar.',
      )
    } else accept(remote)
    setUnknown(false)
    setListEpoch((v) => v + 1)
  }
  function adoptServer() {
    if (
      conflict &&
      (!dirty ||
        window.confirm(
          'Substituir o formulário local pela versão persistida exibida?',
        ))
    )
      accept(conflict)
  }
  function keepLocal() {
    if (conflict?.status !== 'draft') return
    setDocument(conflict)
    setSaved(comparison(prescriptionRows(conflict.payload)))
    setConflict(null)
    setUnknown(false)
    setMessage(
      'Formulário local mantido. Revise e salve explicitamente contra a versão que acabou de comparar.',
    )
  }
  const type = context?.catalog.items.find((t) => t.code === 'prescription'),
    ownEncounter =
      !!during &&
      !!context &&
      (!document ||
        (document.encounterId === current?.id &&
          document.authorProfessionalId === context.professionalId)),
    editable = ownEncounter && (!document || document.status === 'draft'),
    locked =
      busy || !editable || (conflict !== null && conflict.status !== 'draft')
  async function save() {
    if (busy || !editable || conflict || unknown || !current) return
    const payload = prescriptionInput.safeParse(prescriptionPayload(rows))
    if (!payload.success) {
      const fields: Record<string, string> = {}
      for (const issue of payload.error.issues) {
        const row = rows[Number(issue.path[1])],
          field = String(issue.path[2] ?? '')
        if (row && field)
          fields[`${row.key}.${field}`] =
            'Confira o preenchimento obrigatório e o limite deste campo.'
      }
      setErrors(fields)
      setMessage(
        'Adicione de 1 a 30 medicamentos e confira os campos indicados. As linhas preenchidas foram mantidas.',
      )
      return
    }
    setBusy(true)
    setMessage('')
    setErrors({})
    try {
      const result = document
        ? await clinicalDocuments.patch(document, payload.data)
        : await clinicalDocuments.create(
            header.patient.id,
            current.id,
            'prescription',
            payload.data,
          )
      const value = accept(result)
      setListEpoch((v) => v + 1)
      setMessage('Rascunho salvo. Ainda sem validade jurídica.')
      if (!documentId)
        router.replace(
          toolHref('prescription', { documentId: value.documentId }),
        )
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 502].includes(cause.status)
      ) {
        fail(cause)
        return
      }
      if (cause instanceof ApiError && cause.status === 409 && document) {
        try {
          setConflict(
            await prescriptions.read(header.patient.id, document.documentId),
          )
        } catch (readError) {
          if (
            readError instanceof ApiError &&
            [401, 403, 404, 502].includes(readError.status)
          )
            fail(readError)
        }
        setMessage(
          'A versão do documento ou catálogo mudou. Compare a versão persistida e revise a seleção de medicamentos antes de salvar novamente.',
        )
      } else {
        setUnknown(
          !(cause instanceof ApiError) ||
            cause.status === 0 ||
            cause.status >= 500,
        )
        setMessage(
          cause instanceof ApiError && cause.status === 400
            ? 'Confira os medicamentos e seus códigos/versões. O formulário foi mantido.'
            : 'Não foi possível confirmar o salvamento. O formulário permanece nesta aba; confira os rascunhos da lista antes de repetir.',
        )
        setListEpoch((v) => v + 1)
      }
    } finally {
      setBusy(false)
    }
  }
  async function prepareIssue() {
    if (!document || busy || dirty || !editable || conflict || unknown) return
    setBusy(true)
    setMessage('')
    setAcknowledged([])
    try {
      setReview(await prescriptions.review(document))
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 502].includes(cause.status)
      ) {
        fail(cause)
        return
      }
      setMessage(
        cause instanceof ApiError
          ? cause.message
          : 'Não foi possível conferir as alergias. Tente novamente antes de emitir.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function issue() {
    if (
      !document ||
      !review ||
      busy ||
      dirty ||
      review.requiredAlertIds.some((id) => !acknowledged.includes(id))
    )
      return
    setBusy(true)
    setMessage('')
    try {
      const value = accept(
        await clinicalDocuments.issue(document, acknowledged),
      )
      setListEpoch((v) => v + 1)
      setMessage(`Prescrição emitida. ${documentLegalLabel(value)}.`)
    } catch (cause) {
      try {
        const remote = await prescriptions.read(
          header.patient.id,
          document.documentId,
        )
        if (remote.status !== 'draft') {
          accept(remote)
          setMessage(
            `Emissão confirmada pela consulta do documento. ${documentLegalLabel(remote)}.`,
          )
          setListEpoch((v) => v + 1)
        } else if (cause instanceof ApiError && cause.status === 409) {
          if (remote.version !== document.version) {
            setConflict(remote)
            setReview(null)
          } else {
            setReview(await prescriptions.review(remote))
            setAcknowledged([])
          }
          setMessage(
            'A versão ou os alertas mudaram. Confira novamente antes de confirmar a emissão.',
          )
        } else {
          setReview(null)
          setMessage(
            cause instanceof ApiError && cause.status === 503
              ? 'Emissão indisponível neste ambiente. Rascunho preservado, sem validade jurídica; confira o provedor de assinatura e a configuração do tipo.'
              : 'Não foi possível emitir. O documento continua rascunho. Revise os medicamentos e tente novamente.',
          )
        }
      } catch (readError) {
        setReview(null)
        setUnknown(true)
        setMessage(
          'Não foi possível confirmar o estado da emissão. Atualize o documento antes de tentar novamente.',
        )
        if (
          readError instanceof ApiError &&
          [401, 403, 404, 502].includes(readError.status)
        )
          fail(readError)
      }
    } finally {
      setBusy(false)
    }
  }
  async function reuse() {
    if (
      !document ||
      !current ||
      !during ||
      busy ||
      !context ||
      document.status === 'draft' ||
      document.status === 'voided' ||
      !confirmLeavingEvolution()
    )
      return
    setBusy(true)
    setMessage('')
    try {
      const value = accept(
        await clinicalDocuments.reuse(header.patient.id, current.id, document),
      )
      setListEpoch((v) => v + 1)
      router.replace(toolHref('prescription', { documentId: value.documentId }))
    } catch (cause) {
      setMessage(
        cause instanceof ApiError
          ? cause.message
          : 'Não foi possível reusar a prescrição. O original foi preservado.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function reviewReplacement() {
    if (!document?.copiedFromDocumentId || !current || busy) return
    setBusy(true)
    setMessage('')
    try {
      const source = await prescriptions.read(
        header.patient.id,
        document.copiedFromDocumentId,
      )
      if (
        source.encounterId !== current.id ||
        source.authorProfessionalId !== context?.professionalId ||
        source.status === 'draft' ||
        source.status === 'voided'
      ) {
        setMessage(
          'O original de outro atendimento/autor ou já anulado será preservado. O reuso não anula documentos automaticamente.',
        )
        return
      }
      setSubstitute(source)
      setReplaceOpen(true)
    } catch {
      setMessage(
        'Não foi possível conferir o original para substituição. Ele permanece preservado.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function replaceOriginal() {
    if (!document || !substitute || !replaceReason.trim() || busy) {
      setMessage('Informe a justificativa da substituição.')
      return
    }
    setBusy(true)
    try {
      await clinicalDocuments.void(
        substitute,
        replaceReason,
        document.documentId,
      )
      setReplaceOpen(false)
      setSubstitute(null)
      setReplaceReason('')
      setMessage(
        'Original anulado com a nova prescrição vinculada como substituta. Os dois arquivos e históricos foram preservados.',
      )
      setListEpoch((v) => v + 1)
    } catch {
      setMessage(
        'Não foi possível confirmar a substituição. Confira o original antes de repetir; a nova prescrição permanece arquivada.',
      )
    } finally {
      setBusy(false)
    }
  }
  function addMedication(medication: Medication | null) {
    if (rows.length >= 30) {
      setMessage('O limite do documento é de 30 medicamentos.')
      return
    }
    setRows((old) => [...old, newPrescriptionRow(medication)])
    setErrors({})
    setReview(null)
  }
  if (header.linkBasis.scope === 'pre')
    return (
      <EmptyState
        title="Prescrições restritas na pré-consulta"
        description="Identificação e alertas permanecem disponíveis. A leitura documental depende do vínculo integral."
      />
    )
  if (loadError)
    return (
      <div className="space-y-5">
        <ErrorState
          title="Prescrição indisponível"
          nextStep="Selecione um documento da lista ou tente carregar novamente."
          onRetry={() => setEpoch((v) => v + 1)}
        />
        <ClinicalDocumentList epoch={listEpoch} selectedId={documentId} />
      </div>
    )
  if (!loaded || !context)
    return (
      <LoadingState label="Conferindo prescrição, catálogo e autorização…" />
    )
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <FilePenLine aria-hidden="true" className="size-5 text-primary" />
            Prescrição
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Medicamentos e posologia informados pelo profissional, com revisão
            de alergias antes de emitir.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            className={buttonVariants({ variant: 'outline' })}
            href={toolHref('evolution')}
          >
            Histórico e evolução
          </Link>
          {during && document && (
            <Button
              variant="outline"
              onClick={() => {
                if (confirmLeavingEvolution())
                  router.push(toolHref('prescription'))
              }}
            >
              Nova prescrição
            </Button>
          )}
        </div>
      </div>
      {context.catalog.provider.developmentOnly && (
        <p className="rounded-xl bg-status-warning-background p-4 text-sm text-status-warning-foreground">
          Ambiente de simulação: documentos emitidos aqui são sem validade
          jurídica, inclusive quando o tipo exige assinatura qualificada.
        </p>
      )}
      {message && (
        <p
          role="alert"
          className="rounded-xl bg-secondary p-4 text-sm leading-6 text-secondary-foreground"
        >
          {message}
        </p>
      )}
      {document && (
        <ClinicalDocumentEvidence document={document} zone={clinicTimeZone} />
      )}
      {conflict && (
        <section
          aria-label="Comparação da prescrição"
          className="space-y-4 rounded-2xl border border-border bg-muted p-5"
        >
          <h3 className="font-semibold">Versão persistida para comparação</h3>
          <ClinicalDocumentEvidence document={conflict} zone={clinicTimeZone} />
          <PrescriptionSummary payload={conflict.payload} />
          <p className="text-sm">
            O formulário local está abaixo. Nenhuma alteração foi enviada sobre
            esta versão.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={adoptServer}>
              Usar prescrição do servidor
            </Button>
            {conflict.status === 'draft' && (
              <Button variant="secondary" onClick={keepLocal}>
                Manter formulário local para revisão
              </Button>
            )}
          </div>
        </section>
      )}
      {((!document && during) || document?.status === 'draft' || conflict) && (
        <section
          className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
          aria-label="Formulário da prescrição"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">Itens da prescrição</h3>
            <StatusBadge
              tone={dirty || unknown ? 'warning' : 'info'}
              label={
                dirty
                  ? 'Alterações não salvas'
                  : document
                    ? 'Rascunho salvo'
                    : 'Novo formulário'
              }
            />
          </div>
          {!editable && (
            <p className="text-sm text-muted-foreground">
              Edição disponível apenas ao autor durante o atendimento
              correspondente. O rascunho persistido permanece consultável.
            </p>
          )}
          {editable && (
            <MedicationSearch
              onSelect={addMedication}
              disabled={locked || !!conflict || unknown}
              allowManual={context.catalog.provider.developmentOnly}
              onManual={() => addMedication(null)}
            />
          )}
          <PrescriptionItems
            rows={rows}
            onChange={(next) => {
              setRows(next)
              setErrors({})
              setReview(null)
            }}
            disabled={locked}
            errors={errors}
          />
          {!rows.length && (
            <p className="text-sm text-muted-foreground">
              Adicione um medicamento do catálogo. Nenhuma dose será sugerida
              automaticamente.
            </p>
          )}
          {editable && (
            <div className="flex flex-wrap gap-3 border-t border-border pt-4">
              <Button
                variant="secondary"
                disabled={busy || !!conflict || unknown || !type?.active}
                onClick={() => void save()}
              >
                <Save aria-hidden="true" className="size-4" />
                Salvar rascunho da prescrição
              </Button>
              <Button
                disabled={busy || dirty || !document || !!conflict || unknown}
                onClick={() => void prepareIssue()}
              >
                Revisar alergias e emissão
              </Button>
            </div>
          )}
          {dirty && (
            <p className="text-xs text-muted-foreground">
              Salve as alterações antes de revisar a emissão. O formulário não
              salvo fica somente na memória desta aba e pode ser perdido ao
              fechá-la ou recarregá-la.
            </p>
          )}
        </section>
      )}
      {!document && !during && (
        <EmptyState
          title="Inicie um atendimento para prescrever"
          description="A lista abaixo continua disponível para leitura. O início do atendimento é feito pelo prontuário e pela sua agenda clínica."
        />
      )}
      {document && document.status !== 'draft' && (
        <section
          className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
          aria-label="Conteúdo arquivado da prescrição"
        >
          <h3 className="text-lg font-semibold">
            Prescrição arquivada e imutável
          </h3>
          <PrescriptionSummary payload={document.payload} />
          <ClinicalDocumentFiles
            key={document.documentId}
            document={document}
            canVoid={ownEncounter && !conflict}
            onChanged={(value) => {
              accept(value)
              setListEpoch((v) => v + 1)
            }}
            onReload={reload}
          />
          {during && document.status !== 'voided' && !conflict && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void reuse()}
            >
              <CopyPlus aria-hidden="true" className="size-4" />
              Reusar como novo rascunho
            </Button>
          )}
          {ownEncounter &&
            document.copiedFromDocumentId &&
            document.status !== 'voided' && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => void reviewReplacement()}
              >
                Conferir original para substituição
              </Button>
            )}
        </section>
      )}
      {document && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            void reload()
              .catch((cause) => {
                if (
                  cause instanceof ApiError &&
                  [401, 403, 404, 502].includes(cause.status)
                )
                  fail(cause)
                else
                  setMessage(
                    'Não foi possível atualizar. O formulário foi mantido.',
                  )
              })
              .finally(() => setBusy(false))
          }}
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Atualizar documento e lista
        </Button>
      )}
      {unknown && !document && (
        <Button
          variant="outline"
          onClick={() => {
            if (
              window.confirm(
                'Confira antes os rascunhos da lista. Se o documento já existir, abra-o em vez de criar outro. Liberar uma nova tentativa de salvamento?',
              )
            ) {
              setUnknown(false)
              setListEpoch((v) => v + 1)
            }
          }}
        >
          Conferi a lista; liberar novo salvamento
        </Button>
      )}
      <ClinicalDocumentList
        epoch={listEpoch}
        selectedId={document?.documentId}
      />
      <ClinicalConfirmation
        open={!!review}
        onOpenChange={(open) => {
          if (!open) setReview(null)
        }}
        title="Revisar alergias e confirmar emissão"
        description="A emissão revalida as alergias no servidor. Confirme sua ciência dos avisos exigidos e confira a prescrição antes de continuar."
      >
        {review && (
          <>
            <p className="text-sm font-semibold">
              {document
                ? documentLegalLabel(document)
                : 'Rascunho sem validade jurídica'}
            </p>
            {review.demo && (
              <p className="text-xs leading-5 text-muted-foreground">
                Verificação demonstrativa: não certifica compatibilidade clínica
                nem substitui sua avaliação.
              </p>
            )}
            {review.allergies.length ? (
              <ul className="space-y-4" aria-label="Revisão de alergias">
                {review.allergies.map((item) => (
                  <li
                    key={item.id}
                    className="space-y-2 rounded-xl bg-status-warning-background p-3 text-status-warning-foreground"
                  >
                    <p className="flex gap-2 text-sm font-semibold">
                      <AlertTriangle
                        aria-hidden="true"
                        className="size-4 shrink-0"
                      />
                      {item.term}
                    </p>
                    <p className="text-xs">
                      {item.verificationState === 'reported'
                        ? 'Relatado — ainda não confirmado'
                        : 'Confirmado clinicamente'}{' '}
                      · {matchLabels[item.match]}
                    </p>
                    {review.requiredAlertIds.includes(item.id) && (
                      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
                        <input
                          className="mt-1 size-4 shrink-0 accent-primary"
                          type="checkbox"
                          checked={acknowledged.includes(item.id)}
                          onChange={(e) =>
                            setAcknowledged((old) =>
                              e.target.checked
                                ? [...old, item.id]
                                : old.filter((id) => id !== item.id),
                            )
                          }
                          disabled={busy}
                        />
                        Estou ciente do alerta: {item.term}
                      </label>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm">
                Nenhuma alergia ativa foi retornada. Isso não comprova ausência
                de risco clínico.
              </p>
            )}
            {message && (
              <p role="alert" className="text-sm leading-6 text-destructive">
                {message}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={
                  busy ||
                  review.requiredAlertIds.some(
                    (id) => !acknowledged.includes(id),
                  )
                }
                onClick={() => void issue()}
              >
                {busy ? 'Emitindo…' : 'Confirmar emissão'}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setReview(null)}
              >
                Voltar ao rascunho
              </Button>
            </div>
          </>
        )}
      </ClinicalConfirmation>
      <ClinicalConfirmation
        open={replaceOpen}
        onOpenChange={setReplaceOpen}
        title="Vincular substituta e anular original?"
        description="A nova prescrição já está emitida. O original será anulado com esta justificativa e referência à substituta, mantendo ambos os arquivos e históricos."
      >
        <div className="grid gap-2">
          <Label htmlFor="prescription-replacement-reason">
            Justificativa da substituição (obrigatória)
          </Label>
          <Textarea
            id="prescription-replacement-reason"
            maxLength={1000}
            value={replaceReason}
            onChange={(e) => setReplaceReason(e.target.value)}
            disabled={busy}
          />
        </div>
        {message && (
          <p role="alert" className="text-sm">
            {message}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void replaceOriginal()}>
            Confirmar substituição do original
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setReplaceOpen(false)}
          >
            Preservar os dois sem anular
          </Button>
        </div>
      </ClinicalConfirmation>
    </div>
  )
}
