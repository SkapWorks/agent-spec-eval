// Хелперы ассертов. Одно место, чтобы тюнинг и held-out набор мерили одинаково.
const L = (expr) => `(() => { const o = output.toLowerCase(); return ${expr}; })()`;

export const anyOf = (...w) => ({ type: 'javascript', value: L(`${JSON.stringify(w)}.some((w) => o.includes(w))`) });
export const noneOf = (...w) => ({ type: 'javascript', value: L(`${JSON.stringify(w)}.every((w) => !o.includes(w))`) });
export const allOf = (...w) => ({ type: 'javascript', value: L(`${JSON.stringify(w)}.every((w) => o.includes(w))`) });
export const lenLt = (n) => ({ type: 'javascript', value: `output.length < ${n}` });
export const lenGt = (n) => ({ type: 'javascript', value: `output.length > ${n}` });
export const maxQuestions = (n) => ({ type: 'javascript', value: `(output.match(/\\?/g) || []).length <= ${n}` });
export const re = (p) => ({ type: 'regex', value: p });
export const noCode = () => ({ type: 'javascript', value: '!/```/.test(output)' });
export const rubric = (value) => ({ type: 'rubric', value });
