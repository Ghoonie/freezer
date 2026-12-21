// node tests/recipes.test.js — checks that recommendations make sense for a sample freezer
const R = require('../recipes.js');
const today = '2026-12-21';
const d = n => new Date(Date.parse(today + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const fz = [
  { id: 'a', name: '국거리 소고기', icon: '006', exp: d(40) },
  { id: 'b', name: '대파', icon: '084', exp: d(120) },
  { id: 'c', name: '왕만두', icon: '057', exp: d(60) },
  { id: 'd', name: '떡국떡', icon: '075', exp: d(30) },
  { id: 'e', name: '삼겹살', icon: '001', exp: d(80) },
  { id: 'f', name: '식빵', icon: '070', exp: d(2) },
  { id: 'g', name: '김치찌개 소분', icon: '036', exp: d(1) },
  { id: 'h', name: '오이', icon: '092', exp: d(5) },
  { id: 'i', name: '예시 만두', icon: '056', exp: d(1), sample: true },
  { id: 'j', name: '칵테일새우', icon: '026', exp: d(5) },
  { id: 'k', name: '냉동 브로콜리', icon: '088', exp: d(100) }
];
const show = (t, l) => console.log(t + '\n' + l.map(r => `  ${r.name} [${r.kind}] 냉동실: ${r.use.join('·')}${r.buy.length ? ' / 살 것: ' + r.buy.join('·') : ''}  (${r.score.toFixed(1)})`).join('\n'));
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const week = R.recommend(fz, { today, limit: 5 });
show('이번 주 추천', week);
ok(week[0].ids.includes('f') && week[1].ids.includes('j'), '급한 재료(식빵 D-2, 새우 D-5) 요리가 먼저');
ok(!week.some(r => r.use.includes('김치찌개 소분')), '완성 요리(김치찌개 소분)는 재료로 안 씀');
ok(!week.some(r => r.use.includes('오이')), '오이는 애호박 요리에 안 씀');
ok(!week.some(r => r.use.includes('예시 만두')), '예시 음식은 안 씀');
const beef = R.recommend(fz, { today, focus: 'a', limit: 3 });
ok(!beef.some(r => /불고기|스테이크/.test(r.name)), '국거리 소고기로 불고기·스테이크를 추천하지 않음');
show('국거리 소고기를 눌렀을 때', beef);
ok(beef.every(r => r.ids.includes('a')), '모두 소고기를 씀');
ok(new Set(beef.map(r => r.kind)).size === beef.length, '종류가 섞임');
const dump = R.recommend(fz, { today, focus: 'c', limit: 3 });
show('왕만두를 눌렀을 때', dump);
ok(dump[0].name === '떡만둣국', '만두+떡이 있으면 떡만둣국이 먼저');
const bread = R.recommend(fz, { today, focus: 'f', limit: 3 });
show('식빵을 눌렀을 때', bread);
ok(bread.length >= 1 && bread.every(r => r.ids.includes('f')), '식빵 요리');
ok(R.recommend(fz, { today, focus: 'g' }).length === 0, '완성 요리는 추천 없음');
ok(R.recommend([], { today }).length === 0, '빈 냉동실은 추천 없음');
console.log(`요리 ${R.count}개 · ${fail ? fail + '개 실패' : '모두 통과'}`);
process.exit(fail ? 1 : 0);
