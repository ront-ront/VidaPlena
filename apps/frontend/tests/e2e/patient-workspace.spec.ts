import { expect, test } from '@playwright/test'
import { setupPatientWorkspaceApi } from '../support/patient-workspace-api'
import { portalId as id } from '../support/portal-booking-api'
import { rxPdf } from '../support/prescription-api'

const groups = (page: import('@playwright/test').Page) =>
  page.getByRole('navigation', { name: 'Seções de Área do paciente' })
async function choose(page: import('@playwright/test').Page) {
  await page
    .getByRole('button', { name: 'Agendar atendimento', exact: true })
    .click()
  await page.getByLabel('Especialidade', { exact: true }).selectOption(id(6))
  await page.getByLabel('Data do atendimento').fill('2030-05-12')
  await page.getByRole('button', { name: /09:00 até 10:00/ }).click()
  await expect(page.getByLabel('Para quem é a consulta?')).toBeEnabled()
}

test('FE-045: consulta do dependente vai de agendamento a cancelamento dentro do portal', async ({
  page,
}) => {
  const api = await setupPatientWorkspaceApi(page)
  await page.goto('/paciente')
  await expect(
    page.getByRole('heading', { name: 'Nenhuma consulta de hoje ou futura' }),
  ).toBeVisible()
  await choose(page)
  await page.getByLabel('Para quem é a consulta?').selectOption(id(4))
  await expect(
    page.getByRole('option', { name: 'Vínculo encerrado (dependente)' }),
  ).toHaveCount(0)
  await page
    .getByRole('button', { name: 'Confirmar agendamento', exact: true })
    .click()
  await expect(
    page.getByText('Consulta confirmada', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Minhas consultas', exact: true })
    .click()
  await expect(page).toHaveURL(/\/paciente\?section=appointments$/)
  await expect(
    page.getByRole('article').getByText('Dependente Fictício', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirmar cancelamento' })
    .click()
  await expect(page.getByText('Cancelada', { exact: true })).toBeVisible()
  expect(api.booking.calls).toHaveLength(1)
  expect(api.booking.calls[0].body.patientId).toBe(id(4))
  expect(api.cancelled).toBe(true)
  await expect(page).toHaveURL(/\/paciente\?section=appointments$/)
})

test('FE-045: histórico, publicação, pedido e upload mantêm contexto do dependente', async ({
  page,
}) => {
  const api = await setupPatientWorkspaceApi(page)
  await page.goto('/paciente?section=history')
  await page.getByLabel('Histórico de quem?').selectOption(id(4))
  await page
    .getByRole('link', { name: 'Abrir documento publicado', exact: true })
    .click()
  await expect(page).toHaveURL(
    new RegExp(`/paciente\\?section=document&publicationId=${id(501)}$`),
  )
  await expect(
    page.getByRole('heading', { name: 'Pedido publicado para dependente' }),
  ).toBeVisible()
  await page
    .getByRole('link', { name: 'Enviar resultado deste pedido' })
    .click()
  await expect(page).toHaveURL(
    new RegExp(`patientId=${id(4)}&orderDocumentId=${id(201)}&section=upload$`),
  )
  await expect(page.getByLabel('Resultado de quem?')).toHaveValue(id(4))
  await expect(
    page.getByLabel('Pedido da clínica', { exact: true }),
  ).toHaveValue(id(202))
  await page.getByLabel('Arquivo do resultado (obrigatório)').setInputFiles({
    name: 'exame.pdf',
    mimeType: 'application/pdf',
    buffer: await rxPdf,
  })
  await page
    .getByRole('button', { name: 'Enviar resultado para avaliação' })
    .click()
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
  expect(api.uploads).toEqual([
    { patientId: id(4), origin: 'ordered', orderId: id(202) },
  ])
  await page.getByRole('link', { name: 'Ver histórico publicado' }).click()
  await expect(page).toHaveURL(
    new RegExp(`patientId=${id(4)}&section=history$`),
  )
  await expect(page.getByLabel('Histórico de quem?')).toHaveValue(id(4))
})

test('FE-045: painel de documentos valida IDs e nunca envia upload para pessoa arbitrária', async ({
  page,
}) => {
  const api = await setupPatientWorkspaceApi(page)
  await page.goto(`/paciente?section=upload&patientId=${id(999)}`)
  await expect(
    page.getByRole('heading', { name: 'Pessoa indisponível', exact: true }),
  ).toBeVisible()
  expect(api.reads.some((c) => c.path.endsWith('/upload-context'))).toBe(false)
  await groups(page)
    .getByRole('link', { name: 'Documentos e exames', exact: true })
    .click()
  await expect(page.getByLabel('Histórico de quem?')).toBeVisible()
  await page.goto('/paciente?section=document&publicationId=invalido')
  await expect(
    page.getByRole('heading', { name: 'Documento indisponível' }),
  ).toBeVisible()
  expect(api.reads.some((c) => c.path.includes('/clinical-documents/'))).toBe(
    false,
  )
})

test('FE-045: consentimento pendente apresenta conta/termo antes das consultas', async ({
  page,
}) => {
  const api = await setupPatientWorkspaceApi(page, 'pending')
  await page.goto('/paciente?section=booking')
  await expect(
    page.getByRole('heading', { name: 'Minha conta', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Novo termo disponível' }),
  ).toBeVisible()
  await expect(page.getByLabel('Texto completo do termo')).toHaveValue(
    'Termo fictício de dados.',
  )
  expect(
    api.reads.some(
      (c) => c.path === '/v1/me/appointments' || c.path === '/v1/availability',
    ),
  ).toBe(false)
})

test('FE-045: rascunho de pedido pessoal preservado ao recusar troca de seção', async ({
  page,
}) => {
  await setupPatientWorkspaceApi(page)
  await page.goto('/paciente?section=account')
  await page
    .getByLabel('Detalhes (opcional)')
    .fill('Correção a conferir com a clínica')
  page.once('dialog', (d) => d.dismiss())
  await groups(page)
    .getByRole('link', { name: 'Consultas', exact: true })
    .click()
  await expect(page.getByLabel('Detalhes (opcional)')).toHaveValue(
    'Correção a conferir com a clínica',
  )
  page.once('dialog', (d) => d.accept())
  await groups(page)
    .getByRole('link', { name: 'Consultas', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Minhas consultas', exact: true }),
  ).toBeVisible()
})

test('FE-045: upload em andamento bloqueia navegação e libera retorno depois do recibo', async ({
  page,
}) => {
  const api = await setupPatientWorkspaceApi(page)
  let release = () => {}
  api.uploadGate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.goto('/paciente?section=upload')
  await page.getByLabel('Arquivo do resultado (obrigatório)').setInputFiles({
    name: 'exame.pdf',
    mimeType: 'application/pdf',
    buffer: await rxPdf,
  })
  await page
    .getByRole('button', { name: 'Enviar resultado para avaliação' })
    .click()
  await groups(page)
    .getByRole('link', { name: 'Consultas', exact: true })
    .click()
  await expect(
    page.getByText('Aguarde a operação terminar antes de sair desta seção.', {
      exact: true,
    }),
  ).toBeVisible()
  release()
  await expect(
    page.getByText('Resultado recebido', { exact: true }),
  ).toBeVisible()
  await groups(page)
    .getByRole('link', { name: 'Consultas', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Minhas consultas', exact: true }),
  ).toBeVisible()
  expect(api.uploads).toHaveLength(1)
})

test('FE-045: autorização revogada não exibe publicação antiga nem confirma envio', async ({
  page,
}) => {
  const api = await setupPatientWorkspaceApi(page)
  await page.goto('/paciente?section=history')
  await page.getByLabel('Histórico de quem?').selectOption(id(4))
  await expect(
    page.getByRole('link', { name: 'Abrir documento publicado' }),
  ).toBeVisible()
  api.denied = true
  await page.getByRole('link', { name: 'Abrir documento publicado' }).click()
  await expect(
    page.getByRole('heading', { name: 'Documento indisponível' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Pedido publicado para dependente' }),
  ).toHaveCount(0)
})

for (const width of [360, 820, 1280]) {
  test(`FE-045: paciente usa seções por teclado sem overflow em${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await setupPatientWorkspaceApi(page)
    await page.goto('/paciente')
    await expect(groups(page).getByRole('link')).toHaveCount(3)
    const documents = groups(page).getByRole('link', {
      name: 'Documentos e exames',
      exact: true,
    })
    await documents.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Histórico de quem?')).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    await page.screenshot({
      path: `/tmp/vidaplena-ux045-patient-${width}.png`,
      fullPage: true,
    })
  })
}
