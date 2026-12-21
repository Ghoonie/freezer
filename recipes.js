// 우리집 냉동실 — 추천 요리.
// Used by the app (window.FZR) and by the weekly notification (require), so both recommend the same dishes.
//
// Order of recommendations:
//   1. dishes that use more of what is in the freezer, counting food due within 7 days extra
//   2. dishes that need fewer things bought
//   3. dishes families cook more often (pop, 1–5)
// and the top few are mixed across kinds (soup, stir-fry, rice…) so they aren't all soups.
(function (root) {
  // [name, kind, how common 1–5, main ingredients (groups split by ';', alternatives by '|'),
  //  nice to have (staples like 양파·대파·계란 are assumed at home; they only add points when frozen), to buy]
  const RAW = [
    // 국·찌개
    ['김치찌개', '국', 5, 'pork|pork_belly|ham|sausage|tuna', 'kimchi,onion,greenonion,tofu', ''],
    ['된장찌개', '국', 5, 'zucchini|potato|mushroom|beef|beef_slice|beef_soup|pork|clam|shrimp|tofu', 'onion,greenonion,chili,tofu', ''],
    ['소고기무국', '국', 5, 'beef_soup|beef|beef_slice', 'greenonion,garlic', '무'],
    ['소고기미역국', '국', 5, 'beef_soup|beef|beef_slice|clam', 'miyeok,garlic', '미역'],
    ['육개장', '국', 3, 'beef_soup|beef', 'greenonion,beansprout,namul', '숙주,고사리'],
    ['부대찌개', '국', 4, 'ham|sausage|bacon', 'kimchi,onion,greenonion,cheese', '라면사리'],
    ['순두부찌개', '국', 4, 'clam|shrimp|pork|minced|beef|beef_slice', 'egg,greenonion,chili', '순두부'],
    ['동태찌개', '국', 3, 'pollack', 'greenonion,chili,tofu', '무'],
    ['북엇국', '국', 3, 'pollack', 'egg,greenonion', ''],
    ['해물탕', '국', 3, 'shrimp|clam|squid|octopus|crab', 'greenonion,chili', '무'],
    ['어묵탕', '국', 4, 'fishcake', 'greenonion', '무'],
    ['만둣국', '국', 4, 'dumpling', 'egg,greenonion,beef_soup,seaweed', ''],
    ['떡국', '국', 4, 'tteok', 'egg,greenonion,beef_soup,beef_slice,seaweed', ''],
    ['떡만둣국', '국', 4, 'tteok;dumpling', 'egg,greenonion,beef_soup', ''],
    ['감자국', '국', 2, 'potato', 'onion,greenonion,egg', ''],
    ['콩나물국', '국', 3, 'beansprout', 'greenonion,garlic', ''],
    ['조개탕', '국', 2, 'clam', 'greenonion,chili', ''],
    ['삼계탕', '국', 3, 'chicken', 'garlic,greenonion', '찹쌀'],
    ['닭볶음탕', '국', 5, 'chicken|chicken_leg|wings', 'potato,onion,greenonion,carrot', ''],
    ['갈비탕', '국', 3, 'ribs|beef_soup', 'greenonion', '무'],
    ['꽃게탕', '국', 3, 'crab', 'greenonion,zucchini', '무'],
    ['굴국밥', '국', 3, 'oyster', 'egg,greenonion,rice', ''],
    ['만두전골', '국', 3, 'dumpling', 'mushroom,beef_slice,cabbage,greenonion', ''],
    ['소고기버섯전골', '국', 3, 'beef_slice|beef', 'mushroom,cabbage,greenonion', ''],
    ['샤브샤브', '국', 3, 'beef_slice', 'mushroom,cabbage,leafy', '샤브 채소'],
    // 볶음·조림·찜
    ['제육볶음', '볶음', 5, 'pork|pork_belly|marinated', 'onion,greenonion,chili,cabbage', ''],
    ['소불고기', '볶음', 5, 'beef_slice|marinated|beef', 'onion,greenonion,mushroom', ''],
    ['오삼불고기', '볶음', 3, 'pork_belly|pork;squid', 'onion,cabbage,greenonion', ''],
    ['오징어볶음', '볶음', 4, 'squid', 'onion,greenonion,carrot,cabbage', ''],
    ['쭈꾸미볶음', '볶음', 4, 'octopus', 'onion,greenonion,cabbage', ''],
    ['닭갈비', '볶음', 4, 'chicken_leg|chicken|marinated', 'cabbage,sweetpotato,tteok,onion', ''],
    ['찜닭', '볶음', 4, 'chicken|chicken_leg|wings', 'potato,carrot,onion', '당면'],
    ['갈비찜', '볶음', 4, 'ribs', 'potato,carrot,onion', '무'],
    ['간장닭조림', '볶음', 3, 'chicken_leg|wings|chicken', 'potato,onion,garlic', ''],
    ['고등어조림', '볶음', 3, 'mackerel', 'onion,greenonion,kimchi', '무'],
    ['갈치조림', '볶음', 3, 'cutlassfish', 'onion,greenonion', '무'],
    ['마파두부', '볶음', 3, 'minced|pork', 'greenonion,garlic', '두부'],
    ['칠리새우', '볶음', 2, 'shrimp', 'onion,garlic', '칠리소스'],
    ['우삼겹 숙주볶음', '볶음', 3, 'beef_slice', 'beansprout,greenonion', '숙주'],
    ['대패삼겹 숙주볶음', '볶음', 3, 'pork_belly', 'beansprout,greenonion', '숙주'],
    ['순대볶음', '분식', 2, 'sundae', 'cabbage,onion,greenonion', ''],
    // 구이
    ['삼겹살구이', '구이', 5, 'pork_belly', 'garlic,greenonion,kimchi,mushroom,leafy', '쌈채소'],
    ['보쌈', '구이', 4, 'pork', 'garlic,greenonion,ginger,kimchi', ''],
    ['고등어구이', '구이', 4, 'mackerel', '', ''],
    ['갈치구이', '구이', 3, 'cutlassfish', '', ''],
    ['조기구이', '구이', 3, 'croaker', '', ''],
    ['생선구이', '구이', 2, 'whitefish', '', ''],
    ['닭날개구이', '구이', 3, 'wings', 'garlic', ''],
    ['닭가슴살 스테이크', '구이', 2, 'chicken_breast', 'broccoli,mushroom,potato', ''],
    ['오리훈제 볶음', '구이', 3, 'duck', 'onion,garlic,leafy', ''],
    ['떡갈비구이', '반찬', 2, 'patty', '', ''],
    // 밥·죽
    ['김치볶음밥', '밥', 5, 'ham|sausage|bacon|pork|tuna|rice', 'kimchi,egg,greenonion,onion', ''],
    ['새우볶음밥', '밥', 4, 'shrimp', 'rice,mixedveg,egg,greenonion', ''],
    ['닭가슴살 볶음밥', '밥', 3, 'chicken_breast', 'rice,mixedveg,egg,onion', ''],
    ['야채볶음밥', '밥', 3, 'mixedveg|corn', 'rice,egg,ham', ''],
    ['오므라이스', '밥', 3, 'ham|sausage|mixedveg|chicken_breast', 'rice,egg,onion', '케첩'],
    ['카레라이스', '밥', 4, 'pork|beef|beef_soup|chicken|chicken_breast', 'potato,carrot,onion', '카레가루'],
    ['소고기야채죽', '밥', 3, 'minced|beef|beef_soup', 'rice,carrot,zucchini,mushroom', ''],
    ['전복죽', '밥', 3, 'abalone', 'rice', ''],
    ['주먹밥', '밥', 3, 'rice', 'tuna,seaweed,anchovy,ham', ''],
    ['비빔밥', '밥', 4, 'namul|spinach|beansprout|minced', 'rice,egg,zucchini,carrot', ''],
    ['김밥', '밥', 4, 'ham|fishcake|crab', 'rice,egg,carrot,spinach,seaweed', '단무지'],
    ['가츠동', '밥', 3, 'cutlet', 'egg,onion,rice', ''],
    ['연어덮밥', '밥', 3, 'salmon', 'rice,onion,avocado', ''],
    ['아보카도 덮밥', '밥', 2, 'avocado', 'rice,egg', ''],
    // 면·분식
    ['떡볶이', '분식', 5, 'tteok', 'fishcake,egg,greenonion,cabbage', ''],
    ['라볶이', '분식', 3, 'tteok|fishcake', 'egg,greenonion', '라면'],
    ['군만두', '분식', 4, 'dumpling', '', ''],
    ['떡꼬치', '분식', 2, 'tteok', '', ''],
    ['우동', '면', 4, 'noodle', 'fishcake,greenonion,fried,shrimp', ''],
    ['칼국수', '면', 3, 'noodle', 'clam,zucchini,potato', ''],
    ['냉면', '면', 3, 'naengmyeon', 'egg', ''],
    // 반찬·전
    ['장조림', '반찬', 3, 'beef_soup|beef|pork', 'egg,chili,garlic', ''],
    ['감자조림', '반찬', 3, 'potato', 'onion,chili', ''],
    ['소시지야채볶음', '반찬', 4, 'sausage|ham', 'onion,bellpepper,carrot', ''],
    ['어묵볶음', '반찬', 4, 'fishcake', 'onion,carrot,chili', ''],
    ['감자채볶음', '반찬', 3, 'potato', 'onion,carrot,ham', ''],
    ['애호박볶음', '반찬', 3, 'zucchini', 'onion,garlic,shrimp', ''],
    ['시금치나물', '반찬', 3, 'spinach', 'garlic', ''],
    ['버섯볶음', '반찬', 2, 'mushroom', 'onion,garlic', ''],
    ['브로콜리 새우볶음', '반찬', 2, 'broccoli', 'shrimp,garlic', ''],
    ['멸치볶음', '반찬', 3, 'anchovy', 'garlic', ''],
    ['계란말이', '반찬', 3, 'ham|mixedveg|crab', 'egg,greenonion', ''],
    ['잡채', '반찬', 3, 'beef_slice|pork|spinach|mushroom', 'onion,carrot,bellpepper', '당면'],
    ['베이컨 감자볶음', '반찬', 2, 'bacon', 'potato,onion', ''],
    ['김치전', '전', 4, 'squid|pork|shrimp|tuna', 'kimchi', '부침가루'],
    ['해물파전', '전', 3, 'squid|shrimp|clam|octopus', 'greenonion', '부침가루'],
    ['감자전', '전', 3, 'potato', 'onion', ''],
    ['애호박전', '전', 2, 'zucchini', 'egg', '부침가루'],
    ['굴전', '전', 2, 'oyster', 'egg', ''],
    // 양식
    ['소고기 스테이크', '양식', 3, 'beef', 'garlic,mushroom,butter,potato,broccoli', ''],
    ['연어 스테이크', '양식', 3, 'salmon', 'butter,garlic,broccoli,potato', ''],
    ['햄버그스테이크', '양식', 3, 'minced|patty', 'onion,egg', ''],
    ['크림파스타', '양식', 4, 'bacon|chicken_breast|shrimp|mushroom', 'milk,cheese,garlic,onion', '파스타면'],
    ['토마토파스타', '양식', 3, 'shrimp|clam|bacon|minced', 'sauce,garlic,onion', '파스타면'],
    ['까르보나라', '양식', 3, 'bacon', 'egg,cheese,milk', '파스타면'],
    ['감바스', '양식', 3, 'shrimp', 'garlic,chili,mushroom,broccoli', '바게트'],
    ['명란파스타', '양식', 2, 'roe', 'garlic,butter', '파스타면'],
    ['또띠아피자', '양식', 3, 'tortilla', 'cheese,ham,bacon,sausage,corn', ''],
    ['퀘사디아', '양식', 2, 'tortilla', 'cheese,chicken_breast,ham', ''],
    ['샌드위치', '양식', 3, 'bread', 'ham,cheese,egg,bacon', ''],
    ['버섯리조또', '양식', 2, 'mushroom', 'rice,milk,cheese,butter,onion', ''],
    // 간식
    ['프렌치토스트', '간식', 3, 'bread', 'egg,milk,butter', ''],
    ['스무디', '간식', 4, 'berries|strawberry|mango|banana|fruitmix', 'milk', '요거트'],
    ['딸기라떼', '간식', 2, 'strawberry', 'milk', ''],
    ['고구마맛탕', '간식', 3, 'sweetpotato', '', ''],
    ['단호박찜', '간식', 2, 'pumpkin', '', ''],
    ['콘치즈', '간식', 3, 'corn', 'cheese,butter', ''],
    ['바나나 팬케이크', '간식', 2, 'banana', 'egg,milk', '']
  ];
  const list = s => (s ? s.split(',') : []);
  const RECIPES = RAW.map(([n, k, p, m, a, b]) => ({ n, k, p, m: m.split(';').map(g => g.split('|')), a: list(a), b: list(b) }));

  // what each picture is, as cooking ingredients
  const ICON_TAGS = {
    '001': 'pork_belly,pork', '002': 'pork', '003': 'pork', '004': 'beef', '005': 'beef_slice', '006': 'beef_soup',
    '007': 'minced', '008': 'ribs', '009': 'marinated', '010': 'chicken', '011': 'chicken_breast', '012': 'chicken_leg,chicken',
    '013': 'wings,chicken', '014': 'duck', '015': 'sausage', '016': 'ham', '017': 'bacon', '018': 'cutlet',
    '019': 'mackerel', '020': 'cutlassfish', '021': 'croaker', '022': 'pollack', '023': 'whitefish', '024': 'salmon',
    '025': 'shrimp', '026': 'shrimp', '027': 'squid', '028': 'octopus', '029': 'clam', '030': 'abalone', '031': 'oyster',
    '032': 'crab', '033': 'fishcake', '034': 'roe', '042': 'rice', '048': 'namul', '050': 'patty',
    '056': 'dumpling', '057': 'dumpling', '058': 'dumpling', '059': 'dumpling', '064': 'noodle', '065': 'naengmyeon',
    '066': 'sundae', '067': 'fried', '070': 'bread', '071': 'bread', '072': 'bread', '073': 'bread', '074': 'bread',
    '075': 'tteok', '081': 'tortilla', '083': 'garlic', '084': 'greenonion', '085': 'chili', '086': 'onion', '087': 'ginger',
    '088': 'broccoli', '089': 'corn', '090': 'potato', '091': 'sweetpotato', '092': 'zucchini', '093': 'mushroom',
    '094': 'mixedveg', '095': 'leafy', '096': 'pumpkin', '097': 'berries', '098': 'strawberry', '099': 'mango',
    '100': 'banana', '101': 'avocado', '102': 'fruitmix', '129': 'butter', '130': 'cheese', '133': 'anchovy',
    '135': 'seaweed', '136': 'milk'
  };
  // ready-made dishes (soups, curry, fried rice, lunch boxes, pancakes, japchae…) are eaten as they are
  const READY = new Set(['035', '036', '037', '038', '039', '040', '041', '043', '044', '045', '046', '049', '051', '052', '053', '054', '055']);
  const NAME_TAGS = [
    [/두부/, 'tofu'], [/계란|달걀/, 'egg'], [/미역/, 'miyeok'], [/콩나물|숙주/, 'beansprout'], [/당근/, 'carrot'],
    [/양배추|배추/, 'cabbage'], [/파프리카|피망/, 'bellpepper'], [/참치/, 'tuna'], [/토마토소스|파스타소스/, 'sauce'],
    [/토마토/, 'tomato'], [/시금치/, 'spinach'], [/고사리|나물/, 'namul'], [/생크림/, 'milk'], [/떡국떡|떡볶이떡|가래떡/, 'tteok']
  ];
  const LABEL = {
    pork_belly: '삼겹살', pork: '돼지고기', beef: '소고기', beef_slice: '얇은 소고기', beef_soup: '국거리 소고기', minced: '다진 고기',
    ribs: '갈비', marinated: '양념 고기', chicken: '닭고기', chicken_breast: '닭가슴살', chicken_leg: '닭다리', wings: '닭날개',
    duck: '오리', sausage: '소시지', ham: '햄', bacon: '베이컨', cutlet: '돈까스', mackerel: '고등어', cutlassfish: '갈치',
    croaker: '조기', pollack: '동태', whitefish: '흰살생선', salmon: '연어', shrimp: '새우', squid: '오징어', octopus: '쭈꾸미',
    clam: '조개', abalone: '전복', oyster: '굴', crab: '게', fishcake: '어묵', roe: '명란', rice: '밥', namul: '나물',
    patty: '떡갈비', dumpling: '만두', noodle: '면', naengmyeon: '냉면', sundae: '순대', fried: '튀김', bread: '빵', tteok: '떡',
    tortilla: '또띠아', mixedveg: '냉동 채소', spinach: '시금치', zucchini: '애호박', potato: '감자', beansprout: '콩나물',
    mushroom: '버섯', broccoli: '브로콜리', corn: '옥수수', sweetpotato: '고구마', pumpkin: '단호박', berries: '베리',
    strawberry: '딸기', mango: '망고', banana: '바나나', avocado: '아보카도', fruitmix: '과일', anchovy: '멸치', tuna: '참치', tofu: '두부'
  };

  function tagsOf(item) {
    if (!item || item.sample) return new Set();
    const n = String(item.name || '').replace(/\s+/g, '');
    if (READY.has(item.icon)) return new Set();
    if (/김치|깍두기|석박지|소박이/.test(n)) return new Set(['kimchi']);
    const t = new Set((ICON_TAGS[item.icon] || '').split(',').filter(Boolean));
    if (/오이/.test(n)) t.delete('zucchini');
    for (const [re, tag] of NAME_TAGS) if (re.test(n)) t.add(tag);
    return t;
  }
  const dayNum = s => Date.parse(String(s) + 'T00:00:00Z') / 864e5;
  const jitter = (s, week) => { let h = 7; for (const c of s + '|' + week) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 90) / 100; };

  // items: [{id, name, icon, exp}], today: 'YYYY-MM-DD'
  // focus: an item id that every dish must use; week: changes the order of equal dishes from week to week
  function recommend(items, opt) {
    opt = opt || {};
    const today = opt.today, soon = opt.soon == null ? 7 : opt.soon, limit = opt.limit || 3, focus = opt.focus || null, week = opt.week || 0;
    const pool = (items || []).map(it => ({ it, tags: tagsOf(it), d: /^\d{4}-\d{2}-\d{2}$/.test(it.exp || '') ? dayNum(it.exp) - dayNum(today) : 999 }))
      .filter(p => p.tags.size)
      .sort((a, b) => (b.it.id === focus) - (a.it.id === focus) || a.d - b.d);
    const out = [];
    for (const r of RECIPES) {
      const used = [], taken = new Set(), missing = [];
      let main = 0, extra = 0;
      for (const g of r.m) {
        const p = pool.find(q => !taken.has(q) && g.some(t => q.tags.has(t)));
        if (p) { used.push(p); taken.add(p); main++; } else missing.push(LABEL[g[0]] || g[0]);
      }
      if (!main) continue;
      for (const t of r.a) {
        const p = pool.find(q => !taken.has(q) && q.tags.has(t));
        if (p) { used.push(p); taken.add(p); extra++; }
      }
      if (focus && !used.some(p => p.it.id === focus)) continue;
      const urgent = used.filter(p => p.d <= soon).length;
      const buy = missing.concat(r.b);
      const score = 10 * main + 4 * extra + 12 * urgent - 6 * missing.length - 2 * r.b.length + r.p + jitter(r.n, week);
      out.push({ name: r.n, kind: r.k, pop: r.p, use: used.map(p => p.it.name), ids: used.map(p => p.it.id), main: used.slice(0, main).map(p => p.it.id), urgent, buy, score });
    }
    out.sort((a, b) => b.score - a.score);
    const pick = [];
    if (!focus) {
      // this week: one dish for each food that runs out soon, most urgent first
      for (const p of pool.filter(q => q.d <= soon)) {
        if (pick.length >= limit) break;
        if (pick.some(r => r.ids.includes(p.it.id))) continue;
        const r = best(out.filter(x => x.ids.includes(p.it.id)), pick, focus);
        if (r) pick.push(r);
      }
    }
    // then the rest: dishes that use other foods and other kinds go first, so suggestions don't repeat themselves
    while (pick.length < limit) { const r = best(out, pick, focus); if (!r) break; pick.push(r); }
    return pick;
  }
  function best(cands, pick, focus) {
    const used = new Set(), kinds = new Set();
    // only the main ingredient counts as a repeat; 대파 or 마늘 showing up twice is fine
    for (const r of pick) { r.main.forEach(i => { if (i !== focus) used.add(i); }); kinds.add(r.kind); }
    let top = null, topScore = -Infinity;
    for (const r of cands) {
      if (pick.includes(r)) continue;
      const s = r.score - 8 * r.main.filter(i => used.has(i)).length - (kinds.has(r.kind) ? 8 : 0);
      if (s > topScore) { top = r; topScore = s; }
    }
    return top;
  }
  const link = name => 'https://www.10000recipe.com/recipe/list.html?q=' + encodeURIComponent(name);

  const api = { recommend, tagsOf, link, RECIPES, count: RECIPES.length };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FZR = api;
})(typeof window !== 'undefined' ? window : globalThis);
