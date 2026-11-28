import { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../lib/prisma.js'
import { parseClientInput } from './clientInput.js'

export const clientSelect = { id: true, name: true, email: true, phone: true, address: true } as const

function isUniqueEmailError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

export async function listClients() {
  return prisma.user.findMany({
    where: { role: 'CUSTOMER' },
    select: clientSelect,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  })
}

// Clients are contact records: role CUSTOMER and no password, so they can never log in.
export async function createClient(body: unknown) {
  const input = parseClientInput(body, { partial: false })
  try {
    return await prisma.user.create({
      data: { ...input, name: input.name!, role: 'CUSTOMER' },
      select: clientSelect,
    })
  } catch (error) {
    if (isUniqueEmailError(error)) throw { status: 409, message: 'This email address is already in use' }
    throw error
  }
}

export async function updateClient(rawId: unknown, body: unknown) {
  const id = typeof rawId === 'string' && /^\d+$/.test(rawId) ? Number(rawId) : NaN
  if (!Number.isSafeInteger(id) || id < 1) throw { status: 400, message: 'Client id must be a number' }

  const input = parseClientInput(body, { partial: true })
  const existing = await prisma.user.findUnique({ where: { id }, select: { role: true } })
  if (!existing || existing.role !== 'CUSTOMER') throw { status: 404, message: 'Client not found' }

  try {
    return await prisma.user.update({ where: { id }, data: input, select: clientSelect })
  } catch (error) {
    if (isUniqueEmailError(error)) throw { status: 409, message: 'This email address is already in use' }
    throw error
  }
}
