// The large-volume test database (db/RCO2-large.sqlite, `yarn serve:large`)
// works with soul auth and RCO's extensions: the seeded test users log in and
// the item, batch and project lists load.

const harness = require('./helpers/soul-server')
const Client = require('./helpers/client').Client

let server
let user

beforeAll(async () => {
  server = await harness.startSoul({
    extensions: '_extensions',
    mainDb: 'RCO2-large.sqlite'
  })
  user = new Client(server.baseUrl)
})

afterAll(async () => {
  await server?.stop()
})

test('a seeded test user can log in', async () => {
  const res = await user.login(harness.USERS.user.username)
  expect(res.status).toBe(201)
})

test.each([
  ['item', 100000],
  ['richItem', 100000],
  ['batch', 4000],
  ['project', 1000],
  ['loanUsers', 60]
])('%s list loads with the large data', async (table, atLeast) => {
  const res = await user.get(`/api/tables/${table}/rows?_limit=25&_page=1`)
  expect(res.status).toBe(200)
  expect(res.body.data.length).toBe(Math.min(25, res.body.total))
  expect(res.body.total).toBeGreaterThanOrEqual(atLeast)
})

test('loaned items name their borrower', async () => {
  const res = await user.get(
    '/api/tables/item/rows?_limit=5&_filters=loanedTo__notnull'
  )
  expect(res.status).toBe(200)
  for (const item of res.body.data) {
    const borrower = await user.get(`/api/tables/_users/rows/${item.loanedTo}`)
    expect(borrower.status).toBe(200)
    expect(borrower.body.data[0].name).toBeTruthy()
  }
})
