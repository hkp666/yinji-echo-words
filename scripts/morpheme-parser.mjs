import { PREFIXES, ROOTS, SUFFIXES, WORD_OVERRIDES } from './morphemes.mjs';
import { EXTRA_OVERRIDES } from './extra-overrides.mjs';

const PREFIX_KEYS = Object.keys(PREFIXES).sort((a, b) => b.length - a.length);
const SUFFIX_KEYS = Object.keys(SUFFIXES).sort((a, b) => b.length - a.length);

const WHOLE_WORDS = new Set([
  'again', 'almost', 'also', 'among', 'acre', 'acid', 'decent', 'defeat',
  'degree', 'animal', 'answer', 'apple', 'April', 'autumn', 'baby', 'baker',
  'banana', 'basket', 'beauty', 'bedroom', 'before', 'begin', 'behind',
  'believe', 'below', 'beside', 'better', 'between', 'beyond', 'bishop',
  'bitter', 'black', 'blade', 'blame', 'blanket', 'bleed', 'bless', 'blind',
  'blood', 'blouse', 'board', 'boast', 'body', 'boil', 'bone', 'book',
  'boot', 'border', 'borrow', 'bother', 'bottle', 'bottom', 'bowl', 'brain',
  'branch', 'brass', 'brave', 'bread', 'break', 'breast', 'breath', 'breed',
  'breeze', 'brick', 'bridge', 'bright', 'bring', 'broad', 'brush', 'bucket',
  'bundle', 'burden', 'burn', 'burst', 'bury', 'bush', 'busy', 'butter',
  'button', 'cabin', 'cable', 'cake', 'calm', 'camera', 'camp', 'campus',
  'canal', 'candle', 'candy', 'canoe', 'canvas', 'carbon', 'carpet', 'carrot',
  'carry', 'castle', 'catch', 'cattle', 'cave', 'ceiling', 'cell', 'cent',
  'center', 'chain', 'chair', 'chalk', 'chamber', 'chance', 'change',
  'channel', 'chapter', 'charm', 'chart', 'chase', 'cheap', 'check', 'cheek',
  'cheer', 'cheese', 'chest', 'chew', 'chicken', 'child', 'chill', 'chimney',
  'chin', 'chip', 'choice', 'choose', 'chop', 'church', 'cigarette', 'cinema',
  'circle', 'city', 'clap', 'clash', 'class', 'claw', 'clay', 'clean', 'clear',
  'clever', 'click', 'cliff', 'climb', 'clinic', 'clip', 'clock', 'close',
  'cloth', 'clothes', 'cloud', 'club', 'clumsy', 'coal', 'coast', 'coat',
  'coffee', 'coin', 'cold', 'collar', 'color', 'colour', 'comb', 'come',
  'comedy', 'common', 'cook', 'cool', 'copper', 'copy', 'corn', 'corner',
  'cost', 'cottage', 'cotton', 'couch', 'cough', 'could', 'count', 'country',
  'county', 'couple', 'cousin', 'cow', 'crack', 'crash', 'crawl', 'crazy',
  'cream', 'creep', 'crew', 'crop', 'cross', 'crowd', 'crown', 'crude',
  'cruel', 'cry', 'crystal', 'cube', 'cucumber', 'cup', 'cupboard', 'curl',
  'curtain', 'cushion', 'cut', 'dad', 'daily', 'dam', 'damp', 'dance',
  'danger', 'dark', 'darling', 'dash', 'daughter', 'dawn', 'day', 'dead',
  'deaf', 'deal', 'dear', 'death', 'debt', 'deed', 'deer', 'desk', 'diary',
  'dictionary', 'die', 'diet', 'difficult', 'dig', 'dinner', 'dinosaur',
  'dirty', 'dish', 'dive', 'doctor', 'dog', 'doll', 'dollar', 'door', 'dot',
  'double', 'dough', 'down', 'draw', 'drawer', 'dream', 'dress', 'drill',
  'drink', 'drive', 'drop', 'drum', 'dry', 'duck', 'dull', 'dust', 'duty',
  'dwarf', 'each', 'eager', 'eagle', 'ear', 'early', 'earn', 'earth',
  'east', 'easy', 'eat', 'echo', 'egg', 'eight', 'elbow', 'elder', 'eleven',
  'empty', 'end', 'enemy', 'engine', 'enough', 'enter', 'equal', 'error',
  'even', 'evening', 'ever', 'every', 'evil', 'exam', 'example', 'excel',
  'exit', 'eye', 'face', 'fact', 'fade', 'fail', 'fair', 'faith', 'fake',
  'fame', 'family', 'famous', 'fan', 'far', 'fare', 'farm', 'fast', 'fat',
  'fate', 'father', 'fault', 'fear', 'feast', 'feather', 'feed', 'feel',
  'feet', 'fell', 'fellow', 'female', 'fence', 'few', 'field', 'fierce',
  'fifteen', 'fifth', 'fifty', 'fight', 'fill', 'film', 'final', 'find',
  'fine', 'finger', 'finish', 'fire', 'firm', 'first', 'fish', 'fist', 'fit',
  'five', 'fix', 'flag', 'flame', 'flash', 'flat', 'flavor', 'flavour',
  'flee', 'fleet', 'flesh', 'flight', 'float', 'flood', 'floor', 'flour',
  'flow', 'flower', 'fly', 'fog', 'fold', 'follow', 'food', 'fool', 'foot',
  'football', 'for', 'force', 'forehead', 'forest', 'forever', 'forget',
  'forgive', 'fork', 'form', 'fort', 'forty', 'forward', 'four', 'fox',
  'frame', 'free', 'freeze', 'fresh', 'friday', 'fridge', 'friend', 'frog',
  'from', 'front', 'frost', 'fruit', 'fry', 'full', 'fun', 'funny', 'fur',
  'furniture', 'further', 'future', 'gain', 'game', 'garage', 'garden',
  'garlic', 'gas', 'gate', 'gather', 'general', 'gentle', 'gentleman',
  'ghost', 'giant', 'gift', 'girl', 'give', 'glad', 'glass', 'glove', 'glue',
  'go', 'goat', 'god', 'gold', 'golden', 'golf', 'good', 'goose', 'grass',
  'gray', 'great', 'green', 'greet', 'grey', 'ground', 'group', 'grow',
  'guard', 'guess', 'guest', 'guide', 'guitar', 'gun', 'guy', 'habit', 'hair',
  'half', 'hall', 'hand', 'handsome', 'hang', 'happy', 'harbor', 'harbour',
  'hard', 'hardly', 'harm', 'hat', 'hate', 'have', 'he', 'head', 'health',
  'healthy', 'hear', 'heart', 'heat', 'heavy', 'heel', 'height', 'hello',
  'help', 'hen', 'her', 'here', 'hero', 'hers', 'herself', 'hide', 'high',
  'hill', 'him', 'himself', 'his', 'history', 'hit', 'hobby', 'hold', 'hole',
  'holiday', 'hollow', 'home', 'honest', 'honey', 'honor', 'honour', 'hope',
  'horn', 'horse', 'hospital', 'hot', 'hotel', 'hour', 'house', 'how',
  'however', 'huge', 'human', 'humble', 'humor', 'humour', 'hundred', 'hungry',
  'hunt', 'hurry', 'hurt', 'husband', 'hut', 'ice', 'idea', 'if', 'ill',
  'important', 'inch', 'income', 'indeed', 'ink', 'inn', 'insect', 'inside',
  'into', 'iron', 'island', 'it', 'its', 'itself', 'jacket', 'jam', 'jar',
  'jaw', 'jeans', 'job', 'join', 'joke', 'jump', 'june', 'jungle', 'just',
  'keep', 'key', 'kick', 'kid', 'kill', 'kind', 'king', 'kiss', 'kitchen',
  'kite', 'knee', 'knife', 'knock', 'knot', 'know', 'lace', 'lake', 'lamb',
  'lamp', 'land', 'lane', 'lap', 'large', 'last', 'late', 'laugh', 'launch',
  'lava', 'law', 'lawn', 'lazy', 'lead', 'leaf', 'lean', 'leap', 'learn',
  'least', 'leave', 'left', 'leg', 'lemon', 'lend', 'less', 'lesson', 'let',
  'letter', 'level', 'library', 'lid', 'lie', 'life', 'lift', 'light',
  'like', 'line', 'lion', 'lip', 'list', 'listen', 'little', 'live', 'load',
  'loaf', 'loan', 'lobby', 'lock', 'lodge', 'log', 'lonely', 'long', 'look',
  'loop', 'loose', 'lord', 'lose', 'loss', 'lost', 'lot', 'loud', 'love',
  'low', 'luck', 'lunch', 'lung', 'machine', 'mad', 'magic', 'maid', 'mail',
  'main', 'make', 'male', 'man', 'many', 'map', 'march', 'mark', 'market',
  'marry', 'mask', 'mass', 'mat', 'match', 'mate', 'may', 'maybe', 'me',
  'meal', 'mean', 'meat', 'medal', 'meet', 'melt', 'member', 'men', 'mend',
  'menu', 'mess', 'message', 'metal', 'meter', 'metre', 'middle', 'might',
  'mile', 'milk', 'mill', 'mind', 'mine', 'minute', 'mirror', 'miss',
  'mist', 'mix', 'moan', 'model', 'monday', 'money', 'monkey', 'month',
  'mood', 'moon', 'more', 'morning', 'most', 'mother', 'motion', 'motor',
  'mountain', 'mouse', 'mouth', 'move', 'movie', 'much', 'mud', 'mug',
  'mum', 'murder', 'music', 'must', 'my', 'myself', 'nail', 'name', 'nap',
  'narrow', 'nation', 'nature', 'near', 'neat', 'neck', 'need', 'needle',
  'neighbor', 'neighbour', 'neither', 'nephew', 'nest', 'net', 'never',
  'new', 'news', 'newspaper', 'next', 'nice', 'niece', 'night', 'nine',
  'no', 'noble', 'nobody', 'nod', 'noise', 'none', 'noon', 'nor', 'north',
  'nose', 'not', 'note', 'nothing', 'notice', 'november', 'now', 'nowhere',
  'number', 'nurse', 'nut', 'ocean', 'october', 'of', 'off', 'offer',
  'office', 'often', 'oil', 'old', 'on', 'once', 'one', 'onion', 'only',
  'onto', 'open', 'or', 'orange', 'order', 'other', 'our', 'ours',
  'ourselves', 'out', 'outside', 'over', 'own', 'owner', 'ox', 'pace',
  'pack', 'page', 'pail', 'pain', 'paint', 'pair', 'palace', 'pale', 'palm',
  'pan', 'pants', 'paper', 'parent', 'park', 'part', 'party', 'pass',
  'past', 'path', 'paw', 'pay', 'pea', 'peace', 'peach', 'pear', 'pen',
  'pencil', 'penny', 'people', 'pepper', 'per', 'perfect', 'person', 'pet',
  'phone', 'photo', 'piano', 'pick', 'picnic', 'picture', 'pie', 'piece',
  'pig', 'pile', 'pill', 'pillow', 'pin', 'pine', 'pink', 'pipe', 'pit',
  'pity', 'place', 'plain', 'plan', 'plane', 'plant', 'plate', 'play',
  'please', 'pleasure', 'plenty', 'plot', 'plug', 'plus', 'pocket', 'poem',
  'poet', 'point', 'poison', 'pole', 'police', 'polish', 'polite', 'pool',
  'poor', 'pop', 'pork', 'port', 'pot', 'potato', 'pound', 'pour', 'power',
  'practice', 'praise', 'pray', 'prefer', 'press', 'pretty', 'price',
  'pride', 'print', 'prize', 'problem', 'promise', 'proud', 'prove', 'public',
  'pull', 'pump', 'punish', 'pupil', 'pure', 'purple', 'purpose', 'purse',
  'push', 'put', 'puzzle', 'queen', 'quick', 'quiet', 'quite', 'rabbit',
  'race', 'radio', 'rag', 'rail', 'rain', 'raise', 'rat', 'rate', 'rather',
  'reach', 'read', 'ready', 'real', 'reason', 'red', 'refuse', 'regret',
  'relax', 'remain', 'remember', 'rent', 'repair', 'repeat', 'reply',
  'report', 'rest', 'result', 'return', 'review', 'rich', 'ride', 'right',
  'ring', 'ripe', 'rise', 'risk', 'river', 'road', 'roar', 'rob', 'rock',
  'role', 'roll', 'roof', 'room', 'root', 'rope', 'rose', 'rough', 'round',
  'row', 'rub', 'rubber', 'rude', 'rug', 'rule', 'run', 'rush', 'rust',
  'sad', 'safe', 'sail', 'salad', 'sale', 'salt', 'same', 'sand', 'sauce',
  'save', 'say', 'sea', 'seat', 'second', 'see', 'seed', 'seek', 'seem',
  'sell', 'send', 'sense', 'sentence', 'serve', 'seven', 'several', 'sew',
  'shade', 'shadow', 'shake', 'shall', 'shame', 'shape', 'share', 'sharp',
  'shave', 'she', 'sheep', 'sheet', 'shelf', 'shell', 'shine', 'ship',
  'shirt', 'shoe', 'shoot', 'shop', 'shore', 'short', 'shot', 'should',
  'shoulder', 'shout', 'show', 'shower', 'shut', 'shy', 'sick', 'side',
  'sigh', 'sight', 'sign', 'silk', 'silly', 'silver', 'simple', 'since',
  'sing', 'sink', 'sir', 'sister', 'sit', 'six', 'size', 'skate', 'ski',
  'skill', 'skin', 'skirt', 'sky', 'sleep', 'slow', 'small', 'smart',
  'smell', 'smile', 'smoke', 'smooth', 'snake', 'snow', 'so', 'soap',
  'sock', 'sofa', 'soft', 'soil', 'some', 'son', 'song', 'soon', 'sore',
  'sorry', 'sort', 'soul', 'sound', 'soup', 'sour', 'south', 'space',
  'speak', 'speed', 'spell', 'spend', 'spoon', 'sport', 'spot', 'spring',
  'square', 'stair', 'stamp', 'star', 'start', 'state', 'stay', 'steak',
  'steal', 'steam', 'steel', 'steep', 'step', 'stick', 'still', 'sting',
  'stir', 'stock', 'stone', 'stool', 'stop', 'store', 'storm', 'story',
  'stove', 'street', 'strong', 'student', 'study', 'stupid', 'style',
  'such', 'sudden', 'sugar', 'suit', 'summer', 'sun', 'supper', 'sure',
  'swan', 'sweat', 'sweater', 'sweep', 'sweet', 'swim', 'swing', 'table',
  'tail', 'tailor', 'take', 'tale', 'talk', 'tall', 'tame', 'tank', 'tape',
  'task', 'taste', 'tax', 'taxi', 'tea', 'teach', 'team', 'tear', 'tell',
  'temple', 'ten', 'tennis', 'tent', 'term', 'test', 'text', 'than',
  'thank', 'that', 'the', 'theater', 'theatre', 'their', 'them', 'then',
  'there', 'these', 'they', 'thick', 'thief', 'thin', 'thing', 'think',
  'third', 'this', 'those', 'though', 'three', 'through', 'throw', 'thumb',
  'thunder', 'thus', 'ticket', 'tie', 'tiger', 'tight', 'till', 'time',
  'tiny', 'tip', 'tired', 'title', 'to', 'today', 'toe', 'together',
  'tomato', 'tomorrow', 'ton', 'tone', 'tongue', 'tonight', 'too', 'tool',
  'tooth', 'top', 'touch', 'tour', 'towel', 'tower', 'town', 'toy', 'track',
  'trade', 'train', 'travel', 'tray', 'tree', 'trick', 'trip', 'trouble',
  'trousers', 'truck', 'true', 'trunk', 'trust', 'truth', 'try', 'tube',
  'tune', 'turn', 'twice', 'twin', 'type', 'ugly', 'uncle', 'under',
  'unit', 'up', 'upon', 'upper', 'us', 'use', 'usual', 'valley', 'value',
  'van', 'vase', 'vast', 'verb', 'very', 'vest', 'video', 'view', 'village',
  'vine', 'violin', 'visa', 'visit', 'voice', 'vote', 'wage', 'wait',
  'waiter', 'wake', 'walk', 'wall', 'wallet', 'want', 'war', 'warm', 'warn',
  'wash', 'waste', 'watch', 'water', 'wave', 'wax', 'way', 'weak', 'wear',
  'weather', 'web', 'wedding', 'week', 'weekend', 'weep', 'weigh', 'weight',
  'welcome', 'well', 'west', 'wet', 'what', 'wheat', 'wheel', 'when',
  'where', 'whether', 'which', 'while', 'whisper', 'whistle', 'white', 'who',
  'whole', 'whom', 'whose', 'why', 'wide', 'wife', 'wild', 'will', 'win',
  'wind', 'window', 'wine', 'wing', 'winter', 'wipe', 'wire', 'wise',
  'wish', 'with', 'woman', 'wonder', 'wood', 'wool', 'word', 'work',
  'world', 'worm', 'worry', 'worse', 'worst', 'worth', 'wound', 'write',
  'wrong', 'yard', 'yawn', 'year', 'yell', 'yellow', 'yes', 'yesterday',
  'yet', 'you', 'young', 'youth', 'zebra', 'zero', 'zoo',
]);

