import './App.css'

import { ClockIcon, InformationCircleIcon } from '@heroicons/react/outline'
import { BadgeCheckIcon, HeartIcon } from '@heroicons/react/solid'
import { format } from 'date-fns'
import { default as GraphemeSplitter } from 'grapheme-splitter'
import { useEffect, useRef, useState } from 'react'
import Div100vh from 'react-div-100vh'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

import { NotFound } from './components/NotFound'
import { AlertContainer } from './components/alerts/AlertContainer'
import { Grid } from './components/grid/Grid'
import { Keyboard } from './components/keyboard/Keyboard'
import { WordLearningModal } from './components/learning/WordLearningModal'
import { DatePickerModal } from './components/modals/DatePickerModal'
import { InfoModal } from './components/modals/InfoModal'
import { MigrateStatsModal } from './components/modals/MigrateStatsModal'
import { SettingsModal } from './components/modals/SettingsModal'
import { StatsModal } from './components/modals/StatsModal'
import { Navbar } from './components/navbar/Navbar'
import {
  DATE_LOCALE,
  DISCOURAGE_INAPP_BROWSERS,
  LONG_ALERT_TIME_MS,
  MAX_CHALLENGES,
  REVEAL_TIME_MS,
  WELCOME_INFO_MODAL_MS,
} from './constants/settings'
import {
  DISCOURAGE_INAPP_BROWSER_TEXT,
  GAME_COPIED_MESSAGE,
  GAME_TITLE,
  NOT_ENOUGH_LETTERS_MESSAGE,
  SHARE_FAILURE_TEXT,
  WIN_MESSAGES,
  WORD_CHECK_FAILED_MESSAGE,
  WORD_NOT_FOUND_MESSAGE,
} from './constants/strings'
import { WORDS } from './constants/wordlist'
import { useAlert } from './context/AlertContext'
import { isInAppBrowser } from './lib/browser'
import {
  getRandomDictionaryWord,
  getRandomLevelWord,
  isValidLevelWord,
} from './lib/levelWordApi'
import { clearGameStateFromLocalStorage } from './lib/localStorage'
import { addStatsForCompletedGame, loadStats } from './lib/stats'
import {
  WordLearningDetails,
  getWordLearningDetails,
} from './lib/wordLearningApi'
import {
  getGameDate,
  getIsLatestGame,
  isWordInWordList,
  setGameDate,
  solutionGameDate,
  unicodeLength,
} from './lib/words'

const WORD_LENGTH_OPTIONS = [4, 5, 6, 7] // choices in Word Length Mode (/length/:length)
const CHALLENGE_WORD_LENGTHS = [3, 5, 7]
const CHALLENGE_DIFFICULTIES = [1, 3, 5] as const
const CHALLENGE_WINS_PER_STAGE = 3
const CHALLENGE_LIVES = 10
const SCORE_MODE_TIME_MS = 180000
const SCORE_MODE_WORD_LENGTH = 5

