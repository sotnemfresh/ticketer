import { randomBytes } from 'node:crypto'
import { prisma } from '../../lib/prisma.js'
import { createUser } from '../userService.js'

// First-run setup: only acts on an empty database, so it never touches existing accounts.
export async function ensureFirstAdmin() {
  if (await prisma.user.count() > 0) return

  const email = process.env.ADMIN_EMAIL?.trim()
  if (!email) {
    console.warn('No users exist. Set ADMIN_EMAIL (and optionally ADMIN_PASSWORD) and restart to create the first admin.')
    return
  }

  const configuredPassword = process.env.ADMIN_PASSWORD
  const password = configuredPassword || randomBytes(18).toString('base64url')
  await createUser({ name: 'Administrator', email, password, role: 'admin' })

  console.log(`First admin created: ${email}`)
  if (!configuredPassword) console.log(`Generated admin password (shown only once): ${password}`)
}
