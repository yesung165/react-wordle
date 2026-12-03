import {
  composeKoreanJamo,
  decomposeKoreanSyllable,
  getKoreanGuessStatuses,
  getKoreanWordShape,
  jamoFromKey,
} from './korean'

describe('Korean word utilities', () => {
  test('decomposes simple, compound-vowel, and double-final syllables', () => {
    expect(decomposeKoreanSyllable('한')).toEqual(['ㅎ', 'ㅏ', 'ㄴ'])
    expect(decomposeKoreanSyllable('과')).toEqual(['ㄱ', 'ㅗ', 'ㅏ'])
    expect(decomposeKoreanSyllable('닭')).toEqual(['ㄷ', 'ㅏ', 'ㄹ', 'ㄱ'])
    expect(decomposeKoreanSyllable('까')).toEqual(['ㄲ', 'ㅏ'])
  })

  test('calculates each syllable group for the board', () => {
    expect(getKoreanWordShape('한동대학교')).toEqual([3, 3, 2, 3, 2])
    expect(getKoreanWordShape('느헤미야홀')).toEqual([2, 2, 2, 2, 3])
  })

  test('composes on-screen jamo into syllables', () => {
    expect(composeKoreanJamo(['ㅎ', 'ㅏ', 'ㄴ', 'ㄷ', 'ㅗ', 'ㅇ'])).toBe('한동')
  })

  test('uses remaining counts when evaluating repeated jamo', () => {
    expect(getKoreanGuessStatuses('가가', '가나')).toEqual([
      'correct',
      'correct',
      'absent',
      'correct',
    ])
  })
})

describe('jamoFromKey', () => {
  it('turns one physical key into one jamo', () => {
    expect(jamoFromKey('KeyR', false)).toBe('ㄱ')
    expect(jamoFromKey('KeyR', true)).toBe('ㄲ')
    expect(jamoFromKey('KeyK', false)).toBe('ㅏ')
    expect(jamoFromKey('KeyK', true)).toBe('ㅏ') // no shifted form
    expect(jamoFromKey('KeyP', true)).toBe('ㅖ')
    expect(jamoFromKey('Digit1', false)).toBeUndefined()
  })
})
