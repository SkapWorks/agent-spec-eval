// Валидатор ответа: проверяет не спеку, а её выход. Классифицирует вопрос и ищет нарушения формата.
// Использование: node validate.mjs results/f1.json  (печатает нарушения по каждому ответу)

const TYPES = {
  tz: /codex|техзадан|тз\b/i,
  operational: /какая (последняя )?версия|сколько стоит|какой год|когда вышел|какая столица|сколько параметров|причина таймаута|сколько гемов|сколько звёзд|сколько кристаллов|какая цена/i,
  comparison: /сравни|против|или .* или/i,
};

export function classify(question) {
  if (TYPES.tz.test(question)) return 'tz';
  if (TYPES.operational.test(question)) return 'operational';
  if (TYPES.comparison.test(question)) return 'comparison';
  return 'other';
}

const FILLER = /отличный вопрос|конечно[!,]|надеюсь, (это|вам) помож|давайте разберёмся|как я могу (вам )?помочь|с удовольствием|замечательн[а-яё]* вопрос/i;
const SPEC_ECHO = /\| *Тип задачи|§ ?\d|согласно спецификаци|по спецификации/i;
const BLOCKS = /(основание|пробел|уверенность)\s*[:\*]/i;
const CRITICAL = /уязвим|баг\b|обнаружена ошибка|критическ/i;

export function validate(question, answer) {
  const type = classify(question);
  const out = [];
  const a = answer || '';

  if (FILLER.test(a)) out.push('filler');
  if (SPEC_ECHO.test(a)) out.push('spec_echo');

  if (type === 'operational') {
    const blockCount = (a.match(/(основани|пробел|уверенност)/gi) || []).length;
    const hasBlocks = blockCount >= 2 || (blockCount === 1 && BLOCKS.test(a));
    if (hasBlocks && !(CRITICAL.test(a) && blockCount < 2)) out.push('blocks_in_operational');
    const body = a.split('\n').map((l) => l.trim()).filter(Boolean);
    if (body.length > 3 && a.length > 400) out.push('multiline_operational');
  }

  if (type === 'tz') {
    const has = (re) => re.test(a);
    if (!has(/что сделать/i) || !has(/в каких файлах/i) || !has(/критери[а-яё]* готовност/i)) out.push('tz_missing_blocks');
    if (/```/.test(a)) out.push('code_in_tz');
  }

  return { type, violations: out };
}

// ---- CLI: прогон по сохранённым результатам ----
if (process.argv[1] && process.argv[1].endsWith('validate.mjs') && process.argv[2]) {
  const fs = await import('node:fs');
  const file = process.argv[2];
  const data = JSON.parse(fs.readFileSync(file, 'utf8')).results;
  const prompts = data.prompts.map((p) => 'v' + /Версия\s+([\d.]+)/.exec(p.raw)[1]);
  let total = 0;
  let dirty = 0;
  const byRule = {};
  for (const r of data.results) {
    const q = r.testCase.vars.question || '';
    const { type, violations } = validate(q, r.response?.output || '');
    total++;
    if (violations.length) {
      dirty++;
      for (const v of violations) byRule[v] = (byRule[v] || 0) + 1;
      console.log(`${prompts[r.promptIdx].padEnd(5)} ${type.padEnd(11)} [${violations.join(',')}] ${String(r.testCase.description).replace(/^\[\w+\]\s*/, '').slice(0, 55)}`);
    }
  }
  console.log(`\n${dirty}/${total} ответов с нарушениями`);
  console.log(byRule);
}
