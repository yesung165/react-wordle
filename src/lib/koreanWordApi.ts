import axios from 'axios'

// Korean Basic Dictionary Open API: https://krdict.korean.go.kr/kor/openApi/openApiInfo
//
// This module is deliberately not wired into a game mode yet. A Korean mode can
// use getRandomKoreanWord() for an answer and isValidKoreanWord() for guesses.
// The API is search-based rather than a random-word API, so random initial
// syllables are used to obtain a varied set of dictionary entries.
const KOREAN_DICTIONARY_API_URL = 'https://krdict.korean.go.kr/api/search'
const REQUEST_TIMEOUT_MS = 20000
const MAX_RANDOM_ATTEMPTS = 8
const NOUN_PART_OF_SPEECH = '명사'
const NOUN_PART_OF_SPEECH_CODE = 1
const RANDOM_SEARCH_SEEDS = [
  '가',
  '나',
  '다',
  '라',
  '마',
  '바',
  '사',
  '아',
  '자',
  '차',
  '카',
  '타',
  '파',
  '하',
  '고',
  '노',
  '도',
  '로',
  '모',
  '보',
  '소',
  '오',
  '조',
  '초',
  '코',
  '토',
  '포',
  '호',
  '기',
  '니',
  '디',
  '리',
  '미',
  '비',
  '시',
  '이',
  '지',
  '치',
  '키',
  '티',
  '피',
  '히',
  '구',
  '누',
  '두',
  '루',
  '무',
  '부',
  '수',
  '우',
  '주',
  '추',
  '쿠',
  '투',
  '푸',
  '후',
] as const

const apiKey = process.env.REACT_APP_KOREAN_DICTIONARY_API_KEY
const proxyUrl = process.env.REACT_APP_KOREAN_DICTIONARY_PROXY_URL

type KoreanDictionaryItem = {
  word: string
  partOfSpeech: string
  definitions: string[]
}

// one meaning of a word, for the Meaning popup
export type KoreanMeaning = {
  partOfSpeech: string
  definition: string
}

const validKoreanWordCache = new Map<string, boolean>()
// meanings of every word seen in a search, so the answer's Meaning needs no new request
const meaningCache = new Map<string, KoreanMeaning[]>()

const rememberMeanings = (items: KoreanDictionaryItem[]) => {
  // a word can appear as several entries (사과 apple / 사과 apology): join them
  const found = new Map<string, KoreanMeaning[]>()
  items.forEach(({ word, partOfSpeech, definitions }) => {
    const meanings = found.get(word) ?? []
    definitions.forEach((definition) =>
      meanings.push({ partOfSpeech, definition })
    )
    found.set(word, meanings)
  })
  // keep what was saved first so later searches don't add duplicates
  found.forEach((meanings, word) => {
    if (!meaningCache.has(word)) meaningCache.set(word, meanings)
  })
}

const normaliseWord = (word: string) => word.normalize('NFC').trim()

const isHangulWord = (word: string) => /^[\uAC00-\uD7A3]+$/.test(word)

const createApiUnavailableError = () =>
  new Error(
    'Korean dictionary API is not configured. Set REACT_APP_KOREAN_DICTIONARY_PROXY_URL.'
  )

const parseDictionaryResponse = (xml: string): KoreanDictionaryItem[] => {
  const document = new DOMParser().parseFromString(xml, 'application/xml')
  const parserError = document.querySelector('parsererror')
  if (parserError) {
    throw new Error('Korean dictionary API returned malformed XML')
  }

  const error = document.querySelector('error message')?.textContent?.trim()
  if (error) {
    throw new Error(`Korean dictionary API error: ${error}`)
  }

  return Array.from(document.querySelectorAll('item')).flatMap((item) => {
    const word = normaliseWord(item.querySelector('word')?.textContent ?? '')
    if (!word) return []

    return [
      {
        word,
        partOfSpeech: item.querySelector('pos')?.textContent?.trim() ?? '',
        // each <sense> holds one <definition>
        definitions: Array.from(item.querySelectorAll('sense definition'))
          .map((node) => node.textContent?.trim() ?? '')
          .filter((definition) => definition !== ''),
      },
    ]
  })
}

const searchKoreanDictionary = async (
  query: string,
  num = 10,
  nounOnly = false
) => {
  // A proxy is the production configuration: it keeps the issued dictionary
  // key off the public React bundle. It must accept `q`, `num`, and (when
  // present) `pos` query params and return the unmodified XML from the
  // dictionary API.
  if (proxyUrl) {
    const response = await axios.get<string>(proxyUrl, {
      params: {
        q: query,
        num,
        ...(nounOnly ? { pos: NOUN_PART_OF_SPEECH_CODE } : {}),
      },
      responseType: 'text',
      timeout: REQUEST_TIMEOUT_MS,
    })
    return parseDictionaryResponse(response.data)
  }

  // Useful for local development only. CRA embeds REACT_APP_* values in the
  // browser bundle, so do not use this option with a production credential.
  if (!apiKey) throw createApiUnavailableError()

  const response = await axios.get<string>(KOREAN_DICTIONARY_API_URL, {
    params: {
      key: apiKey,
      q: query,
      num,
      part: 'word',
      sort: 'popular',
      ...(nounOnly ? { pos: NOUN_PART_OF_SPEECH_CODE } : {}),
    },
    responseType: 'text',
    timeout: REQUEST_TIMEOUT_MS,
  })
  return parseDictionaryResponse(response.data)
}

const randomSearchSeed = () =>
  RANDOM_SEARCH_SEEDS[Math.floor(Math.random() * RANDOM_SEARCH_SEEDS.length)]

// Returns a random-looking dictionary headword containing exactly `length`
// Hangul syllables. The API has no random endpoint, so this samples searches
// using common syllables (rather than every possible Unicode syllable) and
// chooses one matching result at random.
export const getRandomKoreanWord = async (length: number) => {
  for (let attempt = 0; attempt < MAX_RANDOM_ATTEMPTS; attempt += 1) {
    const entries = await searchKoreanDictionary(
      randomSearchSeed(),
      100,
      true
    )
    rememberMeanings(entries)
    const candidates = entries.filter(
      ({ word, partOfSpeech }) =>
        partOfSpeech === NOUN_PART_OF_SPEECH &&
        isHangulWord(word) &&
        Array.from(word).length === length
    )
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)].word
    }
  }

  throw new Error('Korean dictionary API did not return a suitable word')
}

// Checks that a pure-Hangul guess is a dictionary headword. Results are cached
// for the lifetime of the page to avoid repeated dictionary requests.
export const isValidKoreanWord = async (word: string) => {
  const normalised = normaliseWord(word)
  if (!isHangulWord(normalised)) return false

  const cached = validKoreanWordCache.get(normalised)
  if (cached !== undefined) return cached

  const entries = await searchKoreanDictionary(normalised)
  const isValid = entries.some(
    ({ word: entryWord }) => entryWord === normalised
  )
  validKoreanWordCache.set(normalised, isValid)
  return isValid
}

// Returns the dictionary meanings of a word. Uses meanings saved when the
// answer was picked; searches the dictionary only if none were saved.
export const getKoreanMeanings = async (word: string) => {
  const normalised = normaliseWord(word)
  const cached = meaningCache.get(normalised)
  if (cached && cached.length > 0) return cached

  const entries = await searchKoreanDictionary(normalised)
  rememberMeanings(entries.filter((entry) => entry.word === normalised))
  return meaningCache.get(normalised) ?? []
}
