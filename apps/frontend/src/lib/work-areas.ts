import {
  type AppRole,
  canOpenDestination,
  destinationForPath,
  navigationDestinations,
} from './navigation'

export type WorkArea = 'administration' | 'clinical' | 'patient' | 'reception'
export const workAreas = {
  administration: {
    label: 'Administração',
    home: '/administracao',
    description: 'Organize a clínica, a equipe e os cadastros.',
    roles: ['admin', 'manager'],
  },
  clinical: {
    label: 'Área clínica',
    home: '/clinico',
    description: 'Conduza seus atendimentos e acompanhe os pacientes.',
    roles: ['professional'],
  },
  patient: {
    label: 'Área do paciente',
    home: '/paciente',
    description: 'Cuide das suas consultas, exames e documentos.',
    roles: ['patient'],
  },
  reception: {
    label: 'Recepção',
    home: '/agenda',
    description: 'Acompanhe a chegada e organize os atendimentos.',
    roles: ['receptionist'],
  },
} as const
export function availableAreas(roles: readonly AppRole[]): WorkArea[] {
  return (
    ['administration', 'clinical', 'reception', 'patient'] as WorkArea[]
  ).filter((area) =>
    roles.some((role) =>
      (workAreas[area].roles as readonly AppRole[]).includes(role),
    ),
  )
}
export function defaultDestination(roles: readonly AppRole[]) {
  const area = availableAreas(roles)[0]
  return area ? workAreas[area].home : '/minha-conta'
}
export function safeDestination(
  roles: readonly AppRole[],
  next: string | null,
) {
  if (
    !next?.startsWith('/') ||
    next.startsWith('//') ||
    [...next].some(
      (character) => character.charCodeAt(0) < 32 || character === '\\',
    )
  )
    return defaultDestination(roles)
  const url = new URL(next, 'https://vida-plena.invalid')
  if (url.origin !== 'https://vida-plena.invalid')
    return defaultDestination(roles)
  if (url.pathname === '/inicio') return defaultDestination(roles)
  if (url.pathname === '/cadastro' && roles.includes('patient')) return next
  const destination = destinationForPath(url.pathname)
  return destination && roles.some((role) => destination.roles.includes(role))
    ? next
    : defaultDestination(roles)
}
export function areaForPath(
  pathname: string,
  roles: readonly AppRole[],
  preferred?: WorkArea,
): WorkArea {
  const allowed = availableAreas(roles)
  const specific =
    pathname.startsWith('/prontuarios') || pathname.startsWith('/clinico')
      ? 'clinical'
      : ['/paciente', '/agendar', '/minhas-consultas', '/meu-historico'].some(
            (path) => pathname === path || pathname.startsWith(`${path}/`),
          )
        ? 'patient'
        : [
              '/administracao',
              '/admin',
              '/gestao',
              '/importacoes',
              '/privacidade',
            ].some(
              (path) => pathname === path || pathname.startsWith(`${path}/`),
            )
          ? 'administration'
          : pathname.startsWith('/recepcao') || pathname === '/agenda'
            ? allowed.includes('reception')
              ? 'reception'
              : 'administration'
            : undefined
  if (specific && allowed.includes(specific)) return specific
  if (preferred && allowed.includes(preferred)) return preferred
  return allowed[0] ?? 'patient'
}
const shortcuts: Record<WorkArea, readonly string[]> = {
  administration: [
    '/administracao',
    '/agenda',
    '/gestao/catalogo',
    '/gestao/indicadores',
    '/gestao/relatorios',
    '/admin/auditoria',
    '/privacidade/solicitacoes',
    '/admin/usuarios',
  ],
  clinical: ['/clinico', '/clinico/agenda', '/agenda/grade'],
  patient: ['/paciente', '/minhas-consultas', '/meu-historico'],
  reception: [
    '/agenda',
    '/recepcao/pacientes/novo',
    '/agenda/espera',
    '/recepcao/exames/enviar',
  ],
}
export function areaDestinations(
  area: WorkArea,
  roles: readonly AppRole[],
  available: ReadonlySet<string>,
  permissions: readonly string[] = [],
) {
  return shortcuts[area].flatMap((href) => {
    const destination = navigationDestinations.find(
      (item) => item.href === href,
    )
    return destination &&
      available.has(href) &&
      canOpenDestination(destination, roles, permissions)
      ? [destination]
      : []
  })
}
