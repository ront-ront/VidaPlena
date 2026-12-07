import { buffer } from 'node:stream/consumers'
import { expect, type Page, test } from '@playwright/test'
import { id } from '../support/agenda-data'
import {
  attachmentPolicy,
  setupSessionFilesApi,
  sharedFile,
  sharedPdf,
} from '../support/session-files-api'
import {
  mockDevices,
  setupTeleconsultation,
  videoId,
  videoPolicy,
} from '../support/teleconsultation-api'
import { setupVideoWire } from '../support/video-wire'
import { setupEvolutionApi } from '../support/workspace-evolution-api'

const base = `/teleconsultas/${videoId(8)}`
async function setup(page: Page, professional = false) {
  const clinical = professional ? await setupEvolutionApi(page) : null
  if (clinical) {
    clinical.scope = 'post'
    clinical.appointmentId = videoId(8)
  }
  const api = await setupTeleconsultation(page, {
    role: professional ? 'professional' : 'patient',
    status: 'accepted',
    clinicalPatientId: professional ? id(11) : undefined,
  })
  const wire = await setupVideoWire(
    page,
    videoPolicy,
    professional ? 'professional' : 'patient',
  )
  const files = await setupSessionFilesApi(page)
  await mockDevices(page)
  return { clinical, api, wire, files }
}
async function enter(page: Page, value: Awaited<ReturnType<typeof setup>>) {
  await page.goto(`${base}/preparo`)
  await page
    .getByRole('button', {
      name: 'Testar câmera, microfone e conexão',
      exact: true,
    })
    .click()
  await expect(
    page.getByText('Preparo concluído', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Entrar na chamada', exact: true })
    .click()
  await page.waitForURL(`${base}/sala`, { timeout: 20000 })
  await expect(page.getByText('Sala de espera', { exact: true })).toBeVisible({
    timeout: 20000,
  })
  value.api.videoStatus = 'active'
  value.wire.activate()
  await page
    .getByRole('button', { name: 'Arquivos da sessão', exact: true })
    .click()
  await expect(
    page.getByLabel('Selecionar anexo', { exact: true }),
  ).toBeVisible()
}
async function send(page: Page) {
  await page.getByLabel('Selecionar anexo', { exact: true }).setInputFiles({
    name: 'exame.pdf',
    mimeType: 'application/pdf',
    buffer: sharedPdf,
  })
  await page
    .getByRole('button', { name: 'Enviar arquivo', exact: true })
    .click()
  await expect(
    page.getByText('Arquivo enviado aos participantes.', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Arquivos compartilhados' }),
  ).toBeVisible()
}
test('FE-033: paciente envia arquivo e recebe metadados sem publicação clínica automática', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const value = await setup(page)
  await enter(page, value)
  await expect(
    page.getByText('Nenhum arquivo compartilhado', { exact: true }),
  ).toBeVisible()
  await send(page)
  expect(value.files.uploads).toBe(1)
  await expect(
    page.getByText('Compartilhado nesta sessão', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Incorporar ao prontuário' }),
  ).toHaveCount(0)
  expect(value.files.attachments).toHaveLength(0)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: '/tmp/vidaplena-fe033-mobile.png',
    fullPage: true,
  })
})
test('FE-033: extensão e limite da política recusam seleção antes de enviar', async ({
  page,
}) => {
  const value = await setup(page)
  await enter(page, value)
  await page.getByLabel('Selecionar anexo', { exact: true }).setInputFiles({
    name: 'arquivo.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('fake'),
  })
  await page
    .getByRole('button', { name: 'Enviar arquivo', exact: true })
    .click()
  await expect(
    page.getByText('Formato ou extensão não permitido para esta sessão.', {
      exact: true,
    }),
  ).toBeVisible()
  await page.getByLabel('Selecionar anexo', { exact: true }).setInputFiles({
    name: 'grande.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.alloc(attachmentPolicy.maxBytes + 1),
  })
  await page
    .getByRole('button', { name: 'Enviar arquivo', exact: true })
    .click()
  await expect(
    page.getByText(/O arquivo deve ter conteúdo e até/),
  ).toBeVisible()
  expect(value.files.uploads).toBe(0)
})
test('FE-033: arquivo falsificado é rejeitado pela API e não entra na lista', async ({
  page,
}) => {
  const value = await setup(page)
  value.files.invalidFile = true
  await enter(page, value)
  await page.getByLabel('Selecionar anexo', { exact: true }).setInputFiles({
    name: 'falso.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('não é PDF'),
  })
  await page
    .getByRole('button', { name: 'Enviar arquivo', exact: true })
    .click()
  await expect(
    page.getByText(
      'O arquivo não pôde ser aceito. Confira formato e tamanho.',
      { exact: true },
    ),
  ).toBeVisible()
  expect(value.files.items).toHaveLength(0)
  await expect(
    page.getByText('Nenhum arquivo compartilhado', { exact: true }),
  ).toBeVisible()
})
test('FE-033: token expirado exige novo link e download entrega bytes autorizados', async ({
  page,
}) => {
  const value = await setup(page)
  value.files.items = [sharedFile()]
  value.files.expiredOnce = true
  await enter(page, value)
  await page
    .getByRole('button', { name: 'Baixar arquivo', exact: true })
    .click()
  await expect(
    page.getByText(
      'Este link expirou ou já foi usado. Solicite um novo link.',
      { exact: true },
    ),
  ).toBeVisible()
  const downloaded = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Baixar arquivo', exact: true })
    .click()
  const file = await downloaded
  expect(await buffer(await file.createReadStream())).toEqual(sharedPdf)
  expect(value.files.links).toHaveLength(2)
  expect(new Set(value.files.downloads).size).toBe(2)
})
test('FE-033: participante descobre novo envio pelo intervalo da política e negativa remove lista', async ({
  page,
}) => {
  await page.clock.install()
  const value = await setup(page)
  await enter(page, value)
  value.files.items = [{ ...sharedFile(), uploadedBy: videoId(2) }]
  await page.clock.fastForward(videoPolicy.heartbeatSeconds * 1000)
  await expect(
    page.getByText('Compartilhado nesta sessão', { exact: true }),
  ).toBeVisible()
  value.files.listDenied = 403
  await page.getByLabel('Selecionar anexo', { exact: true }).setInputFiles({
    name: 'nao-enviado.pdf',
    mimeType: 'application/pdf',
    buffer: sharedPdf,
  })
  await page
    .getByRole('button', { name: 'Atualizar arquivos', exact: true })
    .click()
  await expect(
    page.getByText('Arquivos indisponíveis', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Baixar arquivo', exact: true }),
  ).toHaveCount(0)
  value.files.listDenied = 0
  await page
    .getByRole('button', { name: 'Tentar novamente', exact: true })
    .click()
  await expect(
    page.getByLabel('Selecionar anexo', { exact: true }),
  ).toHaveValue('')
  await expect(
    page.getByRole('button', { name: 'Enviar arquivo', exact: true }),
  ).toBeDisabled()
})
test('FE-033: envio pendente tem progresso indeterminado e encerramento limpa painel', async ({
  page,
}) => {
  const value = await setup(page)
  let release = () => {}
  value.files.hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await enter(page, value)
  await page.getByLabel('Selecionar anexo', { exact: true }).setInputFiles({
    name: 'exame.pdf',
    mimeType: 'application/pdf',
    buffer: sharedPdf,
  })
  await page
    .getByRole('button', { name: 'Enviar arquivo', exact: true })
    .click()
  await expect(
    page.getByRole('progressbar', { name: 'Envio de arquivo em andamento' }),
  ).toBeVisible()
  await expect(page.getByRole('progressbar')).not.toHaveAttribute('value')
  value.wire.end()
  release()
  await expect(page.getByText('Encerrada', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Arquivos compartilhados' }),
  ).toHaveCount(0)
  await expect(
    page.getByLabel('Selecionar anexo', { exact: true }),
  ).toHaveCount(0)
})
test('FE-033: profissional incorpora com justificativa e consulta a origem pela timeline', async ({
  page,
}) => {
  const value = await setup(page, true)
  if (value.clinical) value.clinical.scope = 'during'
  await enter(page, value)
  await send(page)
  await page
    .getByRole('button', { name: 'Incorporar ao prontuário', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Confirmar incorporação', exact: true }),
  ).toBeDisabled()
  await page
    .getByLabel('Justificativa da incorporação', { exact: true })
    .fill('Arquivo necessário ao acompanhamento.')
  await page
    .getByRole('button', { name: 'Confirmar incorporação', exact: true })
    .click()
  await expect(
    page.getByText('Incorporado ao prontuário', { exact: true }),
  ).toBeVisible()
  expect(value.files.attachments).toHaveLength(1)
  await page
    .getByRole('button', { name: 'Atualizar acesso', exact: true })
    .click()
  await page
    .getByRole('link', { name: 'Abrir arquivo da teleconsulta', exact: true })
    .click()
  await page.waitForURL(
    `/prontuarios/${id(11)}/arquivos-sessao/${videoId(701)}`,
    { timeout: 20000 },
  )
  await expect(
    page.getByRole('heading', { name: 'Arquivo da teleconsulta', exact: true }),
  ).toBeVisible({ timeout: 20000 })
  const downloaded = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Baixar arquivo', exact: true })
    .click()
  expect(await buffer(await (await downloaded).createReadStream())).toEqual(
    sharedPdf,
  )
  expect(value.files.clinicalReads).toBeGreaterThanOrEqual(2)
})
test('FE-033: arquivo incorporado de outro prontuário nunca expõe download', async ({
  page,
}) => {
  const value = await setup(page, true)
  value.files.wrongRecord = true
  await page.goto(`/prontuarios/${id(11)}/arquivos-sessao/${videoId(701)}`)
  await expect(
    page.getByText('Arquivo clínico indisponível', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Baixar arquivo', exact: true }),
  ).toHaveCount(0)
  expect(value.files.links).toHaveLength(0)
})
test('FE-033: link clínico direto não abre conteúdo para paciente', async ({
  page,
}) => {
  const value = await setup(page)
  await page.goto(`/prontuarios/${id(11)}/arquivos-sessao/${videoId(701)}`)
  await expect(
    page.getByRole('heading', { name: 'Acesso não disponível', exact: true }),
  ).toBeVisible()
  expect(value.files.clinicalReads).toBe(0)
})
test('FE-033: limite de quantidade vem da política e bloqueia novo envio', async ({
  page,
}) => {
  const value = await setup(page)
  value.files.items = Array.from(
    { length: attachmentPolicy.maxFiles },
    (_, index) => sharedFile(index),
  )
  await enter(page, value)
  await expect(
    page.getByLabel('Selecionar anexo', { exact: true }),
  ).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Enviar arquivo', exact: true }),
  ).toBeDisabled()
})
