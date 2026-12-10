export type AppRole =
  | 'patient'
  | 'receptionist'
  | 'professional'
  | 'manager'
  | 'admin'

export type NavigationDestination = {
  href: string
  label: string
  roles: readonly AppRole[]
  permission?: string
  adminBypass?: boolean
}

// Include a destination in availableRoutes only after its page is implemented.
export const navigationDestinations: readonly NavigationDestination[] = [
  {
    href: '/privacidade/solicitacoes',
    label: 'Solicitações dos titulares',
    roles: ['admin', 'manager'],
    permission: 'privacy.dpo',
    adminBypass: true,
  },
  {
    href: '/inicio',
    label: 'Início',
    roles: ['admin', 'manager', 'professional', 'patient', 'receptionist'],
  },
  {
    href: '/administracao',
    label: 'Administração',
    roles: ['admin', 'manager'],
  },
  { href: '/paciente', label: 'Minha saúde', roles: ['patient'] },
  { href: '/clinico', label: 'Meu atendimento', roles: ['professional'] },
  {
    href: '/prontuarios/acesso-urgente',
    label: 'Acesso de urgência',
    roles: ['professional'],
  },
  {
    href: '/importacoes/historico',
    label: 'Importar histórico',
    roles: ['admin', 'manager'],
  },
  { href: '/clinico/agenda', label: 'Agenda clínica', roles: ['professional'] },
  {
    href: '/importacoes/agenda',
    label: 'Importar agenda',
    roles: ['admin', 'manager'],
  },
  {
    href: '/importacoes/pacientes',
    label: 'Importar pacientes',
    roles: ['admin', 'manager'],
  },
  {
    href: '/agenda/espera',
    label: 'Lista de espera',
    roles: ['patient', 'receptionist', 'manager', 'admin'],
  },
  {
    href: '/agenda',
    label: 'Agenda',
    roles: ['receptionist', 'manager', 'admin'],
  },
  { href: '/meu-historico', label: 'Meu histórico', roles: ['patient'] },
  {
    href: '/recepcao/exames/enviar',
    label: 'Receber resultados',
    roles: ['receptionist'],
  },
  { href: '/minhas-consultas', label: 'Minhas consultas', roles: ['patient'] },
  { href: '/agendar', label: 'Agendar atendimento', roles: ['patient'] },
  {
    href: '/agenda/grade',
    label: 'Grade de atendimento',
    roles: ['admin', 'manager', 'professional', 'receptionist'],
  },
  {
    href: '/gestao/catalogo',
    label: 'Oferta de atendimento',
    roles: ['manager', 'admin'],
  },
  {
    href: '/gestao/indicadores',
    label: 'Indicadores',
    roles: ['manager', 'admin'],
  },
  {
    href: '/gestao/relatorios',
    label: 'Relatórios',
    roles: ['manager', 'admin'],
  },
  {
    href: '/admin/auditoria',
    label: 'Auditoria',
    roles: ['admin', 'manager'],
    permission: 'privacy.dpo',
    adminBypass: true,
  },
  {
    href: '/minha-conta',
    label: 'Minha conta',
    roles: ['patient', 'receptionist', 'professional', 'manager', 'admin'],
  },
  {
    href: '/admin/usuarios',
    label: 'Usuários',
    roles: ['manager', 'admin'],
  },
  {
    href: '/admin/documentos/tipos',
    label: 'Tipos documentais',
    roles: ['admin'],
  },
  {
    href: '/admin/termos',
    label: 'Termos de consentimento',
    roles: ['admin'],
  },
  {
    href: '/recepcao/pacientes/novo',
    label: 'Cadastrar paciente',
    roles: ['receptionist', 'admin'],
  },
]

export function visibleDestinations(
  roles: readonly AppRole[],
  availableRoutes: ReadonlySet<string>,
  permissions: readonly string[] = [],
): NavigationDestination[] {
  return navigationDestinations.filter(
    (destination) =>
      availableRoutes.has(destination.href) &&
      canOpenDestination(destination, roles, permissions),
  )
}
export function canOpenDestination(
  destination: NavigationDestination,
  roles: readonly AppRole[],
  permissions: readonly string[] = [],
) {
  return (
    roles.some((role) => destination.roles.includes(role)) &&
    (!destination.permission ||
      permissions.includes(destination.permission) ||
      (destination.adminBypass === true && roles.includes('admin')))
  )
}

export function isCurrentDestination(pathname: string, href: string): boolean {
  return destinationForPath(pathname)?.href === href
}

export function destinationForPath(
  pathname: string,
): NavigationDestination | undefined {
  if (/^\/teleconsultas\/[0-9a-f-]{36}\/(?:preparo|sala)$/i.test(pathname))
    return {
      href: pathname,
      label: pathname.endsWith('/sala')
        ? 'Sala da teleconsulta'
        : 'Preparo da teleconsulta',
      roles: ['patient', 'professional'],
    }
  if (pathname === '/prontuarios/acesso-urgente')
    return navigationDestinations.find((d) => d.href === pathname)
  if (
    pathname === '/prontuarios' ||
    pathname.startsWith('/prontuarios/') ||
    pathname === '/clinico/evolucoes' ||
    pathname.startsWith('/clinico/evolucoes/')
  )
    return navigationDestinations.find((d) => d.href === '/clinico/agenda')
  if (/^\/recepcao\/pacientes\/[0-9a-f-]{36}\/consentimento$/i.test(pathname))
    return navigationDestinations.find(
      ({ href }) => href === '/recepcao/pacientes/novo',
    )
  return [...navigationDestinations]
    .sort((a, b) => b.href.length - a.href.length)
    .find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
}
