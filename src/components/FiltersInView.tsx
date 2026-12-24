import type React from 'react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useListContext } from 'react-admin'
import { useScrollTrigger } from '@mui/material'

// the height of one line of filters
const LINE_HEIGHT = 64

/** For the `sx` of a List that has FiltersInView, inside a BelowAppBar. */
export const filtersInViewStyles = {
  // the table's actions and headers stick below the filters
  '--filters-height': `${LINE_HEIGHT}px`,
  '& .RaList-actions': {
    position: 'sticky',
    top: 'var(--app-bar-height)',
    zIndex: 4,
    backgroundColor: 'background.default',
    alignItems: 'flex-start',
    // the buttons are level with the first line, which is the one that stays
    '& > .MuiToolbar-root': { marginTop: 2 }
  }
}

/**
 * Keeps the first line of a list's search and filters in view as the page
 * scrolls. The table slides over any more lines, so that they don't take its
 * space. The list goes back to the top when its filters change.
 */
const FiltersInView = (): React.ReactElement => {
  const marker = useRef<HTMLSpanElement>(null)
  const appBarHidden = useScrollTrigger()
  const { filterValues, displayedFilters } = useListContext()
  const filters = JSON.stringify([filterValues, displayedFilters])
  const shownFilters = useRef(filters)

  useLayoutEffect(() => {
    const list = marker.current?.closest('.RaList-main')
    const toolbar = list?.querySelector<HTMLElement>('.RaList-actions')
    const table = list?.querySelector('.RaList-content')
    if (!toolbar || !table) return

    const hiddenHeight = (): number => {
      const { bottom, height } = toolbar.getBoundingClientRect()
      const overlap = bottom - table.getBoundingClientRect().top
      return Math.max(0, Math.min(overlap, height - LINE_HEIGHT))
    }
    const hideOverlap = (): void => {
      const height = hiddenHeight()
      toolbar.style.clipPath = height > 0 ? `inset(0 0 ${height}px 0)` : ''
    }
    // the Tab key can reach a filter that is hidden
    const showFocused = ({ target }: FocusEvent): void => {
      const { bottom } = (target as HTMLElement).getBoundingClientRect()
      const visibleTo = toolbar.getBoundingClientRect().bottom - hiddenHeight()
      if (bottom > visibleTo) window.scrollTo(0, 0)
    }

    hideOverlap()
    window.addEventListener('scroll', hideOverlap, { passive: true })
    window.addEventListener('resize', hideOverlap)
    toolbar.addEventListener('focusin', showFocused)
    return () => {
      window.removeEventListener('scroll', hideOverlap)
      window.removeEventListener('resize', hideOverlap)
      toolbar.removeEventListener('focusin', showFocused)
    }
  }, [appBarHidden, filters])

  useEffect(() => {
    if (shownFilters.current === filters) return
    shownFilters.current = filters
    window.scrollTo(0, 0)
  }, [filters])

  return <span ref={marker} hidden />
}

export default FiltersInView
