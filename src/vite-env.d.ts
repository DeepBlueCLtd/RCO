import 'vite/client'

declare global {
  /** Build time, 'YYYY-MM-DD HH:MM:SS' (UTC), set in vite.config.mts */
  const VAL_BUILD_DATE: string
}
