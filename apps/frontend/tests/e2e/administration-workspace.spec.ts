import { expect, test } from '@playwright/test'
import { adminIds, setupAdministrationApi } from '../support/administration-api'

const options = (page: import('@playwright/test').Page) =>
  page.getByRole('navigation', { name: 'Opções de Equipe e serviços' })

test('FE-044: convites, perfil profissional e publicação de horários na mesma área', async ({
  page,
}) => {
  const api = await setupAdministrationApi(page)
  await page.goto('/administracao')
  await expect(
    page
      .getByRole('navigation', { name: 'Seções de Administração' })
      .getByRole('link'),
  ).toHaveCount(4)
  await page
    .getByRole('button', { name: 'Convidar usuário', exact: true })
    .click()
  await page
    .getByLabel('Nome completo', { exact: true })
    .fill('Profissional Convidado')
  await page.getByLabel('E-mail', { exact: true }).fill('novo@example.test')
  await page.locator('#invite-role').selectOption('professional')
  await page
    .getByRole('button', { name: 'Enviar convite', exact: true })
    .click()
  await expect(
    page.getByText(
      'Convite enviado. A pessoa receberá um link para definir a senha.',
      { exact: true },
    ),
  ).toBeVisible()
  await options(page)
    .getByRole('link', { name: 'Profissionais, especialidades e salas' })
    .click()
  await expect(page).toHaveURL(/\/administracao\?section=catalog$/)
  await page
    .getByRole('navigation', { name: 'Seções do catálogo' })
    .getByRole('button', { name: 'Profissionais', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Adicionar profissional', exact: true })
    .first()
    .click()
  await page
    .getByLabel('Conta profissional', { exact: true })
    .selectOption(adminIds.account)
  await page.getByLabel('Conselho', { exact: true }).fill('CRM')
  await page.getByLabel('Número do registro', { exact: true }).fill('1234')
  await page.getByLabel('UF do conselho').selectOption('CE')
  await page
    .getByRole('checkbox', { name: 'Clínica geral', exact: true })
    .check()
  await page
    .getByRole('button', { name: 'Salvar cadastro', exact: true })
    .click()
  await expect(
    page.getByText(
      'Cadastro salvo. As próximas marcações já usam a oferta atualizada.',
      { exact: true },
    ),
  ).toBeVisible()
  await options(page)
    .getByRole('link', { name: 'Horários de atendimento', exact: true })
    .click()
  await page
    .getByLabel('Profissional', { exact: true })
    .selectOption(adminIds.professional)
  await expect(page.getByText(/Versão publicada 1/)).toBeVisible()
  await page
    .getByRole('button', { name: 'Adicionar faixa', exact: false })
    .first()
    .click()
  const monday = page.getByRole('group', {
    name: 'Faixa 1 de Segunda-feira',
    exact: true,
  })
  await monday.getByLabel('Início', { exact: true }).fill('08:00')
  await monday.getByLabel('Término', { exact: true }).fill('12:00')
  await monday.getByLabel('Vigência a partir de').fill('2026-01-01')
  await page
    .getByRole('button', { name: 'Publicar grade', exact: true })
    .click()
  await expect(page.getByText('Grade publicada', { exact: true })).toBeVisible()
  expect(
    api.calls.find((c) => c.path === '/v1/admin/users' && c.method === 'POST')
      ?.body.role,
  ).toBe('professional')
  expect(api.professionals[0].userId).toBe(adminIds.account)
  expect(api.rules[0].localStart).toBe('08:00')
  await expect(page).toHaveURL(/\/administracao\?section=schedule$/)
})

test('FE-044: publica termo e segue para cadastro no mesmo workspace', async ({
  page,
}) => {
  const api = await setupAdministrationApi(page)
  await page.goto('/administracao?section=terms')
  await expect(
    page.getByRole('heading', { name: 'Nenhum termo publicado' }),
  ).toBeVisible()
  await page.getByLabel('Versão', { exact: true }).fill('teste-v1')
  await page
    .getByLabel('Texto completo do termo', { exact: true })
    .fill('Termo demonstrativo para teste isolado.')
  await page.getByRole('button', { name: 'Revisar publicação' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar publicação' })
    .click()
  await expect(page.getByText('Termo publicado', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Ir para cadastro de paciente' }).click()
  await expect(page).toHaveURL(/\/administracao\?section=patient$/)
  await expect(
    page.getByLabel('Texto completo do termo', { exact: true }),
  ).toHaveValue(api.current?.body ?? '')
  expect(
    api.calls.filter(
      (c) => c.path === '/v1/admin/consent-documents' && c.method === 'POST',
    ),
  ).toHaveLength(1)
})

test('FE-044: recusar saída preserva convite e aceitar descarta sem gravar', async ({
  page,
}) => {
  const api = await setupAdministrationApi(page)
  await page.goto('/administracao?section=users')
  await page
    .getByRole('button', { name: 'Convidar usuário', exact: true })
    .click()
  await page
    .getByLabel('Nome completo', { exact: true })
    .fill('Rascunho de convite')
  page.once('dialog', (dialog) => dialog.dismiss())
  await options(page)
    .getByRole('link', { name: 'Horários de atendimento' })
    .click()
  await expect(page.getByLabel('Nome completo', { exact: true })).toHaveValue(
    'Rascunho de convite',
  )
  await expect(page).toHaveURL(/section=users$/)
  page.once('dialog', (dialog) => dialog.accept())
  await options(page)
    .getByRole('link', { name: 'Horários de atendimento' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Grade de atendimento', exact: true }),
  ).toBeVisible()
  expect(
    api.calls.filter(
      (c) => c.method === 'POST' && c.path === '/v1/admin/users',
    ),
  ).toHaveLength(0)
})

test('FE-044: botão Voltar respeita alterações e mantém o contexto após recusa', async ({
  page,
}) => {
  await setupAdministrationApi(page)
  await page.goto('/administracao?section=users')
  await options(page)
    .getByRole('link', { name: 'Profissionais, especialidades e salas' })
    .click()
  await page
    .getByRole('button', { name: 'Adicionar especialidade', exact: true })
    .first()
    .click()
  await page
    .getByLabel('Nome', { exact: true })
    .fill('Especialidade ainda não salva')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.goBack()
  await expect(page).toHaveURL(/section=catalog$/)
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue(
    'Especialidade ainda não salva',
  )
  page.once('dialog', (dialog) => dialog.accept())
  await options(page).getByRole('link', { name: 'Contas e convites' }).click()
  await expect(
    page.getByRole('heading', { name: 'Usuários internos' }),
  ).toBeVisible()
})

test('FE-044: operação em curso impede trocar de painel e evita convite duplicado', async ({
  page,
}) => {
  const api = await setupAdministrationApi(page)
  let release = () => {}
  api.hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.goto('/administracao')
  await page
    .getByRole('button', { name: 'Convidar usuário', exact: true })
    .click()
  await page
    .getByLabel('Nome completo', { exact: true })
    .fill('Pessoa Fictícia')
  await page.getByLabel('E-mail', { exact: true }).fill('ficticia@example.test')
  await page
    .getByRole('button', { name: 'Enviar convite', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Enviar convite', exact: true }),
  ).toBeDisabled()
  await options(page)
    .getByRole('link', { name: 'Horários de atendimento' })
    .click()
  await expect(
    page.getByText('Aguarde a operação terminar antes de sair desta seção.', {
      exact: true,
    }),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/administracao$/)
  release()
  await expect(
    page.getByText(
      'Convite enviado. A pessoa receberá um link para definir a senha.',
      { exact: true },
    ),
  ).toBeVisible()
  await options(page)
    .getByRole('link', { name: 'Horários de atendimento' })
    .click()
  await expect(page).toHaveURL(/section=schedule$/)
  expect(
    api.calls.filter(
      (c) => c.method === 'POST' && c.path === '/v1/admin/users',
    ),
  ).toHaveLength(1)
})

for (const section of [
  'terms',
  'document-types',
  'patient',
  '../../admin/termos',
  'unknown',
]) {
  test(`FE-044: gestor não monta painel sem permissão ${section}`, async ({
    page,
  }) => {
    const api = await setupAdministrationApi(page, 'manager')
    await page.goto(`/administracao?section=${encodeURIComponent(section)}`)
    await expect(
      page.getByRole('heading', { name: 'Acesso não disponível' }),
    ).toBeVisible()
    await expect(
      page
        .getByRole('navigation', { name: 'Seções de Administração' })
        .getByRole('link'),
    ).toHaveCount(3)
    expect(
      api.calls.every((c) => ['/v1/auth/refresh', '/v1/me'].includes(c.path)),
    ).toBe(true)
  })
}

test('FE-044: falha de usuários permite retry e não impede outras seções', async ({
  page,
}) => {
  const api = await setupAdministrationApi(page)
  api.usersError = true
  await page.goto('/administracao')
  await expect(
    page.getByRole('heading', { name: 'Não foi possível listar usuários' }),
  ).toBeVisible()
  api.usersError = false
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByText('Dra. Fictícia', { exact: true })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Seções de Administração' })
    .getByRole('link', { name: 'Pacientes', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Cadastrar paciente presencialmente' }),
  ).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Opções de Pacientes' })
    .getByRole('link', { name: 'Importar pacientes', exact: true })
    .click()
  await expect(page.getByLabel('Sistema de origem')).toBeVisible()
  await expect(page).toHaveURL(/section=patients-import$/)
})

test('FE-044: link legado para horários mantém profissional e continua editável isoladamente', async ({
  page,
}) => {
  await setupAdministrationApi(page)
  await page.goto(`/agenda/grade?professionalId=${adminIds.professional}`)
  await expect(page.getByLabel('Profissional', { exact: true })).toHaveValue(
    adminIds.professional,
  )
  await expect(page.getByText(/Versão publicada 1/)).toBeVisible()
  await page.goto(
    `/administracao?section=schedule&professionalId=${adminIds.professional}`,
  )
  await expect(page.getByText(/Versão publicada 1/)).toBeVisible()
  await expect(page.getByLabel('Profissional', { exact: true })).toHaveValue(
    adminIds.professional,
  )
})

test('FE-044: Voltar para outra rota mantém formulário ao recusar e sai ao confirmar', async ({
  page,
}) => {
  await setupAdministrationApi(page)
  await page.goto('/agenda/grade')
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Administração', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Convidar usuário', exact: true })
    .click()
  await page
    .getByLabel('Nome completo', { exact: true })
    .fill('Convite preservado')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.evaluate(() => window.history.back())
  await expect(page).toHaveURL(/\/administracao$/)
  await expect(page.getByLabel('Nome completo', { exact: true })).toHaveValue(
    'Convite preservado',
  )
  page.once('dialog', (dialog) => dialog.accept())
  await page.evaluate(() => window.history.back())
  await expect(page).toHaveURL(/\/agenda\/grade$/)
  await expect(
    page.getByRole('heading', { name: 'Grade de atendimento' }),
  ).toBeVisible()
})

for (const width of [360, 820, 1280]) {
  test(`FE-044: administração e navegação de seções sem overflow em${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await setupAdministrationApi(page)
    await page.goto('/administracao?section=catalog')
    const link = options(page).getByRole('link', {
      name: 'Horários de atendimento',
      exact: true,
    })
    await link.focus()
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('heading', { name: 'Grade de atendimento' }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-ux044-admin-${width}.png`,
      fullPage: true,
    })
  })
}
