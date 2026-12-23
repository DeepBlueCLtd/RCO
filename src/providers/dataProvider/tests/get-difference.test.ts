import { getDifference } from '../dataprovider-utils'

describe('getDifference', () => {
  it('returns the previous value of a changed or cleared field', () => {
    expect(
      getDifference(
        { remarks: null, consecSheets: '2', mediaType: 1 },
        { remarks: 'Old', consecSheets: '1', mediaType: 1 }
      )
    ).toEqual({ remarks: 'Old', consecSheets: '1' })
  })

  it.each([null, undefined, ''])('ignores null replacing %p', (previous) => {
    expect(getDifference({ remarks: null }, { remarks: previous })).toEqual({})
  })
})
