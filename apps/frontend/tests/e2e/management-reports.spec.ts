import { expect, test } from '@playwright/test'
import { managementIds } from '../support/management-api'
import { readyReport, reportIds, setupReportsApi } from '../support/reports-api'

test('FE-036: catálogo, mês/fuso, filtros e prévia com escopo original', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  await page.goto('/gestao/relatorios')
  await expect(page.getByLabel('Data inicial')).toHaveValue('2026-12-01')
  await page.getByLabel('Data inicial').fill('2026-11-01')
  await page.getByLabel('Data final').fill('2026-11-30')
  await page
    .getByLabel('Profissional', { exact: true })
    .selectOption(managementIds.inactiveProfessional)
  await page
    .getByRole('button', { name: 'Gerar relatório', exact: true })
    .click()
  await expect(
    page.getByText('Relatório pronto para baixar', { exact: true }),
  ).toBeVisible()
  expect(api.posts).toHaveLength(1)
  expect(api.posts[0].key).toMatch(/^[a-f0-9-]{36}$/)
  expect(api.posts[0].body.filters).toEqual({
    from: '2026-11-01',
    to: '2026-11-30',
    professionalId: managementIds.inactiveProfessional,
  })
  await expect(page.getByRole('table')).toHaveAccessibleName(
    /01\/11\/2026 a 30\/11\/2026/,
  )
  await page.getByLabel('Data inicial').fill('2026-10-01')
  await expect(page.getByRole('table')).toHaveAccessibleName(
    /01\/11\/2026 a 30\/11\/2026/,
  )
  expect(page.url()).not.toMatch(/download|token|2026-11/)
})
test('FE-036: ciência pessoal obrigatória e tipo novo limpa aceite', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  await page.goto('/gestao/relatorios')
  await page.getByLabel('Tipo de relatório').selectOption('appointments')
  await page
    .getByRole('button', { name: 'Gerar relatório', exact: true })
    .click()
  await expect(
    page.getByRole('form', { name: 'Gerar relatório' }).getByRole('alert'),
  ).toContainText('Confirme a ciência')
  expect(api.posts).toHaveLength(0)
  await page.getByRole('checkbox').check()
  await page.getByLabel('Tipo de relatório').selectOption('indicators')
  await page.getByLabel('Tipo de relatório').selectOption('appointments')
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await page.getByRole('checkbox').check()
  await page
    .getByRole('button', { name: 'Gerar relatório', exact: true })
    .click()
  await expect(
    page.getByText('Relatório pronto para baixar', { exact: true }),
  ).toBeVisible()
  expect(api.posts[0].body.acknowledgePersonalData).toBe(true)
})
test('FE-036: 202 e timeout convertido conservam protocolo até aviso de pronto', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  api.mode = 'async'
  await page.goto('/gestao/relatorios')
  await page
    .getByRole('button', { name: 'Gerar relatório', exact: true })
    .click()
  await expect(page.getByText(/Seu pedido está sendo preparado/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Baixar CSV' })).toHaveCount(0)
  expect(api.posts).toHaveLength(1)
  api.job = readyReport()
  await expect(
    page.getByText('Relatório pronto para baixar', { exact: true }),
  ).toBeVisible({ timeout: 10000 })
  expect(api.posts).toHaveLength(1)
  expect(new URL(page.url()).searchParams.get('jobId')).toBe(reportIds.job)
})
test('FE-036: resultado perdido repete comando com mesmo nonce e evita clique duplicado', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  api.postStatus = 503
  let release!: () => void
  api.hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.goto('/gestao/relatorios')
  await page
    .getByRole('button', { name: 'Gerar relatório', exact: true })
    .dblclick({ force: true })
  await expect.poll(() => api.posts.length).toBe(1)
  release()
  await expect(
    page.getByRole('button', { name: 'Consultar o mesmo pedido' }),
  ).toBeVisible()
  api.hold = null
  api.postStatus = 200
  await page.getByRole('button', { name: 'Consultar o mesmo pedido' }).click()
  await expect(
    page.getByText('Relatório pronto para baixar', { exact: true }),
  ).toBeVisible()
  expect(api.posts).toHaveLength(2)
  expect(api.posts[0]).toEqual(api.posts[1])
})
test('FE-036: paginação reautoriza, não amplia prévia e histórico recupera após sair', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
  await expect(
    page.getByRole('table').getByText('Métrica 10', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('table').getByText('Métrica 11', { exact: true }),
  ).toHaveCount(0)
  const reads = api.getReads.length
  await page
    .getByRole('navigation', { name: 'Páginas da prévia' })
    .getByRole('button', { name: 'Próxima', exact: true })
    .click()
  await expect(
    page.getByRole('table').getByText('Métrica 11', { exact: true }),
  ).toBeVisible()
  expect(api.getReads.length).toBe(reads + 1)
  await page.goto('/gestao/relatorios')
  await page
    .getByRole('button', { name: `Abrir pedido ${reportIds.job}` })
    .click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('button', { name: 'Mais pedidos' }).click()
  await expect(
    page.getByRole('button', { name: `Abrir pedido ${reportIds.last}` }),
  ).toBeVisible()
  expect(api.historyReads.at(-1)).toBe(`?cursor=${reportIds.job}`)
  await page.getByRole('button', { name: 'Voltar ao início' }).click()
  await expect(
    page.getByRole('button', { name: `Abrir pedido ${reportIds.job}` }),
  ).toBeVisible()
})
test('FE-036: link expirado renova uma vez e baixa CSV autenticado sem token no DOM', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  api.linkExpiresOnce = true
  await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar CSV' }).click()
  expect((await download).suggestedFilename()).toBe(
    'relatorio-indicators-2026-12-01.csv',
  )
  expect(api.downloads).toBe(2)
  expect(api.getReads.length).toBe(3)
  await expect(page.locator('a[href*="file-download"]')).toHaveCount(0)
})
test('FE-036: revogação antes de baixar remove prévia e não entrega bytes', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
  await expect(page.getByRole('table')).toBeVisible()
  api.job = {
    ...api.job,
    status: 'failed',
    errorCode: 'AUTHORIZATION_CHANGED',
    preview: undefined,
    downloadToken: undefined,
  }
  await page.getByRole('button', { name: 'Baixar CSV' }).click()
  await expect(page.getByText(/As condições de acesso mudaram/)).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  expect(api.downloads).toBe(0)
})
test('FE-036: arquivo expirado exige novo pedido explícito', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  api.job = {
    ...api.job,
    status: 'failed',
    errorCode: 'EXPIRED',
    preview: undefined,
    downloadToken: undefined,
  }
  await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
  await expect(page.getByText(/O prazo deste arquivo terminou/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Baixar CSV' })).toHaveCount(0)
  expect(api.posts).toHaveLength(0)
})
test('FE-036: outro dono não mostra prévia e URL inválida não é consultada', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  await page.goto(`/gestao/relatorios?jobId=${reportIds.other}`)
  await expect(
    page.getByText(/Este pedido não está disponível para sua conta/),
  ).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await page.goto('/gestao/relatorios?jobId=https://evil.test')
  await expect(
    page.getByRole('heading', { name: 'Pedido inválido' }),
  ).toBeVisible()
  expect(api.getReads).toEqual([reportIds.other])
})
test('FE-036: 403 durante atualização retira resultado e histórico', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
  await expect(page.getByRole('table')).toBeVisible()
  api.jobStatus = 403
  await page.getByRole('button', { name: 'Atualizar pedido' }).click()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Meus pedidos' })).toHaveCount(
    0,
  )
  await expect(
    page.getByRole('button', { name: 'Gerar relatório', exact: true }),
  ).toHaveCount(0)
})
for (const role of ['patient', 'professional', 'receptionist'])
  test(`FE-036: ${role} não consulta relatórios`, async ({ page }) => {
    const api = await setupReportsApi(page, role)
    await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
    await expect(
      page.getByRole('button', { name: 'Gerar relatório', exact: true }),
    ).toHaveCount(0)
    expect(api.historyReads).toHaveLength(0)
    expect(api.getReads).toHaveLength(0)
  })
