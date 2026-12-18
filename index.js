'use strict';

/**
 * 욕설 감지 — 변형(띄어쓰기·자모 분리·영문 자판·닮은 글자 등)까지 잡는다.
 *
 *   detect(text, { strict })  → 이유 문자열 | null   (strict=false 면 약한 욕은 통과)
 *   safeName(name)            → 욕설·링크가 든 닉네임이면 '(부적절한 닉네임)'
 *   publicReason(reason)      → 채팅에 보여 줄 사유 (욕설 원문을 되풀이하지 않음)
 */

// 링크 검사 (safeName 의 hasLink 옵션으로 바꿀 수 있다)
const LINK_RE = new RegExp(
    '(?:https?|ftp)\\s*:\\s*\\/\\/|(?<![a-z0-9])www\\.[a-z0-9가-힣]' +
    '|[a-z0-9가-힣](?:[a-z0-9가-힣-]*\\.)+' +
    '(?:com|net|org|kr|io|gg|me|tv|xyz|shop|store|site|online|info|biz|app|dev|link|live|club|top|vip|pro|fun|cc|co|ly|gl|be|ru|cn|jp|us|to|한국)' +
    '(?![a-z0-9-])', 'i');
function hasLink(text) {
    return LINK_RE.test(String(text ?? '').normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, ''));
}

/* ════════════════════════════════════════════════════════════════
 *  필터 본체
 *
 *   - 글자 단위로 본다. 욕에 실제로 쓰이는 글자만 묶고(시/씨/쉬/쒸 + 발/벌/팔/펄 …), 낱말 경계를 지킨다.
 *     "다시 봐", "택시 불러", "스포츠 뉴스", "착한 녀석"처럼 낱말 사이나 낱말 중간에 우연히 생긴 것은 안 걸린다.
 *   - 띄어 쓴 욕("시 발", "병.신", "개 새 끼")은 한 글자씩 떨어진 조각만 이어 붙여서 따로 본다.
 *   - 글자 사이에 낀 기호·숫자 한 개(시1발, 병@신)와 제로폭/필러 문자는 지운다. '1' '|' '!' 는 'ㅣ'로 본다. 한글 사이의 l, i 도.
 *   - ㅅ 모양 기호(^ ∧ λ 人 入 /\)가 ㅣ·발 앞에 오면 'ㅅ'으로 본다.   예) ^ㅣ발, 人ㅣ발, ^1발, /\ㅣ발
 *   - 띄어 쓴 낱자 자모(ㅅ ㅣ ㅂ ㅏ ㄹ, ㄱ.ㅐ.ㅅ.ㅐ.ㄲ.ㅣ)도 이어 붙여 음절로 합친다.
 *   - 반각 한글(ﾁ), 원문자 한글(㉠㉡), 분리 조합형 자모(시ᄇ), 한글 필러(ㅤ), 결합 문자는 일반 글자로 되돌린다.
 *   - 자음만 쓴 것(ㅅㅂ)과 영문 자판으로 친 것(tlqkf = 시발)도 한글로 되돌려서 본다.
 *   - 전각 문자, 원문자(ⓕⓤⓒⓚ), 수학 볼드(𝐟𝐮𝐜𝐤), 사각 문자(🅵🆄🅲🅺), 키릴/그리스 닮은꼴, 악센트, 잘고 문자를 일반 글자로 되돌린다.
 *   - 영어 욕(fuck, f*ck, f#ck, a$$ …)과 로마자 한국어 욕(sibal, byungshin, gae sae ki …), 중국어·일본어 욕도 본다.
 * ════════════════════════════════════════════════════════════════ */

const CHO  = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

// 자음 → 소리 묶음 (초성은 소문자, 받침은 대문자, ㅇ 받침은 Q)
const CONS = {
    'ㄱ': 'g', 'ㄲ': 'g', 'ㅋ': 'g', 'ㄳ': 'gs',
    'ㄴ': 'n', 'ㄵ': 'nj', 'ㄶ': 'nh',
    'ㄷ': 'd', 'ㄸ': 'd', 'ㅌ': 'd',
    'ㄹ': 'r', 'ㄺ': 'rg', 'ㄻ': 'rm', 'ㄼ': 'rb', 'ㄽ': 'rs', 'ㄾ': 'rd', 'ㄿ': 'rb', 'ㅀ': 'rh',
    'ㅁ': 'm',
    'ㅂ': 'b', 'ㅃ': 'b', 'ㅍ': 'b', 'ㅄ': 'bs',
    'ㅅ': 's', 'ㅆ': 's',
    'ㅈ': 'j', 'ㅉ': 'j', 'ㅊ': 'j',
    'ㅎ': 'h',
};
// 모음 묶음: e = ㅐㅔㅖㅒ / i = ㅣㅡㅢㅟㅚ / a = 나머지(ㅏㅓㅗㅜ 계열)
const VOW_E = new Set('ㅐㅔㅖㅒ');
const VOW_I = new Set('ㅣㅡㅢㅟㅚ');
const isVowelJamo = (c) => c >= 'ㅏ' && c <= 'ㅣ';
const isConsJamo  = (c) => c >= 'ㄱ' && c <= 'ㅎ';

function vowelClass(v) { return VOW_E.has(v) ? 'e' : VOW_I.has(v) ? 'i' : 'a'; }
function consClass(c)  { return CONS[c] ?? ''; }

// 영문 자판(두벌식) → 자모
const KEY = { q:'ㅂ', w:'ㅈ', e:'ㄷ', r:'ㄱ', t:'ㅅ', y:'ㅛ', u:'ㅕ', i:'ㅑ', o:'ㅐ', p:'ㅔ',
              a:'ㅁ', s:'ㄴ', d:'ㅇ', f:'ㄹ', g:'ㅎ', h:'ㅗ', j:'ㅓ', k:'ㅏ', l:'ㅣ',
              z:'ㅋ', x:'ㅌ', c:'ㅊ', v:'ㅍ', b:'ㅠ', n:'ㅜ', m:'ㅡ' };
const KEY_SHIFT = { q:'ㅃ', w:'ㅉ', e:'ㄸ', r:'ㄲ', t:'ㅆ', o:'ㅒ', p:'ㅖ' };

/** 자모 나열("ㅅㅣㅂㅏㄹ")을 음절로 합친다 (모음 앞 자음=초성, 뒤에 모음이 안 오는 자음=받침) */
function composeJamo(jamo) {
    const out = [];
    let i = 0;
    while (i < jamo.length) {
        const c = jamo[i];
        const ci = CHO.indexOf(c);
        if (ci >= 0 && i + 1 < jamo.length && isVowelJamo(jamo[i + 1])) {
            const vi = JUNG.indexOf(jamo[i + 1]);
            let ji = 0, used = 2;
            const f = jamo[i + 2];
            if (f && JONG.indexOf(f) > 0 && !(i + 3 < jamo.length && isVowelJamo(jamo[i + 3]))) { ji = JONG.indexOf(f); used = 3; }
            out.push(String.fromCharCode(0xac00 + (ci * 21 + vi) * 28 + ji));
            i += used;
        } else {
            out.push(c);
            i += 1;
        }
    }
    return out.join('');
}

