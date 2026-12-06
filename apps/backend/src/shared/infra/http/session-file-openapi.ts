import type { z } from 'zod'
import { errorResponse } from './contracts/m0'
import {
  clinicalSessionFileParams,
  clinicalSessionFileResponse,
  sessionFileIncorporationBody,
  sessionFileIncorporationResponse,
  sessionFileListResponse,
  sessionFileParams,
  sessionFileReceipt,
} from './contracts/session-files'
import { videoParams } from './contracts/video-sessions'

const response = (schema: z.ZodType) => ({
  description: 'Arquivo da teleconsulta',
  content: { 'application/json': { schema } },
})
const errors = Object.fromEntries(
  ['400', '401', '403', '404', '409', '410', '422', '503'].map((code) => [
    code,
    response(errorResponse),
  ]),
)
const common = {
  tags: ['Teleconsulta'],
  security: [{ bearerAuth: [] }],
  requestParams: { path: videoParams },
}
export const sessionFileOpenApiPaths = {
  '/clinical/session-files/{id}': {
    get: {
      ...common,
      requestParams: { path: clinicalSessionFileParams },
      operationId: 'readIncorporatedSessionFile',
      responses: { '200': response(clinicalSessionFileResponse), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/sessions/{id}/files': {
    get: {
      ...common,
      operationId: 'listSessionFiles',
      responses: { '200': response(sessionFileListResponse), ...errors },
    },
    post: {
      ...common,
      operationId: 'shareSessionFile',
      description:
        'Multipart: parte data JSON {visibility:"participants"} antes da parte file (PDF/JPG/PNG). Limites file.attachment_max_mb e file.max_per_record por sessão.',
      responses: { '201': response(sessionFileReceipt), ...errors },
    },
  },
  '/teleconsultations/{appointmentId}/sessions/{id}/files/{sharedFileId}/attach-to-record':
    {
      post: {
        ...common,
        requestParams: { path: sessionFileParams },
        operationId: 'incorporateSessionFile',
        requestBody: {
          content: {
            'application/json': { schema: sessionFileIncorporationBody },
          },
        },
        responses: {
          '201': response(sessionFileIncorporationResponse),
          ...errors,
        },
      },
    },
}
