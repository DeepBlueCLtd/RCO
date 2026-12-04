import {
  applyHostedDemo,
  applyRuntimeConfig,
  buildDefaults,
  documentTitle,
  getDemoLogins,
  getRuntimeConfig,
  isDemoInstance,
  loadRuntimeConfig,
  parseDemoLogins,
  usesTestTheme
} from './runtime-config'

const respond = (body: unknown, ok = true, type = 'application/json'): void => {
  global.fetch = jest.fn().mockResolvedValue({
    ok,
    headers: { get: () => type },
    json: async () => body
  }) as unknown as typeof fetch
}

describe('runtime config', () => {
  const savedTitle = document.title
  const savedTest = process.env.VAL_TEST

  afterEach(() => {
    document.title = savedTitle
    process.env.VAL_TEST = savedTest
    applyRuntimeConfig({})
  })

  it('defaults to the build value', () => {
    process.env.VAL_TEST = 'true'
    expect(buildDefaults()).toEqual({ instance: 'test' })
    delete process.env.VAL_TEST
    expect(buildDefaults()).toEqual({ instance: 'production' })
  })

  it('keeps the build value where the server sends none', () => {
    process.env.VAL_TEST = 'true'
    applyRuntimeConfig({})
    expect(usesTestTheme()).toBe(true)
  })

  it('takes the instance and label from the server', () => {
    applyRuntimeConfig({ instance: 'test', label: ' Site A ' })
    expect(getRuntimeConfig()).toEqual({ instance: 'test', label: 'Site A' })
    expect(usesTestTheme()).toBe(true)
    expect(isDemoInstance()).toBe(false)
  })

  it('ignores unknown values', () => {
    applyRuntimeConfig({ instance: 'prod', label: 3 })
    expect(getRuntimeConfig()).toEqual({ instance: 'production' })
  })

  it('prefixes the tab title in demo mode', () => {
    expect(documentTitle('VAL', { instance: 'demo' })).toBe('DEMO - VAL')
    expect(documentTitle('VAL', { instance: 'test' })).toBe('VAL')
  })

  it('loads demo mode from the server', async () => {
    document.title = 'VAL'
    respond({ instance: 'demo' })
    await loadRuntimeConfig()
    expect(isDemoInstance()).toBe(true)
    expect(usesTestTheme()).toBe(true)
    expect(document.title).toBe('DEMO - VAL')
  })

  it('keeps defaults when the server has no settings', async () => {
    respond('<html>', false, 'text/html')
    await loadRuntimeConfig()
    expect(getRuntimeConfig()).toEqual(buildDefaults())
  })

  it('keeps defaults when the request fails', async () => {
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('offline')) as unknown as typeof fetch
    await expect(loadRuntimeConfig()).resolves.toEqual(buildDefaults())
  })

  describe('demo logins', () => {
    const logins = { usernames: ['demo', ' demo-user '], password: 'demo' }

    it('are taken in demo mode', () => {
      applyRuntimeConfig({ instance: 'demo', demoLogins: logins })
      expect(getDemoLogins()).toEqual({
        usernames: ['demo', 'demo-user'],
        password: 'demo'
      })
    })

    it('are ignored outside demo mode', () => {
      applyRuntimeConfig({ instance: 'test', demoLogins: logins })
      expect(getDemoLogins()).toBeUndefined()
      applyRuntimeConfig({ demoLogins: logins })
      expect(getDemoLogins()).toBeUndefined()
    })

    it.each([
      ['not an object', 'demo'],
      ['no usernames', { usernames: [], password: 'demo' }],
      ['a blank username', { usernames: ['demo', ' '], password: 'demo' }],
      ['a non-string username', { usernames: [1], password: 'demo' }],
      ['no password', { usernames: ['demo'] }],
      ['a blank password', { usernames: ['demo'], password: '' }],
      ['a long password', { usernames: ['demo'], password: 'x'.repeat(200) }],
      [
        'too many usernames',
        { usernames: Array(11).fill('demo'), password: 'demo' }
      ]
    ])('are refused with %s', (_, value) => {
      expect(parseDemoLogins(value)).toBeUndefined()
      applyRuntimeConfig({ instance: 'demo', demoLogins: value })
      expect(getDemoLogins()).toBeUndefined()
    })

    it('make the hosted demo a demo instance', () => {
      document.title = 'VAL'
      applyHostedDemo({ usernames: ['demo'], password: 'demo' })
      expect(getRuntimeConfig()).toEqual({
        instance: 'demo',
        demoLogins: { usernames: ['demo'], password: 'demo' }
      })
      expect(usesTestTheme()).toBe(true)
      expect(document.title).toBe('DEMO - VAL')
    })
  })
})
