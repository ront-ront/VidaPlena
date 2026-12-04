'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  type ComponentType,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useAuth } from '@/components/auth-provider'
import { LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import type { AppRole } from '@/lib/navigation'
import { registerWorkspaceNavigationGuard } from '@/lib/workspace-navigation'
import { PanelGuardContext, type PanelPolicy } from './panel-guard'

export type WorkspacePanel = {
  id: string
  label: string
  legacyPath: string
  roles: readonly AppRole[]
  component: ComponentType
  detailFor?: string
  pathParameter?: { prefix: string; key: string }
}
export type WorkspaceGroup = {
  id: string
  label: string
  description: string
  panels: readonly WorkspacePanel[]
}

export function PanelWorkspace({
  title,
  description,
  label,
  groups,
  defaultPanel,
}: {
  title: string
  description: string
  label: string
  groups: readonly WorkspaceGroup[]
  defaultPanel: string
}) {
  const { user } = useAuth()
  const params = useSearchParams(),
    pathname = usePathname(),
    router = useRouter()
  const query = params.toString()
  const [view, setView] = useState({
    id: params.get('section') ?? defaultPanel,
    query,
  })
  const [notice, setNotice] = useState('')
  const policies = useRef(new Map<string, PanelPolicy>())
  const approved = useRef<string | null>(null)
  const lastLocation = useRef<{ href: string; state: unknown } | null>(null)
  const panelHeading = useRef<HTMLHeadingElement>(null)
  const focusAfter = useRef(false)
  const register = useCallback((id: string, policy: PanelPolicy) => {
    policies.current.set(id, policy)
    return () => {
      policies.current.delete(id)
    }
  }, [])
  const canLeave = useCallback(() => {
    const values = [...policies.current.values()]
    if (values.some((policy) => policy.busy)) {
      setNotice('Aguarde a operação terminar antes de sair desta seção.')
      return false
    }
    return (
      !values.some((policy) => policy.dirty) ||
      window.confirm(
        'Há alterações não salvas nesta seção. Sair e descartar essas alterações?',
      )
    )
  }, [])
  useEffect(() => registerWorkspaceNavigationGuard(canLeave), [canLeave])
  useEffect(() => {
    lastLocation.current = {
      href: new URL(
        `${pathname}${view.query ? `?${view.query}` : ''}`,
        window.location.origin,
      ).href,
      state: window.history.state,
    }
  }, [pathname, view.query])
  useEffect(() => {
    function backOrForward(event: PopStateEvent) {
      const previous = lastLocation.current
      if (!previous || previous.href === window.location.href) return
      if (canLeave()) {
        approved.current = new URL(window.location.href).searchParams.toString()
        return
      }
      // Capture before the router handles popstate, so the active form stays mounted.
      event.stopImmediatePropagation()
      window.history.pushState(previous.state, '', previous.href)
    }
    window.addEventListener('popstate', backOrForward, true)
    return () => window.removeEventListener('popstate', backOrForward, true)
  }, [canLeave])
  useEffect(() => {
    function unload(event: BeforeUnloadEvent) {
      if ([...policies.current.values()].some((p) => p.dirty || p.busy))
        event.preventDefault()
    }
    window.addEventListener('beforeunload', unload)
    return () => window.removeEventListener('beforeunload', unload)
  }, [])
  const available = groups
    .map((group) => ({
      ...group,
      panels: group.panels.filter((panel) =>
        panel.roles.some((role) => user?.roles.includes(role)),
      ),
    }))
    .filter((group) => group.panels.length)
  const panels = available.flatMap((group) => group.panels)
  const panel = panels.find((item) => item.id === view.id)
  const group = available.find((item) =>
    item.panels.some((p) => p.id === view.id),
  )
  // URL changes (including Back/Forward) must go through the same form guard.
  useEffect(() => {
    if (view.query === query) return
    const id = new URLSearchParams(query).get('section') ?? defaultPanel
    if (approved.current === query || canLeave()) {
      approved.current = null
      focusAfter.current = true
      setNotice('')
      setView({ id, query })
    } else
      router.replace(`${pathname}${view.query ? `?${view.query}` : ''}`, {
        scroll: false,
      })
  }, [query, view.query, defaultPanel, pathname, router, canLeave])
  // Existing links continue to work, but related tasks stay in this workspace.
  useEffect(() => {
    function follow(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const target =
        event.target instanceof Element ? event.target.closest('a[href]') : null
      if (
        !(target instanceof HTMLAnchorElement) ||
        target.target === '_blank' ||
        target.hasAttribute('download')
      )
        return
      const url = new URL(target.href)
      if (
        url.origin !== window.location.origin ||
        (url.hash &&
          url.pathname === pathname &&
          url.search === window.location.search)
      )
        return
      if (
        url.pathname === pathname &&
        url.searchParams.toString() === view.query
      )
        return
      if (
        url.pathname === pathname &&
        (url.searchParams.get('section') ?? defaultPanel) === view.id &&
        [...url.searchParams.keys()].every((key) => key === 'section')
      ) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      const related = panels.find(
        (item) =>
          item.legacyPath === url.pathname ||
          (item.pathParameter &&
            url.pathname.startsWith(item.pathParameter.prefix) &&
            !!url.pathname.slice(item.pathParameter.prefix.length) &&
            !url.pathname
              .slice(item.pathParameter.prefix.length)
              .includes('/')),
      )
      if (!canLeave()) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      if (related || url.pathname === pathname) {
        event.preventDefault()
        event.stopPropagation()
        if (related) {
          url.searchParams.set('section', related.id)
          if (related.pathParameter)
            url.searchParams.set(
              related.pathParameter.key,
              url.pathname.slice(related.pathParameter.prefix.length),
            )
        }
        approved.current = url.searchParams.toString()
        router.push(`${pathname}?${approved.current}${url.hash}`, {
          scroll: false,
        })
      }
    }
    document.addEventListener('click', follow, true)
    return () => document.removeEventListener('click', follow, true)
  }, [panels, pathname, router, canLeave, view.query, view.id, defaultPanel])
  // biome-ignore lint/correctness/useExhaustiveDependencies: cada query aprovada renova o contexto e recebe foco, inclusive dentro do mesmo painel.
  useEffect(() => {
    if (!view.id) return
    if (focusAfter.current) {
      panelHeading.current?.focus()
      focusAfter.current = false
    }
  }, [view.id, view.query])
  if (!user) return <LoadingState />
  const Component = panel?.component
  return (
    <div className="mx-auto min-w-0 max-w-7xl space-y-6">
      <header className="space-y-2">
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      </header>
      <nav
        aria-label={`Seções de ${label}`}
        className={`grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-2 ${available.length === 3 ? 'sm:grid-cols-3' : available.length > 3 ? 'xl:grid-cols-4' : ''}`}
      >
        {available.map((item) => (
          <Link
            key={item.id}
            href={`${pathname}?section=${item.panels[0].id}`}
            prefetch={false}
            aria-current={item.id === group?.id ? 'true' : undefined}
            className={`min-h-11 rounded-xl px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${item.id === group?.id ? 'bg-secondary text-primary' : 'hover:bg-muted'}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-status-warning-background p-3 text-sm text-status-warning-foreground"
        >
          {notice}
        </p>
      )}
      {group && (
        <section className="space-y-3" aria-label={group.label}>
          <h2
            ref={panelHeading}
            tabIndex={-1}
            className="text-lg font-semibold outline-none"
          >
            {group.label}
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {group.description}
          </p>
          <nav
            aria-label={`Opções de ${group.label}`}
            className="flex flex-wrap gap-2"
          >
            {group.panels
              .filter((item) => !item.detailFor)
              .map((item) => (
                <Link
                  prefetch={false}
                  key={item.id}
                  href={`${pathname}?section=${item.id}`}
                  aria-current={
                    item.id === panel?.id || item.id === panel?.detailFor
                      ? 'page'
                      : undefined
                  }
                  className={`inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${item.id === panel?.id || item.id === panel?.detailFor ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted'}`}
                >
                  {item.label}
                </Link>
              ))}
          </nav>
        </section>
      )}
      <PanelGuardContext.Provider value={register}>
        {Component ? (
          <Suspense
            key={`${view.id}:${view.query}`}
            fallback={<LoadingState label="Abrindo seção…" />}
          >
            <Component />
          </Suspense>
        ) : (
          <ForbiddenState />
        )}
      </PanelGuardContext.Provider>
    </div>
  )
}
