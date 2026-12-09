import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { Decoder, tools } from 'ts-ebml'
import { inspectWebm } from '../src/infrastructure/files/webm-recording-inspector'
import { loadConfig } from '../src/shared/config/environment'

const config = loadConfig({
  APP_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@localhost/isolated_test',
  CORS_ORIGINS: 'http://localhost:3000',
  JWT_SECRET: 'x'.repeat(32),
  FILE_ENCRYPTION_KEY: Buffer.alloc(32, 4).toString('base64'),
})
const policy = {
  maxBytes: config.fileRecordingMaxMb * 1024 * 1024,
  maxMinutes: config.fileRecordingMaxMinutes,
  maxBufferMb: config.recording.containerMaxBufferMb,
  maxElements: config.recording.containerMaxElements,
  maxDepth: config.recording.containerMaxDepth,
}
const fixture = () =>
  readFile(resolve(__dirname, 'fixtures/video/synthetic.webm'))
const stream = (data: Buffer) =>
  Readable.from(
    (function* () {
      for (let offset = 0; offset < data.length; offset += 137)
        yield data.subarray(offset, offset + 137)
    })(),
  )
test('BE-053: WebM sintético real é inspecionado em chunks sem decodificar frames', async () => {
  const data = await fixture(),
    result = await inspectWebm(stream(data), policy, {
      size: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
    })
  assert.equal(result.tracks, 2)
  assert.ok(result.durationMs >= 1000 && result.durationMs <= 1100)
})
test('BE-053: conteúdo falso/truncado, hash errado e duração fora do limite são recusados', async () => {
  const data = await fixture()
  for (const invalid of [
    Buffer.from('conteúdo falso'),
    data.subarray(0, data.length - 20),
    Buffer.from(data.toString('binary').replace('webm', 'matr'), 'binary'),
  ])
    await assert.rejects(inspectWebm(stream(invalid), policy), {
      code: 'UNPROCESSABLE_FILE',
    })
  await assert.rejects(
    inspectWebm(stream(data), policy, {
      size: data.length,
      sha256: '0'.repeat(64),
    }),
    { code: 'UNPROCESSABLE_FILE' },
  )
  const changed = Buffer.from(data),
    duration = new Decoder()
      .decode(new Uint8Array(changed).buffer)
      .find((element) => element.name === 'Duration')
  assert.ok(duration)
  assert.equal(duration.dataSize, 8)
  changed.writeDoubleBE(
    config.fileRecordingMaxMinutes * 60000 + 1,
    duration.dataStart,
  )
  await assert.rejects(inspectWebm(stream(changed), policy), {
    code: 'UNPROCESSABLE_FILE',
  })
})
test('BE-053: elemento EBML incompleto não excede política de buffer/trabalho', async () => {
  const data = await fixture(),
    oversized = Buffer.alloc((policy.maxBufferMb + 1) * 1024 * 1024)
  const malicious = Buffer.concat([
    data,
    tools.encodeTag(Buffer.from([0xec]), oversized),
  ])
  await assert.rejects(inspectWebm(Readable.from([malicious]), policy), {
    code: 'UNPROCESSABLE_FILE',
  })
  await assert.rejects(
    inspectWebm(stream(data), { ...policy, maxElements: 1 }),
    { code: 'UNPROCESSABLE_FILE' },
  )
})

test('BE-053: WebM em stream com Segment desconhecido e sem Duration usa timecodes', async () => {
  const original = await fixture()
  const elements = new Decoder().decode(new Uint8Array(original).buffer)
  const segment = elements.find(
    (element) =>
      element.name === 'Segment' && element.type === 'm' && !element.isEnd,
  )
  const info = elements.find(
    (element) =>
      element.name === 'Info' && element.type === 'm' && !element.isEnd,
  )
  const duration = elements.find((element) => element.name === 'Duration')
  assert.ok(segment && info && duration)
  const newInfo = tools.encodeTag(
    Buffer.from(info.EBML_ID, 'hex'),
    Buffer.concat([
      original.subarray(info.dataStart, duration.tagStart),
      original.subarray(duration.dataEnd, info.dataEnd),
    ]),
  )
  const body = Buffer.concat([
    original.subarray(segment.dataStart, info.tagStart),
    newInfo,
    original.subarray(info.dataEnd, segment.dataEnd),
  ])
  const streaming = Buffer.concat([
    original.subarray(0, segment.tagStart),
    tools.encodeTag(Buffer.from(segment.EBML_ID, 'hex'), body, true),
  ])
  const result = await inspectWebm(stream(streaming), policy)
  assert.equal(result.tracks, 2)
  assert.ok(result.durationMs >= 1000 && result.durationMs <= 1100)
})

test('FE-034/P-90: WebM nativo multicluster lê Timestamp/Scale e continua impondo duração', async () => {
  const data = await readFile(
    resolve(__dirname, 'fixtures/video/firefox-mediarecorder.webm'),
  )
  const elements = new Decoder().decode(new Uint8Array(data).buffer)
  assert.ok(
    elements.filter(
      (element) =>
        element.name === 'Timestamp' &&
        element.type === 'u' &&
        element.value > 0,
    ).length >= 2,
  )
  const result = await inspectWebm(stream(data), policy, {
    size: data.length,
    sha256: createHash('sha256').update(data).digest('hex'),
  })
  assert.equal(result.tracks, 2)
  assert.ok(result.durationMs > 2000 && result.durationMs < 4000)
  await assert.rejects(
    inspectWebm(stream(data), { ...policy, maxMinutes: 2 / 60 }),
    { code: 'UNPROCESSABLE_FILE' },
  )
  const scale = elements.find((element) => element.name === 'TimestampScale')
  assert.ok(scale)
  const changed = Buffer.from(data)
  changed.writeUIntBE(2000000, scale.dataStart, scale.dataSize)
  const doubled = await inspectWebm(stream(changed), policy)
  assert.ok(Math.abs(doubled.durationMs - result.durationMs * 2) <= 1)
  changed.writeUIntBE(0, scale.dataStart, scale.dataSize)
  await assert.rejects(inspectWebm(stream(changed), policy), {
    code: 'UNPROCESSABLE_FILE',
  })
})
