import { ApplicationError } from '../../application/errors/application-error'
import type { FileRecord, FileStorage } from '../../application/ports/files'
import type { RecordingStorage } from '../../application/ports/recordings'

export class LocalRecordingStorage implements RecordingStorage {
  constructor(private readonly files: FileStorage) {}
  read(file: FileRecord) {
    if (file.category !== 'recording')
      throw new ApplicationError('UNPROCESSABLE_FILE')
    return this.files.read('recording', file.storageKey, file.sha256)
  }
  remove(file: FileRecord) {
    if (file.category !== 'recording')
      throw new ApplicationError('UNPROCESSABLE_FILE')
    return this.files.remove('recording', file.storageKey)
  }
}