function lookupRoot(stem) {
  if (!stem || stem.length < 2) return null;
  if (ROOTS[stem]) return stem;
  const candidates = [];
  if (stem.endsWith('e')) candidates.push(stem.slice(0, -1));
  if (stem.endsWith('i')) candidates.push(stem.slice(0, -1) + 'y');
  if (stem.endsWith('y')) candidates.push(stem.slice(0, -1) + 'i');
  if (/([bcdfghjklmnpqrstvwxz])\1$/.test(stem)) candidates.push(stem.slice(0, -1));
  if (stem.endsWith('es')) candidates.push(stem.slice(0, -2));
  if (stem.endsWith('s')) candidates.push(stem.slice(0, -1));
  for (const c of candidates) if (c.length >= 2 && ROOTS[c]) return c;
  return null;
}

function rootPart(key) {
  return { text: key, kind: '词根', meaning: ROOTS[key] || '' };
}

function prefixPart(key) {
  return { text: key, kind: '前缀', meaning: PREFIXES[key] };
}

function suffixPart(key) {
  return { text: key, kind: '后缀', meaning: SUFFIXES[key] };
}

function normalizeParts(parts) {
  const out = [];
  for (const p of parts) {
    if (!p) continue;
    let text;
    let kind;
    let meaning;
    if (Array.isArray(p)) {
      [text, kind, meaning] = p;
    } else {
      text = p.text;
      kind = p.kind;
      meaning = p.meaning;
    }
    if (!text) continue;
    text = String(text).trim();
    if (!text) continue;
    if (text === 'e' && /词尾/.test(String(meaning || ''))) kind = '后缀';
    kind = kind === '词根' || kind === '前缀' || kind === '后缀' ? kind : '词根';
    meaning = String(meaning || '').trim();
    if (!meaning) continue;
    out.push({ text, kind, meaning });
  }
  return out;
}

