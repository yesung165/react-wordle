import axios from 'axios'

// Answers come from Random Word API, guesses are checked with Free Dictionary API.
// Both are free, need no key and allow browser requests (CORS).
const RANDOM_WORD_API_URL = 'https://random-word-api.herokuapp.com/word'
const DICTIONARY_API_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/'
const REQUEST_TIMEOUT_MS = 5000
// answers must be in the dictionary so the Meaning popup always has a definition
const ANSWER_CANDIDATES = 5 // words asked for per request (diff only works with 5 or fewer)
const MAX_ANSWER_ATTEMPTS = 3 // requests to try before giving up
const MAX_LOCAL_ATTEMPTS = 10 // local list words to try before giving up

type WordDifficulty = 1 | 2 | 3 | 4 | 5

// Returns a random uppercase answer of the given length that the dictionary knows.
// Throws if the APIs can't be reached or no usable word is found.
export const getRandomLevelWord = async (
  length: number,
  difficulty?: WordDifficulty
) => {
  for (let attempt = 0; attempt < MAX_ANSWER_ATTEMPTS; attempt++) {
    const response = await axios.get<unknown>(RANDOM_WORD_API_URL, {
      params: {
        number: ANSWER_CANDIDATES,
        length,
        ...(difficulty === undefined ? {} : { diff: difficulty }),
      },
      timeout: REQUEST_TIMEOUT_MS,
    })
    const data = response.data
    const words = Array.isArray(data)
      ? data.filter(
          (word): word is string =>
            typeof word === 'string' &&
            word.length === length &&
            /^[a-z]+$/i.test(word)
        )
      : []
    if (words.length === 0) {
      throw new Error('Random Word API returned an invalid word')
    }
    // use the first candidate the dictionary knows
    for (const word of words) {
      if (await isValidLevelWord(word)) {
        return word.toUpperCase()
      }
    }
  }
  throw new Error('Could not find an answer in the dictionary')
}

// Picks a random uppercase answer from a local word list that the dictionary knows.
// Falls back to an unchecked word if the dictionary can't be reached or nothing is found,
// so the game can still start.
export const getRandomDictionaryWord = async (words: string[]) => {
  const pick = () => words[Math.floor(Math.random() * words.length)]
  for (let attempt = 0; attempt < MAX_LOCAL_ATTEMPTS; attempt++) {
    const word = pick()
    try {
      if (await isValidLevelWord(word)) {
        return word.toUpperCase()
      }
    } catch (e) {
      console.log(e)
      break
    }
  }
  return pick().toUpperCase()
}

const validWordCache = new Map<string, boolean>()

// Checks whether a guess is a real English word.
// Throws if the dictionary API can't be reached.
export const isValidLevelWord = async (word: string) => {
  const lower = word.toLowerCase()
  const cached = validWordCache.get(lower)
  if (cached !== undefined) {
    return cached
  }

  try {
    await axios.get(`${DICTIONARY_API_URL}${encodeURIComponent(lower)}`, {
      timeout: REQUEST_TIMEOUT_MS,
    })
    validWordCache.set(lower, true)
    return true
  } catch (e) {
    // 404 means the dictionary doesn't know the word; anything else is an API problem
    if (axios.isAxiosError(e) && e.response?.status === 404) {
      validWordCache.set(lower, false)
      return false
    }
    throw e
  }
}
