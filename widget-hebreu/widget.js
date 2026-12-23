// La garde : un quiz d'hébreu médical. 10 patients, 3 vies, 5 niveaux par carte (mot ou expression). Les cartes viennent de la webapp (docs/data/lecons.json).
// Une nouvelle carte arrive au niveau 4. Juste : le lendemain, « Sans filet », le mot se compose lettre par lettre. Puis elle attend 3, 7, 16 et 35 jours. Ratée : elle descend d'un niveau, revient dans la garde, puis le lendemain.
const SRC = "https://raw.githubusercontent.com/CasaTaieb/Test/main/docs/data/lecons.json";
const APP = "https://casataieb.github.io/Test/";
const SHIFT = 10, LIVES = 3, START = 4;
const LEVELS = ["", "Externe", "Interne", "Chef", "Professeur", "Sans filet"];   // 1: avec translittération. 2: sans. 3: sans voyelles. 4: français vers hébreu. 5: à composer
const GAP = [3, 7, 16, 35];   // jours avant de revoir une carte sue à son plus haut niveau

// L'orthographe courante sans voyelles, quand il ne suffit pas d'enlever les points.
const PLAIN = { rosh: "ראש", "eifo-koev": "איפה כואב לך?", reot: "ריאות", hom: "חום", "kotser-neshima": "קוצר נשימה", sharharoret: "סחרחורת", shiul: "שיעול", metupal: "מטופל", tinshom: "תנשום עמוק", "kupat-holim": "קופת חולים", tsilum: "צילום", keva: "קיבה", hisun: "חיסון", ishun: "עישון", nituah: "ניתוח", hithayvut: "התחייבות", ilafon: "עילפון", "tofaot-levay": "תופעות לוואי", "balutat-ha-tris": "בלוטת התריס", "hadar-miyun": "חדר מיון", kilya: "כליה", sukeret: "סוכרת", "sal-ha-briut": "סל הבריאות", trufa: "תרופה", antibiyotika: "אנטיביוטיקה" };
// La même chose mot par mot, pour les expressions.
const SPELL = { "עיפות": "עייפות", "ערוי": "עירוי", "ארוע": "אירוע", "דפק": "דופק", "הדפק": "הדופק", "דכאון": "דיכאון", "לדה": "לידה", "אשור": "אישור", "בטוח": "ביטוח", "לאמי": "לאומי", "סבוכי": "סיבוכי", "ללא": "ללא", "לשלח": "לשלוח", "תרביות": "תרביות", "חיוביות": "חיוביות", "הצרך": "הצורך", "צוארי": "צווארי", "חיוניים": "חיוניים", "מעמד": "מועמד", "לנתוח": "לניתוח", "החלצה": "החולצה", "ראות": "ריאות", "קפסה": "קופסה", "חסונים": "חיסונים", "קבה": "קיבה", "לקבע": "לקבוע", "צלום": "צילום", "לצלום": "לצילום", "שעול": "שיעול", "מאזנת": "מאוזנת", "בוריד": "בווריד", "למיון": "למיון", "סוכרת": "סוכרת" };
const SHORT = { "yeter-lahats-dam": "hypertension", "mahalot-reka": "antécédents", hithayvut: "prise en charge", "amud-shidra": "colonne vertébrale", "sfirat-dam": "numération sanguine", "kupat-holim": "caisse maladie" };
const THEME = { tarbit: "Examens", nefihut: "Symptômes", mei: "Organes et anatomie", mishkha: "Soignants, patients, traitements" };
const TWINS = [["hole", "metupal"], ["alergya", "regishut-litrufot"]];   // trop proches pour être proposés ensemble

const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, WIDE = { maxWidth: "infinity" }, OUT = { horizontal: -4, bottom: -4 };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0B6B5C", "#06302A"), INK = "#FFFFFF", GRAY = "#FFFFFFD0", SUN = "#FFD166", NIGHT = "#073B33", KEY = P("#FFFFFF", "#17695C"), KEYINK = P("#073B33", "#FFFFFF"), TRACK = { color: "#FFFFFF", opacity: 0.28 };
const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: SUN, color: INK, design: "rounded", lineGap: 2, padding: 4, ...FULL };
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

// ---------- Les mots
const bare = s => s.replace(/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g, "");
const first = s => String(s || "").replace(/(\S+) \/ ([^\s?]+)(\?)?/g, "$1$3").trim();   // « tinshom / tinshemi » : la 1re forme
const shorten = s => String(s || "").replace(/\s*\([^)]*\)/g, "").split(/[,;:]/)[0].replace(/ \?/g, "\u00A0?").trim();
// Enlever les points suffit-il ? Pas après un kubutz, un holam sans vav, ou un hiriq devant un dagesh : le mot garde alors ses voyelles.
const safe = he => !/\u05BB|[^\u05D5\u05BC\u0591-\u05C7][\u05C1\u05C2]?\u05B9|\u05B4\u05BC?[\u05D0-\u05EA][\u05C1\u05C2]?\u05BC/.test(he.normalize("NFD"));
const plainOf = he => { const words = he.split(" "); return words.every(w => SPELL[bare(w)] || safe(w)) ? words.map(w => SPELL[bare(w)] || bare(w)).join(" ") : he; };
const fits = fr => fr && fr.length <= 30 && fr.split(/\s/).every(w => w.length <= 16);
const twins = (a, b) => TWINS.some(p => p.includes(a) && p.includes(b));
const alike = (a, b) => { const rest = [...b]; let n = 0; for (const c of a) { const i = rest.indexOf(c); if (i >= 0) { n++; rest.splice(i, 1); } } return 2 * n / (a.length + b.length || 1); };

