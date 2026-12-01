import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { MAX_CHALLENGES, REVEAL_TIME_MS } from '../../constants/settings'
import {
  KOREAN_CONSONANTS,
  KOREAN_VOWELS,
  composeKoreanJamo,
  flattenKoreanWord,
  getKoreanGuessStatuses,
  sameKoreanWordShape,
} from '../../lib/korean'
import { getRandomKoreanWord, isValidKoreanWord } from '../../lib/koreanWordApi'
import { CharStatus } from '../../lib/statuses'
import { KoreanInfoModal } from '../modals/KoreanInfoModal'
import { Navbar } from '../navbar/Navbar'
import { KoreanGrid } from './KoreanGrid'
import { KoreanKeyboard } from './KoreanKeyboard'

type Props = { onReturnToTitle: () => void }

// how long after the IME ends a syllable its key press is still ignored
const IME_KEY_GRACE_MS = 100

// true for one keyboard consonant or vowel such as ㅎ or ㅏ
const isSingleJamo = (value: string) =>
  (KOREAN_CONSONANTS as readonly string[]).includes(value) ||
  (KOREAN_VOWELS as readonly string[]).includes(value)

const statusWeight: Record<CharStatus, number> = {
  absent: 0,
  present: 1,
  correct: 2,
}

export const KoreanMode = ({ onReturnToTitle }: Props) => {
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false)
  const [solution, setSolution] = useState('')
  const [guesses, setGuesses] = useState<string[]>([])
  const [currentJamo, setCurrentJamo] = useState<string[]>([])
  const [composingJamo, setComposingJamo] = useState<string[]>([])
  const [isRevealing, setIsRevealing] = useState(false)
  const [message, setMessage] = useState('')
  const [isGameWon, setIsGameWon] = useState(false)
  const [isGameLost, setIsGameLost] = useState(false)
  const [isLoadingWord, setIsLoadingWord] = useState(true)
  const [wordLoadError, setWordLoadError] = useState(false)
  const [isCheckingWord, setIsCheckingWord] = useState(false)
  const isComposing = useRef(false)
  // true for IME_KEY_GRACE_MS after the IME finishes or cancels a syllable
  const imeJustEnded = useRef(false)
  // true when Enter was pressed while a syllable was still being typed
  const enterAfterIme = useRef(false)
  // bumped to submit; the effect below then runs onEnter with the latest letters
  const [submitRequest, setSubmitRequest] = useState(0)
  const imeInput = useRef<HTMLInputElement>(null)
  const solutionJamoLength = flattenKoreanWord(solution).length

  const loadNewWord = useCallback(async () => {
    setSolution('')
    setGuesses([])
    setCurrentJamo([])
    setComposingJamo([])
    setIsRevealing(false)
    setMessage('')
    setIsGameWon(false)
    setIsGameLost(false)
    setIsLoadingWord(true)
    setWordLoadError(false)
    try {
      // Keep boards compact while still producing a different word structure
      // on every game from the dictionary API.
      const syllableLength = 2 + Math.floor(Math.random() * 4)
      setSolution(await getRandomKoreanWord(syllableLength))
    } catch (error) {
      console.error(error)
      setMessage('단어를 불러오지 못했습니다. 다시 시도해 주세요.')
      setWordLoadError(true)
    } finally {
      setIsLoadingWord(false)
    }
  }, [])

  const restart = useCallback(() => {
    void loadNewWord()
  }, [loadNewWord])

  useEffect(() => {
    void loadNewWord()
  }, [loadNewWord])

  const appendJamo = useCallback(
    (values: string[]) => {
      if (isGameWon || isGameLost || isRevealing || isLoadingWord) return
      setCurrentJamo((current) =>
        current.length + values.length <= solutionJamoLength
          ? [...current, ...values]
          : current
      )
    },
    [isGameLost, isGameWon, isLoadingWord, isRevealing, solutionJamoLength]
  )

  const onDelete = useCallback(() => {
    if (isGameWon || isGameLost || isRevealing || isLoadingWord) return
    setCurrentJamo((current) => current.slice(0, -1))
  }, [isGameLost, isGameWon, isLoadingWord, isRevealing])

  const focusIme = useCallback(() => imeInput.current?.focus(), [])

  const onEnter = useCallback(async () => {
    if (
      isGameWon ||
      isGameLost ||
      isRevealing ||
      isLoadingWord ||
      isCheckingWord
    )
      return
    if (currentJamo.length !== solutionJamoLength) {
      setMessage('정답과 같은 수의 자모를 입력해 주세요.')
      return
    }
    const guess = composeKoreanJamo(currentJamo)
    if (!guess || !sameKoreanWordShape(solution, guess)) {
      setMessage('정답과 음절별 자모 구조가 같아야 합니다.')
      return
    }
    if (guess !== solution) {
      setIsCheckingWord(true)
      try {
        if (!(await isValidKoreanWord(guess))) {
          setMessage('사전에 없는 단어입니다.')
          return
        }
      } catch (error) {
        console.error(error)
        setMessage('단어를 확인하지 못했습니다. 다시 시도해 주세요.')
        return
      } finally {
        setIsCheckingWord(false)
      }
    }

    const nextGuesses = [...guesses, guess]
    setGuesses(nextGuesses)
    setCurrentJamo([])
    setComposingJamo([])
    setMessage('')
    setIsRevealing(true)
    window.setTimeout(
      () => setIsRevealing(false),
      REVEAL_TIME_MS * solutionJamoLength
    )
    if (guess === solution) {
      setIsGameWon(true)
    } else if (nextGuesses.length === MAX_CHALLENGES) {
      setIsGameLost(true)
    }
  }, [
    currentJamo,
    guesses,
    isGameLost,
    isGameWon,
    isCheckingWord,
    isLoadingWord,
    isRevealing,
    solution,
    solutionJamoLength,
  ])

  // always call the newest onEnter, so a submit sees the syllable just added
  const onEnterRef = useRef(onEnter)
  onEnterRef.current = onEnter
  useEffect(() => {
    if (submitRequest > 0) onEnterRef.current()
  }, [submitRequest])

  useEffect(() => {
    const onCompositionStart = () => {
      isComposing.current = true
      enterAfterIme.current = false
      setComposingJamo([])
    }
    const onCompositionUpdate = (event: CompositionEvent) => {
      // While an IME syllable is being assembled, preview it in the board.
      // It is committed to currentJamo only on compositionend.
      if (
        event.data &&
        Array.from(event.data).every((value) => /^[가-힣]$/.test(value))
      ) {
        const draft = flattenKoreanWord(event.data)
        setComposingJamo(
          draft.slice(0, Math.max(0, solutionJamoLength - currentJamo.length))
        )
      } else if (
        event.data &&
        isSingleJamo(event.data) &&
        currentJamo.length < solutionJamoLength
      ) {
        // a lone consonant or vowel (e.g. ㅎ before its vowel is typed):
        // show it right away instead of waiting for the full syllable
        setComposingJamo([event.data])
      } else {
        setComposingJamo([])
      }
    }
    const onCompositionEnd = (event: CompositionEvent) => {
      isComposing.current = false
      // the key that ended the syllable may still arrive as a keydown right after;
      // remember for a moment that the IME already handled it
      imeJustEnded.current = true
      window.setTimeout(() => {
        imeJustEnded.current = false
      }, IME_KEY_GRACE_MS)
      if (
        event.data &&
        Array.from(event.data).every((value) => /^[가-힣]$/.test(value))
      ) {
        appendJamo(flattenKoreanWord(event.data))
      }
      setComposingJamo([])
      if (event.target instanceof HTMLInputElement) {
        event.target.value = ''
      }
      // Enter was pressed mid-syllable: submit now that the syllable is added
      if (enterAfterIme.current) {
        enterAfterIme.current = false
        setSubmitRequest((count) => count + 1)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        if (event.isComposing || isComposing.current) {
          // the IME finishes the syllable first; submit on compositionend
          enterAfterIme.current = true
        } else {
          setSubmitRequest((count) => count + 1)
        }
        return
      }
      // 229 = the IME is still processing this key
      if (event.isComposing || isComposing.current || event.keyCode === 229)
        return
      if (event.key === 'Backspace') {
        event.preventDefault()
        // the IME already deleted a letter with this press: don't delete another
        if (imeJustEnded.current) return
        onDelete()
      } else if (/^[a-z]$/i.test(event.key)) {
        // The Korean-mode board only receives completed Hangul IME input.
        event.preventDefault()
      }
    }
    window.addEventListener('compositionstart', onCompositionStart)
    window.addEventListener('compositionupdate', onCompositionUpdate)
    window.addEventListener('compositionend', onCompositionEnd)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('compositionstart', onCompositionStart)
      window.removeEventListener('compositionupdate', onCompositionUpdate)
      window.removeEventListener('compositionend', onCompositionEnd)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [appendJamo, currentJamo.length, onDelete, solutionJamoLength])

  const statuses = useMemo(() => {
    const result: Record<string, CharStatus> = {}
    guesses.forEach((guess) => {
      flattenKoreanWord(guess).forEach((jamo, index) => {
        const status = getKoreanGuessStatuses(solution, guess)[index]
        if (
          !result[jamo] ||
          statusWeight[status] > statusWeight[result[jamo]]
        ) {
          result[jamo] = status
        }
      })
    })
    return result
  }, [guesses, solution])

  const isFinished = isGameWon || isGameLost
  return (
    <div className="korean-mode">
      <Navbar
        onReturnToTitle={onReturnToTitle}
        setIsInfoModalOpen={setIsInfoModalOpen}
        setIsStatsModalOpen={() => undefined}
        setIsDatePickerModalOpen={() => undefined}
        setIsSettingsModalOpen={() => undefined}
        showSecondaryActions={false}
      />
      <KoreanInfoModal
        isOpen={isInfoModalOpen}
        handleClose={() => setIsInfoModalOpen(false)}
      />
      <p className="korean-mode-help">
        {isLoadingWord
          ? '새 단어를 불러오는 중…'
          : '자모 단위로 정답을 추론해 보세요.'}
      </p>
      {wordLoadError && (
        <button className="korean-retry-button" onClick={restart} type="button">
          새 단어 다시 불러오기
        </button>
      )}
      <input
        aria-label="한글 키보드 입력"
        autoFocus
        className="korean-ime-input"
        onBlur={(event) => {
          // Do not retain committed text in the input: the board is the only
          // source of truth. Composition events are handled at window level.
          event.currentTarget.value = ''
        }}
        ref={imeInput}
        type="text"
      />
      {message && <p className="korean-mode-message">{message}</p>}
      {solution && (
        <div onClick={focusIme} role="presentation">
          <KoreanGrid
            currentJamo={[...currentJamo, ...composingJamo]}
            currentRowClassName={message ? 'jiggle' : ''}
            guesses={guesses}
            isRevealing={isRevealing}
            solution={solution}
          />
        </div>
      )}
      <KoreanKeyboard
        isDisabled={
          isFinished || isRevealing || isLoadingWord || isCheckingWord
        }
        onDelete={() => {
          onDelete()
          focusIme()
        }}
        onEnter={() => {
          onEnter()
          focusIme()
        }}
        onJamo={(jamo) => {
          appendJamo([jamo])
          focusIme()
        }}
        statuses={statuses}
      />
      {isFinished && !isRevealing && (
        <div className="time-attack-result" role="dialog" aria-modal="true">
          <div>
            <h2>{isGameWon ? '정답입니다!' : '도전 종료'}</h2>
            <p>{isGameWon ? '훌륭해요!' : `정답은 ${solution}입니다.`}</p>
            <button onClick={restart} type="button">
              다시 하기
            </button>
            <button onClick={onReturnToTitle} type="button">
              Title
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
