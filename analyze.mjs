import fs from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: node analyze.mjs results/final_1.json [...]');
  process.exit(1);
}

const specOf = (p) => 'v' + /Версия\s+([\d.]+)/.exec(p.raw)[1];
const splitOf = (d) => (/\[heldout\]/.test(d) ? 'heldout' : 'train');

const agg = {}; // spec -> {train:{p,t}, heldout:{p,t}} по всем прогонам
const perRun = [];

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8')).results;
  const prompts = data.prompts.map(specOf);
  const run = {};
  for (const r of data.results) {
    const spec = prompts[r.promptIdx];
    const split = splitOf(r.testCase.description || '');
    run[spec] ??= { train: { p: 0, t: 0 }, heldout: { p: 0, t: 0 }, fail: [] };
    run[spec][split].t++;
    if (r.success) run[spec][split].p++;
    else run[spec].fail.push(`${split}:${(r.testCase.description || '').replace(/^\[\w+\]\s*/, '')}`);
  }
  perRun.push(run);
  for (const [spec, v] of Object.entries(run)) {
    agg[spec] ??= { train: { p: 0, t: 0 }, heldout: { p: 0, t: 0 } };
    for (const s of ['train', 'heldout']) {
      agg[spec][s].p += v[s].p;
      agg[spec][s].t += v[s].t;
    }
  }
}

const pct = (p, t) => (t ? ((p / t) * 100).toFixed(1) : '-') + '%';
const specs = Object.keys(agg).sort();

console.log(`\n=== ПО ПРОГОНАМ (train / heldout) ===`);
perRun.forEach((run, i) => {
  console.log(`прогон ${i + 1}: ` + specs.map((s) => `${s} train ${pct(run[s].train.p, run[s].train.t)} heldout ${pct(run[s].heldout.p, run[s].heldout.t)}`).join('   |   '));
});

console.log(`\n=== СУММА (${files.length} прогон(а)) ===`);
for (const s of specs) {
  console.log(`${s.padEnd(5)} train ${pct(agg[s].train.p, agg[s].train.t).padStart(6)} (${agg[s].train.p}/${agg[s].train.t})   heldout ${pct(agg[s].heldout.p, agg[s].heldout.t).padStart(6)} (${agg[s].heldout.p}/${agg[s].heldout.t})`);
}

console.log(`\n=== ПРОВАЛЫ v9.2 по прогонам ===`);
perRun.forEach((run, i) => {
  const f = run['v9.2']?.fail || [];
  console.log(`прогон ${i + 1}: ${f.length} провалов`);
  f.forEach((x) => console.log('   - ' + x));
});

// критерий из CRITERIA.md
if (agg['v9.2'] && agg['v8.9']) {
  const H = (s) => agg[s].heldout.p / agg[s].heldout.t;
  const heldWins = perRun.filter((r) => r['v9.2'].heldout.p >= r['v8.9'].heldout.p).length;
  const trainSafe = perRun.filter((r) => r['v9.2'].train.p >= r['v8.9'].train.p - 2).length;
  console.log('\n=== КРИТЕРИЙ ===');
  console.log(`1. абсолют heldout v9.2 ≥ 80%: ${pct(agg['v9.2'].heldout.p, agg['v9.2'].heldout.t)} → ${H('v9.2') >= 0.8 ? 'ДА' : 'НЕТ'}`);
  console.log(`2. v9.2 ≥ v8.9 на heldout: ${heldWins}/${perRun.length} прогонов → ${heldWins === perRun.length ? 'ДА' : 'НЕТ'}`);
  console.log(`3. нет регрессии на train >2 тестов: ${trainSafe}/${perRun.length} прогонов → ${trainSafe === perRun.length ? 'ДА' : 'НЕТ'}`);
}
