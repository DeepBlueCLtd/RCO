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
      { text: 'Demo', link: `${SITE}demo/` },
      { text: 'Previews', link: `${SITE}#previews` }
    ],
    sidebar: [
      { text: 'Introduction', link: '/' },
      {
        text: 'Operations',
        items: [
          { text: 'Running with podman', link: '/runbooks/podman' },
          { text: 'v1.1.0 pilot (DEV)', link: '/runbooks/v1.1.0-dev-pilot' },
          { text: 'v1.1.0 deployment (LIVE)', link: '/runbooks/v1.1.0-deploy' }
        ]
      },
      {
        text: 'Maintaining',
        items: [{ text: 'This site and the demo', link: '/gh-pages' }]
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
