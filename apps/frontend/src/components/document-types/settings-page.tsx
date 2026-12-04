'use client'
import { ShieldCheck, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { PanelHeading } from '@/components/workspaces/panel-heading'
import { ApiError } from '@/services/api-client'
import { clinicalRecords } from '@/services/clinical-records'
import {
  type AdminDocumentType,
  type DocumentTypeCatalog,
  documentTypeSettings,
  signatureLevelLabel,
} from '@/services/document-type-settings'
import { DocumentTypeEditor } from './type-editor'
export function DocumentTypeSettingsPage() {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.includes('admin')) return <ForbiddenState />
  return <Settings key={user.id} userId={user.id} />
}
function Settings({ userId }: { userId: string }) {
  const [data, setData] = useState<{
      catalog: DocumentTypeCatalog
      zone: string
    } | null>(null),
    [error, setError] = useState<unknown>(null),
    [reload, setReload] = useState(0),
    [selected, setSelected] = useState<AdminDocumentType | null>(null),
    [notice, setNotice] = useState('')
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload renova catálogo, permissão e fuso; não preserva fotografia anterior como vigente.
  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError(null)
    Promise.all([
      documentTypeSettings.list(controller.signal),
      clinicalRecords.context(controller.signal),
    ])
      .then(([catalog, context]) => {
        if (!controller.signal.aborted)
          setData({ catalog, zone: context.clinicTimeZone })
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setSelected(null)
          setError(cause)
        }
      })
    return () => controller.abort()
  }, [reload])
  function denied(cause: unknown) {
    setSelected(null)
    setData(null)
    setError(cause)
  }
  if (error instanceof ApiError && [401, 403, 404].includes(error.status))
    return <ForbiddenState />
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <header className="space-y-2">
        <PanelHeading className="flex items-center gap-3 font-heading text-2xl font-semibold">
          <ShieldCheck
            aria-hidden="true"
            className="size-7 shrink-0 text-primary"
          />
          Tipos documentais
        </PanelHeading>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          Configure o nível de assinatura exigido por tipo. Cada alteração gera
          uma versão com responsável, data e justificativa; documentos
          anteriores preservam seus dados.
        </p>
      </header>
      {notice && <SuccessNotice title={notice} />}
      <aside className="flex items-start gap-3 rounded-2xl bg-status-warning-background p-5 text-status-warning-foreground">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <p className="text-sm leading-6">
          Os níveis precisam de validação jurídica e profissional antes do uso
          clínico em produção. Alterar a configuração não certifica documentos
          nem integra certificados digitais.
        </p>
      </aside>
      {error ? (
        <ErrorState
          title="Catálogo indisponível"
          nextStep="Não foi possível conferir a configuração vigente. Atualize antes de alterar um nível."
          onRetry={() => setReload((n) => n + 1)}
        />
      ) : !data ? (
        <LoadingState label="Consultando catálogo e histórico autorizados…" />
      ) : (
        <>
          <p
            role="status"
            className="rounded-xl bg-secondary p-4 text-sm font-semibold text-secondary-foreground"
          >
            {data.catalog.provider.developmentOnly ||
            data.catalog.provider.kind === 'dev'
              ? 'Assinatura simulada em desenvolvimento · sem validade jurídica'
              : data.catalog.provider.kind === 'disabled'
                ? 'Provedor de assinatura indisponível; configurar níveis não habilita emissão.'
                : 'Configuração do provedor consultada; a validade depende da assinatura de cada documento.'}
          </p>
          {!data.catalog.items.length ? (
            <EmptyState
              title="Nenhum tipo disponível"
              description="Atualize o catálogo ou solicite à equipe responsável que confira a configuração da instalação."
            />
          ) : (
            <Catalog
              catalog={data.catalog}
              zone={data.zone}
              onEdit={(value) => {
                setSelected(value)
                setNotice('')
              }}
            />
          )}
          <Button
            variant="outline"
            onClick={() => {
              setSelected(null)
              setReload((n) => n + 1)
            }}
          >
            Atualizar catálogo
          </Button>
          {selected && (
            <DocumentTypeEditor
              key={`${selected.id}:${selected.version}`}
              type={selected}
              provider={data.catalog.provider}
              zone={data.zone}
              userId={userId}
              onClose={() => setSelected(null)}
              onCatalog={(catalog) =>
                setData((current) =>
                  current ? { ...current, catalog } : current,
                )
              }
              onDenied={denied}
              onSaved={(catalog, version) => {
                setSelected(null)
                if (catalog)
                  setData((current) =>
                    current ? { ...current, catalog } : current,
                  )
                else {
                  setData(null)
                  setReload((n) => n + 1)
                }
                setNotice(
                  `Alteração registrada na versão ${version}. O catálogo mostra a configuração atual.`,
                )
              }}
            />
          )}
        </>
      )}
    </div>
  )
}
function Catalog({
  catalog,
  zone,
  onEdit,
}: {
  catalog: DocumentTypeCatalog
  zone: string
  onEdit: (value: AdminDocumentType) => void
}) {
  const describe = (value: AdminDocumentType) => (
    <>
      <p className="text-xs text-muted-foreground">
        Catálogo v{value.version} · modelo {value.templateVersion} ·{' '}
        {value.active ? 'ativo' : 'inativo'}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {value.source === 'seed'
          ? 'Padrão da instalação'
          : `Alterado por ${value.changedBy?.name ?? 'administrador'}`}{' '}
        ·{' '}
        {new Date(value.changedAt).toLocaleString('pt-BR', { timeZone: zone })}
      </p>
    </>
  )
  const action = (value: AdminDocumentType) => (
    <Button
      variant="outline"
      className="h-auto min-h-11 max-w-full whitespace-normal"
      onClick={() => onEdit(value)}
      aria-label={`Configurar assinatura de ${value.label}`}
    >
      Configurar nível
    </Button>
  )
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-1) xl:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Níveis de assinatura por tipo documental
          </caption>
          <thead className="border-b border-border bg-muted">
            <tr>
              <th scope="col" className="p-4">
                Tipo
              </th>
              <th scope="col" className="p-4">
                Nível exigido
              </th>
              <th scope="col" className="p-4">
                Configuração vigente
              </th>
              <th scope="col" className="p-4">
                Ação
              </th>
            </tr>
          </thead>
          <tbody>
            {catalog.items.map((value) => (
              <tr
                key={value.id}
                className="border-b border-border last:border-0"
              >
                <th scope="row" className="p-4 font-semibold">
                  {value.label}
                </th>
                <td className="p-4">
                  <StatusBadge
                    tone="info"
                    label={signatureLevelLabel(value.requiredSignatureLevel)}
                  />
                </td>
                <td className="p-4">{describe(value)}</td>
                <td className="p-4">{action(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section
        className="space-y-4 xl:hidden"
        aria-label="Catálogo de tipos documentais"
      >
        {catalog.items.map((value) => (
          <article
            key={value.id}
            className="space-y-3 rounded-2xl border border-border bg-card p-5"
          >
            <h2 className="text-lg font-semibold">{value.label}</h2>
            <StatusBadge
              tone="info"
              label={`Assinatura ${signatureLevelLabel(value.requiredSignatureLevel).toLocaleLowerCase('pt-BR')}`}
            />
            {describe(value)}
            {action(value)}
          </article>
        ))}
      </section>
    </>
  )
}
