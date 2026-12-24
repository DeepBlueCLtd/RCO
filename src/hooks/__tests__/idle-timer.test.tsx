import { render, waitFor } from '@testing-library/react'
import { useIdleTimer } from 'react-idle-timer'

// The session timeout (App.tsx) relies on react-idle-timer: check that it
// still fires under the installed React (19 since #1204). Real timers:
// the library keeps the setTimeout it found when it loaded.
const IdleProbe = ({
  onIdle
}: Readonly<{ onIdle: () => void }>): React.ReactElement => {
  useIdleTimer({ timeout: 300, onIdle })
  return <div />
}

describe('react-idle-timer', () => {
  it('calls onIdle once the timeout passes with no activity', async () => {
    const onIdle = jest.fn()
    const start = Date.now()
    render(<IdleProbe onIdle={onIdle} />)
    expect(onIdle).not.toHaveBeenCalled()
    await waitFor(() => {
      expect(onIdle).toHaveBeenCalledTimes(1)
    })
    expect(Date.now() - start).toBeGreaterThanOrEqual(290)
  })
})
