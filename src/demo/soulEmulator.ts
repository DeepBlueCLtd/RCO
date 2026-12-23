// An in-browser stand-in for the soul-cli server, for the hosted demo and PR
// previews (GitHub Pages has no backend). It answers the same HTTP API the
// app calls in production - soul's REST rows API with auth enabled, plus the
// RCO extensions in _devExtensions/ - against an in-memory SQLite database
// (sql.js), so the app runs its production code paths unchanged.
//
// Behaviour follows soul-cli 0.12.2 (node_modules/soul-cli/src/controllers/
// rows.js, middlewares/auth.js, middlewares/api.js, controllers/auth/) and
// _devExtensions/*.js. Values are bound as parameters, as soul binds them,
// so the demo shows the same behaviour as production.
// Not emulated: token expiry, refresh-token revocation, websockets, and the
// table-management endpoints (/api/tables without /rows), which RCO never calls.
import bcrypt from 'bcryptjs'
import type { Database, SqlValue } from 'sql.js'
import { common as passwordSchema } from '../utils/password-validation.schema'

export interface EmulatorRequest {
  method: string
  /** path plus query string, e.g. /api/tables/item/rows?_page=1 */
  url: string
  body?: unknown
}

export interface EmulatorResponse {
  status: number
  data: any
}

export interface Session {
  userId: number
  username: string
  isSuperuser: boolean
  roleIds: number[]
}

export interface SessionStore {
  get: () => Session | null
  set: (session: Session | null) => void
}

export const memorySessionStore = (): SessionStore => {
  let session: Session | null = null
  return {
    get: () => session,
    set: (value) => {
      session = value
    }
  }
}

const ROLES = { DEFAULT: 1, RCO_USER: 2, RCO_POWER_USER: 3 }
const VERB_PERMISSION: Record<string, string> = {
  POST: 'create',
  GET: 'read',
  PUT: 'update',
  DELETE: 'delete'
}
const OPERATORS: Record<string, string> = {
  eq: '=',
  lt: '<',
  gt: '>',
  lte: '<=',
  gte: '>=',
  neq: '!=',
  null: 'IS NULL',
  notnull: 'IS NOT NULL',
  contains: 'LIKE'
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

type Row = Record<string, SqlValue>
type Fields = Record<string, unknown>

/** The object under `key` in a request body ({ fields } or { data }), or {} */
const section = (body: unknown, key?: string): Fields => {
  const value: unknown =
    key === undefined ? body : (body as Fields | undefined)?.[key]
  return typeof value === 'object' && value !== null ? (value as Fields) : {}
}

const text = (value: unknown): string =>
  typeof value === 'string'
    ? value
    : // eslint-disable-next-line @typescript-eslint/no-base-to-string -- as soul does
      String(value ?? '')

const toBoolean = (value: unknown): boolean =>
  value === true ||
  value === 1 ||
  (typeof value === 'string' && ['1', 'true'].includes(value.toLowerCase()))

// --- thin better-sqlite3-like helpers over sql.js ---------------------------

const all = (db: Database, sql: string, params: SqlValue[] = []): Row[] => {
  const stmt = db.prepare(sql)
  try {
    stmt.bind(params)
    const rows: Row[] = []
    while (stmt.step()) {
      const row: Row = stmt.getAsObject()
      rows.push(row)
    }
    return rows
  } finally {
    stmt.free()
  }
}

const get = (
  db: Database,
  sql: string,
  params: SqlValue[] = []
): Row | undefined => all(db, sql, params)[0]

const run = (
  db: Database,
  sql: string,
  params: SqlValue[] = []
): { changes: number; lastInsertRowid: number } => {
  db.run(sql, params)
  const changes = db.getRowsModified()
  const lastInsertRowid = Number(
    get(db, 'SELECT last_insert_rowid() AS id')?.id ?? 0
  )
  return { changes, lastInsertRowid }
}

// soul passes values straight to better-sqlite3, which rejects booleans
// and objects; sql.js would coerce them, so check here to match.
const bindable = (value: unknown): SqlValue => {
  if (
    value === null ||
    typeof value === 'number' ||
    typeof value === 'string' ||
    value instanceof Uint8Array
  ) {
    return value
  }
  if (typeof value === 'bigint') return Number(value)
  throw new HttpError(
    400,
    'SQLite3 can only bind numbers, strings, bigints, buffers, and null'
  )
}

const primaryKey = (db: Database, table: string): string => {
  const pk = all(db, `PRAGMA table_info(${table})`).find((f) => f.pk === 1)
  if (!pk) throw new HttpError(400, 'Primary key not found')
  return text(pk.name)
}

const stripPasswords = (rows: Row[]): void => {
  rows.forEach((row) => {
    delete row.hashed_password
    delete row.salt
  })
}

interface FilterCondition {
  key: string
  value: string | string[]
}

// soul's utils/query.js parseFilters, without its groups and negation:
// key:value,key:"a, b",key:[1,2,"c, d"]
const parseFilters = (filters: string): FilterCondition[] => {
  // one value, quoted or not, from position i up to one of the stop characters
  const readScalar = (i: number, stops: string): [string, number] => {
    const quoted = /^"((?:[^"]|"")*)"/.exec(filters.slice(i))
    if (quoted) {
      const next = i + quoted[0].length
      if (next === filters.length || stops.includes(filters[next])) {
        return [quoted[1].replace(/""/g, '"'), next]
      }
    }
    let next = i
    while (next < filters.length && !stops.includes(filters[next])) next++
    return [filters.slice(i, next), next]
  }

  const readList = (i: number): [string[], number] | null => {
    const values: string[] = []
    let next = i
    do {
      const [value, end] = readScalar(next + 1, ',]')
      values.push(value)
      next = end
    } while (filters[next] === ',')
    const closed = filters[next] === ']'
    const ends = next + 1 === filters.length || filters[next + 1] === ','
    return closed && ends ? [values, next + 1] : null
  }

  const conditions: FilterCondition[] = []
  let i = 0
  while (i < filters.length) {
    const [key, end] = readScalar(i, ':,')
    if (filters[end] !== ':') {
      conditions.push({ key, value: '' })
      i = end + 1
      continue
    }
    const start = end + 1
    const [value, next] =
      (filters[start] === '[' ? readList(start) : null) ??
      readScalar(start, ',')
    conditions.push({ key, value })
    i = next + 1
  }
  return conditions
}