function isSingleLetterPrefix(prefix) {
  return prefix === 'a' || prefix === 'e';
}

function tryAffix(w) {
  const candidates = [];
  for (const p of PREFIX_KEYS) {
    if (isSingleLetterPrefix(p) && w.length < 5) continue;
    if (!w.startsWith(p)) continue;
    const rest = w.slice(p.length);
    if (rest.length < 3) continue;
    const root = lookupRoot(rest);
    if (root) {
      candidates.push({ parts: [prefixPart(p), rootPart(root)], score: 90 + root.length + p.length - (isSingleLetterPrefix(p) ? 10 : 0) });
    }
    for (const s of SUFFIX_KEYS) {
      if (s === 'e' || s === 'es' || s === 's') continue;
      if (!rest.endsWith(s)) continue;
      const stem = rest.slice(0, -s.length);
      if (stem.length < 3) continue;
      const r = lookupRoot(stem);
      if (r) {
        candidates.push({ parts: [prefixPart(p), rootPart(r), suffixPart(s)], score: 120 + r.length + s.length - (isSingleLetterPrefix(p) ? 10 : 0) });
      }
    }
    for (let i = 3; i <= rest.length - 3; i++) {
      const r1 = lookupRoot(rest.slice(0, i));
      const r2 = lookupRoot(rest.slice(i));
      if (r1 && r2) {
        candidates.push({ parts: [prefixPart(p), rootPart(r1), rootPart(r2)], score: 100 + r1.length + r2.length - (isSingleLetterPrefix(p) ? 10 : 0) });
      }
    }
  }
  for (const s of SUFFIX_KEYS) {
    if (s === 'e' || s === 'es' || s === 's') continue;
    if (!w.endsWith(s)) continue;
    const stem = w.slice(0, -s.length);
    if (stem.length < 3) continue;
    const r = lookupRoot(stem);
    if (r) candidates.push({ parts: [rootPart(r), suffixPart(s)], score: 110 + r.length + s.length });
  }
  for (let i = 3; i <= w.length - 3; i++) {
    const r1 = lookupRoot(w.slice(0, i));
    const r2 = lookupRoot(w.slice(i));
    if (r1 && r2) candidates.push({ parts: [rootPart(r1), rootPart(r2)], score: 70 + r1.length + r2.length });
  }
  candidates.sort((a, b) => b.score - a.score || b.parts.length - a.parts.length);
  return candidates[0] || null;
}

