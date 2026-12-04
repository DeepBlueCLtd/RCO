// Per-instance settings read at runtime, so one build (and one container
// image) serves every client. The server sends them from its environment
// (GET /runtime-config.json, see _extensions/api.js); where it sends none
// (dev server, mock mode, older server), the build's values stay. The hosted
// demo sets its own (applyHostedDemo).

export type Instance = 'production' | 'test' | 'demo'

/** Demo only: the logins the login page shows (they hold sample data only). */
export interface DemoLogins {
  usernames: string[]
  password: string
}

export interface RuntimeConfig {
  /** production: normal theme; test: test theme; demo: test theme + banner */
  instance: Instance
  /** optional text shown in the app bar, e.g. the site name */
  label?: string
  /** demo instances only */
  demoLogins?: DemoLogins
}

const INSTANCES = new Set<string>(['production', 'test', 'demo'])

export const buildDefaults = (): RuntimeConfig => ({
  instance: process.env.VAL_TEST === 'true' ? 'test' : 'production'
})

let current: RuntimeConfig = buildDefaults()

export const getRuntimeConfig = (): RuntimeConfig => current

/** The test colour scheme: test instances and demos. */
export const usesTestTheme = (): boolean => current.instance !== 'production'

export const isDemoInstance = (): boolean => current.instance === 'demo'

const MAX_DEMO_USERS = 10
const MAX_LENGTH = 128

const isShortText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= MAX_LENGTH

/** A valid demoLogins value, or undefined. */
export const parseDemoLogins = (value: unknown): DemoLogins | undefined => {
  if (typeof value !== 'object' || value === null) return undefined
  const { usernames, password } = value as Record<string, unknown>
  if (
    !Array.isArray(usernames) ||
    usernames.length === 0 ||
    usernames.length > MAX_DEMO_USERS ||
    !usernames.every(isShortText) ||
    !isShortText(password)
  ) {
    return undefined
  }
  return { usernames: usernames.map((name) => name.trim()), password }
}

export const getDemoLogins = (): DemoLogins | undefined => current.demoLogins

/** Merge what the server sent over the build's defaults. */
export const applyRuntimeConfig = (body: unknown): RuntimeConfig => {
  const next = buildDefaults()
  if (typeof body === 'object' && body !== null) {
    const { instance, label, demoLogins } = body as Record<string, unknown>
    if (typeof instance === 'string' && INSTANCES.has(instance)) {
      next.instance = instance as Instance
    }
    if (typeof label === 'string' && label.trim() !== '') {
      next.label = label.trim()
    }
    // a real instance never shows logins, whatever the server sends
    const logins =
      next.instance === 'demo' ? parseDemoLogins(demoLogins) : undefined
    if (logins) next.demoLogins = logins
  }
  current = next
  return current
}

export const DEMO_TITLE_PREFIX = 'DEMO'

export const documentTitle = (base: string, config = current): string =>
  config.instance === 'demo' ? `${DEMO_TITLE_PREFIX} - ${base}` : base

/**
 * The hosted demo (VITE_DEMO) has no server to ask: it is a demo instance,
 * as the container's demo mode is, with its own logins.
 */
export const applyHostedDemo = (demoLogins: DemoLogins): RuntimeConfig => {
  applyRuntimeConfig({ instance: 'demo', demoLogins })
  document.title = documentTitle(document.title)
  return current
}

/** Fetch the server's settings. Never throws: on any failure, keep defaults. */
export const loadRuntimeConfig = async (): Promise<RuntimeConfig> => {
  try {
    const res = await fetch('./runtime-config.json', { cache: 'no-store' })
    const type = res.headers.get('content-type') ?? ''
    if (res.ok && type.includes('application/json')) {
      applyRuntimeConfig(await res.json())
    }
  } catch {
    // no runtime settings: keep the build's
  }
  document.title = documentTitle(document.title)
  return current
}
