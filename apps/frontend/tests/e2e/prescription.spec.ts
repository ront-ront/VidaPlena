import { expect, type Page, test } from '@playwright/test'
import { id } from '../support/agenda-data'
import {
  fixtureRx,
  issuedRx,
  rxPatientId,
  setupPrescriptionApi,
} from '../support/prescription-api'

const url = (documentId?: string) =>
  `/prontuarios/${rxPatientId}/prescricao${documentId ? `?documentId=${documentId}` : ''}`
async function open(page: Page, documentId?: string) {
  await page.goto(url(documentId))
  await expect(
    page.getByRole('heading', { name: 'Prescrição', exact: true }),
  ).toBeVisible()
}
async function addAndFill(page: Page) {
  await page.getByLabel('Medicamento ou princípio ativo').fill('Alfa')
  await page
    .getByRole('button', { name: 'Buscar medicamento', exact: true })
    .click()
  await page
    .getByRole('button', {
      name: 'Adicionar Medicamento sintético Alfa',
      exact: true,
    })
    .click()
  const group = page.getByRole('group', { name: 'Medicamento 1', exact: true })
  await expect(group.getByLabel('Dose e unidade (obrigatório)')).toHaveValue('')
  await group
    .getByLabel('Dose e unidade (obrigatório)')
    .fill('1 unidade fictícia')
  await group
    .getByLabel('Via de administração (obrigatório)')
    .fill('Via de teste')
  await group.getByLabel('Frequência (obrigatório)').fill('Frequência de teste')
  await group
    .getByLabel('Quantidade e unidade (obrigatório)')
    .fill('1 caixa fictícia')
  await group
    .getByLabel('Orientações', { exact: true })
    .fill('Texto clínico de teste')
}
async function reviewAndIssue(page: Page) {
  await page
    .getByRole('button', { name: 'Revisar alergias e emissão', exact: true })
    .click()
  const dialog = page.getByRole('dialog', {
    name: 'Revisar alergias e confirmar emissão',
    exact: true,
  })
  await dialog
    .getByLabel('Estou ciente do alerta: Alerta sintético Alfa')
    .check()
  await dialog
    .getByRole('button', { name: 'Confirmar emissão', exact: true })
    .click()
}

