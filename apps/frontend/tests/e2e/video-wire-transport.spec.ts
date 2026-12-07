import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
import { videoPolicy } from '../support/teleconsultation-api'

test('M3: upload Blob envia bytes sintéticos pelo HTTP nativo sem interceptação', async ({
  page,
}) => {
  const uploads: Buffer[] = []
  const server = createServer((req, res) => {
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end('<!doctype html><title>Transporte sintético</title>')
      return
    }
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const body = Buffer.concat(chunks)
      uploads.push(body)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          bytes: body.length,
          type: req.headers['content-type'],
        }),
      )
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    await page.goto(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    )
    const result = await page.evaluate(async (size) => {
      const body = new Blob([new ArrayBuffer(size)], {
        type: 'application/octet-stream',
      })
      const response = await fetch('/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body,
      })
      return response.json()
    }, videoPolicy.probeBytes)
    expect(result).toEqual({
      bytes: videoPolicy.probeBytes,
      type: 'application/octet-stream',
    })
    expect(uploads).toHaveLength(1)
    expect(uploads[0].length).toBe(videoPolicy.probeBytes)
    expect(uploads[0].every((byte) => byte === 0)).toBe(true)
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
})
