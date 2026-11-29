import classnames from 'classnames'

import { MAX_CHALLENGES, REVEAL_TIME_MS } from '../../constants/settings'
import {
  flattenKoreanWord,
  getKoreanGuessStatuses,
  getKoreanWordShape,
} from '../../lib/korean'

type Props = {
  solution: string
  guesses: string[]
  currentJamo: string[]
  isRevealing: boolean
  currentRowClassName: string
}

const KoreanRow = ({
  values,
  shape,
  statuses,
  isCompleted,
}: {
  values: string[]
  shape: readonly number[]
  statuses?: string[]
  isCompleted?: boolean
}) => {
  let cellIndex = 0
  return (
    <div className="korean-row">
      {shape.map((syllableLength, groupIndex) => (
        <div className="korean-syllable-group" key={groupIndex}>
          {Array.from({ length: syllableLength }, (_, groupCellIndex) => {
            const index = cellIndex++
            const status = statuses?.[index]
            return (
              <div
                className={classnames('korean-cell', {
                  'korean-cell-filled': values[index] && !isCompleted,
                  'korean-cell-correct': status === 'correct',
                  'korean-cell-present': status === 'present',
                  'korean-cell-absent': status === 'absent',
                  'korean-cell-reveal': isCompleted && status,
                })}
                style={{ animationDelay: `${index * REVEAL_TIME_MS}ms` }}
                key={groupCellIndex}
              >
                {values[index]}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

export const KoreanGrid = ({
  solution,
  guesses,
  currentJamo,
  isRevealing,
  currentRowClassName,
}: Props) => {
  const shape = getKoreanWordShape(solution)
  const emptyRows = Math.max(0, MAX_CHALLENGES - guesses.length - 1)

  return (
    <div className="korean-grid" aria-label="Korean word board">
      {guesses.map((guess, index) => (
        <KoreanRow
          key={`${guess}-${index}`}
          values={flattenKoreanWord(guess)}
          shape={shape}
          statuses={getKoreanGuessStatuses(solution, guess)}
          isCompleted={isRevealing && index === guesses.length - 1}
        />
      ))}
      {guesses.length < MAX_CHALLENGES && (
        <div className={currentRowClassName}>
          <KoreanRow values={currentJamo} shape={shape} />
        </div>
      )}
      {Array.from({ length: emptyRows }, (_, index) => (
        <KoreanRow key={index} values={[]} shape={shape} />
      ))}
    </div>
  )
}
