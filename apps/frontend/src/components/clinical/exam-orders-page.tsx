'use client'
import { FileSearch, Plus, RefreshCw, Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/status-badge'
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
  type ExamOrderDocument,
  examOrderDocument,
  examOrderInput,
  exams,
  type ProcedureTerm,
} from '@/services/exams'
import { professionalSchedule } from '@/services/schedule'
import { ClinicalDocumentList } from './clinical-document-list'
import {
  ClinicalDocumentEvidence,
  ClinicalDocumentFiles,
} from './clinical-document-view'
import { clinicalDate, useClinicalRecord } from './clinical-record-shell'
import { ClinicalConfirmation } from './evolution-controls'
import {
  type ExamForm,
  ExamOrderFields,
  ExamOrderSummary,
  emptyExamForm,
  examFormFromPayload,
  examFormPayload,
  examFormSchema,
  ProcedureSearch,
} from './exam-order-fields'
import { ExamResultsList } from './exam-results-list'
import { PendingExamOrders } from './pending-exam-orders'
import { useClinicalToolNavigation } from './tool-navigation'

const comparison = (form: ExamForm) => JSON.stringify(examFormPayload(form))
export function ExamOrdersPage({ documentId }: { documentId?: string }) {
  const { user } = useAuth(),
    { header, clinicTimeZone, fail } = useClinicalRecord(),
    router = useRouter(),
    current = header.currentEncounter
  const toolHref = useClinicalToolNavigation(header.patient.id)
  const during =
    header.linkBasis.kind === 'care_link' &&
    header.linkBasis.scope === 'during' &&
    current?.status === 'in_progress'
  const key = `exam-order:${user?.id}:${header.patient.id}:${documentId ?? `new:${current?.id ?? 'none'}`}`
  const [context, setContext] = useState<{
      professionalId: string
      catalog: z.infer<typeof documentTypesSchema>
    } | null>(null),
    [document, setDocument] = useState<ExamOrderDocument | null>(null),
    [form, setForm] = useState(emptyExamForm),
    [saved, setSaved] = useState(comparison(emptyExamForm())),
    [loaded, setLoaded] = useState(false),
    [loadError, setLoadError] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [conflict, setConflict] = useState<ExamOrderDocument | null>(null),
    [unknown, setUnknown] = useState(false),
    [confirmIssue, setConfirmIssue] = useState(false),
    [epoch, setEpoch] = useState(0),
    [collectionsEpoch, setCollectionsEpoch] = useState(0)
  usePanelGuard(false, busy)
  const dirty = comparison(form) !== saved
  useEffect(() => attachClinicalForm(key), [key])
  useEffect(() => {
    if (loaded && user)
      writeClinicalFormBuffer(key, user.id, dirty ? form : undefined)
  }, [loaded, user, key, dirty, form])
  useEffect(() => {
    void epoch
    if (header.linkBasis.scope === 'pre') return
    let active = true
    setLoaded(false)
    setLoadError(false)
    setConflict(null)
    setConfirmIssue(false)
    setMessage('')
    if (documentId && !z.uuid().safeParse(documentId).success) {
      setLoadError(true)
      return
    }
    void Promise.all([
      clinicalDocuments.types(),
      professionalSchedule.ownProfile(),
      documentId
        ? exams.read(header.patient.id, documentId)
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
        const serverForm = value
            ? examFormFromPayload(value.payload)
            : emptyExamForm(),
          cached = examFormSchema.safeParse(readClinicalFormBuffer(key))
        setContext({ professionalId: profile.id, catalog })
        setDocument(value)
        setSaved(comparison(serverForm))
        setUnknown(false)
        setErrors({})
        if (
          cached.success &&
          comparison(cached.data) !== comparison(serverForm)
        ) {
          setForm(cached.data)
          setMessage(
            'Há um pedido não sincronizado nesta aba. Compare com a versão persistida antes de continuar.',
          )
          if (value) setConflict(value)
        } else setForm(serverForm)
        setLoaded(true)
      })
      .catch((cause) => {
        if (!active) return
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status)
        )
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
  const ownEncounter =
      !!during &&
      !!context &&
      (!document ||
        (document.encounterId === current?.id &&
          document.authorProfessionalId === context.professionalId)),
    editable = ownEncounter && (!document || document.status === 'draft'),
    locked = busy || !editable || !!conflict || unknown
  function deny(cause: unknown) {
    if (
      cause instanceof ApiError &&
      [401, 403, 404, 502].includes(cause.status)
    ) {
      fail(cause)
      return true
    }
    return false
  }
  function accept(value: ClinicalDocument) {
    const parsed = examOrderDocument(value),
      next = examFormFromPayload(parsed.payload)
    writeClinicalFormBuffer(key, user?.id ?? '', undefined)
    setDocument(parsed)
    setForm(next)
    setSaved(comparison(next))
    setConflict(null)
    setUnknown(false)
    setErrors({})
    setConfirmIssue(false)
    return parsed
  }
  async function save() {
    if (!editable || busy || conflict || unknown || !current) return
    const payload = examOrderInput.safeParse(examFormPayload(form))
    if (!payload.success) {
      const fields: Record<string, string> = {}
      for (const issue of payload.error.issues) {
        const row = form.exams[Number(issue.path[1])],
          field = String(issue.path[2] ?? '')
        if (row && field)
          fields[`${row.key}.${field}`] =
            'Confira o preenchimento obrigatório e o limite deste campo.'
      }
      setErrors(fields)
      setMessage(
        'Adicione de 1 a 30 exames, informe a indicação clínica e revise TUSS/versão ou a descrição do pedido particular. As linhas foram mantidas.',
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
            'exam_order',
            payload.data,
          )
      const value = accept(result)
      setCollectionsEpoch((v) => v + 1)
      setMessage('Rascunho do pedido salvo. Ainda sem validade jurídica.')
      if (!documentId)
        router.replace(toolHref('exams', { documentId: value.documentId }))
    } catch (cause) {
      if (deny(cause)) return
      if (cause instanceof ApiError && cause.status === 409 && document) {
        try {
          setConflict(await exams.read(header.patient.id, document.documentId))
        } catch (readError) {
          if (deny(readError)) return
        }
        setMessage(
          'A versão do pedido ou catálogo TUSS mudou. Compare com o servidor, revise a seleção TUSS e salve novamente após escolher a base.',
        )
      } else {
        setUnknown(
          !(cause instanceof ApiError) ||
            cause.status === 0 ||
            cause.status >= 500,
        )
        setMessage(
          cause instanceof ApiError && cause.status === 400
            ? 'Confira a indicação, descrição e código/versão TUSS. O pedido particular permite omitir TUSS; um código informado precisa ser válido. O formulário foi mantido.'
            : 'Não foi possível confirmar o salvamento. Confira os rascunhos da lista antes de repetir; o formulário permanece nesta aba.',
        )
        setCollectionsEpoch((v) => v + 1)
      }
    } finally {
      setBusy(false)
    }
  }
  async function refresh() {
    if (!document) {
      setEpoch((v) => v + 1)
      setCollectionsEpoch((v) => v + 1)
      return
    }
    const remote = await exams.read(header.patient.id, document.documentId)
    if (dirty) {
      setConflict(remote)
      setMessage(
        'O formulário local foi preservado. Compare a versão atual do servidor antes de continuar.',
      )
    } else accept(remote)
    setUnknown(false)
    setCollectionsEpoch((v) => v + 1)
  }
  async function issue() {
    if (!document || !editable || busy || dirty || conflict || unknown) return
    setBusy(true)
    setMessage('')
    try {
      const value = accept(await clinicalDocuments.issue(document, []))
      setMessage(`Pedido emitido. ${documentLegalLabel(value)}.`)
      setCollectionsEpoch((v) => v + 1)
    } catch (cause) {
      try {
        const remote = await exams.read(header.patient.id, document.documentId)
        if (remote.status !== 'draft') {
          accept(remote)
          setMessage(
            `Emissão confirmada pela consulta do pedido. ${documentLegalLabel(remote)}.`,
          )
          setCollectionsEpoch((v) => v + 1)
        } else if (cause instanceof ApiError && cause.status === 409) {
          setConflict(remote)
          setConfirmIssue(false)
          setMessage(
            'A versão do pedido ou catálogo mudou. Compare com o servidor e revise antes de emitir novamente.',
          )
        } else {
          setConfirmIssue(false)
          setMessage(
            cause instanceof ApiError && cause.status === 503
              ? 'Emissão indisponível neste ambiente. Rascunho preservado, sem validade jurídica; confira o provedor de assinatura e a configuração do tipo.'
              : 'Não foi possível emitir. O pedido continua rascunho. Confira os campos antes de tentar novamente.',
          )
        }
      } catch (readError) {
        setConfirmIssue(false)
        setUnknown(true)
        setMessage(
          'Não foi possível confirmar o estado da emissão. Atualize o pedido antes de tentar novamente.',
        )
        deny(readError)
      }
    } finally {
      setBusy(false)
    }
  }
  function add(term: ProcedureTerm | null) {
    if (form.exams.length >= 30) {
      setMessage('O limite do pedido é de 30 exames.')
      return
    }
    setForm((old) => ({
      ...old,
      exams: [
        ...old.exams,
        {
          key: crypto.randomUUID(),
          term,
          description: term?.description ?? '',
          indication: '',
        },
      ],
    }))
    setErrors({})
  }
  if (header.linkBasis.scope === 'pre')
    return (
      <EmptyState
        title="Exames restritos na pré-consulta"
        description="Identificação e alertas permanecem disponíveis. Pedidos e resultados dependem do vínculo integral."
      />
    )
  if (loadError)
    return (
      <div className="space-y-5">
        <ErrorState
          title="Pedido de exames indisponível"
          nextStep="Selecione um pedido da lista ou tente carregar novamente."
          onRetry={() => setEpoch((v) => v + 1)}
        />
        <ClinicalDocumentList
          epoch={collectionsEpoch}
          selectedId={documentId}
          typeCode="exam_order"
        />
      </div>
    )
  if (!loaded || !context)
    return <LoadingState label="Conferindo pedido, catálogo e autorização…" />
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <FileSearch aria-hidden="true" className="size-5 text-primary" />
            Exames
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Pedidos com indicação clínica, recebimento de resultados e
            acompanhamento de pendências.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {during && document && (
            <Button
              variant="outline"
              onClick={() => {
                if (confirmLeavingEvolution()) router.push(toolHref('exams'))
              }}
            >
              <Plus aria-hidden="true" className="size-4" />
              Novo pedido
            </Button>
          )}
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              void refresh()
                .catch((cause) => {
                  if (!deny(cause))
                    setMessage(
                      'Não foi possível atualizar os exames. O formulário foi mantido.',
                    )
                })
                .finally(() => setBusy(false))
            }}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Atualizar exames
          </Button>
        </div>
      </div>
      {context.catalog.provider.developmentOnly && (
        <p className="rounded-xl bg-status-warning-background p-4 text-sm text-status-warning-foreground">
          Ambiente de simulação: pedidos emitidos aqui são sem validade
          jurídica. A seleção TUSS usa a tabela local disponível.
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
          aria-label="Comparação do pedido"
          className="space-y-4 rounded-2xl border border-border bg-muted p-5"
        >
          <h3 className="font-semibold">Pedido persistido para comparação</h3>
          <ClinicalDocumentEvidence document={conflict} zone={clinicTimeZone} />
          <ExamOrderSummary payload={conflict.payload} />
          <p className="text-sm">
            O formulário local está abaixo. Nenhuma alteração foi enviada sobre
            esta versão.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => {
                if (
                  !dirty ||
                  window.confirm(
                    'Substituir o formulário local pelo pedido persistido exibido?',
                  )
                )
                  accept(conflict)
              }}
            >
              Usar pedido do servidor
            </Button>
            {conflict.status === 'draft' && (
              <Button
                className="h-auto min-h-11 max-w-full whitespace-normal"
                variant="secondary"
                onClick={() => {
                  setDocument(conflict)
                  setSaved(comparison(examFormFromPayload(conflict.payload)))
                  setConflict(null)
                  setUnknown(false)
                  setMessage(
                    'Formulário local mantido. Revise e salve explicitamente contra a versão que acabou de comparar.',
                  )
                }}
              >
                Manter formulário local para revisão
              </Button>
            )}
          </div>
        </section>
      )}
      {((!document && during) || document?.status === 'draft' || conflict) && (
        <section
          aria-label="Formulário do pedido de exames"
          className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">
              Novo pedido e indicação clínica
            </h3>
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
              correspondente. O rascunho permanece consultável.
            </p>
          )}
          <label className="flex min-h-11 items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4 shrink-0 accent-primary"
              checked={form.privateVisit}
              disabled={locked}
              onChange={(e) =>
                setForm((old) => ({ ...old, privateVisit: e.target.checked }))
              }
            />
            Declaro que este pedido é particular (TUSS opcional)
          </label>
          {editable && (
            <>
              <ProcedureSearch disabled={locked} onAdd={(term) => add(term)} />
              <Button
                className="h-auto min-h-11 max-w-full whitespace-normal text-left"
                variant="outline"
                disabled={locked}
                onClick={() => add(null)}
              >
                Adicionar exame sem código TUSS
              </Button>
            </>
          )}
          <ExamOrderFields
            form={form}
            onChange={(value) => {
              setForm(value)
              setErrors({})
            }}
            disabled={locked}
            errors={errors}
          />
          {!form.exams.length && (
            <p className="text-sm text-muted-foreground">
              Selecione um exame TUSS ou descreva um exame particular. Informe
              sua indicação clínica para cada item.
            </p>
          )}
          {editable && (
            <div className="flex flex-wrap gap-3 border-t border-border pt-4">
              <Button
                variant="secondary"
                disabled={
                  locked ||
                  !context.catalog.items.some(
                    (t) => t.code === 'exam_order' && t.active,
                  )
                }
                onClick={() => void save()}
              >
                <Save aria-hidden="true" className="size-4" />
                Salvar rascunho do pedido
              </Button>
              <Button
                disabled={locked || dirty || !document}
                onClick={() => setConfirmIssue(true)}
              >
                Revisar e emitir pedido
              </Button>
            </div>
          )}
          {dirty && (
            <p className="text-xs text-muted-foreground">
              Salve antes de emitir. O formulário não salvo fica somente na
              memória desta aba e pode ser perdido ao fechar ou recarregar.
            </p>
          )}
        </section>
      )}
      {!document && !during && (
        <EmptyState
          title="Inicie um atendimento para solicitar exames"
          description="Pedidos e resultados continuam disponíveis para leitura. O início do atendimento é feito pelo prontuário e pela sua agenda clínica."
        />
      )}
      {document && document.status !== 'draft' && (
        <section
          aria-label="Conteúdo arquivado do pedido"
          className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
        >
          <h3 className="text-lg font-semibold">Pedido arquivado e imutável</h3>
          <ExamOrderSummary payload={document.payload} />
          <p className="text-sm">
            {document.examOrder?.resultReceivedAt
              ? `Primeiro resultado recebido em ${clinicalDate(document.examOrder.resultReceivedAt, clinicTimeZone)}`
              : 'Sem resultado recebido para este pedido'}
          </p>
          <ClinicalDocumentFiles
            key={document.documentId}
            document={document}
            canVoid={ownEncounter && !conflict}
            onChanged={(value) => {
              accept(value)
              setCollectionsEpoch((v) => v + 1)
            }}
            onReload={refresh}
          />
        </section>
      )}
      {unknown && !document && (
        <Button
          className="h-auto min-h-11 whitespace-normal"
          variant="outline"
          onClick={() => {
            if (
              window.confirm(
                'Confira antes os rascunhos da lista. Se o pedido já existir, abra-o em vez de criar outro. Liberar novo salvamento?',
              )
            )
              setUnknown(false)
          }}
        >
          Conferi a lista; liberar novo salvamento
        </Button>
      )}
      <ClinicalDocumentList
        epoch={collectionsEpoch}
        selectedId={document?.documentId}
        typeCode="exam_order"
      />
      <PendingExamOrders
        patientId={header.patient.id}
        zone={clinicTimeZone}
        epoch={collectionsEpoch}
        onDenied={fail}
      />
      <ExamResultsList
        epoch={collectionsEpoch}
        orderId={document?.examOrder?.id}
      />
      <ClinicalConfirmation
        open={confirmIssue}
        onOpenChange={setConfirmIssue}
        title="Conferir e emitir pedido de exames?"
        description="Confira os exames e suas indicações. A emissão arquiva um documento imutável, com o nível de assinatura disponível neste ambiente."
      >
        {document && (
          <>
            <p className="text-sm font-semibold">
              {documentLegalLabel(document)}
            </p>
            <ExamOrderSummary payload={document.payload} />
          </>
        )}
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void issue()}>
            {busy ? 'Emitindo…' : 'Confirmar emissão do pedido'}
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setConfirmIssue(false)}
          >
            Voltar ao rascunho
          </Button>
        </div>
      </ClinicalConfirmation>
    </div>
  )
}
