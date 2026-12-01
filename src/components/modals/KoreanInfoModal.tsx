import { BaseModal } from './BaseModal'

type Props = {
  isOpen: boolean
  handleClose: () => void
}

export const KoreanInfoModal = ({ isOpen, handleClose }: Props) => (
  <BaseModal title="한글 모드 안내" isOpen={isOpen} handleClose={handleClose}>
    <div className="space-y-3 text-left text-sm text-gray-500 dark:text-gray-300">
      <p>
        여섯 번 안에 숨은 한글 단어를 맞혀 보세요. 칸을 모두 채우면 사전에 있는
        단어인지 확인합니다.
      </p>
      <p>
        입력한 자모의 색으로 정답과의 거리를 확인하세요. 초록색은 정확한 자모와
        위치, 노란색은 단어 안에 있지만 다른 위치, 회색은 정답에 없는
        자모입니다.
      </p>
      <p>
        화면 키보드나 기기의 한글 입력기로 자모를 입력할 수 있습니다.
        Backspace로 지우고 Enter로 제출하세요.
      </p>
    </div>
  </BaseModal>
)
