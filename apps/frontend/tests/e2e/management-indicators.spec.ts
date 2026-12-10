import { expect, test } from '@playwright/test'
import { managementIds, setupManagementApi } from '../support/management-api'

test('FE-035: mês/fuso do servidor, catálogos paginados e filtros com novos denominadores', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  await page.goto('/gestao/indicadores')
  await expect(
    page.getByRole('heading', { name: 'Indicadores', exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('Data inicial')).toHaveValue('2026-12-01')
  await expect(page.getByLabel('Data final')).toHaveValue('2026-12-31')
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Base: 600 minutos de grade elegível.'),
  ).toBeVisible()
  expect(api.professionalPages).toBe(2)
  await expect(
    page
      .getByLabel('Profissional')
      .getByRole('option', { name: 'Profissional anterior (inativo)' }),
  ).toHaveCount(1)
  await page.getByLabel('Data inicial').fill('2026-11-01')
  await page.getByLabel('Data final').fill('2026-11-30')
  await page.getByLabel('Profissional').selectOption(managementIds.professional)
  await page
    .getByLabel('Especialidade', { exact: true })
    .selectOption(managementIds.specialty)
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(page.getByText('75%', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Base: 400 minutos de grade elegível.'),
  ).toBeVisible()
  await expect(page.getByText('01/11/2026 a 30/11/2026')).toBeVisible()
  expect(api.reads.at(-1)?.get('professionalId')).toBe(
    managementIds.professional,
  )
  expect(api.reads.at(-1)?.get('specialtyId')).toBe(managementIds.specialty)
  expect(api.reads.at(-1)?.get('from')).toBe('2026-11-01')
})
test('FE-035: família suprimida não renderiza valores, grupos nem denominadores recebidos', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  api.mode = 'suppressed'
  await page.goto('/gestao/indicadores')
  await expect(
    page.getByRole('heading', { name: 'Dados insuficientes para exibição' }),
  ).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText(/456.?789|GRUPO PROTEGIDO/)).toHaveCount(0)
  await expect(
    page.getByRole('heading', { name: 'Ocupação da agenda' }),
  ).toHaveCount(0)
})
test('FE-035: ausência de base mantém valores indisponíveis e nunca inventa zero', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  api.mode = 'empty'
  await page.goto('/gestao/indicadores')
  await expect(
    page.getByRole('heading', { name: 'Sem dados suficientes no período' }),
  ).toBeVisible()
  await expect(
    page.getByText('Sem dados suficientes', { exact: true }),
  ).toHaveCount(2)
  await expect(page.getByText('0%', { exact: true })).toHaveCount(0)
  await expect(page.getByText(/^Base:/)).toHaveCount(0)
})
test('FE-035: célula suprimida prevalece sobre o conteúdo numérico', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  api.mode = 'cell-suppressed'
  await page.goto('/gestao/indicadores')
  await expect(
    page.getByText('Dados insuficientes para exibição', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText(/654.?321|99.?900%/)).toHaveCount(0)
})
test('FE-035: indisponibilidade com retry e erro posterior removem o resultado antigo', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  api.status = 503
  await page.goto('/gestao/indicadores')
  await expect(
    page.getByRole('heading', { name: 'Painel indisponível' }),
  ).toBeVisible()
  api.status = 200
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  api.status = 503
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(
    page.getByRole('heading', { name: 'Painel indisponível' }),
  ).toBeVisible()
  await expect(page.getByText('50%', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('table')).toHaveCount(0)
})
for (const role of ['patient', 'receptionist', 'professional'])
  test(`FE-035: ${role} não consulta o painel nem carrega catálogos`, async ({
    page,
  }) => {
    const api = await setupManagementApi(page, role)
    await page.goto('/gestao/indicadores')
    await expect(
      page.getByRole('heading', { name: 'Acesso não disponível' }),
    ).toBeVisible()
    expect(api.reads).toHaveLength(0)
    expect(api.contextReads).toBe(0)
    expect(api.professionalPages).toBe(0)
  })
test('FE-035: perda de permissão após consulta remove métricas, tabelas e filtros', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  await page.goto('/gestao/indicadores')
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  api.status = 403
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(
    page.getByRole('form', { name: 'Filtros dos indicadores' }),
  ).toHaveCount(0)
  await expect(page.getByText('50%', { exact: true })).toHaveCount(0)
})
for (const mode of ['mismatch', 'unexpected'])
  test(`FE-035: contrato ${mode} é recusado sem exibir conteúdo`, async ({
    page,
  }) => {
    const api = await setupManagementApi(page)
    api.mode = mode
    await page.goto('/gestao/indicadores')
    await expect(
      page.getByRole('heading', { name: 'Painel indisponível' }),
    ).toBeVisible()
    await expect(page.getByText('50%', { exact: true })).toHaveCount(0)
    await expect(
      page.getByText('NOME CLÍNICO QUE NÃO DEVE APARECER'),
    ).toHaveCount(0)
  })
test('FE-035: resposta anterior atrasada não restaura outro período; skeleton oculta o anterior', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  let release!: () => void
  api.hold = {
    from: '2026-12-01',
    promise: new Promise<void>((resolve) => {
      release = resolve
    }),
  }
  await page.goto('/gestao/indicadores')
  await expect(page.getByText('Atualizando indicadores…')).toBeAttached()
  await page.getByLabel('Data inicial').fill('2026-10-01')
  await page.getByLabel('Data final').fill('2026-10-31')
  await page.getByLabel('Profissional').selectOption(managementIds.professional)
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(page.getByText('75%', { exact: true })).toBeVisible()
  release()
  await expect(page.getByText('01/10/2026 a 31/10/2026')).toBeVisible()
  await expect(page.getByText('50%', { exact: true })).toHaveCount(0)
})
test('FE-035: datas invertidas impedem envio e mantêm contexto do último resultado', async ({
  page,
}) => {
  const api = await setupManagementApi(page)
  await page.goto('/gestao/indicadores')
  await expect(page.getByText('50%', { exact: true })).toBeVisible()
  const reads = api.reads.length
  await page.getByLabel('Data inicial').fill('2026-12-31')
  await page.getByLabel('Data final').fill('2026-12-01')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(
    page
      .getByRole('form', { name: 'Filtros dos indicadores' })
      .getByRole('alert'),
  ).toContainText('Informe datas válidas')
  expect(api.reads).toHaveLength(reads)
})
test('FE-035: administrador encontra o painel pela navegação e usa tabelas equivalentes por teclado', async ({
  page,
}) => {
  await setupManagementApi(page, 'admin')
  await page.goto('/administracao')
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Indicadores', exact: true })
    .click()
  await expect(
    page.getByRole('table', {
      name: /Tabela equivalente ao gráfico · atendimentos concluídos/,
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('table', {
      name: /Tabela equivalente ao gráfico · modalidades/,
    }),
  ).toBeVisible()
  await page.getByLabel('Especialidade', { exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Profissional')).toBeFocused()
  await expect(
    page.getByRole('columnheader', { name: 'Dias no período' }),
  ).toBeVisible()
})
test('FE-035: 360/820/1440px preservam controles, texto e tabelas sem overflow do viewport', async ({
  page,
}) => {
  await setupManagementApi(page)
  for (const width of [360, 820, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto('/gestao/indicadores')
    await expect(page.getByText('50%', { exact: true })).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-fe035-${width}.png`,
      fullPage: true,
    })
  }
})
