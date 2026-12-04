'use client'
import { Download, Eye, FileCheck2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/field'
import { StatusBadge } from '@/components/ui/status-badge'
import { Textarea } from '@/components/ui/textarea'
import {
  type ClinicalDocument,
  clinicalDocuments,
  documentLegalLabel,
} from '@/services/clinical-documents'
import { clinicalFileBlob } from '@/services/clinical-files'
import { clinicalDate } from './clinical-record-shell'
import { ClinicalConfirmation } from './evolution-controls'

export function ClinicalDocumentEvidence({
  document,
  zone,
}: {
  document: ClinicalDocument
  zone: string
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap gap-2">
        <StatusBadge
          tone={
            document.status === 'voided'
              ? 'neutral'
              : document.signature?.legalValidity
                ? 'success'
                : 'warning'
          }
          label={
            document.status === 'voided'
              ? 'Documento anulado'
              : document.status === 'draft'
                ? 'Rascunho'
                : 'Documento emitido'
          }
        />
        <StatusBadge
          tone={
            document.signature?.legalValidity && document.status !== 'voided'
              ? 'success'
              : 'warning'
          }
          label={documentLegalLabel(document)}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Exigência do tipo: assinatura{' '}
        {document.requiredSignatureLevel === 'qualified'
          ? 'qualificada'
          : 'simples'}{' '}
        · modelo {document.templateVersion}
      </p>
      {document.signature && (
        <>
          <p className="break-words text-sm">
            {document.signature.signer.name} ·{' '}
            {document.signature.signer.council.type}{' '}
            {document.signature.signer.council.number}/
            {document.signature.signer.council.region}
          </p>
          <p className="text-xs text-muted-foreground">
            {clinicalDate(document.signature.signedAt, zone)} ·{' '}
            {document.signature.legalValidity
              ? 'Assinatura registrada'
              : 'Evidência técnica de simulação, sem certificado jurídico válido'}
          </p>
          <p className="break-all text-xs text-muted-foreground">
            Hash SHA-256: {document.sha256}
          </p>
        </>
      )}
      {document.verificationCode && (
        <p className="break-all text-xs">
          <span className="font-semibold">Código de verificação: </span>
          {document.verificationCode}
        </p>
      )}
      {document.voidEvent && (
        <div className="space-y-2 border-t border-border pt-3 text-sm">
          <p className="font-semibold">
            Anulação registrada em{' '}
            {clinicalDate(document.voidEvent.createdAt, zone)}
          </p>
          <p className="break-words whitespace-pre-wrap">
            Justificativa: {document.voidEvent.reason}
          </p>
          <p className="text-xs text-muted-foreground">
            O original, o código e a evidência de assinatura foram preservados.
          </p>
        </div>
      )}
    </div>
  )
}
export function ClinicalDocumentFiles({
  document,
  canVoid,
  onChanged,
  onReload,
}: {
  document: ClinicalDocument
  canVoid: boolean
  onChanged: (document: ClinicalDocument) => void
  onReload: () => Promise<void>
}) {
  const exam = document.typeCode === 'exam_order'
  const textual = !exam && document.typeCode !== 'prescription'
  const noun = textual
    ? document.typeLabel.toLocaleLowerCase('pt-BR')
    : exam
      ? 'pedido de exames'
      : 'prescrição'
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [preview, setPreview] = useState<string | null>(null),
    [voidOpen, setVoidOpen] = useState(false),
    [reason, setReason] = useState('')
  const urls = useRef(new Set<string>()),
    mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    const owned = urls.current
    return () => {
      mounted.current = false
      for (const url of owned) URL.revokeObjectURL(url)
      owned.clear()
    }
  }, [])
  function closePreview() {
    if (preview) {
      URL.revokeObjectURL(preview)
      urls.current.delete(preview)
    }
    setPreview(null)
  }
  async function file(mode: 'preview' | 'download') {
    const value = document.files.find(
      (item) => item.contentType === 'application/pdf',
    )
    if (!value || busy) return
    setBusy(true)
    setMessage('')
    try {
      const blob = await clinicalFileBlob(value)
      if (!mounted.current) return
      const url = URL.createObjectURL(blob)
      urls.current.add(url)
      if (mode === 'preview') setPreview(url)
      else {
        const link = window.document.createElement('a')
        link.href = url
        link.download = `${document.typeCode}${document.signature?.legalValidity ? '' : '-sem-validade-juridica'}${document.status === 'voided' ? '-anulado' : ''}.pdf`
        window.document.body.append(link)
        link.click()
        link.remove()
        setTimeout(() => {
          URL.revokeObjectURL(url)
          urls.current.delete(url)
        }, 1000)
      }
    } catch {
      if (mounted.current)
        setMessage(
          'Não foi possível obter o PDF autorizado. Tente novamente para solicitar um novo acesso ao arquivo.',
        )
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  async function invalidate() {
    if (!reason.trim() || busy) {
      setMessage('Informe a justificativa da anulação.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      onChanged(await clinicalDocuments.void(document, reason))
      setVoidOpen(false)
      setReason('')
    } catch {
      setMessage(
        'Não foi possível confirmar a anulação. A justificativa foi mantida; atualize o documento antes de tentar novamente.',
      )
      try {
        await onReload()
      } catch {}
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {document.signature?.legalValidity
          ? 'O PDF corresponde ao documento arquivado.'
          : 'Arquivo demonstrativo: sem validade jurídica. O selo permanece no PDF, inclusive após anulação.'}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={busy || !document.files.length}
          onClick={() => void file('preview')}
        >
          <Eye aria-hidden="true" className="size-4" />
          Visualizar PDF
        </Button>
        <Button
          variant="secondary"
          disabled={busy || !document.files.length}
          onClick={() => void file('download')}
        >
          <Download aria-hidden="true" className="size-4" />
          Baixar PDF
        </Button>
        {canVoid && document.status !== 'voided' && (
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            variant="outline"
            disabled={busy}
            onClick={() => setVoidOpen(true)}
          >
            Anular {noun}
          </Button>
        )}
      </div>
      {busy && (
        <p role="status" className="text-sm">
          Conferindo documento e acesso…
        </p>
      )}
      {message && (
        <p role="alert" className="text-sm leading-6 text-destructive">
          {message}
        </p>
      )}
      <ClinicalConfirmation
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) closePreview()
        }}
        title="Prévia do PDF arquivado"
        description={`${documentLegalLabel(document)}${document.status === 'voided' ? ' · Documento anulado' : ''}. Confira a identificação, conteúdo e código antes de utilizar.`}
      >
        {preview && (
          <iframe
            title={
              textual
                ? 'PDF do documento clínico arquivado'
                : exam
                  ? 'PDF do pedido de exames arquivado'
                  : 'PDF da prescrição arquivada'
            }
            src={preview}
            className="h-[55dvh] w-full rounded-lg border border-border bg-background"
          />
        )}
        <p className="text-xs text-muted-foreground">
          Se o navegador não exibir o PDF, baixe o arquivo para abri-lo em um
          leitor.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => void file('download')}
          >
            Baixar arquivo da prévia
          </Button>
          <Button variant="outline" onClick={closePreview}>
            Fechar prévia
          </Button>
        </div>
      </ClinicalConfirmation>
      <ClinicalConfirmation
        open={voidOpen}
        onOpenChange={setVoidOpen}
        title={`Anular ${noun}?`}
        description={
          textual
            ? 'A anulação preserva o arquivo e o histórico. Para corrigir conteúdo, emita um novo documento e vincule a substituição.'
            : exam
              ? 'A anulação preserva o arquivo e o histórico. Para corrigir conteúdo, emita um novo pedido de exames.'
              : 'A anulação preserva o arquivo e o histórico. Para corrigir conteúdo, emita antes uma nova prescrição e vincule a substituição.'
        }
      >
        <div className="grid gap-2">
          <Label htmlFor="prescription-void-reason">
            Justificativa da anulação (obrigatória)
          </Label>
          <Textarea
            id="prescription-void-reason"
            maxLength={1000}
            value={reason}
            disabled={busy}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void invalidate()}>
            <FileCheck2 aria-hidden="true" className="size-4" />
            Confirmar anulação
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setVoidOpen(false)}
          >
            Manter documento
          </Button>
        </div>
      </ClinicalConfirmation>
    </div>
  )
}