function App() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { length: lengthParam } = useParams() // only set on /length/:length
  const lengthFromUrl = Number(lengthParam) // URL parameters are strings
  const isValidLengthUrl =
    lengthParam === undefined || WORD_LENGTH_OPTIONS.includes(lengthFromUrl)
  const isLatestGame = getIsLatestGame()
  const gameDate = getGameDate()
  const prefersDarkMode = window.matchMedia(
    '(prefers-color-scheme: dark)'
  ).matches

  const { showError: showErrorAlert, showSuccess: showSuccessAlert } =
    useAlert()
  const [currentGuess, setCurrentGuess] = useState('')
  const [isGameWon, setIsGameWon] = useState(false)
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false)
  const hasShownOriginalWelcome = useRef(false)
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false)
  const [isDatePickerModalOpen, setIsDatePickerModalOpen] = useState(false)
  const [isMigrateStatsModalOpen, setIsMigrateStatsModalOpen] = useState(false)
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false)
  const [currentRowClass, setCurrentRowClass] = useState('')
  const [isGameLost, setIsGameLost] = useState(false)
  const [isDarkMode, setIsDarkMode] = useState(
    localStorage.getItem('theme')
      ? localStorage.getItem('theme') === 'dark'
      : prefersDarkMode
      ? true
      : false
  )
  const [isRevealing, setIsRevealing] = useState(false)
  const [guesses, setGuesses] = useState<string[]>([])

  const [stats, setStats] = useState(() => loadStats())

  type GameMode =
    | 'title'
    | 'original'
    | 'timeAttack'
    | 'wordLength'
    | 'challenge'
    | 'score'
  const [gameMode, setGameMode] = useState<GameMode>('title')
  const [activeSolution, setActiveSolution] = useState('')
  const [countdown, setCountdown] = useState('')
  const [timeRemaining, setTimeRemaining] = useState(60000)
  const [isTimerRunning, setIsTimerRunning] = useState(false)
  const [challengeElapsedMs, setChallengeElapsedMs] = useState(0)
  const [challengeStartedAt, setChallengeStartedAt] = useState<number | null>(
    null
  )
  const [isChallengeStopwatchRunning, setIsChallengeStopwatchRunning] =
    useState(false)
  // word length mode state
  const [isWordLengthMenuOpen, setIsWordLengthMenuOpen] = useState(false) // length menu showing on title screen
  const [wordLength, setWordLength] = useState(5) // length the player picked
  const [isLoadingWord, setIsLoadingWord] = useState(false) // waiting for the API
  const [wordLoadError, setWordLoadError] = useState(false) // API request failed
  const [isCheckingWord, setIsCheckingWord] = useState(false) // waiting for the dictionary API
  const [hasGivenUp, setHasGivenUp] = useState(false) // player pressed give up
  const [challengeStage, setChallengeStage] = useState(1)
  const [challengeWins, setChallengeWins] = useState(0)
  const [challengeLives, setChallengeLives] = useState(CHALLENGE_LIVES)
  const [isChallengeTransitioning, setIsChallengeTransitioning] =
    useState(false)
  const [challengeFailedAnswer, setChallengeFailedAnswer] = useState<
    string | null
  >(null)
  const [isMeaningOpen, setIsMeaningOpen] = useState(false)
  const [wordLearningDetails, setWordLearningDetails] =
    useState<WordLearningDetails | null>(null)
  const [isWordLearningLoading, setIsWordLearningLoading] = useState(false)
  const [hasWordLearningError, setHasWordLearningError] = useState(false)
  const [score, setScore] = useState(0)
  const [scoreCorrectCount, setScoreCorrectCount] = useState(0)
  const [scoreIncorrectCount, setScoreIncorrectCount] = useState(0)
  const [isScoreTimerRunning, setIsScoreTimerRunning] = useState(false)
  const [scoreDeadline, setScoreDeadline] = useState<number | null>(null)
  const [scoreAnswer, setScoreAnswer] = useState<string | null>(null)
  const [scoreAnswers, setScoreAnswers] = useState<string[]>([])
  // Presentation mode can reveal the current answer without ending the game.
  const [presentationAnswer, setPresentationAnswer] = useState<string | null>(
    null
  )
  const scoreSessionId = useRef(0)
  // number of boxes per row: the picked length in word length mode, otherwise the answer's length
  const currentWordLength =
    gameMode === 'wordLength'
      ? wordLength
      : gameMode === 'challenge'
      ? CHALLENGE_WORD_LENGTHS[challengeStage - 1]
      : activeSolution.length

  useEffect(() => {
    clearGameStateFromLocalStorage()
  }, [])

  useEffect(() => {
    // Show the welcome instructions only after entering Original Mode.
    if (gameMode === 'original' && !hasShownOriginalWelcome.current) {
      hasShownOriginalWelcome.current = true
      setTimeout(() => {
        setIsInfoModalOpen(true)
      }, WELCOME_INFO_MODAL_MS)
    }
  }, [gameMode])

  useEffect(() => {
    DISCOURAGE_INAPP_BROWSERS &&
      isInAppBrowser() &&
      showErrorAlert(DISCOURAGE_INAPP_BROWSER_TEXT, {
        persist: false,
        durationMs: 7000,
      })
  }, [showErrorAlert])

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [isDarkMode])

  const handleDarkMode = (isDark: boolean) => {
    setIsDarkMode(isDark)
    localStorage.setItem('theme', isDark ? 'dark' : 'light')
  }

  const clearCurrentRowClass = () => {
    setCurrentRowClass('')
  }

  useEffect(() => {
    if (gameMode !== 'original') return
    if (isGameWon) {
      const winMessage =
        WIN_MESSAGES[Math.floor(Math.random() * WIN_MESSAGES.length)]
      const delayMs = REVEAL_TIME_MS * activeSolution.length

      showSuccessAlert(winMessage, {
        delayMs,
        onClose: () => setIsStatsModalOpen(true),
      })
    }
  }, [isGameWon, showSuccessAlert, gameMode, activeSolution])

  useEffect(() => {
    if ((gameMode !== 'timeAttack' && gameMode !== 'challenge') || !countdown)
      return
    const delay = countdown === 'GO!' ? 500 : 1000
    const next = countdown === '2' ? '1' : countdown === '1' ? 'GO!' : ''
    const timeout = window.setTimeout(() => {
      if (countdown === 'GO!') {
        if (gameMode === 'timeAttack') {
          setIsTimerRunning(true)
        } else {
          setChallengeStartedAt(Date.now() - challengeElapsedMs)
          setIsChallengeStopwatchRunning(true)
        }
      }
      setCountdown(next)
    }, delay)
    return () => window.clearTimeout(timeout)
  }, [countdown, gameMode, challengeElapsedMs])

  useEffect(() => {
    if (
      gameMode !== 'timeAttack' ||
      !isTimerRunning ||
      isGameWon ||
      isGameLost
    ) {
      return
    }
    const deadline = Date.now() + 60000
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, deadline - Date.now())
      setTimeRemaining(remaining)
      if (remaining === 0) setIsGameLost(true)
    }, 10)
    return () => window.clearInterval(interval)
  }, [isTimerRunning, gameMode, isGameWon, isGameLost])

  useEffect(() => {
    if (
      gameMode !== 'score' ||
      !isScoreTimerRunning ||
      scoreDeadline === null ||
      isGameLost ||
      isGameWon
    ) {
      return
    }
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, scoreDeadline - Date.now())
      setTimeRemaining(remaining)
      if (remaining === 0) {
        setIsScoreTimerRunning(false)
        setScoreAnswer(null)
        scoreSessionId.current += 1
        setIsGameLost(true)
      }
    }, 10)
    return () => window.clearInterval(interval)
  }, [gameMode, isScoreTimerRunning, scoreDeadline, isGameLost, isGameWon])

  useEffect(() => {
    if (
      gameMode !== 'challenge' ||
      !isChallengeStopwatchRunning ||
      challengeStartedAt === null
    ) {
      return
    }

    const interval = window.setInterval(() => {
      setChallengeElapsedMs(Date.now() - challengeStartedAt)
    }, 10)
    return () => window.clearInterval(interval)
  }, [gameMode, isChallengeStopwatchRunning, challengeStartedAt])

  const startOriginalMode = async () => {
    const candidates = WORDS.filter(
      (word) => word.toUpperCase() !== activeSolution
    )
    setGameMode('original')
    setActiveSolution('') // no answer until the dictionary check is done
    setGuesses([])
    setCurrentGuess('')
    setIsGameWon(false)
    setIsGameLost(false)
    setHasGivenUp(false)
    setCountdown('')
    setWordLoadError(false)
    setIsLoadingWord(true)
    // pick a word the dictionary knows so Meaning has a definition
    setActiveSolution(await getRandomDictionaryWord(candidates))
    setIsLoadingWord(false)
  }

  const startTimeAttack = async () => {
    setActiveSolution('') // no answer until the dictionary check is done
    setGuesses([])
    setCurrentGuess('')
    setIsGameWon(false)
    setIsGameLost(false)
    setHasGivenUp(false)
    setTimeRemaining(60000)
    setIsTimerRunning(false)
    setCountdown('')
    setGameMode('timeAttack')
    setWordLoadError(false)
    setIsLoadingWord(true)
    // pick a word the dictionary knows, then start the countdown
    setActiveSolution(await getRandomDictionaryWord(WORDS))
    setIsLoadingWord(false)
    setCountdown('2')
  }

  // start a new word length game: reset the board, then fetch an answer of the picked length
  const startWordLengthMode = async (length: number) => {
    setWordLength(length)
    setActiveSolution('') // no answer until the API responds
    setWordLoadError(false)
    setIsLoadingWord(true)
    setGuesses([])
    setCurrentGuess('')
    setIsGameWon(false)
    setIsGameLost(false)
    setHasGivenUp(false)
    setCountdown('')
    setIsTimerRunning(false)
    setIsWordLengthMenuOpen(false)
    setGameMode('wordLength')

    // ask random word API for the answer; show an error with a retry link if it fails
    try {
      const word = await getRandomLevelWord(length)
      setActiveSolution(word)
    } catch (e) {
      console.log(e)
      setWordLoadError(true)
    } finally {
      setIsLoadingWord(false)
    }
  }

  // give up: end the current word as a loss and show the answer
  const giveUp = () => {
    // challenge: lose a heart and show the "The word was" card
    if (gameMode === 'challenge') {
      if (challengeStartedAt !== null) {
        setChallengeElapsedMs(Date.now() - challengeStartedAt)
      }
      setChallengeStartedAt(null)
      setIsChallengeStopwatchRunning(false)
      setIsChallengeTransitioning(true)
      setChallengeLives(challengeLives - 1)
      setChallengeFailedAnswer(activeSolution)
      return
    }
    // score: count it as incorrect, show the answer, then load the next word
    if (gameMode === 'score') {
      const sessionId = scoreSessionId.current
      setScoreIncorrectCount((count) => count + 1)
      setScoreAnswer(activeSolution)
      window.setTimeout(() => void loadScoreWord(sessionId), 700)
      return
    }
    // original: record a loss in the stats
    if (gameMode === 'original' && isLatestGame) {
      setStats(addStatsForCompletedGame(stats, MAX_CHALLENGES))
    }
    // word length, time attack and original: end the game as a loss
    setHasGivenUp(true)
    setIsGameLost(true)
  }

  const loadChallengeStage = async (stage: number, wins: number) => {
    setChallengeStage(stage)
    setChallengeWins(wins)
    setActiveSolution('')
    setWordLoadError(false)
    setIsLoadingWord(true)
    setGuesses([])
    setCurrentGuess('')
    setIsGameWon(false)
    setIsGameLost(false)
    setIsChallengeTransitioning(false)
    setChallengeFailedAnswer(null)
    setGameMode('challenge')

    try {
      const word = await getRandomLevelWord(
        CHALLENGE_WORD_LENGTHS[stage - 1],
        CHALLENGE_DIFFICULTIES[stage - 1]
      )
      setActiveSolution(word)
    } catch (e) {
      console.log(e)
      setWordLoadError(true)
    } finally {
      setIsLoadingWord(false)
    }
  }

  const startChallenge = () => {
    setChallengeLives(CHALLENGE_LIVES)
    setChallengeElapsedMs(0)
    setChallengeStartedAt(null)
    setIsChallengeStopwatchRunning(false)
    setCountdown('2')
    void loadChallengeStage(1, 0)
  }

  const loadScoreWord = async (sessionId = scoreSessionId.current) => {
    if (sessionId !== scoreSessionId.current) return

    setActiveSolution('')
    setWordLoadError(false)
    setIsLoadingWord(true)
    setGuesses([])
    setCurrentGuess('')
    setIsRevealing(false)
    setScoreAnswer(null)

    try {
      const word = await getRandomLevelWord(SCORE_MODE_WORD_LENGTH)
      if (sessionId !== scoreSessionId.current) return
      setActiveSolution(word)
      setScoreAnswers((answers) => [...answers, word])
    } catch (e) {
      if (sessionId !== scoreSessionId.current) return
      console.log(e)
      setWordLoadError(true)
    } finally {
      if (sessionId === scoreSessionId.current) setIsLoadingWord(false)
    }
  }

  const startScoreMode = () => {
    const sessionId = scoreSessionId.current + 1
    scoreSessionId.current = sessionId
    setScore(0)
    setScoreCorrectCount(0)
    setScoreIncorrectCount(0)
    setScoreAnswers([])
    setTimeRemaining(SCORE_MODE_TIME_MS)
    setIsScoreTimerRunning(false)
    setScoreDeadline(null)
    setIsGameWon(false)
    setIsGameLost(false)
    setGameMode('score')
    void loadScoreWord(sessionId).then(() => {
      if (sessionId !== scoreSessionId.current) return
      setScoreDeadline(Date.now() + SCORE_MODE_TIME_MS)
      setIsScoreTimerRunning(true)
    })
  }

  const continueChallengeAfterLoss = () => {
    setChallengeFailedAnswer(null)
    if (challengeLives === 0) {
      setIsGameLost(true)
      return
    }
    setCountdown('2')
    void loadChallengeStage(challengeStage, 0)
  }

  const openMeaning = async () => {
    const word = activeSolution
    setIsMeaningOpen(true)
    setWordLearningDetails(null)
    setHasWordLearningError(false)
    setIsWordLearningLoading(true)
    try {
      const details = await getWordLearningDetails(word)
      setWordLearningDetails(details)
    } catch (e) {
      console.log(e)
      setHasWordLearningError(true)
    } finally {
      setIsWordLearningLoading(false)
    }
  }

  // stop every timer and leave the game (runs whenever the URL becomes "/")
  const stopGame = () => {
    setCountdown('')
    setIsTimerRunning(false)
    setIsChallengeStopwatchRunning(false)
    setIsScoreTimerRunning(false)
    setScoreDeadline(null)
    scoreSessionId.current += 1
    setGameMode('title')
  }

  // Home and Title buttons: going to "/" runs stopGame through the effect below
  const returnToTitle = () => navigate('/')

  // The URL decides which game runs. This also handles the browser's
  // back/forward buttons and opening or refreshing a game's address.
  useEffect(() => {
    if (pathname === '/original') {
      void startOriginalMode()
    } else if (pathname === '/time-attack') {
      void startTimeAttack()
    } else if (pathname === '/challenge') {
      startChallenge()
    } else if (pathname === '/score') {
      startScoreMode()
    } else if (lengthParam !== undefined && isValidLengthUrl) {
      void startWordLengthMode(lengthFromUrl)
    } else {
      stopGame()
    }
    // only when the address changes, not on every state change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  const onChar = (value: string) => {
    if (
      unicodeLength(`${currentGuess}${value}`) <= currentWordLength &&
      guesses.length < MAX_CHALLENGES &&
      !isGameWon &&
      !isGameLost &&
      !isChallengeTransitioning &&
      (gameMode !== 'timeAttack' || isTimerRunning) &&
      (gameMode !== 'challenge' || isChallengeStopwatchRunning) &&
      (gameMode !== 'score' || isScoreTimerRunning) &&
      // in word length mode, block typing until the answer has loaded
      ((gameMode !== 'wordLength' &&
        gameMode !== 'challenge' &&
        gameMode !== 'score') ||
        activeSolution !== '') &&
      !isCheckingWord
    ) {
      setCurrentGuess(`${currentGuess}${value}`)
    }
  }

  const onDelete = () => {
    if (
      isGameWon ||
      isGameLost ||
      isChallengeTransitioning ||
      (gameMode === 'timeAttack' && !isTimerRunning) ||
      (gameMode === 'challenge' && !isChallengeStopwatchRunning) ||
      (gameMode === 'score' && !isScoreTimerRunning) ||
      isCheckingWord
    )
      return
    setCurrentGuess(
      new GraphemeSplitter().splitGraphemes(currentGuess).slice(0, -1).join('')
    )
  }

  const onEnter = async () => {
    if (
      isGameWon ||
      isGameLost ||
      isChallengeTransitioning ||
      (gameMode === 'timeAttack' && !isTimerRunning) ||
      (gameMode === 'challenge' && !isChallengeStopwatchRunning) ||
      (gameMode === 'score' && !isScoreTimerRunning) ||
      isCheckingWord
    ) {
      return
    }

    if (!(unicodeLength(currentGuess) === currentWordLength)) {
      setCurrentRowClass('jiggle')
      return showErrorAlert(NOT_ENOUGH_LETTERS_MESSAGE, {
        onClose: clearCurrentRowClass,
      })
    }

    if (
      gameMode === 'wordLength' ||
      gameMode === 'challenge' ||
      gameMode === 'score'
    ) {
      // the answer is always accepted, even if the dictionary doesn't know it
      if (currentGuess !== activeSolution) {
        // check the guess with the dictionary API; typing is blocked while waiting
        setIsCheckingWord(true)
        let isValid: boolean
        try {
          isValid = await isValidLevelWord(currentGuess)
        } catch (e) {
          console.log(e)
          setCurrentRowClass('jiggle')
          return showErrorAlert(WORD_CHECK_FAILED_MESSAGE, {
            onClose: clearCurrentRowClass,
          })
        } finally {
          setIsCheckingWord(false)
        }
        if (!isValid) {
          setCurrentRowClass('jiggle')
          return showErrorAlert(WORD_NOT_FOUND_MESSAGE, {
            onClose: clearCurrentRowClass,
          })
        }
      }
    } else if (!isWordInWordList(currentGuess)) {
      setCurrentRowClass('jiggle')
      return showErrorAlert(WORD_NOT_FOUND_MESSAGE, {
        onClose: clearCurrentRowClass,
      })
    }

    setIsRevealing(true)
    // turn this back off after all
    // chars have been revealed
    setTimeout(() => {
      setIsRevealing(false)
    }, REVEAL_TIME_MS * currentWordLength)

    const winningWord = currentGuess === activeSolution

    if (
      unicodeLength(currentGuess) === currentWordLength &&
      guesses.length < MAX_CHALLENGES &&
      !isGameWon
    ) {
      setGuesses([...guesses, currentGuess])
      setCurrentGuess('')

      if (winningWord) {
        if (gameMode === 'score') {
          setScore((currentScore) => currentScore + 500)
          setScoreCorrectCount((count) => count + 1)
          const sessionId = scoreSessionId.current
          window.setTimeout(() => {
            if (sessionId !== scoreSessionId.current) return
            setScoreAnswer(activeSolution)
            window.setTimeout(() => void loadScoreWord(sessionId), 700)
          }, REVEAL_TIME_MS * currentWordLength)
          return
        }
        if (gameMode === 'challenge') {
          if (
            challengeStage === CHALLENGE_WORD_LENGTHS.length &&
            challengeWins + 1 === CHALLENGE_WINS_PER_STAGE
          ) {
            if (challengeStartedAt !== null) {
              setChallengeElapsedMs(Date.now() - challengeStartedAt)
            }
            setChallengeStartedAt(null)
            setIsChallengeStopwatchRunning(false)
          }
          setIsChallengeTransitioning(true)
          window.setTimeout(() => {
            const nextWins = challengeWins + 1
            if (nextWins === CHALLENGE_WINS_PER_STAGE) {
              if (challengeStage === CHALLENGE_WORD_LENGTHS.length) {
                setIsGameWon(true)
              } else {
                void loadChallengeStage(challengeStage + 1, 0)
              }
            } else {
              void loadChallengeStage(challengeStage, nextWins)
            }
          }, REVEAL_TIME_MS * currentWordLength)
          return
        }
        if (isLatestGame && gameMode === 'original') {
          setStats(addStatsForCompletedGame(stats, guesses.length))
        }
        return setIsGameWon(true)
      }

      if (guesses.length === MAX_CHALLENGES - 1) {
        if (gameMode === 'score') {
          // Running out of guesses costs 200 points, but a score never drops
          // below zero.
          setScore((currentScore) => Math.max(0, currentScore - 200))
          setScoreIncorrectCount((count) => count + 1)
          const sessionId = scoreSessionId.current
          window.setTimeout(() => {
            if (sessionId !== scoreSessionId.current) return
            setScoreAnswer(activeSolution)
            window.setTimeout(() => void loadScoreWord(sessionId), 700)
          }, REVEAL_TIME_MS * currentWordLength)
          return
        }
        if (gameMode === 'challenge') {
          if (challengeStartedAt !== null) {
            setChallengeElapsedMs(Date.now() - challengeStartedAt)
          }
          setChallengeStartedAt(null)
          setIsChallengeStopwatchRunning(false)
          setIsChallengeTransitioning(true)
          window.setTimeout(() => {
            const remainingLives = challengeLives - 1
            setChallengeLives(remainingLives)
            setChallengeFailedAnswer(activeSolution)
          }, REVEAL_TIME_MS * currentWordLength)
          return
        }
        if (isLatestGame && gameMode === 'original') {
          setStats(addStatsForCompletedGame(stats, guesses.length + 1))
        }
        setIsGameLost(true)
      }
    }
  }

  // e.g. /length/9: not a length the game offers
  if (!isValidLengthUrl) {
    return <NotFound />
  }

  if (gameMode === 'title') {
    return (
      <Div100vh>
        <div className="mode-title-screen">
          <button
            type="button"
            className="mode-title-info"
            aria-label="Game information"
            title="Game information"
            onClick={() => setIsInfoModalOpen(true)}
          >
            <InformationCircleIcon className="h-6 w-6" />
          </button>
          <h1>{GAME_TITLE}</h1>
          {/* title screen shows either the length menu or the mode list */}
          {isWordLengthMenuOpen ? (
            <>
              <p>Choose a word length</p>
              {WORD_LENGTH_OPTIONS.map((length) => (
                <button
                  key={length}
                  onClick={() => navigate(`/length/${length}`)}
                >
                  {length} Letters
                </button>
              ))}
              <button onClick={() => setIsWordLengthMenuOpen(false)}>
                Back
              </button>
            </>
          ) : (
            <>
              <p>Choose your game mode</p>
              <button onClick={() => navigate('/original')}>
                Original Mode
              </button>
              <button onClick={() => navigate('/time-attack')}>
                Time Attack Mode
              </button>
              <button onClick={() => navigate('/challenge')}>
                Challenge Mode
              </button>
              <button onClick={() => navigate('/score')}>Score Mode</button>
              <button onClick={() => navigate('/korean')}>Korean Mode</button>
              <button onClick={() => setIsWordLengthMenuOpen(true)}>
                Word Length Mode
              </button>
            </>
          )}
          <InfoModal
            isOpen={isInfoModalOpen}
            handleClose={() => setIsInfoModalOpen(false)}
          />
        </div>
      </Div100vh>
    )
  }

  const timerColor = (() => {
    if (timeRemaining > 10000) return '#16a34a'
    const progress = Math.max(0, Math.min(1, timeRemaining / 10000))
    const start = { r: 220, g: 38, b: 38 }
    const end = { r: 22, g: 163, b: 74 }
    const channel = (a: number, b: number) => Math.round(a + (b - a) * progress)
    return `rgb(${channel(start.r, end.r)}, ${channel(
      start.g,
      end.g
    )}, ${channel(start.b, end.b)})`
  })()

  const formattedTime = `${(timeRemaining / 1000).toFixed(3)}`
  const formattedChallengeTime = `${(challengeElapsedMs / 1000).toFixed(3)}`

  return (
    <Div100vh>
      <div className="flex h-full flex-col">
        <Navbar
          onReturnToTitle={returnToTitle}
          setIsInfoModalOpen={setIsInfoModalOpen}
          setIsStatsModalOpen={(isOpen) => {
            if (!isOpen || gameMode !== 'original' || isGameWon || isGameLost) {
              setIsStatsModalOpen(isOpen)
            }
          }}
          setIsDatePickerModalOpen={setIsDatePickerModalOpen}
          setIsSettingsModalOpen={setIsSettingsModalOpen}
        />

        {gameMode === 'timeAttack' && (
          <div className="time-attack-timer" style={{ color: timerColor }}>
            {countdown ? countdown : formattedTime}
          </div>
        )}
        {gameMode === 'challenge' && (
          <>
            <div className="challenge-stopwatch" aria-label="Challenge time">
              {countdown ? countdown : formattedChallengeTime}
            </div>
            <div className="challenge-status" aria-label="Challenge progress">
              <div className="challenge-progress">
                <BadgeCheckIcon className="h-5 w-5" />
                <span>
                  Stage {challengeStage} · {challengeWins}/
                  {CHALLENGE_WINS_PER_STAGE}
                </span>
              </div>
              <div
                className="challenge-hearts"
                aria-label={`${challengeLives} lives remaining`}
              >
                {Array.from({ length: CHALLENGE_LIVES }, (_, index) => (
                  <HeartIcon
                    key={index}
                    className={`challenge-heart ${
                      index < challengeLives
                        ? 'challenge-heart-active'
                        : 'challenge-heart-lost'
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        )}
        {gameMode === 'score' && (
          <div className="score-mode-status">
            <span>Score: {score}</span>
            <span>Solved: {scoreCorrectCount}</span>
            <span>{formattedTime}</span>
          </div>
        )}
        {/* loading message while the answer is picked, or an error with a retry link */}
        {(isLoadingWord || wordLoadError) && (
          <div className="flex items-center justify-center gap-2 text-gray-600 dark:text-gray-300">
            {isLoadingWord ? (
              <p>Loading word...</p>
            ) : (
              <>
                <p>Couldn't load a word.</p>
                <button
                  className="underline"
                  onClick={() =>
                    gameMode === 'challenge'
                      ? loadChallengeStage(challengeStage, challengeWins)
                      : gameMode === 'score'
                      ? loadScoreWord()
                      : startWordLengthMode(wordLength)
                  }
                >
                  Try again
                </button>
              </>
            )}
          </div>
        )}
        {/* Give up is available outside score mode (Korean mode has its own). */}
        {activeSolution &&
          !isGameWon &&
          !isGameLost &&
          !isRevealing &&
          (gameMode !== 'timeAttack' || isTimerRunning) &&
          (gameMode !== 'challenge' ||
            (isChallengeStopwatchRunning && !isChallengeTransitioning)) &&
          (gameMode !== 'score' || (isScoreTimerRunning && !scoreAnswer)) && (
            <div className="flex flex-col items-center justify-center gap-2">
              {gameMode !== 'score' && (
                <button
                  className="rounded-md border border-gray-400 px-3 py-1 text-sm text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                  onClick={giveUp}
                >
                  Give Up
                </button>
              )}
              <button
                className="dark:hover:bg-indigo-950 rounded-md border border-indigo-400 px-3 py-1 text-sm text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300"
                onClick={() => setPresentationAnswer(activeSolution)}
                type="button"
              >
                Presentation
              </button>
              {presentationAnswer === activeSolution && (
                <p
                  aria-live="polite"
                  className="text-sm font-bold tracking-wider text-indigo-700 dark:text-indigo-300"
                >
                  Answer: {activeSolution}
                </p>
              )}
            </div>
          )}
        {gameMode === 'original' && !isLatestGame && (
          <div className="flex items-center justify-center">
            <ClockIcon className="h-6 w-6 stroke-gray-600 dark:stroke-gray-300" />
            <p className="text-base text-gray-600 dark:text-gray-300">
              {format(gameDate, 'd MMMM yyyy', { locale: DATE_LOCALE })}
            </p>
          </div>
        )}

        <div className="mx-auto flex w-full grow flex-col px-1 pt-2 pb-8 sm:px-6 md:max-w-7xl lg:px-8 short:pb-2 short:pt-2">
          <div className="flex grow flex-col justify-center pb-6 short:pb-2">
            <Grid
              solution={activeSolution}
              solutionLength={currentWordLength}
              guesses={guesses}
              currentGuess={currentGuess}
              isRevealing={isRevealing}
              currentRowClassName={currentRowClass}
            />
          </div>
          <Keyboard
            onChar={onChar}
            onDelete={onDelete}
            onEnter={onEnter}
            solution={activeSolution}
            guesses={guesses}
            isRevealing={isRevealing}
          />
          <InfoModal
            isOpen={isInfoModalOpen}
            handleClose={() => setIsInfoModalOpen(false)}
          />
          <StatsModal
            isOpen={isStatsModalOpen}
            handleClose={() => setIsStatsModalOpen(false)}
            solution={activeSolution}
            guesses={guesses}
            gameStats={stats}
            isLatestGame={isLatestGame}
            isGameLost={isGameLost}
            isGameWon={isGameWon}
            handleShareToClipboard={() => showSuccessAlert(GAME_COPIED_MESSAGE)}
            handleShareFailure={() =>
              showErrorAlert(SHARE_FAILURE_TEXT, {
                durationMs: LONG_ALERT_TIME_MS,
              })
            }
            handleMigrateStatsButton={() => {
              setIsStatsModalOpen(false)
              setIsMigrateStatsModalOpen(true)
            }}
            isHardMode={false}
            isDarkMode={isDarkMode}
            isHighContrastMode={false}
            numberOfGuessesMade={guesses.length}
            handleOpenMeaning={openMeaning}
          />
          <DatePickerModal
            isOpen={isDatePickerModalOpen}
            initialDate={solutionGameDate}
            handleSelectDate={(d) => {
              setIsDatePickerModalOpen(false)
              setGameDate(d)
            }}
            handleClose={() => setIsDatePickerModalOpen(false)}
          />
          <MigrateStatsModal
            isOpen={isMigrateStatsModalOpen}
            handleClose={() => setIsMigrateStatsModalOpen(false)}
          />
          <SettingsModal
            isOpen={isSettingsModalOpen}
            handleClose={() => setIsSettingsModalOpen(false)}
            isDarkMode={isDarkMode}
            handleDarkMode={handleDarkMode}
          />
          {/* original mode loss result, shown after the last row finishes flipping */}
          {gameMode === 'original' && isGameLost && !isRevealing && (
            <div className="time-attack-result">
              <div>
                <h2>{hasGivenUp ? 'You gave up' : 'Out of guesses!'}</h2>
                <p>The word was {activeSolution}.</p>
                <button onClick={openMeaning}>Meaning</button>
                <button onClick={startOriginalMode}>Play Again</button>
                <button onClick={returnToTitle}>Title</button>
              </div>
            </div>
          )}
          {gameMode === 'timeAttack' && (isGameWon || isGameLost) && (
            <div className="time-attack-result">
              <div>
                <h2>
                  {isGameWon
                    ? 'Congratulations!'
                    : hasGivenUp
                    ? 'You gave up'
                    : timeRemaining === 0
                    ? "Time's up!"
                    : 'Out of guesses!'}
                </h2>
                <p>
                  {isGameWon
                    ? 'You found the word!'
                    : `The word was ${activeSolution}.`}
                </p>
                <button onClick={openMeaning}>Meaning</button>
                <button onClick={startTimeAttack}>Retry</button>
                <button onClick={returnToTitle}>Title</button>
              </div>
            </div>
          )}
          {/* word length mode result, shown after the last row finishes flipping */}
          {gameMode === 'wordLength' &&
            (isGameWon || isGameLost) &&
            !isRevealing && (
              <div className="time-attack-result">
                <div>
                  <h2>
                    {isGameWon
                      ? 'Congratulations!'
                      : hasGivenUp
                      ? 'You gave up'
                      : 'Out of guesses!'}
                  </h2>
                  <p>
                    {isGameWon
                      ? `You found the ${wordLength}-letter word!`
                      : `The word was ${activeSolution}.`}
                  </p>
                  <button onClick={openMeaning}>Meaning</button>
                  {/* new word of the same length */}
                  <button onClick={() => startWordLengthMode(wordLength)}>
                    Play Again
                  </button>
                  <button onClick={returnToTitle}>Title</button>
                </div>
              </div>
            )}
          {gameMode === 'challenge' && challengeFailedAnswer && (
            <div className="time-attack-result" role="dialog" aria-modal="true">
              <div>
                <h2>The word was</h2>
                <p className="challenge-answer">{challengeFailedAnswer}</p>
                <button onClick={continueChallengeAfterLoss}>Continue</button>
              </div>
            </div>
          )}
          {gameMode === 'score' && scoreAnswer && !isGameLost && (
            <div className="time-attack-result" role="dialog" aria-modal="true">
              <div>
                <h2>The word was</h2>
                <p className="challenge-answer">{scoreAnswer}</p>
              </div>
            </div>
          )}
          {gameMode === 'score' && (isGameWon || isGameLost) && !scoreAnswer && (
            <div className="time-attack-result">
              <div>
                <h2>
                  {timeRemaining === 0 ? "Time's up!" : 'Score complete!'}
                </h2>
                <p>Final score: {score}</p>
                <p>Correct: {scoreCorrectCount}</p>
                <p>Incorrect: {scoreIncorrectCount}</p>
                {timeRemaining === 0 && scoreAnswers.length > 0 && (
                  <div className="score-answer-history">
                    <h3>Answers</h3>
                    <ol>
                      {scoreAnswers.map((answer, index) => (
                        <li key={`${answer}-${index}`}>{answer}</li>
                      ))}
                    </ol>
                  </div>
                )}
                <button onClick={startScoreMode}>Retry</button>
                <button onClick={returnToTitle}>Title</button>
              </div>
            </div>
          )}
          {gameMode === 'challenge' &&
            (isGameWon || isGameLost) &&
            !isRevealing && (
              <div className="time-attack-result">
                <div>
                  <h2>{isGameWon ? 'Challenge complete!' : 'Game over'}</h2>
                  <p>
                    {isGameWon
                      ? 'You cleared all three challenge stages!'
                      : 'You ran out of hearts.'}
                  </p>
                  {isGameWon && <p>Time: {formattedChallengeTime}s</p>}
                  <button onClick={openMeaning}>Meaning</button>
                  <button onClick={startChallenge}>Play Again</button>
                  <button onClick={returnToTitle}>Title</button>
                </div>
              </div>
            )}
          <WordLearningModal
            isOpen={isMeaningOpen}
            word={activeSolution}
            details={wordLearningDetails}
            isLoading={isWordLearningLoading}
            hasError={hasWordLearningError}
            onClose={() => setIsMeaningOpen(false)}
          />
          <AlertContainer />
        </div>
      </div>
    </Div100vh>
  )
}

export default App
