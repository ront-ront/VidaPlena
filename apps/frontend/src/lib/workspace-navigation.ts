// Guards live only while a workspace is mounted. No form content is persisted.
const guards = new Set<() => boolean>()

export function registerWorkspaceNavigationGuard(guard: () => boolean) {
  guards.add(guard)
  return () => {
    guards.delete(guard)
  }
}

export function confirmLeavingWorkspaces() {
  return [...guards].every((guard) => guard())
}
