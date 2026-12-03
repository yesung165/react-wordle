import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { MAX_CHALLENGES, REVEAL_TIME_MS } from '../../constants/settings'
import {
  composeKoreanGuess,
  flattenKoreanText,
  flattenKoreanWord,
  getKoreanGuessStatuses,
} from '../../lib/korean'
import {
  KoreanMeaning,
  getKoreanMeanings,
  getRandomKoreanWord,
  isValidKoreanWord,
} from '../../lib/koreanWordApi'
import { CharStatus } from '../../lib/statuses'
import { KoreanInfoModal } from '../modals/KoreanInfoModal'
import { Navbar } from '../navbar/Navbar'
import { KoreanGrid } from './KoreanGrid'
import { KoreanKeyboard } from './KoreanKeyboard'
import { KoreanMeaningModal } from './KoreanMeaningModal'

type Props = { onReturnToTitle: () => void }

// how long after the IME ends a syllable its key press is still ignored
const IME_KEY_GRACE_MS = 100
// two Enter presses closer than this count as one (some browsers send two)
const SUBMIT_GAP_MS = 150

// removes the last jamo from typed text: 사과 → 사ㄱㅗ
const dropLastJamo = (text: string) => {
  const chars = Array.from(text)
  while (chars.length > 0) {
    const last = chars.pop() as string
    const jamo = flattenKoreanText(last)
    if (jamo.length > 0) return chars.join('') + jamo.slice(0, -1).join('')
  }
  return ''
}

const statusWeight: Record<CharStatus, number> = {
  absent: 0,
  present: 1,
  correct: 2,
}

