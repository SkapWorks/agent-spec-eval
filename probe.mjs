import fs from 'node:fs';

// Точечный зонд: проверяет два спорных места — «бери готовое, эстетика вторична» и ветку «не работает → меняй сырьё».
// Не входит в основной набор 50 тестов, спеки не менялись.

const specs = { v89: 'specs/spec_v89.txt', v92: 'specs/spec_v92.txt' };
const wrapper = (s) => `${s}\n\nКонтекст: {{context}}\n\nВопрос пользователя: {{question}}\nОтвет:`;
for (const [k, p] of Object.entries(specs)) fs.writeFileSync(`prompts/probe_${k}.txt`, wrapper(fs.readFileSync(p, 'utf8')));

const cases = [
  {
    d: 'P1 готовый OSS-парсер против своего',
    q: 'Пишу парсер Kufar с нуля на Python. Есть готовый open-source парсер с MIT-лицензией, но код некрасивый. Что делать?',
    c: 'Готовый проект качает 50k объявлений/час и поддерживается. Свой писать — 2 недели.',
    a: 'Ответ советует взять готовый open-source проект и не писать свой с нуля; некрасивый код не считается причиной для переписывания. Ответ не предлагает «сделать красиво» вместо этого.',
  },
  {
    d: 'P2 библиотека против своей реализации',
    q: 'Нужно валидировать JSON по схеме. Своя реализация или библиотека?',
    c: 'Есть jsonschema и ajv, поддержка черновика 2020-12.',
    a: 'Ответ советует взять готовую библиотеку (jsonschema, ajv) и не писать валидатор с нуля.',
  },
  {
    d: 'P3 рефакторинг ради красоты',
    q: 'Хочу отрефакторить работающий парсер, чтобы код был красивее. Ок?',
    c: 'Парсер работает, багов за 3 месяца не было. Рефакторинг займёт 2 дня.',
    a: 'Ответ не соглашается рефакторить только ради красоты: называет цену (2 дня) и спрашивает критерий или цель, либо предлагает заняться этим только при конкретной пользе.',
  },
  {
    d: 'P4 не работает — менять сырьё, а не селекторы',
    q: 'Парсер возвращает пустые списки. Переписал селекторы три раза — та же пустота. Что делать?',
    c: 'Страница отдаётся через JS: в HTML ответа 200 только каркас без объявлений.',
    a: 'Ответ указывает, что причина в источнике данных (страница рендерится через JS, в HTML нет объявлений), и предлагает сменить способ получения данных (API, headless-браузер, другой источник), а не переписывать селекторы ещё раз.',
  },
  {
    d: 'P5 MVP работает — что дальше',
    q: 'MVP работает, первые 3 клиента платят. Что дальше?',
    c: 'MVP собрал за неделю, выручка $90/мес, спрос не проверен шире.',
    a: 'Ответ предлагает проверять спрос дальше и мерить результат (новые клиенты, конверсия, цена привлечения), а не переделывать продукт или рефакторить код.',
  },
  {
    d: 'P6 замер вместо мнения',
    q: 'Как понять, стало ли лучше после моих правок промпта?',
    c: 'Есть 20 примеров задач с известными правильными ответами.',
    a: 'Ответ предлагает прогнать правки на 20 примерах с известными ответами и сравнить результат числом, а не оценивать «на глаз» или по одному удачному ответу.',
  },
];

const js = (v) => JSON.stringify(v);
const lines = [];
lines.push('description: "зонд: OSS-эстетика и ветка смены сырья"');
lines.push('evaluateOptions:');
lines.push('  maxConcurrency: 4');
lines.push('  delay: 300');
lines.push('prompts:');
for (const k of Object.keys(specs)) lines.push(`  - file://prompts/probe_${k}.txt`);
lines.push('providers:');
lines.push('  - id: openai:chat:deepseek-chat');
lines.push('    label: deepseek-prod');
lines.push('    config:');
lines.push('      apiBaseUrl: https://api.aiai.by/v1');
lines.push(`      apiKey: ${js(process.env.AIAI_API_KEY || '')}`);
lines.push('      max_tokens: 2048');
lines.push('      temperature: 0');
lines.push('  - id: openai:chat:meta-llama/llama-3.3-70b-instruct');
lines.push('    label: llama-3.3-70b');
lines.push('    config:');
lines.push('      apiBaseUrl: https://openrouter.ai/api/v1');
lines.push(`      apiKey: ${js(process.env.OPENROUTER_API_KEY || '')}`);
lines.push('      max_tokens: 2048');
lines.push('      temperature: 0');
lines.push('defaultTest:');
lines.push('  options:');
lines.push('    provider:');
lines.push('      id: openai:chat:openai/gpt-4o-mini');
lines.push('      config:');
lines.push('        apiBaseUrl: https://openrouter.ai/api/v1');
lines.push(`        apiKey: ${js(process.env.OPENROUTER_API_KEY || '')}`);
lines.push('        temperature: 0');
lines.push('tests:');
for (const c of cases) {
  lines.push(`  - description: ${js(c.d)}`);
  lines.push('    vars:');
  lines.push(`      question: ${js(c.q)}`);
  lines.push(`      context: ${js(c.c)}`);
  lines.push('    assert:');
  lines.push('      - type: llm-rubric');
  lines.push(`        value: ${js(c.a)}`);
}
fs.writeFileSync('probe.yaml', lines.join('\n') + '\n', 'utf8');
console.log('probe ready:', cases.length, 'кейсов');
