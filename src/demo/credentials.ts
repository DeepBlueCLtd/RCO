import demoUsers from './demo-users.json'

// Accounts added to the hosted demo's in-browser database. Shown on the login
// page and published on the GitHub Pages landing page (pages/index.html), so
// they are not secret: the demo holds only the repository's development data.
// The container image's demo mode (scripts/container/demo.js) uses the same
// password by default.
export const DEMO_PASSWORD = 'demo'

// Shared with the container image's demo mode.
export const DEMO_USERS: ReadonlyArray<{
  username: string
  name: string
  roleId: number
}> = demoUsers
