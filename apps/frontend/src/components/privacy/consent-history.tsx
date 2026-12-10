'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { ApiError } from '@/services/api-client'
import { type ConsentMetadataPage, privacy } from '@/services/privacy'

const actions = { accept: 'Aceite', refuse: 'Recusa', revoke: 'Revogação' }
export function ConsentHistory({
  patientId,
  timeZone,
  onDenied,
}: {
  patientId: string
  timeZone: string
  onDenied: () => void
}) {
  const [action, setAction] = useState<'' | 'accept' | 'refuse' | 'revoke'>(''),
    [cursor, setCursor] = useState<string | undefined>(),
    [page, setPage] = useState<ConsentMetadataPage | null>(null),
    [error, setError] = useState(false),
    [revision, setRevision] = useState(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision repete uma consulta falha explicitamente.
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setPage(null)
    setError(false)
    void privacy
      .consents(patientId, action, controller.signal, cursor)
      .then((result) => {
        if (active) setPage(result)
      })
      .catch((failure) => {
        if (!active) return
        if (failure instanceof ApiError && [401, 403].includes(failure.status))
          onDenied()
        else setError(true)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [patientId, action, cursor, revision, onDenied])
  return (
    <Card className="min-w-0 space-y-4">
      <h2 className="font-heading text-xl font-semibold">
        Histórico de consentimentos
      </h2>
      <p className="text-sm text-muted-foreground">
        Metadados do paciente selecionado. O conteúdo do termo e os anexos não
        são exibidos nesta área.
      </p>
      <div className="grid max-w-sm gap-2">
        <Label htmlFor="privacy-consent-action">Manifestação</Label>
        <select
          id="privacy-consent-action"
          className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={action}
          onChange={(event) => {
            setPage(null)
            setCursor(undefined)
            setAction(event.target.value as typeof action)
          }}
        >
          <option value="">Todas as manifestações</option>
          {Object.entries(actions).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {!page && !error && (
        <LoadingState label="Consultando metadados de consentimento…" />
      )}
      {error && (
        <ErrorState
          title="Histórico indisponível"
          nextStep="Não foi possível carregar os metadados. Refaça a consulta a partir do início."
          onRetry={() => {
            setCursor(undefined)
            setRevision((value) => value + 1)
          }}
        />
      )}
      {page &&
        (page.items.length ? (
          <ul className="space-y-3">
            {page.items.map((item) => (
              <li
                key={item.id}
                className="space-y-1 rounded-xl border border-border p-4 text-sm"
              >
                <p className="font-semibold">
                  {actions[item.action]} · versão {item.version}
                </p>
                <p>
                  {new Intl.DateTimeFormat('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'medium',
                    timeZone,
                  }).format(new Date(item.occurredAt))}
                </p>
                <p className="break-all text-xs text-muted-foreground">
                  Ator: {item.actorUserId ?? 'Sistema'} · Origem: {item.source}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Nenhuma manifestação neste recorte"
            description="Revise o filtro para consultar outros registros."
          />
        ))}
      {page && (
        <nav
          aria-label="Páginas dos consentimentos"
          className="flex flex-wrap justify-end gap-2"
        >
          {cursor && (
            <Button variant="outline" onClick={() => setCursor(undefined)}>
              Primeira página dos consentimentos
            </Button>
          )}
          {page.nextCursor && (
            <Button
              variant="outline"
              onClick={() => setCursor(page.nextCursor ?? undefined)}
            >
              Mais consentimentos
            </Button>
          )}
        </nav>
      )}
    </Card>
  )
}