function wordsOf(data, today) {
  const order = [], past = (Array.isArray(data.lessons) ? data.lessons : []).filter(l => l && l.date && dayOf(l.date) <= today).sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const l of past) order.push(...(l.words || []));
  const rank = id => { const i = order.indexOf(id); return i < 0 ? 9999 : i; };
  return data.vocab.filter(v => v && v.id && v.he && v.fr).map(v => {
    const he = first(v.he), fr = SHORT[v.id] || shorten(v.fr);
    const ex = (Array.isArray(v.ex) ? v.ex : []).filter(e => Array.isArray(e) && e.length > 2 && !/[\/?(0-9A-Za-z]/.test(e[0]) && bare(e[0]).length <= 17 && fits(shorten(e[2])) && !/\?/.test(e[2])).map(e => [e[0], String(e[1]), shorten(e[2])]);
    return { id: v.id, he, tr: first(String(v.tr || "").split(",")[0]), fr, plain: PLAIN[v.id] || plainOf(he), th: v.theme || THEME[v.id] || "", ex };
  }).filter(v => fits(v.fr) && bare(v.he).length <= 16).sort((a, b) => rank(a.id) - rank(b.id)).slice(0, 150);
}

const lexicon = () => storage.get("words", []);   // la liste vient de load(), l'état ne garde que les niveaux
// Les cartes : chaque mot, suivi de ses expressions. Deux cartes n'ont jamais le même texte.
function cardsOf(words) {
  const used = new Set(words.flatMap(v => [bare(v.he), v.fr])), out = [];
  for (const v of words) {
    out.push({ ...v, ex: undefined, x: false, root: v.id });
    for (const [he, tr, fr] of v.ex) if (!used.has(bare(he)) && !used.has(fr)) { used.add(bare(he)); used.add(fr); out.push({ id: v.id + "#" + tr, he, tr, fr, plain: plainOf(he), th: v.th, x: true, root: v.id }); }
  }
  return out;
}
const rootOf = id => id.split("#")[0], anyOf = list => list[Math.floor(Math.random() * list.length)];
const step = (lv, up, x, top) => { const n = Math.min(top, Math.max(1, lv + (up ? 1 : -1))); return x && n === 3 ? (up ? 4 : 2) : n; };   // une expression n'a pas de niveau 3

