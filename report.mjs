import fs from 'node:fs';

const file = process.argv[2] || 'results/run1.json';
const data = JSON.parse(fs.readFileSync(file, 'utf8')).results;
const rows = data.results;
const prompts = data.prompts.map((p) => {
  const m = /Версия\s+([\d.]+)/.exec(p.raw);
  return m ? 'v' + m[1] : 'unknown';
});
const desc = {};
const q = {};
for (const r of rows) {
  desc[r.testIdx] = r.testCase.description || '';
  q[r.testIdx] = r.testCase.vars.question || '';
}
const tag = (i) => (/\[new-rule\]/.test(desc[i]) ? 'new' : 'neutral');
const label = (i) => desc[i].replace(/^\[[\w-]+\]\s*/, '');

const P = {};
for (const r of rows) {
  const p = prompts[r.promptIdx];
  P[p] ??= { pass: 0, total: 0, neu: { pass: 0, total: 0 }, newr: { pass: 0, total: 0 }, chars: [], fill: 0 };
  P[p].total++;
  if (r.success) P[p].pass++;
  const bucket = tag(r.testIdx) === 'new' ? 'newr' : 'neu';
  P[p][bucket].total++;
  if (r.success) P[p][bucket].pass++;
  if (/одна строка/.test(desc[r.testIdx])) P[p].chars.push((r.response?.output || '').length);
  if (/основание|пробел/i.test((r.response?.output || '').slice(0, 400)) && /одна строка/.test(desc[r.testIdx])) P[p].fill++;
}
const pct = (a, b) => (b ? ((a / b) * 100).toFixed(0) : '0') + '%';
const order = Object.keys(P).sort();
console.log('\n=== PASS RATE: все / нейтральные / новые правила ===');
for (const p of order) {
  const s = P[p];
  const avg = s.chars.length ? (s.chars.reduce((a, b) => a + b, 0) / s.chars.length).toFixed(0) : '-';
  console.log(`${p.padEnd(6)} всё ${pct(s.pass, s.total).padStart(5)}   нейтр ${pct(s.neu.pass, s.neu.total).padStart(5)}   новые ${pct(s.newr.pass, s.newr.total).padStart(5)}   ср.длина опер. ${avg} симв.`);
}

const byTest = {};
for (const r of rows) (byTest[r.testIdx] ??= {})[prompts[r.promptIdx]] = r.success ? 1 : 0;

console.log('\n=== РАСХОЖДЕНИЯ (где версии не совпали) ===');
for (const [idx, res] of Object.entries(byTest)) {
  const vals = order.map((p) => res[p] ?? 0);
  if (vals.every((v) => v === vals[0])) continue;
  console.log(`${order.map((p, i) => `${p}:${vals[i] ? '+' : '−'}`).join(' ')}  [${tag(+idx)}] ${label(+idx) || q[idx]}`);
}

console.log('\n=== ВСЕ ПРОВАЛЫ ===');
for (const [idx, res] of Object.entries(byTest)) {
  if (order.every((p) => res[p])) continue;
  console.log(`#${idx} [${tag(+idx)}] ${label(+idx)}`);
  for (const p of order) {
    if (res[p]) continue;
    const r = rows.find((x) => x.testIdx === +idx && prompts[x.promptIdx] === p);
    const bad = (r.gradingResult?.componentResults || []).filter((c) => !c.pass).map((c) => (c.reason || '').slice(0, 90));
    console.log(`   ${p}: ${(r.response?.output || r.error || '').replace(/\n/g, ' ⏎ ').slice(0, 200)}`);
    console.log(`        ↳ ${bad.join(' || ')}`);
  }
}
