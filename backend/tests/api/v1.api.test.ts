import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { ApiSession, requireTestEnv, uniqueSuffix } from './http.js'

const env = requireTestEnv()
const admin = new ApiSession(env.baseUrl)
const agent = new ApiSession(env.baseUrl)
const anonymous = new ApiSession(env.baseUrl)
const run = uniqueSuffix()
const agentEmail = `agent-${run}@ticketer.test`
const agentPassword = `Agent-${run}-pass`
let agentId: number
let adminId: number

async function createClient(session: ApiSession, body: Record<string, unknown>) {
  const response = await session.post('/api/clients', body)
  assert.equal(response.status, 201, JSON.stringify(response.data))
  return response.data as { id: number; name: string; email: string | null; phone: string | null; address: string | null }
}

async function createTicket(session: ApiSession, body: Record<string, unknown>) {
  const response = await session.post('/api/tickets', body)
  assert.equal(response.status, 201, JSON.stringify(response.data))
  return response.data as { id: number; location: string | null }
}

async function history(session: ApiSession, ticketId: number) {
  const response = await session.get(`/api/tickets/${ticketId}/history`)
  assert.equal(response.status, 200)
  return response.data as { field: string; oldValue: string | null; newValue: string | null; user: { name: string } }[]
}

before(async () => {
  const login = await admin.login(env.adminEmail, env.adminPassword)
  assert.equal(login.status, 200, 'bootstrap admin must be able to log in')
  adminId = login.data.id

  const created = await admin.post('/api/users', { name: `Test Agent ${run}`, email: agentEmail, password: agentPassword, role: 'agent' })
  assert.equal(created.status, 201, JSON.stringify(created.data))
  agentId = created.data.id
  assert.equal((await agent.login(agentEmail, agentPassword)).status, 200)
})

after(async () => {
  await admin.post('/api/auth/logout')
  await agent.post('/api/auth/logout')
})

describe('A1 access control and login', () => {
  it('rejects unauthenticated requests', async () => {
    for (const path of ['/api/tickets', '/api/users', '/api/clients', '/api/auth/me']) {
      assert.equal((await anonymous.get(path)).status, 401, path)
    }
    assert.equal((await anonymous.post('/api/users', { name: 'x', email: 'x@ticketer.test', password: 'x'.repeat(12), role: 'admin' })).status, 401)
  })

  it('rejects a wrong password', async () => {
    assert.equal((await new ApiSession(env.baseUrl).login(env.adminEmail, 'wrong-password-123')).status, 401)
  })

  it('lets a staff member log in', async () => {
    const response = await new ApiSession(env.baseUrl).login(agentEmail, agentPassword)
    assert.equal(response.status, 200)
    assert.equal(response.data.role, 'AGENT')
  })

  it('allows only admins to provision staff accounts', async () => {
    const response = await agent.post('/api/users', { name: 'Not allowed', email: `x-${run}@ticketer.test`, password: 'x'.repeat(12), role: 'admin' })
    assert.equal(response.status, 403)
  })
})

describe('A2 client contacts', () => {
  it('saves a phone-only client without email', async () => {
    const client = await createClient(agent, { name: `Phone Only ${run}`, phone: '+372 5000 0001' })
    assert.equal(client.email, null)
    assert.equal(client.phone, '+372 5000 0001')
    const list = await agent.get('/api/clients')
    assert.ok(list.data.some((item: { id: number }) => item.id === client.id))
  })

  it('does not let a client with an email log in, even if a password hash exists', async () => {
    const email = `client-${run}@ticketer.test`
    const client = await createClient(agent, { name: `Email Client ${run}`, email })
    assert.equal((await new ApiSession(env.baseUrl).login(email, 'any-password-123')).status, 401)

    // Simulates a client record that somehow received a password; the role check must still refuse a session.
    assert.equal(process.env.DATABASE_URL, process.env.TEST_DATABASE_URL, 'direct DB access only on the test database')
    const { prisma } = await import('../../src/lib/prisma.js')
    const { hashPassword } = await import('../../src/lib/password.js')
    await prisma.user.update({ where: { id: client.id }, data: { passwordHash: await hashPassword('Client-pass-123') } })
    assert.equal((await new ApiSession(env.baseUrl).login(email, 'Client-pass-123')).status, 401)
    await prisma.$disconnect()
  })

  it('rejects a duplicate email and edits only client records', async () => {
    const email = `dup-${run}@ticketer.test`
    await createClient(agent, { name: 'First', email })
    assert.equal((await agent.post('/api/clients', { name: 'Second', email })).status, 409)
    assert.equal((await agent.patch(`/api/clients/${agentId}`, { phone: '123' })).status, 404)
  })
})

