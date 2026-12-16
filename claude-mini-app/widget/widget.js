// 追番小工具：在追幾部，接下來哪幾部有新集數，看完一集可以按「+1 集」。資料在 Google Sheets 的追番表。
const SHEET = "YOUR_SHEET_ID", RANGE = "larry!B2:M300";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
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
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const system = ({ ground, well, ink, gray, accent = ink, muted } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

// 跟追番 App 一樣：近黑底、單一靛藍色。
const INDIGO = "#4F46E5", HI = "#818CF8", WHITE = "#FFFFFF";
const { t, second, hero, pair, round, well, gray, muted, root: base } = system({ ground: "#09090B", well: "#1B1B20", ink: "#EDEDF0", gray: "#EDEDF0B3", muted: "#EDEDF08C", accent: HI });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const WK = ["日", "一", "二", "三", "四", "五", "六"];
const isWatching = st => st === "watching" || st === "";
const epOf = l => String(l || "").replace(/（[^）]*）|\([^)]*\)/g, "").trim();

// 從 Google Sheets 的列整理出在追的作品（只留小工具會畫的欄位）。
function toShows(values) {
  return values.map((r, i) => [r, i + 2]).filter(([r]) => Array.isArray(r) && String(r[0] ?? "").trim() && isWatching(String(r[3] ?? "").trim())).slice(0, 120)
    .map(([r, row]) => ({ r: row, n: String(r[0]).trim().slice(0, 80), p: String(r[1] ?? "").trim().slice(0, 12), a: String(r[2] ?? "").trim().slice(0, 12), d: String(r[9] ?? "").trim().slice(0, 10), l: epOf(r[10]).slice(0, 30) }));
}

// 推算每一部的下一集：今天或之後的日期才算，近的在前。
function view(ctx) {
  const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), shows = s.shows || [];
  const next = shows.map(x => ({ ...x, day: dayOf(x.d, ctx.timeZone) })).filter(x => x.day >= today).sort((a, b) => a.day - b.day || a.n.localeCompare(b.n))
    .map(x => ({ ...x, left: x.day - today, week: x.day - today <= 6 }));
  const nodate = shows.filter(x => !(dayOf(x.d, ctx.timeZone) >= today)).map(x => ({ ...x, day: NaN, left: NaN, week: false }));
  return { today, shows, next, all: [...next, ...nodate].slice(0, 40), week: next.filter(x => x.week).length, loaded: !!s.shows, stale: s.at && ctx.now - s.at > 2 * 60 * 60000 ? s.at : 0 };
}
const md = day => { const p = partsOf(day); return p.month + "." + String(p.n).padStart(2, "0"); };
const when = (x) => isNaN(x.day) ? "沒有更新日期" : x.left === 0 ? "今天" : x.left === 1 ? "明天" : "週" + WK[partsOf(x.day).weekday];
const seen = x => /^\d+$/.test(x.p) ? "看到 " + x.p + (/^\d+$/.test(x.a) ? " / " + x.a : "") : "";
const ep = x => isNaN(x.day) ? [when(x), seen(x)].filter(Boolean).join(" · ") : [when(x), x.l, seen(x)].filter(Boolean).join(" · ");

// 日期徽章：這週的用靛藍，之後的用深灰。
const badge = (x, font, o) => t(isNaN(x.day) ? "未定" : o.two ? md(x.day) + "\n" + (x.left === 0 ? "今天" : "週" + WK[partsOf(x.day).weekday]) : x.left === 0 ? "今天" : md(x.day), font, "semibold", { color: x.week ? WHITE : gray, background: x.week ? INDIGO : well, cornerRadius: 8, textAlign: "center", lineLimit: o.two ? 2 : 1, lineGap: 0, monospacedDigit: true, ...o.box });

