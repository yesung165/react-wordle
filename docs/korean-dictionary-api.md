# 한국어 단어 API (로컬 개발용)

한국어 모드는 국립국어원 한국어기초사전 Open API를 직접 호출해 정답 단어를 가져오고 입력 단어를 확인합니다. 현재 구현은 **로컬 개발용**입니다.

## 로컬 설정

프로젝트 루트의 `.env.local` 파일에 발급받은 키를 추가합니다.

```env
REACT_APP_KOREAN_DICTIONARY_API_KEY=발급받은_32자리_키
```

개발 서버를 재시작합니다.

```powershell
npm.cmd start
```

`.env.local`은 Git에서 제외되므로 실제 키를 커밋하지 않습니다.

## 배포 참고

현재는 Vercel 프록시를 포함하지 않습니다. 이 상태를 공개 배포하면 브라우저에서 API를 직접 호출하므로, API 키가 노출될 수 있고 사전 API의 CORS 또는 응답 상태에 따라 동작하지 않을 수 있습니다.

## API 키 발급

[한국어기초사전 Open API 신청](https://krdict.korean.go.kr/kor/openApi/openApiRegister)에서 이메일로 인증키를 발급받을 수 있습니다.
