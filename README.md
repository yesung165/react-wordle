# WordPang!

영어와 한국어로 즐기는 단어 맞히기 게임입니다. 오픈소스 [React Wordle](https://github.com/modem7/react-wordle)에 게임 모드 5가지와 한국어 모드를 더했습니다. 2026년 2학기 오픈소스 스튜디오(OSS) 팀 프로젝트입니다.

- 배포 주소: https://react-wordle-topaz.vercel.app/
- 팀: ORI (10조) 하서희, 표예성

## 게임 모드

| 모드 | URL | 설명 |
| --- | --- | --- |
| Original | `/original` | 기존 Wordle 방식. 5글자 단어를 6번 안에 맞힌다. 단어는 로컬 목록에서 무작위로 나온다 |
| Time Attack | `/time-attack` | 3-2-1-GO 카운트다운 후 60초 안에 맞힌다. 10초가 남으면 타이머가 초록색에서 빨간색으로 바뀐다 |
| Word Length | `/length/4` ~ `/length/7` | 4~7글자 중 길이를 골라 플레이한다. 정답은 Random Word API에서, 입력한 단어 확인은 Free Dictionary API로 한다 |
| Challenge | `/challenge` | 3글자 → 5글자 → 7글자 3단계. 단계마다 3개를 맞히면 다음 단계로 가고, 단계가 오를수록 단어가 어려워진다. 생명 10개, 스톱워치로 기록을 잰다 |
| Score | `/score` | 3분 동안 5글자 단어를 최대한 많이 맞힌다. 맞히면 +500점, 못 맞히면 −200점(0점 아래로는 내려가지 않음) |
| Korean | `/korean` | 한글을 자모 단위로 나누어 맞히는 모드. 국립국어원 한국어기초사전 API를 쓴다 |

모든 모드에 공통으로 있는 기능:

- 타이틀 화면에서 모드를 고르고, 게임 중 포기(Give Up)하거나 Title로 돌아갈 수 있다
- 게임이 끝나면 정답의 뜻, 발음, 품사, 예문을 볼 수 있다 (영어는 Free Dictionary API, 한국어는 한국어기초사전 API)
- 모드마다 주소가 따로 있어서 뒤로 가기, 새로고침, 링크 공유가 된다. 없는 주소는 404 페이지로 간다
- 다크 모드에서는 네온 스타일이 적용된다

## 원본과 달라진 점

| 항목 | 원본 React Wordle | WordPang |
| --- | --- | --- |
| 게임 방식 | 5글자 6회 고정 | 6가지 다향모드 |
| 단어 | 로컬 단어 목록 | 로컬 목록 + Random Word API (길이, 난이도) |
| 언어 | 영어 | 영어 + 한국어 (자모 사용함) |
| 단어 뜻 | 없음 | 사전 API로 뜻 보기 |
| 화면 | 한 화면 | 타이틀 화면, 모드별 URL, 404 페이지 |
| 게임 종료 | 결과 메시지 | 결과 카드, Retry/Title 버튼, 포기 버튼 |

## 사용 기술

- React 17 (Create React App), TypeScript
- React Router v6
- Axios: 외부 API 요청
- Tailwind CSS와 직접 작성한 CSS (`src/App.css`)
- Vercel: GitHub에 push하면 자동 배포

사용한 Open API:

- [Random Word API](https://github.com/RazorSh4rk/random-word-api): 정답 단어 (`random-word-api.herokuapp.com`)
- [Free Dictionary API](https://dictionaryapi.dev/): 영어 단어 확인과 뜻
- [국립국어원 한국어기초사전 Open API](https://krdict.korean.go.kr/kor/openApi/openApiInfo): 한국어 정답 단어, 단어 확인, 뜻

## 설치 및 실행

Node.js needed

```bash
git clone https://github.com/yesung165/react-wordle.git
cd react-wordle
npm install
npm start          
```

배포용 빌드:

```bash
npm run build
```

### 환경 변수

게임 이름은 `.env`에 들어 있습니다 (`REACT_APP_GAME_NAME=WordPang`).

한국어 모드를 쓰려면 [한국어기초사전 Open API](https://krdict.korean.go.kr/kor/openApi/openApiRegister)에서 인증키를 발급받아 프로젝트 루트의 `.env.local`에 넣습니다.

```env
REACT_APP_KOREAN_DICTIONARY_API_KEY=발급받은_키
```

배포할 때는 Vercel의 Environment Variables에 같은 이름으로 키를 넣습니다.


## 프로젝트 구조

```
src/
├── index.tsx                 # BrowserRouter와 라우트 정의
├── App.tsx                   # 영어 모드의 상태와 로직 (URL을 보고 모드 시작)
├── components/
│   ├── grid/, keyboard/      # 게임판과 키보드 (단어 길이에 맞춰 칸 수가 바뀜)
│   ├── korean/               # 한국어 모드 (KoreanMode, KoreanGrid, KoreanKeyboard, KoreanMeaningModal)
│   ├── learning/             # 영어 단어 뜻 창 (WordLearningModal)
│   ├── navbar/, modals/      # 상단 메뉴, 안내·통계·설정 창
│   └── NotFound.tsx          # 404 페이지
└── lib/
    ├── levelWordApi.ts       # Random Word API, Free Dictionary API
    ├── koreanWordApi.ts      # 한국어기초사전 API
    ├── wordLearningApi.ts    # 영어 단어 뜻 정보
    └── korean.ts             # 한글 자모 분해, 키 입력을 자모로 변환, 판정
vercel.json                   # 모든 경로를 index.html로 보내서 새로고침해도 404가 나지 않게 함
```

## 팀원별 담당

| 팀원 | 담당 |
| --- | --- |
| 하서희 | 타이틀 화면, Time Attack, Challenge, Score, Korean 모드, 단어 뜻 창, UI/CSS |
| 표예성 | Word Length, Random Word·Free Dictionary API 연동(Axios), 포기·뜻 보기 버튼, 한국어 모드 개선(키보드 입력, 사전에 있는 단어만 정답으로 사용), React Router와 404 페이지, 네온 스타일, Vercel 배포 |

Pull Request 기록: https://github.com/yesung165/react-wordle/pulls

## 원본과 라이선스

- 원본: [modem7/react-wordle](https://github.com/modem7/react-wordle) (그 원본: [cwackerfuss/react-wordle](https://github.com/cwackerfuss/react-wordle))
- 라이선스: [MIT License](LICENSE), Copyright (c) 2022 Hannah Park
- New York Times의 Wordle과 관련 없는 학습용 프로젝트입니다.
