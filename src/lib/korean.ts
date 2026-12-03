import { CharStatus } from './statuses'

export const KOREAN_CONSONANTS = [
  'ㄱ',
  'ㄴ',
  'ㄷ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅅ',
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
  'ㄲ',
  'ㄸ',
  'ㅃ',
  'ㅆ',
  'ㅉ',
] as const

export const KOREAN_VOWELS = [
  'ㅏ',
  'ㅑ',
  'ㅓ',
  'ㅕ',
  'ㅗ',
  'ㅛ',
  'ㅜ',
  'ㅠ',
  'ㅡ',
  'ㅣ',
  'ㅐ',
  'ㅒ',
  'ㅔ',
  'ㅖ',
] as const

const INITIALS = [
  'ㄱ',
  'ㄲ',
  'ㄴ',
  'ㄷ',
  'ㄸ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅃ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅉ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
]
const MEDIALS = [
  'ㅏ',
  'ㅐ',
  'ㅑ',
  'ㅒ',
  'ㅓ',
  'ㅔ',
  'ㅕ',
  'ㅖ',
  'ㅗ',
  'ㅘ',
  'ㅙ',
  'ㅚ',
  'ㅛ',
  'ㅜ',
  'ㅝ',
  'ㅞ',
  'ㅟ',
  'ㅠ',
  'ㅡ',
  'ㅢ',
  'ㅣ',
]
const FINALS = [
  '',
  'ㄱ',
  'ㄲ',
  'ㄳ',
  'ㄴ',
  'ㄵ',
  'ㄶ',
  'ㄷ',
  'ㄹ',
  'ㄺ',
  'ㄻ',
  'ㄼ',
  'ㄽ',
  'ㄾ',
  'ㄿ',
  'ㅀ',
  'ㅁ',
  'ㅂ',
  'ㅄ',
  'ㅅ',
  'ㅆ',
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
]

const COMPOUND_VOWELS: Record<string, readonly string[]> = {
  ㅘ: ['ㅗ', 'ㅏ'],
  ㅙ: ['ㅗ', 'ㅐ'],
  ㅚ: ['ㅗ', 'ㅣ'],
  ㅝ: ['ㅜ', 'ㅓ'],
  ㅞ: ['ㅜ', 'ㅔ'],
  ㅟ: ['ㅜ', 'ㅣ'],
  ㅢ: ['ㅡ', 'ㅣ'],
}
const COMPOUND_FINALS: Record<string, readonly string[]> = {
  ㄳ: ['ㄱ', 'ㅅ'],
  ㄵ: ['ㄴ', 'ㅈ'],
  ㄶ: ['ㄴ', 'ㅎ'],
  ㄺ: ['ㄹ', 'ㄱ'],
  ㄻ: ['ㄹ', 'ㅁ'],
  ㄼ: ['ㄹ', 'ㅂ'],
  ㄽ: ['ㄹ', 'ㅅ'],
  ㄾ: ['ㄹ', 'ㅌ'],
  ㄿ: ['ㄹ', 'ㅍ'],
  ㅀ: ['ㄹ', 'ㅎ'],
  ㅄ: ['ㅂ', 'ㅅ'],
}

export type KoreanWordShape = readonly number[]

export const isHangulSyllable = (value: string) => /^[가-힣]$/.test(value)

export const decomposeKoreanSyllable = (syllable: string): string[] => {
  if (!isHangulSyllable(syllable)) return []
  const offset = syllable.charCodeAt(0) - 0xac00
  const initial = INITIALS[Math.floor(offset / 588)]
  const medial = MEDIALS[Math.floor((offset % 588) / 28)]
  const final = FINALS[offset % 28]

  return [
    initial,
    ...(COMPOUND_VOWELS[medial] ?? [medial]),
    ...(final ? COMPOUND_FINALS[final] ?? [final] : []),
  ]
}

export const decomposeKoreanWord = (word: string) =>
  Array.from(word).map(decomposeKoreanSyllable)

export const flattenKoreanWord = (word: string) =>
  decomposeKoreanWord(word).flat()

// Standard Korean keyboard (두벌식): physical key → jamo.
// Uses the key's position (event.code), so it works whether the computer's
// keyboard is set to Korean or English.
const KEY_TO_JAMO: Record<string, string> = {
  KeyQ: 'ㅂ',
  KeyW: 'ㅈ',
  KeyE: 'ㄷ',
  KeyR: 'ㄱ',
  KeyT: 'ㅅ',
  KeyY: 'ㅛ',
  KeyU: 'ㅕ',
  KeyI: 'ㅑ',
  KeyO: 'ㅐ',
  KeyP: 'ㅔ',
  KeyA: 'ㅁ',
  KeyS: 'ㄴ',
  KeyD: 'ㅇ',
  KeyF: 'ㄹ',
  KeyG: 'ㅎ',
  KeyH: 'ㅗ',
  KeyJ: 'ㅓ',
  KeyK: 'ㅏ',
  KeyL: 'ㅣ',
  KeyZ: 'ㅋ',
  KeyX: 'ㅌ',
  KeyC: 'ㅊ',
  KeyV: 'ㅍ',
  KeyB: 'ㅠ',
  KeyN: 'ㅜ',
  KeyM: 'ㅡ',
}
// keys that give a different jamo with Shift (ㄲ ㄸ ㅃ ㅆ ㅉ ㅒ ㅖ)
const SHIFT_KEY_TO_JAMO: Record<string, string> = {
  KeyQ: 'ㅃ',
  KeyW: 'ㅉ',
  KeyE: 'ㄸ',
  KeyR: 'ㄲ',
  KeyT: 'ㅆ',
  KeyO: 'ㅒ',
  KeyP: 'ㅖ',
}

