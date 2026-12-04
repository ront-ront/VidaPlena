import { expect, type Page, test } from '@playwright/test'
import { id } from '../support/agenda-data'
import { setupExamsApi } from '../support/exams-api'
import { setupPrescriptionApi } from '../support/prescription-api'
import { setupTextDocumentsApi } from '../support/text-documents-api'
import { setupEvolutionApi } from '../support/workspace-evolution-api'

const patientId = id(11),
  base = `/prontuarios/${patientId}`,
  appointmentId = id(1)
const navigation = (page: Page) =>
  page.getByRole('navigation', { name: 'Áreas do prontuário', exact: true })
async function open(page: Page) {
  await page.goto(`${base}?appointmentId=${appointmentId}`)
  await expect(page.getByLabel('Queixa', { exact: false })).toBeVisible()
}
async function fillMedication(page: Page) {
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
}
for (const [tool, label, heading] of [
  ['prescription', 'Prescrições', 'Prescrição'],
  ['exams', 'Exames', 'Exames'],
  ['documents', 'Documentos clínicos', 'Documentos clínicos'],
] as const) {
  test(`FE-046: evolução não salva permanece montada e faz autosave ao usar ${label}`, async ({
    page,
  }) => {
    if (tool === 'prescription') await setupPrescriptionApi(page)
    else if (tool === 'exams') await setupExamsApi(page)
    else await setupTextDocumentsApi(page)
    const evo = await setupEvolutionApi(page)
    await page.clock.install()
    await open(page)
    const before = evo.calls.filter(
      (c) => c.path.endsWith('/evolutions/draft') && c.method === 'GET',
    ).length
    await page
      .getByLabel('Queixa', { exact: false })
      .fill(`Texto preservado durante ${label}`)
    let dialogs = 0
    page.on('dialog', async (dialog) => {
      dialogs++
      await dialog.dismiss()
    })
    await navigation(page)
      .getByRole('link', { name: label, exact: true })
      .click()
    await expect(
      page.getByRole('heading', { name: heading, exact: true }),
    ).toBeVisible()
    await expect(page).toHaveURL(
      new RegExp(
        `^http://127.0.0.1:3400${base}\\?appointmentId=${appointmentId}&tool=${tool}$`,
      ),
    )
    await expect(
      page.getByRole('region', { name: 'Identificação do paciente' }),
    ).toContainText('Mariana Fictícia')
    await expect(page.getByLabel('Queixa', { exact: false })).toBeHidden()
    await page.clock.fastForward(30000)
    await expect.poll(() => evo.updates).toBe(1)
    expect(evo.value.complaint).toBe(`Texto preservado durante ${label}`)
    await navigation(page)
      .getByRole('link', { name: 'Histórico e evolução', exact: true })
      .click()
    await expect(page.getByLabel('Queixa', { exact: false })).toBeVisible()
    await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
      `Texto preservado durante ${label}`,
    )
    expect(
      evo.calls.filter(
        (c) => c.path.endsWith('/evolutions/draft') && c.method === 'GET',
      ),
    ).toHaveLength(before)
    expect(dialogs).toBe(0)
  })
}

test('FE-046: prescrição é salva e emitida na mesma base do prontuário', async ({
  page,
}) => {
  const rx = await setupPrescriptionApi(page)
  await setupEvolutionApi(page)
  await open(page)
  await navigation(page)
    .getByRole('link', { name: 'Prescrições', exact: true })
    .click()
  await fillMedication(page)
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição', exact: true })
    .click()
  await expect(page).toHaveURL(
    new RegExp(
      `${base}\\?appointmentId=${appointmentId}&tool=prescription&documentId=`,
    ),
  )
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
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
  await expect(
    page.getByRole('region', { name: 'Conteúdo arquivado da prescrição' }),
  ).toContainText('sem validade jurídica')
  expect([...rx.docs.values()][0].status).toBe('issued_dev')
  await expect(page).toHaveURL(
    new RegExp(
      `${base}\\?appointmentId=${appointmentId}&tool=prescription&documentId=`,
    ),
  )
})