export const KoreanMode = ({ onReturnToTitle }: Props) => {
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false)
  const [solution, setSolution] = useState('')
  const [guesses, setGuesses] = useState<string[]>([])
  // everything typed in the hidden text box; the board shows it as jamo
  const [typed, setTyped] = useState('')
  const [isRevealing, setIsRevealing] = useState(false)
  const [message, setMessage] = useState('')
  const [isGameWon, setIsGameWon] = useState(false)
  const [isGameLost, setIsGameLost] = useState(false)
  const [hasGivenUp, setHasGivenUp] = useState(false) // player pressed give up
  const [isLoadingWord, setIsLoadingWord] = useState(true)
  const [wordLoadError, setWordLoadError] = useState(false)
  const [isCheckingWord, setIsCheckingWord] = useState(false)
  // Meaning popup on the result card
  const [isMeaningOpen, setIsMeaningOpen] = useState(false)
  const [meanings, setMeanings] = useState<KoreanMeaning[] | null>(null)
  const [isMeaningLoading, setIsMeaningLoading] = useState(false)
  const [hasMeaningError, setHasMeaningError] = useState(false)
  const [isPresentationAnswerVisible, setIsPresentationAnswerVisible] =
    useState(false)
  // true for IME_KEY_GRACE_MS after the IME finishes a syllable
  const imeJustEnded = useRef(false)
  // true when Enter was pressed while a syllable was still being typed
  const enterAfterIme = useRef(false)
  const lastSubmitAt = useRef(0)
  const imeInput = useRef<HTMLInputElement>(null)
  const solutionJamoLength = flattenKoreanWord(solution).length
  const currentJamo = useMemo(() => flattenKoreanText(typed), [typed])
  const isFinished = isGameWon || isGameLost
  const isInputBlocked =
    isFinished || isRevealing || isLoadingWord || isCheckingWord

  const loadNewWord = useCallback(async () => {
    setSolution('')
    setGuesses([])
    setTyped('')
    setIsRevealing(false)
    setMessage('')
    setIsGameWon(false)
    setIsGameLost(false)
    setHasGivenUp(false)
    setIsPresentationAnswerVisible(false)
    setIsMeaningOpen(false)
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

  // The hidden input can retain an old selection after an on-screen key or a
  // re-render. Korean IMEs then insert the next composed syllable at that
  // selection (which made words such as "자기" appear as "기자"). Always
  // append physical-keyboard input to the current text instead.
  const focusIme = useCallback(() => {
    const input = imeInput.current
    if (!input) return

    input.focus()
    const end = input.value.length
    input.setSelectionRange(end, end)
  }, [])

  // show the answer's dictionary meanings
  const openMeaning = async () => {
    setIsMeaningOpen(true)
    setMeanings(null)
    setHasMeaningError(false)
    setIsMeaningLoading(true)
    try {
      setMeanings(await getKoreanMeanings(solution))
    } catch (error) {
      console.error(error)
      setHasMeaningError(true)
    } finally {
      setIsMeaningLoading(false)
    }
  }

  // on-screen keyboard: add one jamo at the end
  const onJamo = (jamo: string) => {
    if (isInputBlocked || currentJamo.length >= solutionJamoLength) return
    setTyped((text) => text + jamo)
  }

  // remove one jamo (on-screen ⌫ and physical Backspace)
  const onDelete = () => {
    if (isInputBlocked) return
    setTyped((text) => dropLastJamo(text))
  }

  const onEnter = async () => {
    if (isInputBlocked) return
    // ignore the second Enter some browsers send for one press
    if (Date.now() - lastSubmitAt.current < SUBMIT_GAP_MS) return
    lastSubmitAt.current = Date.now()
    // read the text box directly so a just-finished syllable is included
    const jamo = flattenKoreanText(imeInput.current?.value ?? typed)
    if (jamo.length !== solutionJamoLength) {
      setMessage('정답과 같은 수의 자모를 입력해 주세요.')
      return
    }
    // any jamo can go in any box; only the dictionary decides if it's a word
    const guess = composeKoreanGuess(jamo, solution)
    if (!guess) {
      setMessage('사전에 없는 단어입니다.')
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
    setTyped('')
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
  }

  // the timer below may run after a re-render: always use the newest onEnter
  const onEnterRef = useRef(onEnter)
  onEnterRef.current = onEnter

  // typing anywhere on the page goes into the hidden text box
  useEffect(() => {
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (isInfoModalOpen || event.metaKey || event.ctrlKey) return
      const input = imeInput.current
      if (!input) return

      if (document.activeElement !== input) input.focus()

      // Do this before the browser starts a new IME composition. A hidden
      // input may keep a stale caret at index 0 even while focused; without
      // this, the next syllable is inserted before the existing text.
      // Never move it during an active composition, because that interrupts
      // the syllable the IME is currently assembling.
      if (!event.isComposing) {
        const end = input.value.length
        input.setSelectionRange(end, end)
      }
    }
    window.addEventListener('keydown', onWindowKeyDown, true)
    return () => window.removeEventListener('keydown', onWindowKeyDown, true)
  }, [isInfoModalOpen])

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
        autoComplete="off"
        autoFocus
        className="korean-ime-input"
        onChange={(event) => {
          const text = event.target.value
          // once every box is full, ignore any more typing
          if (isInputBlocked) return
          if (flattenKoreanText(text).length > solutionJamoLength) return
          setTyped(text)
        }}
        onCompositionEnd={() => {
          imeJustEnded.current = true
          window.setTimeout(() => {
            imeJustEnded.current = false
          }, IME_KEY_GRACE_MS)
          // Enter was pressed mid-syllable: submit once the syllable is in
          if (enterAfterIme.current) {
            enterAfterIme.current = false
            window.setTimeout(() => onEnterRef.current(), 0)
          }
        }}
        onKeyDown={(event) => {
          const composing = event.nativeEvent.isComposing
          if (event.key === 'Enter') {
            event.preventDefault()
            if (composing) {
              enterAfterIme.current = true
            } else {
              enterAfterIme.current = false
              onEnter()
            }
          } else if (event.key === 'Backspace') {
            // while a syllable is being typed the IME deletes one jamo itself
            if (composing || event.keyCode === 229) return
            event.preventDefault()
            // the IME already deleted a jamo with this press
            if (imeJustEnded.current) return
            onDelete()
          }
        }}
        ref={imeInput}
        spellCheck={false}
        type="text"
        value={typed}
      />
      {/* give up: end the game as a loss and show the answer */}
      {solution && !isInputBlocked && (
        <div className="flex flex-col items-center gap-2">
          <button
            className="korean-retry-button"
            onClick={() => {
              setHasGivenUp(true)
              setIsGameLost(true)
            }}
            type="button"
          >
            포기하기
          </button>
          <button
            className="korean-retry-button"
            onClick={() => setIsPresentationAnswerVisible(true)}
            type="button"
          >
            발표용 정답 확인
          </button>
          {isPresentationAnswerVisible && (
            <p className="korean-mode-message" role="status">
              정답: {solution}
            </p>
          )}
        </div>
      )}
      {message && <p className="korean-mode-message">{message}</p>}
      {solution && (
        <div onClick={focusIme} role="presentation">
          <KoreanGrid
            currentJamo={currentJamo}
            currentRowClassName={message ? 'jiggle' : ''}
            guesses={guesses}
            isRevealing={isRevealing}
            solution={solution}
          />
        </div>
      )}
      <KoreanKeyboard
        isDisabled={isInputBlocked}
        onDelete={() => {
          onDelete()
          focusIme()
        }}
        onEnter={() => {
          onEnter()
          focusIme()
        }}
        onJamo={(jamo) => {
          onJamo(jamo)
          focusIme()
        }}
        statuses={statuses}
      />
      {isFinished && !isRevealing && (
        <div className="time-attack-result" role="dialog" aria-modal="true">
          <div>
            <h2>
              {isGameWon
                ? '정답입니다!'
                : hasGivenUp
                ? '포기했어요'
                : '도전 종료'}
            </h2>
            <p>{isGameWon ? '훌륭해요!' : `정답은 ${solution}입니다.`}</p>
            <button onClick={openMeaning} type="button">
              Meaning
            </button>
            <button onClick={restart} type="button">
              다시 하기
            </button>
            <button onClick={onReturnToTitle} type="button">
              Title
            </button>
          </div>
        </div>
      )}
      <KoreanMeaningModal
        isOpen={isMeaningOpen}
        word={solution}
        meanings={meanings}
        isLoading={isMeaningLoading}
        hasError={hasMeaningError}
        onClose={() => setIsMeaningOpen(false)}
      />
    </div>
  )
}
