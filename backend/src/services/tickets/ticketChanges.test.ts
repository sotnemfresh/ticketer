import assert from 'node:assert/strict'
import test from 'node:test'
import { diffTicketSnapshots, type TicketSnapshot } from './ticketChanges.js'

const base: TicketSnapshot = {
  subject: 'House project',
  status: 'NEW',
  priority: 'MEDIUM',
  location: 'Site A',
  requester: { id: 10, name: 'Client One' },
  assignee: null,
  isProject: false,
  parent: null,
}

test('no field change produces no history entries', () => {
  assert.deepEqual(diffTicketSnapshots(base, { ...base }), [])
})

test('field changes record old and new values', () => {
  const after: TicketSnapshot = {
    ...base,
    status: 'OPEN',
    location: null,
    assignee: { id: 2, name: 'Staff Member' },
  }
  assert.deepEqual(diffTicketSnapshots(base, after), [
    { field: 'status', oldValue: 'NEW', newValue: 'OPEN' },
    { field: 'assignee', oldValue: null, newValue: 'Staff Member' },
    { field: 'location', oldValue: 'Site A', newValue: null },
  ])
})

test('people are compared by id, so a different person with the same name is still a change', () => {
  const after = { ...base, requester: { id: 11, name: 'Client One' } }
  assert.deepEqual(diffTicketSnapshots(base, after), [
    { field: 'requester', oldValue: 'Client One', newValue: 'Client One' },
  ])
})

test('project designation and parent changes are recorded, unchanged values are not', () => {
  const linked = { ...base, parent: { id: 5, subject: 'House' } }
  assert.deepEqual(diffTicketSnapshots(base, linked), [
    { field: 'parent', oldValue: null, newValue: '#5 House' },
  ])
  assert.deepEqual(diffTicketSnapshots(linked, { ...base, parent: { id: 6, subject: 'Sauna' } }), [
    { field: 'parent', oldValue: '#5 House', newValue: '#6 Sauna' },
  ])
  assert.deepEqual(diffTicketSnapshots(base, { ...base, isProject: true }), [
    { field: 'isProject', oldValue: 'No', newValue: 'Yes' },
  ])
  assert.deepEqual(diffTicketSnapshots(linked, { ...linked, parent: { id: 5, subject: 'Renamed' } }), [])
})
