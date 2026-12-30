// TutorU: who can help with a class. Asks the database only for the classes on screen and keeps the answer for 5 minutes
// (also on the phone, so reopening the app doesn't ask again), instead of downloading every tutor each time.
// Loaded before app.js. Used only with real accounts; the demo keeps its sample people.
const LISTS = {
  KEEP: 5 * 60e3, // how long a class's list counts as fresh
  KEY: 'tutoru-lists-v1',
  at: {}, // class -> when its list was fetched
  got: {}, // helper id -> when that person was fetched
  counts: {}, // class -> how many people can help, for classes whose list isn't here yet
  countsAt: 0,
  failed: {}, // class -> when fetching it went wrong (tried again after 30 seconds)
  asked: new Set(),
  busy: null,
  found: {}, // searched names already looked up
  timer: null,
  isFresh: (when) => !!when && Date.now() - when < LISTS.KEEP,
  loaded: (code) => !LIVE || !DB_HELPERS || !!LISTS.at[code],
  // how many people can help, whether or not the list is here yet
  count(code) {
    if (LISTS.loaded(code)) return tasFor(code).length;
    const me = S.mine && T(S.mine);
    return Math.max(0, (LISTS.counts[code] || 0) - (me && me.courses.includes(code) ? 1 : 0));
  },
  person: (r) => ({
    id: r.id,
    taking: r.taking,
    name: plain(r.name) || 'Tutor',
    kind: r.kind,
    year: r.year || '',
    courses: (r.courses || []).map(plain),
    grades: r.grades,
    rate: r.rate,
    rating: +r.rating,
    reviews: r.reviews_count,
    sessions: r.sessions_count,
    bio: r.bio || '',
    hours: goodHours(r.hours),
    formats: ['In person', 'Zoom'].filter((f) => (r.formats || ['In person']).includes(f)),
  }),
  // adds or updates people; true if anything on screen could look different
  put(rows) {
    let changed = false;
    DB_HELPERS ||= [];
    for (const r of rows) {
      const p = LISTS.person(r),
        old = DB_HELPERS.find((t) => t.id === p.id);
      LISTS.got[p.id] = Date.now();
      if (!old) DB_HELPERS.push(p);
      else if (JSON.stringify(old) === JSON.stringify(p)) continue;
      else Object.assign(old, p);
      changed = true;
    }
    return changed;
  },
  // the database's answer for these classes and people
  take(codes, ids, rows) {
    let changed = LISTS.put(rows);
    const here = new Set(rows.map((r) => r.id));
    // someone who stopped helping with a class leaves its list; someone no longer approved leaves altogether
    for (const t of DB_HELPERS) {
      if (here.has(t.id) || !t.courses.some((c) => codes.includes(c))) continue;
      t.courses = t.courses.filter((c) => !codes.includes(c));
      changed = true;
    }
    const gone = ids.filter((id) => !here.has(id) && id !== S.mine);
    if (gone.length) DB_HELPERS = DB_HELPERS.filter((t) => !gone.includes(t.id));
    ids.forEach((id) => (LISTS.got[id] = Date.now()));
    for (const c of codes) {
      LISTS.at[c] = Date.now();
      delete LISTS.failed[c];
    }
    return changed;
  },
  // what this phone already has, so opening the app doesn't download it again
  have: () => ({ skip: Object.keys(LISTS.at).filter((c) => LISTS.isFresh(LISTS.at[c])), known: DB_HELPERS.filter((t) => LISTS.isFresh(LISTS.got[t.id])).map((t) => t.id).slice(0, 1000), want_counts: !LISTS.isFresh(LISTS.countsAt) }),
  // makes sure these classes and people are here; asks only for what's missing or older than 5 minutes
  async need(codes, ids = []) {
    const uid = DB.uid;
    codes = [...new Set(codes)].filter((c) => c && !LISTS.isFresh(LISTS.at[c]));
    ids = [...new Set(ids)].filter((id) => id && !LISTS.isFresh(LISTS.got[id]));
    if (!codes.length && !ids.length) return false;
    let changed = false;
    // the database answers at most 40 classes and 300 people at a time
    for (let i = 0; i < codes.length || i / 40 < ids.length / 300; i += 40) {
      const cs = codes.slice(i, i + 40),
        ps = ids.slice((i / 40) * 300, (i / 40 + 1) * 300);
      const { data, error } = await (await sbClient()).rpc('tutoru_people', { codes: cs, ids: ps });
      if (error) throw error;
      if (DB.uid !== uid) return false; // signed out meanwhile
      changed = LISTS.take(cs, ps, data.helpers) || changed;
      changed = DB.setTaken(data.helpers.map((r) => r.id), data.taken) || changed;
    }
    LISTS.keep();
    return changed;
  },
  // a screen is showing this class: fetch its list if needed, then show it
  want(code) {
    if (!LIVE || !DB.ready || !TITLES[code] || LISTS.isFresh(LISTS.at[code]) || LISTS.asked.has(code) || Date.now() - (LISTS.failed[code] || 0) < 30e3) return;
    LISTS.asked.add(code);
    if (!LISTS.busy) LISTS.busy = setTimeout(LISTS.fetchAsked); // all the classes one screen asks for go out together
  },
  async fetchAsked() {
    const codes = [...LISTS.asked];
    let changed = !codes.every((c) => LISTS.at[c]);
    try {
      changed = (await LISTS.need(codes)) || changed;
    } catch (e) {
      console.error(e);
      codes.forEach((c) => (LISTS.failed[c] = Date.now()));
    }
    codes.forEach((c) => LISTS.asked.delete(c));
    LISTS.busy = LISTS.asked.size ? setTimeout(LISTS.fetchAsked) : null; // classes opened meanwhile
    if (changed && DB.ready && cur()) {
      stack.forEach(draw);
      syncChrome();
    }
  },
  // search by name: people outside your classes come from the database
  find(q, then) {
    clearTimeout(LISTS.timer);
    q = q.trim().toLowerCase();
    if (!LIVE || !DB.ready || q.length < 2 || /\d/.test(q) || LISTS.isFresh(LISTS.found[q])) return;
    LISTS.timer = setTimeout(async () => {
      const uid = DB.uid;
      const { data, error } = await (await sbClient()).rpc('tutoru_find', { q });
      if (error) return console.error(error);
      if (DB.uid !== uid) return;
      LISTS.found[q] = Date.now();
      if (LISTS.put(data)) {
        await DB.loadTaken(data.map((r) => r.id)).catch(console.error);
        then();
      }
    }, 250);
  },
  // this class's list may be wrong (a request was turned down by the database): fetch it again next time
  expire(id) {
    delete LISTS.got[id];
    for (const c of T(id)?.courses || []) if (LISTS.at[c]) LISTS.at[c] = 1;
  },
  // ---- the copy on this phone ----
  keep() {
    try {
      localStorage.setItem(LISTS.KEY, JSON.stringify({ uid: DB.uid, at: LISTS.at, got: LISTS.got, counts: LISTS.counts, countsAt: LISTS.countsAt, people: DB_HELPERS }));
    } catch {
      localStorage.removeItem(LISTS.KEY); // no room: just ask again next time
    }
  },
  restore(uid) {
    if (DB_HELPERS) return;
    DB_HELPERS = [];
    try {
      const k = JSON.parse(localStorage.getItem(LISTS.KEY));
      if (!k || k.uid !== uid || !Array.isArray(k.people)) return;
      // only what's still fresh comes back
      const at = Object.fromEntries(Object.entries(k.at).filter(([, t]) => LISTS.isFresh(t))),
        got = Object.fromEntries(Object.entries(k.got).filter(([, t]) => LISTS.isFresh(t)));
      Object.assign(LISTS, { at, got, counts: k.counts || {}, countsAt: k.countsAt || 0 });
      DB_HELPERS = k.people.filter((t) => got[t.id]);
    } catch {
      localStorage.removeItem(LISTS.KEY);
    }
  },
  clear() {
    clearTimeout(LISTS.timer);
    LISTS.asked.clear();
    Object.assign(LISTS, { at: {}, got: {}, counts: {}, countsAt: 0, failed: {}, found: {} });
    localStorage.removeItem(LISTS.KEY);
  },
};
