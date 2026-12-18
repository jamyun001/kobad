#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { detect } = require('..');

const HELP = `사용법:
  kobad                 대화형 검사 (끝내기: exit)
  kobad "검사할 문장"     한 문장 검사
  kobad -f chat.txt     파일을 줄마다 검사
옵션:
  -l, --loose   느슨한 모드 (약한 욕 통과)
  -h, --help    도움말`;

function runCli(argv) {
    let strict = true, file = null;
    const words = [];
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--') { words.push(...argv.slice(i + 1)); break; }
        if (a === '-h' || a === '--help') { console.log(HELP); return; }
        if (a === '-l' || a === '--loose') strict = false;
        else if (a === '-f' || a === '--file') {
            file = argv[++i];
            if (!file) { console.error('-f 뒤에 파일 이름을 적어 주세요.'); process.exitCode = 2; return; }
        } else words.push(a);
    }

    const color = process.stdout.isTTY && !process.env.NO_COLOR;
    const paint = (n, s) => (color ? `\x1b[${n}m${s}\x1b[0m` : s);
    const verdict = (text) => {
        const reason = detect(text, { strict });
        return reason ? paint(31, `막힘  ${reason}`) : paint(32, '통과');
    };
    const checkLines = (body) => {
        const lines = body.replace(/^\ufeff/, '').split(/\r?\n/);
        if (lines[lines.length - 1] === '') lines.pop();
        let bad = 0;
        lines.forEach((line, i) => {
            const reason = detect(line, { strict });
            if (reason) { bad++; console.log(`${i + 1}: ${paint(31, reason)}  ${line}`); }
        });
        console.log(`총 ${lines.length}줄 중 ${bad}줄 걸림`);
        process.exitCode = bad ? 1 : 0;
    };

    if (file || (!words.length && !process.stdin.isTTY)) {
        let body;
        try { body = fs.readFileSync(file || 0, 'utf8'); }
        catch (e) { console.error(`파일을 읽을 수 없습니다: ${file || '표준 입력'} (${e.code || e.message})`); process.exitCode = 2; return; }
        checkLines(body);
    } else if (words.length) {
        const text = words.join(' ');
        console.log(verdict(text));
        process.exitCode = detect(text, { strict }) ? 1 : 0;
    } else {
        const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout, prompt: '> ' });
        console.log(`욕설 검사 (${strict ? '강력' : '느슨한'} 모드) — 문장을 치고 Enter, 끝내려면 exit`);
        rl.prompt();
        rl.on('line', (line) => {
            const t = line.trim();
            if (t === 'exit' || t === 'quit') { rl.close(); return; }
            if (t) console.log(verdict(t));
            rl.prompt();
        });
    }
}

runCli(process.argv.slice(2));
