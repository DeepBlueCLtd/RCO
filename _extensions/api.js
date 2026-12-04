const path = require('node:path')
const express = require('express')
const {
  insertPasswordRecord,
  login,
  editPassword,
  updateBefore,
  setUserRole
} = require('../_devExtensions/api')

const getIp = {
  method: 'GET',
  path: '/api/ip',
  handler: (req, res) => {
    res.status(200).json({ ip: req.headers['x-forwarded-for'] })
  }
}

// Per-instance settings the browser reads before first render
// (src/utils/runtime-config.ts). Only what is set is sent: the app keeps its
// build-time defaults for the rest, so `yarn build:test` still works.
const RUNTIME_INSTANCES = new Set(['production', 'test', 'demo'])

// Demo mode only: the logins to show on the login page. The container's
// entrypoint sets these variables in demo mode and clears them otherwise.
const demoLogins = () => {
  if (process.env.RCO_INSTANCE !== 'demo') return undefined
  const usernames = (process.env.RCO_DEMO_USERS || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  const password = process.env.RCO_DEMO_PASSWORD
  if (usernames.length === 0 || !password) return undefined
  return { usernames, password }
}
const runtimeConfig = {
  method: 'GET',
  path: '/runtime-config.json',
  handler: (req, res) => {
    const config = {}
    const instance = process.env.RCO_INSTANCE
    if (RUNTIME_INSTANCES.has(instance)) config.instance = instance
    const label = process.env.RCO_INSTANCE_LABEL
    if (label) config.label = label.slice(0, 80)
    const logins = demoLogins()
    if (logins) config.demoLogins = logins
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json(config)
  }
}

const distPath = path.join(__dirname, '../dist')
const serveDist = express.static(distPath)
let distServed = false

// soul applies helmet's default Content-Security-Policy, whose
// `upgrade-insecure-requests` makes browsers fetch the app's assets over
// https://. Clients serve RCO over plain HTTP, where that fails, so drop
// that directive. Everything is same-origin, so HTTPS deployments lose
// nothing.
const allowPlainHttp = (res) => {
  const csp = res.getHeader('Content-Security-Policy')
  if (typeof csp !== 'string') return
  const directives = csp
    .split(';')
    .map((directive) => directive.trim())
    .filter(
      (directive) => directive && directive !== 'upgrade-insecure-requests'
    )
  res.setHeader('Content-Security-Policy', directives.join(';'))
}

const rcoClient = {
  method: 'GET',
  path: '/',
  handler: (req, res) => {
    // soul has no hook for static files: add them once, on first page load
    if (!distServed) {
      res.app.use(serveDist)
      distServed = true
    }
    allowPlainHttp(res)
    res.sendFile(path.join(distPath, 'index.html'))
  }
}

module.exports = {
  getIp,
  runtimeConfig,
  rcoClient,
  insertPasswordRecord,
  login,
  editPassword,
  updateBefore,
  setUserRole
}
