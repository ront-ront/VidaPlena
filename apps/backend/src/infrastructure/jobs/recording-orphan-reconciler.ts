import { lstat, readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
/** Crash remnants only: never follows symlinks or touches other FileStorage categories. */
export class RecordingOrphanReconciler {
  constructor(
    private readonly root: string,
    private readonly registered: (key: string) => Promise<boolean>,
    private readonly staleMinutes: number,
    private readonly now = () => new Date(),
  ) {}
  async runOnce() {
    const directory = join(this.root, 'recording'),
      cutoff = +this.now() - this.staleMinutes * 60000
    const names = await readdir(directory).catch((e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT') return []
      throw e
    })
    let count = 0
    for (const name of names) {
      if (!z.uuid().safeParse(name).success) continue
      const path = join(directory, name)
      try {
        const before = await lstat(path)
        if (
          !before.isFile() ||
          before.isSymbolicLink() ||
          before.mtimeMs >= cutoff ||
          (await this.registered(name))
        )
          continue
        const current = await lstat(path)
        if (
          current.ino !== before.ino ||
          current.mtimeMs !== before.mtimeMs ||
          current.size !== before.size ||
          !current.isFile() ||
          current.isSymbolicLink()
        )
          continue
        await unlink(path)
        count++
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      }
    }
    return count
  }
}
