import { expect, type Page, test } from '@playwright/test'
import type { AppRole } from '../../src/lib/navigation'
import { id } from '../support/agenda-data'

async function setup(page: Page, roles: AppRole[], authenticated = true) {
  const state = { authenticated, calls: [] as string[], logouts: 0 }
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    if (request.method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 })
    state.calls.push(path)
    const tokens = {
      status: 'authenticated',
      accessToken: 'test-only',
      expiresAt: new Date(Date.now() + 600000).toISOString(),
    }
    if (path === '/v1/auth/refresh')
      return state.authenticated
        ? json(tokens)
        : json({ error: { code: 'UNAUTHENTICATED' } }, 401)
    if (path === '/v1/auth/login') {
      if (roles.some((role) => role !== 'patient'))
        return json(
          {
            status: 'mfa_required',
            challengeId: id(91),
            enrollmentRequired: false,
            expiresAt: tokens.expiresAt,
          },
          202,
        )
      state.authenticated = true
      return json(tokens)
    }
    if (path === '/v1/auth/mfa/verify') {
      state.authenticated = true
      return json(tokens)
    }
    if (path === '/v1/auth/logout') {
      state.authenticated = false
      state.logouts++
      return route.fulfill({ headers, status: 204 })
    }
    if (path === '/v1/me')
      return state.authenticated
        ? json({
            id: id(90),
            patientId: roles.includes('patient') ? id(11) : null,
            roles,
            permissions: [],
            profile: {
              fullName: 'Pessoa Fictícia',
              email: 'pessoa@example.test',
              phone: null,
            },
            consentState: 'active',
          })
        : json({ error: { code: 'UNAUTHENTICATED' } }, 401)
    return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
  })
  return state
}
async function enter(page: Page, internal: boolean, next = '') {
  await page.goto(`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`)
  await page.getByLabel('E-mail ou CPF').fill('pessoa@example.test')
  await page
    .getByLabel('Senha', { exact: true })
    .fill('senha-ficticia-de-teste')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  if (internal) {
    await page.getByLabel('Código do autenticador').fill('123456')
    await page
      .getByRole('button', { name: 'Confirmar código', exact: true })
      .click()
  }
}
for (const [role, path, heading] of [
  ['admin', '/administracao', 'Sua clínica, organizada'],
  ['manager', '/administracao', 'Sua clínica, organizada'],
  ['professional', '/clinico', 'Seu dia de atendimento'],
  ['patient', '/paciente', 'Seu cuidado em um só lugar'],
] as const) {
  test(`FE-043: login ${role} abre área própria e evita chamadas dos outros módulos`, async ({
    page,
  }) => {
    const state = await setup(page, [role], false)
    await enter(page, role !== 'patient')
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    await expect(
      page
        .getByRole('main')
        .getByRole('heading', { name: heading, exact: true }),
    ).toBeVisible()
    const nav = page.getByRole('navigation', {
      name: 'Navegação principal',
      exact: true,
    })
    await expect(nav.getByRole('link')).toHaveCount(
      role === 'patient' || role === 'professional' ? 3 : 4,
    )
    await expect(
      page.getByLabel('Área de trabalho', { exact: true }),
    ).toHaveCount(0)
    expect(
      state.calls.every((call) =>
        [
          '/v1/auth/refresh',
          '/v1/auth/login',
          '/v1/auth/mfa/verify',
          '/v1/me',
          ...(role === 'admin' || role === 'manager'
            ? ['/v1/admin/users']
            : []),
          ...(role === 'patient'
            ? ['/v1/me/appointments', '/v1/me/dependents']
            : []),
          ...(role === 'professional' ? ['/v1/agenda/day'] : []),
        ].includes(call),
      ),
    ).toBe(true)
    if (role === 'manager')
      await expect(
        page.getByRole('link', {
          name: 'Termo de consentimento',
          exact: false,
        }),
      ).toHaveCount(0)
  })
}
test('FE-043: multipapel alterna apenas áreas atribuídas e mantém contexto na conta', async ({
  page,
}) => {
  await setup(page, ['admin', 'professional'])
  await page.goto('/inicio')
  await expect(page).toHaveURL(/\/administracao$/)
  const picker = page.getByLabel('Área de trabalho', { exact: true })
  await expect(picker.getByRole('option')).toHaveCount(2)
  await picker.selectOption('clinical')
  await expect(page).toHaveURL(/\/clinico$/)
  await expect(
    page.getByRole('navigation', { name: 'Navegação principal' }),
  ).not.toContainText('Usuários')
  await page
    .getByRole('complementary')
    .getByRole('link', { name: 'Minha conta', exact: true })
    .click()
  await expect(page).toHaveURL(/\/minha-conta$/)
  await expect(picker).toHaveValue('clinical')
  await page.goto('/clinico')
  await page
    .getByRole('complementary')
    .getByRole('link', { name: 'Minha conta', exact: true })
    .click()
  await expect(picker).toHaveValue('clinical')
})
for (const [role, path] of [
  ['patient', '/administracao'],
  ['admin', '/paciente'],
  ['professional', '/administracao'],
] as const) {
  test(`FE-043: ${role} não abre área ${path} por URL direta`, async ({
    page,
  }) => {
    const state = await setup(page, [role])
    await page.goto(path)
    await expect(
      page.getByRole('heading', { name: 'Acesso não disponível', exact: true }),
    ).toBeVisible()
    expect(
      state.calls.every((call) =>
        ['/v1/auth/refresh', '/v1/me'].includes(call),
      ),
    ).toBe(true)
    await expect(
      page.getByRole('heading', { name: /Sua clínica|Seu cuidado/ }),
    ).toHaveCount(0)
  })
}
test('FE-043: next local autorizado mantém query, externo e rota alheia usam área própria', async ({
  page,
}) => {
  const state = await setup(page, ['professional'], false)
  await enter(page, true, '/clinico?origem=consulta')
  await expect(page).toHaveURL(/\/clinico\?origem=consulta$/)
  await page.getByRole('button', { name: 'Sair da conta', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(state.logouts).toBe(1)
  for (const next of [
    'https://example.test',
    '//example.test',
    '/administracao',
  ]) {
    await enter(page, true, next)
    await expect(page).toHaveURL(/\/clinico$/)
    await page
      .getByRole('button', { name: 'Sair da conta', exact: true })
      .click()
    await expect(page).toHaveURL(/\/login$/)
  }
})
test('FE-043: raiz com sessão ativa entra na área, sessão anônima solicita login', async ({
  page,
}) => {
  const state = await setup(page, ['patient'])
  await page.goto('/')
  await expect(page).toHaveURL(/\/paciente$/)
  state.authenticated = false
  await page.reload()
  await expect(page).toHaveURL(/\/login\?next=/)
  await expect(page.getByLabel('E-mail ou CPF')).toBeVisible()
})
test('FE-043: login já autenticado preserva destino permitido', async ({
  page,
}) => {
  await setup(page, ['admin'])
  await page.goto('/login?next=%2Fadministracao%3Forigem%3Dconvite')
  await expect(page).toHaveURL(/\/administracao\?origem=convite$/)
})
for (const role of ['admin', 'patient', 'professional'] as const) {
  test(`FE-043: ${role} usa menu por teclado em360px e tema sem sobrepor conteúdo`, async ({
    page,
  }) => {
    await setup(page, [role])
    await page.setViewportSize({ width: 360, height: 900 })
    await page.goto('/inicio')
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1 }),
    ).toBeVisible()
    await page
      .getByRole('button', { name: 'Abrir navegação', exact: true })
      .click()
    const menu = page.getByRole('dialog', { name: 'Navegação', exact: true })
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Tema escuro', exact: true }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Abrir navegação', exact: true }),
    ).toBeFocused()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-ux043-${role}-360.png`,
      fullPage: true,
    })
    await page.setViewportSize({ width: 1280, height: 900 })
    await expect(
      page.getByRole('button', { name: 'Tema escuro', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
  })
}
