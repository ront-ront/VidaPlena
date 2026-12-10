import { expect, test } from '@playwright/test'
import { privacyIds, setupPrivacyApi } from '../support/privacy-api'

test('FE-038: resumo de toda fila, filtros, cursor e metadados de consentimento', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page)
  await page.goto('/privacidade/solicitacoes')
  await expect(page.getByText('56', { exact: true })).toBeVisible()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(3)
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
    .click()
  await expect(page.getByText('Revogação · versão v2')).toBeVisible()
  expect(api.consentReads.at(-1)?.get('patientId')).toBe(privacyIds.patient)
  await page.getByLabel('Manifestação', { exact: true }).selectOption('accept')
  await expect(page.getByText('Aceite · versão v2')).toBeVisible()
  await page.getByRole('button', { name: 'Mais consentimentos' }).click()
  await expect(page.getByText('Aceite · versão v1')).toBeVisible()
  expect(api.consentReads.at(-1)?.has('cursor')).toBe(true)
  await page.getByRole('button', { name: 'Mais solicitações' }).click()
  await expect(
    page.getByRole('button', {
      name: `Revisar solicitação ${privacyIds.erasure}`,
    }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Histórico de consentimentos' }),
  ).toHaveCount(0)
  await page.getByLabel('Tipo de solicitação').selectOption('correction')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(
    page.getByRole('button', {
      name: `Revisar solicitação ${privacyIds.correction}`,
    }),
  ).toBeVisible()
  expect(api.queueReads.at(-1)?.get('kind')).toBe('correction')
  expect(api.queueReads.at(-1)?.has('cursor')).toBe(false)
})
test('FE-038: admin fallback vê aviso/fila e jamais consulta consentimentos', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page, 'admin', false)
  await page.goto('/privacidade/solicitacoes')
  await expect(
    page.getByText('Nenhum DPO está designado', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Revisar solicitação' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Histórico de consentimentos' }),
  ).toHaveCount(0)
  expect(api.consentReads).toHaveLength(0)
  await expect(
    page.getByRole('link', { name: 'Designar DPO em Usuários' }),
  ).toHaveAttribute('href', '/admin/usuarios')
})
test('FE-038: explicação obrigatória e confirmação única com pacote limitado ao titular', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page)
  await page.goto('/privacidade/solicitacoes')
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
    .click()
  await page.getByRole('button', { name: 'Confirmar decisão' }).click()
  await expect(
    page.getByRole('form', { name: 'Decidir solicitação' }).getByRole('alert'),
  ).toContainText('campo não pode ficar em branco')
  expect(api.posts).toHaveLength(0)
  await page
    .getByLabel('Explicação da decisão', { exact: true })
    .fill('Pedido validado para teste fictício')
  let release!: () => void
  api.postHold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page
    .getByRole('button', { name: 'Confirmar decisão' })
    .dblclick({ force: true })
  await expect.poll(() => api.posts.length).toBe(1)
  release()
  await expect(
    page.getByText('Decisão registrada', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText(
      /Pacote de cadastro e consentimentos disponibilizado ao titular/,
    ),
  ).toBeVisible()
  await expect(
    page.getByRole('form', { name: 'Decidir solicitação' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: /baixar|excluir/i }),
  ).toHaveCount(0)
  await page.getByLabel('Situação', { exact: true }).selectOption('resolved')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
    .click()
  await expect(page.getByText(/Responsável:/)).toBeVisible()
  await expect(
    page.getByRole('form', { name: 'Decidir solicitação' }),
  ).toHaveCount(0)
})
test('FE-038: correção só encaminha/nega e eliminação preserva sem excluir', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page)
  await page.goto('/privacidade/solicitacoes')
  await page
    .getByRole('button', {
      name: `Revisar solicitação ${privacyIds.correction}`,
    })
    .click()
  await expect(
    page.getByLabel('Decisão', { exact: true }).getByRole('option'),
  ).toHaveCount(2)
  await expect(
    page
      .getByLabel('Decisão', { exact: true })
      .getByRole('option', { name: 'Aprovar', exact: true }),
  ).toHaveCount(0)
  await page.getByLabel('Tipo de solicitação').selectOption('erasure')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.erasure}` })
    .click()
  await expect(
    page.getByLabel('Decisão', { exact: true }).getByRole('option'),
  ).toHaveCount(1)
  await expect(
    page.getByText(/A eliminação depende de validação jurídica/),
  ).toBeVisible()
  await page
    .getByLabel('Explicação da decisão', { exact: true })
    .fill('Guarda obrigatória sob análise jurídica')
  await page.getByRole('button', { name: 'Confirmar decisão' }).click()
  await expect(
    page.getByText('Decisão registrada', { exact: true }),
  ).toBeVisible()
  expect(api.posts[0].body.decision).toBe('retained')
  await expect(page.getByText(/Nenhum dado foi excluído/)).toBeVisible()
})
for (const status of [409, 503])
  test(`FE-038: decisão ${status} reconcilia fila sem repetição automática`, async ({
    page,
  }) => {
    const api = await setupPrivacyApi(page)
    api.postStatus = status
    await page.goto('/privacidade/solicitacoes')
    await page
      .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
      .click()
    await page
      .getByLabel('Explicação da decisão', { exact: true })
      .fill('Análise fictícia de solicitação')
    await page.getByRole('button', { name: 'Confirmar decisão' }).click()
    await expect(
      page.getByRole('heading', { name: 'Revise o estado do pedido' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', {
        name: `Revisar solicitação ${privacyIds.access}`,
      }),
    ).toHaveCount(0)
    expect(api.posts).toHaveLength(1)
    await expect(
      page.getByText('Decisão registrada', { exact: true }),
    ).toHaveCount(0)
  })
test('FE-038: perda de permissão remove fila, recibo e consentimentos', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page)
  await page.goto('/privacidade/solicitacoes')
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
    .click()
  await expect(page.getByText('Revogação · versão v2')).toBeVisible()
  api.status = 403
  await page.getByRole('button', { name: 'Atualizar fila' }).click()
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(
    page.getByRole('heading', { name: 'Histórico de consentimentos' }),
  ).toHaveCount(0)
})
test('FE-038: admin sem grant perde fallback quando há DPO designado', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page, 'admin', false)
  api.fallback = false
  await page.goto('/privacidade/solicitacoes')
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  expect(api.consentReads).toHaveLength(0)
})
for (const role of ['manager', 'patient', 'professional', 'receptionist'])
  test(`FE-038: ${role} sem concessão não acessa fila`, async ({ page }) => {
    const api = await setupPrivacyApi(page, role, false)
    await page.goto('/privacidade/solicitacoes')
    await expect(
      page.getByRole('heading', { name: 'Acesso não disponível' }),
    ).toBeVisible()
    expect(api.queueReads).toHaveLength(0)
  })
test('FE-038: resposta inesperada e consentimento de outro paciente são recusados', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page)
  api.unexpected = true
  await page.goto('/privacidade/solicitacoes')
  await expect(
    page.getByRole('heading', { name: 'Não foi possível carregar a fila' }),
  ).toBeVisible()
  await expect(page.getByText('SEGREDO NÃO PERMITIDO')).toHaveCount(0)
  api.unexpected = false
  api.consentMismatch = true
  await page.getByRole('button', { name: 'Atualizar fila' }).click()
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Histórico indisponível' }),
  ).toBeVisible()
  await expect(page.getByText('Revogação · versão v2')).toHaveCount(0)
})
test('FE-038: resposta anterior atrasada não restaura fila fora do filtro', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page)
  await page.goto('/privacidade/solicitacoes')
  let release!: () => void
  api.hold = {
    kind: 'access',
    promise: new Promise<void>((resolve) => {
      release = resolve
    }),
  }
  await page.getByLabel('Tipo de solicitação').selectOption('access')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect.poll(() => api.queueReads.at(-1)?.get('kind')).toBe('access')
  await page.getByLabel('Tipo de solicitação').selectOption('erasure')
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(
    page.getByRole('button', {
      name: `Revisar solicitação ${privacyIds.erasure}`,
    }),
  ).toBeVisible()
  release()
  await expect(
    page.getByRole('button', {
      name: `Revisar solicitação ${privacyIds.access}`,
    }),
  ).toHaveCount(0)
})
test('FE-038: vazio, vencidos e visual360/820/1440 por teclado', async ({
  page,
}) => {
  const api = await setupPrivacyApi(page, 'admin', true)
  await page.goto('/privacidade/solicitacoes')
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByLabel('Tipo de solicitação').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Situação', { exact: true })).toBeFocused()
  for (const width of [360, 820, 1440]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-fe038-${width}.png`,
      fullPage: true,
    })
  }
  await page
    .getByRole('button', { name: `Revisar solicitação ${privacyIds.access}` })
    .click()
  await expect(page.getByText('Revogação · versão v2')).toBeVisible()
  await page.screenshot({
    path: '/tmp/vidaplena-fe038-detail-1440.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 360, height: 1000 })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe038-detail-360.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByLabel('Somente prazos vencidos').check()
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect.poll(() => api.queueReads.at(-1)?.get('overdue')).toBe('true')
  await page.getByLabel('Situação', { exact: true }).selectOption('resolved')
  await expect(page.getByLabel('Somente prazos vencidos')).not.toBeChecked()
  await page.getByRole('button', { name: 'Aplicar filtros' }).click()
  await expect(
    page.getByRole('heading', { name: 'Nenhuma solicitação neste recorte' }),
  ).toBeVisible()
})