test('FE-024: busca local, campos/unidades, salvar e retomar rascunho sem inventar dose', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page)
  await open(page)
  await addAndFill(page)
  await expect(
    page.getByRole('button', { name: 'Revisar alergias e emissão' }),
  ).toBeDisabled()
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição' })
    .click()
  await expect(page).toHaveURL(/documentId=/)
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(state.docs.size).toBe(1)
  const saved = [...state.docs.values()][0]
  expect(saved.payload.items[0].dose).toBe('1 unidade fictícia')
  const create = state.calls.find(
    (c) => c.method === 'POST' && c.path.endsWith('/documents/drafts'),
  )
  expect(JSON.stringify(create?.body)).not.toContain('medicationSnapshot')
  await page.reload()
  await expect(page.getByLabel('Dose e unidade (obrigatório)')).toHaveValue(
    '1 unidade fictícia',
  )
  await expect(
    page.getByRole('list', { name: 'Prescrições registradas' }),
  ).toContainText('Rascunho — sem validade jurídica')
})
test('FE-024: erro por campo mantém itens válidos e formulário em falha de gravação', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page)
  await open(page)
  await addAndFill(page)
  await page
    .getByRole('button', { name: 'Inserir medicamento manual para simulação' })
    .click()
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição' })
    .click()
  await expect(
    page.getByText('Adicione de 1 a 30 medicamentos', { exact: false }),
  ).toBeVisible()
  await expect(
    page
      .getByRole('group', { name: 'Medicamento 1', exact: true })
      .getByLabel('Dose e unidade (obrigatório)'),
  ).toHaveValue('1 unidade fictícia')
  expect(state.docs.size).toBe(0)
  await page
    .getByRole('button', { name: 'Remover medicamento 2', exact: true })
    .click()
  state.saveFailure = 400
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição' })
    .click()
  await expect(
    page.getByText('Confira os medicamentos e seus códigos/versões.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.getByLabel('Orientações', { exact: true })).toHaveValue(
    'Texto clínico de teste',
  )
})
test('FE-024: alergia interrompe emissão até ciência explícita e fica registrada no request', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, fixtureRx())
  await open(page, id(201))
  await page.getByRole('button', { name: 'Revisar alergias e emissão' }).click()
  const dialog = page.getByRole('dialog', {
    name: 'Revisar alergias e confirmar emissão',
  })
  await expect(dialog).toContainText('Alerta sintético Alfa')
  await expect(dialog).toContainText('Relatado — ainda não confirmado')
  await expect(
    dialog.getByRole('button', { name: 'Confirmar emissão', exact: true }),
  ).toBeDisabled()
  expect(state.calls.filter((c) => c.path.endsWith('/issue'))).toHaveLength(0)
  await dialog
    .getByLabel('Estou ciente do alerta: Alerta sintético Alfa')
    .check()
  await dialog
    .getByRole('button', { name: 'Confirmar emissão', exact: true })
    .click()
  await expect(
    page.getByText('Prescrição arquivada e imutável', { exact: true }),
  ).toBeVisible()
  expect(state.calls.find((c) => c.path.endsWith('/issue'))?.body).toEqual({
    expectedVersion: 1,
    acknowledgedAllergyIds: [id(60)],
  })
  await expect(page.getByLabel('Dose e unidade (obrigatório)')).toHaveCount(0)
})
test('FE-024: provider indisponível mantém draft e não anuncia documento válido', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, fixtureRx())
  state.providerMissing = true
  await open(page, id(201))
  await reviewAndIssue(page)
  await expect(
    page.getByText('Emissão indisponível neste ambiente.', { exact: false }),
  ).toBeVisible()
  await expect(page.getByLabel('Dose e unidade (obrigatório)')).toHaveValue(
    '1 unidade fictícia',
  )
  expect(state.docs.get(id(201))?.status).toBe('draft')
  await expect(
    page.getByText('Assinatura válida', { exact: true }),
  ).toHaveCount(0)
})
test('FE-024: alergia nova durante emissão exige nova ciência, sem retry automático de POST', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, fixtureRx())
  state.issueConflict = true
  await open(page, id(201))
  await reviewAndIssue(page)
  const dialog = page.getByRole('dialog', {
    name: 'Revisar alergias e confirmar emissão',
  })
  await expect(dialog).toContainText('Novo alerta sintético')
  await expect(
    dialog.getByRole('button', { name: 'Confirmar emissão', exact: true }),
  ).toBeDisabled()
  expect(state.calls.filter((c) => c.path.endsWith('/issue'))).toHaveLength(1)
  await dialog
    .getByLabel('Estou ciente do alerta: Alerta sintético Alfa')
    .check()
  await dialog
    .getByLabel('Estou ciente do alerta: Novo alerta sintético')
    .check()
  await dialog
    .getByRole('button', { name: 'Confirmar emissão', exact: true })
    .click()
  await expect(
    page.getByText('Prescrição arquivada e imutável', { exact: true }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.allergyAcknowledgements).toHaveLength(2)
})
test('FE-024: resposta de emissão perdida é reconciliada por GET sem novo POST', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, fixtureRx())
  state.issueLost = true
  await open(page, id(201))
  await reviewAndIssue(page)
  await expect(
    page.getByText('Prescrição arquivada e imutável', { exact: true }),
  ).toBeVisible()
  expect(state.calls.filter((c) => c.path.endsWith('/issue'))).toHaveLength(1)
})
test('FE-024: selo dev está em lista/prévia/download autenticado; anulação preserva código e conteúdo', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, issuedRx())
  await open(page, id(201))
  await expect(
    page.getByRole('list', { name: 'Prescrições registradas' }),
  ).toContainText('Sem validade jurídica')
  await page
    .getByRole('button', { name: 'Visualizar PDF', exact: true })
    .click()
  const preview = page.getByRole('dialog', {
    name: 'Prévia do PDF arquivado',
    exact: true,
  })
  await expect(preview).toContainText('Sem validade jurídica')
  await expect(
    preview.getByTitle('PDF da prescrição arquivada'),
  ).toHaveAttribute('src', /^blob:/)
  await preview.screenshot({ path: '/tmp/vidaplena-fe024-preview-dev.png' })
  await page.getByRole('button', { name: 'Fechar prévia' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toContain('sem-validade-juridica')
  expect(
    state.calls.filter((c) => c.path.startsWith('/v1/file-download/')),
  ).toHaveLength(2)
  expect(
    state.calls
      .filter((c) => c.path.startsWith('/v1/file-download/'))
      .every((c) => c.authorization === 'Bearer test-only'),
  ).toBe(true)
  const original = structuredClone(state.docs.get(id(201)))
  await page
    .getByRole('button', { name: 'Anular prescrição', exact: true })
    .click()
  const dialog = page.getByRole('dialog', {
    name: 'Anular prescrição?',
    exact: true,
  })
  await dialog.getByRole('button', { name: 'Confirmar anulação' }).click()
  await expect(dialog).toContainText('Informe a justificativa da anulação.')
  await dialog
    .getByLabel('Justificativa da anulação (obrigatória)')
    .fill('Correção justificada de teste')
  await dialog.getByRole('button', { name: 'Confirmar anulação' }).click()
  await expect(
    page.getByText('Documento anulado', { exact: true }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.verificationCode).toBe(
    original?.verificationCode,
  )
  expect(state.docs.get(id(201))?.payload).toEqual(original?.payload)
  await expect(
    page.getByRole('list', { name: 'Prescrições registradas' }),
  ).toContainText('Anulado')
})
test('FE-024: download recusado pede novo acesso e não abre conteúdo de erro como PDF', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, issuedRx())
  state.downloadExpired = true
  await open(page, id(201))
  await page
    .getByRole('button', { name: 'Visualizar PDF', exact: true })
    .click()
  await expect(
    page.getByText('Não foi possível obter o PDF autorizado.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.getByTitle('PDF da prescrição arquivada')).toHaveCount(0)
  state.downloadExpired = false
  await page
    .getByRole('button', { name: 'Visualizar PDF', exact: true })
    .click()
  await expect(page.getByTitle('PDF da prescrição arquivada')).toBeVisible()
  expect(
    state.calls.filter((c) => c.path.endsWith('/download-link')),
  ).toHaveLength(2)
})
test('FE-024: reuso cria nova cópia, edição não faz PATCH no original e substituição é explícita', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, issuedRx())
  await open(page, id(201))
  const original = structuredClone(state.docs.get(id(201)))
  await page
    .getByRole('button', { name: 'Reusar como novo rascunho', exact: true })
    .click()
  await expect(page).toHaveURL(
    /documentId=60000000-0000-4000-8000-000000000202/,
  )
  await page
    .getByLabel('Dose e unidade (obrigatório)')
    .fill('Dose corrigida de teste')
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição' })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(state.docs.get(id(201))).toEqual(original)
  expect(
    state.calls
      .filter((c) => c.method === 'PATCH')
      .every((c) => c.path.includes(id(202))),
  ).toBe(true)
  await reviewAndIssue(page)
  await page
    .getByRole('button', { name: 'Conferir original para substituição' })
    .click()
  await page
    .getByLabel('Justificativa da substituição (obrigatória)')
    .fill('Ajuste fictício com substituta')
  await page
    .getByRole('button', { name: 'Confirmar substituição do original' })
    .click()
  await expect(
    page.getByText('Original anulado com a nova prescrição vinculada', {
      exact: false,
    }),
  ).toBeVisible()
  expect(state.docs.get(id(201))?.voidEvent?.replacementDocumentId).toBe(
    id(202),
  )
  expect(state.docs.get(id(201))?.payload).toEqual(original?.payload)
})
test('FE-024: conflito de versão preserva linhas, compara servidor e só salva após escolha', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, fixtureRx())
  await open(page, id(201))
  state.patchConflict = true
  await page
    .getByLabel('Dose e unidade (obrigatório)')
    .fill('Dose local para preservar')
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição' })
    .click()
  await expect(
    page.getByRole('region', { name: 'Comparação da prescrição' }),
  ).toContainText('Dose de outra aba')
  await expect(page.getByLabel('Dose e unidade (obrigatório)')).toHaveValue(
    'Dose local para preservar',
  )
  await page
    .getByRole('button', { name: 'Manter formulário local para revisão' })
    .click()
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição' })
    .click()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(
    state.calls
      .filter((c) => c.method === 'PATCH')
      .map((c) => c.body.expectedVersion),
  ).toEqual([1, 2])
})
for (const scope of ['post', 'emergency'])
  test(`FE-024: ${scope} lê emitido e não oferece escrita/anulação`, async ({
    page,
  }) => {
    const state = await setupPrescriptionApi(page, issuedRx())
    state.scope = scope
    state.current = false
    await open(page, id(201))
    await expect(
      page.getByText('Prescrição arquivada e imutável', { exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Anular prescrição', exact: true }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('button', {
        name: 'Reusar como novo rascunho',
        exact: true,
      }),
    ).toHaveCount(0)
  })
