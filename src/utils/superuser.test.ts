import { isSuperuser } from './superuser'

describe('isSuperuser', () => {
  it.each([true, 1, '1', 'true', 'TRUE', 'True'])('%p is a superuser', (v) => {
    expect(isSuperuser(v)).toBe(true)
  })

  it.each([false, 0, '0', 'false', 'FALSE', '', null, undefined, 2, 'yes'])(
    '%p is not a superuser',
    (v) => {
      expect(isSuperuser(v)).toBe(false)
    }
  )
})
