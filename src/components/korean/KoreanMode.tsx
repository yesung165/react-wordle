import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { MAX_CHALLENGES, REVEAL_TIME_MS } from '../../constants/settings'
import {
  composeKoreanGuess,
  flattenKoreanWord,
  getKoreanGuessStatuses,
  jamoFromKey,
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

const statusWeight: Record<CharStatus, number> = {
  absent: 0,
  present: 1,
  correct: 2,
}

export const KoreanMode = () => {
  const navigate = useNavigate()
  const onReturnToTitle = () => navigate('/')
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false)
  const [solution, setSolution] = useState('')
  const [guesses, setGuesses] = useState<string[]>([])
  // the jamo typed in the current row, one per box
  const [currentJamo, setCurrentJamo] = useState<string[]>([])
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
  const solutionJamoLength = flattenKoreanWord(solution).length
  const isFinished = isGameWon || isGameLost
  const isInputBlocked =
    isFinished || isRevealing || isLoadingWord || isCheckingWord

  const loadNewWord = useCallback(async () => {
    setSolution('')
    setGuesses([])
    setCurrentJamo([])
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

  // one jamo into the next empty box
  // (updates use `current` so fast key presses never read old letters)
  const onJamo = (jamo: string) => {
    if (isInputBlocked) return
    setCurrentJamo((current) =>
      current.length >= solutionJamoLength ? current : [...current, jamo]
    )
  }

  // empty the last filled box
  const onDelete = () => {
    if (isInputBlocked) return
    setCurrentJamo((current) => current.slice(0, -1))
  }

  const onEnter = async () => {
    if (isInputBlocked) return
    if (currentJamo.length !== solutionJamoLength) {
      setMessage('정답과 같은 수의 자모를 입력해 주세요.')
      return
    }
    // any jamo can go in any box; only the dictionary decides if it's a word
    const guess = composeKoreanGuess(currentJamo, solution)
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
    setCurrentJamo([])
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

  // the key listener below always calls the newest versions of these
  const latest = useRef({ onEnter, onDelete, onJamo, isInputBlocked })
  latest.current = { onEnter, onDelete, onJamo, isInputBlocked }

  // Physical keyboard: one key = one box. The key's position is turned into a
  // jamo (R → ㄱ, Shift+R → ㄲ), so the computer's Korean IME never gets involved.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { onEnter, onDelete, onJamo, isInputBlocked } = latest.current
      if (isInfoModalOpen || isInputBlocked) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key === 'Enter') {
        event.preventDefault() // also stops a focused button being clicked
        onEnter()
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        onDelete()
      } else {
        const jamo = jamoFromKey(event.code, event.shiftKey)
        if (!jamo) return
        event.preventDefault()
        onJamo(jamo)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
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
        <KoreanGrid
          currentJamo={currentJamo}
          currentRowClassName={message ? 'jiggle' : ''}
          guesses={guesses}
          isRevealing={isRevealing}
          solution={solution}
        />
      )}
      <KoreanKeyboard
        isDisabled={isInputBlocked}
        onDelete={onDelete}
        onEnter={onEnter}
        onJamo={onJamo}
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
