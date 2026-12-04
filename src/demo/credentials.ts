import demoUsers from './demo-users.json'

// Accounts added to the hosted demo's in-browser database. Published on the
// GitHub Pages landing page (pages/index.html), so they are not secret: the
// demo holds only the repository's development data.
export const DEMO_PASSWORD = 'Demo-Vault-2468!'

// Shared with the container image's demo mode (scripts/container/demo.js),
// which gives the same accounts a random password at each start instead.
export const DEMO_USERS: ReadonlyArray<{
  username: string
  name: string
  roleId: number
}> = demoUsers
