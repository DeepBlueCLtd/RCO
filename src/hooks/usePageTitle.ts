import { useEffect } from 'react'
import { documentTitle } from '../utils/runtime-config'

/** Names the browser tab, so that several can be told apart. */
export default function usePageTitle(title: string | undefined): void {
  useEffect(() => {
    if (!title) return
    document.title = documentTitle(`${title} - VAL`)
    return () => {
      document.title = documentTitle('VAL')
    }
  }, [title])
}