test('FE-046: pedido de exame não salvo é recuperado ao voltar sem perder evolução', async ({
  page,
}) => {
  await setupExamsApi(page)
  await setupEvolutionApi(page)
  await open(page)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Queixa não sincronizada')
  await navigation(page)
    .getByRole('link', { name: 'Exames', exact: true })
    .click()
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
    .fill('Exame fictício a revisar')
  await page
    .getByLabel('Indicação clínica (obrigatória)')
    .fill('Indicação fictícia preservada')
  await navigation(page)
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(page.getByLabel('Queixa', { exact: false })).toBeVisible()
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Queixa não sincronizada',
  )
  await navigation(page)
    .getByRole('link', { name: 'Exames', exact: true })
    .click()
  await expect(
    page.getByLabel('Descrição do exame (obrigatória sem TUSS)'),
  ).toHaveValue('Exame fictício a revisar')
  await expect(page.getByLabel('Indicação clínica (obrigatória)')).toHaveValue(
    'Indicação fictícia preservada',
  )
})

test('FE-046: finaliza evolução, revalida encontro e emite documento após o atendimento', async ({
  page,
}) => {
  const docs = await setupTextDocumentsApi(page)
  const evo = await setupEvolutionApi(page)
  await open(page)
  await page
    .getByRole('button', { name: 'Finalizar evolução', exact: true })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar finalização', exact: true })
    .click()
  await expect.poll(() => evo.value.status).toBe('finalized')
  docs.completed = true
  await navigation(page)
    .getByRole('link', { name: 'Documentos clínicos', exact: true })
    .click()
  await page
    .getByLabel('Atendimento do documento', { exact: true })
    .selectOption(id(200))
  await page
    .getByLabel('Conteúdo do documento', { exact: true })
    .fill('Documento fictício após atendimento.')
  await page
    .getByRole('button', { name: 'Salvar rascunho do documento', exact: true })
    .click()
  await expect(page).toHaveURL(
    new RegExp(
      `${base}\\?appointmentId=${appointmentId}&tool=documents&documentId=`,
    ),
  )
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  await page
    .getByRole('button', { name: 'Revisar e emitir documento', exact: true })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar emissão', exact: true })
    .click()
  await expect(
    page.getByText('Documento arquivado e imutável', { exact: true }),
  ).toBeVisible()
  expect([...docs.docs.values()][0].status).toBe('issued_dev')
})

test('FE-046: operação documental pendente impede trocar ferramenta e retém um único POST', async ({
  page,
}) => {
  const rx = await setupPrescriptionApi(page)
  await setupEvolutionApi(page)
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    `**/v1/clinical/encounters/${id(200)}/documents/drafts`,
    async (route) => {
      if (route.request().method() === 'POST') await gate
      return route.fallback()
    },
  )
  await open(page)
  await navigation(page)
    .getByRole('link', { name: 'Prescrições', exact: true })
    .click()
  await fillMedication(page)
  await page
    .getByRole('button', { name: 'Salvar rascunho da prescrição', exact: true })
    .click()
  await expect(
    page.getByRole('button', {
      name: 'Salvar rascunho da prescrição',
      exact: true,
    }),
  ).toBeDisabled()
  await navigation(page)
    .getByRole('link', { name: 'Histórico e evolução', exact: true })
    .click()
  await expect(
    page.getByText(
      'Aguarde a operação terminar antes de trocar de ferramenta ou sair do atendimento.',
      { exact: true },
    ),
  ).toBeVisible()
  await expect(page).toHaveURL(/tool=prescription$/)
  release()
  await expect(page.getByText('Rascunho salvo', { exact: true })).toBeVisible()
  expect(
    rx.calls.filter(
      (c) => c.method === 'POST' && c.path.endsWith('/documents/drafts'),
    ),
  ).toHaveLength(1)
})

test('FE-046: pré-consulta e ferramenta inválida não consultam documentos clínicos', async ({
  page,
}) => {
  await setupPrescriptionApi(page)
  const evo = await setupEvolutionApi(page)
  evo.scope = 'pre'
  await page.goto(`${base}?tool=prescription`)
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível' }),
  ).toBeVisible()
  expect(
    evo.calls.some(
      (c) => c.path === '/v1/document-types' || c.path.includes('/documents'),
    ),
  ).toBe(false)
  await page.goto(`${base}?tool=nao-autorizada`)
  await expect(
    page.getByRole('heading', { name: 'Ferramenta indisponível' }),
  ).toBeVisible()
})

