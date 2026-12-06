import type { AuditContext } from '../../application/ports/audit-writer'
import type {
  FileAccessPolicy,
  FileCategory,
  FileRecord,
} from '../../application/ports/files'
import type { ManageRecordings } from '../../application/use-cases/manage-recordings'
import type { Principal } from '../../domain/rules/access'
export class RecordingFilePolicy implements FileAccessPolicy {
  constructor(
    private readonly recordings: ManageRecordings,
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
    if (input.linkedResourceType !== 'Recording')
      return this.fallback.canUpload(actor, input)
    return actor && input.patientId && input.category === 'recording'
      ? this.recordings.canUpload(actor, input.patientId)
      : Promise.resolve(false)
  }
  canDownload(actor: Principal, file: FileRecord, context?: AuditContext) {
    if (file.linkedResourceType === 'RecordingDerivative')
      return Promise.resolve(false)
    if (file.linkedResourceType !== 'Recording')
      return this.fallback.canDownload(actor, file, context)
    return context
      ? this.recordings.fileBasis(actor, file, context)
      : Promise.resolve(false)
  }
}
