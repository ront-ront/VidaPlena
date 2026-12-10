import { Router } from 'express'
import type { SessionVerifier } from '../../../application/ports/session-verifier'
import type { Authorize } from '../../../application/use-cases/authorize'
import type { ManageReports } from '../../../application/use-cases/manage-reports'
import type { ReadAuditEvents } from '../../../application/use-cases/read-audit-events'
import {
  auditAcceptedResponse,
  auditExportBody,
  auditExportResponse,
  auditListResponse,
  auditQuery,
} from './contracts/audit-queries'
import { reportHeaders, reportParams } from './contracts/reports'
import { accessGuard, auditContext, principalOf } from './middleware/access'
import { parseInput } from './parse-input'
export function createAuditQueryRouter(
  tokens: SessionVerifier,
  authorize: Authorize,
  query: ReadAuditEvents,
  reports: ManageReports,
) {
  const router = Router(),
    authenticated = accessGuard(tokens, authorize, 'audit')
  router.get('/admin/audit-events', authenticated, async (req, res) => {
    const result = await query.execute(
      principalOf(res),
      parseInput(auditQuery, req.query),
      auditContext(req, res),
    )
    res.setHeader('Cache-Control', 'no-store')
    res.json(auditListResponse.parse(result))
  })
  router.post('/admin/audit-exports', authenticated, async (req, res) => {
    const { reason, ...filters } = parseInput(auditExportBody, req.body)
    const headers = parseInput(reportHeaders, req.headers)
    const result = await reports.request(
      principalOf(res),
      headers['idempotency-key'],
      { type: 'audit', filters, reason, format: 'csv' },
      auditContext(req, res),
    )
    res.setHeader('Cache-Control', 'no-store')
    res.status(202).json(
      auditAcceptedResponse.parse({
        jobId: result.jobId,
        status: result.status,
      }),
    )
  })
  router.get('/admin/audit-exports/:jobId', authenticated, async (req, res) => {
    const { jobId } = parseInput(reportParams, req.params)
    const result = await reports.get(
      principalOf(res),
      jobId,
      auditContext(req, res),
      'audit',
    )
    res.setHeader('Cache-Control', 'no-store')
    res.json(auditExportResponse.parse(JSON.parse(JSON.stringify(result))))
  })
  return router
}