/** 영문 4글자 이상 덩어리는 한글 자판으로 쳤다고 보고 한글로 되돌린다 (tlqkf → 시발) */
function latinToHangul(text) {
    return text.replace(/[a-zA-Z]{4,}/g, (run) => {
        const out = composeJamo([...run].map((ch) => {
            const lower = ch.toLowerCase();
            return (ch !== lower && KEY_SHIFT[lower]) || KEY[lower] || '';
        }).join(''));
        // 낱자가 남지 않고 전부 음절로 합쳐질 때만 "한글 자판으로 친 것"으로 본다.
        // (meeting, raccoon, software 같은 영어 단어를 억지로 바꿔서 엉뚱한 욕이 나오는 것을 막는다)
        return /^[가-힣]+$/.test(out) && !out.includes('졷') ? out : run;   // wheel → '졷디' 방지
    });
}

/* ── 문자 정규화: 닮은꼴/장식 문자를 일반 글자로 ─────────────────── */
const HOMO = {
    'а':'a','е':'e','о':'o','р':'p','с':'c','х':'x','у':'y','і':'i','ѕ':'s','ј':'j','ԁ':'d','һ':'h',   // 키릴
    'ο':'o','α':'a','ι':'i','ν':'v','ρ':'p','τ':'t','κ':'k',                                         // 그리스
    'ß':'ss','ø':'o','ł':'l','đ':'d','ı':'i',
};
const HOMO_RE = new RegExp('[' + Object.keys(HOMO).join('') + ']', 'g');

function norm(text) {
    let t = String(text ?? '').normalize('NFC');                                  // 분리된 자모(맥 파일명 등)를 음절로
    t = t.replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));          // 전각 → 반각 (＾ → ^)
    t = t.replace(/[\u2460-\u24ff\u{1d400}-\u{1d7ff}\u2100-\u214f\ufb00-\ufb06\u1d00-\u1dbf]/gu, (c) => c.normalize('NFKC')); // ⓕ 𝐟 ﬁ
    t = t.replace(/[\uffa0-\uffdc\u3200-\u321e\u3260-\u327f]/g, (c) => c.normalize('NFKC'));          // 반각 한글(ﾁ), 원문자 한글(㉠), 괄호 한글
    t = t.replace(/[\u1100-\u1112\u1161-\u1175\u11a8-\u11c2]/g, (c) => {                              // 합쳐지지 않은 조합형 자모 → 낱자 자모
        const cp = c.charCodeAt(0);
        if (cp <= 0x1112) return CHO[cp - 0x1100];
        if (cp <= 0x1175) return JUNG[cp - 0x1161];
        return JONG[cp - 0x11a8 + 1];
    });
    t = t.replace(/[\u{1F130}-\u{1F189}]/gu, (c) => {                                                // 🅵 🄵 🅵
        const cp = c.codePointAt(0);
        const base = cp >= 0x1F170 ? 0x1F170 : cp >= 0x1F150 ? 0x1F150 : 0x1F130;
        return cp - base < 26 ? String.fromCharCode(97 + cp - base) : c;
    });
    t = t.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, (c) => String.fromCharCode(97 + c.codePointAt(0) - 0x1F1E6)); // 🇫🇺🇨🇰
    // 제로폭·방향 제어·한글 필러(ㅤ)·점자 공백·변형 선택자 등 "안 보이는 글자"
    t = t.replace(/[\u200b-\u200f\u00ad\ufeff\u2060-\u2064\u180e\u3164\u115f\u1160\uffa0\u2800\u034f\u061c\u202a-\u202e\u2066-\u2069\ufe00-\ufe0f\u302e\u302f]/g, '');
    t = t.replace(/[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g, '');       // 잘고(zalgo)·결합 문자
    t = t.replace(/[丨│┃︱ǀ∣¦ǁ]/g, '|');                                                              // ㅣ 닮은 세로선
    t = t.toLowerCase();
    return t.replace(HOMO_RE, (c) => HOMO[c]);
}

// ㅅ 처럼 생긴 기호: ^ ∧ ʌ λ 人 入 /\
// 뒤에 'ㅣ' (또는 ㅣ 대용 | 1 l i ! 다음에 ㅂ/발/팔/벌/빨/뻘) 이나, 바로 붙은 발/팔/벌/빨/뻘 이 올 때만 ㅅ으로 본다.
// (2^10, x^2, ^^ 웃기다, ^_^ 같은 일반 사용은 건드리지 않는다)
const S_SHAPE_RE = new RegExp(
    '(?:\\/\\\\|[\\^∧ʌλ人入])' +
    '(?:\\s*(?=ㅣ|[1li|!]\\s*[ㅂㅃㅍ발벌팔펄빨뻘])|(?=[발벌팔펄빨뻘]))', 'g');

// 낱자 자모 사이에 낀 구분 기호(공백 . - _ * ~ · ,)
const JAMO_SEP = '[\\s.\\-_*~·,]*';
const JAMO_RUN_RE = new RegExp(`[ㄱ-ㅣ](?:${JAMO_SEP}[ㄱ-ㅣ])+`, 'g');
const JAMO_SEP_RE = /[\s.\-_*~·,]+/g;

/** 한글 전처리 공통 (소리 뼈대용 / 원문용 둘 다 여기서 시작) */
function koPrep(text) {
    let t = norm(text);
    t = t.replace(S_SHAPE_RE, 'ㅅ');                                                                // ^ㅣ발, 人ㅣ발, ^1발 → ㅅㅣ발
    t = t.replace(/(?<=[ㄱ-ㅎ가-힣])[li](?=[ㄱ-ㅎ가-힣ㅏ-ㅣ])/g, 'ㅣ');                         // ㅅlㅂ, 시i발 → ㅣ
    t = latinToHangul(t);
    // 낱자 자모 나열("ㅅㅣㅂㅏㄹ", "ㅅ ㅣ ㅂ ㅏ ㄹ", "ㄱ.ㅐ.ㅅ.ㅐ.ㄲ.ㅣ")도 합쳐 본다 (모음이 하나라도 있을 때만)
    t = t.replace(JAMO_RUN_RE, (run) => {
        let j = run.replace(JAMO_SEP_RE, '');
        j = j.replace(/^[ㅅㅆ]ㅣㅂ(?![ㅏ-ㅣ])/, '시ㅂ');   // ㅅㅣㅂ 은 '십'이 아니라 '시ㅂ'(욕)으로 본다
        return /[ㅏ-ㅣ]/.test(j) ? composeJamo(j) : run;
    });
    return t.replace(/(?<=[가-힣])[ㅣㅡ]+(?=[가-힣])/g, '');                                          // 시ㅣ발 → 시발
}

/** 텍스트 → 소리 뼈대 문자열 (검사에는 쓰지 않는다. 다른 파일에서 불러 쓸 수 있어 남겨 둔 것) */
function skeleton(text) {
    const t = koPrep(text);
    let out = '';
    for (const ch of t) {
        const code = ch.charCodeAt(0);
        if (code >= 0xac00 && code <= 0xd7a3) {                       // 한글 음절
            const idx = code - 0xac00;
            const cho = CHO[Math.floor(idx / 588)];
            const jung = JUNG[Math.floor((idx % 588) / 28)];
            const jong = JONG[idx % 28];
            if (cho !== 'ㅇ') out += consClass(cho);
            out += vowelClass(jung);
            if (jong === 'ㅇ') out += 'Q';
            else if (jong) out += consClass(jong).toUpperCase();
        } else if (isConsJamo(ch)) {                                  // 낱자 자음 (ㅅㅂ)
            out += consClass(ch);
        } else if (isVowelJamo(ch)) {                                 // 낱자 모음
            out += vowelClass(ch);
        } else if (ch === '1' || ch === '|' || ch === '!') {          // 'ㅣ' 대용
            out += 'i';
        }                                                              // 그 외(공백·점·기호·숫자·이모지)는 버림
    }
    return out.replace(/(.)\1+/g, '$1');                              // 같은 글자 연속 → 하나 (시이발 → 시발)
}

