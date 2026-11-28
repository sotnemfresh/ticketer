import assert from 'node:assert/strict'
import test from 'node:test'
import { parseClientInput } from './clientInput.js'

test('a client can be saved with only a name and phone', () => {
  assert.deepEqual(
    parseClientInput({ name: '  Mari Maasikas ', phone: '+372 5555 1234' }, { partial: false }),
    { name: 'Mari Maasikas', phone: '+372 5555 1234' },
  )
})

test('client name is required when creating', () => {
  for (const body of [{}, { name: '' }, { name: '   ' }, { phone: '5555' }]) {
    assert.throws(() => parseClientInput(body, { partial: false }), { status: 400 })
  }
})

test('client email is optional, lowercased and validated', () => {
  assert.equal(parseClientInput({ name: 'A', email: 'Mari@Example.COM' }, { partial: false }).email, 'mari@example.com')
  assert.equal(parseClientInput({ name: 'A', email: '' }, { partial: false }).email, null)
  assert.throws(() => parseClientInput({ name: 'A', email: 'not-an-email' }, { partial: false }), { status: 400 })
})

test('client phone allows only phone characters and address is length limited', () => {
  assert.throws(() => parseClientInput({ name: 'A', phone: 'call me' }, { partial: false }), { status: 400 })
  assert.throws(() => parseClientInput({ name: 'A', address: 'x'.repeat(501) }, { partial: false }), { status: 400 })
})

test('partial updates need at least one field and keep cleared values as null', () => {
  assert.throws(() => parseClientInput({}, { partial: true }), { status: 400 })
  assert.deepEqual(parseClientInput({ address: '' }, { partial: true }), { address: null })
  assert.throws(() => parseClientInput(['A'], { partial: true }), { status: 400 })
})