test('FE-046: vínculo revogado durante troca limpa identificação e ferramentas', async ({
  page,
}) => {
  await setupPrescriptionApi(page)
  const evo = await setupEvolutionApi(page)
  await open(page)
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto local sem acesso posterior')
  evo.recordDenied = true
  await navigation(page)
    .getByRole('link', { name: 'Prescrições', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Acesso ao prontuário indisponível' }),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Identificação do paciente' }),
  ).toHaveCount(0)
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveCount(0)
})

test('FE-046: Back para a agenda pede confirmação e preserva texto ao recusar', async ({
  page,
}) => {
  await setupExamsApi(page)
  await setupEvolutionApi(page)
  await page.goto('/clinico')
  await page.getByRole('link', { name: /Abrir prontuário de/ }).click()
  await page
    .getByLabel('Queixa', { exact: false })
    .fill('Texto antes de voltar à agenda')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.evaluate(() => window.history.back())
  await expect(page).toHaveURL(new RegExp(`${base}\\?appointmentId=`))
  await expect(page.getByLabel('Queixa', { exact: false })).toHaveValue(
    'Texto antes de voltar à agenda',
  )
  page.once('dialog', (dialog) => dialog.accept())
  await page.evaluate(() => window.history.back())
  await expect(page).toHaveURL(/\/clinico$/)
})

test('FE-046: área clínica reúne agenda e horários próprios sem ler catálogo administrativo', async ({
  page,
}) => {
  await setupExamsApi(page)
  const evo = await setupEvolutionApi(page)
  await page.route(`**/v1/professionals/${id(21)}/schedule/editor`, (route) =>
    route.fulfill({
      headers: {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
        'Access-Control-Allow-Credentials': 'true',
      },
      json: {
        professionalId: id(21),
        version: 1,
        clinicTimeZone: 'America/Fortaleza',
        rules: [],
        blocks: [],
        affectedAppointments: [],
      },
    }),
  )
  await page.goto('/clinico')
  await expect(
    page.getByRole('link', { name: /Abrir prontuário de/ }),
  ).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Seções de Área clínica' })
    .getByRole('link', { name: 'Meus horários', exact: true })
    .click()
  await expect(page.getByLabel('Profissional', { exact: true })).toHaveValue(
    id(21),
  )
  await expect(page.getByLabel('Profissional', { exact: true })).toBeDisabled()
  await expect(page.getByText(/Versão publicada 1/)).toBeVisible()
  expect(
    evo.calls.some(
      (c) =>
        c.path.startsWith('/v1/admin/') ||
        c.path === '/v1/catalog/professionals',
    ),
  ).toBe(false)
})

test('FE-046: autorização atrasada não retorna ao paciente depois de sair do prontuário', async ({
  page,
}) => {
  await setupExamsApi(page)
  await setupEvolutionApi(page)
  let hold = false,
    waiting = false,
    finished = false,
    release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`**/v1/clinical/records/${patientId}`, async (route) => {
    if (hold) {
      waiting = true
      await gate
    }
    await route.fallback()
    if (hold) finished = true
  })
  await open(page)
  hold = true
  await navigation(page)
    .getByRole('link', { name: 'Prescrições', exact: true })
    .click()
  await expect.poll(() => waiting).toBe(true)
  const interrupted = page.waitForEvent('requestfailed', {
    predicate: (request) =>
      new URL(request.url()).pathname === `/v1/clinical/records/${patientId}`,
  })
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Agenda clínica', exact: true })
    .click()
  await expect(page).toHaveURL(/\/clinico\/agenda$/)
  await interrupted
  release()
  await expect.poll(() => finished).toBe(true)
  await expect(page).toHaveURL(/\/clinico\/agenda$/)
  await expect(
    page.getByRole('heading', { name: 'Seu dia de atendimento' }),
  ).toBeVisible()
})

for (const width of [360, 820, 1280]) {
  test(`FE-046: prontuário integrado mantém paciente e teclado sem overflow em${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await setupExamsApi(page)
    await setupEvolutionApi(page)
    await open(page)
    const exams = navigation(page).getByRole('link', {
      name: 'Exames',
      exact: true,
    })
    await exams.focus()
    await page.keyboard.press('Enter')
    await expect(
      page.getByRole('heading', { name: 'Exames', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Identificação do paciente' }),
    ).toContainText('Mariana Fictícia')
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-ux046-clinical-${width}.png`,
      fullPage: true,
    })
  })
}
