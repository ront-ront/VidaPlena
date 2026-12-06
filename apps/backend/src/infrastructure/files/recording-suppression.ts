import {
  initializeSuppression,
  purgeSuppressedRecordingObjects,
  replicateSuppression,
  revokeFromRestores,
  suppressedStorageKeys,
} from '../../../ops/backup/file-snapshots'
import { ApplicationError } from '../../application/errors/application-error'
import type { FileRecord } from '../../application/ports/files'
import type { RecordingSuppression } from '../../application/ports/recording-deletion'
/** Primary ledger is external to the DB/storage snapshot; replica accompanies backups. */
export class LocalRecordingSuppression implements RecordingSuppression {
  constructor(
    private readonly primary: string,
    private readonly replica: string,
    private readonly key: Buffer,
    private readonly allowCreate = true,
  ) {}
  async initialize() {
    if (!this.allowCreate) {
      await suppressedStorageKeys(this.primary, this.key)
      await suppressedStorageKeys(this.replica, this.key)
      return
    }
    await initializeSuppression(this.primary, this.key)
    await initializeSuppression(this.replica, this.key)
    await replicateSuppression(this.primary, this.replica, this.key)
    await replicateSuppression(this.replica, this.primary, this.key)
  }
  async grantSuppressed(id: string) {
    try {
      return (await suppressedStorageKeys(this.primary, this.key)).has(
        `recording-grant/${id}`,
      )
    } catch {
      throw new ApplicationError('SERVICE_UNAVAILABLE')
    }
  }
  async suppressGrant(id: string) {
    await revokeFromRestores(this.primary, this.key, 'recording-grant', id)
    await revokeFromRestores(this.replica, this.key, 'recording-grant', id)
  }
  async suppressed(file: FileRecord) {
    try {
      const primary = await suppressedStorageKeys(this.primary, this.key)
      return primary.has(`${file.category}/${file.storageKey}`)
    } catch {
      throw new ApplicationError('SERVICE_UNAVAILABLE')
    }
  }
  async suppress(file: FileRecord) {
    if (file.category !== 'recording')
      throw new Error('Categoria auxiliar inválida.')
    await revokeFromRestores(
      this.primary,
      this.key,
      file.category,
      file.storageKey,
    )
    await revokeFromRestores(
      this.replica,
      this.key,
      file.category,
      file.storageKey,
    )
  }
  async rotate(files: FileRecord[]) {
    await purgeSuppressedRecordingObjects(
      this.replica,
      this.key,
      files.map((f) => f.storageKey),
    )
  }
}
