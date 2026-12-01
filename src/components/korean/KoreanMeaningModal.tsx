import { KoreanMeaning } from '../../lib/koreanWordApi'

type Props = {
  isOpen: boolean
  word: string
  meanings: KoreanMeaning[] | null
  isLoading: boolean
  hasError: boolean
  onClose: () => void
}

// Meaning popup for Korean mode; same look as the English Meaning popup
export const KoreanMeaningModal = ({
  isOpen,
  word,
  meanings,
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
      aria-labelledby="korean-meaning-title"
    >
      <div className="word-learning-card">
        <button
          className="word-learning-close"
          type="button"
          aria-label="뜻 닫기"
          onClick={onClose}
        >
          ×
        </button>
        <h2 id="korean-meaning-title">{word}</h2>
        {isLoading && <p>단어 정보를 불러오는 중...</p>}
        {hasError && (
          <p>단어 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
        )}
        {meanings && meanings.length === 0 && <p>뜻 정보가 없어요.</p>}
        {meanings && meanings.length > 0 && (
          <div className="word-learning-details">
            <h3>뜻</h3>
            {meanings.map((meaning, index) => (
              <div
                className="word-learning-meaning"
                key={`${meaning.definition}-${index}`}
              >
                {meaning.partOfSpeech && <em>{meaning.partOfSpeech}</em>}
                <p>{meaning.definition}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