// --- the emulator ---------------------------------------------------------

export const createSoulEmulator = (
  db: Database,
  sessions: SessionStore = memorySessionStore()
): ((req: EmulatorRequest) => EmulatorResponse) => {
  const requireSession = (): Session => {
    const session = sessions.get()
    if (!session) throw new HttpError(401, 'Invalid access token')
    return session
  }

  // middlewares/auth.js hasAccess
  const checkAccess = (table: string, method: string): void => {
    const session = requireSession()
    if (session.isSuperuser) return
    const roleIds = session.roleIds
    const permissions = roleIds.length
      ? all(
          db,
          `SELECT * FROM _roles_permissions WHERE role_id IN (${roleIds
            .map(() => '?')
            .join(',')})`,
          roleIds
        ).filter((row) => row.table_name === table)
      : []
    if (permissions.length === 0) {
      throw new HttpError(403, 'Permission not defined for this role')
    }
    const verb = VERB_PERMISSION[method]
    if (!permissions.some((row) => toBoolean(row[verb]))) {
      throw new HttpError(403, 'Not authorized')
    }
  }

  const roleIdsFor = (userId: number): number[] =>
    all(db, 'SELECT role_id FROM _users_roles WHERE user_id = ?', [userId]).map(
      (row) => Number(row.role_id)
    )

  // controllers/rows.js listTableRows
  const listRows = (
    table: string,
    query: URLSearchParams
  ): { data: Row[]; total: number } => {
    const page = Number.parseInt(query.get('_page') ?? '1')
    const limit = Number.parseInt(query.get('_limit') ?? '10')
    const filtersParam = query.get('_filters') ?? ''
    const search = query.get('_search')
    const ordering = query.get('_ordering')

    // soul >= 0.10 binds every value; only names go into the SQL
    let whereString = ''
    const whereValues: SqlValue[] = []
    if (filtersParam !== '') {
      const conditions = parseFilters(filtersParam).map(({ key, value }) => {
        const [field, operator = 'eq'] = key.split('__')
        const sqlOperator = OPERATORS[operator]
        if (!sqlOperator) {
          throw new HttpError(
            400,
            `Invalid field operator '${operator}' for field '${field}'. You can only use the following operators after the '${field}' field: ${Object.keys(
              OPERATORS
            )
              .map((name) => `__${name}`)
              .join(', ')}.`
          )
        }
        const column = `${table}.${field}`
        if (['null', 'notnull'].includes(operator)) {
          return `${column} ${sqlOperator}`
        }
        if (Array.isArray(value)) {
          whereValues.push(...value)
          return `${column} IN (${value.map(() => '?').join(', ')})`
        }
        if (operator === 'contains') {
          whereValues.push(`%${value.replace(/[\\%_]/g, '\\$&')}%`)
          return `${column} LIKE ? ESCAPE '\\'`
        }
        whereValues.push(value)
        return `${column} ${sqlOperator} ?`
      })
      whereString = ` WHERE ${conditions.join(' AND ')}`
    }

    if (search) {
      whereString += whereString === '' ? ' WHERE ' : ' AND '
      const fields = all(db, `PRAGMA table_info(${table})`)
      whereString +=
        '(' +
        fields
          .map((f) => {
            whereValues.push(`%${search}%`)
            return `${table}.${String(f.name)} LIKE ?`
          })
          .join(' OR ') +
        ')'
    }

    let orderString = ''
    let joinString = ''
    if (ordering) {
      const direction = ordering.startsWith('-') ? 'DESC' : 'ASC'
      const [field, relatedField] = ordering.replace('-', '').split('.')
      if (relatedField) {
        // sort by a column of the referenced table, e.g. platform.name
        const foreignKey = all(db, `PRAGMA foreign_key_list(${table})`).find(
          (key) => key.from === field
        )
        if (!foreignKey) {
          throw new HttpError(400, `Foreign key not found for field '${field}'`)
        }
        const joined = String(foreignKey.table)
        joinString = ` LEFT JOIN ${joined} ON ${joined}.${String(
          foreignKey.to
        )} = ${table}.${field}`
        orderString = ` ORDER BY ${joined}.${relatedField} ${direction}`
      } else {
        orderString = ` ORDER BY ${field} ${direction}`
      }
    }

    const data = all(
      db,
      `SELECT ${table}.* FROM ${table} ${joinString} ${whereString} ${orderString} LIMIT ? OFFSET ?`,
      [...whereValues, limit || 10, limit * (page - 1) || 0]
    )
    const total = Number(
      get(
        db,
        `SELECT COUNT(*) as total FROM ${table} ${whereString}`,
        whereValues
      )?.total
    )
    return { data, total }
  }

  // controllers/rows.js getRowInTableByPK
  const getRows = (
    table: string,
    pks: string,
    query: URLSearchParams
  ): { data: Row[] } => {
    const lookupField = query.get('_lookup_field') ?? primaryKey(db, table)
    const keys = pks.split(',')
    const data = all(
      db,
      `SELECT ${table}.* FROM ${table} WHERE ${table}.${lookupField} in (${keys
        .map(() => '?')
        .join(',')})`,
      keys
    )
    if (data.length === 0) throw new HttpError(404, 'Row not found')
    return { data }
  }

  // controllers/rows.js insertRowInTable / rowService.save
  const insertRow = (
    table: string,
    queryFields: Fields
  ): { message: string; data: ReturnType<typeof run> } => {
    const fields = Object.fromEntries(
      Object.entries(queryFields).filter(([, value]) => value !== null)
    )
    const names = Object.keys(fields)
    const values = Object.values(fields).map(bindable)
    const sql =
      names.length === 0
        ? `INSERT INTO ${table} DEFAULT VALUES`
        : `INSERT INTO ${table} (${names
            .map((n) => `'${n}'`)
            .join(', ')}) VALUES (${values.map(() => '?').join(',')})`
    return { message: 'Row inserted', data: run(db, sql, values) }
  }

  // controllers/auth/user.js registerUser (POST /api/tables/_users/rows).
  // Since soul-cli 0.12.2 the protected fields are dropped first, so new
  // users are always stored with is_superuser 'false'.
  const registerUser = (queryFields: Fields): { message: string } => {
    const {
      username,
      password,
      is_superuser: _superuser,
      salt: _salt,
      hashed_password: _hashed,
      ...optionalFields
    } = queryFields
    if (!username) throw new HttpError(400, 'username is required')
    if (!password) throw new HttpError(400, 'password is required')
    if (get(db, 'SELECT id FROM _users WHERE username = ?', [text(username)])) {
      throw new HttpError(409, 'This username is taken')
    }
    const salt = bcrypt.genSaltSync(10)
    const hashed = bcrypt.hashSync(text(password), 10)
    const { data } = insertRow('_users', {
      username,
      salt,
      hashed_password: hashed,
      is_superuser: 'false',
      ...optionalFields
    })
    const defaultRole = get(db, 'SELECT id FROM _roles WHERE name = ?', [
      'default'
    ])
    if (defaultRole) {
      insertRow('_users_roles', {
        user_id: data.lastInsertRowid,
        role_id: defaultRole.id
      })
    }
    // soul does not return the new id for users
    return { message: 'Row Inserted' }
  }

  // controllers/rows.js updateRowInTableByPK / rowService.update
  const updateRows = (
    table: string,
    pks: string,
    fields: Fields,
    query: URLSearchParams
  ): { message: string; data: ReturnType<typeof run> } => {
    const lookupField = query.get('_lookup_field') ?? primaryKey(db, table)
    const updates = { ...fields }
    if (table === '_users') {
      delete updates.salt
      delete updates.is_superuser
      delete updates.hashed_password
    }
    // soul >= 0.10 binds the values (rowService.update)
    const names = Object.keys(updates)
    if (names.length === 0) throw new HttpError(400, 'No fields provided')
    const fieldsString = names.map((key) => `"${key}" = ?`).join(', ')
    const keys = pks.split(',')
    const data = run(
      db,
      `UPDATE ${table} SET ${fieldsString} WHERE ${lookupField} in (${keys
        .map(() => '?')
        .join(',')})`,
      [...names.map((key) => bindable(updates[key])), ...keys]
    )
    return { message: 'Row updated', data }
  }

  // controllers/rows.js deleteRowInTableByPK
  const deleteRows = (
    table: string,
    pks: string,
    query: URLSearchParams
  ): { message: string; data: ReturnType<typeof run> } => {
    const lookupField = query.get('_lookup_field') ?? primaryKey(db, table)
    const keys = pks.split(',')
    const data = run(
      db,
      `DELETE FROM ${table} WHERE ${lookupField} in (${keys
        .map(() => '?')
        .join(',')})`,
      keys
    )
    if (data.changes === 0) throw new HttpError(404, 'not_found')
    return { message: 'Row deleted', data }
  }

  const withoutPasswords = <T extends { data: Row[] }>(
    table: string,
    payload: T
  ): T => {
    if (table === '_users') stripPasswords(payload.data)
    return payload
  }

  const rows = (
    method: string,
    table: string,
    pks: string | undefined,
    query: URLSearchParams,
    body: unknown
  ): EmulatorResponse => {
    checkAccess(table, method)
    if (pks === undefined) {
      if (method === 'GET') {
        return {
          status: 200,
          data: withoutPasswords(table, listRows(table, query))
        }
      }
      if (method === 'POST') {
        const fields = section(body, 'fields')
        return {
          status: 201,
          data:
            table === '_users' ? registerUser(fields) : insertRow(table, fields)
        }
      }
    } else {
      switch (method) {
        case 'GET':
          return {
            status: 200,
            data: withoutPasswords(table, getRows(table, pks, query))
          }
        case 'PUT':
          return {
            status: 200,
            data: updateRows(table, pks, section(body, 'fields'), query)
          }
        case 'DELETE':
          return { status: 200, data: deleteRows(table, pks, query) }
      }
    }
    throw new HttpError(404, `Cannot ${method} ${table}`)
  }

  // /api/tables/<table>/rows[/<pks>] -> [table, pks], or null
  const parseRowsPath = (path: string): [string, string | undefined] | null => {
    const parts = path.split('/')
    // ['', 'api', 'tables', table, 'rows', pks?]
    if (
      parts.length < 5 ||
      parts.length > 6 ||
      parts[1] !== 'api' ||
      parts[2] !== 'tables' ||
      parts[4] !== 'rows'
    ) {
      return null
    }
    const pks =
      parts[5] === undefined ? undefined : decodeURIComponent(parts[5])
    return [decodeURIComponent(parts[3]), pks]
  }

  // controllers/auth/token.js obtainAccessToken
  const obtainToken = (body: unknown): EmulatorResponse => {
    const { username, password } = section(body, 'fields')
    const user = get(db, 'SELECT * FROM _users WHERE username = ?', [
      text(username)
    ])
    if (
      !user ||
      !bcrypt.compareSync(text(password), text(user.hashed_password))
    ) {
      throw new HttpError(401, 'Invalid username or password')
    }
    const isSuperuser = toBoolean(user.is_superuser)
    const roleIds = isSuperuser ? [] : roleIdsFor(Number(user.id))
    if (!isSuperuser && roleIds.length === 0) {
      throw new HttpError(401, 'Role not found for this user')
    }
    sessions.set({
      userId: Number(user.id),
      username: text(user.username),
      isSuperuser,
      roleIds
    })
    return {
      status: 201,
      data: { message: 'Success', data: { userId: user.id } }
    }
  }

  // _devExtensions/login-controller.js
  const login = (body: unknown): EmulatorResponse => {
    const { password, username } = section(body)
    if (!password || !username) {
      throw new HttpError(400, 'password and username is required')
    }
    const user = get(db, 'SELECT * FROM _users WHERE username=?', [
      text(username)
    ])
    if (!user) throw new HttpError(400, 'User not found')
    if (Number(user.lockoutAttempts) >= 5) {
      throw new HttpError(
        400,
        `Your account is locked. Please contact your administrator [${String(
          user.lockoutAttempts
        )}]`
      )
    }
    if (user.departedDate && new Date() > new Date(text(user.departedDate))) {
      throw new HttpError(400, 'User has departed organisation')
    }
    const updateBefore = user.updateBefore
    if (updateBefore && new Date().toISOString() > updateBefore) {
      throw new HttpError(
        400,
        'You have not updated the password. Please contact your administrator'
      )
    }
    if (!bcrypt.compareSync(text(password), text(user.hashed_password))) {
      run(db, 'UPDATE _users SET lockoutAttempts = ? where username = ?', [
        Number(user.lockoutAttempts) + 1,
        text(username)
      ])
      throw new HttpError(400, 'Invalid password')
    }
    run(db, 'UPDATE _users SET lockoutAttempts = ? where username = ?', [
      0,
      text(username)
    ])
    delete user.hashed_password
    return { status: 200, data: { data: user } }
  }

  const canManagePasswords = (roleIds: number[]): boolean =>
    roleIds.includes(ROLES.RCO_USER) || roleIds.includes(ROLES.RCO_POWER_USER)

  const validatePassword = (password: unknown): void => {
    try {
      passwordSchema.validateSync(password)
    } catch (error) {
      throw new HttpError(400, (error as Error).message)
    }
  }

  // passwords table of db/Security.sqlite, kept in memory here
  const passwordHistory: Array<{ userId: number; password: string }> = []

  // _devExtensions/api.js insertPasswordRecord
  const insertPassword = (body: unknown): EmulatorResponse => {
    const session = requireSession()
    const { userId, currentPassword, password } = section(body, 'fields')
    if (Number(userId) !== session.userId) {
      throw new HttpError(403, 'You can only change your own password.')
    }
    const user = get(
      db,
      'SELECT hashed_password, lastUpdatedAt, updateBefore FROM _users WHERE id = ?',
      [session.userId]
    )
    if (!user) throw new HttpError(400, 'User not found')
    if (currentPassword !== undefined) {
      if (
        !bcrypt.compareSync(text(currentPassword), text(user.hashed_password))
      ) {
        throw new HttpError(400, 'Invalid current password')
      }
    }
    if (!user.updateBefore && user.lastUpdatedAt) {
      const age = Date.now() - new Date(text(user.lastUpdatedAt)).getTime()
      if (age >= 0 && age < 24 * 60 * 60 * 1000) {
        throw new HttpError(
          400,
          'You can only change your password once every 24 hours.'
        )
      }
    }
    validatePassword(password)
    if (bcrypt.compareSync(String(password), text(user.hashed_password))) {
      throw new HttpError(
        400,
        'New password must be different from the current one.'
      )
    }
    const recent = passwordHistory
      .filter((p) => p.userId === session.userId)
      .slice(-5)
    if (recent.some((p) => bcrypt.compareSync(String(password), p.password))) {
      throw new HttpError(
        400,
        'Password cannot be the same as any of the last five passwords.'
      )
    }
    passwordHistory.push({
      userId: session.userId,
      password: bcrypt.hashSync(String(password))
    })
    run(
      db,
      "UPDATE _users SET hashed_password = ?, lastUpdatedAt = ?, updateBefore = '' WHERE id = ?",
      [
        bcrypt.hashSync(String(password)),
        new Date().toISOString(),
        session.userId
      ]
    )
    return { status: 201, data: { message: 'Password updated!' } }
  }

  // _devExtensions/editPassword-controller.js
  const editPassword = (body: unknown): EmulatorResponse => {
    const session = requireSession()
    if (!canManagePasswords(session.roleIds)) {
      throw new HttpError(
        403,
        'Insufficient permissions. Password management requires rco-user or rco-power-user role.'
      )
    }
    const { userId, newPassword } = section(body, 'fields')
    if (session.userId === userId) {
      throw new HttpError(
        403,
        'Cannot reset your own password using this endpoint. Use the password change form instead.'
      )
    }
    validatePassword(newPassword)
    run(
      db,
      'UPDATE _users SET hashed_password = ?, lastUpdatedAt = ?, updateBefore = ?, lockoutAttempts = ? WHERE id = ?',
      [
        bcrypt.hashSync(String(newPassword)),
        new Date().toISOString(),
        new Date(Date.now() + 60 * 60000).toISOString(),
        0,
        bindable(userId)
      ]
    )
    return {
      status: 201,
      data: { message: 'User Password updated Successfully.' }
    }
  }

  // _devExtensions/updateBefore-controller.js
  const updateBefore = (body: unknown): EmulatorResponse => {
    const session = requireSession()
    const { userId } = section(body, 'data')
    if (session.userId !== userId && !canManagePasswords(session.roleIds)) {
      throw new HttpError(
        403,
        'Insufficient permissions. Can only clear your own password expiration unless you have rco-user or rco-power-user role.'
      )
    }
    run(db, 'UPDATE _users SET updateBefore = ? WHERE id = ?', [
      '',
      bindable(userId)
    ])
    const user = get(
      db,
      'SELECT createdAt, createdBy, departedDate, id, is_superuser, lastUpdatedAt, lockoutAttempts, name, updateBefore, username FROM _users WHERE id = ?',
      [bindable(userId)]
    )
    return { status: 201, data: { userDetails: user } }
  }

  // _devExtensions/setUserRole-controller.js: superuser, else highest role
  const levelOf = (userId: number): number | undefined => {
    const user = get(db, 'SELECT is_superuser FROM _users WHERE id = ?', [
      userId
    ])
    if (!user) return undefined
    const flag = String(user.is_superuser).toLowerCase()
    if (flag === '1' || flag === 'true') return Number.MAX_SAFE_INTEGER
    return Math.max(0, ...roleIdsFor(userId))
  }

  const setUserRole = (body: unknown): EmulatorResponse => {
    const session = requireSession()
    const fields = section(body, 'fields')
    const userId = Number(fields.userId)
    const roleId = Number(fields.roleId)
    if (!Number.isInteger(userId) || !Number.isInteger(roleId)) {
      throw new HttpError(400, 'userId and roleId are required.')
    }
    if (!get(db, 'SELECT id FROM _roles WHERE id = ?', [roleId])) {
      throw new HttpError(400, 'Unknown role.')
    }
    const callerLevel = levelOf(session.userId) ?? 0
    if (callerLevel < 2) {
      throw new HttpError(403, 'You do not have permission to set user roles.')
    }
    if (roleId > callerLevel) {
      throw new HttpError(403, 'You cannot assign a role above your own.')
    }
    const targetLevel = levelOf(userId)
    if (targetLevel === undefined) throw new HttpError(404, 'User not found.')
    if (targetLevel > callerLevel) {
      throw new HttpError(
        403,
        'You cannot change the role of a user above your own level.'
      )
    }
    const now = new Date().toISOString()
    const current = get(
      db,
      'SELECT role_id FROM _users_roles WHERE user_id = ?',
      [userId]
    )
    const from = current === undefined ? undefined : Number(current.role_id)
    if (from !== roleId) {
      if (current === undefined) {
        run(
          db,
          'INSERT INTO _users_roles (user_id, role_id, createdAt, updatedAt) VALUES (?, ?, ?, ?)',
          [userId, roleId, now, now]
        )
      } else {
        run(
          db,
          'UPDATE _users_roles SET role_id = ?, updatedAt = ? WHERE user_id = ?',
          [roleId, now, userId]
        )
      }
      const name = (id: number | undefined): string =>
        id === undefined
          ? 'none'
          : text(get(db, 'SELECT name FROM _roles WHERE id = ?', [id])?.name)
      run(
        db,
        `INSERT INTO audit (user, resource, dataId, activityType, dateTime, label,
           activityDetail, securityRelated, subjectId, subjectResource, ip)
         VALUES (?, '_users', ?, 'ROLE_CHANGED', ?, 'ROLE_CHANGED', ?, 1, NULL, NULL, NULL)`,
        [
          session.userId,
          userId,
          now,
          `Role changed from ${name(from)} to ${name(roleId)}`
        ]
      )
    }
    return { status: 200, data: { message: 'Role updated', userId, roleId } }
  }

  return ({ method, url, body }: EmulatorRequest): EmulatorResponse => {
    const verb = method.toUpperCase()
    const parsed = new URL(url, 'https://demo.invalid')
    const path = parsed.pathname.replace(/\/+$/, '')
    try {
      const rowsPath = parseRowsPath(path)
      if (rowsPath) {
        const [table, pks] = rowsPath
        if (!/^\w+$/.test(table)) throw new HttpError(400, 'Invalid table name')
        return rows(verb, table, pks, parsed.searchParams, body)
      }
      const route = `${verb} ${path}`
      switch (route) {
        case 'GET /api/ip':
          return { status: 200, data: { ip: 'demo' } }
        case 'POST /api/login':
          return login(body)
        case 'POST /api/auth/token/obtain':
          return obtainToken(body)
        case 'GET /api/auth/token/refresh': {
          const session = sessions.get()
          if (!session) throw new HttpError(403, 'Invalid refresh token')
          return {
            status: 200,
            data: { message: 'Success', data: { userId: session.userId } }
          }
        }
        case 'GET /api/auth/logout':
          sessions.set(null)
          return { status: 200, data: { message: 'Logout successful' } }
        case 'POST /api/insert-password':
          return insertPassword(body)
        case 'POST /api/editpassword':
          return editPassword(body)
        case 'POST /api/update-before':
          return updateBefore(body)
        case 'POST /api/set-user-role':
          return setUserRole(body)
        default:
          return { status: 404, data: { message: `Cannot ${verb} ${path}` } }
      }
    } catch (error) {
      if (error instanceof HttpError) {
        return { status: error.status, data: { message: error.message } }
      }
      // SQL errors: soul answers 400 with the SQLite message
      return { status: 400, data: { message: (error as Error).message } }
    }
  }
}
