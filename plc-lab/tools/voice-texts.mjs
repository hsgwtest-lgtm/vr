// 案内の声で読む文を、すべて集めて JSON で出す（build-voice.py が使う）
import { readFileSync } from 'fs';
import { LESSONS } from '../js/lessons.js';

const T = new Set(), add = (s) => { if (s) T.add(s); };
for (const L of LESSONS) { for (const s of L.steps) { add(s.say); add(s.do); } add(L.end); }
/* 困ったときの一言：hint の行と、HINT({...}) の中の文 */
const src = readFileSync(new URL('../js/lessons.js', import.meta.url), 'utf8');
for (const m of src.matchAll(/hint: (?:HINT\(\{([\s\S]*?)\}\)|([\s\S]*?)) \},?\n/g)) for (const q of (m[1] || m[2]).matchAll(/'([^'\n]*[ぁ-んァ-ヶ][^'\n]*)'/g)) add(q[1]);
for (const m of src.matchAll(/const HINT[^\n]*/g)) for (const q of m[0].matchAll(/'([^'\n]*[ぁ-ん][^'\n]*)'/g)) add(q[1]);
const lad = readFileSync(new URL('../js/ladder.js', import.meta.url), 'utf8'); for (const q of lad.matchAll(/this\.msg = '([^']+)'/g)) add(q[1]);
/* 画面の側で話す文 */
const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'); for (const m of main.matchAll(/speak\(([^\n;]*?)\)(?:;| \})/g)) for (const q of m[1].matchAll(/'([^']+)'/g)) add(q[1]);
export const texts = [...T];
if (process.argv[1]?.endsWith('voice-texts.mjs')) console.log(JSON.stringify(texts, null, 1));
