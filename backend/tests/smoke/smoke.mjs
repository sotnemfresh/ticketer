// End-to-end smoke test over the HTTP API. Plain Node 18+, no dependencies.
// read-only (default): safe against the live office system, usable as a health check.
// full: creates a client and a marked ticket, changes its status, then closes it. Test database only.

const baseUrl = process.env.BASE_URL
const email = process.env.SMOKE_EMAIL
const password = process.env.SMOKE_PASSWORD
const mode = process.env.SMOKE_MODE || 'read-only'
const slowMs = Number(process.env.SMOKE_SLOW_MS) || 2000
const timeoutMs = 10_000

if (!baseUrl || !email || !password || !['read-only', 'full'].includes(mode)) {
  console.error('Usage: BASE_URL, SMOKE_EMAIL and SMOKE_PASSWORD are required; SMOKE_MODE=read-only|full (default read-only).')
  process.exit(1)
}
if (mode === 'full' && process.env.ALLOW_WRITE_TESTS !== '1') {
  console.error('SMOKE_MODE=full writes data. Run it only against the isolated test database with ALLOW_WRITE_TESTS=1.')
  process.exit(1)
}

let cookie
const results = []

async function call(method, path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const setCookie = response.headers.get('set-cookie')
  if (setCookie) cookie = setCookie.split(';')[0]
  const text = await response.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: response.status, data }
}

async function step(name, action) {
  const started = performance.now()
  try {
    const value = await action()
    const ms = Math.round(performance.now() - started)
    const slow = ms > slowMs
    results.push({ name, ok: !slow, ms })
    console.log(`${slow ? 'FAIL' : 'PASS'}  ${name} (${ms} ms${slow ? `, slower than ${slowMs} ms` : ''})`)
    return value
  } catch (error) {
    const ms = Math.round(performance.now() - started)
    results.push({ name, ok: false, ms })
    console.log(`FAIL  ${name} (${ms} ms): ${error instanceof Error ? error.message : error}`)
    throw error
  }
}

function expectStatus(response, expected) {
  if (response.status !== expected) {
    throw new Error(`expected HTTP ${expected}, got ${response.status} ${JSON.stringify(response.data)}`)
  }
  return response.data
}

const started = performance.now()
let ticketId
let loggedIn = false
console.log(`Smoke test (${mode}) against ${baseUrl}`)

try {
  await step('unauthenticated request is rejected', async () => expectStatus(await call('GET', '/api/tickets'), 401))
  const user = await step('staff login', async () => expectStatus(await call('POST', '/api/auth/login', { email, password }), 200))
  loggedIn = true
  await step('current user', async () => expectStatus(await call('GET', '/api/auth/me'), 200))
  await step('ticket list', async () => {
    const tickets = expectStatus(await call('GET', '/api/tickets'), 200)
    if (!Array.isArray(tickets)) throw new Error('ticket list is not an array')
  })
  await step('search', async () => expectStatus(await call('GET', '/api/search/tickets?q=smoke'), 200))

  if (mode === 'full') {
    const stamp = new Date().toISOString()
    const client = await step('create client contact', async () =>
      expectStatus(await call('POST', '/api/clients', { name: `[SMOKE-TEST] Client ${stamp}`, phone: '+372 0000 0000' }), 201))
    const ticket = await step('create marked ticket', async () =>
      expectStatus(await call('POST', '/api/tickets', {
        subject: `[SMOKE-TEST] ${stamp} automated check, safe to ignore`,
        requesterId: client.id,
        location: 'Smoke test site',
      }), 201))
    ticketId = ticket.id
    await step('change status to In progress', async () =>
      expectStatus(await call('POST', `/api/tickets/${ticketId}/updates`, { changes: { status: 'OPEN' } }), 200))
    await step('ticket appears in list with new status', async () => {
      const tickets = expectStatus(await call('GET', '/api/tickets'), 200)
      const found = tickets.find((item) => item.id === ticketId)
      if (!found || found.status !== 'OPEN') throw new Error('ticket not found in list with status OPEN')
    })
    await step('history shows the status change by this user', async () => {
      const entries = expectStatus(await call('GET', `/api/tickets/${ticketId}/history`), 200)
      if (!entries.some((entry) => entry.field === 'status' && entry.newValue === 'OPEN' && entry.user.id === user.id)) {
        throw new Error('status change not found in history')
      }
    })
  }
} catch {
  // Each failure is already printed by step().
} finally {
  if (ticketId !== undefined) {
    await step('cleanup: close the test ticket', async () =>
      expectStatus(await call('POST', `/api/tickets/${ticketId}/updates`, { changes: { status: 'CLOSED' } }), 200)).catch(() => {})
  }
  if (loggedIn) await step('logout', async () => expectStatus(await call('POST', '/api/auth/logout'), 200)).catch(() => {})
}

const failed = results.filter((result) => !result.ok).length
const total = Math.round(performance.now() - started)
console.log(`RESULT: ${failed === 0 ? 'PASS' : 'FAIL'} (${results.length - failed}/${results.length} steps passed) in ${total} ms`)
// exitCode instead of process.exit(): exiting while fetch sockets close can abort Node on Windows.
process.exitCode = failed === 0 ? 0 : 1
