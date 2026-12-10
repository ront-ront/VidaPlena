import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { measureBrowserLcp } from '../../ops/performance/browser-lcp'

test('BE-051: medição de LCP usa navegador real/CLI/web-vitals, sem confundir fixture com produto', {
  skip:
    !process.env.PERF_PLAYWRIGHT_CLI || !process.env.PERF_CHROMIUM_EXECUTABLE,
}, async () => {
  const root = await mkdtemp(join(tmpdir(), 'vp-m4-lcp-'))
  const server = createServer((_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(
      '<!doctype html><html><body style="font:24px sans-serif;padding:32px"><h1 id="ready">Fixture sintética da instrumentação de LCP</h1><p>Este conteúdo não representa uma tela do produto.</p></body></html>',
    )
  })
  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const { result } = await measureBrowserLcp({
      PERF_OUTPUT_DIR: root,
      PERF_PLAYWRIGHT_CLI: process.env.PERF_PLAYWRIGHT_CLI,
      PERF_CHROMIUM_EXECUTABLE: process.env.PERF_CHROMIUM_EXECUTABLE,
      PERF_FRONT_URL: `http://127.0.0.1:${address.port}/`,
      PERF_FRONT_READY_SELECTOR: '#ready',
      PERF_BROWSER_SCOPE: 'instrumentation',
    })
    assert.equal(result.scope, 'instrumentation')
    assert.equal(result.referenceConformity, false)
    assert.equal(result.supported, true)
    assert.ok(result.valueMs > 0)
    assert.equal(result.network.emulated, true)
    assert.equal(result.network.latencyMs, 40)
    assert.ok(!JSON.stringify(result).includes('Fixture sintética'))
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeIdleConnections()
    })
    await rm(root, { recursive: true, force: true })
  }
})