describe('A3 ticket creation requires a client', () => {
  it('rejects a missing requester, a staff requester and a missing client id', async () => {
    assert.equal((await agent.post('/api/tickets', { subject: 'No client' })).status, 400)
    assert.equal((await agent.post('/api/tickets', { subject: 'Staff as client', requesterId: agentId })).status, 400)
    assert.equal((await agent.post('/api/tickets', { subject: 'Unknown client', requesterId: 999999 })).status, 404)
  })

  it('rejects a client as assignee', async () => {
    const client = await createClient(agent, { name: `Assignee Check ${run}` })
    const response = await agent.post('/api/tickets', { subject: 'Bad assignee', requesterId: client.id, assigneeId: client.id })
    assert.equal(response.status, 400)
  })

  it('creates a ticket with a valid client and project location', async () => {
    const client = await createClient(agent, { name: `Valid Client ${run}`, phone: '+372 5000 0002', address: 'Contact street 1' })
    const ticket = await createTicket(agent, { subject: `Sauna ${run}`, requesterId: client.id, location: 'Site road 5' })
    const read = await agent.get(`/api/tickets/${ticket.id}`)
    assert.equal(read.status, 200)
    assert.equal(read.data.location, 'Site road 5')
    assert.equal(read.data.requester.id, client.id)
    assert.equal(read.data.requester.address, 'Contact street 1')
    assert.notEqual(read.data.location, read.data.requester.address)
  })
})

describe('A4 change history', () => {
  it('records who changed which field with old and new values', async () => {
    const client = await createClient(agent, { name: `History Client ${run}` })
    const ticket = await createTicket(agent, { subject: `History ${run}`, requesterId: client.id })
    const update = await agent.post(`/api/tickets/${ticket.id}/updates`, {
      changes: { status: 'OPEN', priority: 'HIGH', assigneeId: agentId, location: 'New site 7' },
    })
    assert.equal(update.status, 200, JSON.stringify(update.data))

    const entries = await history(admin, ticket.id)
    const byField = Object.fromEntries(entries.map((entry) => [entry.field, entry]))
    assert.deepEqual([byField.status.oldValue, byField.status.newValue], ['NEW', 'OPEN'])
    assert.deepEqual([byField.priority.oldValue, byField.priority.newValue], ['MEDIUM', 'HIGH'])
    assert.deepEqual([byField.assignee.oldValue, byField.assignee.newValue], [null, `Test Agent ${run}`])
    assert.deepEqual([byField.location.oldValue, byField.location.newValue], [null, 'New site 7'])
    assert.ok(byField.created)
    assert.ok(entries.every((entry) => entry.user.name === `Test Agent ${run}`))
  })
})

describe('AC1 one client, two projects', () => {
  it('shares contact details, keeps each site, and keeps history per ticket', async () => {
    const client = await createClient(agent, { name: `Shared Client ${run}`, phone: '+372 5000 0003', email: `shared-${run}@ticketer.test` })
    const house = await createTicket(agent, { subject: `House ${run}`, requesterId: client.id, location: 'Forest road 1' })
    const fence = await createTicket(agent, { subject: `Fence ${run}`, requesterId: client.id, location: 'Lake road 9' })

    for (const [ticket, site] of [[house, 'Forest road 1'], [fence, 'Lake road 9']] as const) {
      const read = (await agent.get(`/api/tickets/${ticket.id}`)).data
      assert.equal(read.requester.phone, '+372 5000 0003')
      assert.equal(read.requester.email, `shared-${run}@ticketer.test`)
      assert.equal(read.location, site)
    }

    assert.equal((await agent.post(`/api/tickets/${house.id}/updates`, { changes: { assigneeId: adminId } })).status, 200)
    assert.ok((await history(agent, house.id)).some((entry) => entry.field === 'assignee'))
    assert.ok(!(await history(agent, fence.id)).some((entry) => entry.field === 'assignee'))

    const fenceHistoryBefore = (await history(agent, fence.id)).length
    const houseHistoryBefore = (await history(agent, house.id)).length
    assert.equal((await agent.patch(`/api/clients/${client.id}`, { phone: '+372 5000 0004' })).status, 200)
    assert.equal((await agent.get(`/api/tickets/${house.id}`)).data.requester.phone, '+372 5000 0004')
    assert.equal((await agent.get(`/api/tickets/${fence.id}`)).data.requester.phone, '+372 5000 0004')
    assert.equal((await history(agent, fence.id)).length, fenceHistoryBefore)
    assert.equal((await history(agent, house.id)).length, houseHistoryBefore)
  })
})