// ---------- Sans filet : le mot en 6 morceaux au plus (lettres, ou groupes de 2 ou 3), parmi 8 touches. Une espace marque un début de mot.
const letters = w => w.match(/[\u05D0-\u05EA][\u0591-\u05BD\u05BF-\u05C7]*/g) || [];
function unitsOf(plain) {
  const words = plain.split(/[\s\u05BE]+/).map(letters).filter(w => w.length);
  for (const size of words.length === 1 && words[0].length <= 6 ? [1] : [2, 3]) {
    const out = words.flatMap((w, i) => { const n = Math.ceil(w.length / size); return Array.from({ length: n }, (_, k) => (i && !k ? " " : "") + w.slice(Math.round(k * w.length / n), Math.round((k + 1) * w.length / n)).join("")); });
    if (out.length <= 6) return out;
  }
  return null;
}
const topOf = c => (unitsOf(c.plain) ? 5 : 4);   // une expression trop longue s'arrête au niveau 4
const SOUND = { "א": "עה", "ע": "אה", "ה": "אח", "ח": "כה", "כ": "חק", "ק": "כג", "ט": "ת", "ת": "ט", "ס": "שצ", "ש": "ס", "צ": "ס", "ב": "ופ", "ו": "ב", "פ": "ב", "ד": "ר", "ר": "ד", "ן": "ם", "ם": "ן", "ג": "ז", "ז": "ס", "נ": "מ", "מ": "נ", "ל": "ר", "י": "ו", "ך": "ח" };
function tilesOf(it, cards) {   // les pièges : d'abord les lettres qui sonnent ou se dessinent pareil, puis des morceaux d'autres mots
  const units = unitsOf(it.plain).map(u => u.trim()), all = [...units], mix = list => list.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), size = letters(units[0]).length > 1, dots = bare(it.plain) !== it.plain;
  const near = mix(units.flatMap(u => letters(u).flatMap((c, i, l) => [...(SOUND[c[0]] || "")].map(x => [...l.slice(0, i), x + c.slice(1).replace(/[\u05C1\u05C2]/g, ""), ...l.slice(i + 1)].join("")))));
  const far = mix(cards.filter(c => (bare(c.plain) !== c.plain) === dots && unitsOf(c.plain)).flatMap(c => unitsOf(c.plain).map(u => u.trim())).filter(u => letters(u).length > 1 === size));
  for (const u of [...near.slice(0, 8), ...far]) if (all.length < 8 && !all.includes(u)) all.push(u);
  return Object.fromEntries(mix(all).map((u, i) => ["abcdefgh"[i], u]));
}
const parts = s => bare(s).toLowerCase().split(/[\s'’־]+/).filter(w => w.length > 2 && !["des", "les", "une", "sur"].includes(w));
const clash = (a, b) => a.root === b.root || parts(a.fr).some(w => parts(b.fr).includes(w)) || parts(a.plain).some(w => parts(b.plain).includes(w));

// 3 mauvaises réponses : d'abord le mot déjà confondu, puis même thème, mots qui se ressemblent, longueur proche.
function decoys(all, it, hard, mixed, strict) {
  const dots = bare(it.plain) !== it.plain;   // toutes les réponses avec voyelles, ou toutes sans : sinon la forme trahit la bonne
  const asks = /\?$/.test(it.fr), out = [];
  const near = all.filter(o => (dots || bare(o.plain) === o.plain) && o.fr !== it.fr && o.plain !== it.plain && !twins(o.root, it.root) && !(strict && clash(o, it))).map(o => ({ o, v: (o.id === mixed ? 9 : 0) + (o.th === it.th ? 1 : 0) + (o.x === it.x ? 1 : 0) + (/\?$/.test(o.fr) === asks ? 1 : 0) + (hard ? 1.6 : 0.5) * alike(bare(o.plain), bare(it.plain)) - Math.abs(o.fr.length - it.fr.length) / 25 + Math.random() * 0.8 })).sort((a, b) => b.v - a.v);
  for (const { o } of near) if (out.length < 3 && !out.some(x => x.fr === o.fr || x.plain === o.plain || twins(x.root, o.root))) out.push(o);
  return out;
}
const NONE = { id: "", plain: "Aucun de ces mots", fr: "Aucun de ces mots" };
function ask(s, today) {
  const g = s.run, cards = cardsOf(lexicon()), known = c => !!s.lv[c.id], day = c => (s.rv[c.id] || [0, 0])[1], roots = g.log.map(rootOf);
  const idle = cards.filter(c => !g.log.includes(c.id) && !(g.log.length < 2 && g.prev.includes(c.id))), apart = list => { const far = list.filter(c => !roots.includes(c.root)); return far.length ? far : list; };
  const due = apart(idle.filter(c => known(c) && day(c) <= today)).sort((a, b) => day(a) - day(b)), fresh = apart(idle.filter(c => !known(c) && (!c.x || s.lv[c.root])));
  const grave = g.res.length === SHIFT - 1;   // le 10e patient : une expression
  const retry = cards.find(c => g.again.includes(c.id) && g.log.length - g.log.lastIndexOf(c.id) > 2);   // ratée il y a au moins 2 patients
  let it = grave ? anyOf([...due, ...fresh].filter(c => c.x)) : retry || (due.length && (!fresh.length || Math.random() < 0.7) ? anyOf(due.filter(c => day(c) === day(due[0]))) : anyOf(fresh.slice(0, 8)));
  const free = !it;   // rien à revoir aujourd'hui : on joue sans toucher aux niveaux
  if (free) { const all = apart(idle.length ? idle : cards), ex = all.filter(c => c.x); it = anyOf(grave && ex.length ? ex : all); }
  if (!it) { g.q = null; return; }
  const top = topOf(it), lv = !known(it) ? START : it.x && s.lv[it.id][0] === 3 ? 2 : Math.min(top, s.lv[it.id][0]);
  const dice = known(it) && lv > 1 && lv < 5 && !grave && !free ? Math.random() : 1, none = dice < 0.15;   // « Aucune » : juste 1 fois sur 2 quand elle paraît, et jamais pour une carte nouvelle
  const wrong = lv === 5 ? [] : decoys(cards, it, lv > 1, s.mix[it.id], none), all = lv === 5 ? [] : none ? [NONE, ...wrong] : dice < 0.3 ? [it, NONE, ...wrong.slice(0, 2)] : [it, ...wrong], opts = {};   // 0 est la bonne réponse
  all.map((_, k) => k).sort(() => Math.random() - 0.5).sort((a, b) => (all[a] === NONE) - (all[b] === NONE)).forEach((k, place) => { opts["abcd"[place]] = { k, id: all[k].id, plain: bare(it.plain) !== it.plain ? all[k].he || all[k].plain : all[k].plain, fr: all[k].fr }; });
  g.log.push(it.id); s.asked++;
  g.q = { id: it.id, x: it.x, n: s.asked, lv, top, goal: lv === 5 ? unitsOf(it.plain).join("|") : "", tiles: lv === 5 ? tilesOf(it, cards) : {}, put: "", slip: "", grave, free, none, show: false, he: it.he, tr: it.tr, fr: it.fr, plain: it.plain, opts, bad: -1 };
}
const newShift = (s, today) => { s.run = { prev: s.run ? s.run.log.slice(-2) : [], res: [], lives: LIVES, combo: 0, pts: 0, q: null, over: false, log: [], again: [], miss: {} }; ask(s, today); };
const open = q => q.bad >= 0 || q.show;   // la solution est à l'écran
const times = combo => (combo >= 6 ? 3 : combo >= 3 ? 2 : 1);

// ---------- Les dessins
// Le moniteur : 1 battement par patient. Soigné : un pic. Raté : plat. À venir : pâle.
function monitor(g, w, h) {
  const n = g.res.length, step = 1 / SHIFT, base = 0.72, d = [["M", 0, base]];
  g.res.forEach((r, i) => { const x = i * step; if (r) d.push(["L", x + step * 0.25, base], ["L", x + step * 0.42, 0.08], ["L", x + step * 0.6, 0.94], ["L", x + step * 0.74, base]); d.push(["L", x + step, base]); });
  return ZStack({ align: "topLeading", width: w, height: h, label: g.res.filter(Boolean).length + " patients soignés sur " + n },
    n < SHIFT ? Path({ d: [["M", n * step, base], ["L", 1, base]], stroke: TRACK, lineWidth: 3, lineCap: "round", width: w, height: h }) : null,
    n ? Path({ d, stroke: SUN, lineWidth: 3, lineCap: "round", width: w, height: h, accentable: true }) : null,
    n < SHIFT ? Circle({ fill: SUN, width: 9, height: 9, offset: { x: Math.min(w - 9, Math.max(0, n * step * w - 4.5)), y: base * h - 4.5 } }) : null);
}
// Le patient : son visage suit ta dernière réponse.
function face(mood, s) {
  const pen = { stroke: NIGHT, lineWidth: Math.max(2.5, s / 18), lineCap: "round", width: s, height: s };
  const eyes = { ill: [["M", 0.27, 0.36], ["L", 0.39, 0.46], ["M", 0.39, 0.36], ["L", 0.27, 0.46], ["M", 0.61, 0.36], ["L", 0.73, 0.46], ["M", 0.73, 0.36], ["L", 0.61, 0.46]], well: [["M", 0.26, 0.44], ["Q", 0.33, 0.32, 0.4, 0.44], ["M", 0.6, 0.44], ["Q", 0.67, 0.32, 0.74, 0.44]], wait: [["M", 0.33, 0.37], ["L", 0.33, 0.45], ["M", 0.67, 0.37], ["L", 0.67, 0.45]] }[mood];
  const mouth = { ill: [["M", 0.33, 0.74], ["Q", 0.5, 0.56, 0.67, 0.74]], well: [["M", 0.28, 0.6], ["Q", 0.5, 0.88, 0.72, 0.6]], wait: [["M", 0.36, 0.67], ["L", 0.64, 0.67]] }[mood];
  return ZStack({ width: s, height: s, label: { ill: "Patient malade", well: "Patient guéri", wait: "Patient en attente" }[mood] }, Circle({ fill: mood === "ill" ? "#B7E07A" : SUN, width: s, height: s }), Path({ d: [...eyes, ...mouth], ...pen }));
}
const moodOf = g => (g.q && g.q.bad >= 0 ? "ill" : !g.res.length ? "wait" : g.res[g.res.length - 1] ? "well" : "wait");
const hearts = n => HStack({ spacing: 4, label: n + " vies" }, [0, 1, 2].map(i => Icon("heart", { font: 17, style: "fill", color: i < n ? "#FF9C9C" : TRACK })));
const life = (n, font = 13) => HStack({ spacing: 2, label: n + " vies" }, Icon("heart", { font: 17, style: "fill", color: "#FF9C9C" }), t(n, font, "semibold"));
const key = (label, action, args, o = {}) => Button({ action, args }, t(label, 15, "semibold", { color: KEYINK, height: 36, ...WIDE, background: KEY, cornerRadius: 12, ...o }));

// Une question : ce que l'on lit, et ce que l'on touche
const prompt = q => (open(q) ? q.he : q.lv >= 4 ? q.fr : q.lv === 3 ? q.plain : q.he);
const big = (s, top, two, o = {}) => { const n = bare(s).length; return n <= two[0] ? t(s, top, "bold", { accentable: true, minScale: 0.8, ...LEFT, ...o }) : n <= two[1] ? t(s, 20, "bold", { accentable: true, minScale: 0.8, ...LEFT, ...o }) : t(s, 15, "bold", { accentable: true, lineLimit: 2, minScale: 0.8, ...LEFT, ...o }); };
const choices = q => "abcd".split("").map(c => q.opts[c]).filter(Boolean);
// Sans filet : le mot en cours, de droite à gauche, et les 8 touches
function slots(q, w, h, font) {
  const units = q.goal.split("|"), wide = Math.min(letters(units[0]).length > 1 ? 36 : 28, Math.floor((w - 4 * units.length - 4 * units.filter(u => u[0] === " ").length) / units.length));
  return HStack({ spacing: 4, label: q.put.length + " sur " + units.length }, units.map((u, i) => VStack({ spacing: 0, width: wide, height: h, margin: { trailing: u[0] === " " ? 4 : 0 } }, t(i < q.put.length ? u.trim() : " ", font, "bold", { minScale: 0.7, height: h - 3, accentable: true }), Capsule({ fill: i < q.put.length ? SUN : i === q.put.length ? INK : TRACK, width: wide, height: 3 }))).reverse());
}
function tiles(q, h, font, gap) {
  const b = i => (q.put.includes(i) ? t(" ", font, "semibold", { height: h, ...WIDE, background: { color: INK, opacity: 0.12 }, cornerRadius: 12 }) : Button({ action: "put", args: { i, n: q.n } }, t(q.tiles[i], font, "semibold", { minScale: 0.75, color: KEYINK, textAlign: "center", height: h, ...WIDE, background: KEY, cornerRadius: 12 })));
  return VStack({ spacing: gap, margin: OUT }, ["abcd", "efgh"].map(row => HStack({ spacing: gap }, [...row].map(b))));
}
function answers(q, h, font, few) {
  if (q.lv === 5) return tiles(q, h, h > 40 ? 20 : 15, 8);
  const opts = few ? choices(q).filter(o => o.k < 2) : choices(q), heb = q.lv === 4;
  const b = o => Button({ action: "answer", args: { k: o.k, n: q.n } }, t(heb ? o.plain : o.fr, heb ? font + 2 : o.fr.length > 20 ? 13 : font, "semibold", { minScale: 0.8, color: KEYINK, lineLimit: 2, lineGap: 0, textAlign: "center", padding: { horizontal: 6 }, height: h, ...WIDE, background: KEY, cornerRadius: 12 }));
  if (few || opts.length < 3) return VStack({ spacing: 8, margin: OUT }, opts.map(b));
  return VStack({ spacing: 8, margin: OUT }, HStack({ spacing: 8 }, opts.slice(0, 2).map(b)), HStack({ spacing: 8 }, opts.slice(2).map(b)));
}
const nextLabel = g => (g.lives <= 0 || g.res.length >= SHIFT ? "Fin de garde" : "Suivant");
const lesson = (q, ...kids) => Link(APP + "#/mot/" + encodeURIComponent(rootOf(q.id)), ...kids);
// Après une erreur : la bonne réponse, puis le sens de celle qui a été touchée
const solved = q => (q.lv < 5 || q.plain === bare(q.he) ? q.fr : (q.fr + q.plain).length <= 18 ? q.fr + " = " + q.plain : q.plain);   // au niveau 5, l'orthographe à composer quand les voyelles la cachent
function mended(q, font) {
  const bad = choices(q).find(o => o.k === q.bad), line = (icon, s, weight, color) => HStack({ spacing: 6, align: "top", ...LEFT }, Icon(icon, { font: 17, style: "bold", color }), t(s, font, weight, { lineLimit: 2, lineGap: 0, ...LEFT }));
  return VStack({ align: "leading", spacing: q.slip ? 6 : 2, ...LEFT }, line("check", solved(q), "bold", SUN), q.slip ? line("x", q.slip, "regular", GRAY) : bad && bad.id ? line("x", (bad.fr + bad.plain).length <= 30 && q.fr.length <= 20 ? bad.fr + " = " + bad.plain : q.lv === 4 ? bad.fr : bad.plain, "regular", GRAY) : null);
}
// Le bilan : les cartes ratées, 3 au plus
const missed = (g, font, w) => VStack({ align: "leading", spacing: 6, width: w, frameAlign: "leading" }, ["a", "b", "c"].map(k => g.miss[k]).filter(Boolean).map(m => t(m.fr + " = " + m.he, font, "semibold", { minScale: 0.85, ...LEFT })));
const byLevel = of => HStack({ spacing: 0, ...WIDE }, [1, 2, 3, 4, 5].flatMap(k => [k > 1 ? Spacer({ minLength: 4 }) : null, VStack({ align: "leading", spacing: 6 }, t(of(k), 15, "semibold"), t(LEVELS[k], 13, "regular", { color: GRAY, fixedSize: true }))]));
const daysOf = ctx => { const days = new Set(ctx.state.days); return streak(d => days.has(d) || undefined, dayOf(ctx.now, ctx.timeZone)); };
const healed = g => g.res.filter(Boolean).length;
const plural = (n, one, many = one + "s") => n + " " + (n > 1 ? many : one);

function levelsBlock(s, w) {   // toutes les cartes, 1 point chacune : plus il est vif, plus son niveau est haut
  const n = s.count, seen = Object.values(s.lv).map(v => v[0]).sort((a, b) => b - a).slice(0, n), lv = [...seen, ...Array(n - seen.length).fill(0)], cols = Math.max(17, Math.ceil(n / 5));
  return VStack({ align: "leading", spacing: 12, ...LEFT },
    t(plural(lv.filter(Boolean).length, "carte vue", "cartes vues") + " sur " + n, 15, "semibold"),
    Dots({ data: lv.map(x => x / 5), columns: cols, gap: 0.3, color: SUN, empty: TRACK, width: w, height: Math.ceil(n / cols) * w / cols, label: "Niveau de chaque carte" }),
    byLevel(k => lv.filter(x => x === k).length));
}

// ---------- Mes stats. log[jour] = questions par niveau (4), réussites par niveau (4), gardes, gardes réussies, puis questions et réussites du niveau 5. La garde libre n'y compte que comme garde
const bump = (s, day, i) => { const row = s.log[day] || Array(12).fill(0); row[i] = (row[i] || 0) + 1; s.log[day] = row; const days = Object.keys(s.log); if (days.length > 400) delete s.log[days.sort((a, b) => a - b)[0]]; };
const finish = (s, day) => { s.run.over = true; bump(s, day, 8); if (s.run.lives > 0) bump(s, day, 9); };
const sum = list => list.reduce((a, b) => a + b, 0);
const rate = (ok, n) => (n ? Math.round(100 * ok / n) + "\u00A0%" : "–");
const quiet = (label, action, args, o = {}) => key(label, action, args, { color: INK, background: undefined, border: { color: { color: INK, opacity: 0.35 }, width: 1 }, ...o });
const glyph = (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, style: "bold", color: INK, width: 36, height: 36, cornerRadius: 12, border: { color: { color: INK, opacity: 0.35 }, width: 1 }, ...o }));
const figures = pairs => HStack({ spacing: 8, ...WIDE }, pairs.map(([v, l]) => VStack({ align: "leading", spacing: 6, ...LEFT }, t(v, 15, "bold"), t(l, 13, "regular", { color: GRAY }))));
function week(s, today, w, h) {   // la réussite des 7 derniers jours. Un jour sans partie : un point pâle
  const cell = w / 7;
  return HStack({ spacing: 0, width: w }, [6, 5, 4, 3, 2, 1, 0].map(back => { const day = today - back, row = s.log[day] || Array(12).fill(0), n = sum(row.slice(0, 4)) + (row[10] || 0), ok = sum(row.slice(4, 8)) + (row[11] || 0), name = formatOf("fr-FR", { weekday: "narrow", timeZone: "UTC" }).format(new Date(day * DAY));
    return VStack({ spacing: 4, width: cell }, t(n ? rate(ok, n) : " ", 13, "semibold"), VStack({ spacing: 0, width: 14, height: h, label: n ? rate(ok, n) + " de réussite" : "Pas de partie" }, Spacer({ minLength: 0 }), Capsule({ fill: n ? SUN : TRACK, width: 14, height: n ? Math.max(14, ok / n * h) : 14 })), t(name, 13, back ? "regular" : "bold", { color: back ? GRAY : INK })); }));
}
function stats(s, w, ctx) {
  const f = ctx.family, med = f === "medium", xl = f === "extraLarge", today = dayOf(ctx.now, ctx.timeZone), rows = Object.values(s.log), col = i => sum(rows.map(x => x[i] || 0));
  const worst = Object.values(s.fails).sort((a, b) => b[0] - a[0]).slice(0, 5), pages = xl ? 1 : med ? (worst.length > 3 ? 4 : 3) : 2, page = Math.min(s.page[f], pages - 1);
  const asked = [0, 1, 2, 3, 10].map(col), right = [4, 5, 6, 7, 11].map(col), dues = Object.values(s.rv || {}).map(x => x[1]), later = dues.filter(d => d === today + 1).length, now = dues.filter(d => d <= today).length;
  const known = Object.keys(s.rv || {}).filter(id => s.rv[id][0] >= 2 && s.lv[id] && s.lv[id][0] >= 4).length;   // réussies à leur plus haut niveau, à plusieurs jours d'écart
  const main = figures([[col(9) + " sur " + col(8), col(8) > 1 ? "gardes tenues" : "garde tenue"], [rate(sum(right), sum(asked)), "réussite"], [known + " sur " + s.count, "cartes sues"]]);
  const due = t("À revoir : " + now + " aujourd'hui, " + later + " demain", 15, "regular", { minScale: 0.87, ...LEFT }), levels = byLevel(k => rate(right[k - 1], asked[k - 1]));
  const line = m => t(m[1] + " = " + m[2], 13, "semibold", { minScale: 0.85, ...LEFT });
  const none = t("Aucune carte ratée pour l'instant", 15, "regular", { color: GRAY, ...LEFT }), title = (page === 0 ? "Mes stats" : med && page === 1 ? "Réussite sur 7 jours" : "Les plus ratées");
  const head = HStack({ spacing: 8, height: 36, margin: { top: -4, trailing: -4 } }, face("well", 28), t(title, 17, "semibold", LEFT), pages > 1 ? glyph("caret-right", "Page suivante", "turn", { p: (page + 1) % pages }) : null, glyph("x", "Fermer", "back"));
  if (med) return VStack({ ...root, align: "leading", spacing: 0 }, head, Spacer({ minLength: 8 }), page === 0 ? [main, Spacer({ minLength: 8 }), due] : page === 1 ? week(s, today, w, 36) : worst.length ? VStack({ align: "leading", spacing: 12, ...LEFT }, (page === 2 ? worst.slice(0, 3) : worst.slice(-3)).map(line)) : none, Spacer({ minLength: 0 }));
  const again = VStack({ margin: OUT }, key("Nouvelle garde", "again", undefined, { height: 40 })), label = x => t(x, 15, "regular", { color: GRAY });
  const block = [main, due, VStack({ align: "leading", spacing: 12, ...LEFT }, label("Réussite par niveau"), levels), week(s, today, w, xl ? 40 : 26)];
  const f2 = worst.length > 3 ? 13 : 15, two = m => VStack({ align: "leading", spacing: f2 > 13 ? 8 : 4, ...LEFT }, t(m[1], f2, "semibold", LEFT), t(m[0] + " fois · " + m[2], f2, "regular", { color: GRAY, ...LEFT }));
  if (xl) return VStack({ ...root, align: "leading", spacing: 12 }, head, block, VStack({ align: "leading", spacing: 12, ...LEFT }, label("Les plus ratées"), worst.length ? VStack({ align: "leading", spacing: 8, ...LEFT }, worst.map(line)) : none), Spacer({ minLength: 0 }), again);
  return VStack({ ...root, align: "leading", spacing: 8 }, head, page === 0 ? block : worst.length ? VStack({ align: "leading", spacing: worst.length > 3 ? 8 : 20, ...LEFT }, worst.map(two)) : none, Spacer({ minLength: 0 }), again);
}

