import classnames from 'classnames'

import { KOREAN_CONSONANTS, KOREAN_VOWELS } from '../../lib/korean'
import { CharStatus } from '../../lib/statuses'

type Props = {
  onJamo: (value: string) => void
  onDelete: () => void
  onEnter: () => void
  statuses: Record<string, CharStatus>
  isDisabled: boolean
}

const rows = [
  ['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅐ', 'ㅔ'],
  ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'],
  ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ', 'ㅒ', 'ㅖ'],
]
const extraConsonants = KOREAN_CONSONANTS.filter(
  (jamo) => !rows.flat().includes(jamo)
)
const extraVowels = KOREAN_VOWELS.filter((jamo) => !rows.flat().includes(jamo))

export const KoreanKeyboard = ({
  onJamo,
  onDelete,
  onEnter,
  statuses,
  isDisabled,
}: Props) => {
  const renderKey = (jamo: string) => (
    <button
      className={classnames('korean-key', {
        'korean-key-correct': statuses[jamo] === 'correct',
        'korean-key-present': statuses[jamo] === 'present',
        'korean-key-absent': statuses[jamo] === 'absent',
      })}
      disabled={isDisabled}
      key={jamo}
      onClick={() => onJamo(jamo)}
      type="button"
    >
      {jamo}
    </button>
  )

  return (
    <div className="korean-keyboard" aria-label="Korean keyboard">
      {rows.map((row, index) => (
        <div className="korean-key-row" key={index}>
          {row.map(renderKey)}
        </div>
      ))}
      <div className="korean-key-row korean-extra-keys">
        {extraConsonants.map(renderKey)}
        {extraVowels.map(renderKey)}
      </div>
      <div className="korean-key-row">
        <button disabled={isDisabled} onClick={onEnter} type="button">
          Enter
        </button>
        <button disabled={isDisabled} onClick={onDelete} type="button">
          Delete
        </button>
      </div>
    </div>
  )
}
