'use client'

import { Archive, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { TextField } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { usePanelFormGuard } from '@/components/workspaces/panel-guard'
import { PanelHeading } from '@/components/workspaces/panel-heading'
import { ApiError } from '@/services/api-client'
import {
  type HistoryUploadPolicy,
  historyMetadataSchema,
  type ImportedHistoryReceipt,
  importedHistory,
  validateHistoryFile,
} from '@/services/imported-history'
export function HistoryEntryPage() {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.some((role) => role === 'admin' || role === 'manager'))
    return <ForbiddenState />
  return <Entry key={user.id} />
}
function Entry() {
  const [policy, setPolicy] = useState<HistoryUploadPolicy | null>(null),
    [policyError, setPolicyError] = useState(false),
    [reload, setReload] = useState(0),
    [cpf, setCpf] = useState(''),
    [patient, setPatient] = useState<{
      patientId: string
      fullName: string
    } | null>(null),
    [origin, setOrigin] = useState(''),
    [date, setDate] = useState(''),
    [author, setAuthor] = useState(''),
    [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}),
    [receipt, setReceipt] = useState<ImportedHistoryReceipt | null>(null),
    [unknown, setUnknown] = useState(false),
    [fileKey, setFileKey] = useState(0)
  usePanelFormGuard(
    {
      cpf,
      origin,
      date,
      author,
      file: file && {
        name: file.name,
        size: file.size,
        lastModified: file.lastModified,
      },
    },
    receipt,
    busy,
  )
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload revalida política antes de permitir novo envio.
  useEffect(() => {
    let active = true
    setPolicy(null)
    setPolicyError(false)
    importedHistory
      .policy()
      .then((value) => {
        if (active) setPolicy(value)
      })
      .catch(() => {
        if (active) setPolicyError(true)
      })
    return () => {
      active = false
    }
  }, [reload])
  async function identify() {
    if (busy || unknown) return
    setBusy(true)
    setError('')
    setPatient(null)
    setFile(null)
    setFileKey((n) => n + 1)
    setOrigin('')
    setDate('')
    setAuthor('')
    setFieldErrors({})
    try {
      setPatient(await importedHistory.candidate(cpf))
    } catch {
      setError(
        'Paciente não encontrado ou identificação não autorizada. Confira o CPF completo.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function submit() {
    if (!policy || !patient || busy || unknown) return
    const data = historyMetadataSchema.safeParse({
        origin,
        originalDate: date || undefined,
        originalAuthor: author || undefined,
      }),
      fileError = validateHistoryFile(file, policy),
      errors: Record<string, string> = {}
    if (!data.success)
      for (const issue of data.error.issues)
        errors[String(issue.path[0])] =
          'Confira este campo e o limite de caracteres.'
    if (fileError) errors.file = fileError
    setFieldErrors(errors)
    if (!data.success || fileError || !file) return
    setBusy(true)
    setError('')
    try {
      const value = await importedHistory.create(
        patient.patientId,
        data.data,
        file,
      )
      setReceipt(value)
      setFile(null)
      setFileKey((n) => n + 1)
    } catch (cause) {
      setUnknown(
        !(cause instanceof ApiError) ||
          cause.status === 0 ||
          cause.status >= 500,
      )
      setError(
        cause instanceof ApiError && cause.status === 422
          ? 'Arquivo recusado: confira tipo real, extensão, tamanho e integridade. Nenhum novo histórico foi confirmado.'
          : cause instanceof ApiError && [403, 404].includes(cause.status)
            ? 'Envio não autorizado. Confira sua sessão e a identificação do paciente.'
            : 'Não foi possível confirmar o envio. Preserve os metadados e confira com a equipe antes de repetir, para evitar registros duplicados.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <header className="space-y-2">
        <PanelHeading className="flex items-center gap-3 font-heading text-2xl font-semibold">
          <Archive
            aria-hidden="true"
            className="size-7 shrink-0 text-primary"
          />
          Importar histórico
        </PanelHeading>
        <p className="text-sm leading-6 text-muted-foreground">
          Registre um documento legado identificado pela origem. O conteúdo será
          conferido pela equipe clínica, preservando o original.
        </p>
      </header>
      {policyError ? (
        <ErrorState
          title="Política de importação indisponível"
          nextStep="O envio fica bloqueado até conferir as regras de entrada cega. Tente novamente."
          onRetry={() => setReload((n) => n + 1)}
        />
      ) : !policy ? (
        <LoadingState label="Conferindo regras de entrada cega…" />
      ) : receipt ? (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <SuccessNotice
            title="Histórico recebido"
            description="O arquivo foi registrado para conferência clínica. Não equivale a uma evolução assinada."
          />
          <dl className="space-y-2 wrap-anywhere text-sm">
            <div>
              <dt className="font-semibold">Protocolo</dt>
              <dd className="break-all">{receipt.id}</dd>
            </div>
            <div>
              <dt className="font-semibold">Origem</dt>
              <dd>{receipt.origin}</dd>
            </div>
            <div>
              <dt className="font-semibold">Registrado em</dt>
              <dd>{new Date(receipt.importedAt).toLocaleString('pt-BR')}</dd>
            </div>
            <div>
              <dt className="font-semibold">Responsável pela entrada</dt>
              <dd className="break-all">{receipt.importedBy}</dd>
            </div>
          </dl>
          <p className="text-sm text-muted-foreground">
            O protocolo confirma o recebimento. Este perfil não permite abrir ou
            baixar conteúdo clínico armazenado.
          </p>
          <Button
            onClick={() => {
              setReceipt(null)
              setOrigin('')
              setDate('')
              setAuthor('')
              setPatient(null)
              setCpf('')
              setUnknown(false)
            }}
          >
            Preparar outro registro
          </Button>
        </section>
      ) : (
        <>
          <div className="rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">
            Entrada cega: envie metadados e arquivo, sem prévia ou download.
            PDF, JPG ou PNG · até{' '}
            {Math.round((policy.maxBytes / 1024 / 1024) * 100) / 100} MB · um
            arquivo por envio. O servidor confere conteúdo real e segurança.
          </div>
          <form
            className="space-y-4 rounded-2xl border border-border bg-card p-5"
            onSubmit={(event) => {
              event.preventDefault()
              void identify()
            }}
          >
            <TextField
              id="history-cpf"
              label="CPF completo do paciente"
              autoComplete="off"
              maxLength={14}
              value={cpf}
              disabled={busy || unknown}
              onChange={(event) => {
                setCpf(event.target.value)
                setPatient(null)
                setFile(null)
                setFileKey((n) => n + 1)
                setOrigin('')
                setDate('')
                setAuthor('')
                setFieldErrors({})
              }}
            />
            <Button
              type="submit"
              variant="outline"
              disabled={busy || unknown || !cpf.trim()}
            >
              Identificar paciente
            </Button>
          </form>
          {!patient ? (
            <EmptyState
              title="Identifique o paciente"
              description="Confira a pessoa antes de registrar o histórico legado."
            />
          ) : (
            <form
              className="space-y-5 rounded-2xl border border-border bg-card p-5"
              onSubmit={(event) => {
                event.preventDefault()
                void submit()
              }}
            >
              <h2 className="text-lg font-semibold">{patient.fullName}</h2>
              <TextField
                id="history-origin"
                label="Origem do histórico (obrigatória)"
                value={origin}
                maxLength={200}
                error={fieldErrors.origin}
                disabled={busy || unknown}
                onChange={(event) => setOrigin(event.target.value)}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  id="history-date"
                  label="Data original (se conhecida)"
                  type="date"
                  value={date}
                  error={fieldErrors.originalDate}
                  disabled={busy || unknown}
                  onChange={(event) => setDate(event.target.value)}
                />
                <TextField
                  id="history-author"
                  label="Autor original (se conhecido)"
                  value={author}
                  maxLength={200}
                  error={fieldErrors.originalAuthor}
                  disabled={busy || unknown}
                  onChange={(event) => setAuthor(event.target.value)}
                />
              </div>
              <TextField
                key={fileKey}
                id="history-file"
                label="Arquivo do histórico (obrigatório)"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                error={fieldErrors.file}
                disabled={busy || unknown}
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null)
                  setFieldErrors({ ...fieldErrors, file: '' })
                }}
              />
              {busy && (
                <div role="status" className="space-y-2 text-sm">
                  <progress
                    className="w-full"
                    aria-label="Enviando histórico"
                  />
                  Enviando e conferindo arquivo…
                </div>
              )}
              <Button
                type="submit"
                disabled={busy || unknown}
                className="h-auto min-h-11 max-w-full whitespace-normal"
              >
                <Upload aria-hidden="true" className="size-4" />
                {busy ? 'Registrando…' : 'Registrar histórico importado'}
              </Button>
            </form>
          )}
          {unknown && (
            <p role="alert" className="text-sm text-status-warning-foreground">
              Resultado não confirmado. O sistema não repete o envio
              automaticamente; peça à equipe clínica para conferir antes de
              enviar novamente.
            </p>
          )}
        </>
      )}
      {error && (
        <ErrorState title="Histórico não confirmado" nextStep={error} />
      )}
    </div>
  )
}