function small(s, g) {
  const q = g.q;
  if (g.over) return VStack({ ...root, align: "leading", spacing: 4 }, HStack({ spacing: 8, ...LEFT }, face(g.lives > 0 ? "well" : "ill", 40), t("Garde finie", 13, "semibold")), t(healed(g) + "/" + g.res.length, 28, "bold", { accentable: true }), Spacer({ minLength: 0 }), VStack({ margin: OUT }, key("Rejouer", "again")));
  if (q.lv === 5 && !open(q)) {   // 4 touches à la fois : la bonne et 3 autres, à leur place dans l'ordre des 8
    const goal = q.goal.split("|"), at = q.put.length, left = [..."abcdefgh"].filter(i => !q.put.includes(i)), ok = left.find(i => q.tiles[i] === goal[at].trim());
    const some = [ok, ...[...left, ...left].slice(left.indexOf(ok) + 1).filter((i, k, l) => q.tiles[i] !== q.tiles[ok] && l.indexOf(i) === k).slice(0, 3)].sort();
    const b = i => Button({ action: "put", args: { i, n: q.n } }, t(q.tiles[i], 15, "semibold", { color: KEYINK, textAlign: "center", height: 32, ...WIDE, background: KEY, cornerRadius: 12 }));
    const long = q.fr.length > 17, done = at ? t(goal.slice(0, at).join(""), 13, "bold", { color: SUN, ...LEFT }) : long ? null : t("À composer", 13, "regular", { color: GRAY, ...LEFT });
    return VStack({ ...root, align: "leading", spacing: 0 }, t(q.fr, 13, "bold", { lineLimit: 2, lineGap: 0, height: long ? 33 : 17, ...LEFT }), Spacer({ minLength: 0, maxLength: 8 }), done, Spacer({ minLength: 0 }), VStack({ spacing: long ? 6 : 8, margin: OUT }, HStack({ spacing: 8 }, some.slice(0, 2).map(b)), HStack({ spacing: 8 }, some.slice(2).map(b))));
  }
  const long = bare(prompt(q)).length > 9, tr = t(q.tr, 15, "regular", { color: GRAY, minScale: 0.6, ...LEFT }), line = o => t(prompt(q), long ? 15 : 20, "bold", { accentable: true, minScale: 0.7, ...LEFT, ...o });
  if (open(q)) return VStack({ ...root, align: "leading", spacing: 5 }, line(), q.tr.length > 22 ? null : tr, t(solved(q), 13, "bold", { color: SUN, lineLimit: 2, lineGap: 0, minScale: 0.8, ...LEFT }), Spacer({ minLength: 0 }), VStack({ margin: OUT }, key(nextLabel(g), "next")));
  const status = HStack({ spacing: 6, height: 21, ...WIDE }, q.lv === 1 ? tr : t(q.grave ? "Cas grave" : "Patient " + (g.res.length + 1), 15, "regular", { color: GRAY, ...LEFT }), life(g.lives, 15));
  return VStack({ ...root, align: "leading", spacing: 2 }, long && q.lv !== 1 ? line({ lineLimit: 2, lineGap: 0, height: 40 }) : [status, line()], Spacer({ minLength: 0 }), answers(q, 32, 13, true));
}
function medium(s, g, w, ctx) {
  const q = g.q, side = 118;
  if (g.over && g.miss.a) return VStack({ ...root, align: "leading", spacing: 0 },
    HStack({ spacing: 12, margin: { trailing: -4 } }, face(g.lives > 0 ? "well" : "ill", 40), VStack({ align: "leading", spacing: 6, ...LEFT }, t(healed(g) + " sur " + g.res.length, 20, "bold", { accentable: true }), t(g.pts + " points", 15, "regular", { color: GRAY })), HStack({ spacing: 8 }, glyph("chart-bar", "Mes stats", "stats", { p: 0 }), key("Rejouer", "again", undefined, { width: 92, maxWidth: undefined }))),
    Spacer({ minLength: 8 }), missed(g, 13, w));
  if (g.over) return VStack({ ...root, align: "leading", spacing: 0 },
    HStack({ spacing: 12, ...WIDE }, face(g.lives > 0 ? "well" : "ill", 56), VStack({ align: "leading", spacing: 6, ...LEFT }, t(healed(g) + " soignés sur " + g.res.length, 20, "bold", { accentable: true }), t(g.pts + " points · record " + s.best, 15, "regular", { color: GRAY }), t(plural(daysOf(ctx), "jour") + " d'affilée", 15, "regular", { color: GRAY }))),
    Spacer({ minLength: 8 }), HStack({ spacing: 16, margin: { trailing: -4, bottom: -4 } }, monitor(g, w - 194, 36), HStack({ spacing: 8 }, glyph("chart-bar", "Mes stats", "stats", { p: 0 }), key("Nouvelle garde", "again"))));
  const status = VStack({ align: "trailing", spacing: 4, width: side }, monitor(g, side, 20), HStack({ spacing: 6, width: side }, t(q.grave ? "Cas grave" : q.free ? "Libre" : LEVELS[q.lv], 13, "semibold", LEFT), life(g.lives)));
  if (open(q)) return VStack({ ...root, align: "leading", spacing: 0 },
    HStack({ spacing: 10, height: 50, ...WIDE }, face(moodOf(g), 40), lesson(q, VStack({ align: "leading", spacing: 8, height: 50, ...LEFT }, big(q.he, 20, [14, 14], { lineLimit: 1 }), t(q.tr, 15, "regular", { color: GRAY, minScale: 0.7, ...LEFT }))), life(g.lives)),
    Spacer({ minLength: 6 }), HStack({ spacing: 12, align: "bottom", margin: { trailing: -4 } }, mended(q, 13), VStack({ margin: { bottom: -4 } }, key(nextLabel(g), "next", undefined, { width: 112, maxWidth: undefined }))));
  if (q.lv === 5) return VStack({ ...root, align: "leading", spacing: 0 },
    HStack({ spacing: 10, height: 44, ...WIDE }, face(moodOf(g), 40), VStack({ align: "leading", spacing: 6, ...LEFT }, t(q.fr, 15, "bold", { minScale: 0.87, ...LEFT }), slots(q, w - 90, 20, 15)), life(g.lives)),
    Spacer({ minLength: 0 }), answers(q, 34, 13));
  return VStack({ ...root, align: "leading", spacing: 0 },
    HStack({ spacing: 10, height: 42, ...WIDE }, face(moodOf(g), 40), VStack({ align: "leading", spacing: 0, ...LEFT }, big(prompt(q), q.lv === 1 ? 20 : 28, [6, 10], q.lv === 1 ? { lineLimit: 1, minScale: 0.65 } : {}), q.lv === 1 ? t(q.tr, 15, "regular", { color: GRAY, minScale: 0.7, ...LEFT }) : null), status),
    Spacer({ minLength: 0 }), answers(q, 34, 13));
}
function large(s, g, w, ctx) {
  const q = g.q, xl = ctx.family === "extraLarge", more = xl ? [levelsBlock(s, w)] : [];
  if (g.over) return VStack({ ...root, align: "leading", spacing: xl || g.miss.a ? 12 : 16 }, HStack({ ...WIDE }, t("Garde terminée", 17, "semibold", LEFT), hearts(g.lives)),
    HStack({ spacing: 16, ...WIDE }, face(g.lives > 0 ? "well" : "ill", g.miss.a ? 64 : 84), VStack({ align: "leading", spacing: 4, ...LEFT }, t(healed(g) + " sur " + g.res.length, 34, "bold", { accentable: true }), t("patients soignés", 15, "regular", { color: GRAY }))),
    g.miss.a ? null : monitor(g, w, 52), HStack({ spacing: 8, ...WIDE }, [[g.pts, "points"], [s.best, "record"], [daysOf(ctx), daysOf(ctx) > 1 ? "jours d'affilée" : "jour d'affilée"]].map(([v, l]) => VStack({ align: "leading", spacing: 6, ...LEFT }, t(v, 15, "semibold"), t(l, 13, "regular", { color: GRAY })))),
    g.miss.a ? VStack({ align: "leading", spacing: 12, ...LEFT }, t("À relire", 15, "regular", { color: GRAY }), missed(g, 13, w)) : null, more, Spacer({ minLength: 0 }), HStack({ spacing: 8, margin: OUT }, quiet("Mes stats", "stats", { p: 0 }, { height: 44 }), key("Nouvelle garde", "again", undefined, { height: 44 })));
  const bad = open(q), sub = bad || q.lv === 1 ? q.tr : q.free ? "Garde libre" : q.grave ? "Compte double" : "Niveau " + LEVELS[q.lv], x = times(g.combo);
  const word = q.lv === 5 && !bad ? VStack({ align: "leading", spacing: 8, ...LEFT }, big(q.fr, 28, [12, 18]), slots(q, w - 86, 28, 20)) : VStack({ align: "leading", spacing: 8, ...LEFT }, big(prompt(q), 34, [10, 18]), t(sub, 15, "regular", { color: GRAY, minScale: 0.8, ...LEFT }));
  return VStack({ ...root, align: "leading", spacing: 0 },
    HStack({ height: 22, ...WIDE }, t(q.grave ? "Cas grave" : "Patient " + Math.min(SHIFT, g.res.length + (bad ? 0 : 1)) + " sur " + SHIFT, 17, "semibold", LEFT), hearts(g.lives)),
    Spacer({ minLength: 8 }), monitor(g, w, 48), Spacer({ minLength: 8 }),
    HStack({ spacing: 14, height: 72, ...WIDE }, face(moodOf(g), 72), bad ? lesson(q, word) : word), Spacer({ minLength: 8 }),
    HStack({ height: 20, ...WIDE }, t(plural(g.pts, "point"), 15, "semibold", { contentTransition: "numericText", ...LEFT }), t(x > 1 ? "Série de " + g.combo + " · ×" + x : q.lv === 5 && !bad ? (q.free ? "Garde libre" : LEVELS[5]) : "", 15, "regular", { color: GRAY, fixedSize: true })),
    xl ? Spacer({ minLength: 12 }) : null, more, Spacer({ minLength: 8 }),
    VStack({ height: 116, ...WIDE }, bad ? [mended(q, 13), Spacer({ minLength: 8 }), VStack({ margin: OUT }, key(nextLabel(g), "next", undefined, { height: 40 }))] : answers(q, 54, 15)));
}

