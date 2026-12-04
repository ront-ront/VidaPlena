'use client'

import { useState } from 'react'
import { ClinicalConfirmation } from '@/components/clinical/evolution-controls'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/field'
import { selectClass } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import { ApiError } from '@/services/api-client'
import {
  type AdminDocumentType,
  type DocumentTypeCatalog,
  documentTypeChangeSchema,
  documentTypeSettings,
  signatureLevelLabel,
} from '@/services/document-type-settings'
export function DocumentTypeEditor({
  type,
  provider,
  zone,
  userId,
  onClose,
  onCatalog,
  onSaved,
  onDenied,
}: {
  type: AdminDocumentType
  provider: DocumentTypeCatalog['provider']
  zone: string
  userId: string
  onClose: () => void
  onCatalog: (value: DocumentTypeCatalog) => void
  onSaved: (catalog: DocumentTypeCatalog | null, version: number) => void
  onDenied: (cause: unknown) => void
}) {
  const [base, setBase] = useState(type),
    [level, setLevel] = useState(type.requiredSignatureLevel),
    [reason, setReason] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [invalid, setInvalid] = useState(false),
    [conflict, setConflict] = useState<AdminDocumentType | null>(null),
    [unknown, setUnknown] = useState(false)
  usePanelGuard(level !== base.requiredSignatureLevel || !!reason, busy)
  const locked = busy || !!conflict || unknown
  function deny(cause: unknown) {
    if (cause instanceof ApiError && [401, 403, 404].includes(cause.status)) {
      onDenied(cause)
      return true
    }
    return false
  }
  async function inspect(afterFailure = false) {
    const catalog = await documentTypeSettings.list(),
      current = catalog.items.find((item) => item.id === base.id)
    if (!current) throw new ApiError(404, 'NOT_FOUND_OR_FORBIDDEN')
    onCatalog(catalog)
    if (afterFailure) {
      const confirmed = current.history.find(
        (item) =>
          item.version > base.version &&
          item.requiredSignatureLevel === level &&
          item.reason === reason.trim() &&
          item.changedBy?.id === userId &&
          item.templateVersion === base.templateVersion &&
          item.active === base.active,
      )
      if (confirmed) {
        onSaved(catalog, confirmed.version)
        return
      }
    }
    setUnknown(false)
    if (current.version !== base.version) {
      setConflict(current)
      setError(
        'Outra versão foi registrada. Compare a configuração atual antes de revisar sua alteração.',
      )
    } else
      setError(
        'Configuração atual conferida. A alteração não foi confirmada; revise e confirme manualmente se ainda precisar mudar o nível.',
      )
  }
  async function save() {
    if (locked || level === base.requiredSignatureLevel) return
    const input = documentTypeChangeSchema.safeParse({
      expectedVersion: base.version,
      requiredSignatureLevel: level,
      templateVersion: base.templateVersion,
      active: base.active,
      reason,
    })
    if (!input.success) {
      setInvalid(true)
      setError('Informe uma justificativa de 1 a 1.000 caracteres.')
      return
    }
    setBusy(true)
    setError('')
    setInvalid(false)
    try {
      const result = await documentTypeSettings.change(base, level, reason)
      onSaved(null, result.version)
    } catch (cause) {
      if (deny(cause)) return
      if (cause instanceof ApiError && cause.status === 400) {
        setInvalid(true)
        setError(
          'Confira justificativa e dados da configuração. Os campos foram mantidos.',
        )
        return
      }
      try {
        await inspect(!(cause instanceof ApiError && cause.status === 409))
      } catch (readError) {
        if (deny(readError)) return
        setUnknown(true)
        setError(
          'Não foi possível confirmar a alteração nem consultar a configuração. Confira o estado atual antes de tentar novamente.',
        )
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <ClinicalConfirmation
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
      title={`Configurar assinatura de ${type.label}`}
      description="Revise o nível e a justificativa. A confirmação acrescenta uma versão auditada; documentos já emitidos preservam o nível e a assinatura originais."
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        {(provider.developmentOnly || provider.kind === 'dev') && (
          <p className="rounded-xl bg-status-warning-background p-3 text-sm font-semibold text-status-warning-foreground">
            Provedor simulado: mesmo com nível qualificado, a emissão permanece
            sem validade jurídica.
          </p>
        )}
        <div className="rounded-xl bg-secondary p-3 text-sm">
          <p>
            Vigente na versão {base.version}:{' '}
            <strong>{signatureLevelLabel(base.requiredSignatureLevel)}</strong>
          </p>
          <p className="mt-1 text-xs">
            Modelo {base.templateVersion} ·{' '}
            {base.active ? 'tipo ativo' : 'tipo inativo'}
          </p>
        </div>
        {error && (
          <p
            id="type-change-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {conflict && (
          <section
            className="space-y-3 rounded-xl border border-border bg-muted p-3"
            aria-label="Comparação da configuração"
          >
            <p className="text-sm font-semibold">
              Servidor: versão {conflict.version} ·{' '}
              {signatureLevelLabel(conflict.requiredSignatureLevel)}
            </p>
            <p className="text-xs">
              {conflict.changedBy?.name ?? 'Instalação'} ·{' '}
              {new Date(conflict.changedAt).toLocaleString('pt-BR', {
                timeZone: zone,
              })}{' '}
              · modelo {conflict.templateVersion} ·{' '}
              {conflict.active ? 'ativo' : 'inativo'}
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-11 max-w-full whitespace-normal"
              onClick={() => {
                setBase(conflict)
                setConflict(null)
                setUnknown(false)
                setError(
                  'Versão atual adotada para revisão. Confira o nível escolhido e confirme explicitamente.',
                )
              }}
            >
              Usar versão atual para revisão
            </Button>
          </section>
        )}
        <div className="grid gap-2">
          <Label htmlFor="type-level">Nível de assinatura exigido</Label>
          <select
            id="type-level"
            className={selectClass}
            value={level}
            disabled={locked}
            onChange={(event) =>
              setLevel(event.target.value as 'simple' | 'qualified')
            }
          >
            <option value="simple">Simples</option>
            <option value="qualified">Qualificada</option>
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="type-reason">
            Justificativa da alteração (obrigatória)
          </Label>
          <Textarea
            id="type-reason"
            maxLength={1000}
            value={reason}
            disabled={locked}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'type-change-error' : undefined}
            onChange={(event) => {
              setReason(event.target.value)
              setInvalid(false)
            }}
          />
        </div>
        {level === base.requiredSignatureLevel && !conflict && (
          <p className="text-xs text-muted-foreground">
            O nível escolhido já é o vigente. Escolha outro nível para registrar
            uma alteração.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            disabled={locked || level === base.requiredSignatureLevel}
            className="h-auto min-h-11 max-w-full whitespace-normal"
          >
            {busy ? 'Conferindo alteração…' : 'Confirmar alteração do nível'}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </Button>
          {unknown && (
            <Button
              type="button"
              variant="outline"
              className="h-auto min-h-11 max-w-full whitespace-normal"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await inspect(true)
                } catch (cause) {
                  if (!deny(cause))
                    setError(
                      'Configuração ainda indisponível. Tente consultar novamente.',
                    )
                } finally {
                  setBusy(false)
                }
              }}
            >
              Consultar configuração atual
            </Button>
          )}
        </div>
        <section
          className="space-y-3 border-t border-border pt-4"
          aria-label="Histórico de alterações do tipo"
        >
          <h3 className="text-sm font-semibold">Histórico de alterações</h3>
          <ol className="max-h-52 space-y-3 overflow-y-auto pr-2">
            {[...base.history]
              .sort((a, b) => b.version - a.version)
              .map((item) => (
                <li
                  key={item.version}
                  className="space-y-1 wrap-anywhere text-xs"
                >
                  <p className="font-semibold">
                    Versão {item.version} ·{' '}
                    {signatureLevelLabel(item.requiredSignatureLevel)}
                  </p>
                  <p>
                    {item.changedBy?.name ?? 'Instalação'} ·{' '}
                    {new Date(item.changedAt).toLocaleString('pt-BR', {
                      timeZone: zone,
                    })}
                  </p>
                  <p className="whitespace-pre-wrap">
                    {item.reason ?? 'Padrão inicial da instalação'}
                  </p>
                </li>
              ))}
          </ol>
        </section>
      </form>
    </ClinicalConfirmation>
  )
}
