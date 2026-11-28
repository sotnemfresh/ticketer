import { parseOptionalText, type InputError } from '../../helpers/text.js'

export type ClientInput = {
  name?: string
  email?: string | null
  phone?: string | null
  address?: string | null
}

const EMAIL_PATTERN = /^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/
const PHONE_PATTERN = /^[0-9+()\-.\s]+$/

export function parseClientInput(body: unknown, { partial }: { partial: boolean }): ClientInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw { status: 400, message: 'Invalid client data' } satisfies InputError
  }
  const raw = body as Record<string, unknown>
  const input: ClientInput = {}

  const name = parseOptionalText(raw.name, 'Name', 200)
  if (name !== undefined || !partial) {
    if (!name) throw { status: 400, message: 'Name is required' } satisfies InputError
    input.name = name
  }

  const email = parseOptionalText(raw.email, 'Email', 254)
  if (email !== undefined) {
    if (email !== null && !EMAIL_PATTERN.test(email)) {
      throw { status: 400, message: 'Email must be a valid email address' } satisfies InputError
    }
    input.email = email?.toLowerCase() ?? null
  }

  const phone = parseOptionalText(raw.phone, 'Phone', 50)
  if (phone !== undefined) {
    if (phone !== null && !PHONE_PATTERN.test(phone)) {
      throw { status: 400, message: 'Phone may contain only digits, spaces and + ( ) - .' } satisfies InputError
    }
    input.phone = phone
  }

  const address = parseOptionalText(raw.address, 'Address', 500)
  if (address !== undefined) input.address = address

  if (partial && Object.keys(input).length === 0) {
    throw { status: 400, message: 'Provide at least one client field' } satisfies InputError
  }
  return input
}
