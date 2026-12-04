// What the container image relies on: databases located through
// RCO_DB_DIR (_devExtensions/db-paths.js) and per-instance settings served
// at runtime (GET /runtime-config.json, _extensions/api.js).

const { startSoul, USERS } = require('./helpers/soul-server')
const { Client } = require('./helpers/client')

describe('databases from RCO_DB_DIR', () => {
  let server
  beforeAll(async () => {
    server = await startSoul({ dbDirFromEnv: true })
  })
  afterAll(async () => {
    await server?.stop()
  })

  test('login (extensions and soul) works with no db/ in the working directory', async () => {
    const res = await new Client(server.baseUrl).login(USERS.user.username)
    expect(res.status).toBe(201)
  })
})

describe('GET /runtime-config.json', () => {
  let servers = []
  afterAll(async () => {
    await Promise.all(servers.map((s) => s.stop()))
  })

  const start = async (env) => {
    const server = await startSoul({ extensions: '_extensions', env })
    servers.push(server)
    return new Client(server.baseUrl)
  }

  test('sends nothing when unset, so the build defaults stay', async () => {
    const res = await (await start({})).get('/runtime-config.json')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({})
  })

  test('sends the instance and label, without needing a login', async () => {
    const client = await start({
      RCO_INSTANCE: 'demo',
      RCO_INSTANCE_LABEL: 'Site A'
    })
    const res = await client.get('/runtime-config.json')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ instance: 'demo', label: 'Site A' })
  })

  test('sends the demo logins in demo mode', async () => {
    const client = await start({
      RCO_INSTANCE: 'demo',
      RCO_DEMO_USERS: 'demo, demo-user,demo-viewer',
      RCO_DEMO_PASSWORD: 'demo'
    })
    const res = await client.get('/runtime-config.json')
    expect(res.body).toEqual({
      instance: 'demo',
      demoLogins: {
        usernames: ['demo', 'demo-user', 'demo-viewer'],
        password: 'demo'
      }
    })
  })

  test('never sends the demo logins outside demo mode', async () => {
    const client = await start({
      RCO_INSTANCE: 'test',
      RCO_DEMO_USERS: 'demo',
      RCO_DEMO_PASSWORD: 'demo'
    })
    const res = await client.get('/runtime-config.json')
    expect(res.body).toEqual({ instance: 'test' })
  })

  test('ignores an unknown instance', async () => {
    const res = await (
      await start({ RCO_INSTANCE: 'prod' })
    ).get('/runtime-config.json')
    expect(res.body).toEqual({})
  })
})