describe('A5 existing search', () => {
  it('still finds a ticket by a word in its subject', async () => {
    const client = await createClient(agent, { name: `Search Client ${run}` })
    const word = `searchword${run}`
    const ticket = await createTicket(agent, { subject: `Garage ${word}`, requesterId: client.id })
    const response = await agent.get(`/api/search/tickets?q=${word}`)
    assert.equal(response.status, 200)
    assert.deepEqual(response.data.tickets.map((item: { id: number }) => item.id), [ticket.id])
  })
})

describe('A6 email integration is disabled', () => {
  it('rejects public replies and CC changes', async () => {
    const client = await createClient(agent, { name: `Mail Client ${run}`, email: `mail-${run}@ticketer.test` })
    const ticket = await createTicket(agent, { subject: `Mail ${run}`, requesterId: client.id })
    const reply = await agent.post(`/api/tickets/${ticket.id}/updates`, { message: 'Hello', messageType: 'OUTBOUND' })
    assert.equal(reply.status, 400)
    const cc = await agent.post(`/api/tickets/${ticket.id}/updates`, { changes: { ccEmails: ['a@ticketer.test'] } })
    assert.equal(cc.status, 400)
    const note = await agent.post(`/api/tickets/${ticket.id}/updates`, { message: 'Internal note', messageType: 'INTERNAL_NOTE' })
    assert.equal(note.status, 200)
  })
})

