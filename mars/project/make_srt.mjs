import { WORDS, CHUNKS } from './data.js';
const ts = s => { const ms = Math.round(s * 1000), h = String(Math.floor(ms / 3600000)).padStart(2, '0'), m = String(Math.floor(ms / 60000) % 60).padStart(2, '0'), sec = String(Math.floor(ms / 1000) % 60).padStart(2, '0'); return `${h}:${m}:${sec},${String(ms % 1000).padStart(3, '0')}`; };
const clean = w => w.replace(/["“”]/g, '').toUpperCase();
let out = '', bad = 0;
CHUNKS.forEach(([a, b, idx], i) => {
  const text = idx.map(j => clean(WORDS[j][2])).join(' ');
  const end = Math.min(b + 0.25, i + 1 < CHUNKS.length ? CHUNKS[i + 1][0] : b + 0.4);
  if (/["“”]/.test(text)) bad++;
  out += `${i + 1}\n${ts(a)} --> ${ts(Math.max(end, a + 0.2))}\n${text}\n\n`;
});
import fs from 'fs'; fs.writeFileSync('Mars_Tornado_Final.srt', out);
// raw scan of every word token the engine can display (before cleaning)
let raw = 0; WORDS.forEach(w => { if (/["“”]/.test(w[2])) raw++; });
console.log(JSON.stringify({ chunks: CHUNKS.length, words: WORDS.length, quote_chars_in_displayed_text: bad, quote_chars_in_raw_word_tokens: raw }));