test('FE-036: erro de catálogo recuperável, filtro inválido e payload inesperado', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  api.catalogStatus = 503
  await page.goto('/gestao/relatorios')
  await expect(
    page.getByRole('heading', { name: 'Relatórios indisponíveis' }),
  ).toBeVisible()
  api.catalogStatus = 200
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await page.getByLabel('Data final').fill('2026-11-01')
  await page
    .getByRole('button', { name: 'Gerar relatório', exact: true })
    .click()
  await expect(page.getByRole('form').getByRole('alert')).toContainText(
    'Informe datas válidas',
  )
  expect(api.posts).toHaveLength(0)
  api.unexpected = true
  await page
    .getByRole('button', { name: `Abrir pedido ${reportIds.job}` })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Pedido indisponível' }),
  ).toBeVisible()
  await expect(page.getByText('SEGREDO INESPERADO')).toHaveCount(0)
})
test('FE-036: HTML não é baixado como CSV', async ({ page }) => {
  const api = await setupReportsApi(page)
  api.mime = 'text/html'
  let downloads = 0
  page.on('download', () => {
    downloads++
  })
  await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
  await page.getByRole('button', { name: 'Baixar CSV' }).click()
  await expect(page.getByText(/O arquivo não pôde ser baixado/)).toBeVisible()
  expect(downloads).toBe(0)
})
test('FE-036: teclado e layout 360/820/1440 sem overflow do viewport', async ({
  page,
}) => {
  await setupReportsApi(page, 'admin')
  await page.goto(`/gestao/relatorios?jobId=${reportIds.job}`)
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByLabel('Especialidade', { exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Profissional', { exact: true })).toBeFocused()
  for (const width of [360, 820, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-fe036-${width}.png`,
      fullPage: true,
    })
  }
})

test('FE-036: sair durante geração impede navegação tardia; histórico recupera após erro', async ({
  page,
}) => {
  const api = await setupReportsApi(page)
  api.historyStatus = 503
  await page.goto('/gestao/relatorios')
  await expect(
    page.getByRole('heading', { name: 'Histórico indisponível' }),
  ).toBeVisible()
  api.historyStatus = 200
  await page.getByRole('button', { name: 'Atualizar histórico' }).click()
  await expect(
    page.getByRole('button', { name: `Abrir pedido ${reportIds.job}` }),
  ).toBeVisible()
  let release!: () => void
  api.hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page
    .getByRole('button', { name: 'Gerar relatório', exact: true })
    .click()
  await expect.poll(() => api.posts.length).toBe(1)
  await page.getByRole('link', { name: 'Indicadores', exact: true }).click()
  await expect(page).toHaveURL(/\/gestao\/indicadores$/)
  release()
  await expect(
    page.getByRole('heading', { name: 'Ocupação da agenda' }),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/gestao\/indicadores$/)
})
