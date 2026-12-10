import { expect, test } from '@playwright/test'
import { adminIds } from '../support/administration-api'
import { auditIds, readyAuditJob, setupAuditApi } from '../support/audit-api'

test('FE-037: DPO consulta cronologia, origem e destaques sem ações clínicas/editáveis', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  await page.goto('/admin/auditoria')
  await expect(page.getByRole('table')).toHaveAccessibleName(
    /ordem cronológica crescente/,
  )
  await expect(
    page.getByText('Acesso de urgência', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Alteração de permissão', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('FixtureBrowser').first()).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Auditoria', exact: true }),
  ).toBeVisible()
  await expect(
    page.locator('a[href*="prontuario"],a[href*="gravacao"],a[href*="anexo"]'),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: /editar|apagar|excluir/i }),
  ).toHaveCount(0)
  expect(api.reads[0].get('from')).toBe('2026-12-01')
  await page.getByText('Detalhes técnicos', { exact: true }).first().click()
  await expect(
    page.getByText('Identificador da requisição').first(),
  ).toBeVisible()
})
test('FE-037: filtros exatos, cursor da fotografia e mudança de filtro reinicia página', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  await page.goto('/admin/auditoria')
  await page
    .getByLabel('ID do usuário (opcional)', { exact: true })
    .fill(adminIds.user)
  await page
    .getByLabel('ID do paciente (opcional)', { exact: true })
    .fill(auditIds.patient)
  await page
    .getByLabel('Código do evento (opcional)', { exact: true })
    .fill('emergency_access.requested')
  await page.getByRole('button', { name: 'Pesquisar eventos' }).click()
  await expect
    .poll(() => api.reads.at(-1)?.get('patientId'))
    .toBe(auditIds.patient)
  await page.getByRole('button', { name: 'Próxima página' }).click()
  await expect(
    page.getByRole('table').getByText('audit.events_read', { exact: true }),
  ).toBeVisible()
  expect(api.reads.at(-1)?.get('cursor')).toMatch(/^cursor\./)
  expect(api.reads.at(-1)?.get('actorId')).toBe(adminIds.user)
  await page
    .getByLabel('Código do evento (opcional)', { exact: true })
    .fill('access.roles_changed')
  await page.getByRole('button', { name: 'Pesquisar eventos' }).click()
  await expect
    .poll(() => api.reads.at(-1)?.get('eventType'))
    .toBe('access.roles_changed')
  expect(api.reads.at(-1)?.has('cursor')).toBe(false)
})
test('FE-037: motivo obrigatório, exportação202 usa pesquisa aplicada e polling avisa pronto', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  await page.goto('/admin/auditoria')
  await page.getByRole('button', { name: 'Solicitar exportação CSV' }).click()
  await expect(
    page.getByRole('form', { name: 'Exportar auditoria' }).getByRole('alert'),
  ).toContainText('Informe um motivo')
  expect(api.posts).toHaveLength(0)
  await page.getByLabel('Data inicial').fill('2026-11-01')
  await page
    .getByLabel('Motivo da exportação', { exact: true })
    .fill('Apuração fictícia de acesso autorizado')
  await page.getByRole('button', { name: 'Solicitar exportação CSV' }).click()
  await expect(page.getByText(/Exportação em preparação/)).toBeVisible()
  expect(api.posts[0].body.from).toBe('2026-12-01')
  expect(api.posts[0].body.reason).toBe(
    'Apuração fictícia de acesso autorizado',
  )
  expect(new URL(page.url()).searchParams.get('jobId')).toBe(auditIds.job)
  expect(page.url()).not.toMatch(/Apura|reason|token/)
  api.job = readyAuditJob()
  await expect(
    page.getByText('Exportação de auditoria pronta', { exact: true }),
  ).toBeVisible({ timeout: 10000 })
  await expect(
    page.getByText('CONTEÚDO DA PRÉVIA QUE NÃO DEVE APARECER'),
  ).toHaveCount(0)
})
test('FE-037: download renova link expirado e permanece auditável sem URL no DOM', async ({
  page,
}) => {
  const api = await setupAuditApi(page, 'admin', false)
  api.job = readyAuditJob()
  api.linkExpiresOnce = true
  await page.goto(`/admin/auditoria?jobId=${auditIds.job}`)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar auditoria CSV' }).click()
  expect((await download).suggestedFilename()).toBe('auditoria.csv')
  expect(api.downloads).toBe(2)
  expect(api.jobReads).toBe(3)
  await expect(page.locator('a[href*="file-download"]')).toHaveCount(0)
})
test('FE-037: pedido incerto repete nonce mesmo com polling de outro protocolo', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  api.postStatus = 503
  await page.goto(`/admin/auditoria?jobId=${auditIds.job}`)
  await page
    .getByLabel('Motivo da exportação', { exact: true })
    .fill('Apuração de desenvolvimento sem dados reais')
  await page.getByRole('button', { name: 'Solicitar exportação CSV' }).click()
  await expect(
    page.getByRole('button', { name: 'Repetir o mesmo pedido' }),
  ).toBeVisible()
  const reads = api.jobReads
  await expect
    .poll(() => api.jobReads, { timeout: 10000 })
    .toBeGreaterThan(reads)
  await expect(
    page.getByRole('button', { name: 'Repetir o mesmo pedido' }),
  ).toBeVisible()
  api.postStatus = 202
  await page.getByRole('button', { name: 'Repetir o mesmo pedido' }).click()
  await expect.poll(() => api.posts.length).toBe(2)
  expect(api.posts[0]).toEqual(api.posts[1])
})
test('FE-037: sem permissão manager não carrega tabela nem expõe link na navegação', async ({
  page,
}) => {
  const api = await setupAuditApi(page, 'manager', false)
  await page.goto('/administracao')
  await expect(
    page.getByRole('heading', { name: 'Sua clínica, organizada', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Auditoria', exact: true }),
  ).toHaveCount(0)
  await page.goto('/admin/auditoria')
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  expect(api.reads).toHaveLength(0)
})

for (const role of ['patient', 'professional', 'receptionist'])
  test(`FE-037: ${role} não ganha auditoria pela permissão isolada`, async ({
    page,
  }) => {
    const api = await setupAuditApi(page, role, true)
    await page.goto('/admin/auditoria')
    await expect(
      page.getByRole('heading', { name: 'Acesso não disponível' }),
    ).toBeVisible()
    expect(api.reads).toHaveLength(0)
    await expect(
      page.getByRole('form', { name: 'Exportar auditoria' }),
    ).toHaveCount(0)
  })
test('FE-037: perda de permissão remove consulta e exportação prontas antes de baixar', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  api.job = readyAuditJob()
  await page.goto(`/admin/auditoria?jobId=${auditIds.job}`)
  await expect(page.getByRole('table')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Baixar auditoria CSV' }),
  ).toBeVisible()
  api.jobStatus = 403
  await page.getByRole('button', { name: 'Baixar auditoria CSV' }).click()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(
    page.getByRole('form', { name: 'Exportar auditoria' }),
  ).toHaveCount(0)
  expect(api.downloads).toBe(0)
})
test('FE-037: vazio/400/refazer e contrato inesperado removem fotografia anterior', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  api.empty = true
  await page.goto('/admin/auditoria')
  await expect(
    page.getByRole('heading', { name: 'Nenhum evento encontrado' }),
  ).toBeVisible()
  api.empty = false
  api.status = 400
  await page.getByRole('button', { name: 'Pesquisar eventos' }).click()
  await expect(
    page.getByText(/A página ou os filtros são inválidos/),
  ).toBeVisible()
  api.status = 200
  await page.getByRole('button', { name: 'Pesquisar desde o início' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  api.unexpected = true
  await page.getByRole('button', { name: 'Pesquisar eventos' }).click()
  await expect(
    page.getByRole('heading', { name: 'Não foi possível pesquisar' }),
  ).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText('SEGREDO CLÍNICO')).toHaveCount(0)
})
test('FE-037: UUID/filtro inválido bloqueia envio e resposta atrasada não restaura página', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  await page.goto('/admin/auditoria')
  await expect(page.getByRole('table')).toBeVisible()
  await page
    .getByLabel('ID do paciente (opcional)', { exact: true })
    .fill('nome-inválido')
  await page.getByRole('button', { name: 'Pesquisar eventos' }).click()
  await expect(
    page.getByRole('form', { name: 'Pesquisar auditoria' }).getByRole('alert'),
  ).toContainText('identificadores UUID')
  expect(api.reads).toHaveLength(1)
  await page.getByLabel('ID do paciente (opcional)', { exact: true }).fill('')
  let release!: () => void
  api.hold = {
    eventType: 'old.request',
    promise: new Promise<void>((resolve) => {
      release = resolve
    }),
  }
  await page
    .getByLabel('Código do evento (opcional)', { exact: true })
    .fill('old.request')
  await page.getByRole('button', { name: 'Pesquisar eventos' }).click()
  await expect
    .poll(() => api.reads.at(-1)?.get('eventType'))
    .toBe('old.request')
  await page
    .getByLabel('Código do evento (opcional)', { exact: true })
    .fill('new.request')
  await page.getByRole('button', { name: 'Pesquisar eventos' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  release()
  expect(api.reads.at(-1)?.get('eventType')).toBe('new.request')
})
test('FE-037: arquivo expirado/404 não oferece bytes nem prévia', async ({
  page,
}) => {
  const api = await setupAuditApi(page)
  api.job = { ...api.job, status: 'failed', errorCode: 'EXPIRED' }
  await page.goto(`/admin/auditoria?jobId=${auditIds.job}`)
  await expect(page.getByText(/O arquivo expirou/)).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Baixar auditoria CSV' }),
  ).toHaveCount(0)
  api.jobStatus = 404
  await page.reload()
  await expect(
    page.getByText('Esta exportação não está disponível para sua conta.'),
  ).toBeVisible()
  expect(api.downloads).toBe(0)
})
test('FE-037: teclado e visual360/820/1440 sem overflow de viewport', async ({
  page,
}) => {
  await setupAuditApi(page, 'admin')
  await page.goto('/admin/auditoria')
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByLabel('ID do usuário (opcional)', { exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(
    page.getByLabel('ID do paciente (opcional)', { exact: true }),
  ).toBeFocused()
  for (const width of [360, 820, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-fe037-${width}.png`,
      fullPage: true,
    })
  }
})
