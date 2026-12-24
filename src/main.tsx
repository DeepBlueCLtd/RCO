import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import NotificationContext from './context/NotificationContext'
import DemoBanner, { DEMO_BANNER_HEIGHT } from './components/DemoBanner'
import {
  applyHostedDemo,
  isDemoInstance,
  loadRuntimeConfig
} from './utils/runtime-config'

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement)

const render = (): void => {
  const demo = isDemoInstance()
  if (demo) {
    const height = `${DEMO_BANNER_HEIGHT}px`
    document.body.style.paddingBottom = height
    // for sticky elements at the foot of the window
    document.body.style.setProperty('--demo-banner-height', height)
  }
  root.render(
    <React.StrictMode>
      <NotificationContext>
        <App />
      </NotificationContext>
      {demo && <DemoBanner />}
    </React.StrictMode>
  )
}

if (process.env.VITE_DEMO) {
  // hosted demo: the backend runs in the browser (see src/demo/)
  root.render(<p style={{ fontFamily: 'sans-serif' }}>Loading demo…</p>)
  import('./demo')
    .then(async ({ startDemoBackend, demoLogins }) => {
      await startDemoBackend()
      // demo theme, banner, tab title and logins, as the container's demo mode
      applyHostedDemo(demoLogins)
      render()
    })
    .catch((error: Error) => {
      root.render(
        <p style={{ fontFamily: 'sans-serif' }}>
          The demo could not start: {error.message}
        </p>
      )
    })
} else {
  // per-instance settings (theme, demo banner) come from the server
  loadRuntimeConfig().then(render).catch(render)
}