describe('P1 project tickets and linked tasks', () => {
  const update = (id: number, changes: Record<string, unknown>) => agent.post(`/api/tickets/${id}/updates`, { changes })
  const read = async (id: number) => (await agent.get(`/api/tickets/${id}`)).data
  const linkedIds = async (id: number) => {
    const response = await agent.get(`/api/tickets/${id}/tasks`)
    assert.equal(response.status, 200)
    return response.data.map((task: { id: number }) => task.id)
  }

  async function makeProject(subject: string, requesterId: number) {
    const project = await createTicket(agent, { subject, requesterId, location: `${subject} site` })
    assert.equal((await update(project.id, { isProject: true })).status, 200)
    return project
  }

  it('links, switches and unlinks a task without changing other fields', async () => {
    const client = await createClient(agent, { name: `Project Client ${run}` })
    const taskClient = await createClient(agent, { name: `Task Client ${run}` })
    const projectA = await makeProject(`Project A ${run}`, client.id)
    const projectB = await makeProject(`Project B ${run}`, client.id)
    const task = await createTicket(agent, { subject: `Task ${run}`, requesterId: taskClient.id, location: 'Task site 3', assigneeId: agentId })
    const before = await read(task.id)
    const projectBefore = await read(projectA.id)

    assert.equal((await update(task.id, { parentId: projectA.id })).status, 200)
    const linked = await read(task.id)
    assert.equal(linked.parentId, projectA.id)
    assert.equal(linked.parent.subject, `Project A ${run}`)
    for (const field of ['subject', 'requesterId', 'assigneeId', 'location', 'status', 'priority', 'isProject']) {
      assert.deepEqual(linked[field], before[field], field)
    }
    assert.deepEqual(await linkedIds(projectA.id), [task.id])
    assert.equal((await read(projectA.id))._count.tasks, 1)

    assert.equal((await update(task.id, { parentId: projectB.id })).status, 200)
    assert.deepEqual(await linkedIds(projectA.id), [])
    assert.deepEqual(await linkedIds(projectB.id), [task.id])

    assert.equal((await update(task.id, { parentId: null })).status, 200)
    assert.equal((await read(task.id)).parentId, null)
    assert.deepEqual(await linkedIds(projectB.id), [])

    const projectAfter = await read(projectA.id)
    for (const field of ['requesterId', 'assigneeId', 'location', 'status', 'isProject']) {
      assert.deepEqual(projectAfter[field], projectBefore[field], field)
    }

    const parentEntries = (await history(agent, task.id)).filter((entry) => entry.field === 'parent').reverse()
    assert.deepEqual(parentEntries.map((entry) => [entry.oldValue, entry.newValue]), [
      [null, `#${projectA.id} Project A ${run}`],
      [`#${projectA.id} Project A ${run}`, `#${projectB.id} Project B ${run}`],
      [`#${projectB.id} Project B ${run}`, null],
    ])
    const designation = (await history(agent, projectA.id)).filter((entry) => entry.field === 'isProject')
    assert.deepEqual(designation.map((entry) => [entry.oldValue, entry.newValue]), [['No', 'Yes']])
  })

  it('rejects self-links, non-project parents, unknown parents and nested projects', async () => {
    const client = await createClient(agent, { name: `Rules Client ${run}` })
    const project = await makeProject(`Rules Project ${run}`, client.id)
    const other = await makeProject(`Rules Other ${run}`, client.id)
    const ordinary = await createTicket(agent, { subject: `Rules Ordinary ${run}`, requesterId: client.id })
    const task = await createTicket(agent, { subject: `Rules Task ${run}`, requesterId: client.id })

    assert.equal((await update(task.id, { parentId: task.id })).status, 400)
    assert.equal((await update(task.id, { parentId: ordinary.id })).status, 400)
    assert.equal((await update(task.id, { parentId: 999999 })).status, 404)
    assert.equal((await update(task.id, { parentId: 'abc' })).status, 400)
    assert.equal((await update(other.id, { parentId: project.id })).status, 400)
    assert.equal((await update(task.id, { isProject: true, parentId: project.id })).status, 400)
    assert.equal((await read(task.id)).parentId, null)
    assert.equal((await read(other.id)).parentId, null)
  })

  it('rejects invalid project and ordinary conversions until links are removed', async () => {
    const client = await createClient(agent, { name: `Conversion Client ${run}` })
    const project = await makeProject(`Conversion Project ${run}`, client.id)
    const task = await createTicket(agent, { subject: `Conversion Task ${run}`, requesterId: client.id })
    assert.equal((await update(task.id, { parentId: project.id })).status, 200)

    assert.equal((await update(task.id, { isProject: true })).status, 400)
    assert.equal((await update(task.id, { isProject: true, parentId: null })).status, 400)
    assert.equal((await update(project.id, { isProject: false })).status, 400)
    assert.equal((await read(project.id)).isProject, true)

    assert.equal((await update(task.id, { parentId: null })).status, 200)
    assert.equal((await update(project.id, { isProject: false })).status, 200)
    assert.equal((await update(task.id, { isProject: true })).status, 200)
  })

  it('records no history for unchanged values', async () => {
    const client = await createClient(agent, { name: `Unchanged Client ${run}` })
    const project = await makeProject(`Unchanged Project ${run}`, client.id)
    const task = await createTicket(agent, { subject: `Unchanged Task ${run}`, requesterId: client.id })
    assert.equal((await update(task.id, { parentId: project.id })).status, 200)
    const projectCount = (await history(agent, project.id)).length
    const taskCount = (await history(agent, task.id)).length

    assert.equal((await update(project.id, { isProject: true })).status, 200)
    assert.equal((await update(task.id, { parentId: project.id })).status, 200)
    assert.equal((await history(agent, project.id)).length, projectCount)
    assert.equal((await history(agent, task.id)).length, taskCount)
  })

  it('marks project tickets in the ticket list used by the Projects view', async () => {
    const client = await createClient(agent, { name: `List Client ${run}` })
    const project = await makeProject(`List Project ${run}`, client.id)
    const ordinary = await createTicket(agent, { subject: `List Ordinary ${run}`, requesterId: client.id })
    const list = (await agent.get('/api/tickets')).data as { id: number; isProject: boolean }[]
    assert.equal(list.find((ticket) => ticket.id === project.id)?.isProject, true)
    assert.equal(list.find((ticket) => ticket.id === ordinary.id)?.isProject, false)
    assert.equal((await agent.get('/api/tickets/999999/tasks')).status, 404)
  })
})
