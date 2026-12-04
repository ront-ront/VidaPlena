import { expect, type Page, test } from '@playwright/test'
import { id } from '../support/agenda-data'
import {
  examPatientId,
  examStamp,
  examTerm,
  fixtureExam,
  fixtureResult,
  issuedExam,
  setupExamsApi,
} from '../support/exams-api'

const url = (documentId?: string) =>
  `/prontuarios/${examPatientId}/exames${documentId ? `?documentId=${documentId}` : ''}`
async function open(page: Page, documentId?: string) {
  await page.goto(url(documentId))
  await expect(
    page.getByRole('heading', { name: 'Exames', exact: true }),
  ).toBeVisible()
}
async function manual(page: Page) {
  await page
    .getByLabel('Declaro que este pedido é particular (TUSS opcional)')
    .check()
  await page
    .getByRole('button', {
      name: 'Adicionar exame sem código TUSS',
      exact: true,
    })
    .click()
  await page
    .getByLabel('Descrição do exame (obrigatória sem TUSS)')
    .fill('Exame particular fictício')
  await page
    .getByLabel('Indicação clínica (obrigatória)')
    .fill('Indicação clínica de teste')
}
async function issue(page: Page) {
  await page
    .getByRole('button', { name: 'Revisar e emitir pedido', exact: true })
    .click()
  await page
    .getByRole('dialog', {
      name: 'Conferir e emitir pedido de exames?',
      exact: true,
    })
    .getByRole('button', { name: 'Confirmar emissão do pedido', exact: true })
    .click()
}
test('FE-025: particular sem TUSS salva rascunho, retoma pela lista/recarga e emite com selo dev', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  await open(page)
  await manual(page)
  await page
    .getByRole('button', { name: 'Salvar rascunho do pedido', exact: true })
    .click()
  await expect(page).toHaveURL(/documentId=/)
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(state.docs.get(id(201))?.payload.exams[0].procedureSnapshot).toBeNull()
  await page.reload()
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveValue(
    'Indicação clínica de teste',
  )
  await issue(page)
  await expect(
    page.getByText('Pedido arquivado e imutável', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Pedidos de exames registrados' }),
  ).toContainText('Sem validade jurídica')
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveCount(
    0,
  )
  expect(state.calls.find((c) => c.path.endsWith('/issue'))?.body).toEqual({
    expectedVersion: 1,
    acknowledgedAllergyIds: [],
  })
})
test('FE-025: TUSS mostra código/descrição, conserva indicação em rejeição e não envia snapshot autoritativo', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  await open(page)
  await page.getByLabel('Código ou descrição TUSS').fill('Alfa')
  await page
    .getByRole('button', { name: 'Buscar exame TUSS', exact: true })
    .click()
  await expect(
    page.getByRole('list', { name: 'Exames TUSS encontrados' }),
  ).toContainText(`${examTerm.code} · ${examTerm.description}`)
  await page
    .getByRole('button', {
      name: `Adicionar exame ${examTerm.code}`,
      exact: true,
    })
    .click()
  await page
    .getByLabel('Indicação clínica (obrigatória)')
    .fill('Justificativa fictícia de TUSS')
  state.invalidTuss = true
  await page
    .getByRole('button', { name: 'Salvar rascunho do pedido', exact: true })
    .click()
  await expect(
    page.getByText('Confira a indicação, descrição e código/versão TUSS.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveValue(
    'Justificativa fictícia de TUSS',
  )
  expect(state.docs.size).toBe(0)
  state.invalidTuss = false
  await page
    .getByRole('button', { name: 'Salvar rascunho do pedido', exact: true })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  const command = state.calls.find(
    (c) => c.method === 'POST' && c.path.endsWith('/documents/drafts'),
  )?.body
  expect(JSON.stringify(command)).not.toContain('procedureSnapshot')
  expect(
    state.docs.get(id(201))?.payload.exams[0].procedureSnapshot?.code,
  ).toBe(examTerm.code)
})
test('FE-025: TUSS é exigido fora de particular e erro por campo mantém linhas preenchidas', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  await open(page)
  await expect(
    page.getByLabel('Declaro que este pedido é particular (TUSS opcional)'),
  ).not.toBeChecked()
  await page
    .getByRole('button', {
      name: 'Adicionar exame sem código TUSS',
      exact: true,
    })
    .click()
  await page
    .getByLabel('Descrição do exame (obrigatória sem TUSS)')
    .fill('Descrição preservada')
  await page
    .getByRole('button', { name: 'Salvar rascunho do pedido', exact: true })
    .click()
  await expect(
    page.getByText('Adicione de 1 a 30 exames', { exact: false }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Indicação clínica (obrigatória)'),
  ).toHaveAttribute('aria-invalid', 'true')
  await expect(
    page.getByLabel('Descrição do exame (obrigatória sem TUSS)'),
  ).toHaveValue('Descrição preservada')
  expect(
    state.calls.filter(
      (c) => c.method === 'POST' && c.path.endsWith('/documents/drafts'),
    ),
  ).toHaveLength(0)
})
test('FE-025: provider indisponível preserva draft sem documento válido', async ({
  page,
}) => {
  const state = await setupExamsApi(page, fixtureExam())
  state.providerMissing = true
  await open(page, id(201))
  await issue(page)
  await expect(
    page.getByText('Emissão indisponível neste ambiente.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveValue(
    'Indicação clínica de teste',
  )
  expect(state.docs.get(id(201))?.status).toBe('draft')
  await expect(
    page.getByText('Assinatura válida', { exact: true }),
  ).toHaveCount(0)
})
test('FE-025: perda de resposta da emissão é reconciliada por GET sem repetir POST', async ({
  page,
}) => {
  const state = await setupExamsApi(page, fixtureExam())
  state.issueLost = true
  await open(page, id(201))
  await issue(page)
  await expect(
    page.getByText('Pedido arquivado e imutável', { exact: true }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.path.endsWith('/issue'))).toHaveLength(1)
})
test('FE-025: conflito compara versão, conserva indicação e exige escolha antes de novo PATCH', async ({
  page,
}) => {
  const state = await setupExamsApi(page, fixtureExam())
  state.patchConflict = true
  await open(page, id(201))
  await page
    .getByLabel('Indicação clínica (obrigatória)')
    .fill('Indicação local preservada')
  await page
    .getByRole('button', { name: 'Salvar rascunho do pedido', exact: true })
    .click()
  await expect(
    page.getByRole('region', { name: 'Comparação do pedido' }),
  ).toContainText('Indicação de outra aba')
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveValue(
    'Indicação local preservada',
  )
  await page
    .getByRole('button', {
      name: 'Manter formulário local para revisão',
      exact: true,
    })
    .click()
  await page
    .getByRole('button', { name: 'Salvar rascunho do pedido', exact: true })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(
    state.calls
      .filter((c) => c.method === 'PATCH')
      .map((c) => c.body.expectedVersion),
  ).toEqual([1, 2])
})
test('FE-025: prazo vem da API, recebimento válido sai da pendência e atualiza pedido/resultados', async ({
  page,
}) => {
  const document = await issuedExam(),
    state = await setupExamsApi(page, document)
  state.pending = true
  state.thresholdDays = 3
  await open(page, id(201))
  const pending = page.getByRole('region', {
    name: 'Pendências de resultados de exames',
  })
  await expect(pending).toContainText('Prazo vigente: 3 dias')
  await expect(
    pending.getByText('Resultado pendente', { exact: true }),
  ).toBeVisible()
  state.results.push(await fixtureResult(900, document))
  const order = state.docs.get(id(201))?.examOrder
  if (order) order.resultReceivedAt = examStamp
  await page
    .getByRole('button', { name: 'Atualizar exames', exact: true })
    .click()
  await expect(
    pending.getByText('Resultado pendente', { exact: true }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('list', { name: 'Pedidos de exames registrados' }),
  ).toContainText('Resultado recebido em')
  const results = page.getByRole('list', {
    name: 'Resultados anexados ao prontuário',
  })
  await expect(results).toContainText('Associado ao pedido')
  await expect(results).toContainText('Solicitante: Dra. Fictícia')
  await expect(
    page.getByRole('button', { name: /enviar|anexar resultado/i }),
  ).toHaveCount(0)
})
test('FE-025: origem externa e imagem autenticada são exibidas sem enviar conteúdo ao otimizador', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  state.results.push(await fixtureResult(900, undefined, true))
  await open(page)
  const results = page.getByRole('list', {
    name: 'Resultados anexados ao prontuário',
  })
  await expect(results).toContainText('Origem externa')
  await expect(results).toContainText('Sem solicitante local')
  await results
    .getByRole('button', { name: 'Visualizar resultado', exact: true })
    .click()
  const image = page.getByRole('img', {
    name: 'Arquivo de imagem do resultado anexado',
    exact: true,
  })
  await expect(image).toHaveAttribute('src', /^blob:/)
  await expect
    .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBe(1)
  await page
    .getByRole('button', { name: 'Fechar resultado', exact: true })
    .click()
  const downloadEvent = page.waitForEvent('download')
  await results
    .getByRole('button', { name: 'Baixar resultado', exact: true })
    .click()
  expect((await downloadEvent).suggestedFilename()).toBe(
    'resultado-externo.png',
  )
  expect(
    state.calls.filter((c) => c.path.startsWith('/v1/file-download/')),
  ).toHaveLength(2)
  expect(
    state.calls
      .filter((c) => c.path.startsWith('/v1/file-download/'))
      .every((c) => c.authorization === 'Bearer test-only'),
  ).toBe(true)
})
test('FE-025: arquivo negado não vira PDF de erro e nova tentativa obtém novo link', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  state.results.push(await fixtureResult(900))
  state.downloadExpired = true
  await open(page)
  await page
    .getByRole('button', { name: 'Visualizar resultado', exact: true })
    .click()
  await expect(
    page.getByText('Não foi possível obter o resultado autorizado.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.getByTitle('PDF do resultado anexado')).toHaveCount(0)
  state.downloadExpired = false
  await page
    .getByRole('button', { name: 'Visualizar resultado', exact: true })
    .click()
  await expect(page.getByTitle('PDF do resultado anexado')).toHaveAttribute(
    'src',
    /^blob:/,
  )
  expect(
    state.calls.filter((c) => c.path.endsWith('/download-link')),
  ).toHaveLength(2)
})
test('FE-025: paginação/filtro de resultados e pedidos usam cursor/escopo no servidor', async ({
  page,
}) => {
  const document = await issuedExam(),
    state = await setupExamsApi(page, document)
  state.docs.set(id(202), await issuedExam(fixtureExam(202)))
  state.documentMore = true
  state.results.push(
    await fixtureResult(900, document),
    await fixtureResult(901),
  )
  state.more = true
  await open(page, id(201))
  const results = page.getByRole('list', {
    name: 'Resultados anexados ao prontuário',
  })
  await expect(results.getByRole('listitem')).toHaveCount(1)
  await page
    .getByRole('button', {
      name: 'Carregar resultados anteriores',
      exact: true,
    })
    .click()
  await expect(results.getByRole('listitem')).toHaveCount(2)
  await page.getByLabel('Somente resultados deste pedido').check()
  await expect(results.getByRole('listitem')).toHaveCount(1)
  expect(
    state.calls.some((c) =>
      c.query.includes(`orderId=${document.examOrder?.id}`),
    ),
  ).toBe(true)
  await page
    .getByRole('button', {
      name: 'Carregar pedidos de exames anteriores',
      exact: true,
    })
    .click()
  await expect(
    page
      .getByRole('list', { name: 'Pedidos de exames registrados' })
      .getByRole('listitem'),
  ).toHaveCount(2)
  expect(state.calls.some((c) => c.query.includes('cursor='))).toBe(true)
})
for (const scope of ['post', 'emergency'])
  test(`FE-025: ${scope} consulta pedido/resultados sem editar ou emitir`, async ({
    page,
  }) => {
    const state = await setupExamsApi(page, issuedExam())
    state.base.scope = scope
    state.base.current = false
    await open(page, id(201))
    await expect(
      page.getByText('Pedido arquivado e imutável', { exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', {
        name: 'Anular pedido de exames',
        exact: true,
      }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Novo pedido', exact: true }),
    ).toHaveCount(0)
  })
test('FE-025: pré-consulta não consulta pedidos/resultados; resposta de outro paciente é recusada', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  state.base.scope = 'pre'
  await page.goto(url())
  await expect(
    page.getByText('Exames restritos na pré-consulta', { exact: true }),
  ).toBeVisible()
  expect(
    state.calls.some((c) =>
      /exam-results|exam-orders|document-types|\/documents/.test(c.path),
    ),
  ).toBe(false)
  state.base.scope = 'during'
  state.results.push(await fixtureResult(900))
  state.wrongResult = true
  await page.reload()
  await expect(
    page.getByText('Não foi possível abrir o prontuário', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Mariana Fictícia', { exact: true })).toHaveCount(
    0,
  )
})
test('FE-025: agenda clínica mostra pendência e abre o pedido sem iniciar atendimento', async ({
  page,
}) => {
  const state = await setupExamsApi(page, issuedExam())
  state.pending = true
  await page.goto('/clinico/agenda')
  const pending = page.getByRole('region', {
    name: 'Pendências de resultados de exames',
  })
  await expect(
    pending.getByText('Resultado pendente', { exact: true }),
  ).toBeVisible()
  await pending
    .getByRole('link', {
      name: 'Consultar pedido de Mariana Fictícia',
      exact: true,
    })
    .click()
  await expect(page).toHaveURL(/\/exames\?documentId=/)
  await expect(
    page.getByText('Pedido arquivado e imutável', { exact: true }),
  ).toBeVisible()
  expect(
    state.calls.some(
      (c) => c.method === 'POST' && c.path === '/v1/clinical/encounters',
    ),
  ).toBe(false)
})
test('FE-025: formulário em memória é recuperado após navegação e nova autorização', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  await open(page)
  await manual(page)
  page.once('dialog', (dialog) => dialog.accept())
  const navigation = page.getByRole('navigation', {
    name: 'Áreas do prontuário',
  })
  await navigation
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  const reads = state.calls.filter(
    (c) => c.path === `/v1/clinical/records/${examPatientId}`,
  ).length
  await navigation.getByRole('link', { name: 'Exames', exact: true }).click()
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveValue(
    'Indicação clínica de teste',
  )
  expect(
    state.calls.filter(
      (c) => c.path === `/v1/clinical/records/${examPatientId}`,
    ).length,
  ).toBeGreaterThan(reads)
  expect(
    await page.evaluate(
      () =>
        Object.values(localStorage).join('') +
        Object.values(sessionStorage).join(''),
    ),
  ).not.toContain('Indicação clínica de teste')
})
test('FE-025: PDF do pedido mantém selo em prévia/download e anulação preserva original', async ({
  page,
}) => {
  const state = await setupExamsApi(page, issuedExam())
  await open(page, id(201))
  const original = structuredClone(state.docs.get(id(201)))
  await page
    .getByRole('button', { name: 'Visualizar PDF', exact: true })
    .click()
  const preview = page.getByRole('dialog', {
    name: 'Prévia do PDF arquivado',
    exact: true,
  })
  await expect(preview).toContainText('Sem validade jurídica')
  await expect(
    preview.getByTitle('PDF do pedido de exames arquivado'),
  ).toHaveAttribute('src', /^blob:/)
  await preview
    .getByRole('button', { name: 'Fechar prévia', exact: true })
    .click()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  expect((await downloadEvent).suggestedFilename()).toBe(
    'exam_order-sem-validade-juridica.pdf',
  )
  await page
    .getByRole('button', { name: 'Anular pedido de exames', exact: true })
    .click()
  const dialog = page.getByRole('dialog', {
    name: 'Anular pedido de exames?',
    exact: true,
  })
  await dialog
    .getByRole('button', { name: 'Confirmar anulação', exact: true })
    .click()
  await expect(dialog).toContainText('Informe a justificativa da anulação.')
  await dialog
    .getByLabel('Justificativa da anulação (obrigatória)')
    .fill('Correção justificada de teste')
  await dialog
    .getByRole('button', { name: 'Confirmar anulação', exact: true })
    .click()
  await expect(
    page.getByText('Documento anulado', { exact: true }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.payload).toEqual(original?.payload)
  expect(state.docs.get(id(201))?.verificationCode).toEqual(
    original?.verificationCode,
  )
})
test('FE-025: autorização revogada impede revelar formulário em memória no retorno', async ({
  page,
}) => {
  const state = await setupExamsApi(page)
  await open(page)
  await manual(page)
  page.once('dialog', (dialog) => dialog.accept())
  const navigation = page.getByRole('navigation', {
    name: 'Áreas do prontuário',
  })
  await navigation
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  state.base.headerFailure = 403
  await navigation.getByRole('link', { name: 'Exames', exact: true }).click()
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveCount(
    0,
  )
})
test('FE-025: tablet/mobile escuros preservam labels, foco e formulário sem overflow', async ({
  page,
}) => {
  await setupExamsApi(page)
  for (const width of [820, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page)
    await manual(page)
    if (width <= 760)
      await page.getByRole('button', { name: 'Abrir navegação' }).click()
    await page.getByRole('button', { name: 'Tema escuro', exact: true }).click()
    if (width <= 760)
      await page.getByRole('button', { name: 'Fechar navegação' }).click()
    await page.getByLabel('Indicação clínica (obrigatória)').focus()
    await expect(
      page.getByLabel('Indicação clínica (obrigatória)'),
    ).toBeFocused()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.evaluate(() => scrollTo(0, 0))
    await page.screenshot({
      path: `/tmp/vidaplena-fe025-${width}-dark.png`,
      fullPage: true,
    })
    if (width === 820) {
      page.once('dialog', (dialog) => dialog.accept())
      await page.reload()
    }
  }
})
