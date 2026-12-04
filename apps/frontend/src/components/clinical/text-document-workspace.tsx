'use client'
import { Eye, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import {
  attachClinicalForm,
  readClinicalFormBuffer,
  writeClinicalFormBuffer,
} from '@/lib/evolution-workspace'
import { ApiError } from '@/services/api-client'
import {
  type ClinicalDocument,
  clinicalDocuments,
  documentLegalLabel,
} from '@/services/clinical-documents'
import {
  buildTextPayload,
  type DocumentContext,
  emptyTextForm,
  type TextDocument,
  type TextForm,
  textDocument,
  textDocuments,
  textFormFromPayload,
  textFormSchema,
} from '@/services/text-documents'
import { useClinicalRecord } from './clinical-record-shell'
import { ClinicalConfirmation } from './evolution-controls'
import {
  DocumentContextSummary,
  TextDocumentFields,
  TextDocumentSummary,
} from './text-document-fields'

const comparison = (form: TextForm) => JSON.stringify(form)
export function TextDocumentWorkspace({
  context,
  document: initialDocument,
  onSaved,
  onRefresh,
}: {
  context: DocumentContext
  document: TextDocument | null
  onSaved: (value: TextDocument, created: boolean) => void
  onRefresh: () => void
}) {
  const { user } = useAuth(),
    { header, clinicTimeZone, fail } = useClinicalRecord()
  const key = `text-document:${user?.id}:${header.patient.id}:${initialDocument?.documentId ?? `new:${context.encounter.id}:${context.type.code}`}`
  const [initial] = useState(() => {
    const server = initialDocument
        ? textFormFromPayload(initialDocument.payload, clinicTimeZone)
        : emptyTextForm(),
      cache = textFormSchema.safeParse(readClinicalFormBuffer(key)),
      recovered = cache.success && comparison(cache.data) !== comparison(server)
    return {
      server,
      form: recovered && cache.success ? cache.data : server,
      recovered,
    }
  })
  const [document, setDocument] = useState(initialDocument),
    [form, setForm] = useState(initial.form),
    [saved, setSaved] = useState(comparison(initial.server)),
    [conflict, setConflict] = useState<TextDocument | null>(
      initial.recovered ? initialDocument : null,
    ),
    [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false),
    [message, setMessage] = useState(
      initial.recovered
        ? 'Há um documento não sincronizado nesta aba. Confira a versão persistida antes de continuar.'
        : '',
    ),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [preview, setPreview] = useState(false),
    [confirmIssue, setConfirmIssue] = useState(false)
  usePanelGuard(false, busy)
  const dirty = comparison(form) !== saved,
    locked = busy || !!conflict || unknown,
    catalogChanged = !!document && document.typeVersion !== context.type.version
  useEffect(() => attachClinicalForm(key), [key])
  useEffect(() => {
    if (user) writeClinicalFormBuffer(key, user.id, dirty ? form : undefined)
  }, [user, key, dirty, form])
  function denied(cause: unknown) {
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
    const parsed = textDocument(value),
      next = textFormFromPayload(parsed.payload, clinicTimeZone)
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
    if (locked) return
    const payload = buildTextPayload(
      form,
      context.type.templateVersion,
      clinicTimeZone,
    )
    if (!payload.success) {
      const fields: Record<string, string> = {}
      for (const issue of payload.error.issues)
        fields[issue.path[0] === 'body' ? 'body' : 'period'] =
          issue.path[0] === 'body'
            ? 'Confira o conteúdo e o limite de caracteres.'
            : 'Informe início e fim válidos, com fim posterior ao início, no fuso da clínica.'
      setErrors(fields)
      setMessage(
        'Confira os campos indicados. O texto e o período foram mantidos.',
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
            context.encounter.id,
            context.type.code,
            payload.data,
          )
      const value = accept(result)
      onSaved(value, !document)
      setMessage('Rascunho salvo. Ainda sem validade jurídica.')
    } catch (cause) {
      if (denied(cause)) return
      if (cause instanceof ApiError && cause.status === 409 && document) {
        try {
          setConflict(
            await textDocuments.read(header.patient.id, document.documentId),
          )
        } catch (readError) {
          if (denied(readError)) return
        }
        setMessage(
          'Outra versão foi gravada ou a configuração mudou. Compare o servidor com seu formulário antes de escolher como continuar.',
        )
      } else {
        setUnknown(
          !(cause instanceof ApiError) ||
            cause.status === 0 ||
            cause.status >= 500,
        )
        setMessage(
          cause instanceof ApiError && cause.status === 400
            ? 'Revise o conteúdo, o período e a versão do modelo. O formulário foi mantido.'
            : 'Não foi possível confirmar o salvamento. Confira a lista de rascunhos antes de repetir; o formulário permanece nesta aba.',
        )
      }
    } finally {
      setBusy(false)
    }
  }
  async function issue() {
    if (!document || locked || dirty || catalogChanged || !form.body.trim())
      return
    setBusy(true)
    setMessage('')
    try {
      const value = accept(await clinicalDocuments.issue(document, []))
      onSaved(value, false)
      setMessage(`Documento emitido. ${documentLegalLabel(value)}.`)
    } catch (cause) {
      try {
        const remote = await textDocuments.read(
          header.patient.id,
          document.documentId,
        )
        if (remote.status !== 'draft') {
          const value = accept(remote)
          onSaved(value, false)
          setMessage(
            `Emissão confirmada pela consulta do documento. ${documentLegalLabel(remote)}.`,
          )
        } else if (cause instanceof ApiError && cause.status === 409) {
          setConflict(remote)
          setConfirmIssue(false)
          setMessage(
            'O documento ou a configuração mudou. Compare a versão persistida e atualize o modelo antes de emitir.',
          )
        } else {
          setConfirmIssue(false)
          setMessage(
            cause instanceof ApiError && cause.status === 503
              ? 'Emissão indisponível neste ambiente. Rascunho preservado, sem validade jurídica; confira o provedor de assinatura e a configuração do tipo.'
              : 'Não foi possível emitir. O rascunho permanece arquivado; atualize o modelo para conferir campos e permissão antes de tentar novamente.',
          )
        }
      } catch (readError) {
        setConfirmIssue(false)
        setUnknown(true)
        setMessage(
          'Não foi possível confirmar a emissão. Consulte o documento antes de tentar novamente.',
        )
        denied(readError)
      }
    } finally {
      setBusy(false)
    }
  }
  const previewPayload = buildTextPayload(
    form,
    context.type.templateVersion,
    clinicTimeZone,
  )
  return (
    <section
      aria-label="Editor do documento clínico"
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">
          Conteúdo de {context.type.label.toLocaleLowerCase('pt-BR')}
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
      <DocumentContextSummary context={context} zone={clinicTimeZone} />
      {catalogChanged && (
        <p role="alert" className="text-sm text-status-warning-foreground">
          A versão do catálogo difere do rascunho. Revise o modelo e salve
          explicitamente antes de emitir.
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
      {conflict && (
        <section
          aria-label="Comparação do documento"
          className="space-y-4 rounded-xl border border-border bg-muted p-4"
        >
          <h4 className="font-semibold">Conteúdo persistido para comparação</h4>
          <p className="text-xs">
            Versão {conflict.version} · {documentLegalLabel(conflict)}
          </p>
          <TextDocumentSummary
            payload={conflict.payload}
            zone={clinicTimeZone}
          />
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => {
                if (
                  !dirty ||
                  window.confirm(
                    'Substituir o formulário local pelo conteúdo persistido exibido?',
                  )
                ) {
                  const value = accept(conflict)
                  onSaved(value, false)
                }
              }}
            >
              Usar documento do servidor
            </Button>
            {conflict.status === 'draft' && (
              <Button
                className="h-auto min-h-11 max-w-full whitespace-normal"
                variant="secondary"
                onClick={() => {
                  setDocument(conflict)
                  setSaved(
                    comparison(
                      textFormFromPayload(conflict.payload, clinicTimeZone),
                    ),
                  )
                  setConflict(null)
                  setUnknown(false)
                  setMessage(
                    'Formulário local mantido. Revise e salve explicitamente contra a versão comparada.',
                  )
                }}
              >
                Manter formulário local para revisão
              </Button>
            )}
          </div>
        </section>
      )}
      <TextDocumentFields
        form={form}
        onChange={(value) => {
          setForm(value)
          setErrors({})
        }}
        disabled={locked}
        errors={errors}
        zone={clinicTimeZone}
      />
      <div className="flex flex-wrap gap-3 border-t border-border pt-4">
        <Button
          variant="secondary"
          disabled={locked}
          onClick={() => void save()}
        >
          <Save aria-hidden="true" className="size-4" />
          Salvar rascunho do documento
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => setPreview(true)}
        >
          <Eye aria-hidden="true" className="size-4" />
          Prévia do conteúdo
        </Button>
        <Button
          disabled={
            locked || dirty || !document || !form.body.trim() || catalogChanged
          }
          onClick={() => setConfirmIssue(true)}
        >
          Revisar e emitir documento
        </Button>
      </div>
      {dirty && (
        <p className="text-xs text-muted-foreground">
          Salve antes de emitir. Texto não salvo fica somente na memória desta
          aba e pode ser perdido ao fechar ou recarregar.
        </p>
      )}
      {unknown && (
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={onRefresh}>
            Conferir documento e lista
          </Button>
          {!document && (
            <Button
              className="h-auto min-h-11 whitespace-normal"
              variant="outline"
              onClick={() => {
                if (
                  window.confirm(
                    'Confira antes os rascunhos da lista. Se o documento já existir, abra-o em vez de criar outro. Liberar novo salvamento?',
                  )
                )
                  setUnknown(false)
              }}
            >
              Conferi a lista; liberar novo salvamento
            </Button>
          )}
        </div>
      )}
      <ClinicalConfirmation
        open={preview}
        onOpenChange={setPreview}
        title="Prévia do conteúdo do documento"
        description="Rascunho sem validade jurídica. Confira identificação, atendimento, texto e período antes de salvar ou emitir."
      >
        <DocumentContextSummary context={context} zone={clinicTimeZone} />
        {previewPayload.success ? (
          <TextDocumentSummary
            payload={previewPayload.data}
            zone={clinicTimeZone}
          />
        ) : (
          <p role="alert" className="text-sm text-destructive">
            Corrija o texto ou o período para conferir a prévia completa. Os
            campos foram mantidos.
          </p>
        )}
        <Button variant="outline" onClick={() => setPreview(false)}>
          Fechar prévia do conteúdo
        </Button>
      </ClinicalConfirmation>
      <ClinicalConfirmation
        open={confirmIssue}
        onOpenChange={setConfirmIssue}
        title="Confirmar emissão do documento?"
        description="A emissão arquiva o texto e o período como documento imutável. Confira o nível de assinatura disponível neste ambiente."
      >
        <p className="text-sm font-semibold">
          {document
            ? documentLegalLabel(document)
            : 'Rascunho sem validade jurídica'}
        </p>
        <DocumentContextSummary context={context} zone={clinicTimeZone} />
        {document && (
          <TextDocumentSummary
            payload={document.payload}
            zone={clinicTimeZone}
          />
        )}
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void issue()}>
            {busy ? 'Emitindo…' : 'Confirmar emissão'}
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
    </section>
  )
}
