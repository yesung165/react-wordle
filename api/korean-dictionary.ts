const KOREAN_DICTIONARY_API_URL = 'https://krdict.korean.go.kr/api/search'

const xmlResponse = (body: string, status: number) =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })

// Vercel deploys files in the root `api` directory as Serverless Functions.
// Keep the Korean dictionary key in Vercel's environment variables, never in
// a REACT_APP_* variable or in the repository.
export default {
  async fetch(request: Request) {
    if (request.method !== 'GET') {
      return xmlResponse(
        '<error><message>Method not allowed</message></error>',
        405
      )
    }

    const apiKey = process.env.KOREAN_DICTIONARY_API_KEY
    if (!apiKey) {
      return xmlResponse(
        '<error><message>Dictionary service is unavailable</message></error>',
        503
      )
    }

    const requestUrl = new URL(request.url)
    const query =
      requestUrl.searchParams.get('q')?.normalize('NFC').trim() ?? ''
    const requestedNum = Number(requestUrl.searchParams.get('num') ?? '10')
    const num = Number.isInteger(requestedNum)
      ? Math.min(100, Math.max(1, requestedNum))
      : 10

    // The game only searches pure Hangul words. Restricting this public proxy
    // also prevents it from becoming a general-purpose dictionary relay.
    if (!/^[가-힣]+$/.test(query)) {
      return xmlResponse(
        '<error><message>Invalid search query</message></error>',
        400
      )
    }

    const dictionaryUrl = new URL(KOREAN_DICTIONARY_API_URL)
    dictionaryUrl.searchParams.set('key', apiKey)
    dictionaryUrl.searchParams.set('q', query)
    dictionaryUrl.searchParams.set('num', String(num))
    dictionaryUrl.searchParams.set('part', 'word')
    dictionaryUrl.searchParams.set('sort', 'popular')

    try {
      const response = await fetch(dictionaryUrl.toString(), {
        headers: { Accept: 'application/xml' },
      })
      const body = await response.text()
      return xmlResponse(body, response.ok ? 200 : 502)
    } catch {
      return xmlResponse(
        '<error><message>Dictionary request failed</message></error>',
        502
      )
    }
  },
}
