// Runs all write tests against an isolated, freshly created test database:
// recreate DB -> migrate -> start a test backend (first-admin bootstrap) -> API tests, DB tests, smoke tests.
import 'dotenv/config'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import pg from 'pg'

const testUrl = process.env.TEST_DATABASE_URL
if (!testUrl) {
  console.error('TEST_DATABASE_URL is not set (see backend/.env.example). Refusing to run write tests.')
  process.exit(1)
}

const dbName = decodeURIComponent(new URL(testUrl).pathname.slice(1))
const devDbName = process.env.DATABASE_URL ? decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1)) : null
if (!/^[a-z0-9_]+_test$/.test(dbName) || dbName === devDbName) {
  console.error(`Test database name "${dbName}" must end with "_test" and differ from DATABASE_URL. Refusing to run.`)
  process.exit(1)
}

const port = process.env.TEST_PORT || '3100'
const baseUrl = `http://127.0.0.1:${port}`
const adminEmail = 'test-admin@ticketer.test'
const adminPassword = randomBytes(18).toString('base64url')
const testEnv = {
  ...process.env,
  DATABASE_URL: testUrl,
  TEST_DATABASE_URL: testUrl,
  PORT: port,
  ADMIN_EMAIL: adminEmail,
  ADMIN_PASSWORD: adminPassword,
  SESSION_SECRET: randomBytes(32).toString('hex'),
  EMAIL_INTEGRATION_ENABLED: 'false',
  TEST_BASE_URL: baseUrl,
  TEST_ADMIN_EMAIL: adminEmail,
  TEST_ADMIN_PASSWORD: adminPassword,
  ALLOW_WRITE_TESTS: '1',
}

const prismaCli = 'node_modules/prisma/build/index.js'
const tsxCli = 'node_modules/tsx/dist/cli.mjs'

function run(label, args, extraEnv = {}) {
  console.log(`\n=== ${label} ===`)
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { env: { ...testEnv, ...extraEnv }, stdio: 'inherit' })
    child.on('exit', (code) => resolve(code ?? 1))
  })
}

async function recreateDatabase() {
  const maintenanceUrl = new URL(testUrl)
  maintenanceUrl.pathname = '/postgres'
  const client = new pg.Client({ connectionString: maintenanceUrl.toString() })
  await client.connect()
  try {
    await client.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`)
    await client.query(`CREATE DATABASE "${dbName}"`)
  } finally {
    await client.end()
  }
}

async function waitForServer(server) {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error('test backend exited during startup')
    try {
      if ((await fetch(`${baseUrl}/api/auth/me`)).status === 401) return
    } catch {
      // not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('test backend did not start within 30 s')
}

const results = []
let server
let serverLog = ''

try {
  console.log(`=== Recreating isolated test database "${dbName}" ===`)
  await recreateDatabase()
  if (await run('Apply migrations to test database', [prismaCli, 'migrate', 'deploy']) !== 0) {
    throw new Error('migrations failed')
  }

  console.log(`\n=== Starting test backend on ${baseUrl} ===`)
  server = spawn(process.execPath, [tsxCli, 'src/server.ts'], { env: testEnv, stdio: ['ignore', 'pipe', 'pipe'] })
  server.stdout.on('data', (chunk) => { serverLog += chunk })
  server.stderr.on('data', (chunk) => { serverLog += chunk })
  await waitForServer(server)
  const bootstrapOk = serverLog.includes(`First admin created: ${adminEmail}`) && !serverLog.includes(adminPassword)
  console.log(`${bootstrapOk ? 'PASS' : 'FAIL'}  first-admin bootstrap on empty database (password taken from ADMIN_PASSWORD, not printed)`)
  console.log(`${serverLog.includes('Email integration is disabled') ? 'PASS' : 'FAIL'}  email integration disabled by default`)
  results.push(['first-admin bootstrap', bootstrapOk ? 0 : 1])
  results.push(['email disabled at startup', serverLog.includes('Email integration is disabled') ? 0 : 1])

  results.push(['API tests', await run('API tests (tests/api)', [tsxCli, '--test', 'tests/api/*.test.ts'])])
  results.push(['Database tests', await run('Existing database tests (search, profiles)', [
    tsxCli, '--test', 'src/services/search/ticketSearchService.test.ts', 'src/services/users/userProfileService.test.ts',
  ], { RUN_SEARCH_DB_TESTS: '1', RUN_USER_PROFILE_DB_TESTS: '1' })])
  const smokeEnv = { BASE_URL: baseUrl, SMOKE_EMAIL: adminEmail, SMOKE_PASSWORD: adminPassword }
  results.push(['Smoke test (full)', await run('End-to-end smoke test, full mode', ['tests/smoke/smoke.mjs'], { ...smokeEnv, SMOKE_MODE: 'full' })])
  results.push(['Smoke test (read-only)', await run('End-to-end smoke test, read-only mode', ['tests/smoke/smoke.mjs'], { ...smokeEnv, SMOKE_MODE: 'read-only' })])
} catch (error) {
  console.error(`\nTest run aborted: ${error instanceof Error ? error.message : error}`)
  if (serverLog) console.error(`--- test backend output ---\n${serverLog}`)
  results.push(['setup', 1])
} finally {
  server?.kill()
}

console.log('\n=== Summary ===')
for (const [label, code] of results) console.log(`${code === 0 ? 'PASS' : 'FAIL'}  ${label}`)
process.exitCode = results.every(([, code]) => code === 0) ? 0 : 1
