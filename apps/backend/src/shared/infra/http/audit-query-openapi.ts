import {
  auditAcceptedResponse,
  auditExportBody,
  auditExportResponse,
  auditListResponse,
  auditQuery,
} from './contracts/audit-queries'
import { errorResponse } from './contracts/m0'
import { reportHeaders, reportParams } from './contracts/reports'

const errors = Object.fromEntries(
  ['400', '401', '403', '404', '409', '503'].map((status) => [
    status,
    {
      description: 'Pesquisa/exportação recusada',
      content: { 'application/json': { schema: errorResponse } },
    },
  ]),
)
export const auditQueryOpenApiPaths = {
  '/admin/audit-events': {
    get: {
      operationId: 'readAuditEvents',
      tags: ['Auditoria'],
      security: [{ bearerAuth: [] }],
      requestParams: { query: auditQuery },
      responses: {
        '200': {
          description: 'Metadados cronológicos, sem conteúdo clínico',
          content: { 'application/json': { schema: auditListResponse } },
        },
        ...errors,
      },
    },
  },
  '/admin/audit-exports': {
    post: {
      operationId: 'requestAuditExport',
      tags: ['Auditoria'],
      security: [{ bearerAuth: [] }],
      requestParams: { header: reportHeaders },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: auditExportBody } },
      },
      responses: {
        '202': {
          description: 'Job de exportação persistido',
          content: { 'application/json': { schema: auditAcceptedResponse } },
        },
        ...errors,
      },
    },
  },
  '/admin/audit-exports/{jobId}': {
    get: {
      operationId: 'readAuditExport',
      tags: ['Auditoria'],
      security: [{ bearerAuth: [] }],
      requestParams: { path: reportParams },
      responses: {
        '200': {
          description: 'Job do solicitante atualmente autorizado',
          content: { 'application/json': { schema: auditExportResponse } },
        },
        ...errors,
      },
    },
  },
}
