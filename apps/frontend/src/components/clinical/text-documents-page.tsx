'use client'
import { CopyPlus, FileText, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { selectClass } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import { confirmLeavingEvolution } from '@/lib/evolution-workspace'
import { ApiError } from '@/services/api-client'
import {
  clinicalDocuments,
  type documentTypesSchema,
} from '@/services/clinical-documents'
import { clinicalRecords } from '@/services/clinical-records'
import { professionalSchedule } from '@/services/schedule'
import {
  type DocumentContext,
  type DocumentEncounterPage,
  type TextDocument,
  type TextDocumentCode,
  textDocument,
  textDocumentCodes,
  textDocumentLabels,
  textDocuments,
} from '@/services/text-documents'
import { ClinicalDocumentList } from './clinical-document-list'
import {
  ClinicalDocumentEvidence,
  ClinicalDocumentFiles,
} from './clinical-document-view'
import { useClinicalRecord } from './clinical-record-shell'
import { ClinicalConfirmation } from './evolution-controls'
import {
  DocumentEncounterSelect,
  MoreDocumentEncounters,
  TextDocumentSummary,
} from './text-document-fields'
import { TextDocumentWorkspace } from './text-document-workspace'
import { useClinicalToolNavigation } from './tool-navigation'

export function TextDocumentsPage({
  documentId,
  typeCodeHint,
}: {
  documentId?: string
  typeCodeHint?: string
}) {
  const { header, clinicTimeZone, fail } = useClinicalRecord(),
    router = useRouter()
  const toolHref = useClinicalToolNavigation(header.patient.id)
  const hint = z
      .enum(textDocumentCodes)
      .safeParse(typeCodeHint ?? 'certificate'),
    requestedType = hint.success ? hint.data : null
  const [base, setBase] = useState<{
      catalog: z.infer<typeof documentTypesSchema>
      professionalId: string
    } | null>(null),
    [document, setDocument] = useState<TextDocument | null>(null),
    [encounters, setEncounters] = useState<DocumentEncounterPage | null>(null),
    [selected, setSelected] = useState(''),
    [context, setContext] = useState<DocumentContext | null>(null),
    [contextState, setContextState] = useState<
      'idle' | 'loading' | 'denied' | 'unavailable' | 'ready'
    >('idle'),
    [error, setError] = useState(false),
    [epoch, setEpoch] = useState(0),
    [collectionsEpoch, setCollectionsEpoch] = useState(0),
    [more, setMore] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [copyTarget, setCopyTarget] = useState(''),
    [source, setSource] = useState<TextDocument | null>(null),
    [replaceOpen, setReplaceOpen] = useState(false),
    [replaceReason, setReplaceReason] = useState(''),
    [eligibleOriginal, setEligibleOriginal] = useState<string | null>(null)
  usePanelGuard(false, busy || more)
  const generation = useRef(0),
    typeCode: TextDocumentCode =
      document?.typeCode ?? requestedType ?? 'certificate',
    normalCare =
      header.linkBasis.kind === 'care_link' && header.linkBasis.scope !== 'pre'
  const authorId = document?.authorProfessionalId,
    typeVersion = document?.typeVersion,
    originalId = document?.documentId,
    originalEncounterId = document?.encounterId,
    originalStatus = document?.status,
    professionalId = base?.professionalId
  useEffect(() => {
    void epoch
    if (header.linkBasis.scope === 'pre') return
    const version = ++generation.current
    setBase(null)
    setError(false)
    setContext(null)
    setContextState('idle')
    setMessage('')
    setMore(false)
    if (
      !requestedType ||
      (documentId && !z.uuid().safeParse(documentId).success)
    ) {
      setError(true)
      return
    }
    void Promise.all([
      clinicalDocuments.types(),
      professionalSchedule.ownProfile(),
      documentId
        ? textDocuments.read(header.patient.id, documentId)
        : Promise.resolve(null),
      normalCare
        ? textDocuments.encounters(header.patient.id)
        : Promise.resolve(null),
      clinicalRecords.header(header.patient.id),
    ])
      .then(([catalog, profile, value, page, authorized]) => {
        if (generation.current !== version) return
        if (
          authorized.linkBasis.id !== header.linkBasis.id ||
          authorized.linkBasis.kind !== header.linkBasis.kind ||
          authorized.linkBasis.scope !== header.linkBasis.scope ||
          Date.parse(authorized.linkBasis.expiresAt) <= Date.now()
        ) {
          fail(new ApiError(404, 'NOT_FOUND_OR_FORBIDDEN'))
          return
        }
        setBase({ catalog, professionalId: profile.id })
        setDocument(value)
        setEncounters(page)
        setSelected(value?.encounterId ?? '')
        setCopyTarget('')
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
    }
  }, [
    header.patient.id,
    header.linkBasis.id,
    header.linkBasis.kind,
    header.linkBasis.scope,
    normalCare,
    documentId,
    requestedType,
    epoch,
    fail,
  ])
  useEffect(() => {
    void typeVersion
    let active = true
    setContext(null)
    if (
      !base ||
      !selected ||
      !normalCare ||
      (authorId && authorId !== base.professionalId)
    ) {
      setContextState('idle')
      return
    }
    setContextState('loading')
    void textDocuments
      .context(header.patient.id, selected, typeCode)
      .then((value) => {
        if (!active) return
        if (value.signer.id !== base.professionalId) {
          fail(new ApiError(502, 'SERVICE_UNAVAILABLE'))
          return
        }
        setContext(value)
        setContextState('ready')
      })
      .catch((cause) => {
        if (!active) return
        if (cause instanceof ApiError && [401, 502].includes(cause.status))
          fail(cause)
        else
          setContextState(
            cause instanceof ApiError && [403, 404].includes(cause.status)
              ? 'denied'
              : 'unavailable',
          )
      })
    return () => {
      active = false
    }
  }, [
    base,
    selected,
    normalCare,
    header.patient.id,
    typeCode,
    authorId,
    typeVersion,
    fail,
  ])
  useEffect(() => {
    setEligibleOriginal(null)
    if (
      !originalId ||
      !originalEncounterId ||
      originalStatus === 'draft' ||
      originalStatus === 'voided' ||
      !normalCare ||
      authorId !== professionalId ||
      !encounters?.nextCursor ||
      encounters.items.some((item) => item.id === originalEncounterId) ||
      !['denied', 'unavailable'].includes(contextState)
    )
      return
    let active = true
    const controller = new AbortController()
    void (async () => {
      const eligible = await textDocuments.eligibleEncounter(
        header.patient.id,
        originalEncounterId,
        encounters,
        controller.signal,
      )
      if (active && eligible) setEligibleOriginal(originalId)
    })().catch((cause) => {
      if (!active) return
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 502].includes(cause.status)
      )
        fail(cause)
      else
        setMessage(
          'Não foi possível conferir a autorização do atendimento original. Atualize os modelos e documentos antes de tentar anular.',
        )
    })
    return () => {
      active = false
      controller.abort()
    }
  }, [
    originalId,
    originalEncounterId,
    originalStatus,
    normalCare,
    authorId,
    professionalId,
    encounters,
    contextState,
    header.patient.id,
    fail,
  ])
  async function next() {
    if (!encounters?.nextCursor || more) return
    const version = generation.current
    setMore(true)
    try {
      const page = await textDocuments.encounters(
        header.patient.id,
        encounters.nextCursor,
      )
      if (version === generation.current)
        setEncounters((old) =>
          old
            ? {
                ...page,
                items: [
                  ...old.items,
                  ...page.items.filter(
                    (i) => !old.items.some((o) => o.id === i.id),
                  ),
                ],
              }
            : old,
        )
    } catch (cause) {
      if (version !== generation.current) return
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 502].includes(cause.status)
      )
        fail(cause)
      else
        setMessage(
          'Não foi possível carregar outros atendimentos. Tente atualizar os modelos e documentos.',
        )
    } finally {
      if (version === generation.current) setMore(false)
    }
  }
  function saved(value: TextDocument, created = false) {
    setDocument(value)
    setSelected(value.encounterId)
    setCollectionsEpoch((v) => v + 1)
    if (created)
      router.replace(
        toolHref('documents', {
          documentId: value.documentId,
          typeCode: value.typeCode,
        }),
      )
  }
  async function copy() {
    if (!document || !copyTarget || !base || busy || !normalCare) return
    setBusy(true)
    setMessage('')
    try {
      const target = await textDocuments.context(
        header.patient.id,
        copyTarget,
        document.typeCode,
      )
      if (target.signer.id !== base.professionalId)
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      const value = textDocument(
        await clinicalDocuments.reuse(header.patient.id, copyTarget, document),
      )
      saved(value, true)
    } catch (cause) {
      if (cause instanceof ApiError && [401, 502].includes(cause.status))
        fail(cause)
      else
        setMessage(
          'Não foi possível confirmar a cópia. Confira a lista antes de repetir; o original permanece preservado.',
        )
    } finally {
      setBusy(false)
    }
  }
  async function reviewSource() {
    if (!document?.copiedFromDocumentId || !base || busy) return
    setBusy(true)
    setMessage('')
    try {
      const original = await textDocuments.read(
        header.patient.id,
        document.copiedFromDocumentId,
      )
      if (
        original.authorProfessionalId !== base.professionalId ||
        original.typeCode !== document.typeCode ||
        original.status === 'draft' ||
        original.status === 'voided'
      ) {
        setMessage(
          'O original pertence a outro autor ou já não admite anulação. A cópia não altera o documento anterior.',
        )
        return
      }
      if (
        !encounters ||
        !(await textDocuments.eligibleEncounter(
          header.patient.id,
          original.encounterId,
          encounters,
        ))
      ) {
        setMessage('O atendimento original não autoriza esta correção.')
        return
      }
      setSource(original)
      setReplaceOpen(true)
    } catch {
      setMessage(
        'O original permanece preservado. Não foi possível conferir a permissão para anulá-lo como correção.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function replace() {
    if (!source || !document || busy || !replaceReason.trim()) {
      setMessage('Informe a justificativa da correção.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      await clinicalDocuments.void(source, replaceReason, document.documentId)
      setReplaceOpen(false)
      setSource(null)
      setReplaceReason('')
      setCollectionsEpoch((v) => v + 1)
      setMessage(
        'Original anulado com a nova emissão vinculada como substituta. Os dois documentos e seus arquivos foram preservados.',
      )
    } catch {
      try {
        const original = await textDocuments.read(
          header.patient.id,
          source.documentId,
        )
        if (
          original.status === 'voided' &&
          original.voidEvent?.replacementDocumentId === document.documentId
        ) {
          setReplaceOpen(false)
          setSource(null)
          setReplaceReason('')
          setCollectionsEpoch((v) => v + 1)
          setMessage(
            'Correção confirmada pela consulta do original; os dois documentos foram preservados.',
          )
          return
        }
      } catch {}
      setMessage(
        'Não foi possível confirmar a anulação do original. A justificativa foi mantida; consulte o original antes de repetir.',
      )
    } finally {
      setBusy(false)
    }
  }
  if (header.linkBasis.scope === 'pre')
    return (
      <EmptyState
        title="Documentos restritos na pré-consulta"
        description="Identificação e alertas permanecem disponíveis. Documentos e emissão dependem do vínculo integral."
      />
    )
  if (error)
    return (
      <div className="space-y-4">
        <ErrorState
          title="Documentos indisponíveis"
          nextStep="Tente novamente ou retorne à seleção de documento."
          onRetry={() => setEpoch((v) => v + 1)}
        />
        <Link
          href={toolHref('documents')}
          className={buttonVariants({ variant: 'outline' })}
        >
          Voltar à seleção de documento
        </Link>
      </div>
    )
  if (!base)
    return (
      <LoadingState label="Conferindo documentos, modelos e autorização…" />
    )
  const currentContext =
    context &&
    context.encounter.id === selected &&
    context.type.code === typeCode &&
    (!document || context.encounter.id === document.encounterId)
      ? context
      : null
  const canWrite =
    !!document &&
    normalCare &&
    document.authorProfessionalId === base.professionalId &&
    (!!currentContext ||
      !!encounters?.items.some((item) => item.id === document.encounterId) ||
      eligibleOriginal === document.documentId)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <FileText aria-hidden="true" className="size-5 text-primary" />
            Documentos clínicos
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Atestados, declarações de comparecimento, relatórios e
            encaminhamentos.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {normalCare && document && (
            <Button
              variant="outline"
              onClick={() => {
                if (confirmLeavingEvolution())
                  router.push(toolHref('documents', { typeCode }))
              }}
            >
              Novo documento
            </Button>
          )}
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setEpoch((v) => v + 1)
              setCollectionsEpoch((v) => v + 1)
            }}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Atualizar modelos e documentos
          </Button>
        </div>
      </div>
      {base.catalog.provider.developmentOnly && (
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
      <div className="grid min-w-0 gap-2 rounded-2xl border border-border bg-card p-5">
        <Label htmlFor="clinical-text-type">Tipo de documento</Label>
        <select
          id="clinical-text-type"
          className={`${selectClass} max-w-full`}
          value={typeCode}
          disabled={busy}
          onChange={(e) => {
            if (confirmLeavingEvolution())
              router.push(toolHref('documents', { typeCode: e.target.value }))
          }}
        >
          {textDocumentCodes.map((code) => (
            <option key={code} value={code}>
              {base.catalog.items.find((t) => t.code === code)?.label ??
                textDocumentLabels[code]}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          O modelo e o nível de assinatura são definidos pelo catálogo da
          clínica.
        </p>
      </div>
      {document && (
        <>
          <ClinicalDocumentEvidence document={document} zone={clinicTimeZone} />
          <p className="text-xs text-muted-foreground">
            Versão do conteúdo: {document.version} · Versão do catálogo:{' '}
            {document.typeVersion}
          </p>
          {document.copiedFromDocumentId && (
            <Link
              href={toolHref('documents', {
                documentId: document.copiedFromDocumentId,
                typeCode: document.typeCode,
              })}
              className={buttonVariants({ variant: 'outline' })}
            >
              Consultar documento original da cópia
            </Link>
          )}
        </>
      )}
      {!document && normalCare && (
        <section
          aria-label="Seleção de atendimento para documento"
          className="space-y-4 rounded-2xl border border-border bg-card p-5"
        >
          <h3 className="text-lg font-semibold">
            Escolha o atendimento próprio
          </h3>
          <p className="text-sm text-muted-foreground">
            Documentos podem ser emitidos durante ou após o atendimento,
            enquanto a autorização da própria consulta estiver vigente.
          </p>
          {encounters?.items.length ? (
            <DocumentEncounterSelect
              items={encounters.items}
              selected={selected}
              onChange={(id) => {
                if (confirmLeavingEvolution()) setSelected(id)
              }}
              zone={clinicTimeZone}
            />
          ) : (
            <EmptyState
              title="Nenhum atendimento próprio elegível"
              description="Inicie o atendimento pela agenda clínica ou confira a autorização de uma consulta concluída. Nenhum rascunho foi criado."
            />
          )}
          <MoreDocumentEncounters
            more={!!encounters?.nextCursor}
            busy={more}
            onMore={() => void next()}
          />
        </section>
      )}
      {contextState === 'loading' && (
        <LoadingState label="Carregando modelo e autorização do atendimento…" />
      )}
      {(contextState === 'denied' || contextState === 'unavailable') && (
        <ErrorState
          title={
            contextState === 'denied'
              ? 'Emissão indisponível para este atendimento'
              : 'Modelo indisponível neste ambiente'
          }
          nextStep="O documento persistido foi preservado. Confira atendimento, autoria e configuração do modelo; depois atualize os modelos e documentos."
          onRetry={() => setEpoch((v) => v + 1)}
        />
      )}
      {currentContext && (!document || document.status === 'draft') && (
        <TextDocumentWorkspace
          key={
            document?.documentId ??
            `new:${currentContext.encounter.id}:${typeCode}`
          }
          context={currentContext}
          document={document}
          onSaved={saved}
          onRefresh={() => {
            setEpoch((v) => v + 1)
            setCollectionsEpoch((v) => v + 1)
          }}
        />
      )}
      {document &&
        (document.status !== 'draft' ||
          (!currentContext && contextState !== 'loading')) && (
          <section
            aria-label="Conteúdo arquivado do documento"
            className="space-y-5 rounded-2xl border border-border bg-card p-5"
          >
            <h3 className="text-lg font-semibold">
              {document.status === 'draft'
                ? 'Rascunho em consulta'
                : 'Documento arquivado e imutável'}
            </h3>
            <TextDocumentSummary
              payload={document.payload}
              zone={clinicTimeZone}
            />
            {document.status !== 'draft' && (
              <ClinicalDocumentFiles
                key={document.documentId}
                document={document}
                canVoid={canWrite}
                onChanged={(value) => saved(textDocument(value))}
                onReload={async () => {
                  if (document)
                    saved(
                      await textDocuments.read(
                        header.patient.id,
                        document.documentId,
                      ),
                    )
                }}
              />
            )}
          </section>
        )}
      {document &&
        document.status !== 'draft' &&
        document.status !== 'voided' &&
        normalCare &&
        !!encounters?.items.length && (
          <section
            aria-label="Criar nova versão do documento"
            className="space-y-4 rounded-2xl border border-border bg-card p-5"
          >
            <h3 className="text-lg font-semibold">
              Novo rascunho a partir deste documento
            </h3>
            <p className="text-sm text-muted-foreground">
              O original permanece preservado. Revise o novo texto e emita antes
              de confirmar eventual anulação do anterior.
            </p>
            <DocumentEncounterSelect
              id="document-copy-encounter"
              label="Atendimento para o novo rascunho"
              items={encounters.items}
              selected={copyTarget}
              onChange={setCopyTarget}
              zone={clinicTimeZone}
              disabled={busy}
            />
            <MoreDocumentEncounters
              more={!!encounters.nextCursor}
              busy={more}
              onMore={() => void next()}
            />
            <Button
              className="h-auto min-h-11 max-w-full whitespace-normal"
              variant="outline"
              disabled={busy || !copyTarget}
              onClick={() => void copy()}
            >
              <CopyPlus aria-hidden="true" className="size-4" />
              Criar cópia como novo rascunho
            </Button>
          </section>
        )}
      {canWrite &&
        document?.copiedFromDocumentId &&
        document.status !== 'draft' &&
        document.status !== 'voided' && (
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            variant="outline"
            disabled={busy}
            onClick={() => void reviewSource()}
          >
            Conferir original para correção
          </Button>
        )}
      {!normalCare && (
        <p className="text-sm text-muted-foreground">
          Consulta de documentos autorizados. Emissão e anulação exigem autoria
          e vínculo da própria consulta.
        </p>
      )}
      <ClinicalDocumentList
        epoch={collectionsEpoch}
        selectedId={document?.documentId}
        typeCode={typeCode}
      />
      <ClinicalConfirmation
        open={replaceOpen}
        onOpenChange={setReplaceOpen}
        title="Anular original e vincular nova emissão?"
        description="A nova emissão já está arquivada. O original será anulado com justificativa e referência à substituta, preservando ambos os arquivos e históricos."
      >
        <div className="grid gap-2">
          <Label htmlFor="text-replacement-reason">
            Justificativa da correção (obrigatória)
          </Label>
          <Textarea
            id="text-replacement-reason"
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
          <Button disabled={busy} onClick={() => void replace()}>
            Confirmar correção do original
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
