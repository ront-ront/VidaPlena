'use client'

import { Dialog } from '@base-ui/react/dialog'
import { ChevronRight, LogOut, Menu, UserRound, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'
import { ThemeToggle } from '@/components/theme-toggle'
import { LoadingState } from '@/components/ui/feedback'
import { confirmLeavingEvolution } from '@/lib/evolution-workspace'
import {
  type AppRole,
  destinationForPath,
  type NavigationDestination,
} from '@/lib/navigation'
import { cn } from '@/lib/utils'
import {
  areaDestinations,
  areaForPath,
  availableAreas,
  type WorkArea,
  workAreas,
} from '@/lib/work-areas'
import { confirmLeavingWorkspaces } from '@/lib/workspace-navigation'

export type ShellViewer = {
  name: string
  roles: readonly AppRole[]
  permissions?: readonly string[]
}
type AppShellProps = {
  children: ReactNode
  viewer: ShellViewer | null
  availableRoutes: ReadonlySet<string>
  title?: string
  primaryAction?: ReactNode
  onSignOut?: () => Promise<void>
}
function Brand({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="VidaPlena — início da sua área"
      className="flex min-h-11 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Image src="/logo.png" alt="" width={38} height={38} />
      <span className="font-heading text-lg font-bold tracking-tight">
        <span className="text-vida-blue">Vida</span>
        <span className="text-vida-mint">Plena</span>
      </span>
    </Link>
  )
}
function NavigationLinks({
  destinations,
  activeHref,
  onNavigate,
}: {
  destinations: readonly NavigationDestination[]
  activeHref: string
  onNavigate?: () => void
}) {
  return (
    <nav aria-label="Navegação principal" className="space-y-1.5">
      {destinations.map((destination) => (
        <Link
          aria-current={activeHref === destination.href ? 'page' : undefined}
          className={cn(
            'flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
            activeHref === destination.href &&
              'bg-secondary font-semibold text-secondary-foreground',
          )}
          href={destination.href}
          key={destination.href}
          onClick={onNavigate}
        >
          {destination.label}
          <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      ))}
    </nav>
  )
}
export function AppShell({
  children,
  viewer,
  availableRoutes,
  title,
  primaryAction,
  onSignOut,
}: AppShellProps) {
  const pathname = usePathname(),
    router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false),
    [preferredArea, setPreferredArea] = useState<WorkArea>(),
    [signingOut, setSigningOut] = useState(false),
    [exitError, setExitError] = useState('')
  const roles = viewer?.roles
  useEffect(() => {
    if (roles)
      setPreferredArea((previous) => areaForPath(pathname, roles, previous))
  }, [pathname, roles])
  if (!viewer)
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-3xl items-center justify-center px-4">
        <LoadingState label="Carregando sua área…" />
      </main>
    )
  const areas = availableAreas(viewer.roles),
    area = areaForPath(pathname, viewer.roles, preferredArea),
    settings = workAreas[area]
  const destinations = areaDestinations(
      area,
      viewer.roles,
      availableRoutes,
      viewer.permissions,
    ),
    current = destinationForPath(pathname)
  const activeHref = destinations.some((d) => d.href === current?.href)
    ? (current?.href ?? settings.home)
    : settings.home
  const pageTitle =
    title ??
    (pathname.startsWith('/prontuarios/')
      ? pathname === '/prontuarios/acesso-urgente'
        ? 'Acesso de urgência'
        : 'Prontuário'
      : pathname.startsWith('/clinico/evolucoes')
        ? 'Evoluções de minha autoria'
        : (current?.label ?? settings.label))
  async function logout() {
    if (
      signingOut ||
      !onSignOut ||
      !confirmLeavingWorkspaces() ||
      !confirmLeavingEvolution()
    )
      return
    setSigningOut(true)
    setExitError('')
    try {
      await onSignOut()
      router.replace('/login')
    } catch {
      setExitError('Não foi possível sair. Tente novamente.')
    } finally {
      setSigningOut(false)
    }
  }
  const areaControl = (suffix: string) =>
    areas.length > 1 ? (
      <div className="space-y-2">
        <label
          htmlFor={`work-area-${suffix}`}
          className="text-xs font-semibold text-muted-foreground"
        >
          Área de trabalho
        </label>
        <select
          id={`work-area-${suffix}`}
          value={area}
          className="min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onChange={(event) => {
            const next = event.target.value as WorkArea
            if (
              !areas.includes(next) ||
              !confirmLeavingWorkspaces() ||
              !confirmLeavingEvolution()
            )
              return
            setPreferredArea(next)
            setMobileOpen(false)
            router.push(workAreas[next].home)
          }}
        >
          {areas.map((value) => (
            <option key={value} value={value}>
              {workAreas[value].label}
            </option>
          ))}
        </select>
      </div>
    ) : null
  const account = (
    <div className="space-y-3 border-t border-border pt-5">
      <Link
        href="/minha-conta"
        aria-current={pathname === '/minha-conta' ? 'page' : undefined}
        onClick={() => setMobileOpen(false)}
        className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <UserRound aria-hidden="true" className="size-4" />
        Minha conta
      </Link>
      <ThemeToggle placement="inline" />
      {onSignOut && (
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void logout()}
          className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          <LogOut aria-hidden="true" className="size-4" />
          {signingOut ? 'Saindo…' : 'Sair da conta'}
        </button>
      )}
    </div>
  )
  return (
    <div className="min-h-dvh min-w-0 bg-background text-foreground min-[761px]:grid min-[761px]:grid-cols-[260px_minmax(0,1fr)] min-[761px]:max-[1050px]:grid-cols-[220px_minmax(0,1fr)]">
      <a
        className="sr-only absolute z-50 rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:left-4 focus:top-4"
        href="#conteudo-principal"
      >
        Ir para o conteúdo principal
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-border bg-card px-[18px] py-6 min-[761px]:flex">
        <Brand href={settings.home} />
        {areaControl('desktop')}
        <NavigationLinks destinations={destinations} activeHref={activeHref} />
        <div className="mt-auto pt-6">{account}</div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-20 min-w-0 items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 sm:px-6 min-[761px]:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
              <Dialog.Trigger
                aria-label="Abrir navegação"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-[761px]:hidden"
              >
                <Menu aria-hidden="true" className="size-5" />
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/35" />
                <Dialog.Popup className="fixed inset-y-0 left-0 z-50 flex w-[min(19rem,calc(100vw-2rem))] flex-col gap-6 overflow-y-auto border-r border-border bg-card p-5 shadow-(--shadow-3) focus:outline-none">
                  <div className="flex items-center justify-between gap-3">
                    <Dialog.Title className="text-base font-semibold">
                      Navegação
                    </Dialog.Title>
                    <Dialog.Close
                      aria-label="Fechar navegação"
                      className="flex size-11 items-center justify-center rounded-xl hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X aria-hidden="true" className="size-5" />
                    </Dialog.Close>
                  </div>
                  <Brand href={settings.home} />
                  {areaControl('mobile')}
                  <NavigationLinks
                    destinations={destinations}
                    activeHref={activeHref}
                    onNavigate={() => setMobileOpen(false)}
                  />
                  <div className="mt-auto">{account}</div>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted-foreground">
                {settings.label}
              </p>
              <p className="truncate text-lg font-semibold tracking-tight sm:text-xl">
                {pageTitle}
              </p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            {primaryAction}
            <p className="hidden max-w-52 truncate text-sm text-muted-foreground sm:block">
              {viewer.name}
            </p>
          </div>
        </header>
        {exitError && (
          <p role="alert" className="px-5 py-3 text-sm text-destructive">
            {exitError}
          </p>
        )}
        <main
          id="conteudo-principal"
          className="mx-auto min-h-[calc(100dvh-5rem)] w-full min-w-0 max-w-[1440px] px-4 py-6 sm:px-6 min-[761px]:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
