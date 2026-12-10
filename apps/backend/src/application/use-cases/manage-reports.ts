import { mayAccess, type Principal } from '../../domain/rules/access'
import {
  type ReportType,
  reportCatalog,
  reportCatalogVersion,
} from '../../domain/rules/reports'
import { civilWindow } from '../../domain/rules/schedule'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext } from '../ports/audit-writer'
import type {
  ReportJob,
  ReportPolicy,
  ReportRenderer,
  ReportRequest,
  ReportStore,
} from '../ports/reports'
import type { ManageFiles } from './manage-files'

export class ManageReports {
  private readonly active = new Set<Promise<unknown>>()
  private readonly controllers = new Set<AbortController>()
  constructor(
    private readonly store: ReportStore,
    private readonly renderer: ReportRenderer,
    private readonly files: Pick<ManageFiles, 'downloadLink'>,
    private readonly policy: ReportPolicy,
  ) {}
  private async authorize(actor: Principal, type: ReportType = 'appointments') {
    if (!this.policy.enabled) throw new ApplicationError('SERVICE_UNAVAILABLE')
    const fresh = await this.store.principal(actor)
    if (!fresh) throw new ApplicationError('UNAUTHENTICATED')
    if (!mayAccess(fresh, type === 'audit' ? 'audit' : 'management_indicators'))
      throw new ApplicationError('FORBIDDEN')
    return fresh
  }
  async types(actor: Principal) {
    await this.authorize(actor)
    return {
      version: reportCatalogVersion,
      types: reportCatalog.filter((item) => item.id !== 'audit'),
      policy: {
        syncMaxRows: this.policy.syncMaxRows,
        syncTimeoutSeconds: this.policy.syncTimeoutSeconds,
        previewMaxRows: this.policy.previewMaxRows,
      },
      timeZone: this.policy.timeZone,
    }
  }
  async list(
    actor: Principal,
    cursor: string | undefined,
    context: AuditContext,
  ) {
    actor = await this.authorize(actor)
    const page = await this.store.listOperational(
      actor,
      cursor,
      this.policy.historyPageSize,
      context,
    )
    return {
      items: page.items.map((job) => ({
        jobId: job.id,
        type: job.type,
        status: job.status,
        requestedAt: job.requestedAt.toISOString(),
        expiresAt: job.expiresAt?.toISOString() ?? null,
        filters: job.filters,
      })),
      nextCursor: page.nextCursor,
    }
  }
  async request(
    actor: Principal,
    key: string,
    input: ReportRequest,
    context: AuditContext,
  ) {
    actor = await this.authorize(actor, input.type)
    try {
      civilWindow(
        input.filters.from,
        input.filters.to,
        this.policy.timeZone,
        this.policy.maxWindowDays,
      )
    } catch {
      throw new ApplicationError('VALIDATION_ERROR', [
        {
          field: 'filters',
          reason: 'Período inválido ou maior que o permitido.',
        },
      ])
    }
    if (
      input.type === 'audit' &&
      (!input.reason ||
        input.reason.trim().length < 10 ||
        input.reason.length > 500)
    )
      throw new ApplicationError('VALIDATION_ERROR', [
        { field: 'reason', reason: 'Informe o motivo da exportação.' },
      ])
    if (input.type === 'appointments' && !input.acknowledgePersonalData)
      throw new ApplicationError('CONFLICT', [
        {
          field: 'acknowledgePersonalData',
          reason: 'Confirme a ciência sobre dados pessoais.',
        },
      ])
    const { job, created } = await this.store.create(
      actor,
      key,
      input,
      context,
      input.type === 'audit' ? 0 : this.policy.syncTimeoutSeconds,
    )
    if (input.type === 'audit')
      return { mode: 'async' as const, jobId: job.id, status: job.status }
    if (created) {
      const claimed = await this.store.claim(job.id)
      if (claimed) await this.execute(claimed, true)
    }
    const result = await this.get(actor, job.id, context)
    if (result.status === 'ready') return { mode: 'sync' as const, ...result }
    if (result.status === 'failed')
      throw new ApplicationError('CONFLICT', [
        {
          field: 'report',
          reason:
            'Não foi possível gerar o relatório. Faça uma nova solicitação.',
        },
      ])
    return { mode: 'async' as const, jobId: job.id, status: result.status }
  }
  async get(
    actor: Principal,
    id: string,
    context: AuditContext,
    kind?: 'audit' | 'operational',
  ) {
    let job = await this.store.get(id)
    if (
      !job ||
      job.requesterId !== actor.userId ||
      (kind === 'audit' && job.type !== 'audit') ||
      (kind === 'operational' && job.type === 'audit')
    )
      throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
    actor = await this.authorize(actor, job.type)
    if (job.status === 'ready') {
      let code: string | undefined
      if (!job.expiresAt || job.expiresAt <= new Date()) code = 'EXPIRED'
      else if (job.authorizationStamp !== (await this.store.stamp(job.type)))
        code = 'AUTHORIZATION_CHANGED'
      else if (!job.fileId || !(await this.renderer.exists(job.fileId)))
        code = 'FILE_UNAVAILABLE'
      if (code) {
        await this.store.invalidate(job, code)
        job = { ...job, status: 'failed', errorCode: code, preview: null }
      }
    }
    const base = {
      jobId: job.id,
      type: job.type,
      status: job.status,
      requestedAt: job.requestedAt.toISOString(),
      ...(job.type === 'audit' ? {} : { filters: job.filters }),
    }
    if (job.status !== 'ready')
      return { ...base, ...(job.errorCode ? { errorCode: job.errorCode } : {}) }
    if (!job.expiresAt || job.rowCount === null || !job.preview || !job.fileId)
      throw new ApplicationError('SERVICE_UNAVAILABLE')
    return {
      ...base,
      expiresAt: job.expiresAt.toISOString(),
      rowCount: job.rowCount,
      preview: job.preview,
      downloadToken: await this.files.downloadLink(actor, job.fileId, context),
    }
  }
  private async execute(job: ReportJob, inline: boolean) {
    const controller = new AbortController()
    this.controllers.add(controller)
    const seconds = inline
      ? this.policy.syncTimeoutSeconds
      : this.policy.generationTimeoutSeconds
    let timer: ReturnType<typeof setTimeout> | undefined
    const work = (async () => {
      let file:
        | Awaited<ReturnType<ReportRenderer['generate']>>['file']
        | undefined
      try {
        const actor = await this.authorize(
          {
            userId: job.requesterId,
            sessionId: job.requestedSessionId,
            roles: [],
            permissions: [],
            mfaVerified: false,
          },
          job.type,
        )
        if (
          inline &&
          (await this.renderer.estimate(job, controller.signal)) >
            this.policy.syncMaxRows
        ) {
          await this.store.defer(job)
          return
        }
        controller.signal.throwIfAborted()
        const result = await this.renderer.generate(
          job,
          actor,
          controller.signal,
        )
        file = result.file
        if (inline && result.rowCount > this.policy.syncMaxRows) {
          await this.store.defer(job)
          return
        }
        controller.signal.throwIfAborted()
        await this.authorize(actor, job.type)
        if (result.stamp !== (await this.store.stamp(job.type)))
          throw new ApplicationError('FORBIDDEN')
        const published = await this.store.complete(
          job,
          file,
          result.rowCount,
          result.preview,
          result.stamp,
        )
        if (published) file = undefined
      } catch (error) {
        if (!controller.signal.aborted)
          await this.store.fail(
            job,
            error instanceof ApplicationError &&
              ['FORBIDDEN', 'UNAUTHENTICATED'].includes(error.code)
              ? 'AUTHORIZATION_CHANGED'
              : error instanceof ApplicationError &&
                  error.code === 'UNPROCESSABLE_FILE'
                ? 'FILE_TOO_LARGE'
                : 'GENERATION_FAILED',
          )
      } finally {
        if (file) await this.renderer.discard(file)
        this.controllers.delete(controller)
      }
    })()
    this.active.add(work)
    void work.finally(() => this.active.delete(work)).catch(() => undefined)
    try {
      await Promise.race([
        work,
        new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            controller.abort()
            resolve()
          }, seconds * 1000)
        }),
      ])
      if (controller.signal.aborted) {
        if (inline) await this.store.defer(job)
        else await this.store.fail(job, 'GENERATION_FAILED')
      }
    } finally {
      if (timer) clearTimeout(timer)
    }
  }
  async runOnce() {
    if (!this.policy.enabled) return 0
    await this.store.cleanup()
    const job = await this.store.claim()
    if (!job) return 0
    await this.execute(job, false)
    return 1
  }
  async close() {
    for (const controller of this.controllers) controller.abort()
    await Promise.allSettled(this.active)
  }
}
