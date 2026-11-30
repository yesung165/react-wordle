import axios from 'axios'

const DICTIONARY_API_URL = 'https://api.dictionaryapi.dev/api/v2/entries/en/'
const REQUEST_TIMEOUT_MS = 5000

export type WordLearningDetails = {
  pronunciation?: string
  meanings: Array<{
    partOfSpeech?: string
    definition: string
    example?: string
  }>
}

type DictionaryDefinition = {
  definition?: string
  example?: string
}

type DictionaryMeaning = {
  partOfSpeech?: string
  definitions?: DictionaryDefinition[]
}

type DictionaryEntry = {
  phonetic?: string
  phonetics?: Array<{ text?: string }>
  meanings?: DictionaryMeaning[]
}

const detailsCache = new Map<string, WordLearningDetails>()

// Retrieves the pronunciation, definitions, and example sentences needed by
// the post-game learning view. This is the same free dictionary service used
// to validate guesses in the English level modes.
export const getWordLearningDetails = async (word: string) => {
  const normalised = word.toLowerCase()
  const cached = detailsCache.get(normalised)
  if (cached) return cached

  const response = await axios.get<DictionaryEntry[]>(
    `${DICTIONARY_API_URL}${encodeURIComponent(normalised)}`,
    { timeout: REQUEST_TIMEOUT_MS }
  )
  const entries = response.data
  const pronunciation = entries
    .flatMap((entry) => [
      entry.phonetic,
      ...(entry.phonetics ?? []).map(({ text }) => text),
    ])
    .find((value): value is string => Boolean(value))
  const meanings = entries
    .flatMap((entry) => entry.meanings ?? [])
    .flatMap(({ partOfSpeech, definitions = [] }) =>
      definitions
        .slice(0, 2)
        .flatMap(({ definition, example }) =>
          definition ? [{ partOfSpeech, definition, example }] : []
        )
    )
    .slice(0, 3)

  if (meanings.length === 0) {
    throw new Error('Dictionary API returned no definitions')
  }

  const details = { pronunciation, meanings }
  detailsCache.set(normalised, details)
  return details
}
