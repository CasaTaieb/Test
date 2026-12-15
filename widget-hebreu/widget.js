// Hébreu médical : une carte du vocabulaire des leçons de la webapp (docs/data/lecons.json).
const SRC = "https://raw.githubusercontent.com/CasaTaieb/Test/main/docs/data/lecons.json";
const APP = "https://casataieb.github.io/Test/";
const LOCALE = "fr-FR";

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const P = (light, dark) => ({ light, dark }), LEFT = { maxWidth: "infinity", frameAlign: "leading" }, WIDE = { maxWidth: "infinity" }, out = (margin, button) => VStack({ margin }, button), LOW = { horizontal: -4, bottom: -4 };
const ACCENT = P("#4323C9", "#B9A4FF");
const { t, second, main, round, box, root, muted } = system({ ground: P("#D7CAFF", "#261A5C"), well: P("#C6B5FB", "#34257A"), ink: P("#1D1045", "#F1ECFF"), gray: P("#1D1045B3", "#F1ECFFB3"), accent: ACCENT, muted: P("#1D1045B0", "#F1ECFF96") });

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
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const clean = s => String(s || "").replace(/~~/g, "").trim();
const wordLink = id => APP + "#/mot/" + encodeURIComponent(id);

// The deck: the words of the lessons up to today, newest lesson first, then the rest of the vocabulary.
function deck(ctx) {
  const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone);
  const past = (s.lessons || []).filter(l => dayOf(l[0], ctx.timeZone) <= today);
  const byId = new Map((s.vocab || []).map(v => [v[0], v])), seen = new Set(), order = [];
  for (const l of past) for (const id of l[1]) if (byId.has(id) && !seen.has(id)) { seen.add(id); order.push(byId.get(id)); }
  for (const v of s.vocab || []) if (!seen.has(v[0])) { seen.add(v[0]); order.push(v); }
  const lesson = past[0] || null, key = lesson ? lesson[0] : "";
  const fresh = s.key === key, i = order.length ? (fresh ? s.idx : 0) % order.length : 0;
  return { lesson, key, order, i, w: order[i] || null, shown: fresh && s.shown };
}
const tagOf = (ctx, d) => d.lesson && d.w && d.lesson[1].includes(d.w[0]) ? "Leçon du " + sayDay(dayOf(d.lesson[0], ctx.timeZone), LOCALE, { day: "numeric", month: "short" }) : "Révision";
const button = (d, o) => d.shown ? main("Suivant", "next", undefined, o) : main("Voir", "reveal", undefined, o);

function empty(ctx) {
  return VStack({ ...root, spacing: 6, align: "center" }, Spacer(),
    Icon("book-open", { font: 28, style: "duotone", color: ACCENT, fill: { color: ACCENT, opacity: 0.3 } }),
    t("Aucun mot", 15, "semibold"), Spacer({ minLength: 4 }),
    round("arrow-clockwise", "Actualiser", "refresh"));
}

// The back of the card: the French, or a hidden band until "Voir".
const answer = (d, font, lines, h) => d.shown
  ? t(d.w[3], font, "semibold", { lineLimit: lines, minScale: 0.8, height: h, ...LEFT, frameAlign: "topLeading" })
  : HStack({ spacing: 6, height: h, ...LEFT, frameAlign: "topLeading" }, Icon("eye-slash", { font: 17, color: muted }), t("Cachée", font, "regular", { color: muted }));

function small(ctx, d) {
  const w = d.w;
  return VStack({ ...root, align: "leading", spacing: 0 },
    t(w[1], 17, "bold", { color: ACCENT, accentable: true, minScale: 0.5, ...LEFT }),
    second(w[2], 15, { minScale: 0.6, padding: { top: 6 }, ...LEFT }),
    VStack({ padding: { top: 6 }, ...LEFT }, answer(d, 13, 2, 34)),
    Spacer({ minLength: 4 }),
    out(LOW, button(d, { ...WIDE, height: 36 })));
}

// Medium: the card's two sides. Front (Hebrew) on the well color, back (French) on the ground.
function medium(ctx, d) {
  const w = d.w, half = Math.round(ctx.width * 0.52);
  return HStack({ ...root, padding: 0, fullBleed: true, spacing: 0, align: "top" },
    VStack({ width: half, maxHeight: "infinity", padding: 20, background: P("#C6B5FB", "#34257A") },
      Link(wordLink(w[0]), VStack({ align: "leading", spacing: 0, ...FULL },
        second(tagOf(ctx, d), 13, LEFT),
        Spacer({ minLength: 4 }),
        t(w[1], 28, "bold", { color: ACCENT, accentable: true, minScale: 0.4, height: 34, ...LEFT }),
        second(w[2], 15, { minScale: 0.7, padding: { top: 6 }, ...LEFT })))),
    VStack({ align: "leading", spacing: 0, ...FULL, padding: 16 },
      round("arrow-clockwise", "Actualiser", "refresh", undefined, { maxWidth: "infinity", frameAlign: "trailing" }),
      VStack({ padding: { horizontal: 4 }, ...LEFT }, answer(d, 13, 3, 52)),
      Spacer({ minLength: 4 }),
      button(d, { ...WIDE, height: 36 })));
}

