'use client'
import { Upload } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { selectClass } from '@/components/ui/select'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import {
  clinicalUploadAccept,
  clinicalUploadFormatsLabel,
  validateClinicalUploadFile,
} from '@/lib/clinical-upload'
import { ApiError } from '@/services/api-client'
import {
  type ExamUploadContext,
  type ExamUploadReceipt,
  examUploadMetadata,
  examUploads,
  type UploadOrderPage,
} from '@/services/exam-uploads'
export function UploadEditor({
  subject,
  audience,
  policy,
  zone,
  hintDocumentId,
  onLockedChange,
  onDenied,
}: {
  subject: { patientId: string; fullName: string }
  audience: 'patient' | 'reception'
  policy: ExamUploadContext
  zone: string
  hintDocumentId: string
  onLockedChange: (locked: boolean) => void
  onDenied: (cause: unknown) => void
}) {
  const [origin, setOrigin] = useState<'external' | 'ordered'>(
      hintDocumentId ? 'ordered' : 'external',
    ),
    [documentId, setDocumentId] = useState(hintDocumentId),
    [orders, setOrders] = useState<UploadOrderPage | null>(null),
    [ordersError, setOrdersError] = useState(false),
    [reload, setReload] = useState(0),
    [more, setMore] = useState(false),
    [selectedId, setSelectedId] = useState(''),
    [file, setFile] = useState<File | null>(null),
    [fileKey, setFileKey] = useState(0),
    [busy, setBusy] = useState(false),
    [unknown, setUnknown] = useState(false),
    [error, setError] = useState(''),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [receipt, setReceipt] = useState<ExamUploadReceipt | null>(null),
    seenCursors = useRef(new Set<string>())
  usePanelGuard(!receipt && (!!file || unknown), busy)
  const patientId = subject.patientId,
    selected = orders?.items.find((item) => item.id === selectedId),
    locked = busy || unknown
  useEffect(() => {
    onLockedChange(locked)
    return () => onLockedChange(false)
  }, [locked, onLockedChange])
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload reconsulta a página inicial e remove seleção/arquivo anteriores.
  useEffect(() => {
    if (origin !== 'ordered') return
    const controller = new AbortController()
    setOrders(null)
    setOrdersError(false)
    setSelectedId('')
    setFile(null)
    setFileKey((n) => n + 1)
    seenCursors.current.clear()
    examUploads
      .orders(patientId, documentId || undefined, undefined, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setOrders(value)
          if (documentId)
            setSelectedId(
              value.items.find((item) => item.documentId === documentId)?.id ??
                '',
            )
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          if (
            cause instanceof ApiError &&
            [401, 403, 404, 409, 502].includes(cause.status)
          )
            onDenied(cause)
          else setOrdersError(true)
        }
      })
    return () => controller.abort()
  }, [patientId, origin, documentId, reload, onDenied])
  function clearFile() {
    setFile(null)
    setFileKey((n) => n + 1)
    setErrors({})
    setError('')
  }
  async function next() {
    if (!orders?.nextCursor || more || locked) return
    const cursor = orders.nextCursor
    if (seenCursors.current.has(cursor)) {
      setOrdersError(true)
      setOrders(null)
      return
    }
    seenCursors.current.add(cursor)
    setMore(true)
    clearFile()
    setSelectedId('')
    try {
      setOrders(
        await examUploads.orders(patientId, documentId || undefined, cursor),
      )
    } catch (cause) {
      setOrders(null)
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 409, 502].includes(cause.status)
      )
        onDenied(cause)
      else setOrdersError(true)
    } finally {
      setMore(false)
    }
  }
  async function submit() {
    if (locked) return
    const metadata = examUploadMetadata.safeParse({
        patientId,
        origin,
        orderId: origin === 'ordered' ? selected?.id : undefined,
      }),
      fileError = validateClinicalUploadFile(file, policy),
      validation: Record<string, string> = {}
    if (!metadata.success)
      validation.orderId = 'Escolha um pedido disponível para esta pessoa.'
    if (fileError) validation.file = fileError
    setErrors(validation)
    setError('')
    if (!metadata.success || fileError || !file) return
    setBusy(true)
    try {
      setReceipt(await examUploads.create(metadata.data, file))
      setFile(null)
      setFileKey((n) => n + 1)
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        ([401, 403, 404].includes(cause.status) ||
          cause.code === 'CONSENT_REQUIRED')
      ) {
        onDenied(cause)
        return
      }
      setUnknown(
        !(cause instanceof ApiError) ||
          cause.status === 0 ||
          cause.status >= 500,
      )
      setError(
        cause instanceof ApiError && cause.status === 422
          ? 'Arquivo recusado. Confira tipo real, extensão, tamanho e integridade; o resultado não foi confirmado.'
          : 'Não foi possível confirmar o recebimento. Confira com a clínica antes de repetir para evitar envio duplicado.',
      )
    } finally {
      setBusy(false)
    }
  }
  if (receipt)
    return (
      <section className="space-y-5 rounded-2xl border border-border bg-card p-5">
        <SuccessNotice
          title="Resultado recebido"
          description={
            receipt.orderId
              ? 'Recebimento registrado; o aviso ao solicitante foi encaminhado para processamento.'
              : 'Resultado de origem externa registrado no histórico geral, disponível à equipe com acesso autorizado.'
          }
        />
        <h2 className="text-lg font-semibold">{subject.fullName}</h2>
        <dl className="space-y-3 wrap-anywhere text-sm">
          <div>
            <dt className="font-semibold">Protocolo de envio</dt>
            <dd>{receipt.resultId}</dd>
          </div>
          <div>
            <dt className="font-semibold">Origem</dt>
            <dd>
              {receipt.origin === 'external'
                ? 'Exame externo'
                : 'Pedido da clínica'}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Recebido em</dt>
            <dd>
              {new Date(receipt.receivedAt).toLocaleString('pt-BR', {
                timeZone: zone,
              })}
            </dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">
          O envio não libera o arquivo automaticamente no portal. A equipe
          precisa disponibilizá-lo para consulta.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => {
              setReceipt(null)
              setOrigin('external')
              setDocumentId('')
              setSelectedId('')
              setOrders(null)
              setUnknown(false)
              clearFile()
            }}
          >
            Enviar outro resultado
          </Button>
          {audience === 'patient' && (
            <Link
              className={buttonVariants({ variant: 'outline' })}
              href={`/meu-historico?patientId=${patientId}`}
            >
              Ver histórico publicado
            </Link>
          )}
        </div>
      </section>
    )
  return (
    <form
      className="space-y-5 rounded-2xl border border-border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <h2 className="text-lg font-semibold">{subject.fullName}</h2>
      <div className="rounded-xl bg-secondary p-4 text-sm leading-6 text-secondary-foreground">
        {clinicalUploadFormatsLabel(policy.formats)} · até{' '}
        {Math.round((policy.maxBytes / 1024 / 1024) * 100) / 100} MB · um
        arquivo por envio. O sistema confere o conteúdo real.{' '}
        {audience === 'reception'
          ? 'A recepção recebe somente metadados e protocolo, sem prévia ou download.'
          : 'O arquivo fica disponível no portal após liberação da equipe.'}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="result-origin">Origem do resultado</Label>
        <select
          id="result-origin"
          className={selectClass}
          value={origin}
          disabled={locked || more}
          onChange={(event) => {
            setOrigin(event.target.value as 'external' | 'ordered')
            setDocumentId('')
            setSelectedId('')
            clearFile()
          }}
        >
          <option value="external">
            Exame externo, sem pedido correspondente
          </option>
          <option value="ordered">Associar a um pedido da clínica</option>
        </select>
      </div>
      {origin === 'ordered' && (
        <section className="space-y-3" aria-label="Seleção do pedido">
          {ordersError ? (
            <ErrorState
              title="Pedidos indisponíveis"
              nextStep="Tente novamente para conferir os pedidos autorizados."
              onRetry={() => setReload((n) => n + 1)}
            />
          ) : !orders ? (
            <LoadingState label="Consultando pedidos autorizados…" />
          ) : !orders.items.length ? (
            <EmptyState
              title={
                audience === 'patient'
                  ? 'Nenhum pedido publicado disponível'
                  : 'Nenhum pedido disponível'
              }
              description={
                audience === 'patient'
                  ? 'Peça à clínica para conferir ou disponibilizar o pedido. Para exame de outro serviço sem pedido correspondente, escolha origem externa.'
                  : 'Confira o paciente e se o pedido está emitido e ativo. Se não houver pedido correspondente, escolha origem externa.'
              }
            />
          ) : (
            <>
              <div className="grid gap-2">
                <Label htmlFor="result-order">Pedido da clínica</Label>
                <select
                  id="result-order"
                  className={selectClass}
                  value={selectedId}
                  disabled={locked || more}
                  aria-invalid={!!errors.orderId}
                  aria-describedby={
                    errors.orderId ? 'result-order-error' : undefined
                  }
                  onChange={(event) => {
                    setSelectedId(event.target.value)
                    clearFile()
                  }}
                >
                  <option value="">Selecione o pedido</option>
                  {orders.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {new Date(item.issuedAt).toLocaleString('pt-BR', {
                        timeZone: zone,
                      })}{' '}
                      · {item.requester.name}
                      {item.signatureStatus === 'issued_dev'
                        ? ' · demonstrativo'
                        : ''}
                    </option>
                  ))}
                </select>
              </div>
              {selected && (
                <p className="text-sm font-semibold">
                  {selected.signatureStatus === 'issued_dev'
                    ? 'Pedido demonstrativo · sem validade jurídica'
                    : 'Pedido emitido'}{' '}
                  · {selected.requester.name}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                {orders.nextCursor && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={locked || more}
                    onClick={() => void next()}
                  >
                    {more ? 'Carregando…' : 'Próximo bloco de pedidos'}
                  </Button>
                )}
                {documentId && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={locked}
                    onClick={() => {
                      setDocumentId('')
                      setSelectedId('')
                      clearFile()
                    }}
                  >
                    Escolher outro pedido
                  </Button>
                )}
              </div>
            </>
          )}
          {errors.orderId && (
            <p
              id="result-order-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {errors.orderId}
            </p>
          )}
        </section>
      )}
      <TextField
        key={fileKey}
        id="result-file"
        label="Arquivo do resultado (obrigatório)"
        type="file"
        accept={clinicalUploadAccept(policy.formats)}
        disabled={locked || more}
        error={errors.file}
        help="Confira o nome do arquivo selecionado e a pessoa antes de enviar."
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null)
          setErrors({ ...errors, file: '' })
          setError('')
        }}
      />
      {error && (
        <ErrorState title="Resultado não confirmado" nextStep={error} />
      )}{' '}
      {unknown && (
        <p role="alert" className="text-sm text-status-warning-foreground">
          A resposta pode ter se perdido. O envio não será repetido
          automaticamente; confirme o protocolo com a equipe antes de enviar
          novamente.
        </p>
      )}
      {busy && (
        <div role="status" className="space-y-2 text-sm">
          <progress className="w-full" aria-label="Enviando resultado" />
          Enviando e conferindo o arquivo…
        </div>
      )}
      <Button
        type="submit"
        disabled={locked || more || (origin === 'ordered' && !orders)}
        className="h-auto min-h-11 max-w-full whitespace-normal"
      >
        <Upload aria-hidden="true" className="size-4" />
        {busy ? 'Enviando…' : 'Enviar resultado para avaliação'}
      </Button>
    </form>
  )
}
