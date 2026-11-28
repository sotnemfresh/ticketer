import assert from 'node:assert/strict'
import test from 'node:test'
import type { NextFunction, Request, Response } from 'express'
import { parsePriority, parseStatus } from '../types/ticket.js'
import { parseOptionalText } from '../helpers/text.js'
import { isStaffRole } from '../lib/roles.js'
import { isEmailIntegrationEnabled } from '../config/features.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { createTicket } from './ticketService.js'

test('status and priority accept only known values', () => {
  assert.equal(parseStatus('ON_HOLD'), 'ON_HOLD')
  assert.equal(parsePriority('URGENT'), 'URGENT')
  for (const value of ['open', '__proto__', 'toString', 'constructor', '', 3, null]) {
    assert.equal(parseStatus(value), undefined)
    assert.equal(parsePriority(value), undefined)
  }
})

test('optional text is trimmed, empty becomes null and long text is rejected', () => {
  assert.equal(parseOptionalText(undefined, 'Location', 10), undefined)
  assert.equal(parseOptionalText('  ', 'Location', 10), null)
  assert.equal(parseOptionalText(' Tallinn ', 'Location', 10), 'Tallinn')
  assert.throws(() => parseOptionalText('x'.repeat(11), 'Location', 10), { status: 400 })
  assert.throws(() => parseOptionalText(5, 'Location', 10), { status: 400 })
})

test('only staff roles may log in', () => {
  assert.equal(isStaffRole('ADMIN'), true)
  assert.equal(isStaffRole('AGENT'), true)
  assert.equal(isStaffRole('VIEWER'), true)
  assert.equal(isStaffRole('CUSTOMER'), false)
})

test('email integration is off unless explicitly enabled', (context) => {
  const original = process.env.EMAIL_INTEGRATION_ENABLED
  context.after(() => {
    if (original === undefined) delete process.env.EMAIL_INTEGRATION_ENABLED
    else process.env.EMAIL_INTEGRATION_ENABLED = original
  })

  delete process.env.EMAIL_INTEGRATION_ENABLED
  assert.equal(isEmailIntegrationEnabled(), false)
  process.env.EMAIL_INTEGRATION_ENABLED = '1'
  assert.equal(isEmailIntegrationEnabled(), false)
  process.env.EMAIL_INTEGRATION_ENABLED = 'true'
  assert.equal(isEmailIntegrationEnabled(), true)
})

test('requireAuth rejects requests without a session user', () => {
  let statusCode = 0
  let nextCalled = false
  const res = {
    status(code: number) { statusCode = code; return this },
    json() { return this },
  } as unknown as Response
  const next: NextFunction = () => { nextCalled = true }

  requireAuth({ session: {} } as Request, res, next)
  assert.equal(statusCode, 401)
  assert.equal(nextCalled, false)

  requireAuth({ session: { userId: 1 } } as unknown as Request, res, next)
  assert.equal(nextCalled, true)
})

test('ticket creation is rejected without a subject or without a client', async () => {
  await assert.rejects(createTicket({ subject: '  ', requesterId: 1 }, 1), { status: 400 })
  await assert.rejects(createTicket({ subject: 'House project' }, 1), { status: 400 })
  await assert.rejects(
    createTicket({ subject: 'House project', status: '__proto__' as never, requesterId: 1 }, 1),
    { status: 400 },
  )
})
