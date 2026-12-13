export type ProjectState = { isProject: boolean; parentId: number | null; taskCount: number }
export type ProjectChanges = { isProject?: boolean; parentId?: number | null }
export type ParentCandidate = { id: number; isProject: boolean } | null

// Returns the reason a project/parent change is not allowed, or null when it is.
export function projectRuleError(
  ticketId: number,
  before: ProjectState,
  changes: ProjectChanges,
  parent: ParentCandidate,
): string | null {
  const isProject = changes.isProject ?? before.isProject

  if (changes.isProject === true && !before.isProject && before.parentId !== null) {
    return 'Unlink this ticket from its parent project before making it a project'
  }
  if (changes.isProject === false && before.isProject && before.taskCount > 0) {
    return `Unlink the ${before.taskCount} linked task(s) before making this an ordinary ticket`
  }
  if (changes.parentId !== undefined && changes.parentId !== null) {
    if (changes.parentId === ticketId) return 'A ticket cannot be its own parent project'
    if (isProject) return 'A project ticket cannot belong to another project'
    if (!parent?.isProject) return 'The parent must be a project ticket'
  }
  return null
}