export function parseMorphemes(word) {
  const raw = String(word || '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  const override = WORD_OVERRIDES[lower] || WORD_OVERRIDES[raw] || EXTRA_OVERRIDES[lower] || EXTRA_OVERRIDES[raw];
  if (override) {
    const parts = normalizeParts(override);
    if (parts.length) return { parts, source: 'override' };
  }
  if (WHOLE_WORDS.has(lower)) {
    if (ROOTS[lower]) return { parts: [rootPart(lower)], source: 'whole' };
    return { parts: [{ text: lower, kind: '词根', meaning: '整体词' }], source: 'whole' };
  }
  if (raw.includes('-')) {
    const pieces = raw.split('-');
    const parts = [];
    let ok = true;
    for (const piece of pieces) {
      if (!piece) continue;
      const p = piece.toLowerCase();
      const r = lookupRoot(p);
      if (r) parts.push(rootPart(r));
      else if (PREFIXES[p]) parts.push(prefixPart(p));
      else if (p.length >= 2) parts.push({ text: p, kind: '词根', meaning: '整体词' });
      else ok = false;
    }
    if (ok && parts.length) return { parts, source: 'compound' };
  }
  if (ROOTS[lower]) {
    return { parts: [rootPart(lower)], source: 'whole' };
  }
  const affix = tryAffix(lower);
  if (affix) {
    const source = affix.parts.every((p) => p.kind === '词根') ? 'compound' : 'affix';
    return { parts: affix.parts, source };
  }
  return { parts: [{ text: lower, kind: '词根', meaning: '整体词' }], source: 'fallback' };
}

export function formatMorphemes(parts) {
  return parts.map((p) => `${p.text}（${p.kind}：${p.meaning}）`).join(' + ');
}
