import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runVideoPerformance } from '../../ops/video/performance'

test('BE-052: um par/cliente real/HTTP/WS/DTLS-RTP, áudio prioritário e reconexão', {
  skip:
    !process.env.PERF_PLAYWRIGHT_CLI || !process.env.PERF_CHROMIUM_EXECUTABLE,
}, async () => {
  const root = await mkdtemp(join(tmpdir(), 'vp-m4-video-perf-'))
  try {
    const { result } = await runVideoPerformance({
      PERF_OUTPUT_DIR: root,
      PERF_PLAYWRIGHT_CLI: process.env.PERF_PLAYWRIGHT_CLI,
      PERF_CHROMIUM_EXECUTABLE: process.env.PERF_CHROMIUM_EXECUTABLE,
      PERF_SMOKE_SECONDS: '5',
      PERF_VIDEO_PAIRS: '1',
    })
    if (process.env.PERF_VIDEO_REPORT_OUTPUT)
      await writeFile(
        process.env.PERF_VIDEO_REPORT_OUTPUT,
        JSON.stringify(result, null, 2),
        { flag: 'wx', mode: 0o600 },
      )
    assert.equal(result.connectedInitially, 1)
    assert.equal(result.failedPairs, 0)
    assert.equal(result.simultaneousPairs.min, 1)
    assert.equal(result.requestedCapacityMaintained, true)
    assert.equal(result.referenceConformity, false)
    assert.equal(result.security.RNF014, 'parcial')
    assert.equal(result.endToEndLatency.valueMs, null)
    assert.equal(result.adaptation.state, 'verified')
    assert.equal(result.recovery.state, 'verified')
    assert.ok(result.resources.samples.length > 0)
    for (const endpoint of result.endpoints) {
      assert.ok(endpoint.audioReceived)
      assert.ok(endpoint.videoFps.count > 0)
      assert.ok(endpoint.dtlsStates.includes('connected'))
    }
    const serialized = JSON.stringify(result)
    for (const forbidden of [
      'Bearer ',
      'accessToken',
      'wsTicket',
      'refreshToken',
      'candidate:',
      'sdp',
      '@example.test',
      process.env.TEST_DATABASE_URL,
    ])
      if (forbidden)
        assert.ok(
          !serialized.includes(forbidden),
          'Relatório não contém mídia, endereços ICE ou credenciais.',
        )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
