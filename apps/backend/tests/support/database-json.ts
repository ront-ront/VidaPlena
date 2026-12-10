/** Preserve all database fields when checking audit rows, including bigint sequences. */
export function databaseJson(value: unknown): string {
  return JSON.stringify(value, (_key, entry) =>
    typeof entry === 'bigint' ? entry.toString() : entry,
  )
}
