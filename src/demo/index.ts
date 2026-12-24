// Hosted demo (GitHub Pages): answer the app's API calls in the browser.
// Loaded only when the app is built with VITE_DEMO=true (yarn build:demo).
// The database is the repository's db/RCO2.sqlite plus the demo accounts,
// held in memory: changes last until the page is reloaded. A tab that the demo
// opens, as for an item, starts with a copy of the data as it was then.
import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig
} from 'axios'
import initSqlJs from 'sql.js'
import { markDemoReports, seedDemoUsers } from './seed'
import { DEMO_PASSWORD, DEMO_USERS } from './credentials'
import type { DemoLogins } from '../utils/runtime-config'
import {
  createSoulEmulator,
  type Session,
  type SessionStore
} from './soulEmulator'

// soul keeps the login in cookies; keep it for the browser tab
const SESSION_KEY = 'val-demo-session'
const tabSessionStore = (): SessionStore => ({
  get: () => {
    try {
      const value = sessionStorage.getItem(SESSION_KEY)
      return value ? (JSON.parse(value) as Session) : null
    } catch {
      return null
    }
  },
  set: (session) => {
    try {
      if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
      else sessionStorage.removeItem(SESSION_KEY)
    } catch {
      // storage unavailable: the login lasts until the page is reloaded
    }
  }
})

const parseBody = (data: unknown): unknown => {
  if (typeof data !== 'string') return data
  try {
    return JSON.parse(data)
  } catch {
    return data
  }
}

export const demoAdapter = (
  handle: ReturnType<typeof createSoulEmulator>
): AxiosAdapter => {
  return async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const url = config.url ?? ''
    const apiIndex = url.indexOf('/api/')
    const result =
      apiIndex === -1
        ? { status: 404, data: { message: `Not found: ${url}` } }
        : handle({
            method: config.method ?? 'get',
            url: url.slice(apiIndex),
            body: parseBody(config.data)
          })
    const response: AxiosResponse = {
      data: result.data,
      status: result.status,
      statusText: String(result.status),
      headers: new AxiosHeaders({ 'content-type': 'application/json' }),
      config,
      request: {}
    }
    const validate = config.validateStatus
    if (!validate || validate(result.status)) return response
    throw new AxiosError(
      `Request failed with status code ${result.status}`,
      result.status >= 500
        ? AxiosError.ERR_BAD_RESPONSE
        : AxiosError.ERR_BAD_REQUEST,
      config,
      response.request,
      response
    )
  }
}

// served next to index.html by the val-demo-files plugin (vite.config.mts)
const demoFile = (name: string): string => `demo-data/${name}`

/** Shown on the login page (src/pages/Login.tsx). */
export const demoLogins: DemoLogins = {
  usernames: DEMO_USERS.map((user) => user.username),
  password: DEMO_PASSWORD
}

interface DemoWindow extends Window {
  valDemoDatabase?: () => Uint8Array
}

/** The data of the demo tab that opened this one, if it is still open. */
const openerDatabase = (): Uint8Array | undefined => {
  try {
    return (window.opener as DemoWindow | null)?.valDemoDatabase?.()
  } catch {
    // opened from another site
    return undefined
  }
}

export const startDemoBackend = async (): Promise<void> => {
  const [SQL, dbFile] = await Promise.all([
    initSqlJs({ locateFile: () => demoFile('sql-wasm.wasm') }),
    fetch(demoFile('RCO2.sqlite')).then(async (res) => {
      if (!res.ok)
        throw new Error(`Could not load the demo database (${res.status})`)
      return new Uint8Array(await res.arrayBuffer())
    })
  ])
  const copied = openerDatabase()
  const db = new SQL.Database(copied ?? dbFile)
  if (copied === undefined) {
    seedDemoUsers(db)
    markDemoReports(db)
  }
  ;(window as DemoWindow).valDemoDatabase = () => db.export()
  axios.defaults.adapter = demoAdapter(
    createSoulEmulator(db, tabSessionStore())
  )
}
