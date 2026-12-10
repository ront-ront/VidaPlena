'use client'

import { usePathname, useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useRef } from 'react'
import { AppShell } from '@/components/app-shell'
import { useAuth } from '@/components/auth-provider'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { canOpenDestination, destinationForPath } from '@/lib/navigation'

const availableRoutes = new Set<string>([
  '/inicio',
  '/administracao',
  '/paciente',
  '/clinico',
  '/clinico/agenda',
  '/prontuarios/acesso-urgente',
  '/importacoes/pacientes',
  '/importacoes/historico',
  '/importacoes/agenda',
  '/agendar',
  '/agenda',
  '/agenda/espera',
  '/minhas-consultas',
  '/meu-historico',
  '/agenda/grade',
  '/gestao/catalogo',
  '/gestao/indicadores',
  '/gestao/relatorios',
  '/admin/auditoria',
  '/privacidade/solicitacoes',
  '/minha-conta',
  '/admin/usuarios',
  '/admin/termos',
  '/admin/documentos/tipos',
  '/recepcao/pacientes/novo',
  '/recepcao/exames/enviar',
])

// FE-004 supplies the authenticated viewer and implemented routes.
export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { status, user, signOut } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const logoutRequested = useRef(false)

  useEffect(() => {
    if (status === 'anonymous')
      router.replace(
        logoutRequested.current
          ? '/login'
          : `/login?next=${encodeURIComponent(pathname + window.location.search)}`,
      )
  }, [status, pathname, router])

  if (status !== 'authenticated' || !user)
    return (
      <AppShell availableRoutes={availableRoutes} viewer={null}>
        {children}
      </AppShell>
    )

  const destination = destinationForPath(pathname)
  if (
    destination &&
    !canOpenDestination(destination, user.roles, user.permissions)
  )
    return <ForbiddenState />

  return (
    <AppShell
      key={user.id}
      availableRoutes={availableRoutes}
      viewer={{
        name: user.profile.fullName,
        roles: user.roles,
        permissions: user.permissions,
      }}
      onSignOut={async () => {
        logoutRequested.current = true
        await signOut()
      }}
    >
      {children}
    </AppShell>
  )
}
