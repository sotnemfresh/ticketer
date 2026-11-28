import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { parseArgs } from 'node:util'
import { prisma } from '../src/lib/prisma.js'
import { createUser } from '../src/services/userService.js'

const usage = `Create a staff account (run on the server by an administrator).

  npm run user:create -- --name "Mari Maasikas" --email mari@example.com [--role agent|admin|viewer]

The password is taken from NEW_USER_PASSWORD; if it is not set, one is generated and printed once.`

const { values } = parseArgs({
  options: {
    name: { type: 'string' },
    email: { type: 'string' },
    role: { type: 'string', default: 'agent' },
  },
})

if (!values.name || !values.email) {
  console.error(usage)
  process.exit(1)
}

const configuredPassword = process.env.NEW_USER_PASSWORD
const password = configuredPassword || randomBytes(18).toString('base64url')

try {
  const user = await createUser({
    name: values.name,
    email: values.email,
    password,
    role: values.role as 'admin' | 'agent' | 'viewer',
  })
  console.log(`Created ${user.role} account ${user.email} (id ${user.id})`)
  if (!configuredPassword) console.log(`Generated password (shown only once): ${password}`)
} catch (error) {
  const message = (error as { message?: string }).message ?? String(error)
  console.error(`Could not create the account: ${message}`)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
