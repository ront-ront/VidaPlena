import { expect, type Page } from '@playwright/test'
import { id } from './agenda-data'
import { videoId } from './teleconsultation-api'
export const sharedPdf = Buffer.from(
  '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF',
)
// Defaults from file.attachment_max_mb and file.max_per_record.
export const attachmentPolicy = {
  maxBytes: 10 * 1024 * 1024,
  maxFiles: 10,
  formats: [
    { contentType: 'application/pdf', extensions: ['.pdf'] },
    { contentType: 'image/jpeg', extensions: ['.jpg', '.jpeg'] },
    { contentType: 'image/png', extensions: ['.png'] },
  ],
}
export function sharedFile(index = 0) {
  return {
    sharedFileId: videoId(500 + index),
    fileId: videoId(600 + index),
    uploadedBy: videoId(1),
    sharedAt: new Date().toISOString(),
    visibility: 'participants' as const,
    contentType: 'application/pdf' as const,
    size: sharedPdf.length,
    incorporation: null as null | {
      id: string
      recordId: string
      encounterId: string
      incorporatedBy: string
      incorporatedAt: string
    },
  }
}
export async function setupSessionFilesApi(page: Page) {
  const state = {
    items: [] as ReturnType<typeof sharedFile>[],
    policy: { ...attachmentPolicy },
    uploadDenied: 0,
    listDenied: 0,
    invalidFile: false,
    hold: null as Promise<void> | null,
    uploads: 0,
    links: [] as string[],
    downloads: [] as string[],
    expiredOnce: false,
    attachments: [] as unknown[],
    clinicalReads: 0,
    clinicalDenied: 0,
    wrongRecord: false,
    timeline: false,
  }
  const signed = new Map<string, string>()
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname
    const handles =
      (path.includes('/sessions/') && path.includes('/files')) ||
      path.includes('/download-link') ||
      path.includes('/file-download/') ||
      path.includes('/clinical/session-files/') ||
      (state.timeline && path === `/v1/clinical/records/${id(11)}/timeline`)
    if (!handles) return route.fallback()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    if (req.method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 })
    expect(req.headers().authorization).toBe('Bearer test-only')
    if (path.endsWith('/files') && req.method() === 'GET') {
      if (state.listDenied)
        return json(
          {
            error: {
              code:
                state.listDenied === 410 ? 'VIDEO_SESSION_GONE' : 'FORBIDDEN',
            },
          },
          state.listDenied,
        )
      return json({ items: state.items, policy: state.policy })
    }
    if (path.endsWith('/files') && req.method() === 'POST') {
      state.uploads++
      expect(req.headers()['content-type']).toContain(
        'multipart/form-data; boundary=',
      )
      const body = req.postDataBuffer()
      if (body) {
        const text = body.toString()
        expect(text.indexOf('name="data"')).toBeLessThan(
          text.indexOf('name="file"'),
        )
        expect(text).toContain('{"visibility":"participants"}')
      } else
        expect(page.context().browser()?.browserType().name()).toBe('webkit')
      if (state.hold) await state.hold
      if (state.uploadDenied)
        return json({ error: { code: 'FORBIDDEN' } }, state.uploadDenied)
      if (state.invalidFile)
        return json({ error: { code: 'UNPROCESSABLE_FILE' } }, 422)
      const item = sharedFile(state.items.length)
      state.items.push(item)
      return json(item, 201)
    }
    if (path.endsWith('/attach-to-record')) {
      const body = req.postDataJSON()
      state.attachments.push(body)
      expect(body.patientId).toBe(id(11))
      expect(body.encounterId).toBe(id(200))
      expect(body.reason.trim()).not.toBe('')
      const item = state.items.find((item) => path.includes(item.sharedFileId))
      expect(item).toBeTruthy()
      if (!item) return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
      item.incorporation = {
        id: videoId(701),
        recordId: id(100),
        encounterId: id(200),
        incorporatedBy: id(21),
        incorporatedAt: new Date().toISOString(),
      }
      state.timeline = true
      return json(
        {
          ...item.incorporation,
          sharedFileId: item.sharedFileId,
          fileId: item.fileId,
        },
        201,
      )
    }
    if (path.endsWith('/download-link')) {
      const fileId = path.split('/')[3]
      state.links.push(fileId)
      const token = String(state.links.length).padStart(43, 't')
      signed.set(token, fileId)
      return json({
        url: `/v1/file-download/${token}`,
        expiresAt: new Date(Date.now() + 120000).toISOString(),
      })
    }
    if (path.includes('/file-download/')) {
      const token = path.split('/').at(-1) ?? ''
      state.downloads.push(token)
      expect(signed.has(token)).toBe(true)
      if (state.expiredOnce) {
        state.expiredOnce = false
        return json({ error: { code: 'TOKEN_EXPIRED' } }, 410)
      }
      return route.fulfill({
        headers,
        contentType: 'application/pdf',
        body: sharedPdf,
      })
    }
    if (path.includes('/clinical/session-files/')) {
      state.clinicalReads++
      if (state.clinicalDenied)
        return json(
          { error: { code: 'NOT_FOUND_OR_FORBIDDEN' } },
          state.clinicalDenied,
        )
      const file = state.items[0] ?? sharedFile()
      return json({
        ...file,
        sourceSessionId: videoId(40),
        incorporation: {
          id: videoId(701),
          recordId: state.wrongRecord ? id(999) : id(100),
          encounterId: id(200),
          incorporatedBy: id(21),
          incorporatedAt: new Date().toISOString(),
        },
      })
    }
    return json({
      items: [
        {
          id: videoId(702),
          resourceId: videoId(701),
          type: 'session_file',
          date: new Date().toISOString(),
          specialty: null,
          professional: { id: id(21), name: 'Dra. Fictícia' },
          modality: 'remote',
          summary:
            'Arquivo compartilhado em teleconsulta, incorporado pelo profissional.',
          importedOrigin: null,
        },
      ],
      nextCursor: null,
      restricted: false,
    })
  })
  return state
}