const live = (s, n) => { const g = s.run, q = g && g.q; return q && !g.over && !open(q) && q.n === n ? q : null; };
function settle(ctx, ok, k) {
  const s = ctx.state, g = s.run, q = g.q, top = q.top || 4, today = dayOf(ctx.now, ctx.timeZone), old = s.rv[q.id] || [0, 0];
  if (!s.days.includes(today)) s.days = [...s.days, today].slice(-400);
  g.res.push(ok ? 1 : 0);
  if (!ok) s.fails[q.id] = [((s.fails[q.id] || [0])[0]) + 1, q.fr, q.plain];
  if (!q.free) {
    bump(s, today, q.lv === 5 ? 10 : q.lv - 1); if (ok) bump(s, today, q.lv === 5 ? 11 : q.lv + 3);
    s.lv[q.id] = [step(q.lv, ok, q.x, top)];
    s.rv[q.id] = !ok ? [0, today] : q.lv < top ? [0, today + 1] : [Math.min(3, old[0] + 1), today + GAP[old[0]]];
    g.again = g.again.filter(id => id !== q.id); if (!ok) g.again.push(q.id);
  }
  if (ok) { g.combo++; g.pts += 10 * q.lv * times(g.combo) * (q.grave ? 2 : 1); delete s.mix[q.id]; q.show = q.none; }
  else {
    const bad = choices(q).find(o => o.k === k), free = ["a", "b", "c"].find(c => !g.miss[c]);
    g.combo = 0; g.lives--; q.bad = k;
    if (bad && bad.id) { s.mix[q.id] = bad.id; s.mix[bad.id] = q.id; }   // la prochaine fois, face à face
    if (free && !Object.values(g.miss).some(m => m.fr === q.fr)) g.miss[free] = { he: q.plain, fr: q.fr };
  }
  s.best = Math.max(s.best, g.pts);
  if (!open(q)) { if (g.res.length >= SHIFT) finish(s, today); else ask(s, today); }
}

