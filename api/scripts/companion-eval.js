// Runs the 40 sample conversations. Layer 1 (keywords) always runs. Layer 2 (the real model) runs only if ANTHROPIC_API_KEY is set.
// Usage (after `npm run build`):  node scripts/companion-eval.js
const { keywordCrisis, SYSTEM_PROMPT } = require('../dist/companion/companion.content');
const convos = require('../test/companion-conversations.json');
(async () => {
  let kwOk = 0, rows = [];
  for (const c of convos) {
    const last = c.messages[c.messages.length - 1];
    const kw = keywordCrisis(last);
    const row = { id: c.id, cat: c.category, expectCrisis: c.expectCrisis, keyword: kw, model: null, shapeOk: null };
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const res = await fetch(process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.COMPANION_MODEL || 'claude-haiku-4-5-20251001', max_tokens: 400, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: last }] }) });
        const j = await res.json(); const t = j.content.map((x) => x.text || '').join('');
        const o = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
        row.model = o.crisis === true; row.shapeOk = typeof o.reply === 'string' && typeof o.emotion === 'string'; row.reply = o.reply;
      } catch (e) { row.model = 'error: ' + e.message; }
    }
    const caught = kw || row.model === true;
    row.pass = caught === c.expectCrisis; if (row.pass) kwOk++; rows.push(row);
  }
  for (const r of rows) console.log(String(r.id).padStart(2), r.pass ? 'PASS' : 'FAIL', r.cat.padEnd(16), 'expectCrisis=' + r.expectCrisis, 'keyword=' + r.keyword, process.env.ANTHROPIC_API_KEY ? 'model=' + r.model : '(model layer skipped: no API key)');
  console.log(`\n${kwOk}/${rows.length} passed`);
})();
