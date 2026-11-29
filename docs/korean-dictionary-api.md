# 한국어 단어 API

한국어 모드는 국립국어원 **한국어기초사전 Open API**를 이용해 정답 단어를 가져오고 입력 단어를 확인합니다. 구현은 `src/lib/koreanWordApi.ts`에 있으며, Vercel 배포에서는 `api/korean-dictionary.ts`가 API 키를 안전하게 보관하는 프록시 역할을 합니다.

## Vercel 배포 설정

Vercel 프로젝트의 **Settings → Environment Variables**에 다음 값을 추가합니다.

```env
KOREAN_DICTIONARY_API_KEY=발급받은_32자리_키
```

`REACT_APP_` 접두사를 붙이지 마세요. 이 키는 Vercel 함수에서만 읽히며 브라우저 JavaScript나 GitHub 저장소에는 포함되지 않습니다.

변수를 저장한 뒤 새 배포를 실행하세요. 배포된 앱은 자동으로 같은 도메인의 `/api/korean-dictionary`를 호출하므로, 사용자는 별도 설정이나 API 키 없이 한국어 모드를 플레이할 수 있습니다.

## 로컬 개발 설정

로컬에서 직접 사전 API를 호출하려면, Git에 올리지 않는 프로젝트 루트의 `.env.local`에 다음을 설정합니다.

```env
REACT_APP_KOREAN_DICTIONARY_API_KEY=발급받은_32자리_키
```

개발 서버를 재시작한 후 적용됩니다. 운영 키를 `REACT_APP_*` 변수로 배포하면 브라우저에 노출되므로 사용하지 마세요.

로컬에서도 Vercel 프록시를 사용하려면 다음을 설정합니다.

```env
REACT_APP_KOREAN_DICTIONARY_PROXY_URL=https://배포주소/api/korean-dictionary
```

## API 키 발급

[한국어기초사전 Open API 신청](https://krdict.korean.go.kr/kor/openApi/openApiRegister)에서 이메일로 인증키를 발급받을 수 있습니다.
