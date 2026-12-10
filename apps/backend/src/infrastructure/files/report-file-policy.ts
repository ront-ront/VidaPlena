import type {
  FileAccessPolicy,
  FileRecord,
} from '../../application/ports/files'
import type {
  ReportRenderer,
  ReportStore,
} from '../../application/ports/reports'
import { mayAccess, type Principal } from '../../domain/rules/access'

export class ReportFilePolicy implements FileAccessPolicy {
  constructor(
    private readonly previous: FileAccessPolicy,
    private readonly store: ReportStore,
    private readonly renderer: ReportRenderer,
    private readonly enabled: boolean,
  ) {}
  canUpload(...args: Parameters<FileAccessPolicy['canUpload']>) {
    if (args[1].linkedResourceType === 'ReportJob')
      return Promise.resolve(false)
    return this.previous.canUpload(...args)
  }
  async canDownload(
    actor: Principal,
    file: FileRecord,
    ...rest: [context?: Parameters<FileAccessPolicy['canDownload']>[2]]
  ) {
    if (file.linkedResourceType !== 'ReportJob')
      return this.previous.canDownload(actor, file, ...rest)
    if (
      !this.enabled ||
      file.revokedAt ||
      file.scanStatus !== 'trusted_generated_csv'
    )
      return false
    const fresh = await this.store.principal(actor)
    if (!fresh) return false
    const job = await this.store.get(file.linkedResourceId)
    if (
      !job ||
      job.requesterId !== fresh.userId ||
      job.status !== 'ready' ||
      job.fileId !== file.id
    )
      return false
    if (
      !mayAccess(
        fresh,
        job.type === 'audit' ? 'audit' : 'management_indicators',
      )
    )
      return false
    if (!job.expiresAt || job.expiresAt <= new Date()) {
      await this.store.invalidate(job, 'EXPIRED')
      return false
    }
    if (job.authorizationStamp !== (await this.store.stamp(job.type))) {
      await this.store.invalidate(job, 'AUTHORIZATION_CHANGED')
      return false
    }
    if (!(await this.renderer.exists(file.id))) {
      await this.store.invalidate(job, 'FILE_UNAVAILABLE')
      return false
    }
    return { authorizationBasis: 'report_owner' }
  }
}
