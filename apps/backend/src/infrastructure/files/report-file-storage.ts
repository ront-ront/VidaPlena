import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import type { FileCategory, FileStorage } from '../../application/ports/files'

/** Only generated reports use this root; ordinary uploads keep their existing adapter. */
export class ReportFileStorage implements FileStorage {
  constructor(
    private readonly temporary: FileStorage,
    private readonly root: string,
  ) {}
  async write(category: FileCategory, source: Readable, maxBytes: number) {
    const file = await this.temporary.write(category, source, maxBytes)
    return { ...file, storageKey: `report:${file.storageKey}` }
  }
  read(category: FileCategory, key: string, expected?: string) {
    if (!key.startsWith('report:')) throw new Error('Invalid report key')
    return this.temporary.read(category, key.slice(7), expected)
  }
  remove(category: FileCategory, key: string) {
    if (!key.startsWith('report:')) throw new Error('Invalid report key')
    return this.temporary.remove(category, key.slice(7))
  }
  async reconcile(minutes: number, exists: (key: string) => Promise<boolean>) {
    const directory = join(this.root, 'attachment')
    const entries = await readdir(directory, { withFileTypes: true }).catch(
      (error) => {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
        throw error
      },
    )
    let removed = 0
    for (const entry of entries) {
      if (!entry.isFile() || !/^[a-f0-9-]{36}$/i.test(entry.name)) continue
      const info = await stat(join(directory, entry.name))
      const key = `report:${entry.name}`
      if (info.mtimeMs < Date.now() - minutes * 60000 && !(await exists(key))) {
        await this.remove('attachment', key)
        removed++
      }
    }
    return removed
  }
}
export class SegregatedFileStorage implements FileStorage {
  constructor(
    private readonly ordinary: FileStorage,
    private readonly reports: FileStorage,
  ) {}
  write(category: FileCategory, source: Readable, maxBytes: number) {
    return this.ordinary.write(category, source, maxBytes)
  }
  read(category: FileCategory, key: string, expected?: string) {
    return (key.startsWith('report:') ? this.reports : this.ordinary).read(
      category,
      key,
      expected,
    )
  }
  remove(category: FileCategory, key: string) {
    return (key.startsWith('report:') ? this.reports : this.ordinary).remove(
      category,
      key,
    )
  }
}