test('FE-024: pré-consulta não consulta documentos; resposta de outro paciente é recusada', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page, fixtureRx())
  state.scope = 'pre'
  await page.goto(url(id(201)))
  await expect(
    page.getByText('Prescrições restritas na pré-consulta', { exact: true }),
  ).toBeVisible()
  expect(state.calls.some((c) => c.path.includes('/clinical/documents/'))).toBe(
    false,
  )
  state.scope = 'during'
  state.wrong = true
  await page.reload()
  await expect(
    page.getByText('Não foi possível abrir o prontuário', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Mariana Fictícia', { exact: true })).toHaveCount(
    0,
  )
})
test('FE-024: navegação avisa sobre formulário e recupera somente em memória após nova autorização', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page)
  await open(page)
  await addAndFill(page)
  page.once('dialog', (dialog) => dialog.accept())
  await page
    .getByRole('navigation', { name: 'Áreas do prontuário' })
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(page).toHaveURL(`/prontuarios/${rxPatientId}`)
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  const previousReads = state.calls.filter(
    (c) => c.path === `/v1/clinical/records/${rxPatientId}`,
  ).length
  await page
    .getByRole('navigation', { name: 'Áreas do prontuário' })
    .getByRole('link', { name: 'Prescrições', exact: true })
    .click()
  await expect(page.getByLabel('Dose e unidade (obrigatório)')).toHaveValue(
    '1 unidade fictícia',
  )
  await expect(
    page.getByText('Há um formulário não sincronizado nesta aba.', {
      exact: false,
    }),
  ).toBeVisible()
  expect(
    state.calls.filter((c) => c.path === `/v1/clinical/records/${rxPatientId}`)
      .length,
  ).toBeGreaterThan(previousReads)
  expect(
    state.calls.some(
      (c) => c.method === 'POST' && c.path.endsWith('/documents/drafts'),
    ),
  ).toBe(false)
  expect(
    await page.evaluate(
      () =>
        Object.values(localStorage).join('') +
        Object.values(sessionStorage).join(''),
    ),
  ).not.toContain('1 unidade fictícia')
})
test('FE-024: controlados não são adicionados e interface tablet/mobile mantém labels/teclado', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page)
  state.controlled = true
  await open(page)
  await page
    .getByRole('button', { name: 'Buscar medicamento', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Adicionar Medicamento sintético Alfa' }),
  ).toBeDisabled()
  await expect(
    page.getByText('Controlado — emissão indisponível nesta versão', {
      exact: true,
    }),
  ).toBeVisible()
  state.controlled = false
  for (const width of [820, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(url())
    await addAndFill(page)
    await page.getByLabel('Dose e unidade (obrigatório)').focus()
    await expect(page.getByLabel('Dose e unidade (obrigatório)')).toBeFocused()
    const inputBounds = await page
      .getByLabel('Medicamento ou princípio ativo')
      .boundingBox()
    const buttonBounds = await page
      .getByRole('button', { name: 'Buscar medicamento', exact: true })
      .boundingBox()
    expect(
      inputBounds &&
        buttonBounds &&
        (inputBounds.y + inputBounds.height <= buttonBounds.y ||
          inputBounds.x + inputBounds.width <= buttonBounds.x),
    ).toBe(true)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.evaluate(() => scrollTo(0, 0))
    await page.screenshot({
      path: `/tmp/vidaplena-fe024-${width}.png`,
      fullPage: true,
    })
    if (width === 820) {
      page.once('dialog', (dialog) => dialog.accept())
      await page.reload()
    }
  }
})
test('FE-024: buffer não é revelado quando a autorização é revogada durante navegação', async ({
  page,
}) => {
  const state = await setupPrescriptionApi(page)
  await open(page)
  await addAndFill(page)
  page.once('dialog', (dialog) => dialog.accept())
  const navigation = page.getByRole('navigation', {
    name: 'Áreas do prontuário',
  })
  await navigation
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(page).toHaveURL(`/prontuarios/${rxPatientId}`)
  await expect(
    page.getByRole('heading', { name: 'Histórico clínico', exact: true }),
  ).toBeVisible()
  state.headerFailure = 403
  await navigation
    .getByRole('link', { name: 'Prescrições', exact: true })
    .click()
  await expect(
    page.getByText('Acesso ao prontuário indisponível', { exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('Dose e unidade (obrigatório)')).toHaveCount(0)
  await expect(page.getByText('Mariana Fictícia', { exact: true })).toHaveCount(
    0,
  )
})
