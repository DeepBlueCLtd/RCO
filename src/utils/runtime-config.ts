// Per-instance settings read at runtime, so one build (and one container
// image) serves every client. The server sends them from its environment
// (GET /runtime-config.json, see _extensions/api.js); where it sends none
// (dev server, mock mode, hosted demo, older server), the build's values stay.

export type Instance = 'production' | 'test' | 'demo'

export interface RuntimeConfig {
  /** production: normal theme; test: test theme; demo: test theme + banner */
  instance: Instance
  /** optional text shown in the app bar, e.g. the site name */
  label?: string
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

/** Merge what the server sent over the build's defaults. */
export const applyRuntimeConfig = (body: unknown): RuntimeConfig => {
  const next = buildDefaults()
  if (typeof body === 'object' && body !== null) {
    const { instance, label } = body as Record<string, unknown>
    if (typeof instance === 'string' && INSTANCES.has(instance)) {
      next.instance = instance as Instance
    }
    if (typeof label === 'string' && label.trim() !== '') {
      next.label = label.trim()
    }
  }
  current = next
  return current
}

export const DEMO_TITLE_PREFIX = 'DEMO'

export const documentTitle = (base: string, config = current): string =>
  config.instance === 'demo' ? `${DEMO_TITLE_PREFIX} - ${base}` : base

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