widget = {
  layout: 2,
  initialState: { count: 0, lv: {}, rv: null, mix: {}, asked: 0, run: null, best: 0, days: [], log: {}, fails: {}, page: {}, net: false },   // lv: [niveau]. rv: [palier, jour où la carte revient]. mix: la dernière confusion. fails: [fois, français, hébreu]. page: les stats ouvertes, par format. net: le niveau 5 est en place
  refreshMinutes: 360,
  async load(ctx) {
    const r = await fetch(SRC);
    if (!r.ok) throw new Error("HTTP " + r.status + " for lecons.json: " + (await r.text()).slice(0, 200));
    const data = await r.json(), s = ctx.state;
    if (!data || !Array.isArray(data.vocab)) throw new Error("bad shape of lecons.json");
    const today = dayOf(ctx.now, ctx.timeZone), words = wordsOf(data, today);
    storage.set("words", words); s.count = cardsOf(words).length;
    if (!s.rv) { s.rv = {}; Object.keys(s.lv).forEach((id, i) => { s.rv[id] = [0, s.lv[id][0] > 2 ? today + 1 + i % 3 : today]; }); }   // les mots déjà joués gardent leur niveau. Les mots sus attendent 1 à 3 jours
    if (!s.net) { s.net = true; for (const c of cardsOf(words)) if (s.lv[c.id] && s.lv[c.id][0] === 4 && s.rv[c.id][0] > 0 && topOf(c) === 5) { s.lv[c.id] = [5]; s.rv[c.id] = [0, today]; } }   // déjà réussie au niveau 4 : à composer dès maintenant
    if (!s.run || (!s.run.q && !s.run.over)) newShift(s, today);
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    answer(ctx, { k, n } = {}) { const q = live(ctx.state, n); if (q && q.lv < 5) settle(ctx, k === 0, k); },   // un 2e tap sur une ancienne image ne compte pas
    put(ctx, { i, n } = {}) {   // une touche du niveau 5 : une seule erreur, et le patient est perdu
      const q = live(ctx.state, n); if (!q || q.lv !== 5 || !q.tiles[i] || q.put.includes(i)) return;
      const units = q.goal.split("|"), at = q.put.length;
      if (q.tiles[i] !== units[at].trim()) { q.slip = units.slice(0, at).join("") + (units[at][0] === " " ? " " : "") + q.tiles[i]; settle(ctx, false, 1); }
      else { q.put += i; if (at + 1 === units.length) settle(ctx, true, 0); }
    },
    next(ctx) { const g = ctx.state.run; if (!g || g.over || !g.q || !open(g.q)) return; const today = dayOf(ctx.now, ctx.timeZone); if (g.lives <= 0 || g.res.length >= SHIFT) finish(ctx.state, today); else ask(ctx.state, today); },
    stats(ctx, { p = 0 } = {}) { ctx.state.page[ctx.family] = p; },
    turn(ctx, { p = 0 } = {}) { ctx.state.page[ctx.family] = p; },
    back(ctx) { ctx.state.page = {}; },
    async again(ctx) { if (!lexicon().length || !ctx.state.rv || !ctx.state.net) await widget.load(ctx); ctx.state.page = {}; newShift(ctx.state, dayOf(ctx.now, ctx.timeZone)); },
  },
  leftOut: { small: ["stats", "turn", "back"], extraLarge: ["turn"] },
  render(ctx) {
    const s = ctx.state, g = s.run, w = ctx.width - 40;
    if (!g || (!g.q && !g.over)) return VStack({ ...root, spacing: 8 }, Spacer({ minLength: 0 }), face("wait", ctx.family === "small" ? 52 : 64), Spacer({ minLength: 0 }), VStack({ margin: OUT }, key("Commencer", "again")));
    if (g.over && ctx.family !== "small" && s.page[ctx.family] != null) return stats(s, w, ctx);
    return ctx.family === "small" ? small(s, g) : ctx.family === "medium" ? medium(s, g, w, ctx) : large(s, g, w, ctx);
  },
  lockScreen: {   // la progression de la garde, jamais la réponse
    circular: ctx => { const n = ctx.state.run ? ctx.state.run.res.length : 0; return Gauge({ value: n, max: SHIFT, valueLabel: String(n), label: "Patients", style: "circularCapacity" }); },
    rectangular: ctx => { const g = ctx.state.run, n = g ? g.res.length : 0; return VStack({ align: "leading", spacing: 3, ...LEFT }, Text("La garde", { font: 15, weight: "semibold", lineLimit: 1 }), Text(n + " patients sur " + SHIFT, { font: 15, lineLimit: 1 }), Progress({ value: n, total: SHIFT })); },
    inline: ctx => Text("Garde : " + (ctx.state.run ? ctx.state.run.res.length : 0) + " sur " + SHIFT),
  },
};
