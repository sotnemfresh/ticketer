import { prisma } from '../lib/prisma.js'
import { Prisma } from '../generated/prisma/client.js'
import { parseUserId } from '../helpers/userId.js'
import { roleMap, type CreateUserBody } from '../types/user.js'
import { hashPassword } from '../lib/password.js'

export type ServiceError = {
  status: number
  message: string
}

export async function getAllUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      jobTitle: true,
    },
  })
}

export async function createUser(body: CreateUserBody) {
  const { name, email, password, role, jobTitle } = body

  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' || typeof role !== 'string' ||
      !name.trim() || !email.trim() || !password || !role) {
    throw {
      status: 400,
      message: 'name, email, password, and role are required',
    } satisfies ServiceError
  }

  const mappedRole = Object.hasOwn(roleMap, role) ? roleMap[role] : undefined

  if (!mappedRole) {
    throw {
      status: 400,
      message: 'Invalid role value',
    } satisfies ServiceError
  }

  if (password.length < 10) {
    throw {
      status: 400,
      message: 'Password must be at least 10 characters',
    } satisfies ServiceError
  }

  const passwordHash = await hashPassword(password)

  try {
    return await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: mappedRole,
        jobTitle: jobTitle ?? null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
      },
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw { status: 409, message: 'This email address is already in use' } satisfies ServiceError
    }
    throw {
      status: 500,
      message: 'Something went wrong while creating the user',
    } satisfies ServiceError
  }
}

export async function getUserById(id: string | string[] | number) {
  const result = await parseUserId(id)

  if ('error' in result) {
    throw {
      status: result.error === 'User not found' ? 404 : 400,
      message: result.error,
    } satisfies ServiceError
  }

  return result.user
}