// ＋1：跟追番 App 一樣，進度到已播集數（總集數欄）就停；寫入目前進度和最後更新時間。
const num = s => /^\d+$/.test(s) ? +s : NaN;
const canInc = x => !isNaN(num(x.p)) && !(num(x.a) > 0 && num(x.p) >= num(x.a));
const ymd = ctx => { const p = partsOf(dayOf(ctx.now, ctx.timeZone)); return p.year + "/" + String(p.month).padStart(2, "0") + "/" + String(p.n).padStart(2, "0"); };
const canDec = x => num(x.p) > 0;
const armedOn = (ctx, x, op) => { const a = ctx.state.armed; return !!a && a.r === x.r && a.op === op && a.until > ctx.now; };
// 剛按過「加一集」的那部，10 分鐘內旁邊會出現「減一集」，按錯可以退回
const justAdded = (ctx, x) => { const l = ctx.state.last; return !!l && l.r === x.r && l.until > ctx.now; };
const btnText = (w, fill) => ({ font: 13, weight: "semibold", lineLimit: 1, color: WHITE, background: fill, cornerRadius: 8, textAlign: "center", width: w, height: 32 });
const plusOne = (ctx, x, w, short) => { const o = btnText(w, INDIGO);
  if (!x.r) return Spacer({ minLength: 0, width: w, height: 32 });
  if (!isNaN(num(x.p)) && !canInc(x)) return Text("已追平", { ...o, color: HI, background: "clear" });
  return Button({ action: "inc", args: { r: x.r }, hidden: !canInc(x) }, armedOn(ctx, x, "inc") ? Text("再按", o) : short ? Text("加一", o) : Text("加一集", o)); };
const minusOne = (ctx, x, w, short) => { const o = btnText(w, well);
  return Button({ action: "dec", args: { r: x.r }, hidden: !(x.r && justAdded(ctx, x) && canDec(x)) }, armedOn(ctx, x, "dec") ? Text("再按", o) : short ? Text("減一", o) : Text("減一集", o)); };

// 寫回目前進度和最後更新時間（跟追番 App 的 update 一樣，加減都更新日期）。寫之前先確認那一列還是同一部。
async function step(ctx, args, d) {
  const s = ctx.state, x = (s.shows || []).find(v => v.r === args?.r), op = d > 0 ? "inc" : "dec";
  if (!x || (d > 0 ? !canInc(x) : !(canDec(x) && justAdded(ctx, x)))) return;
  const g = await connector.call("get_values", { spreadsheetId: SHEET, range: "larry!B" + x.r });
  const name = String(((g.data && g.data.values) || [])[0]?.[0] ?? "").trim();
  if (name.slice(0, 80) !== x.n) { s.armed = s.last = null; await widget.load(ctx); return; }
  try {
    await connector.call("update_values", { spreadsheetId: SHEET, range: "larry!A" + x.r + ":C" + x.r, values: [[ymd(ctx), name, num(x.p) + d]] });
  } catch (e) { if (e.confirm) { s.armed = { r: x.r, op, until: ctx.now + 20000 }; return; } throw e; }
  x.p = String(num(x.p) + d); s.armed = null;
  if (d > 0) s.last = { r: x.r, until: ctx.now + 10 * 60000 };
}

