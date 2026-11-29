import axios from 'axios'

// Korean Basic Dictionary Open API: https://krdict.korean.go.kr/kor/openApi/openApiInfo
//
// This module is deliberately not wired into a game mode yet. A Korean mode can
// use getRandomKoreanWord() for an answer and isValidKoreanWord() for guesses.
// The API is search-based rather than a random-word API, so random initial
// syllables are used to obtain a varied set of dictionary entries.
const KOREAN_DICTIONARY_API_URL = 'https://krdict.korean.go.kr/api/search'
const REQUEST_TIMEOUT_MS = 5000
const MAX_RANDOM_ATTEMPTS = 8

const apiKey = process.env.REACT_APP_KOREAN_DICTIONARY_API_KEY
// Vercel serves the bundled `api/korean-dictionary.ts` function at this path
// in production. A custom URL remains available for other deployments.
const proxyUrl =
  process.env.REACT_APP_KOREAN_DICTIONARY_PROXY_URL ||
  (process.env.NODE_ENV === 'production' ? '/api/korean-dictionary' : undefined)

type KoreanDictionaryItem = {
  word: string
  partOfSpeech: string
}

const validKoreanWordCache = new Map<string, boolean>()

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
      },
    ]
  })
}

const searchKoreanDictionary = async (query: string, num = 10) => {
  // A proxy is the production configuration: it keeps the issued dictionary
  // key off the public React bundle. It must accept `q` and `num` query params
  // and return the unmodified XML from the dictionary API.
  if (proxyUrl) {
    const response = await axios.get<string>(proxyUrl, {
      params: { q: query, num },
      responseType: 'text',
      timeout: REQUEST_TIMEOUT_MS,
    })
    return parseDictionaryResponse(response.data)
  }

  // Useful for local development only. CRA embeds REACT_APP_* values in the
  // browser bundle, so do not use this option with a production credential.
  if (!apiKey) throw createApiUnavailableError()

  const response = await axios.get<string>(KOREAN_DICTIONARY_API_URL, {
    params: { key: apiKey, q: query, num, part: 'word', sort: 'popular' },
    responseType: 'text',
    timeout: REQUEST_TIMEOUT_MS,
  })
  return parseDictionaryResponse(response.data)
}

const randomHangulSyllable = () =>
  String.fromCharCode(0xac00 + Math.floor(Math.random() * 11172))

// Returns a random-looking dictionary headword containing exactly `length`
// Hangul syllables. The API has no random endpoint, so this samples searches
// starting from random syllables and chooses one matching result at random.
export const getRandomKoreanWord = async (length: number) => {
  for (let attempt = 0; attempt < MAX_RANDOM_ATTEMPTS; attempt += 1) {
    const entries = await searchKoreanDictionary(randomHangulSyllable(), 100)
    const candidates = entries.filter(
      ({ word }) => isHangulWord(word) && Array.from(word).length === length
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
