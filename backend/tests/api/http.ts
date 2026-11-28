// Minimal cookie-keeping HTTP client for black-box API tests.
export class ApiSession {
  private cookie: string | undefined

  constructor(private readonly baseUrl: string) {}

  async request(method: string, path: string, body?: unknown) {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const setCookie = response.headers.get('set-cookie')
    if (setCookie) this.cookie = setCookie.split(';')[0]
    const text = await response.text()
    let data: any = null
    try { data = text ? JSON.parse(text) : null } catch { data = text }
    return { status: response.status, data }
  }

  get(path: string) { return this.request('GET', path) }
  post(path: string, body?: unknown) { return this.request('POST', path, body ?? {}) }
  patch(path: string, body: unknown) { return this.request('PATCH', path, body) }

  async login(email: string, password: string) {
    return this.post('/api/auth/login', { email, password })
  }
}

export function requireTestEnv() {
  const baseUrl = process.env.TEST_BASE_URL
  const adminEmail = process.env.TEST_ADMIN_EMAIL
  const adminPassword = process.env.TEST_ADMIN_PASSWORD
  if (process.env.ALLOW_WRITE_TESTS !== '1' || !baseUrl || !adminEmail || !adminPassword) {
    throw new Error(
      'API tests write data and must run against the isolated test database. Use "npm run test:api" ' +
      '(sets ALLOW_WRITE_TESTS=1, TEST_BASE_URL, TEST_ADMIN_EMAIL and TEST_ADMIN_PASSWORD).',
    )
  }
  return { baseUrl, adminEmail, adminPassword }
}

export const uniqueSuffix = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`
