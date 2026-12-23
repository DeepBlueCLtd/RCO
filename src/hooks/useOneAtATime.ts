import { useRef } from 'react'

/**
 * Runs an action unless one is still running, so that a double click doesn't
 * do it, and audit it, twice.
 */
export default function useOneAtATime(): (
  action: () => Promise<void>
) => Promise<void> {
  const running = useRef(false)

  return async (action) => {
    if (running.current) return
    running.current = true
    try {
      await action()
    } finally {
      running.current = false
    }
  }
}
