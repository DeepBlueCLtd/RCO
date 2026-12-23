import { incrementSerial } from './increment-serial'

describe('incrementSerial', () => {
  it.each([
    ['12', '13'],
    ['999', '1000'],
    ['1000', '1001'],
    ['125/2022', '126/2022'],
    ['1250/2022', '1251/2022'],
    ['1999/2022', '2000/2022'],
    ['2022/125', '2022/126'],
    ['AB-0099', 'AB-0100'],
    ['AB 12 of 40', 'AB 13 of 40'],
    ['AB 2022', 'AB 2022'],
    ['LEP', 'LEP'],
    ['', '']
  ])('turns "%s" into "%s"', (serial, next) => {
    expect(incrementSerial(serial)).toBe(next)
  })
})
