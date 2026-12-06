import type { AuditContext } from '../../application/ports/audit-writer'
import type {
  FileAccessPolicy,
  FileCategory,
  FileRecord,
} from '../../application/ports/files'
import type { ManageSessionFiles } from '../../application/use-cases/manage-session-files'
import type { Principal } from '../../domain/rules/access'

export class SessionFilePolicy implements FileAccessPolicy {
  constructor(
    private readonly service: ManageSessionFiles,
    private readonly fallback: FileAccessPolicy,
  ) {}
  canUpload(
    actor: Principal | null,
    input: {
      category: FileCategory
      patientId: string | null
      linkedResourceType: string
    },
  ) {
    if (input.linkedResourceType !== 'SharedSessionFile')
      return this.fallback.canUpload(actor, input)
    return actor && input.category === 'attachment' && input.patientId
      ? this.service.canUpload(actor, input.patientId)
      : Promise.resolve(false)
  }
  canDownload(actor: Principal, file: FileRecord, context?: AuditContext) {
    if (file.linkedResourceType !== 'SharedSessionFile')
      return this.fallback.canDownload(actor, file, context)
    return context
      ? this.service.fileBasis(actor, file, context)
      : Promise.resolve(false)
  }
}
