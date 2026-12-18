'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { detect, safeName, publicReason, MASKED_NAME, PUBLIC_REASON } = require('..');

const BAD = ['시부럴뼝싄ㅈ집씨벙창', '뼝싄', 'ㅈ집', '씨벙창', '시 발', '시1발', 'ㅅㅂ', 'tlqkf', '개 새 끼야', '병.신', 'f*ck',
    '시시발발', '시ㅋㅋ발', '시12발', '시 1 발', '벼ㅇ시ㄴ', '개애새애끼이', 'ㅅ ㅣ ㅂ ㅏ ㄹ', 'tl qkf', '느.금.마', '창 녀', '존 나', '줫같네', '씨불럼', '미친놈', '너꺼져'];
const GOOD = ['다시 봐', '택시 불러', '스포츠 뉴스', '동방신기 팬', '착한 녀석', '5개년 계획', '18년 전', '아스팔트', '전염병', '시발점', '보지 마',
    '스포츠', '동성애자', '시뻘건 모기', '퍼시벌', '화염병', '미친 몰입감', '영향을 미친 영화', '새끼 고양이', '새끼손톱', '불이 꺼져버려', '목을 졸라', '몇 시 버스야', '세 개 쓰레기봉투', '바보짓', '이시바 총리', '언니 엄마', '어머니 애비로드', '기존 나무', '생존나침반', '좃습니다', '8ㅅ8', 'ㄱㅅㅋㅋ', 'wheel', 'ㄱㄴㅂㅅㄷㅈㄱㅁ'];

// 잘못 걸리거나 새는 말을 찾으면 위 목록에 추가하고 npm test
for (const t of BAD) test(`막힘: ${t}`, () => assert.ok(detect(t)));
for (const t of GOOD) test(`통과: ${t}`, () => assert.strictEqual(detect(t), null));
test('느슨한 모드', () => { assert.ok(detect('존나')); assert.strictEqual(detect('존나', { strict: false }), null); });
test('닉네임', () => {
    assert.strictEqual(safeName('abc.com'), MASKED_NAME);
    assert.strictEqual(safeName('씨벙'), MASKED_NAME);
    assert.strictEqual(safeName('홍길동'), '홍길동');
    assert.strictEqual(safeName('홍길동', { hasLink: () => true }), MASKED_NAME);
});
test('공개용 사유', () => assert.strictEqual(publicReason(detect('뼝싄')), PUBLIC_REASON));