widget = {
  layout: 2,
  initialState: { shows: null, at: 0, armed: null, last: null },
  refreshMinutes: 60,
  async load(ctx) {
    const r = await connector.call("get_values", { spreadsheetId: SHEET, range: RANGE });
    const d = r.data;
    if (!d || typeof d !== "object") throw new Error("Google Sheets 的回覆看不懂");
    const values = Array.isArray(d.values) ? d.values : d.range && d.values === undefined ? [] : null;
    if (!values) throw new Error("Google Sheets 的回覆沒有資料列");
    ctx.state.shows = toShows(values);
    ctx.state.at = ctx.now;
  },
  timeline(ctx) { const a = ctx.state.armed, l = ctx.state.last;
    return [...midnights(ctx.now), ...(a && a.until > ctx.now ? [{ at: a.until, state: { armed: null } }] : []), ...(l && l.until > ctx.now ? [{ at: l.until, state: { last: null } }] : [])].sort((x, y) => x.at - y.at); },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    async inc(ctx, args) { await step(ctx, args, 1); },
    async dec(ctx, args) { await step(ctx, args, -1); },
  },

  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, v = view(ctx);
    const root = { ...base, spacing: 0, align: "leading", padding: 0 };
    const watching = v.loaded ? v.shows.length + " 部" : "—";
    const weekText = v.loaded ? v.week + " 部" : "—";
    const quiet = v.loaded ? (v.next.length ? "最近 " + md(v.next[0].day) : "沒有排定") : "等表單";
    const title = "在追 " + (v.loaded ? v.shows.length : "—") + " 部";
    const quietNode = v.stale ? Text({ date: v.stale, style: "relative" }, { font: 15, color: muted, lineLimit: 1, minScale: 0.7 }) : second(quiet, 15);
    const refresh = round("arrow-clockwise", "重新整理", "refresh", {}, { frameAlign: "trailing" });
    const empty = (h) => VStack({ align: "leading", spacing: 6, padding: { bottom: 4 }, ...FULL, frameAlign: "bottomLeading" },
      Icon("calendar", { font: 20, style: "duotone", color: HI, fill: { color: HI, opacity: 0.3 } }),
      t(v.loaded ? "清單是空的" : "還沒讀到", 15, "semibold"));
    const list = (title, font, rows, h, trail, to = {}) => v.all.length
      ? ZStack({ align: "topTrailing", ...FULL }, List({ id: "next", spacing: 0 }, Header({ height: 32, padding: { leading: 4, trailing: trail ? 36 : 0 } }, t(title, font, "semibold", { ...LEFT, minScale: 0.87, ...to })), v.all.map(rows)), trail ? refresh : null)
      : ZStack({ align: "topTrailing", ...FULL }, VStack({ align: "leading", spacing: 0, padding: { leading: 4 }, ...FULL }, t(title, font, "semibold", { ...LEFT, height: 32 }), empty(h)), trail ? refresh : null);

    if (f === "small")
      return VStack(root, list(title, 13, x => VStack({ align: "leading", spacing: 4, height: H - 64, maxWidth: "infinity", frameAlign: "topLeading", padding: { leading: 4, bottom: 4 } },
        t(x.n, 15, "semibold", { lineLimit: 2, ...LEFT }),
        second((isNaN(x.day) ? "未定" : x.left === 0 ? "今天" : md(x.day)) + (/^\d+$/.test(x.p) ? " · 看到 " + x.p : ""), 13, LEFT),
        Spacer({ minLength: 0 }), HStack({ spacing: 8 }, minusOne(ctx, x, (W - 52) / 2, true), plusOne(ctx, x, (W - 52) / 2, true))), H - 64, false, { color: gray, weight: "regular" }));

    const heroBlock = (w) => VStack({ align: "leading", spacing: 4, width: w, frameAlign: "topLeading", padding: { leading: 4, top: 2 } }, hero("這週有新集", weekText, 34, { color: HI }), quietNode);

    if (f === "medium")   // 中尺寸：整排清單，標題寫在追幾部、這週幾部有新集
      return VStack(root, list(v.loaded ? "在追 " + v.shows.length + " 部，這週 " + v.week + " 部有新集" : "在追 — 部", 15, x => HStack({ spacing: 10, height: (H - 64) / 2, maxWidth: "infinity", frameAlign: "leading", padding: { bottom: 4 } },
          justAdded(ctx, x) && canDec(x) ? minusOne(ctx, x, 68) : badge(x, 13, { two: true, box: { width: 44, height: 40 } }), pair(x.n, seen(x) || (isNaN(x.day) ? "沒有更新日期" : x.l), 13, LEFT), plusOne(ctx, x, 68)), H - 64, false));

    // 一週的格子：從今天起 7 天，每格寫那天有幾部更新。
    const strip = (w, cell) => {
      const days = daysFrom(v.today, 7), gap = 4, cw = (w - gap * 6) / 7;
      return HStack({ spacing: gap, width: w }, days.map((day, i) => { const c = v.next.filter(x => x.day === day).length;
        return VStack({ spacing: 4, width: cw },
          t(i === 0 ? "今" : WK[partsOf(day).weekday], 13, i === 0 ? "semibold" : "regular", { color: i === 0 ? WHITE : gray, maxWidth: "infinity", textAlign: "center" }),
          ZStack({ width: cw, height: cell }, Capsule({ fill: c ? INDIGO : well }), c ? t(c, 15, "bold", { color: WHITE }) : null)); }));
    };
    const row = (rh) => x => HStack({ spacing: 12, height: rh, maxWidth: "infinity", frameAlign: "leading", padding: { bottom: 4 } },
      justAdded(ctx, x) && canDec(x) ? minusOne(ctx, x, 68) : badge(x, 13, { box: { width: 56, height: 30 } }), pair(x.n, seen(x) || (isNaN(x.day) ? "沒有更新日期" : x.l), 13, LEFT), plusOne(ctx, x, 68));
    const wide = f === "extraWide", xl = f === "extraLarge";
    const top = 88, sw = wide ? 330 : W - 32 - 120 - 14;
    const head = (w) => HStack({ spacing: 14, height: top, align: "top", frameAlign: "topLeading" }, heroBlock(120), VStack({ align: "leading", spacing: 6, width: w, padding: { top: 2 } }, second("未來 7 天", 13), strip(w, 36)));
    // 未來 4 週：每天一格，有幾部更新就多亮（只有大尺寸以上）。
    const month = (w, h) => { const days = daysFrom(v.today, 28), most = Math.max(1, ...days.map(d => v.next.filter(x => x.day === d).length));
      return VStack({ align: "leading", spacing: 8, padding: 12, background: well, cornerRadius: 16, width: w, height: h, frameAlign: "topLeading" },
        HStack({ spacing: 8 }, t("未來 4 週", 13, "semibold", { color: gray }), t(v.next.filter(x => x.left < 28).length + " 集更新", 13, "regular", { color: muted })),
        Dots({ data: days.map(d => { const c = v.next.filter(x => x.day === d).length; return c ? 0.4 + 0.6 * c / most : 0; }), columns: 14, gap: 0.3, shape: "rounded", color: HI, empty: { color: "#EDEDF0", opacity: 0.12 }, today: 0, maxWidth: "infinity", maxHeight: "infinity", label: "未來 4 週每天的更新" })); };

    if (wide) {
      const cw = (W - 32 - 32) / 2;
      const left = VStack({ align: "leading", spacing: 16, width: cw, maxHeight: "infinity", frameAlign: "topLeading" }, head(cw - 134), month(cw, H - 32 - top - 16));
      const lh = H - 32, rh = (lh - 32) / Math.max(1, Math.floor((lh - 32) / 48));
      return HStack({ ...root, spacing: 32, align: "top" }, left, VStack({ spacing: 0, ...FULL }, list(title, 17, row(rh), lh - 32, true)));
    }
    const ob = xl ? 104 : 0, room = H - 32 - top - 8 - (xl ? ob + 16 : 0) - 32, rh = room / Math.max(1, Math.floor(room / 48));
    return VStack(root, head(sw), Spacer({ minLength: 8, maxHeight: 8 }), xl ? month(W - 32, ob) : null, xl ? Spacer({ minLength: 16, maxHeight: 16 }) : null,
      list(title, 17, row(rh), room, true));
  },

  lockScreen: {
    circular: ctx => { const v = view(ctx); return Gauge({ value: v.week, min: 0, max: Math.max(1, v.shows.length), label: "新集", valueLabel: v.loaded ? String(v.week) : "—", style: "circularCapacity" }); },
    rectangular: ctx => { const v = view(ctx), n = v.next[0];
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text("追番", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(v.loaded ? "這週 " + v.week + " 部有新集" : "還沒讀到清單", { font: 15, lineLimit: 1, minScale: 0.6 }),
        Text(n ? md(n.day) + " " + n.n : "在追 " + v.shows.length + " 部", { font: 15, color: "secondary", lineLimit: 1 })); },
    inline: ctx => { const v = view(ctx); return Text(v.loaded ? "追番 這週" + v.week + "部有新集" : "追番"); },
  },
  extraWide: ctx => widget.render(ctx),
  leftOut: { small: ["refresh"], medium: ["refresh"] },
};
