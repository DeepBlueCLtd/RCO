import { defineConfig } from 'vitepress'

const REPO = 'https://github.com/DeepBlueCLtd/RCO'
const SITE = 'https://deepbluecltd.github.io/RCO/'

export default defineConfig({
  title: 'VAL documentation',
  description: 'System and maintainer documentation for VAL (Vault Asset Log)',
  lang: 'en-GB',
  // Pull request previews are served from /RCO/pr/<number>/docs/
  base: process.env.DOCS_BASE ?? '/RCO/docs/',
  // Dead links fail the build (VitePress's default)
  markdown: {
    config: (md) => {
      const fence = md.renderer.rules.fence!
      md.renderer.rules.fence = (tokens, idx, ...rest) =>
        tokens[idx].info.trim() === 'mermaid'
          ? `<MermaidDiagram code="${encodeURIComponent(
              tokens[idx].content
            )}" />`
          : fence(tokens, idx, ...rest)
    }
  },
  themeConfig: {
    search: { provider: 'local' },
    outline: [2, 3],
    nav: [
      { text: 'User guide', link: '/user-guide/' },
      { text: 'Demo', link: `${SITE}demo/` },
      { text: 'Previews', link: `${SITE}#previews` }
    ],
    sidebar: [
      {
        text: 'Start here',
        items: [
          { text: 'Introduction', link: '/' },
          { text: 'What VAL does', link: '/guide/features' },
          { text: 'A tour in ten minutes', link: '/guide/tour' },
          { text: 'Your first day', link: '/guide/first-day' },
          { text: 'Glossary', link: '/guide/glossary' },
          { text: 'Background and history', link: '/guide/background' }
        ]
      },
      {
        text: 'User guide (draft)',
        items: [
          { text: 'Using VAL', link: '/user-guide/' },
          { text: 'Getting started', link: '/user-guide/getting-started' },
          { text: 'Finding items', link: '/user-guide/finding-items' },
          { text: 'Receiving items', link: '/user-guide/receiving-items' },
          { text: 'Lending items', link: '/user-guide/lending-items' },
          { text: 'Mustering', link: '/user-guide/mustering' },
          { text: 'Sending items out', link: '/user-guide/sending-items' },
          { text: 'Destroying items', link: '/user-guide/destroying-items' },
          { text: 'Looking after users', link: '/user-guide/users' },
          { text: 'Looking after the lists', link: '/user-guide/lists' },
          {
            text: 'Putting things right',
            link: '/user-guide/putting-things-right'
          },
          { text: 'Good practice', link: '/user-guide/good-practice' }
        ]
      },
      {
        text: 'Business processes',
        items: [
          { text: 'The life of an item', link: '/processes/' },
          { text: 'Receiving items', link: '/processes/receiving' },
          { text: 'Loans', link: '/processes/loans' },
          { text: 'Mustering', link: '/processes/mustering' },
          { text: 'Dispatch and hasteners', link: '/processes/dispatch' },
          { text: 'Destruction', link: '/processes/destruction' },
          { text: 'Users', link: '/processes/users' },
          { text: 'The audit trail', link: '/processes/audit' }
        ]
      },
      {
        text: 'Architecture',
        items: [
          { text: 'System overview', link: '/architecture/' },
          { text: 'The web app', link: '/architecture/frontend' },
          { text: 'The data provider', link: '/architecture/data-provider' },
          { text: 'The server', link: '/architecture/server' },
          { text: 'Roles and permissions', link: '/architecture/roles' },
          { text: 'Database schema', link: '/architecture/database' }
        ]
      },
      {
        text: 'Maintaining',
        items: [
          { text: 'Development', link: '/maintaining/development' },
          { text: 'Testing', link: '/maintaining/testing' },
          {
            text: 'Exploratory testing',
            link: '/maintaining/exploratory-testing'
          },
          { text: 'Database changes', link: '/maintaining/database-changes' },
          { text: 'Releases', link: '/maintaining/releases' },
          { text: 'This site and the demo', link: '/gh-pages' }
        ]
      },
      {
        text: 'Operations',
        items: [
          { text: 'Running with podman', link: '/runbooks/podman' },
          { text: 'Installing from a zip', link: '/runbooks/zip-install' },
          { text: 'v1.1.0 pilot (DEV)', link: '/runbooks/v1.1.0-dev-pilot' },
          { text: 'v1.1.0 deployment (LIVE)', link: '/runbooks/v1.1.0-deploy' }
        ]
      },
      {
        text: 'Decisions',
        items: [
          {
            text: '0001: Backend platform',
            link: '/adr/0001-backend-platform'
          },
          {
            text: '0002: Node.js upgrade',
            link: '/adr/0002-node-runtime-upgrade'
          }
        ]
      }
    ],
    socialLinks: [{ icon: 'github', link: REPO }],
    editLink: {
      pattern: `${REPO}/edit/main/docs/:path`,
      text: 'Edit this page on GitHub'
    }
  }
})
