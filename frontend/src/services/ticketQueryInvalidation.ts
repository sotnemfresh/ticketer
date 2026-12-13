import type { QueryClient } from '@tanstack/react-query'

type ParentId = number | null | undefined

export function getCachedParentId(queryClient: QueryClient, ticketId: number): ParentId {
  return queryClient.getQueryData<{ parentId?: number | null }>(['ticket', String(ticketId)])?.parentId
}

// A task's linked-task list entry and count are cached under its parent project's ['ticket', id] queries,
// so the parent before and after the update must be invalidated as well.
export function invalidateTicketUpdateQueries(queryClient: QueryClient, ticketId: number, parentIds: ParentId[]) {
  queryClient.invalidateQueries({ queryKey: ['ticketMessages', String(ticketId)] })
  queryClient.invalidateQueries({ queryKey: ['ticket', String(ticketId)] })
  queryClient.invalidateQueries({ queryKey: ['tickets'] })

  for (const parentId of new Set(parentIds)) {
    if (parentId != null && parentId !== ticketId) {
      queryClient.invalidateQueries({ queryKey: ['ticket', String(parentId)] })
    }
  }
}
