# kobad

변형(띄어쓰기·자모 분리·영문 자판·닮은 글자)까지 잡는 한국어 욕설 필터. 의존성 없음, Node.js 18 이상.

## 코드에서

```js
const { detect, isProfane, safeName, publicReason } = require('kobad');
// 또는: import { detect } from 'kobad';

detect('뼝싄');                       // '욕설 감지(병신류)'
detect('다시 봐');                    // null
detect('존나', { strict: false });    // null (느슨한 모드: 약한 욕 통과)
isProfane('tlqkf');                   // true
safeName('abc.com');                  // '(부적절한 닉네임)'
publicReason(detect('뼝싄'));         // '부적절한 표현'
```

링크 검사를 직접 만든 함수로 바꾸려면: `safeName(name, { hasLink: myFunction })`

## 터미널에서

```bash
npx kobad                  # 대화형
npx kobad "검사할 문장"
npx kobad -f chat.txt      # 파일을 줄마다 검사
npx kobad -l "문장"        # 느슨한 모드
```

종료 코드: 0 깨끗함, 1 욕설 있음, 2 사용법·파일 오류

## 테스트

`npm test` — 단어는 `test/index.test.js` 목록에 추가하세요.
