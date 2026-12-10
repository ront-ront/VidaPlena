import { errorResponse } from './contracts/m0'
import {
  reportBody,
  reportHeaders,
  reportHistoryQuery,
  reportHistoryResponse,
  reportJobResponse,
  reportParams,
  reportRequestResponse,
  reportTypesResponse,
} from './contracts/reports'

const response = (
  schema:
    | typeof reportTypesResponse
    | typeof reportJobResponse
    | typeof reportRequestResponse
    | typeof reportHistoryResponse,
) => ({
  description: 'Relatório operacional autorizado',
  content: { 'application/json': { schema } },
})
const errors = Object.fromEntries(
  ['400', '401', '403', '404', '409', '503'].map((status) => [
    status,
    {
      description: 'Solicitação recusada',
      content: { 'application/json': { schema: errorResponse } },
    },
  ]),
)
export const reportOpenApiPaths = {
  '/management/reports/types': {
    get: {
      operationId: 'reportTypes',
      tags: ['Gestao'],
      security: [{ bearerAuth: [] }],
      responses: { '200': response(reportTypesResponse), ...errors },
    },
  },
  '/management/reports': {
    get: {
      operationId: 'listOwnReports',
      tags: ['Gestao'],
      security: [{ bearerAuth: [] }],
      requestParams: { query: reportHistoryQuery },
      responses: { '200': response(reportHistoryResponse), ...errors },
    },
    post: {
      operationId: 'requestReport',
      tags: ['Gestao'],
      security: [{ bearerAuth: [] }],
      requestParams: { header: reportHeaders },
      requestBody: {
        required: true,
        content: { 'application/json': { schema: reportBody } },
      },
      responses: {
        '200': response(reportRequestResponse),
        '202': response(reportRequestResponse),
        ...errors,
      },
    },
  },
  '/management/reports/{jobId}': {
    get: {
      operationId: 'readReportJob',
      tags: ['Gestao'],
      security: [{ bearerAuth: [] }],
      requestParams: { path: reportParams },
      responses: { '200': response(reportJobResponse), ...errors },
    },
  },
}
