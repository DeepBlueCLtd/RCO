import { type ReactElement } from 'react'

export const DEMO_BANNER_TEXT = 'DEMO DATA — not for operational use'
export const DEMO_BANNER_HEIGHT = 32

/**
 * Shown on every page when the server runs on its bundled sample data
 * (RCO_INSTANCE=demo). Fixed and without a close button, by design.
 */
const DemoBanner = (): ReactElement => (
  <div
    role='status'
    data-testid='demo-banner'
    style={{
      position: 'fixed',
      left: 0,
      right: 0,
      bottom: 0,
      height: DEMO_BANNER_HEIGHT,
      zIndex: 2000,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#ffb300',
      color: '#000',
      fontFamily: 'sans-serif',
      fontWeight: 700,
      letterSpacing: '0.05em',
      pointerEvents: 'none'
    }}>
    {DEMO_BANNER_TEXT}
  </div>
)

export default DemoBanner