// One key press → one jamo (or undefined for keys that aren't letters)
export const jamoFromKey = (code: string, shiftKey: boolean) =>
  (shiftKey && SHIFT_KEY_TO_JAMO[code]) || KEY_TO_JAMO[code]

export const getKoreanWordShape = (word: string): KoreanWordShape =>
  decomposeKoreanWord(word).map((syllable) => syllable.length)

// Builds a word from jamo typed into the answer's syllable boxes, one box group
// per syllable. Returns null when a group can't make a real Hangul syllable
// (e.g. ㅏㅅ); such a guess can't be in the dictionary anyway.
export const composeKoreanGuess = (
  jamo: readonly string[],
  solution: string
) => {
  let start = 0
  const syllables: string[] = []
  for (const count of getKoreanWordShape(solution)) {
    const group = jamo.slice(start, start + count)
    start += count
    const syllable = composeKoreanJamo(group)
    // must be exactly one syllable that uses every jamo in its group
    if (
      !syllable ||
      Array.from(syllable).length !== 1 ||
      flattenKoreanWord(syllable).join('') !== group.join('')
    ) {
      return null
    }
    syllables.push(syllable)
  }
  return syllables.join('')
}

export const sameKoreanWordShape = (first: string, second: string) => {
  const firstShape = getKoreanWordShape(first)
  const secondShape = getKoreanWordShape(second)
  return (
    firstShape.length === secondShape.length &&
    firstShape.every((count, index) => count === secondShape[index])
  )
}

export const getKoreanGuessStatuses = (solution: string, guess: string) => {
  const solutionJamo = flattenKoreanWord(solution)
  const guessJamo = flattenKoreanWord(guess)
  const statuses: CharStatus[] = Array(guessJamo.length)
  const taken = solutionJamo.map(() => false)

  guessJamo.forEach((jamo, index) => {
    if (jamo === solutionJamo[index]) {
      statuses[index] = 'correct'
      taken[index] = true
    }
  })
  guessJamo.forEach((jamo, index) => {
    if (statuses[index]) return
    const available = solutionJamo.findIndex(
      (answerJamo, answerIndex) => answerJamo === jamo && !taken[answerIndex]
    )
    if (available === -1) {
      statuses[index] = 'absent'
    } else {
      statuses[index] = 'present'
      taken[available] = true
    }
  })
  return statuses
}

const VOWEL_COMBINATIONS: Record<string, string> = {
  ㅗㅏ: 'ㅘ',
  ㅗㅐ: 'ㅙ',
  ㅗㅣ: 'ㅚ',
  ㅜㅓ: 'ㅝ',
  ㅜㅔ: 'ㅞ',
  ㅜㅣ: 'ㅟ',
  ㅡㅣ: 'ㅢ',
}
const FINAL_COMBINATIONS: Record<string, string> = Object.fromEntries(
  Object.entries(COMPOUND_FINALS).map(([combined, parts]) => [
    parts.join(''),
    combined,
  ])
)

// Converts the 33 on-screen jamo into complete Hangul syllables. It also
// accepts decomposed text from composition events, so both input methods use
// the same validation path.
export const composeKoreanJamo = (jamo: readonly string[]) => {
  const output: string[] = []
  let index = 0
  while (index < jamo.length) {
    const initialIndex = INITIALS.indexOf(jamo[index])
    const medialIndex = MEDIALS.indexOf(jamo[index + 1])
    if (initialIndex === -1 || medialIndex === -1) return null

    let medial = jamo[index + 1]
    let consumed = 2
    const combinedMedial = VOWEL_COMBINATIONS[`${medial}${jamo[index + 2]}`]
    if (combinedMedial) {
      medial = combinedMedial
      consumed += 1
    }

    let final = ''
    const next = jamo[index + consumed]
    // A consonant followed by a vowel starts the next syllable. Otherwise it
    // is a final consonant; two compatible finals form a double final.
    if (
      FINALS.includes(next) &&
      !MEDIALS.includes(jamo[index + consumed + 1])
    ) {
      final = next
      consumed += 1
      const combinedFinal =
        FINAL_COMBINATIONS[`${final}${jamo[index + consumed]}`]
      if (combinedFinal && !MEDIALS.includes(jamo[index + consumed + 1])) {
        final = combinedFinal
        consumed += 1
      }
    }

    output.push(
      String.fromCharCode(
        0xac00 +
          (initialIndex * 21 + MEDIALS.indexOf(medial)) * 28 +
          FINALS.indexOf(final)
      )
    )
    index += consumed
  }
  return output.join('')
}
