import { WordLearningDetails } from '../../lib/wordLearningApi'

type Props = {
  isOpen: boolean
  word: string
  details: WordLearningDetails | null
  isLoading: boolean
  hasError: boolean
  onClose: () => void
}

export const WordLearningModal = ({
  isOpen,
  word,
  details,
  isLoading,
  hasError,
  onClose,
}: Props) => {
  if (!isOpen) return null

  return (
    <div
      className="word-learning-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="word-learning-title"
    >
      <div className="word-learning-card">
        <button
          className="word-learning-close"
          type="button"
          aria-label="Close meaning"
          onClick={onClose}
        >
          ×
        </button>
        <h2 id="word-learning-title">{word}</h2>
        {isLoading && <p>단어 정보를 불러오는 중...</p>}
        {hasError && (
          <p>단어 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
        )}
        {details && (
          <div className="word-learning-details">
            <p>
              <strong>발음</strong> {details.pronunciation ?? '정보 없음'}
            </p>
            <h3>뜻</h3>
            {details.meanings.map((meaning, index) => (
              <div
                className="word-learning-meaning"
                key={`${meaning.definition}-${index}`}
              >
                {meaning.partOfSpeech && <em>{meaning.partOfSpeech}</em>}
                <p>{meaning.definition}</p>
                {meaning.example && (
                  <p className="word-learning-example">
                    <strong>예문</strong> {meaning.example}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