/* ── 낱말 단위 보기 ──────────────────────────────────────────────── */

/** 자음을 마구 친 것(ㄱㄴㅂㅅㄷㅈㄱ…)은 욕이 아니라 막 친 글이므로 지운다 */
const dropMash = (t) => t.replace(/[ㄱ-ㅎㆍ]{7,}/g, (x) => (new Set(x).size >= 5 ? ' ' : x));

/** 한글 낱말만 공백 하나로 띄워 늘어놓는다. 숫자는 '#'으로 남긴다 ("9시" → "#시": 욕이 아니라 시각) */
function koWords(prep) {
    return prep
        .replace(/(?<=[ㄱ-ㅣ가-힣])(?:[^\sㄱ-ㅣ가-힣a-z0-9.,!?~…·/]+|\d{1,3})(?=[ㄱ-ㅣ가-힣])/g, '')   // 시1발, 병@신, 븅124신
        .replace(/\d+/g, '#')
        .replace(/[^#ㄱ-ㅣ가-힣]+/g, ' ')
        .trim();
}

/** 글자 사이의 숫자·영문·ㅋㅋ·ㅠㅠ 까지 전부 공백으로 본 것 ("시 12 발", "병ㅋㅋ신") — 한 글자씩 떨어진 욕을 찾을 때만 쓴다 */
function koLoose(prep) {
    return prep
        .replace(/\d+(?=\s*[시개])/g, ' # ')
        .replace(/(?<=[가-힣])[ㅋㅎㅠㅜㅡㅇㅗㅏㅣ]+(?=[가-힣])/g, ' ')
        .replace(/[^#ㄱ-ㅣ가-힣]+/g, ' ')
        .trim();
}

/** 한 글자씩 떨어진 조각("시 발", "개 새 끼야")만 이어 붙인 후보. 마지막 조각은 길어도 된다. */
function koJoined(words) {
    const toks = words.split(' ');
    const out = [];
    for (let i = 0; i + 1 < toks.length; i++) {
        if (toks[i].length !== 1 || toks[i] === '#') continue;
        if (/^[시개]$/.test(toks[i]) && i > 0 && /(?:#|^[한두세네몇])$/.test(toks[i - 1])) continue;   // 세 개 …, 몇 시 …
        let s = toks[i];
        for (let j = i + 1; j < toks.length && j < i + 5; j++) {
            out.push({ text: s + toks[j], last: s.length });
            if (toks[j].length !== 1) break;
            s += toks[j];
        }
    }
    return out;
}

const parts = (c) => {
    const i = c.charCodeAt(0) - 0xac00;
    return i >= 0 && i < 11172 ? [Math.floor(i / 588), Math.floor((i % 588) / 28), i % 28] : null;
};
const syl = (c, v, f) => String.fromCharCode(0xac00 + (c * 21 + v) * 28 + f);
const IEUNG = CHO.indexOf('ㅇ');
// 늘여 쓸 때 이어지는 모음 (미이친, 벼엉신, 개애새끼)
const STRETCH = { 'ㅕ': 'ㅓ', 'ㅑ': 'ㅏ', 'ㅛ': 'ㅗ', 'ㅠ': 'ㅜ', 'ㅒ': 'ㅐ', 'ㅖ': 'ㅔ' };

/** 우회 표기를 되돌린 낱말들. 정상 글에는 거의 없는 모양일 때만 되돌리고, 되돌릴 것이 없으면 null */
function koRestored(words) {
    let t = words.replace(/(?:([가-힣])\1+){2,}/g, (x) => x.replace(/(.)\1+/g, '$1'));              // 시시발발 → 시발
    t = t.replace(/([가-힣])([ㄱ-ㅆㅇ-ㅊㅌㅍ])(?![ㅏ-ㅣ])/g, (x, a, f) => {                        // 벼ㅇ시ㄴ → 병신
        const p = parts(a), k = JONG.indexOf(f);
        return p && !p[2] && k > 0 ? syl(p[0], p[1], k) : x;
    });
    t = t.replace(/[가-힣]{4,}/g, (w) => {                                                          // 개애새애끼이 → 개새끼
        let n = 0;
        const out = [];
        for (const c of w) {
            const p = parts(c), q = out.length ? parts(out[out.length - 1]) : null;
            if (q && !q[2] && p[0] === IEUNG && (JUNG[p[1]] === JUNG[q[1]] || JUNG[p[1]] === STRETCH[JUNG[q[1]]])) {
                out[out.length - 1] = syl(q[0], q[1], p[2]);
                n++;
            } else out.push(c);
        }
        return n >= 2 ? out.join('') : w;
    });
    return t === words ? null : t;
}

// 이어 붙인 후보는 처음부터 맞고, 욕 뒤에 이런 말만 남을 때 인정한다 ("시 발놈아" O, "시 발전" X)
const JOIN_TAIL = /^(?:놈|년|새끼|새키|들|것|거|럴|탱|아|야|이|네|임|ㄴ|라|[ㅋㅎㅠㅜ])*$/;
function matchJoined(re, { text, last }) {
    const m = re.exec(text);
    if (!m || m.index !== 0) return false;
    return m[0].length > last && JOIN_TAIL.test(text.slice(m[0].length));
}

/* ── 패턴 조각 ───────────────────────────────────────────────────── */
const W = '(?<![가-힣#])';                                                     // 낱말 첫머리
const PRE = '(?:너|넌|니|이|야|아|좀|걍|그냥|빨리|당장|진짜|완전|존나|개|나가)?';                // 명령·패드립 앞에 붙는 말
const B = `${W}(?:아+|어+|야|으+|이런|에이|에라|와|헐|개|좆|존나|졸라|진짜|완전|미친|[이저그](?=새|쌔|개))?`;   // 첫머리 + 욕 앞에 붙는 말
const BARE = '(?![가-힣])';                                                    // 낱말 끝
const re = (s) => new RegExp(s);

// ㄹ 받침으로 끝나는 시발류의 뒷글자. 늘여 쓴 것(바알, 버얼)과 ㄹ만 붙인 것(바ㄹ)도 본다
const BAL = '(?:[발벌팔펄빨뻘]|[바파빠]아*[알ㄹ]|[버퍼뻐]어*[얼ㄹ])';
// 앞말에 붙여 쓴 정상 낱말의 첫 글자: 서울시발전, 즉시발송, 다시팔아, 역시벌써
const BAL_WORD = '(?:발[표전송매생급행견령효차언주동음열사휘달]|벌[써어이레금]|팔[아았려리라]|빨[리라간아])';
// '영향을 (크게) 미친' 은 욕이 아니다
const NOT_REACH = '(?<!(?:영향|영향력|효과|파급|피해|여파|손해|타격|해)(?:을|를|도|만|까지)?\\s?(?:[가-힣]{1,4}\\s)?)(?<!못\\s?)';
// '불이 꺼져', '위기가 닥쳐' 는 욕이 아니다 ('니가 꺼져'는 욕)
const NOT_SUBJ = '(?<!(?:불|전원|화면|컴|폰|서버|봇|소리|마이크|모니터|자꾸|갑자기|계속|저절로|자동으로|눈앞에|코앞에)\\s?)(?<!(?<![니네너])[이가]\\s)';

const PRAISE = '존재|개발|사랑|연기|속도|맛|가격|가성비|퀄|몰입|재미|매력|영향|비주얼|노래|음악|스토리|그래픽|게임성|작품|영상|텐션|폼|활약|실력|인기|할인|세일|문화|감성|디테일|타격|연출|전개|반전|캐리|피지컬|몸매|귀여움|갓|웃김|과학자|세상|사람처럼|친화';
// 글자마다 공백·기호 하나까지 허용
const typed = (...ws) => new RegExp(`(?<![a-z])(?:${ws.map((w) => [...w.toLowerCase()].join('[\\s.*_~-]?')).join('|')})`);

// kind  ko   : koWords() 결과(한글 낱말들) 기준. 띄어 쓴 조각도 같이 본다 (split:false 면 안 본다)
//       gap  : 한 글자씩 떨어진 조각을 이어 붙인 것이 통째로 맞을 때만
//       orig : 정규화만 한 원문 기준 — 이모지, 숫자 우회(시8, 18놈), 한자/가나, 한글+로마자 섞어 쓴 것
// tier  'normal' 은 거의 항상 욕설인 것, 'strict' 는 약한 욕이라 느슨한 모드에선 끄는 것.
const PATTERNS = [
    // ── 시발 ──
    { tier: 'normal', kind: 'ko', label: '시발류',       re: re(`(?!(?<=[가-힣#])[시씨]${BAL_WORD})(?<![글퍼]|파르)(?!시뻘[건게개겋갰])[시씨쉬쒸싀씌](?:이|으)*${BAL}(?!점|역|택시|레|자동차|지점)`) },
    { tier: 'normal', kind: 'ko', label: '시발(스발)',   re: re(`${B}(?:[스슈](?:으|우)*${BAL}(?!레|라|전|리에|베|블랑|트|링)|[쓰쓔]${BAL})`) },
    { tier: 'normal', kind: 'ko', label: '시바',         re: re(`${B}(?:시이*바(?!견|이|스|타|라|사|신|노|무|야|가|나|는|늄|시|하|여|와|를|의|다|지|여신|\\s?신[의은이])|씨이*바(?!스|꿔|꾸|람)|씨파${BARE}|[시씨]밤(?=바|쾅|$|\\s))`) },
    { tier: 'normal', kind: 'ko', label: '시부럴',       re: /[시씨쉬쓰스][부뿌브불](?:럴|랄|렬|롤|럼)|씨부렁/ },
    { tier: 'normal', kind: 'ko', label: '시벨/시불/시붕', re: re(`${B}(?:씨(?:벨|밸|뱅|불|블|붕|벙|팍|펠)|쉬불|시(?:[벨밸블불붕벙팍](?=$|\\s|[ㄱ-ㅎ]|놈|년|새|것|탱|럴|알|창|아$|이$|이\\s))|[시씨]방새)`) },
    { tier: 'normal', kind: 'ko', label: '십알',         re: re(`씹[알얼]|[쓉씁][알얼]${BARE}|${B}십[알얼]${BARE}`), split: false },
    { tier: 'normal', kind: 'ko', label: '시발(자음)',   re: /[ㅅㅆ](?:[ㅂㅃ]|[발벌팔펄빨뻘])|ㅆ바|[시씨쉬][ㅂㅃ]/ },
    { tier: 'normal', kind: 'orig', label: '시발(한영혼용)', re: /(?<![a-z])s{1,2}h?i\s*[발팔벌빨뻘](?![가-힣])|(?<![a-z])xi\s*[발팔벌빨뻘](?![가-힣])|(?<![가-힣\d])[시씨쉬슈ㅅㅆ]\s*(?:bal|pal|bar)(?![a-z])/ },
    // ── 병신 ──
    { tier: 'normal', kind: 'ko', label: '병신류',       re: /(?!(?<=[가-힣])병신[청고설규체속])(?:[병븅뷩빙뵹뼝쁑뻥뺑벙볭븡뿅볍]|[벼뷰][어유]*엉|비이*잉)(?:[신싄쉰씬씐]|시이*인)(?!전)|[병븅]싱/ },
    { tier: 'normal', kind: 'ko', label: '병신(자음)',   re: /(?<!ㅍ)ㅂ[ㅅㅆ](?!ㅌㅊ|ㅂ)|ㅄ|[병븅빙뼝][ㅅㅆ]|ㅂ[신싄]/ },
    { tier: 'normal', kind: 'ko', label: '븅/병딱',      re: re(`(?:${B}|씨|시)븅|[병븅빙뼝]딱(?!히|지)`) },
    { tier: 'normal', kind: 'orig', label: '병신(한영혼용)', re: /[병븅빙]\s*(?:sin|shin|sh1n)(?![a-z])|(?<![a-z])(?:byung|byeong|beung)\s*신(?![가-힣])/ },
    // ── 지랄 ── (강아지랄까 같은 말 제외)
    { tier: 'normal', kind: 'ko', label: '지랄류',       re: re(`(?!(?<=[가-힣])지랄[까지])(?:[지찌쥐즤]이*랄(?!탄|딜라)|(?<!어)[지찌쥐]럴)|${W}지롤(?!라모)`) },
    { tier: 'normal', kind: 'ko', label: '지랄(자음)',   re: /ㅈ[ㄹ랄]|지ㄹ/ },
    // ── 개~ ── (번개·조개·무지개·5개년 제외)
    { tier: 'normal', kind: 'ko', label: '개새끼류',     re: re(`(?<![조번무지#])[개갸게]새끼|${B}(?:[개갸](?:[쌔섀쎄쉐쇄셰샊세][끼키퀴꺄캬기]|새[키퀴](?!우|워|운|울)|새[꺄캬기]|색[기끼히]|색키(?!보)|샊이|새이|색이${BARE}|쉐이(?!커|크)|[객갞][끼기키]|시끼|[싯씻]끼|[쉑섹]))`) },
    { tier: 'normal', kind: 'ko', label: '개새',         re: re(`${B}개새(?=$|\\s|들|야|[ㄱ-ㅎ])`), split: false },
    { tier: 'normal', kind: 'ko', label: '개새끼(자음)', re: /ㄱㅅ(?:ㄲ|ㅋ(?!ㅋ))/, split: false },
    { tier: 'normal', kind: 'ko', label: '개~욕',        re: re(`${W}(?<!(?:#|[한두세네몇])\\s?)개\\s?쓰레기(?![통봉])|${B}개(?:년(?!도|간|차|월|계)|놈|자식|쓰레기|좆|씹|보지(?!도|만|마|말|않|못))`) },
    // ── 씹~ (씹다 같은 정상 동사와 구별하려고 뒤에 오는 말까지 본다) ──
    { tier: 'normal', kind: 'ko', label: '씹~욕',        re: re(`(?<![곱되짓])씹(?:새|년|놈|창|벙|탱|덕|할|쌔|팔|빨|쑤|떡|구멍|버러지|선비|치|색)|${B}십(?:새[끼키]|색[기끼]|쌔끼|창|새${BARE})`) },
    // ── 좆 ──
    { tier: 'normal', kind: 'ko', label: '좆류',         re: re(`좇(?![아는지고던다으았을])|좆|좃(?!습|아|았|은|음|고|다|타|네요|네여|어요|구)|[죶죳졷졵줫돚](?=$|\\s|나|같|가|까|도|또|망|밥|됐|됨|되|겜|[ㄱ-ㅎ])|${B}조또(?![가-힣])|쫒까|${B}조까(?=$|\\s|라|고|세|셔|네|[ㄱ-ㅎ])|조옷[까같]|조옺|(?<!ㅇ)ㅈ(?:까|같|집|밥)`) },
    // ── 그 밖의 강한 욕 ──
    { tier: 'normal', kind: 'ko', label: '쌍욕',         re: /쌍[년놈뇬]|썅/ },
    { tier: 'normal', kind: 'ko', label: '엿먹어',       re: re(`${W}${PRE}(?:엿\\s?(?:이나\\s?)?(?:먹어(?!\\s?[봤본보])|먹으[라셈세]|처먹|머[거겅]))|엿같`) },
    { tier: 'normal', kind: 'ko', label: '미친~욕',      re: re(`${NOT_REACH}미친\\s?(?:놈|년|넘(?!어)|새끼|새키|또라이|개(?=$|\\s|새))`) },
    { tier: 'normal', kind: 'ko', label: '니미럴',       re: re(`니미[럴랄]|${W}니(?:미(?=$|\\s|씨|시|좆|뽕)|기미)`), split: false },
    { tier: 'normal', kind: 'ko', label: '패드립',       re: re(`느금마|${W}(?:느금${BARE}|느[개검]비|느검마|느그\\s?(?:애|엄|부모|매|개)|(?:느|(?:너|이|야|진짜|완전|걍|그냥|개)?니)\\s?(?:애미|에미(?!넴)|애비|에비(?!앙)|엄마|앰|엠))|[앰엠]창|[앰엠]뒤|${W}[애에]미\\s?(?:뒤|없|터진)`), split: false },
    { tier: 'normal', kind: 'ko', label: '호로~욕',      re: /호로\s?(?:새끼|자식|잡)|후레\s?(?:새끼|자식|아들)|육시[랄럴]|우라질/ },
    // ── 성적 욕/단어 ── ('보지 마', '자지 마'는 정상 문장이라 뒤에 욕이 붙은 것만 본다)
    { tier: 'normal', kind: 'ko', label: '성적 욕',      re: re(`창녀|${B}창[년놈](?!도)|화냥년|걸레\\s?(?:같은\\s?)?년|${B}후장(?=$|\\s|[을에이따뚫ㄱ-ㅎ])|${B}보빨|딸딸이|${B}딸[쳐치]|질싸(?!움)|[보자]지(?:털|빨)|보지년|(?<!바)보짓(?!말)|(?:좆|자지|보지)\\s?빨아`), split: false },
    // ── 한 글자씩 띄어 쓴 것만 보는 욕 (붙여 쓴 것은 위아래 패턴이 본다) ──
    { tier: 'normal', kind: 'gap', label: '띄어 쓴 욕',   re: /^(?:느금마|[니느][애에]미|[애에]미뒤.*|창[녀년]|뒤져라|미친[놈년]|엿먹어라?)$/ },
    { tier: 'strict', kind: 'gap', label: '띄어 쓴 욕(약)', re: /^(?:존나|졸라|닥쳐라?|꺼져라?|섹스)$/ },
    // ── 한글 자판을 영문으로 친 것 (띄어 쓴 것, 쌍자음·겹모음이 섞인 것까지) ──
    { tier: 'normal', kind: 'orig', label: '영문 자판 욕', re: typed('tlqkf', 'tlqjf', 'tlvkf', 'tlqktoRl', 'qudtls', 'rotoRl', 'wlfkf', 'whwrkx', 'whwRk', 'alclssha', 'alclssus', 'Tlqtorl', 'smrmaak', 'slroal', 'slraal', 'tkdsus', 'ckdsu', 'enlwufk', 'dutajrdj', 'sldoal') },
    { tier: 'strict', kind: 'orig', label: '영문 자판 욕(약)', re: typed('whssk', 'whsska', 'ekrcu', 'rjwu', 'rjwufk') },
    // ── 혐오·비하 표현 ──
    { tier: 'normal', kind: 'ko', label: '혐오 표현',    re: /조센징|짱깨(?!끗|졌|진|지|는|달|우|고)|짱개(?!발|이득|꿀)|쪽바리|쪽발이|깜둥이|똥남아|정박아|한남충|맘충|김치녀|된장녀|보슬아치|틀딱|급식충|일베충|지잡대/, split: false },
    // ── 죽음 협박·권유 ── ('서랍을 뒤져라', '배터리가 죽어버려서' 제외)
    { tier: 'normal', kind: 'ko', label: '죽음 협박',    re: re(`뒈[져질지]|(?<![을를이]\\s?)(?<!(?:서랍|가방|주머니|집)\\s)뒤져라|${W}(?:너|이|야|개)뒤져라|${W}${PRE}디져라|뒤질래|죽어버려(?![서요도야])|죽여버(?:려(?![서도야])|린다|릴)|${W}자살\\s?(?:해(?=$|\\s|라|버|[ㄱ-ㅎ])|하세요|하셈)`), split: false },
    // ── 손가락 욕, 숫자 우회 ──
    { tier: 'normal', kind: 'orig', label: '손가락 욕',  re: /🖕/ },
    { tier: 'normal', kind: 'orig', label: '시8',        re: /(?<![가-힣\d]|\d\s)[아개]?[시씨쉬슈]\s*8(?!\s*(?:[분시월일개명번살층호강회도위점초급인권부등가편화장세만천백억조배원대차]|년(?!아)|\d|[:.,]\d))/ },
    { tier: 'normal', kind: 'orig', label: 'ㅅ8',        re: /(?<!8)[ㅅㅆ]\s*8(?!\d)/ },
    { tier: 'normal', kind: 'orig', label: 'si8',        re: /(?<![a-z0-9])s{1,2}i8(?![a-z0-9])/ },
    { tier: 'normal', kind: 'orig', label: '18욕',       re: /(?<![가-힣])아18(?![0-9가-힣%:.,])|(?<![0-9.,])18\s*(?:놈|년(?=아|놈|들)|새끼|색기|세끼|롬|럼|넘(?![어었는게고김을은기])|랄|럴)/ },   // '18년', '18년에'는 연도
    { tier: 'normal', kind: 'orig', label: '10욕',       re: /(?<![0-9.,])10\s*(?:새끼|색기|새키|[놈넘](?=$|\s|아|[ㄱ-ㅎ]))/ },
    // ── 중국어 / 일본어 ──
    { tier: 'normal', kind: 'orig', label: '중국어 욕',   re: /傻逼|傻屄|煞笔|沙比|(?<!妈)妈的|草泥马|操你|你妈逼|滚蛋|王八蛋|婊子|狗日|死妈/ },
    { tier: 'normal', kind: 'orig', label: '일본어 욕',   re: /死ね|(?<![ぁ-ん一-龥])しね(?![ぁ-ん])|くたばれ|ファック(?!ス)|ふぁっく|キチガイ|きちがい|クソ野郎|くそやろう/ },

    // ── 강력 모드(약한 욕) ──
    { tier: 'strict', kind: 'ko', label: '새끼',         re: /(?<![냄밤])(?<!(?:고양이|강아지|돼지|호랑이|사자|토끼|늑대|펭귄|곰|동물|[개소]의|[가-힣]의)\s)[새쌔섀쉐쎄]끼(?![손발줄]|[를가]?\s?(?:낳|키우|치)|\s?(?:고양이|강아지|돼지|오리|호랑이|사자|염소|사슴|토끼|여우|늑대|악어|펭귄|거북|독수리|까치|참새|물범|코끼리|원숭이|북극곰|판다|갑?오징어|물고기|캥거루|송아지|손톱|손|발)|\s?[개곰쥐양새소말](?=$|\s|[가를는들와은이]))/ },
    { tier: 'strict', kind: 'ko', label: '새끼(변형)',   re: re(`${B}(?:새키(?=$|\\s|야|들|가|네|임|는|[ㄱ-ㅎ])|[쌔섀쉐쎄]키(?=$|\\s|야|들|네|[ㄱ-ㅎ])|[새쌔섀][퀴꺄캬](?![가-힣])|색키(?!보)|샊)|(?<!개)색히(?!트)|(?<=[가-힣])새(?:키들|퀴)`), split: false },
    { tier: 'strict', kind: 'orig', label: '새끼(단독 변형)', re: /(?<![가-힣])(?:세키|쌔이|섀이|쌔기|섀기)(?![가-힣])/ },          // 낱말 단위로만 (세키네 같은 말 제외)
    { tier: 'strict', kind: 'ko', label: '새끼(자음)',   re: /ㅅㄲ|(?<![ㄱ-ㅎ])ㅅㅋ(?!ㅋ)/, split: false },
    { tier: 'strict', kind: 'ko', label: '존나/졸라',    re: re(`(?<![가-힣])(?:개|아|야|와)?존(?:나(?!무(?:$|\\s|[가를는에]))|내(?!역|용)|낸)|[쫀]나|조낸|조온나|(?<!목(?:을)?\\s)(?<!에밀\\s)${B}(?<![을를한테와과]\\s)졸(?:라(?![매맨서댔대야도봤보고달]|\\s[매맨])|나(?![가-힣]))|(?<=[가-힣])(?<![생기보의공현실잔자독상병])존나(?!무)|ㅈㄴ|(?<!ㅇ)ㅈ[나내]`), split: false },
    { tier: 'strict', kind: 'ko', label: '꺼져/닥쳐',    re: re(`${NOT_SUBJ}${W}${PRE}(?:꺼져(?=버려(?!서|요|도)|$|\\s(?!있|버)|라|진짜|제발|이|새|줘|아$|[ㄱ-ㅎ])|꺼지(?:라|셈|세요)|닥쳐(?=$|\\s|라|진짜|제발|이|새|줘|아$|[ㄱ-ㅎ])|닥치(?:고|라|셈|세요))|입\\s?닥(?=$|\\s|[쳐치])|ㄲㅈ(?!탈)|(?<![ㄱ-ㅎ])ㄷㅊ`), split: false },
    { tier: 'strict', kind: 'ko', label: '염병',    re: /(?<![전감화])염병|[옘엠]병|버러지\s?(?:같|야|새|놈|들)/, split: false },
    // 칭찬·강조로 쓰는 '미친 몰입감', '가격 미쳤다'는 통과
    { tier: 'strict', kind: 'ko', label: '미친~',        re: re(`${NOT_REACH}(?<![개거재])(?<!이(?=미친[구해한]))미친(?!다|\\s?(?:듯|${PRAISE})|\\s?것?\\s?처럼)|(?<![개거재])미쳤(?:냐|니(?!다)|나(?![가-힣])|구나|군)|ㅁㅊ`), split: false },
    // 미친 변형: 믜친 뮈친 므친 미췬 미칀 미츤 미첬 ㅁ친 미ㅊ 미치ㄴ
    { tier: 'strict', kind: 'ko', label: '미친(변형)',   re: /미[췬칀츤춴첬쳣]|[믜뮈므][친췬칀츤쳤첬]|ㅁ[친췬쳤]|[미믜뮈므]ㅊ|[미믜뮈므]치ㄴ/, split: false },
    // 무친: '나물을 무친' 같은 정상 문장이 있어서 욕이 바로 붙은 경우만
    { tier: 'strict', kind: 'ko', label: '미친(무친+욕)', re: /무친(?:놈|년|넘|새끼|새키|ㅅㄲ)/, split: false },
    { tier: 'strict', kind: 'ko', label: '등신/머저리',  re: re(`${B}등신(?!대|불|상)|머저리|또라이(?!브|벌|트|언|프|스|딩)|${B}돌아이(?![동제])|${W}싸가지(?!고)|${B}아가리(?!본)|빡[치쳐쳤친]|${W}(?:뭔|무슨|헛)?개(?:소리|같(?!이\\s?생))|${W}개\\s같은\\s?(?:놈|년|새끼|경우)|${W}(?<!#\\s)(?:나가)?죽어라(?!\\s?(?:공부|일|열심|뛰|달|하|노력|연습|안|못|고))|죽을래(?!도)|죽고\\s?싶[냐나]|죽여라`), split: false },
    { tier: 'strict', kind: 'ko', label: '비하 표현',    re: re(`${W}애자(?=$|\\s|야|새|냐|들|[ㄱ-ㅎ])|찐따|${W}메갈(?!로)|병맛충|한심충|${W}한녀(?!석)|벌레\\s?같은\\s?(?:놈|년|새끼)`), split: false },
    { tier: 'strict', kind: 'ko', label: '성적 광고',    re: re(`(?<![에서들웨])[섹쎅쎽셱][스쓰슥](?!턴|텟|톤|\\s?(?:교육|앤|리스|스캔들|피스톨))|섹파|섹ㅅ|${W}야동(?!생|의|작|네)|조건\\s?만남|원나잇|몸캠|${W}자위(?!대|권|적)|성인방(?!송)|${W}오피(?:걸|녀|방)|출장안마|룸살롱`), split: false },
    { tier: 'strict', kind: 'ko', label: '띄어 쓴 성적 단어', re: /^[섹쎅][스쓰]/ },
    { tier: 'strict', kind: 'ko', label: '성적 표현(추가)', re: re(`${W}야설(?=$|\\s|[을이])|포르노|펠라치오|${W}딜도(?=$|\\s|[를가로])|노모자료|${W}게이\\s?(?:놈|년|새끼|같)|${W}호모\\s?(?:새끼|놈)`), split: false },
    { tier: 'strict', kind: 'orig', label: 'ㅗ',        re: /(?:^|\s)ㅗ+\s*$|^\s*ㅗ+(?:\s|$)|(?<![오로고소도노조호보코초토모포쪼꼬또쏘뽀ㄱ-ㅣ])ㅗ{2,}(?![ㄱ-ㅊㅌㅍㅏ-ㅣ])/ },
    { tier: 'strict', kind: 'orig', label: '일본어 약한 욕', re: /クソ|(?<![ぁ-ん])くそ|バカ(?!ンス|ラ)|(?<![ぁ-ん])ばか(?!り)|アホ(?!ウ)|(?<![ぁ-ん])あほ|(?<![ァ-ヶ])(?:クズ|ブス|デブ)(?![ァ-ヶ])|殺す/ },
];

/* ── 영어 욕 / 로마자로 쓴 한국어 욕 ──────────────────────────────
 *  - 소문자로 바꾸고 @ $ 0 1 3 4 5 7 8 → a s o i e a s t b (leet) 로 되돌린다.   a$$ → ass, 5h1t → shit
 *  - 'f u c k', 'f.u.c.k' 처럼 한 글자씩 띄운 것은 합친다.
 *  - 'f*ck', 'f#ck', "f'ck" 처럼 글자 사이에 낀 기호는 * (아무 글자)로 본다. 'fuuuck' 같은 늘임도 잡는다.
 *  - 영어는 단어 단위로 본다(ass 는 'ass' 일 때만 — class, pass, Scunthorpe 는 안 걸린다).
 *  - 로마자 한국어는 'si bal', 'gae sae ki' 처럼 띄어 쓴 것도 이어 붙여서 본다. */
const SAFE_EN = ['mishit', 'shiitake', 'shitake', 'dyke road', 'dyke street', 'van dyke', "who're", 'shiite', 'moby-dick', 'moby dick'];
const LEET = { '@': 'a', '$': 's', '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b' };

/** 텍스트 → 영문 단어 목록 (한 글자씩 띄운 것은 합침) */
function latinTokens(text) {
    let t = norm(text);
    t = t.replace(/[\u00c0-\u024f]+/g, (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));   // é → e
    for (const w of SAFE_EN) t = t.split(w).join(' ');
    t = t.replace(/(?<=[a-z*])[#%&^~+?'’]+(?=[a-z*])/g, '*');                                      // f#ck f'ck → f*ck
    t = t.split(/\s+/).map((chunk) => (/[a-z]/.test(chunk)
        ? chunk.replace(/[@$013457]/g, (ch) => LEET[ch]).replace(/(?<=[a-z])8(?=[a-z])/g, 'b').replace(/(?<=[a-z])[!|](?=[a-z])/g, 'i')
        : chunk)).join(' ');
    const words = t.split(/[^a-z*]+/).map((w) => w.replace(/^\*+|\*+$/g, '')).filter(Boolean);
    const toks = [];
    let run = '';
    for (const w of words) {
        if (w.length === 1) { run += w; continue; }
        if (run) { toks.push(run); run = ''; }
        toks.push(w);
    }
    if (run) toks.push(run);
    return toks;
}

/** 띄어 쓴 로마자 한국어 후보("si bal", "gae sae ki"): 이웃한 두세 조각을 이어 붙인다.
 *  영어 낱말끼리 우연히 이어지는 것(jira la, csi bar)을 막으려고 조각은 4글자 이하만 보고, 욕이 끝까지 딱 맞을 때만 인정한다. */
const ROM_TAIL = /^(?:a|ya|i|ne|nom|nyeon|nyun|saekki|saeki|deul)?$/;
const NOT_FRAG = new Set(['jira', 'csi', 'bar', 'pal', 'jot', 'game', 'gas']);
function romanJoined(toks) {
    const out = [];
    const ok = (w) => w.length <= 4 && !NOT_FRAG.has(w);
    for (let i = 0; i + 1 < toks.length; i++) {
        if (!ok(toks[i])) continue;
        if (toks[i + 1].length <= 7 && !NOT_FRAG.has(toks[i + 1])) out.push(toks[i] + toks[i + 1]);
        if (i + 2 < toks.length && ok(toks[i + 1]) && ok(toks[i + 2])) out.push(toks[i] + toks[i + 1] + toks[i + 2]);
    }
    return out;
}

const lx = (w) => [...w].map((ch) => `[${ch}*]+`).join('');   // 글자 늘임 + * 허용

const LATIN_PATTERNS = [
    // ── 영어 욕 ──
    { tier: 'normal', kind: 'en',  label: '영어욕(fuck)',    re: new RegExp(lx('fuck')) },
    { tier: 'normal', kind: 'en',  label: '영어욕(fuck 변형)', re: /^(?:f+u+k+|f+u+c+[ck]*|ph+u+c+k+|f+u+q+|f+c+k+|f+v+c+[ck]*|f+u+x+)(?:s|ed|er|ers|in|ing|a)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(shit)',    re: new RegExp(`${lx('shit')}(?:s|y|ty|ting|ted|head|hole|ter|face|bag|show|storm)?$`) },
    { tier: 'normal', kind: 'en',  label: '영어욕(shit 변형)', re: /^(?:sh+[iy]+t+e*|sh+[iy]+tty)s?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(bitch)',   re: new RegExp(lx('bitch')) },
    { tier: 'normal', kind: 'en',  label: '영어욕(biatch)',  re: /^b+i+a+t*c+h+(?:es|y)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(asshole)', re: new RegExp(`^${lx('asshole')}s?$`) },
    { tier: 'normal', kind: 'en',  label: '영어욕(ass)',     re: /^a+s{2,}(?:es|hole|holes|wipe|hat|clown|face|munch|bag)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(arse)',    re: /^a+r+s+e+(?:hole|holes|s)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(dumbass)', re: /^(?:dumb|jack|fat|smart|half|lame|bad)a+s+s+$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(cunt)',    re: new RegExp(`^${lx('cunt')}(?:s|y)?$`) },
    { tier: 'normal', kind: 'en',  label: '영어욕(dick)',    re: new RegExp(`^${lx('dick')}(?:s|head|heads|face|y)?$`) },
    { tier: 'normal', kind: 'en',  label: '영어욕(cock)',    re: /^c+o+c+k+(?:s|sucker|suckers)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(pussy)',   re: /^p+u+s+s+(?:y|ies)$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(whore)',   re: new RegExp(`^${lx('whore')}s?$`) },
    { tier: 'normal', kind: 'en',  label: '영어욕(slut)',    re: /^s+l+u+t+(?:s|ty)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(bastard)', re: new RegExp(`^${lx('bastard')}s?$`) },
    { tier: 'normal', kind: 'en',  label: '영어욕(twat)',    re: /^t+w+a+t+s?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(wanker)',  re: /^w+a+n+k+(?:er|ers|ing|ed)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(bollocks)', re: /^b+o+l+l+o+c+k+s?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(douche)',  re: /^d+o+u+c+h+e+(?:bag|bags|s)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어욕(tits)',    re: /^t+i+t+s+$/ },
    { tier: 'normal', kind: 'en',  label: '영어 성적 욕',    re: /^(?:jizz|blowjobs?|handjobs?|rimjobs?|cumshots?|dildos?)$/ },
    { tier: 'normal', kind: 'en',  label: '영어 비하(retard)', re: /^r+e+t+a+r+d+(?:s|ed)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어 인종비하',   re: /^n+i+g{2,}(?:e+r+|a+)(?:s|z|h)?$/ },
    { tier: 'normal', kind: 'en',  label: '영어 인종비하(기타)', re: /^(?:ch+i+n+k+|g+o{2,}k+|k+i+k+e+|w+e+t+b+a+c+k+|b+e+a+n+e+r+)s?$/ },
    { tier: 'normal', kind: 'en',  label: '영어 성소수자비하', re: /^(?:f+a+g{2,}(?:o+t+|i+t+)|d+y+k+e|t+r+a+n+n+(?:y|ie))s?$/ },
    { tier: 'normal', kind: 'en',  label: '영어 줄임욕',     re: /^(?:stfu|gtfo|kys)$/ },
    { tier: 'normal', kind: 'phrase', label: '영어 협박',    re: /\b(?:kill (?:your|ur|yo)self|go (?:die|to hell)|die in a fire|son of a (?:bitch|whore))\b/ },
    { tier: 'strict', kind: 'en',  label: '영어 약한 욕',    re: /^(?:wtf|damn|dammit|goddamn(?:it)?|crap|crappy|piss|pissed|jerkoff)$/ },
    { tier: 'strict', kind: 'en',  label: '영어 비하',       re: /^(?:idiot|idiots|moron|morons|stupid|negro)$/ },
    { tier: 'strict', kind: 'en',  label: '영어 성적 단어',  re: /^(?:sex|gaysex|gayporn|pornhub|xvideos|porn|hentai|cumming|boobs?|horny|masturbat\w*)$/ },
    { tier: 'strict', kind: 'phrase', label: '영어 약한 협박', re: /\b(?:shut (?:the )?(?:fuck )?up|screw you|piss off)\b/ },
    // ── 로마자로 쓴 한국어 욕 (sibal, byungshin, gaesaeki …) ──
    { tier: 'normal', kind: 'rom', label: '로마자 시발',     re: /^(?:s+h?y?i+|x+i+)(?:[bp]+(?:a+|eo)l+|b+a+r+$)/ },     // sibal ssibal shibal sipal sibar xibal
    { tier: 'normal', kind: 'rom', label: '로마자 씨바',     re: /^s{2,}h?y?i+b+a+$/ },                     // ssiba (shiba 견종은 제외)
    { tier: 'normal', kind: 'rom', label: '로마자 병신',     re: /^b+(?:y?u|y?eo|y?o|eu|i)ng+s+h?i+n/ },    // byungshin byeongsin beungsin
    { tier: 'normal', kind: 'rom', label: '로마자 지랄',     re: /^j+i+[lr]+(?:a+|eo)l+/ },                 // jiral jilal
    { tier: 'normal', kind: 'rom', label: '로마자 개새끼',   re: /^g+a?e+s+(?:a?e|a)+[kg]+i+/ },            // gaesaeki gaesekki gaesaekki
    { tier: 'normal', kind: 'rom', label: '로마자 쌔끼',     re: /^s{2,}a?e+[kg]+i+/ },                     // ssaekki
    { tier: 'normal', kind: 'rom', label: '로마자 쌍욕',     re: /^s{2,}ang+(?:nyeon|nyun|nom|nyen)/ },     // ssangnyeon ssangnom
    { tier: 'normal', kind: 'rom', label: '로마자 씹~욕',    re: /^s{2,}h?i+[bp]+(?:sae|nyeon|nyun|nom|new|jang|ttang|ddeok|tteok|ttak|ddak|mul)/ },
    { tier: 'normal', kind: 'rom', label: '로마자 미친~욕',  re: /^michi+n+(?:nom|nyeon|nyun|saekki|saeki|gae)/ },
    { tier: 'normal', kind: 'rom', label: '로마자 패드립',   re: /^(?:n(?:eo|eu)g(?:eu)?m+a+|(?:ni|ne)a+e+m+i+)$/ }, // neogeumma niaemi
    { tier: 'normal', kind: 'rom', label: '로마자 엿먹어',   re: /^yeo+t+meo+g/ },
    { tier: 'normal', kind: 'rom', label: '로마자 좆',       re: /^(?:jot+(?:ga|kka|ne(?:ba)?)|jo+t+(?:kka|ga))$/ },
    { tier: 'normal', kind: 'rom', label: '중국어 병음 욕',  re: /^(?:nmsl|wdnmd|caonima|shabi|tamade|cnmb)$/ },
    { tier: 'strict', kind: 'rom', label: '중국어 병음(약)', re: /^(?:cnm|nmd|tmd|mdzz)$/ },
    { tier: 'strict', kind: 'rom', label: '로마자 존나',     re: /^(?:joh?n{2,}a+|jo+t+n+a+)$/ },           // jonna jotna
    { tier: 'strict', kind: 'rom', label: '로마자 미친',     re: /^m+i+ch+i+n+$/ },
    { tier: 'strict', kind: 'rom', label: '로마자 꺼져/닥쳐', re: /^(?:(?:kk|gg)eo+j+yeo|dak+ch(?:yeo|i))/ },
    { tier: 'strict', kind: 'rom', label: '로마자 성적 단어', re: /^(?:yadong$|poreuno|sek+s(?:eu)?$)/ },
    { tier: 'strict', kind: 'rom', label: '로마자 새끼',     re: /^(?:s+a?e+[kg]+i+|saekk?i)$/ },
];

/**
 * 욕설 여부. 걸리면 이유 문자열, 아니면 null.
 * @param {string} text
 * @param {{strict?: boolean}} [opts]  strict=false 면 느슨한 모드(약한 욕 제외). 기본은 true.
 */
function detect(text, opts = {}) {
    const strict = opts.strict !== false;
    const orig = norm(text);
    const prep = dropMash(koPrep(text));
    const words = koWords(prep);
    const restored = koRestored(words);
    const joined = koJoined(koLoose(prep));
    if (restored) joined.push(...koJoined(restored));
    for (const p of PATTERNS) {
        if (p.tier === 'strict' && !strict) continue;
        let hit;
        if (p.kind === 'orig') hit = p.re.test(orig);
        else if (p.kind === 'gap') hit = joined.some((j) => p.re.test(j.text));
        else {
            hit = p.re.test(words) || (restored !== null && p.re.test(restored))
                || (p.split !== false && joined.some((j) => matchJoined(p.re, j)));
        }
        if (hit) return `욕설 감지(${p.label})`;
    }
    const toks = latinTokens(text);
    if (toks.length) {
        const pairs = romanJoined(toks);
        const phrase = toks.join(' ');
        const letters = (m) => m[0].replace(/\*/g, '').length;          // 별표만 늘어선 것(****)은 욕으로 보지 않는다
        for (const p of LATIN_PATTERNS) {
            if (p.tier === 'strict' && !strict) continue;
            let hit;
            if (p.kind === 'phrase') hit = p.re.test(phrase);
            else {
                hit = toks.some((w) => { const m = p.re.exec(w); return m && letters(m) >= 2; });
                if (!hit && p.kind === 'rom') {
                    hit = pairs.some((w) => { const m = p.re.exec(w); return m && ROM_TAIL.test(w.slice(m[0].length)); });
                }
            }
            if (hit) return `욕설 감지(${p.label})`;
        }
    }
    return null;
}


/* ════════════════════════════════════════════════════════════════
 *  봇 연동용 도우미 — 봇이 채팅·콘솔에 욕설을 절대 되풀이해서 말하지 않게 한다
 * ════════════════════════════════════════════════════════════════ */

const PUBLIC_REASON = '부적절한 표현';
const MASKED_NAME   = '(부적절한 닉네임)';

/** 욕설이면 true (예외가 나도 false) */
function isProfane(text, opts) {
    try { return !!detect(text, opts); } catch { return false; }
}

/** 사용자에게 보여 줄 사유로 바꾼다: 욕설 종류·금지어 원문을 숨긴다 */
function publicReason(reason) {
    if (!reason) return reason;
    return /^욕설 감지\(|^금지어 포함/.test(String(reason)) ? PUBLIC_REASON : reason;
}

/** 닉네임에 욕설이 있으면 가려서 돌려준다 (채팅에 보여 줄 때 사용)
 *  가리는 것은 보이는 쪽이라 항상 강력 모드로 본다 — 조금 넓게 가려도 손해가 없고, 욕설이 새는 것이 더 나쁘다. */
function safeName(name, opts = { strict: true }) {
    const n = String(name ?? '');
    // 링크가 들어간 닉네임(https 없는 abc.com 포함)도 욕설처럼 아예 보여 주지 않는다 — 닉네임 광고 방지
    if ((opts.hasLink || hasLink)(n)) return MASKED_NAME;
    return isProfane(n, opts) ? MASKED_NAME : n;
}

module.exports = { detect, skeleton, norm, latinTokens, isProfane, publicReason, safeName, hasLink, PUBLIC_REASON, MASKED_NAME };
