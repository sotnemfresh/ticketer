import { test } from 'node:test'
import assert from 'node:assert/strict'
import { QueryClient } from '@tanstack/react-query'
import { getCachedParentId, invalidateTicketUpdateQueries } from '../src/services/ticketQueryInvalidation.ts'

const TASK_ID = 5

function setup(taskParentId: number | null) {
  // Same staleTime as the app, so nothing refetches unless it is invalidated.
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 5 * 60 * 1000 } } })
  queryClient.setQueryData(['ticket', String(TASK_ID)], { id: TASK_ID, parentId: taskParentId })
  for (const projectId of ['1', '2']) {
    queryClient.setQueryData(['ticket', projectId], { id: Number(projectId), isProject: true })
    queryClient.setQueryData(['ticket', projectId, 'tasks'], [])
  }
  return queryClient
}

function invalidated(queryClient: QueryClient, key: string[]) {
  return queryClient.getQueryState(key)?.isInvalidated ?? false
}

function save(queryClient: QueryClient, newParentId: number | null) {
  const previousParentId = getCachedParentId(queryClient, TASK_ID)
  invalidateTicketUpdateQueries(queryClient, TASK_ID, [previousParentId, newParentId])
}

test('unlinking a task invalidates the previous project and its linked-task list', () => {
  const queryClient = setup(1)
  save(queryClient, null)

  assert.equal(invalidated(queryClient, ['ticket', '1']), true)
  assert.equal(invalidated(queryClient, ['ticket', '1', 'tasks']), true)
  assert.equal(invalidated(queryClient, ['ticket', '2']), false)
  assert.equal(invalidated(queryClient, ['ticket', '2', 'tasks']), false)
})

test('linking a task invalidates the new project and its linked-task list', () => {
  const queryClient = setup(null)
  save(queryClient, 2)

  assert.equal(invalidated(queryClient, ['ticket', '2']), true)
  assert.equal(invalidated(queryClient, ['ticket', '2', 'tasks']), true)
  assert.equal(invalidated(queryClient, ['ticket', '1', 'tasks']), false)
})

test('switching projects invalidates both projects', () => {
  const queryClient = setup(1)
  save(queryClient, 2)

  assert.equal(invalidated(queryClient, ['ticket', '1', 'tasks']), true)
  assert.equal(invalidated(queryClient, ['ticket', '2', 'tasks']), true)
})

test('other changes to a linked task refresh its project, the task itself and the list', () => {
  const queryClient = setup(1)
  queryClient.setQueryData(['tickets'], [])
  save(queryClient, 1)

  assert.equal(invalidated(queryClient, ['ticket', '1', 'tasks']), true)
  assert.equal(invalidated(queryClient, ['ticket', String(TASK_ID)]), true)
  assert.equal(invalidated(queryClient, ['tickets']), true)
  assert.equal(invalidated(queryClient, ['ticket', '2', 'tasks']), false)
})