const TOP = 106;
function top(ctx, d) {
  const w = d.w;
  return VStack({ align: "leading", spacing: 0, height: TOP, maxWidth: "infinity" },
    Link(wordLink(w[0]), VStack({ align: "leading", spacing: 0, ...LEFT },
      t(w[1], 28, "bold", { color: ACCENT, accentable: true, minScale: 0.4, height: 34, ...LEFT }),
      second(w[2], 15, { minScale: 0.7, padding: { top: 6 }, ...LEFT }))),
    Spacer({ minLength: 8 }),
    HStack({ spacing: 12, align: "center", height: 40, maxWidth: "infinity" },
      answer(d, 13, 2, 40),
      out({ trailing: -4 }, button(d, { width: 112, height: 40 }))));
}

function row(v, h) {
  // 1 line: the Hebrew word, then its transliteration when both fit.
  return Link(wordLink(v[0]), HStack({ spacing: 12, height: h, ...LEFT },
    t(v[1], 15, "semibold", { fixedSize: true }),
    v[1].length + v[2].length <= 34 ? second(v[2], 15, LEFT) : Spacer()));
}

// Extra large: where you stand in the deck, 1 dot a word.
const COLS = 20;
function progress(ctx, d) {
  const n = d.order.length, cols = COLS, rows = Math.ceil(n / cols), size = Math.floor((ctx.width - 40) / cols);
  return VStack({ align: "leading", spacing: 8, ...LEFT },
    t("Mot " + (d.i + 1) + " sur " + n, 15, "semibold"),
    Dots({ data: d.order.map((_, k) => (k < d.i ? 0.45 : k === d.i ? 1 : 0)), columns: cols, gap: 0.3, color: ACCENT, today: d.i, height: rows * size, maxWidth: "infinity" }));
}

function big(ctx, d) {
  const xl = ctx.family === "extraLarge", dots = xl ? progress(ctx, d) : null;
  const dotsH = xl ? 18 + 8 + Math.ceil(d.order.length / COLS) * Math.floor((ctx.width - 40) / COLS) + 12 : 0;
  const room = ctx.height - 40 - TOP - 12 - dotsH - 32;
  const n = Math.max(1, Math.floor(room / 36)), h = Math.floor(room / n);
  const rest = d.order.filter(v => v !== d.w).slice(0, 40);
  return VStack({ ...root, align: "leading", spacing: 12 },
    top(ctx, d), dots,
    ZStack({ align: "topTrailing", ...FULL },
      List({ id: "mots", spacing: 0 },
        Header({ height: 32, padding: { trailing: 32 } }, t(d.order.length + " mots", 17, "semibold", { minScale: 0.8, ...LEFT })),
        rest.map(v => row(v, h))),
      round("arrow-clockwise", "Actualiser", "refresh")));
}

widget = {
  layout: 2,
  initialState: { vocab: [], lessons: [], idx: 0, shown: false, key: "", at: 0 },
  refreshMinutes: 360,
  async load(ctx) {
    const r = await fetch(SRC);
    if (!r.ok) throw new Error("HTTP " + r.status + " for lecons.json: " + (await r.text()).slice(0, 200));
    const data = await r.json();
    if (!data || !Array.isArray(data.vocab)) throw new Error("bad shape of lecons.json");
    const s = ctx.state, ids = new Set();
    s.vocab = data.vocab.filter(v => v && v.id && v.he).map(v => { ids.add(v.id); const e = Array.isArray(v.ex) && v.ex[0]; return [v.id, clean(v.he), clean(v.tr), clean(v.fr), e ? [clean(e[0]), clean(e[1]), clean(e[2])] : null]; });
    s.lessons = (Array.isArray(data.lessons) ? data.lessons : []).filter(l => l && l.date)
      .map(l => [l.date, (l.words || []).filter(id => ids.has(id))])
      .sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 40);
    s.at = ctx.now;
  },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    reveal(ctx) { const d = deck(ctx); ctx.state.key = d.key; ctx.state.idx = d.i; ctx.state.shown = true; },
    next(ctx) { const d = deck(ctx); ctx.state.key = d.key; ctx.state.idx = d.order.length ? (d.i + 1) % d.order.length : 0; ctx.state.shown = false; },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh"] },
  render(ctx) {
    const d = deck(ctx);
    if (!d.w) return empty(ctx);
    if (ctx.family === "small") return small(ctx, d);
    if (ctx.family === "medium") return medium(ctx, d);
    return big(ctx, d);
  },
  lockScreen: {
    circular: ctx => { const d = deck(ctx); return VStack({ spacing: 0 }, Icon("book-open", { font: 17, label: "Hébreu" }), Text(d.w ? d.w[1] : "—", { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const d = deck(ctx), w = d.w;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text("Hébreu médical", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(w ? w[1] + "  " + w[2] : "Aucun mot", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(w ? w[3] : "—", { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const w = deck(ctx).w; if (!w) return Text("Hébreu médical"); const s = w[2] + " · " + w[3]; return Text(s.length <= 24 ? s : w[2], { lineLimit: 1, minScale: 0.6 }); },
  },
};
