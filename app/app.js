// TutorU: find a TA for any Ohio State class. Plain JS, no build step.
// Signed in, everything is saved in the shared database (DB below); localStorage keeps a copy so the app opens fast.

const CAT = typeof CATALOG !== 'undefined' ? CATALOG : { courses: {}, majors: [], minors: [], core: [] };
const TITLES = { ...BASE_COURSES, ...CAT.courses };
const KEY = 'officehours-v1';
const fresh = () => ({ user: null, year: null, major: null, minor: undefined, classes: [], sessions: [], threads: {}, tutor: null, tab: 'classes',
  mode: null, mine: null, admin: false, reqs: [], tthreads: {}, names: {}, dismissed: [], rated: {} });
let S;
try {
  S = { ...fresh(), ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; // phones saved before a new field existed get its default
} catch {
  S = fresh();
}
// the copy on this device; a full or blocked storage never stops a button from working
const keepCopy = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {
    console.error(e);
  }
};
const save = () => {
  keepCopy();
  if (typeof DB !== 'undefined') {
    DB.edits++;
    DB.syncProfile();
  }
};

/* ---------- courses ---------- */
const SHORT = {
  BUSFIN: 'FIN',
  ACCTMIS: 'ACC',
  BUSOBA: 'OBA',
  BUSML: 'MKT',
  BUSMHR: 'MHR',
  ECON: 'ECO',
  MATH: 'MTH',
  CHEM: 'CHM',
  STAT: 'STA',
  PSYCH: 'PSY',
  PHYSICS: 'PHY',
  BIOLOGY: 'BIO',
  ENGLISH: 'ENG',
  COMM: 'COM',
  POLITSC: 'POL',
  NURSING: 'NUR',
  SPANISH: 'SPA',
  NEUROSC: 'NEU',
  HTHRHSC: 'HTH',
  MOLGEN: 'GEN',
  EEOB: 'EEO',
  MICRBIO: 'MIC',
  HISTORY: 'HIS',
  PHILOS: 'PHI',
  SOCIOL: 'SOC',
  ENGR: 'ENG',
  BUSADM: 'BUS',
  BUSMGT: 'MGT',
};
const course = (code) => {
  const dept = code.split(' ')[0];
  return {
    code,
    title: TITLES[code] || code,
    dept,
    short: SHORT[dept] || dept.slice(0, 3),
  };
};
// The part of a class's name that is only its own (owner, 2026-12-29): "Introduction to Operations Management: Improving
// Competitiveness in Organizations" is "Improving Competitiveness in Organizations". The class's own page shows the full name.
const LEAD_IN = /^(introduction|intro|principles|foundations|fundamentals|elements|survey) (to|of|in) (the )?/i;
const splitTitle = (t) => {
  const m = t.match(/^(.+?)(?:: | - )(.+)$/);
  return m ? [m[1], m[2]] : [t, ''];
};
let SHORT_NAMES = null;
function shortNames() {
  const heads = {},
    out = {},
    used = {};
  for (const t of new Set(Object.values(TITLES))) {
    const [head, own] = splitTitle(t);
    if (own) heads[head] = (heads[head] || 0) + 1;
  }
  for (const [code, t] of Object.entries(TITLES)) {
    const [head, own] = splitTitle(t);
    let n = own.length > 5 && (heads[head] > 1 || LEAD_IN.test(head)) ? own : t;
    n = n.replace(LEAD_IN, '');
    out[code] = n = n[0].toUpperCase() + n.slice(1);
    (used[code.split(' ')[0] + n] ||= new Set()).add(t);
  }
  // two different classes in one department never end up with the same name
  for (const code in out) if (used[code.split(' ')[0] + out[code]].size > 1) out[code] = TITLES[code];
  return out;
}
const shortName = (code) => (SHORT_NAMES ||= shortNames())[code] || TITLES[code] || code;
const num = (code) => parseFloat((code.split(' ')[1] || '0').replace(/[^\d.]/g, '')) || 0;
const byNum = (a, b) => num(a) - num(b) || a.localeCompare(b);

/* ---------- TAs ---------- */
const GEN_INDEX = {};
let DB_HELPERS = null; // TAs and tutors from Supabase once signed in for real; null = not loaded yet (sample people in the demo)
// made-up people and reviews only ever show in the demo (config.js), never to a real visitor: fake reviews are illegal (FTC, 16 CFR 465)
const SAMPLES = (window.TUTORU_CONFIG || {}).emailReady === false;
const allTAs = () => DB_HELPERS || (SAMPLES ? HAND_TAS : []);
function tasFor(code) {
  if (DB_HELPERS) LISTS.want(code); // shows what's here now; a missing or old list is fetched and drawn when it comes
  const hand = allTAs().filter((t) => t.courses.includes(code) && t.id !== S.mine);
  const list = hand.length || DB_HELPERS || !SAMPLES ? hand : generatedTAs(code, course(code).title);
  list.forEach((t) => {
    if (t.id.startsWith('g-')) GEN_INDEX[t.id] = t;
  });
  return [...list].sort(byStars);
}
// highest stars first (then the most reviews); people nobody has rated yet come last
function byStars(a, b) {
  return !!b.reviews - !!a.reviews || b.rating - a.rating || b.reviews - a.reviews;
}
const T = (id) => allTAs().find((t) => t.id === id) || GEN_INDEX[id];
// make sure every TA we have saved is loaded
[...S.classes, ...S.sessions.map((s) => s.cid), ...Object.values(S.threads).map((t) => t.cid)].filter(Boolean).forEach(tasFor);

/* ---------- helpers ---------- */
const $app = document.getElementById('app'),
  $stack = document.getElementById('stack');
const wide = matchMedia('(min-width: 820px)'); // on a computer the tabs sit in a bar at the top
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ic = (n, cls = '') => `<i data-lucide="${n}" class="ic ${cls}"></i>`;
// a new page is built before it is on screen, so its icons are drawn inside it, not looked up in the document
const icons = (root = document) => window.lucide && lucide.createIcons({ root });
const initials = (n) =>
  esc(n)
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
const av = (t, s = 44) => `<span class="av" style="--s:${s}px">${initials(t.name)}</span>`;
// a class is shown by its real number, set like the call number on a library book: subject on top, number under it
const callNo = (code) => {
  const [dept, n = ''] = code.split(' ');
  return `<span class="cn"><small>${esc(dept)}</small> <b>${esc(n)}</b></span>`;
};
// a tear-off calendar date: Wed / 30 / Dec
const dateBox = (at) => {
  const d = new Date(at);
  return `<span class="dt"><small>${DAYS[d.getDay()]}</small> <b>${d.getDate()}</b> <small>${MONTHS[d.getMonth()]}</small></span>`;
};
const clock = (at) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const daysAgo = (at) => Math.round((dayStart(0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
const dayName = (at) => {
  const n = daysAgo(at),
    d = new Date(at);
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? DAYS[d.getDay()] : `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};
const first = (t) => t.name.split(' ')[0];
const price = (t) => (t.rate ? `$${t.rate}/hr` : 'Free');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const startTime = (r) => {
  const [a, b] = r.split(' – ');
  return /AM|PM/.test(a) ? a : a + ' ' + b.slice(-2);
};
const hour24 = t => (parseInt(t) % 12) + (t.endsWith('PM') ? 12 : 0);
const pad2 = n => String(n).padStart(2, '0');
function nextOpen(t) {
  if (!t.hours.length) return 'Message to set a time';
  if (t.taking === false) return 'Not taking requests';
  for (const day of bookDays(t)) {
    const x = slotTimes(t, day.d).find((x) => !isTaken(t, x.at));
    if (x) return `${day.label} ${x.s}`;
  }
  return 'Full this week';
}
function slots(range) {
  const [a, b] = range.split(' – '),
    ap = b.slice(-2),
    pa = /AM|PM/.test(a) ? a.slice(-2) : ap;
  const h = (s, m) => {
    let x = parseInt(s);
    if (m === 'PM' && x !== 12) x += 12;
    if (m === 'AM' && x === 12) x = 0;
    return x;
  };
  const out = [];
  for (let x = h(a, pa); x < h(b, ap); x++) out.push(`${x % 12 || 12}:00 ${x < 12 ? 'AM' : 'PM'}`);
  return out;
}
const dateLong = (d) => `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;

// gives up on a connection that hangs, so no button is stuck on "Sending..." forever
const soon = (work, secs = 20) => Promise.race([work, new Promise((_, no) => setTimeout(() => no(new Error('network')), secs * 1000))]);
// saves that touch the same thing go one after another, in the order they were tapped
let LINE = Promise.resolve();
const inOrder = (go) => {
  const next = () => soon(go()); // one that hangs never holds up the ones behind it
  return (LINE = LINE.then(next, next));
};

/* ---------- free times: students ask for one, the TA or tutor accepts it ---------- */
const TAKEN = new Set(); // "helperId|time" already asked for by any student (from the database)
const dayStart = (i) => {
  const d = new Date();
  d.setDate(d.getDate() + i);
  d.setHours(0, 0, 0, 0);
  return d;
};
// one-hour times a TA has free on this day, from their weekly hours (past times left out)
function slotTimes(t, d) {
  const out = [];
  t.hours
    .filter((h) => h[0] === DAYS[d.getDay()])
    .forEach((h) =>
      slots(h[1]).forEach((s) => {
        const at = new Date(d);
        at.setHours(hour24(s), 0, 0, 0);
        if (at > Date.now()) out.push({ s, at, place: h[2] });
      }),
    );
  return out;
}
function isTaken(t, at) {
  const ms = +at;
  if (S.sessions.some((s) => s.ta === t.id && s.at === ms && !['declined', 'cancelled'].includes(s.status))) return true;
  if (DB_HELPERS) return TAKEN.has(t.id + '|' + ms);
  return hashStr(t.id + ms) % 3 === 0; // sample data: some times look taken
}
const whenLabel = (at) => {
  const d = new Date(at),
    n = Math.round((new Date(d).setHours(0, 0, 0, 0) - dayStart(0)) / 864e5);
  return `${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : dateLong(d)} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};
const sesStatus = (s) => s.status || 'booked';
const isPast = (s) => (s.at || 0) + 36e5 <= Date.now(); // an hour after it starts, a session is over
const norm = (s) => s.toLowerCase().replace(/[\s.&,:'-]/g, '');
const stars = (n) => `<div class="stars">${ic('star').repeat(n)}</div>`;
const plural = (n, w) => (w === 'person' ? `${n} ${n === 1 ? 'person' : 'people'}` : `${n} ${w}${n === 1 ? '' : w.endsWith('s') ? 'es' : 's'}`);
/* ---------- year, programs and which classes come first ---------- */
const STUDY_YEARS = [
  ['1', 'Freshman', 'First year'],
  ['2', 'Sophomore', 'Second year'],
  ['3', 'Junior', 'Third year'],
  ['4', 'Senior', 'Fourth year or later'],
  ['g', 'Grad student', "Master's, PhD or professional school"],
];
const yearName = () => (STUDY_YEARS.find((y) => y[0] === S.year) || [])[1];
const isGrad = () => S.year === 'g';
const programList = () => (isGrad() ? CAT.gradPrograms || [] : CAT.majors);
const minorList = () => (isGrad() ? CAT.gradMinors || [] : CAT.minors);
const majorObj = () => programList().find((m) => m.name === S.major);
const minorObj = () => minorList().find((m) => m.name === S.minor);
let SUBJ_INDEX = null;
function subjectCodes(sub) {
  if (!SUBJ_INDEX) {
    SUBJ_INDEX = {};
    for (const c of Object.keys(TITLES)) (SUBJ_INDEX[c.split(' ')[0]] ||= []).push(c);
  }
  return SUBJ_INDEX[sub] || [];
}
// A program's classes: the ones on its official sheet, then every class in its departments
// (undergrad: below 6000; grad: 5000 and up).
const PROG_CACHE = new Map();
function progCourses(p, grad = isGrad()) {
  if (!p) return [];
  if (!PROG_CACHE.has(p)) PROG_CACHE.set(p, {});
  const box = PROG_CACHE.get(p),
    key = grad ? 'g' : 'u';
  if (!box[key]) {
    const all = (p.subjects || []).flatMap(subjectCodes);
    let dept = all.filter((c) => (grad ? num(c) >= 5000 : num(c) < 6000));
    if (grad && dept.length < 3) dept = all; // a few small departments only teach lower-level classes
    box[key] = [...new Set([...(p.courses || []), ...dept])].filter((c) => TITLES[c]);
  }
  return box[key];
}
// 0 = right for your year, 1 = the year after, 2 = later, 3 = earlier years (already behind you)
function fit(code) {
  const lv = Math.floor(num(code) / 1000);
  if (isGrad()) return lv >= 6 ? 0 : lv === 5 ? 1 : 3;
  const y = +S.year;
  if (!y) return 0;
  if (lv === y) return 0;
  if (lv === y + 1 || (y === 4 && lv === 5)) return 1;
  return lv > y ? 2 : 3;
}
const byFit = (a, b) => fit(a) - fit(b) || byNum(a, b);

/* ---------- navigation ---------- */
const stack = [];
const cur = () => stack[stack.length - 1];
function make(fn, args = []) {
  const el = document.createElement('section');
  el.className = 'screen';
  el._fn = fn;
  el._args = args;
  draw(el);
  return el;
}
function draw(el) {
  const st = el.scrollTop,
    inner = el.querySelector('.fill, .tiles.areas')?.scrollTop, // setup lists scroll inside their card
    side = el.querySelector('.chatlist')?.scrollTop, // the list of chats beside a chat scrolls by itself
    lists = [...el.querySelectorAll('.scrolls')].map((x) => x.scrollTop); // and so do the lists on Messages and of sessions
  // a redraw (a new message, a refresh) never wipes what someone is typing
  const box = el.querySelector('.composer input, [data-input], [data-own]:focus'),
    kept = box && { v: box.value, on: document.activeElement === box };
  const row = el.querySelector('.ctiles')?.scrollLeft; // and the row of classes, sideways
  el.innerHTML = el._fn(...el._args);
  // a page sits straight on the screen, and the class wall fades into it at the top (owner, 2026-12-29: no "bubbles");
  // setup and sign-up are the same without the menu, a chat stays plain
  const glass = !el.querySelector('.onboard, .chat, .a-bar');
  el.classList.toggle('glass', glass);
  if (glass) {
    const pane = document.createElement('div');
    pane.className = 'pane';
    pane.append(...[...el.childNodes].filter((n) => !(n.matches && n.matches('.mbrand, .nav, .actionbar, .bottom-cta'))));
    el.insertBefore(pane, el.querySelector(':scope > .actionbar, :scope > .bottom-cta'));
  }
  icons(el);
  el.scrollTop = st;
  if (inner) (el.querySelector('.fill, .tiles.areas') || {}).scrollTop = inner;
  if (side) (el.querySelector('.chatlist') || {}).scrollTop = side;
  el.querySelectorAll('.scrolls').forEach((x, i) => (x.scrollTop = lists[i] || 0));
  if (row) (el.querySelector('.ctiles') || {}).scrollLeft = row;
  const now = kept && el.querySelector('.composer input, [data-input], [data-own]');
  if (now && (kept.v || now.dataset.own)) {
    now.value = kept.v;
    if (now.dataset.input || now.dataset.own) now.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (now && kept.on) now.focus({ preventScroll: true });
}
function syncChrome() {
  const top = cur();
  if (!top) return;
  icons(); // a new page is drawn before it's on screen, so its icons are put in here
  const setup = !S.user || (tutorView() && !S.mine) || !!top.querySelector('.onboard');
  $app.classList.toggle('setup', setup); // signing in or setting up: no tabs at all
  $app.classList.toggle('notabs', setup || !!top.querySelector('.chat'));
  // only decoration: the app works without it. It drifts on the main pages and in setup, and holds still under anything else.
  if (typeof WALL !== 'undefined') WALL.set(true, !sheetEl && !top.querySelector('.chat') && (stack.length === 1 || !!top.querySelector('.onboard')));
  $app.classList.toggle('flat', !top.querySelector('.chat')); // the wall only shows at the top corner
  $app.classList.toggle('down', top.scrollTop > 8); // and goes once the page is scrolled under it
  document.getElementById('topcover').classList.toggle('on', !top.classList.contains('pushed') && top.scrollTop > 8);
  drawTabs();
  classBar();
  syncAddress();
  askRating();
}
// The address only says tutoruapp.com, on every page (owner, 2026-12-30). Which page is open is kept in the browser's history
// (state.app) instead, so refresh and back still work: see the first script in app/index.html (it sets NAMED) and in
// website/wow/3-wall.html. Every history step the app makes has to go through step(), or a refresh there opens the website.
const PLACES = { classes: 'classes', messages: 'messages', profile: 'profile', today: 'today', tmsgs: 'messages', listing: 'listing' };
let linked = false; // true once the address they came in on has been read (boot)
const step = (state) => history.pushState({ app: (history.state && history.state.app) || 'start', ...state }, '');
function syncAddress() {
  if (!NAMED || !linked || !cur()) return;
  const setup = !S.user || (tutorView() && !S.mine) || !!stack[0].querySelector('.onboard'); // signing in or setting up
  const app = setup ? 'start' : PLACES[S.tab] || 'classes';
  if ((history.state || {}).app !== app) history.replaceState({ ...history.state, app }, '');
}
window.addEventListener('popstate', () => setTimeout(syncAddress)); // an older step may still hold another page's name
function setRoot(fn, args = []) {
  if (stack.length > 1) history.go(1 - stack.length); // the browser's back button starts again from here
  stack.splice(0).forEach((s) => s.remove());
  const el = make(fn, args);
  el.classList.add('fade');
  $stack.append(el);
  stack.push(el);
  requestAnimationFrame(() => el.classList.remove('fade'));
  syncChrome();
}
function push(fn, ...args) {
  const prev = cur(),
    el = make(fn, args);
  el.classList.add('pushed', 'off-right');
  $stack.append(el);
  stack.push(el);
  el.getBoundingClientRect();
  el.classList.remove('off-right');
  if (prev) {
    prev.classList.add('behind');
    prev.inert = true; // a covered page takes no clicks
  }
  if (el.querySelector('.chat')) el.scrollTop = 1e6;
  step({ depth: stack.length - 1 });
  syncChrome();
}
// one screen takes the place of another; the browser's back button still goes to the one underneath
function swap(fn, ...args) {
  const el = make(fn, args),
    side = cur().querySelector('.chatlist')?.scrollTop;
  el.classList.add('pushed');
  stack.pop().remove();
  $stack.append(el);
  stack.push(el);
  if (el.querySelector('.chat')) el.scrollTop = 1e6;
  if (side) (el.querySelector('.chatlist') || {}).scrollTop = side;
  syncChrome();
}
function pop(fromBrowser) {
  if (stack.length < 2) return;
  if (fromBrowser !== true) history.back();
  const el = stack.pop(),
    under = cur();
  el.inert = true; // the page on its way out takes no more clicks
  under.inert = false;
  draw(under); // it may have changed while covered (a message sent from the chat on top)
  el.style.transition = '';
  under.style.transition = '';
  el.getBoundingClientRect();
  requestAnimationFrame(() => {
    el.style.transform = '';
    under.style.transform = '';
    el.classList.add('off-right');
    under.classList.remove('behind');
  });
  setTimeout(() => el.remove(), 520);
  syncChrome();
}
// Year, major and minor can be several pages deep when opened from Profile: this goes straight back to it.
function popAll() {
  if (stack.length < 3) return pop();
  history.go(1 - stack.length);
  stack.splice(1, stack.length - 2).forEach((s) => s.remove());
  pop(true);
}
// The browser's (or Android's) back button does the same as the app's: closes the sheet, then goes back a screen.
window.addEventListener('popstate', (e) => {
  const depth = (e.state && e.state.depth) || 0;
  if (sheetEl && depth === stack.length - 1 && !(e.state && e.state.sheet) && Date.now() - sheetBack > 300) {
    if (sheetHeld) return step({ depth, sheet: true });
    sheetStep = false;
    return closeSheet();
  }
  if (depth < stack.length - 1) {
    if (sheetEl) {
      if (!sheetHeld) {
        sheetStep = false;
        closeSheet();
      }
      return step({ depth: stack.length - 1, sheet: !!sheetEl });
    }
    while (stack.length - 1 > depth) pop(true);
  }
});
function changed() {
  save();
  stack.slice(0, -1).forEach(draw);
  syncChrome();
}
function redrawTop() {
  draw(cur());
  syncChrome();
  keepSession();
}

const TABS = [
  ['classes', 'book-open', 'Classes'],
  ['messages', 'message-circle', 'Messages'],
  ['profile', 'user-round', 'Profile'],
];
// what a tutor sees instead (same app, same sign-in)
const TTABS = [
  ['today', 'calendar-check', 'Today'],
  ['tmsgs', 'message-circle', 'Messages'],
  ['listing', 'user-round', 'My listing'],
];
// tutor view: an approved TA/tutor, or someone who signed up as a tutor, unless they switched to student
const tutorView = () => !!S.user && S.mode !== 'student' && (!!S.mine || S.user.role === 'tutor');
let tabsDrawn = '';
function drawTabs() {
  const tv = tutorView();
  const unread = Object.values(tv ? S.tthreads : S.threads).filter((t) => t.unread).length,
    asks = S.reqs.filter((r) => r.status === 'pending' && r.at > Date.now()).length;
  const dot = (k) =>
    (k === 'messages' || k === 'tmsgs') && unread ? unread : k === 'today' && asks ? asks : 0;
  // the logo shows on a computer and always goes to the website's home page
  const logo = `<a class="brand" href="../?home" aria-label="TutorU home page"><img class="tu" src="icons/tu.svg" alt=""><img class="word" src="icons/wordmark.svg" alt=""></a>`;
  const html = logo + (tv ? TTABS : TABS)
    .map(([k, i, l]) => `<button class="t-${k} ${S.tab === k ? 'on' : ''}" ${S.tab === k ? 'aria-current="page"' : ''} data-act="tab" data-k="${k}">${ic(i)}<span>${l}</span>${dot(k) ? `<span class="dot">${dot(k)}</span>` : ''}</button>`)
    .join('');
  if (html === tabsDrawn) return; // redrawing the same tabs under someone's finger would lose their tap
  document.getElementById('tabbar').innerHTML = tabsDrawn = html;
  icons();
}
// on a computer the bar opens while a mouse is over it or the keyboard is in it; a tap on a tablet doesn't leave it open
{
  const bar = document.getElementById('tabbar');
  bar.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && bar.classList.add('wide'));
  bar.addEventListener('pointerleave', () => bar.classList.remove('wide'));
  bar.addEventListener('focusin', (e) => e.target.matches(':focus-visible') && bar.classList.add('wide'));
  bar.addEventListener('focusout', (e) => !bar.contains(e.relatedTarget) && !bar.matches(':hover') && bar.classList.remove('wide'));
}
const ROOTS = { classes: home, messages: inbox, profile, today: todayScreen, tmsgs: tInbox, listing };
// Ohio State semester for a date (roughly: Spring starts after autumn finals, Summer mid-May, Autumn mid-August).
function termNow(d = new Date()) {
  const y = d.getFullYear(),
    md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 1218) return `Spring ${y + 1}`;
  if (md < 508) return `Spring ${y}`;
  if (md < 812) return `Summer ${y}`;
  return `Autumn ${y}`;
}
function start() {
  if (S.user && !S.user.verified) S = fresh(); // sign-ins from before email confirmation start over
  // Classes are per semester: once a new one starts, they pick their new classes before finding TAs.
  if (S.user && S.classes.length) {
    if (!S.term) S.term = termNow();
    else if (S.term !== termNow()) {
      S.lastClasses = S.classes;
      S.classes = [];
      S.term = termNow();
      S.tab = 'classes';
      save();
    }
  }
  if (!S.user) return setRoot(signin);
  if (tutorView()) {
    if (!S.mine) return setRoot(tutorStart);
    if (!TTABS.some((t) => t[0] === S.tab)) S.tab = 'today';
    return setRoot(ROOTS[S.tab]);
  }
  if (!TABS.some((t) => t[0] === S.tab)) S.tab = 'classes';
  const unsure = !S.year || !S.major || !majorObj() || S.minor === undefined,
    setup = unsure || !S.classes.length;
  if (setup && (unsure || !S.lastClasses)) {
    setRoot(levelStep, [false]);
    if (!S.year) return;
    if (!isGrad()) push(yearStep, false);
    push(majorStep, false);
    if (!S.major || !majorObj()) return;
    push(minorStep, false);
    if (S.minor !== undefined) push(classesStep, false);
  } else if (setup) setRoot(classesStep, [false]);
  else setRoot(ROOTS[S.tab] || home);
}
const nav = (back, title) =>
  `<div class="nav"><button class="back" data-act="back">${ic('chevron-left')}<span>${esc(back)}</span></button><span class="nav-title">${esc(title)}</span><span></span></div>`;

/* ---------- while the account loads, or when it can't ---------- */
const loadingScreen = () => `<div class="onboard"><div class="empty waiting"><img class="app-logo" src="icons/logo.svg" alt="">Loading your classes…</div></div>`;
const offlineScreen = () => `<div class="onboard"><div class="empty">${ic('wifi-off')}<h3>Couldn't connect</h3>Check your internet, then try again.<br><button class="btn primary" data-act="retry">Try again</button></div></div>`;

/* ---------- shared pieces ---------- */
function classRow(code) {
  const c = course(code),
    n = LISTS.count(code);
  return `<button class="row has-sq" data-act="openClass" data-id="${code}">${callNo(code)}<span class="rt"><b class="two">${esc(shortName(c.code))}</b><span>${n ? plural(n, 'person') : noOne(code)}</span></span>${ic('chevron-right', 'chev')}</button>`;
}
// one person: their name, their price and when they're next open (owner, 2026-12-30: "so much stuff that I have to look at")
function taRow(t, code) {
  return `<button class="row has-av" data-act="openTA" data-id="${t.id}" data-cid="${code || t.courses[0]}">${av(t)}<span class="rt"><b>${esc(t.name)}</b><span>${price(t)} · ${openLine(t)}</span></span><span class="rating">${t.reviews ? ic('star') + t.rating.toFixed(1) : 'New'}</span></button>`;
}
const searchField = (ph) =>
  `<label class="searchbar">${ic('search')}<input type="search" data-input="q" placeholder="${ph}" autocomplete="off"><button class="clear" data-act="clearQ">${ic('circle-x')}</button></label>`;
const allCodes = () => Object.keys(TITLES);
const CODE_INDEX = {};
const codeIndex = (c) => (CODE_INDEX[c] ||= norm(c + TITLES[c]) + ' ' + norm(course(c).short + c.split(' ')[1]));
function results(q) {
  const n = norm(q);
  if (!n) return '';
  const cs = allCodes()
    .filter((c) => codeIndex(c).includes(n))
    .sort(byFit)
    .slice(0, 25);
  const pool = [...allTAs(), ...S.classes.flatMap(tasFor)].filter((t, i, a) => a.indexOf(t) === i && t.id !== S.mine);
  const ts = pool.filter((t) => norm(t.name).includes(n));
  if (!cs.length && !ts.length) return `<div class="empty">${ic('search-x')}<h3>No matches</h3>Try a course code like FIN 3220 or a TA's name.</div>`;
  return (
    (cs.length ? `<h2 class="glabel">Classes</h2><div class="group">${cs.map(classRow).join('')}</div>` : '') +
    (ts.length ? `<h2 class="glabel">Tutors</h2><div class="group">${ts.map((t) => taRow(t)).join('')}</div>` : '')
  );
}
const myTAs = () => {
  const seen = new Set(),
    out = [];
  for (const c of S.classes)
    for (const t of tasFor(c))
      if (!seen.has(t.id)) {
        seen.add(t.id);
        out.push([t, c]);
      }
  return out;
};

/* ---------- onboarding ---------- */
/* ---------- email sign-in (students and tutors pick their school, then confirm its email) ---------- */
const CFG = window.TUTORU_CONFIG || {};
const LIVE = !!(CFG.supabaseUrl && CFG.supabaseKey && CFG.emailReady);
const CODE_LEN = CFG.codeLength || 6;
const RESEND_WAIT = 60;
// Same accounts as the website. mode: 'welcome' (Sign up / Log in buttons), 'signup' (name, school email, password, then a code),
// 'login' (email + password) or 'reset' (a code, then a new password). step: 'email', 'code' or 'newpw'.
// Signing up starts with their school (schools.js; owner, 2026-12-29); later: the one they picked that isn't open yet.
const AUTH = { mode: 'welcome', step: 'email', school: null, later: '', role: 'student', asked: false, first: '', last: '', email: '', pw: '', showPw: false, id: '', sentAt: 0, busy: false, err: '', testCode: '' };
const fullName = () => `${AUTH.first.trim()} ${AUTH.last.trim()}`.trim();
// Links ending in #login, #signup or #tutor (sign up as a tutor) open that form.
function authFromLink() {
  const h = location.hash.slice(1);
  if (!['login', 'signup', 'tutor'].includes(h)) return;
  AUTH.mode = h === 'login' ? 'login' : 'signup';
  if (h === 'tutor') Object.assign(AUTH, { role: 'tutor', asked: true });
  history.replaceState(history.state, '', location.pathname + location.search);
}
// The door they came in by picks the page: /messages opens Messages, and so on. The website's My classes button opens /classes: always the
// Classes page, never the page that was open last (app/#classes is the older link). Someone who both tutors and takes classes
// gets their student side there; a tutor with no classes gets Today. A page they don't have leaves them where they were.
function pageFromLink() {
  const old = location.hash === '#classes',
    page = old ? 'classes' : NAMED ? history.state.app : location.pathname.split('/').pop();
  if (old) history.replaceState(history.state, '', location.pathname + location.search);
  if (!S.user) return;
  if (page === 'classes') {
    if (tutorView() && S.classes.length) S.mode = 'student';
    S.tab = tutorView() ? 'today' : 'classes';
  } else {
    const tab = (tutorView() ? TTABS : TABS).find(([k]) => PLACES[k] === page);
    if (!tab) return;
    S.tab = tab[0];
  }
  save();
}
// Keeps what was typed when the screen redraws.
function authKeep() {
  for (const k of ['first', 'last', 'email', 'pw']) {
    const el = document.getElementById(k);
    if (el) AUTH[k] = el.value;
  }
}
let sb = null;
function sbClient() {
  if (sb) return Promise.resolve(sb);
  return new Promise((ok, no) => {
    const go = () => ok((sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey)));
    if (window.supabase) return go();
    const tag = document.createElement('script');
    tag.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js';
    tag.onload = go;
    tag.onerror = () => no(new Error("Couldn't reach the sign-in service. Check your connection and try again."));
    document.head.append(tag);
  });
}
function authError(e) {
  const m = String((e && e.message) || e);
  if (/invalid login credentials/i.test(m)) return 'That email or password is wrong. Try again, or tap Forgot password.';
  if (/email not confirmed/i.test(m)) return "Confirm your email first: tap Forgot password and we'll send you a code.";
  if (/different from the old password/i.test(m)) return "Use a password you haven't used here before.";
  if (/password should be|weak password/i.test(m)) return 'Use at least 8 characters for your password.';
  if (/expired|invalid|token/i.test(m)) return 'That code is wrong or has expired. Use the newest email, or send a new code.';
  if (/after \d+ seconds|rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then send a new code.';
  if (/signups not allowed|user not found|otp_disabled/i.test(m)) return 'No TutorU account uses that email yet. Tap Sign up below.';
  if (/database error saving new user/i.test(m)) return 'You already have a TutorU account. Log in instead.'; // the database's one-account rule
  if (/fetch|network|reach/i.test(m)) return "Couldn't reach the sign-in service. Check your connection and try again.";
  return m;
}
const MAIL = {
  // Sign up makes the account (name and role go with it); Log in only works for an account that already exists.
  async send(email, role) {
    if (!LIVE) {
      AUTH.testCode = String(Math.floor(10 ** (CODE_LEN - 1) + Math.random() * 9 * 10 ** (CODE_LEN - 1)));
      return;
    }
    const signup = AUTH.mode === 'signup';
    const options = signup ? { shouldCreateUser: true, data: { role, first_name: AUTH.first.trim(), last_name: AUTH.last.trim(), name: fullName() } } : { shouldCreateUser: false };
    const { error } = await (await sbClient()).auth.signInWithOtp({ email, options });
    if (error) throw error;
  },
  // One account per person: does this name.# have one already, at either of the school's addresses? Nothing = no; otherwise
  // { email, done }. If the question can't be asked, sign-up carries on: the database itself still refuses a second account.
  async account(email) {
    if (!LIVE) return null;
    try {
      const { data, error } = await (await sbClient()).rpc('tutoru_account', { mail: email });
      return error ? null : data;
    } catch {
      return null;
    }
  },
  async verify(email, code) {
    if (!LIVE) {
      if (code !== AUTH.testCode) throw new Error('invalid');
      return;
    }
    const c = await sbClient();
    const { data, error } = await c.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) throw error;
    // Someone who signs up with an email that already had an account still gets the name they just typed.
    if (AUTH.mode === 'signup' && fullName() && data?.user?.user_metadata?.name !== fullName())
      await c.auth.updateUser({ data: { first_name: AUTH.first.trim(), last_name: AUTH.last.trim(), name: fullName() } }).catch(() => {});
  },
  async login(email, password) {
    if (!LIVE) return;
    email = (await MAIL.account(email))?.email || email; // name.1 alone: they may have signed up with their other school address
    const { error } = await (await sbClient()).auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async setPassword(password) {
    if (!LIVE) return;
    const { error } = await (await sbClient()).auth.updateUser({ password });
    if (error && !(AUTH.mode === 'signup' && /different from the old password/i.test(error.message))) throw error;
  },
  async signOut() {
    if (LIVE) await (await sbClient()).auth.signOut().catch(() => {});
  },
};
const waitLeft = () => Math.max(0, RESEND_WAIT - Math.floor((Date.now() - AUTH.sentAt) / 1000));
const resendLabel = () => (waitLeft() ? `Resend code in ${waitLeft()}s` : 'Resend code');
setInterval(() => {
  const b = document.getElementById('resend');
  if (b) {
    b.textContent = resendLabel();
    b.disabled = !!waitLeft();
  }
}, 1000);

function signin() {
  if (AUTH.step === 'code') return codeStep();
  if (AUTH.step === 'newpw') return newpwStep();
  if (AUTH.mode === 'reset') return resetStep();
  if (AUTH.mode === 'signup') return AUTH.later ? laterStep() : !AUTH.school ? schoolStep() : AUTH.asked ? signupStep() : roleStep();
  if (AUTH.mode === 'login') return loginStep();
  return `<div class="onboard welcome">
    <div class="card">
      <img class="app-logo" src="icons/logo.svg" alt="TutorU">
      <h1>Every class has someone who <em>already aced it.</em></h1>
      <p class="lede">Find a TA for any class you’re taking.</p>
      <button class="btn primary block" data-act="authMode" data-m="signup">Sign up</button>
      <button class="btn secondary block" data-act="authMode" data-m="login">Log in</button>
    </div>
  </div>`;
}
// The top of every sign-up and setup page: back, and how far along they are (no bar when it's opened from Profile).
const setNav = (act, x = '', at = 0) =>
  `<div class="setnav"><button class="round" data-act="${act}" ${x} aria-label="Back">${ic('chevron-left')}</button>${at ? `<span class="prog" role="progressbar" aria-label="Setup" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${at}"><i style="width:${at}%"></i></span>` : ''}</div>`;
const authNav = (to = 'welcome', at) => setNav('authMode', `data-m="${to}"`, at);
// One question, one page: the choices are tiles from the class wall and share the whole page between them.
const TONES = ['kr', 'kb', 'kg', 'ky', 'kk', 'kw'];
const tile = (act, v, label, on, i, fromProfile, sub = '') =>
  `<button class="face ${TONES[i % 6]} ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}" data-f="${fromProfile ? 1 : ''}">${on ? ic('check', 'chk') : ''}<b>${esc(label)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</button>`;
const setPage = (navHTML, title, body, cls = '') => `<div class="onboard setpage ${cls}">${navHTML}<div class="card"><h1>${title}</h1>${body}</div></div>`;
const schoolRows = (q = '') =>
  SCHOOLS.search(q)
    .map((s) => `<button class="row school ${s.id ? 'open' : ''}" data-act="pickSchool" data-id="${s.id || ''}" data-n="${esc(s.name)}"><span class="rt"><b>${esc(s.name)}</b></span>${s.id ? ic('chevron-right', 'chev') : '<span class="v">Not yet</span>'}</button>`)
    .join('') || `<div class="empty">No school matches “${esc(q)}”. It may not be on TutorU yet.</div>`;
const schoolStep = () =>
  setPage(
    authNav('welcome', 10),
    'Pick your school.',
    `<label class="searchbar">${ic('search')}<input type="search" data-input="school" placeholder="Search schools" autocomplete="off" aria-label="Search schools"></label>
      <div class="group js-schools fill">${schoolRows()}</div>`,
  );
const laterStep = () =>
  setPage(
    setNav('changeSchool'),
    'Not there yet.',
    `<p class="lede">TutorU isn’t open at <b>${esc(AUTH.later)}</b> yet. We’re starting with ${SCHOOLS.names()}, and more colleges are coming soon.</p>
      <button class="btn primary block" data-act="changeSchool">Pick a different school</button>`,
    'form',
  );
const roleStep = () =>
  setPage(
    setNav('changeSchool', '', 20),
    'Which are you?',
    `<div class="tiles two">${tile('pickRole', 'student', 'I’m a student', false, 0, 0, 'Find help with a class')}${tile('pickRole', 'tutor', 'I’m a course TA', false, 1, 0, 'Help students in a class you TA')}</div>`,
  );
function signupStep() {
  return setPage(
    setNav('changeRole', '', 30),
    'Create your account.',
    `<div class="namepair">
        <div><label class="fld-label" for="first">First name</label>
        <input id="first" class="fld" placeholder="First" maxlength="40" value="${esc(AUTH.first)}" autocomplete="given-name" autocapitalize="words" spellcheck="false"></div>
        <div><label class="fld-label" for="last">Last name</label>
        <input id="last" class="fld" placeholder="Last" maxlength="40" value="${esc(AUTH.last)}" autocomplete="family-name" autocapitalize="words" spellcheck="false"></div>
      </div>
      ${emailField(SCHOOLS.get(AUTH.school).example)}
      ${pwField('Password', 'new-password', 'At least 8 characters')}
      ${authBtn('sendCode', 'Email me a code', 'Sending...')}
      <p class="fine">Already have an account? <button class="swap" data-act="authMode" data-m="login">Log in</button></p>
      <p class="fine"><a href="../privacy.html">How we use your info</a></p>`,
    'form',
  );
}
const emailField = (ph = 'you@school.edu') => `<label class="fld-label" for="email">School email</label>
      <input id="email" class="fld" type="email" inputmode="email" placeholder="${ph}" value="${esc(AUTH.email)}" autocapitalize="off" autocorrect="off" autocomplete="email" spellcheck="false">`;
const pwField = (label, auto, ph) => `<label class="fld-label pwl" for="pw">${label}</label>
      <div class="pwbox"><input id="pw" class="fld" type="${AUTH.showPw ? 'text' : 'password'}" placeholder="${ph}" value="${esc(AUTH.pw)}" autocomplete="${auto}" spellcheck="false"><button type="button" data-act="showPw">${AUTH.showPw ? 'Hide' : 'Show'}</button></div>`;
const authScreen = (title, lede, body, back = 'welcome') => setPage(back ? authNav(back) : '', title, `<p class="lede">${lede}</p>${body}`, 'form');
const authBtn = (act, label, busy) => `<p class="err" id="siErr" role="alert">${esc(AUTH.err)}</p>
      <button class="btn primary block" data-act="${act}" ${AUTH.busy ? 'disabled' : ''}>${AUTH.busy ? busy : label}</button>`;
function loginStep() {
  return authScreen(
    'Welcome back.',
    'Log in with your school email and password.',
    `${emailField()}${pwField('Password', 'current-password', 'Your password')}
      <p class="forgot"><button class="swap" data-act="authMode" data-m="reset">Forgot password?</button></p>
      ${authBtn('login', 'Log in', 'Logging in...')}
      <p class="fine">New to TutorU? <button class="swap" data-act="authMode" data-m="signup">Sign up</button></p>`,
  );
}
function resetStep() {
  return authScreen('Reset your password.', "We'll email you a code, then you make a new password.", `${emailField()}${authBtn('sendCode', 'Email me a code', 'Sending...')}`, 'login');
}
function newpwStep() {
  return authScreen('Make a new password.', `For ${esc(AUTH.email)}.`, `${pwField('New password', 'new-password', 'At least 8 characters')}${authBtn('savePw', 'Save and log in', 'Saving...')}`, '');
}
function codeStep() {
  return setPage(
    setNav('changeEmail', '', AUTH.mode === 'signup' ? 40 : 0),
    'Check your email.',
    `<p class="lede">We sent a ${CODE_LEN}-digit code to <b>${esc(AUTH.email)}</b>. It can take a minute, so check Junk too.</p>
      <label class="fld-label" for="code">Code</label>
      <input id="code" class="fld code" inputmode="numeric" pattern="[0-9]*" maxlength="${CODE_LEN}" placeholder="${'0'.repeat(CODE_LEN)}" autocomplete="one-time-code">
      ${authBtn('verifyCode', 'Confirm', 'Checking...')}
      <div class="authlinks"><button id="resend" data-act="resendCode" ${waitLeft() ? 'disabled' : ''}>${resendLabel()}</button><button data-act="changeEmail">Use a different email</button></div>
      ${LIVE ? '' : `<p class="fine testmode">Test mode: email isn't connected yet. Your code is <b>${AUTH.testCode}</b>.</p>`}`,
    'form verify',
  );
}
const stepNav = (fromProfile, at) => setNav('back', '', fromProfile ? 0 : at);
function levelStep(fromProfile) {
  const lv = S.year ? (isGrad() ? 'g' : 'u') : '';
  return setPage(
    stepNav(fromProfile, 50),
    'Undergrad or grad?',
    `<div class="tiles two">${tile('pickLevel', 'u', 'Undergrad', lv === 'u', 0, fromProfile)}${tile('pickLevel', 'g', 'Grad', lv === 'g', 1, fromProfile, 'Master’s, PhD or professional school')}</div>`,
  );
}
function yearStep(fromProfile) {
  return setPage(
    stepNav(fromProfile, 60),
    'What year are you?',
    `<div class="tiles four">${STUDY_YEARS.filter((y) => y[0] !== 'g')
      .map(([k, l], i) => tile('pickYear', k, l, S.year === k, i, fromProfile))
      .join('')}</div>`,
  );
}
// Majors and minors (kind: 'major' or 'minor'): the areas are one page, an area's programs are the next.
const progsOf = (kind) => (kind === 'major' ? programList() : minorList());
const progAct = (kind) => (kind === 'major' ? 'pickMajor' : 'pickMinor');
const areaOf = (m) => m.college || 'Other';
const progRow = (kind, m, fromProfile) => {
  const on = S[kind] === m.name;
  return `<button class="prow ${on ? 'on' : ''}" data-act="${progAct(kind)}" data-v="${esc(m.name)}" data-f="${fromProfile ? 1 : ''}"><b>${esc(m.name)}</b>${on ? ic('check', 'chk') : ''}</button>`;
};
const progKey = (m) => norm(m.name + (m.degree || ''));
function progHits(kind, n, fromProfile, area) {
  const hits = progsOf(kind)
    .filter((m) => (!area || areaOf(m) === area) && progKey(m).includes(n))
    .sort((a, b) => a.name.localeCompare(b.name));
  return hits.length ? `<div class="progs">${hits.map((m) => progRow(kind, m, fromProfile)).join('')}</div>` : '<div class="empty">Nothing matches that. Try fewer letters.</div>';
}
const progSearch = (kind, ph, fromProfile, area = '') =>
  `<label class="searchbar">${ic('search')}<input type="search" data-input="prog" data-kind="${kind}" data-f="${fromProfile ? 1 : ''}" data-area="${esc(area)}" placeholder="${ph}" aria-label="${ph}" autocomplete="off"></label>`;
function areaPage(kind, title, at, fromProfile) {
  const list = progsOf(kind),
    mine = list.find((m) => m.name === S[kind]),
    areas = [...new Set(list.map(areaOf))].sort((a, b) => a.localeCompare(b)),
    what = kind === 'minor' ? 'Search minors' : isGrad() ? 'Search programs' : 'Search majors';
  return setPage(
    stepNav(fromProfile, at),
    title,
    `${progSearch(kind, what, fromProfile)}
      <div class="js-areas tiles areas">${areas.map((a, i) => `<button class="face ${TONES[(i + (i >> 1)) % 6]} ${mine && areaOf(mine) === a ? 'on' : ''}" data-act="openArea" data-v="${esc(a)}" data-k="${kind}" data-f="${fromProfile ? 1 : ''}"><b>${esc(a)}</b></button>`).join('')}</div>
      <div class="js-hits fill hidden"></div>
      ${list.length ? '' : '<div class="empty">The list is still loading.</div>'}`,
  );
}
function areaStep(kind, area, fromProfile) {
  return setPage(stepNav(fromProfile, kind === 'major' ? 75 : 88), esc(area), `${progSearch(kind, `Search ${esc(area)}`, fromProfile, area)}<div class="js-hits fill">${progHits(kind, '', fromProfile, area)}</div>`);
}
const majorStep = (fromProfile) => areaPage('major', isGrad() ? "What's your program?" : "What's your major?", 70, fromProfile);
function minorStep(fromProfile) {
  return setPage(
    stepNav(fromProfile, 80),
    isGrad() ? 'Do you have a graduate minor?' : 'Do you have a minor?',
    `<div class="tiles two">${tile('yesMinor', '', S.minor || 'Yes', !!S.minor, 2, fromProfile, S.minor ? 'Tap to change it' : '')}${tile('pickMinor', '', 'No minor', S.minor === null, 4, fromProfile)}</div>`,
  );
}
const minorPick = (fromProfile) => areaPage('minor', isGrad() ? 'Which graduate minor?' : 'Which minor?', 85, fromProfile);
const SHOWN = 12; // classes shown per section before "Show all"
const OPEN = new Set(); // sections opened with "Show all"
function courseSections() {
  const mine = new Set(S.classes),
    secs = [];
  const add = (title, codes, sheet = []) => {
    const list = [...new Set(codes)]
      .filter((c) => title === 'Your classes' || !mine.has(c))
      .sort((a, b) => fit(a) - fit(b) || sheet.includes(b) - sheet.includes(a) || byNum(a, b));
    if (list.length) secs.push([title, list]);
  };
  const mj = majorObj(),
    mn = minorObj();
  if (S.classes.length) add('Your classes', S.classes);
  if (mj) add(isGrad() ? mj.name : `${mj.name} major`, progCourses(mj), mj.courses);
  if (mn) add(isGrad() ? mn.name : `${mn.name} minor`, progCourses(mn), mn.courses);
  const inProg = new Set([...progCourses(mj), ...progCourses(mn)]);
  if (!['3', '4', 'g'].includes(S.year)) add('Most students take', (CAT.core || []).filter((c) => !inProg.has(c)));
  return secs;
}
let SEC = ''; // which group of classes is showing while they pick
function pickGroups() {
  const secs = courseSections();
  if (!secs.length) return '';
  const now = secs.find((x) => x[0] === SEC) || secs[0],
    [t, list] = now,
    open = OPEN.has(t) || list.length <= SHOWN + 3;
  return `<div class="chips">${secs.map(([k]) => `<button class="chip ${k === t ? 'on' : ''}" data-act="classGroup" data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div>
    <div class="picks">${(open ? list : list.slice(0, SHOWN)).map(pickRow).join('')}</div>${open ? '' : `<button class="more" data-act="showAll" data-sec="${esc(t)}">Show all ${list.length}</button>`}`;
}
function pickRow(code) {
  const on = S.classes.includes(code);
  return `<button class="cpick ${on ? 'on' : ''}" data-act="toggleClass" data-id="${code}" title="${esc(TITLES[code])}"><span class="k">${code}</span><b>${esc(shortName(code))}</b><span class="check">${ic(on ? 'check' : 'plus')}</span></button>`;
}
function ctaLabel(fromProfile) {
  const n = S.classes.length;
  return n ? (fromProfile ? 'Save' : `Continue with ${plural(n, 'class')}`) : 'Pick at least one class';
}
function classesStep(fromProfile) {
  const newTerm = !fromProfile && S.lastClasses; // a new semester started since they last picked
  return setPage(
    newTerm ? '' : stepNav(fromProfile, 95),
    newTerm ? 'New semester, new classes.' : 'What are you taking?',
    `<label class="searchbar">${ic('search')}<input type="search" data-input="courses" placeholder="Search any class" aria-label="Search any class" autocomplete="off"><button class="clear" data-act="clearCourses" aria-label="Clear">${ic('circle-x')}</button></label>
      <div class="fill"><div class="js-cbody">${pickGroups()}</div><div class="js-cres hidden"></div></div>
      <button class="btn primary block" data-act="doneClasses" data-from="${fromProfile ? 1 : ''}" ${S.classes.length ? '' : 'disabled'}>${ctaLabel(fromProfile)}</button>`,
  );
}

/* ---------- main screens ---------- */
// on a phone the logo sits at the top of each main page (on a computer it's in the left bar); both go to the website's home page
const phoneLogo = '<a class="mbrand" href="../?home" aria-label="TutorU home page"><img src="icons/wordmark.svg" alt=""></a>';
// one of the people who can help, small enough to sit inside their class
const helperRow = (t, code) =>
  `<button class="who1" data-act="openTA" data-id="${t.id}" data-cid="${code}">${av(t, 30)}<span class="rt"><b>${esc(first(t))} ${esc((t.name.split(' ').slice(1).pop() || '').slice(0, 1).replace(/.$/, '$&.'))}</b><span>${t.reviews ? `<span class="st1">${ic('star')}${t.rating.toFixed(1)}</span>` : 'New'} · ${price(t)}</span></span></button>`;
const toneOf = (i) => TONES[(i + (i >> 1)) % 6]; // a class's colour: its tile's, by its place in their list
// Classes and the people for them are one thing (owner, 2026-12-29): each class shows its two best-rated TAs.
function home() {
  return `<header class="a-bar">${phoneLogo}${searchField('Search classes or TAs')}</header>
    <div class="js-body"><div class="a-title"><h1>Find your TA</h1><button data-act="editClasses">Edit classes</button></div>
    <div class="ctiles" style="--n:${S.classes.length}">${S.classes
      .map((code, i) => {
        const ts = tasFor(code).slice().sort(byStars),
          n = LISTS.count(code);
        return `<div class="face ${toneOf(i)}"><button class="chead" data-act="openClass" data-id="${code}" title="${esc(TITLES[code] || code)}"><span class="k">${code}${ic('chevron-right', 'chev')}</span><b>${esc(shortName(code))}</b></button>${
          ts.length ? `<div class="people">${ts.slice(0, 2).map((t) => helperRow(t, code)).join('')}</div>` : `<p class="nobody">${n ? plural(n, 'person') + ' can help' : noOne(code)}</p>`
        }${n > 2 && ts.length ? `<button class="all" data-act="openClass" data-id="${code}">See all ${n}</button>` : ''}</div>`;
      })
      .join('')}</div><div class="cbar" aria-hidden="true"><i></i></div>
    <section class="mine"><div class="a-title"><h2>Upcoming sessions</h2></div>${sessionsPart()}</section></div>
    <div class="js-results"></div>`;
}
// a class with no TA or tutor yet still has somewhere to go, when there's a help room for it (help.js)
const noOne = (code) => (helpFor(code).length > 1 ? 'No tutor yet, free help inside' : 'No one yet');
// Free places to get help without a tutor (owner, 2026-12-30): what and where, and on which days. A tap shows the exact times.
function freeHelp(code) {
  return helpFor(code)
    .map((h, i) => {
      const words = `<span class="rt"><b>${esc(h.name)}</b><span>${esc(h.where)}${h.how === 'Carmen' ? '' : [helpDays(h)].filter(Boolean).map((d) => ' · ' + d).join('')}</span></span>`;
      return h.how === 'Carmen' ? `<a class="row" href="${esc(h.url)}" target="_blank" rel="noopener">${words}</a>` : `<button class="row" data-act="openPlace" data-id="${code}" data-i="${i}">${words}</button>`;
    })
    .join('');
}
function placeHTML(h) {
  const old = h.term && h.term !== termNow(),
    line = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>${esc(h.name)}</b><span>Free · ${esc(h.how)}</span></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    <dl class="sx-facts">${line('Where', esc(h.where))}${line('When', esc(h.when).replace(/–/g, '\u2060–\u2060'))}</dl>
    ${old ? `<p class="hint">These are the ${h.term} times. Its page has any newer ones.</p>` : ''}
    <a class="btn primary block" href="${esc(h.url)}" target="_blank" rel="noopener">Open its page</a>`;
}
const FEW = 4; // a class shows this many people, then See all
// A class: the people on the left, the free places on the right (owner, 2026-12-30: "be less like lines, and make some of them
// be on the left side and then some be on the right side"). On a phone the free places come under the people.
function classScreen(code, whole = false, back = 'Classes') {
  const c = course(code),
    all = tasFor(code),
    here = LISTS.loaded(code),
    few = all.length > FEW + 1 && !whole;
  const none = !here && LISTS.failed[code] ? "Couldn't load this class. Check your internet, then open it again." : here ? 'Nobody yet. They show up here as soon as they join.' : 'Finding who can help…';
  return `${nav(back, c.code)}<header class="class-head"><div><p class="code">${c.code}</p><h1 title="${esc(c.title)}">${esc(shortName(code))}</h1></div>${S.classes.includes(code) ? '' : `<button class="btn secondary sm" data-act="addClass" data-id="${code}">Add to my classes</button>`}</header>
    <div class="classcols"><section class="helpers"><header><h2>Tutors</h2>${openCount(code) ? `<button class="more" data-act="openTimes" data-id="${code}">See open times</button>` : ''}</header>
      ${all.length ? (few ? all.slice(0, FEW) : all).map((t) => taRow(t, code)).join('') : `<p class="none">${none}</p>`}${few ? `<button class="more" data-act="allHelpers">See all ${all.length}</button>` : ''}</section>
    <section class="freehelp"><header><h2>Free help</h2></header>${freeHelp(code)}</section></div>`;
}
function taScreen(id, code, back) {
  const t = T(id),
    rv = DB_HELPERS || !SAMPLES ? REVIEWS[id] || [] : [0, 1].map((i) => REVIEW_POOL[(hashStr(id) + i * 2) % REVIEW_POOL.length]).map(([body, who]) => ({ stars: 5, body, when: `${who} · ${code}` })); // only the demo has sample reviews
  return `${nav(back, t.name)}<div class="ta-head">${av(t, 92)}<h1>${t.name}</h1>
    <span class="badge ta">${ic('badge-check')}Confirmed course TA</span><p class="sub">${esc(t.year)}</p></div>
    <div class="stats"><div><b>${t.reviews ? t.rating.toFixed(1) : 'New'}</b><span>${t.reviews ? plural(t.reviews, 'review') : 'no reviews yet'}</span></div><div><b>${t.sessions}</b><span>sessions</span></div><div><b>${price(t).replace('/hr', '')}</b><span>${t.rate ? 'per hour' : 'office hours'}</span></div></div>
    <h2 class="glabel">Helps with</h2><div class="group">${t.courses
      .map((k) => {
        const c = course(k);
        return `<button class="row has-sq" data-act="openClass" data-id="${k}">${callNo(k)}<span class="rt"><b class="two">${esc(shortName(c.code))}</b></span>${ic('chevron-right', 'chev')}</button>`;
      })
      .join('')}</div>
    ${t.bio ? `<h2 class="glabel">About</h2><div class="group pad">${esc(t.bio)}</div>` : ''}
    <h2 class="glabel">Free hours</h2><div class="group">${!t.hours.length ? '<div class="pad muted">None set yet. Send a message to find a time.</div>' : t.hours.map((h) => `<div class="row hrow"><span class="day">${h[0]}</span><span class="rt"><b style="font-weight:500">${h[1]}</b><span>${ic(h[2] === 'Zoom' ? 'video' : 'map-pin')}${esc(h[2])}</span></span></div>`).join('')}</div>
    <h2 class="glabel">Reviews</h2><div class="group">${rv.map((r) => `<div class="review">${stars(r.stars)}${r.body ? `<p>${esc(r.body)}</p>` : ''}<small>${esc(r.when)}</small></div>`).join('') || `<div class="pad muted">No reviews yet.</div>`}</div>
    <div class="actionbar"><button class="btn secondary" data-act="message" data-id="${id}" data-cid="${code}">${ic('message-circle')}Message</button>${t.taking === false ? `<button class="btn primary" disabled>Not taking requests</button>` : `<button class="btn primary" data-act="book" data-id="${id}" data-cid="${code}">Ask for a time</button>`}</div>`;
}
// One screen that stays put; only the two lists scroll, each inside its own space (owner, 2026-12-29).
// Two areas: people suggested, and the chats they've started. The suggested ones are grouped by class, in the same order and colour
// as on Classes, highest stars first (owner, 2026-12-30: "group them by class"). Someone who helps with two classes is in both.
function inbox() {
  const ids = chatIds(),
    classes = [...new Set([...S.classes, ...S.sessions.map((s) => s.cid)])];
  const group = (code, i) => {
    const booked = S.sessions.filter((s) => s.cid === code).map((s) => T(s.ta)),
      all = [...new Set([...(S.classes.includes(code) ? tasFor(code) : []), ...booked])].filter(Boolean),
      open = all.filter((t) => !ids.includes(t.id)).sort(byStars);
    if (!open.length && (all.length || !LISTS.loaded(code) || !S.classes.includes(code))) return ''; // everyone is already in Your chats
    return `<section class="face ${toneOf(i)}"><h3>${esc(shortName(code))}</h3>${
      open.map((t) => `<button class="row thread" data-act="message" data-id="${t.id}" data-cid="${code}">${av(t, 40)}<span class="rt"><b>${esc(t.name)}</b></span><span class="rating">${t.reviews ? ic('star') + t.rating.toFixed(1) : 'New'}</span><span class="say">Message</span></button>`).join('') || '<p class="nobody">No tutor yet</p>'
    }</section>`;
  };
  const groups = classes.map(group).join('');
  return `${phoneLogo}<header class="lt"><h1>Messages</h1></header>
    <div class="msgcols"><section>
    <h2 class="glabel">Suggested TAs</h2><div class="scrolls byclass">${groups || '<div class="group pad muted">You have a chat with everyone in your classes.</div>'}</div></section>
    ${chatsArea(ids.map((id) => chatRow(id)))}</div>`;
}
const chatIds = () =>
  Object.keys(S.threads)
    .filter((id) => T(id) && S.threads[id].msgs.length)
    .sort((a, b) => S.threads[b].at - S.threads[a].at);
const chatRow = (id, on) => threadRow(T(id), S.threads[id], 'openChat', id, on);
// one chat in a list: who, when, and the last thing said. on = the chat that's open beside the list
function threadRow(p, th, act, id, on) {
  const last = th.msgs[th.msgs.length - 1] || { text: '' };
  return `<button class="row thread ${th.unread ? 'new' : ''} ${on ? 'on' : ''}" ${on ? 'aria-current="true"' : ''} data-act="${act}" data-id="${id}" data-cid="${esc(th.cid || '')}">${av(p, 48)}<span class="rt"><b>${esc(p.name)}</b><span>${last.me ? 'You: ' : ''}${esc(last.text)}</span></span><span class="ago">${th.at ? dayName(th.at) : ''}${th.unread ? '<span class="unread" role="img" aria-label="New message"></span>' : ''}</span></button>`;
}
const chatsArea = (rows) => `<section class="${rows.length ? 'has' : ''}"><h2 class="glabel">Your chats</h2><div class="scrolls">${rows.length ? `<div class="group">${rows.join('')}</div>` : '<div class="group pad muted">None yet. Message someone and your chat shows up here.</div>'}</div></section>`;
// the messages, with the day above the first one of each day; bubbles from the same person sit close together
function bubbles(msgs) {
  let day = '';
  return msgs
    .map((m, i) => {
      const d = m.at ? dayName(m.at) : day,
        stamp = d !== day ? `<p class="stamp">${d}, ${clock(m.at)}</p>` : '';
      day = d;
      return `${stamp}<div class="bub ${m.me ? 'me' : ''} ${!stamp && i && !!msgs[i - 1].me === !!m.me ? 'same' : ''}">${esc(m.text)}</div>`;
    })
    .join('');
}
// a chat: on a computer the other chats stay on the left, on a phone it fills the screen
const chatPage = (list, p, role, msgs, form) => `<div class="chat"><aside class="chatlist" aria-label="Your chats"><h2>Messages</h2>${list}</aside>
    <div class="talk"><div class="nav"><button class="back" data-act="back">${ic('chevron-left')}<span>Back</span></button><span class="nav-person">${av(p, 40)}<span><b>${esc(p.name)}</b><small>${esc(role)}</small></span></span><span></span></div>
    <div class="msgs">${bubbles(msgs)}</div>${form}</div></div>`;
function chat(id) {
  const t = T(id),
    th = S.threads[id] || { msgs: [] };
  return chatPage(
    chatIds().map((k) => chatRow(k, k === id)).join(''),
    t,
    `Tutor${th.cid ? ', ' + course(th.cid).title : ''}`,
    th.msgs,
    `<form class="composer" data-form="send" data-id="${id}"><input placeholder="Message ${esc(first(t))}" maxlength="2000" autocomplete="off"><button aria-label="Send">${ic('arrow-up')}</button></form>`,
  );
}
// one line of a profile: what it is, what it says, and Change
const spec = (label, value, act) => `<button class="spec" data-act="${act}"><span>${label}</span><b>${esc(value)}</b><em>Change</em></button>`;
// the logo he picked (17 Overprint), in the card's own red
const LOGO_U = '<svg viewBox="97 237 830 545" aria-hidden="true"><g transform="translate(-15 -13)"><path d="M112 250H652V410H462V800H302V410H112Z"/><path d="M492 250H652V570A65 65 0 0 0 782 570V250H942V570A225 225 0 0 1 492 570Z"/><path class="both" d="M492 250H652V410H492Z"/></g></svg>';
function profile() {
  const nm = S.user.name || S.user.id,
    school = SCHOOLS.get(SCHOOLS.email(S.user.email)?.school)?.short || '';
  return `${phoneLogo}<header class="lt"><h1>Profile</h1></header>
    <div class="pf"><section class="pf-me">
      <div class="mcard">${LOGO_U}<p class="mc-top"><span>TutorU</span><span>${esc(school)}</span></p><p class="mc-name ${nm.length > 18 ? 'long' : ''}">${esc(nm)}</p><p class="mc-foot"><span>${esc(S.user.email)}</span><span>${esc(S.term || termNow())}</span></p></div>
      ${
        S.mine || S.user.role === 'tutor'
          ? `<div class="offer"><span><b>You're a tutor</b>Your requests, messages and listing.</span><button class="btn secondary sm" data-act="switchMode">Switch to tutor view</button></div>`
          : S.tutor?.status === 'pending'
          ? `<div class="offer"><span><b>TA sign-up</b>${esc(shortName(S.tutor.cid))}, in review.</span></div>`
          : `<div class="offer"><span><b>Are you a course TA?</b>${S.tutor?.status === 'rejected' ? `Your ${esc(shortName(S.tutor.cid))} sign-up wasn't approved. You can add a class you TA.` : 'Help the students in your class here.'}</span><button class="btn secondary sm" data-act="becomeTutor">Apply</button></div>`
      }
      ${S.admin ? `<div class="offer"><span><b>Confirm TAs</b>Check who TAs what, then approve.</span><button class="btn secondary sm" data-act="openApprove">Open</button></div>` : ''}
    </section><section class="pf-study">
      <h2 class="glabel">Studies</h2><div class="group">${spec('Year', isGrad() ? 'Grad student' : yearName() || 'Pick one', 'editYear')}${spec(isGrad() ? 'Program' : 'Major', S.major || 'Pick one', 'editMajor')}${spec('Minor', S.minor || 'None', 'editMinor')}</div>
      <h2 class="glabel withlink">Classes this semester<button class="hlink" data-act="editClasses">Change</button></h2><div class="group">${S.classes
        .map((k) => `<button class="row has-sq" data-act="openClass" data-id="${k}">${callNo(k)}<span class="rt"><b class="two">${esc(shortName(k))}</b></span>${ic('chevron-right', 'chev')}</button>`)
        .join('')}</div>
    </section></div>
    ${leaveGroup()}`;
}
// the end of Profile and of a tutor's Account
const leaveGroup = () => `<div class="leaving"><a class="row" href="../privacy.html">Privacy</a><button data-act="signout">Sign out</button><button class="leave" data-act="askDelete">Delete account</button></div>`;
const DEL = { busy: false, err: '', at: 0 };
const deleteHTML = () => `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>Delete your account?</b></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    <p class="hint">This removes your account, classes, sessions, chats and reviews${S.mine || S.tutor ? ', and your tutor listing' : ''}. Upcoming sessions are cancelled. You can't undo it.</p>
    <p class="err" role="alert">${esc(DEL.err)}</p>
    <button class="btn primary block" style="margin-top:8px" data-act="deleteAccount" ${DEL.busy ? 'disabled' : ''}>${DEL.busy ? 'Deleting...' : 'Delete my account'}</button>`;

/* ---------- sheets ---------- */
let B = null,
  sheetEl = null,
  scrimEl = null,
  sheetHeld = false, // true while a sheet has to be finished (rating a session)
  sheetStep = false, // true while the open sheet has its own step in the browser's history, so Back closes it
  sheetBack = 0; // when closing a sheet last took that step back
function openSheet(html, held = false) {
  closeSheet(true);
  sheetHeld = held;
  scrimEl = document.createElement('div');
  scrimEl.className = 'scrim';
  scrimEl.dataset.act = 'closeSheet';
  sheetEl = document.createElement('div');
  sheetEl.className = 'sheet';
  sheetEl.innerHTML = html;
  $app.append(scrimEl, sheetEl);
  behindSheet(true);
  if (!sheetStep) step({ depth: stack.length - 1, sheet: true });
  sheetStep = true;
  icons();
  sheetEl.getBoundingClientRect();
  scrimEl.classList.add('on');
  sheetEl.classList.add('on');
  $app.classList.add('notabs');
}
function setSheet(html) {
  if (!sheetEl) return;
  const at = sheetEl.querySelector('.days')?.scrollLeft;
  sheetEl.innerHTML = html;
  if (at) (sheetEl.querySelector('.days') || {}).scrollLeft = at; // the strip of days stays where they slid it
  icons();
}
// while a sheet is open, nothing under it can be clicked or reached with the keyboard
function behindSheet(on) {
  $stack.inert = document.getElementById('tabbar').inert = on;
}
// takes the closed sheet's step back out of the browser's history
function leaveStep() {
  if (sheetEl || !sheetStep) return;
  sheetStep = false;
  if (!(history.state && history.state.sheet)) return;
  sheetBack = Date.now();
  history.back();
}
function closeSheet(now) {
  if (!sheetEl) return;
  const s = sheetEl,
    m = scrimEl;
  sheetEl = scrimEl = null;
  setTimeout(leaveStep); // a moment later, so a sheet opening right after this one reuses its step
  if (now) {
    s.remove();
    m.remove();
    behindSheet(false);
    return;
  }
  s.inert = true; // no more clicks while it slides away
  m.style.pointerEvents = 'none';
  behindSheet(false);
  requestAnimationFrame(() => {
    s.classList.remove('on');
    m.classList.remove('on');
  });
  setTimeout(() => {
    s.remove();
    m.remove();
  }, 460);
  syncChrome();
}
/* ---------- toast ---------- */
let toastTimer;
function toast(msg, undo) {
  const el = document.getElementById('toast');
  el.firstElementChild.textContent = msg;
  el.lastElementChild.style.display = undo ? '' : 'none';
  el.lastElementChild.onclick = () => {
    el.classList.remove('on');
    const go = undo;
    undo = null; // once, however many taps
    go && go();
  };
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 4000);
}

/* ---------- actions ---------- */
const backLabel = () => ({ classes: 'Classes', sessions: 'Sessions', messages: 'Messages', profile: 'Profile', today: 'Today', tmsgs: 'Messages', listing: 'My listing' })[S.tab] || 'Back';
const titleOf = (el) => (el.querySelector('.class-head') ? el._args[0] : el.querySelector('.ta-head') ? first(T(el._args[0])) : backLabel());
const ACT = {
  authMode(d) {
    authKeep();
    Object.assign(AUTH, { mode: d.m, step: 'email', err: '', pw: '', showPw: false, asked: AUTH.asked && d.m === 'signup' });
    setRoot(signin); // nothing is selected on open, so saved names and emails only show once a box is tapped
  },
  pickRole(d) {
    Object.assign(AUTH, { role: d.v, asked: true, err: '' });
    setRoot(signin);
  },
  changeRole() {
    if (AUTH.busy) return;
    authKeep();
    Object.assign(AUTH, { asked: false, err: '' });
    setRoot(signin);
  },
  pickSchool(d) {
    if (d.id && d.id !== AUTH.school) AUTH.email = ''; // an email from another school wouldn't work here
    Object.assign(AUTH, d.id ? { school: d.id, later: '' } : { later: d.n }, { err: '' });
    setRoot(signin);
  },
  changeSchool() {
    authKeep();
    Object.assign(AUTH, { school: null, later: '', err: '' });
    setRoot(signin);
  },
  async sendCode() {
    if (AUTH.busy) return;
    authKeep();
    if (AUTH.mode === 'signup' && (!AUTH.first.trim() || !AUTH.last.trim())) {
      AUTH.err = 'Add your first and last name.';
      redrawTop();
      return document.getElementById(AUTH.first.trim() ? 'last' : 'first')?.focus({ preventScroll: true });
    }
    const from = AUTH.mode === 'signup' ? AUTH.school : null,
      ok = SCHOOLS.email(AUTH.email, from);
    if (!ok) {
      AUTH.err = SCHOOLS.wrongEmail(from);
      return redrawTop();
    }
    if (AUTH.mode === 'signup' && AUTH.pw.length < 8) {
      AUTH.err = 'Use at least 8 characters for your password.';
      return redrawTop();
    }
    Object.assign(AUTH, { email: ok.email, id: ok.id, busy: true, err: '' });
    redrawTop();
    try {
      if (AUTH.mode === 'signup') {
        const had = await soon(MAIL.account(AUTH.email));
        if (had?.done) {
          // nobody signs up twice: no code is sent, and Log in opens with their email already in
          Object.assign(AUTH, { mode: 'login', step: 'email', email: had.email, busy: false, err: 'You already have a TutorU account. Log in here.' });
          return setRoot(signin);
        }
        if (had?.email) AUTH.email = had.email; // a sign-up they never finished carries on at the address it started with
      }
      await soon(MAIL.send(AUTH.email, AUTH.role));
      Object.assign(AUTH, { step: 'code', sentAt: Date.now(), busy: false });
    } catch (e) {
      Object.assign(AUTH, { busy: false, err: authError(e) });
    }
    AUTH.step === 'code' && !document.getElementById('code') ? setRoot(signin) : redrawTop();
    if (AUTH.step === 'code') document.getElementById('code')?.focus({ preventScroll: true });
  },
  resendCode() {
    if (waitLeft() || AUTH.busy) return;
    ACT.sendCode().then(() => !AUTH.err && toast('New code sent'));
  },
  changeEmail() {
    Object.assign(AUTH, { step: 'email', err: '', sentAt: 0 });
    setRoot(signin);
  },
  async verifyCode() {
    if (AUTH.busy) return;
    const code = (document.getElementById('code').value || '').replace(/\D/g, '');
    if (code.length !== CODE_LEN) {
      AUTH.err = `Enter the ${CODE_LEN}-digit code from the email.`;
      return redrawTop();
    }
    AUTH.busy = true;
    AUTH.err = '';
    redrawTop();
    try {
      await soon(MAIL.verify(AUTH.email, code));
    } catch (e) {
      Object.assign(AUTH, { busy: false, err: authError(e) });
      redrawTop();
      document.getElementById('code')?.focus({ preventScroll: true });
      return;
    }
    if (AUTH.mode === 'reset') {
      Object.assign(AUTH, { step: 'newpw', busy: false, pw: '' });
      return redrawTop();
    }
    if (AUTH.mode === 'signup')
      try {
        await soon(MAIL.setPassword(AUTH.pw)); // saved only once the email is proven theirs
      } catch (e) {
        // the code is used up now, so only the password is asked for again
        Object.assign(AUTH, { step: 'newpw', busy: false, err: authError(e) });
        return redrawTop();
      }
    await ACT.signedIn();
  },
  showPw() {
    authKeep();
    AUTH.showPw = !AUTH.showPw;
    redrawTop();
    document.getElementById('pw')?.focus({ preventScroll: true });
  },
  async login() {
    if (AUTH.busy) return;
    authKeep();
    const ok = SCHOOLS.email(AUTH.email);
    AUTH.err = !ok ? SCHOOLS.wrongEmail() : !AUTH.pw ? 'Type your password.' : '';
    if (AUTH.err) return redrawTop();
    await ACT.tryAuth({ email: ok.email, id: ok.id }, () => MAIL.login(ok.email, AUTH.pw));
  },
  async savePw() {
    if (AUTH.busy) return;
    authKeep();
    AUTH.err = AUTH.pw.length < 8 ? 'Use at least 8 characters for your password.' : '';
    if (AUTH.err) return redrawTop();
    await ACT.tryAuth({}, () => MAIL.setPassword(AUTH.pw));
  },
  async tryAuth(who, go) {
    Object.assign(AUTH, who, { busy: true, err: '' });
    redrawTop();
    try {
      await soon(go());
    } catch (e) {
      Object.assign(AUTH, { busy: false, err: authError(e) });
      return redrawTop();
    }
    await ACT.signedIn();
  },
  // the account is confirmed: load it and open the app
  async signedIn() {
    const signup = AUTH.mode === 'signup';
    S = fresh();
    S.user = { id: AUTH.id, email: AUTH.email, role: AUTH.role, name: signup ? fullName() : '', verified: true };
    Object.assign(AUTH, { mode: 'welcome', step: 'email', school: null, later: '', asked: false, err: '', first: '', last: '', email: '', pw: '', showPw: false, testCode: '' }); // still busy until the account is loaded
    if (LIVE)
      try {
        if (!(await soon(DB.load()))) {
          AUTH.busy = false;
          return ACT.signout();
        }
      } catch (e) {
        console.error(e);
        AUTH.busy = false;
        save();
        return setRoot(offlineScreen);
      }
    AUTH.busy = false;
    save();
    start();
    // A new tutor goes straight on to their tutor details: the class, their grade, price and a few lines about them.
    if (signup && tutorView() && !S.mine && !S.tutor) setTimeout(() => ACT.becomeTutor(), 350);
  },
  pickLevel(d) {
    if (d.v === 'g') return ACT.pickYear({ v: 'g', f: d.f }); // grad has no year to pick
    push(yearStep, !!d.f);
  },
  pickYear(d) {
    const was = isGrad();
    S.year = d.v;
    if (was !== isGrad()) {
      // undergrad majors and grad programs are different lists
      if (!majorObj()) S.major = null;
      if (S.minor && !minorObj()) S.minor = undefined;
    }
    OPEN.clear();
    save();
    if (d.f) {
      changed();
      if (S.major) popAll();
      else push(majorStep, true);
    } else {
      stack.forEach(draw);
      push(majorStep, false);
    }
  },
  openArea(d) {
    push(areaStep, d.k, d.v, !!d.f);
  },
  yesMinor(d) {
    push(minorPick, !!d.f);
  },
  classGroup(d) {
    SEC = d.v;
    cur().querySelector('.js-cbody').innerHTML = pickGroups();
    icons();
  },
  showAll(d) {
    OPEN.add(d.sec);
    cur().querySelector('.js-cbody').innerHTML = pickGroups();
    icons();
  },
  editYear() {
    push(levelStep, true);
  },
  pickMajor(d) {
    S.major = d.v;
    save();
    if (d.f) {
      changed();
      popAll();
    } else {
      draw(cur());
      push(minorStep, false);
    }
  },
  pickMinor(d) {
    S.minor = d.v || null;
    save();
    if (d.f) {
      changed();
      popAll();
    } else {
      draw(cur());
      push(classesStep, false);
    }
  },
  toggleClass(d, el) {
    const i = S.classes.indexOf(d.id);
    i < 0 ? S.classes.push(d.id) : S.classes.splice(i, 1);
    save();
    cur()
      .querySelectorAll(`[data-act=toggleClass][data-id="${d.id}"]`)
      .forEach((r) => {
        r.classList.toggle('on', i < 0);
        r.querySelector('.check').innerHTML = ic(i < 0 ? 'check' : 'plus');
      });
    icons();
    const b = cur().querySelector('[data-act=doneClasses]');
    b.disabled = !S.classes.length;
    b.textContent = ctaLabel(b.dataset.from);
  },
  doneClasses(d) {
    S.tab = 'classes';
    S.term = termNow();
    delete S.lastClasses;
    save();
    if (d.from) {
      changed();
      pop();
    } else setRoot(home);
  },
  clearCourses() {
    const i = cur().querySelector('[data-input=courses]');
    i.value = '';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.focus();
  },
  editClasses() {
    SEC = '';
    push(classesStep, true);
  },
  editMajor() {
    push(majorStep, true);
  },
  editMinor() {
    push(minorStep, true);
  },
  tab(d) {
    const ses = d.k === 'sessions'; // Sessions is the lower part of Classes
    S.tab = ses ? 'classes' : d.k;
    save();
    setRoot(ROOTS[S.tab]);
    if (ses) cur().querySelector('.mine').scrollIntoView();
  },
  back() {
    pop();
  },
  openClass(d) {
    push(classScreen, d.id, false, titleOf(cur()));
  },
  openTA(d) {
    push(taScreen, d.id, d.cid, titleOf(cur()));
    if (LIVE) DB.loadReviews(d.id);
  },
  allHelpers() {
    cur()._args[1] = true;
    draw(cur());
  },
  openPlace: (d) => openSheet(placeHTML(helpFor(d.id)[d.i])),
  addClass(d) {
    if (!S.classes.includes(d.id)) S.classes.push(d.id);
    changed();
    redrawTop();
    toast(`${d.id} added to your classes`);
  },
  clearQ() {
    const i = cur().querySelector('[data-input=q]');
    i.value = '';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.focus();
  },
  book(d) {
    B = { ta: d.id, cid: d.cid, day: null, time: null, format: null };
    openSheet(requestHTML());
  },
  bDay(d) {
    B.day = +d.i;
    B.time = null;
    setSheet(requestHTML());
  },
  bTime(d) {
    B.time = d.s;
    setSheet(requestHTML());
  },
  bFmt(d) {
    B.format = d.f;
    setSheet(requestHTML());
  },
  closeSheet() {
    if (!sheetHeld) closeSheet();
  },
  cancelSession(d) {
    const i = S.sessions.findIndex((s) => s.id === d.id),
      s = S.sessions[i];
    if (!s || isOff(s)) return closeSheet(); // already gone, or the tutor turned it down while this window was open
    if (LIVE && /^s\d+$/.test(s.id)) return toast('Still sending. Try again in a second.');
    // takes it off the list, or puts it back (never twice)
    const show = (on) => {
      S.sessions = S.sessions.filter((x) => x.id !== s.id);
      if (on) S.sessions.splice(i, 0, s);
      TAKEN[on ? 'add' : 'delete'](s.ta + '|' + s.at); // a cancelled time is open again
      changed();
      redrawTop();
    };
    const was = s.status;
    closeSheet();
    show(false);
    if (LIVE)
      DB.setBooking(s, 'cancelled').then((ok) => {
        if (ok) return;
        s.status = was; // it didn't save, so it's still on
        show(true);
      });
    toast('Session cancelled', () => {
      if (LIVE) {
        s.status = 'pending';
        DB.setBooking(s, 'pending').then((ok) => ok || show(false));
      }
      show(true);
    });
  },
  message(d) {
    S.threads[d.id] = S.threads[d.id] || { msgs: [], at: Date.now(), cid: d.cid };
    save();
    push(chat, d.id);
  },
  openChat(d) {
    const beside = cur()._fn === chat;
    if (beside && cur()._args[0] === d.id) return; // already open
    if (S.threads[d.id]) S.threads[d.id].unread = false;
    if (LIVE) DB.markRead(d.id);
    save();
    (beside ? swap : push)(chat, d.id);
    changed();
    DB.older(S.threads, d.id, d.id, DB.uid);
  },
  becomeTutor() {
    TP = { name: S.user.name || '', cid: '', prof: '', rate: 0, own: '', bio: '', err: '', busy: false };
    openSheet(applyHTML());
  },
  async retry() {
    setRoot(loadingScreen);
    await boot();
  },
  askDelete() {
    Object.assign(DEL, { busy: false, err: '', at: Date.now() });
    openSheet(deleteHTML());
  },
  // the database removes everything that belongs to them (supabase/2026-12-29-delete-account.sql)
  async deleteAccount() {
    if (DEL.busy || Date.now() - DEL.at < 1200) return; // a double-tap on Delete account must never land here
    Object.assign(DEL, { busy: true, err: '' });
    setSheet(deleteHTML());
    try {
      if (LIVE) {
        const { error } = await (await sbClient()).rpc('tutoru_delete_me');
        if (error) throw error;
      }
    } catch (e) {
      console.error(e);
      Object.assign(DEL, { busy: false, err: "That didn't work, so your account is still here. Check your connection and try again." });
      return sheetEl && setSheet(deleteHTML());
    }
    DEL.busy = false;
    closeSheet(true);
    ACT.signout();
    toast('Your account is deleted.');
  },
  signout() {
    DB.stop();
    clearTimeout(DB.timer);
    Object.assign(DB, { uid: null, ready: false, timer: null, synced: '' }); // so signing out never saves the empty profile over theirs
    MAIL.signOut();
    DB_HELPERS = null;
    LISTS.clear();
    S = fresh();
    save();
    AUTH.mode = 'welcome';
    setRoot(signin);
  },
};

Object.assign(ACT, TUTOR_ACT);

/* ---------- one press counts once ---------- */
// A double-click, a shaky tap or a held Enter key: anything landing on the same spot within 0.4 seconds of the last press (or that
// the computer itself calls a double-click) is that same press, even if a different button has moved under it by then. Timed by when
// the finger pressed, not when a slow phone got round to it. Typing boxes are left alone.
const AGAIN = 400;
let press = { x: 0, y: 0, t: -1e9, key: '' };
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('input, textarea, select, label')) return;
    const b = e.target.closest('button, a, [data-act]'),
      byKey = !e.detail, // Enter and Space have no spot on the screen, so those go by the button
      key = byKey && b ? (b.dataset.act ? JSON.stringify(b.dataset) : b.textContent) : '', // not the words on it: those can turn into "Sure?"
      now = e.timeStamp,
      near = byKey ? key && key === press.key : !press.key && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 24,
      same = near && (now - press.t < AGAIN || e.detail > 1);
    press = { x: e.clientX, y: e.clientY, t: now, key };
    if (!same) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  true,
);
// What can't be taken back asks once more: the button itself says "Sure?" for a few seconds.
const ASK = ['cancelSession', 'tCancel', 'decline', 'decideApp', 'signout'];
function sure(a) {
  const on = document.querySelector('.sure');
  if (on === a) return true;
  if (on) on.unsure();
  const was = a.innerHTML;
  a.style.minWidth = a.offsetWidth + 'px';
  a.classList.add('sure');
  a.textContent = 'Sure?';
  const t = setTimeout(() => a.unsure(), 4000);
  a.unsure = () => {
    clearTimeout(t);
    a.classList.remove('sure');
    a.innerHTML = was;
  };
  return false;
}
let dragging = false;
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]');
  if (!a || a.closest('#toast') || dragging) return;
  const act = a.dataset.act;
  if (AUTH.busy && ['authMode', 'pickRole', 'changeRole', 'changeEmail'].includes(act)) return; // still sending or logging in
  if (ASK.includes(act) && !sure(a)) return;
  ACT[act] && ACT[act](a.dataset, a);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'first') document.getElementById('last')?.focus({ preventScroll: true });
  if (e.key === 'Enter' && e.target.id === 'last') document.getElementById('email')?.focus({ preventScroll: true });
  if (e.key === 'Enter' && e.target.id === 'email') AUTH.mode === 'reset' ? ACT.sendCode() : document.getElementById('pw')?.focus({ preventScroll: true });
  if (e.key === 'Enter' && e.target.id === 'pw') AUTH.step === 'newpw' ? ACT.savePw() : AUTH.mode === 'login' ? ACT.login() : ACT.sendCode();
  if (e.key === 'Escape' && sheetEl) ACT.closeSheet();
  if (e.key === 'Enter' && e.target.id === 'code') ACT.verifyCode();
  if (e.key === 'Enter' && e.target.dataset.own) e.target.blur();
});
document.addEventListener('change', (e) => e.target.dataset.own === 'listing' && ACT.saveOwn(e.target.value));
document.addEventListener('input', (e) => {
  if (e.target.id === 'code') {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, CODE_LEN);
    if (e.target.value.length === CODE_LEN) ACT.verifyCode();
    return;
  }
  if (e.target.dataset.own) return ACT.ownRate(e.target);
  const k = e.target.dataset.input;
  if (!k) return;
  if (k === 'tfind') {
    e.target.nextElementSibling.innerHTML = courseHits(e.target.value);
    return icons();
  }
  const scr = e.target.closest('.screen'),
    v = e.target.value,
    n = norm(v);
  e.target.parentElement.classList.toggle('has', !!v);
  if (k === 'q') {
    scr.classList.toggle('searching', !!v.trim());
    const show = () => {
      scr.querySelector('.js-results').innerHTML = results(v);
      icons();
    };
    show();
    syncChrome();
    LISTS.find(v, () => e.target.isConnected && e.target.value === v && show());
  }
  if (k === 'school') {
    scr.querySelector('.js-schools').innerHTML = schoolRows(v);
    icons();
  }
  if (k === 'prog') {
    const { kind, f, area } = e.target.dataset,
      tiles = scr.querySelector('.js-areas'),
      box = scr.querySelector('.js-hits');
    if (tiles) {
      tiles.classList.toggle('hidden', !!n);
      box.classList.toggle('hidden', !n);
    }
    box.innerHTML = !n && tiles ? '' : progHits(kind, n, f, area);
    icons();
  }
  if (k === 'courses') {
    const res = scr.querySelector('.js-cres'),
      body = scr.querySelector('.js-cbody');
    if (!n) {
      res.classList.add('hidden');
      body.classList.remove('hidden');
      return;
    }
    const hits = allCodes()
      .filter((c) => codeIndex(c).includes(n))
      .sort(byFit)
      .slice(0, 40);
    res.innerHTML = hits.length
      ? `<div class="picks">${hits.map(pickRow).join('')}</div>`
      : `<div class="empty">No course matches “${esc(v)}”.</div>`;
    res.classList.remove('hidden');
    body.classList.add('hidden');
    icons();
  }
});
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.dataset.form === 'tsend') {
    e.preventDefault();
    const inp = f.querySelector('input'),
      text = inp.value.trim(),
      sid = f.dataset.id;
    if (!text) return;
    const th = S.tthreads[sid] || (S.tthreads[sid] = { msgs: [], cid: '' });
    inp.value = '';
    th.msgs.push({ me: true, text, at: Date.now() });
    th.at = Date.now();
    save();
    redrawTop();
    cur().querySelector('.composer input').focus();
    cur().scrollTop = 1e6;
    return DB.sendT(sid, th.cid, text);
  }
  if (f.dataset.form !== 'send') return;
  e.preventDefault();
  const inp = f.querySelector('input'),
    text = inp.value.trim();
  if (!text) return;
  const id = f.dataset.id,
    t = T(id),
    th = S.threads[id] || (S.threads[id] = { msgs: [], at: Date.now(), cid: t.courses[0] }); // a refresh drops chats with nothing in them yet
  inp.value = '';
  th.msgs.push({ me: true, text, at: Date.now() });
  th.at = Date.now();
  save();
  redrawTop();
  cur().querySelector('.composer input').focus();
  cur().scrollTop = 1e6;
  if (LIVE) return DB.send(id, th.cid, text);
  setTimeout(() => {
    th.msgs.push({
      me: false,
      at: Date.now(),
      text:
        t.hours[0][2] !== 'Zoom'
          ? `Good question! Come by office hours ${t.hours[0][0]} (${t.hours[0][2]}) and we'll go through it, or book a slot so I save time for you.`
          : `Happy to help with that. Book a time on my page and bring the problem. We'll work through it together.`,
    });
    th.at = Date.now();
    save();
    if (cur().querySelector('.chat')) {
      redrawTop();
      cur().scrollTop = 1e6;
    } else changed();
  }, 1400);
});
document.addEventListener(
  'scroll',
  (e) => {
    const s = e.target;
    if (!s.classList || !s.classList.contains('screen')) return;
    const n = s.querySelector('.nav');
    n && n.classList.toggle('scrolled', s.scrollTop > 56);
    if (s === cur()) syncChrome();
  },
  true,
);

/* ---------- the row of classes: a scroll bar that is always there (a Mac and an iPhone hide their own), to drag or tap ---------- */
function classBar() {
  const row = cur()?.querySelector('.ctiles'),
    bar = row && cur().querySelector('.cbar');
  if (!bar) return;
  const more = row.scrollWidth - row.clientWidth;
  bar.classList.toggle('on', more > 1);
  if (more <= 1) return;
  const w = Math.max(44, (bar.clientWidth * row.clientWidth) / row.scrollWidth);
  bar.firstElementChild.style.cssText = `width:${w}px;transform:translateX(${(Math.min(1, Math.max(0, row.scrollLeft / more)) * (bar.clientWidth - w)).toFixed(1)}px)`;
}
document.addEventListener('scroll', (e) => e.target.classList?.contains('ctiles') && classBar(), true);
window.addEventListener('resize', classBar);
$app.addEventListener('pointerdown', (e) => {
  const bar = e.target.closest('.cbar.on');
  if (!bar) return;
  e.preventDefault();
  const row = cur().querySelector('.ctiles'),
    thumb = bar.firstElementChild,
    box = thumb.getBoundingClientRect(),
    grab = e.clientX >= box.left && e.clientX <= box.right ? e.clientX - box.left : box.width / 2; // a tap beside it brings it there
  const go = (x) => (row.scrollLeft = ((x - grab - bar.getBoundingClientRect().left) / (bar.clientWidth - box.width)) * (row.scrollWidth - row.clientWidth));
  bar.setPointerCapture(e.pointerId);
  bar.classList.add('held');
  go(e.clientX);
  bar.onpointermove = (m) => go(m.clientX);
  bar.onpointerup = bar.onpointercancel = () => {
    bar.onpointermove = bar.onpointerup = bar.onpointercancel = null;
    bar.classList.remove('held');
  };
});

/* ---------- swipe from the left edge to go back (follows the finger, carries momentum) ---------- */
let drag = null;
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
$app.addEventListener('pointerdown', (e) => {
  const x = e.clientX - $app.getBoundingClientRect().left;
  if (stack.length < 2 || x > 24 || sheetEl || wide.matches) return;
  drag = { x0: e.clientX, top: cur(), under: stack[stack.length - 2], from: cur().matches('.glass, :has(.onboard)') ? -100 : -28, w: $app.clientWidth, hist: [[e.clientX, e.timeStamp]], on: false, id: e.pointerId, x: 0 };
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x0;
  if (!drag.on) {
    if (dx < 10) return;
    drag.on = dragging = true;
    try {
      $app.setPointerCapture(drag.id);
    } catch {}
    drag.top.style.transition = drag.under.style.transition = 'none';
  }
  const x = Math.max(0, dx);
  drag.x = x;
  drag.top.style.transform = `translateX(${x}px)`;
  drag.under.style.transform = `translateX(${drag.from - (drag.from * x) / drag.w}%)`; // see-through pages sit side by side, never on top of each other
  drag.hist.push([e.clientX, e.timeStamp]);
  if (drag.hist.length > 5) drag.hist.shift();
});
// the phone's own back swipe took over: put the screens back
window.addEventListener('pointercancel', () => {
  if (!drag) return;
  for (const s of [drag.top, drag.under]) s.style.transition = s.style.transform = '';
  drag = null;
  dragging = false;
});
window.addEventListener('pointerup', () => {
  if (!drag) return;
  const d = drag;
  drag = null;
  if (!d.on) return;
  const a = d.hist[0],
    b = d.hist[d.hist.length - 1],
    v = ((b[0] - a[0]) / Math.max(1, b[1] - a[1])) * 1000;
  if (d.x + project(v) > d.w / 2) pop();
  else {
    d.top.style.transition = d.under.style.transition = '';
    d.top.getBoundingClientRect();
    requestAnimationFrame(() => {
      d.top.style.transform = '';
      d.under.style.transform = '';
    });
  }
  setTimeout(() => (dragging = false), 50);
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register(NAMED ? '../sw.js' : 'sw.js').catch(() => {});
/* ---------- Supabase: the shared database (only when real sign-in emails are on) ---------- */
const REVIEWS = {}; // helper id -> the reviews students left
// Tutors type some of this themselves, so only well-formed values reach the page.
const plain = (s) => String(s ?? '').replace(/[<>"]/g, '');
const goodHours = (list) =>
  (Array.isArray(list) ? list : []).filter((h) => Array.isArray(h) && DAYS.includes(h[0]) && /^\d{1,2}:\d\d( [AP]M)? – \d{1,2}:\d\d [AP]M$/.test(h[1])).map((h) => [h[0], h[1], plain(h[2] || 'Campus')]);
const DB = {
  uid: null,
  ready: false, // true once the account loaded; nothing is saved to it before that
  at: 0,
  edits: 0, // goes up with every change made here
  synced: '',
  timer: null,
  live: null,
  fail(e) {
    toast("Couldn't save that. Check your connection.");
    console.error(e);
  },
  async load() {
    // a refresh gives up if something changed here meanwhile, so an older answer never undoes it
    const seen = DB.edits,
      again = DB.ready,
      stale = () => again && (DB.edits !== seen || !DB.ready);
    const c = await sbClient();
    const {
      data: { session },
    } = await c.auth.getSession();
    if (!session) return false;
    DB.uid = session.user.id;
    LISTS.restore(DB.uid);
    const have = LISTS.have();
    // one request brings everything: account, sessions, chats, ratings and the people for their classes (supabase/2026-12-29-scale.sql)
    const { data: d, error } = await c.rpc('tutoru_start', have);
    if (error) throw error;
    if (stale()) return 'stale';
    const pr = d.profile;
    if (!pr) {
      // deleted on another device: sign this one out too, so nothing of theirs stays here
      await c.auth.signOut({ scope: 'local' }).catch(() => {});
      LISTS.clear();
      return false;
    }
    if (d.counts) Object.assign(LISTS, { counts: d.counts, countsAt: Date.now() });
    LISTS.take(d.codes, d.ids, d.helpers);
    if (d.mine) LISTS.put([d.mine]);
    LISTS.keep();
    DB.setTaken([...have.known, ...d.helpers.map((t) => t.id)], d.taken); // only the people it answered about
    S.mine = d.mine ? d.mine.id : null;
    S.user = { id: pr.email.split('@')[0], email: pr.email, role: pr.role, name: session.user.user_metadata?.name || '', verified: true };
    S.admin = !!pr.is_admin;
    S.major = pr.major || null;
    S.minor = pr.major ? pr.minor : undefined;
    S.classes = pr.classes || [];
    S.year = pr.year || null;
    const over = (r) => Date.parse(r.starts_at) + 36e5 <= Date.now();
    // coming up: everything still open, plus times the tutor cancelled; past: only sessions that were accepted
    const rows = d.bookings.filter((r) =>
      over(r) ? ['booked', 'done'].includes(r.status) : r.status !== 'cancelled' || (r.cancelled_by && r.cancelled_by !== DB.uid),
    );
    DB.knowsRated = true;
    S.rated = Object.fromEntries(d.ratings.map((r) => [r.booking_id, r.stars]));
    S.sessions = rows.map((r) => {
      const d = new Date(r.starts_at),
        t = DB_HELPERS.find((x) => x.id === r.helper_id);
      return {
        id: r.id,
        ta: r.helper_id,
        cid: plain(r.course),
        at: d.getTime(),
        status: r.status,
        when: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}`,
        label: dateLong(d),
        time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        format: r.format,
        place: r.place || '',
        rate: r.rate ?? (t ? t.rate : 0),
      };
    });
    const had = S.threads;
    S.threads = {};
    d.messages.forEach(DB.addMsg);
    DB.keepOlder(had, S.threads);
    S.tutor = d.application ? { cid: d.application.course, status: d.application.status } : null;
    DB.synced = JSON.stringify([S.major, S.minor ?? null, S.classes, S.year ?? null]);
    if (S.mine) {
      if ((await DB.loadTutor(stale)) === 'stale') return 'stale';
    } else Object.assign(S, { reqs: [], tthreads: {}, names: {} });
    DB.listen();
    Object.assign(DB, { ready: true, at: Date.now() });
    return true;
  },
  // back on this tab or app after a while: get what changed (a phone asleep misses live updates)
  async refresh() {
    if (!LIVE || !DB.ready || DB.busy || DB.timer || sheetEl || Date.now() - DB.at < 15000) return;
    DB.busy = true;
    const was = S.mine;
    try {
      const got = await DB.load();
      if (!got) return ACT.signout();
      if (got === 'stale') return DB.ready && setTimeout(() => DB.refresh(), 2000);
      if (was !== S.mine) return start(); // just approved as a tutor
      changed();
      redrawTop();
    } catch (e) {
      console.error(e);
    } finally {
      DB.busy = false;
    }
  },
  async loadReviews(id) {
    const { data, error } = await (await sbClient()).from('reviews').select('stars,body,created_at').eq('helper_id', id).order('created_at', { ascending: false }).limit(20);
    if (error) return console.error(error);
    REVIEWS[id] = data.map((r) => ({ stars: r.stars, body: r.body, when: `${MONTHS[new Date(r.created_at).getMonth()]} ${new Date(r.created_at).getFullYear()}` }));
    if (cur() && cur()._fn === taScreen && cur()._args[0] === id) redrawTop();
  },
  async review(s, stars, body) {
    const { error } = await (await sbClient()).from('reviews').insert({ booking_id: s.id, helper_id: s.ta, stars, body: body || null });
    if (error && error.code !== '23505') {
      // (23505: this session already has their rating, from another tab or phone)
      delete S.rated[s.id];
      LATER.add(s.id); // didn't save: don't lock them in, ask again next time the app opens
      changed();
      redrawTop();
      return DB.fail(error);
    }
    const { data } = await (await sbClient()).from('helpers').select('rating,reviews_count').eq('id', s.ta).maybeSingle();
    if (data && T(s.ta)) Object.assign(T(s.ta), { rating: +data.rating, reviews: data.reviews_count });
    changed();
  },
  addMsg(r) {
    const th = S.threads[r.helper_id] || (S.threads[r.helper_id] = { msgs: [], cid: r.course, at: 0 });
    const me = r.sender_id === DB.uid;
    th.msgs.push({ me, text: r.body, dbId: r.id, at: Date.parse(r.created_at) });
    th.at = Date.parse(r.created_at);
    if (!me && !r.read_at) th.unread = true;
  },
  // the app opens with the newest 50 messages of each chat; the rest come when that chat is opened
  async older(threads, id, helper, student) {
    const th = threads[id];
    if (!LIVE || !th || th.full || th.msgs.length < 50) return;
    const { data, error } = await (await sbClient()).from('messages').select('id,sender_id,body,created_at').eq('student_id', student).eq('helper_id', helper).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(500);
    if (error) return console.error(error);
    const now = [S.threads, S.tthreads].find((x) => x[id] && x[id].msgs.length)?.[id]; // a refresh may have replaced it meanwhile
    if (!now) return;
    const have = new Set(now.msgs.map((m) => m.dbId)),
      more = data.reverse().filter((r) => !have.has(r.id) && r.id < now.msgs[0].dbId).map((r) => ({ me: r.sender_id === DB.uid, text: r.body, dbId: r.id, at: Date.parse(r.created_at) }));
    now.full = true;
    if (!more.length) return;
    now.msgs.unshift(...more);
    save();
    const el = cur();
    if (!el || !el.querySelector('.chat') || el._args[0] !== id) return;
    const up = el.scrollHeight - el.scrollTop; // stay on the message they're reading
    redrawTop();
    el.scrollTop = el.scrollHeight - up;
  },
  // a refresh brings the newest 50 again: keep the older ones already here
  keepOlder(had, now) {
    for (const [id, th] of Object.entries(now)) {
      const old = had[id]?.msgs || [],
        i = old.findIndex((m) => m.dbId && m.dbId === th.msgs[0].dbId);
      if (i < 0) continue;
      th.msgs.unshift(...old.slice(0, i).filter((m) => m.dbId));
      th.full = had[id].full;
    }
  },
  listen() {
    DB.stop();
    sbClient().then((c) => {
      DB.live = c
        .channel('tutoru-' + DB.uid + '-' + Date.now()) // a fresh name each time, so a reload never reuses the old one
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `student_id=eq.${DB.uid}` }, ({ new: r }) => {
          if (r.sender_id === DB.uid) return;
          DB.addMsg(r);
          save();
          if (cur() && cur().querySelector('.chat') && cur()._args[0] === r.helper_id) {
            S.threads[r.helper_id].unread = false;
            DB.markRead(r.helper_id);
            redrawTop();
            cur().scrollTop = 1e6;
          } else {
            changed();
            redrawTop(); // the Messages list may be the page they're on
          }
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `student_id=eq.${DB.uid}` }, ({ new: r }) => DB.myBooking(r));
      if (S.mine)
        DB.live = DB.live
          .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: `helper_id=eq.${S.mine}` }, () => DB.refreshTutor())
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `helper_id=eq.${S.mine}` }, ({ new: r }) => r.sender_id !== DB.uid && DB.refreshTutor());
      DB.live.subscribe();
    });
  },
  stop() {
    const ch = DB.live;
    DB.live = null;
    if (ch) sbClient().then((c) => c.removeChannel(ch));
  },
  syncProfile() {
    if (!LIVE || !DB.uid || !DB.ready) return;
    const now = JSON.stringify([S.major, S.minor ?? null, S.classes, S.year ?? null]);
    if (now === DB.synced) return;
    S.unsaved = { uid: DB.uid, at: Date.now() }; // until the account has it, this device's copy wins (see boot)
    keepCopy();
    clearTimeout(DB.timer);
    const timer = (DB.timer = setTimeout(async () => {
      const { error } = await (await sbClient()).from('profiles').update({ major: S.major, minor: S.minor ?? null, classes: S.classes, year: S.year ?? null }).eq('id', DB.uid);
      if (DB.timer === timer) DB.timer = null; // a newer change may already be waiting its turn
      if (error) return DB.fail(error);
      DB.synced = now;
      if (!DB.timer) {
        delete S.unsaved;
        keepCopy();
      }
    }, 500));
  },
  async setBooking(s, status) {
    if (!LIVE) return true;
    const { error } = await inOrder(async () => (await sbClient()).from('bookings').update({ status }).eq('id', s.id)).catch((error) => ({ error }));
    if (error) {
      DB.fail(error);
      return false;
    }
    return true;
  },
  async send(helperId, cid, body) {
    const { error } = await (await sbClient()).from('messages').insert({ student_id: DB.uid, helper_id: helperId, course: cid || null, body });
    if (error) DB.unsent(S.threads[helperId], body, error);
  },
  // a message that didn't go out leaves the chat and goes back in the box
  unsent(th, body, e) {
    console.error(e);
    const i = th.msgs.findLastIndex((m) => m.me && m.text === body);
    if (i >= 0) th.msgs.splice(i, 1);
    changed();
    redrawTop();
    const inp = cur().querySelector('.composer input');
    if (inp && !inp.value) inp.value = body;
    toast("That message didn't send. Try again.");
  },
  async markRead(helperId) {
    await (await sbClient())
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('student_id', DB.uid)
      .eq('helper_id', helperId)
      .neq('sender_id', DB.uid)
      .is('read_at', null);
  },
  async apply(course, instructor, rate, bio, name) {
    const { error } = await (await sbClient()).from('tutor_applications').insert({ course, instructor: instructor.slice(0, 60), rate, bio: bio || null, name: name.slice(0, 60) || null });
    if (error) DB.fail(error);
    return !error;
  },
};

Object.assign(DB, TUTOR_DB);
document.addEventListener('visibilitychange', () => !document.hidden && DB.refresh());
window.addEventListener('online', () => DB.refresh());
// no live connection (the plan's limit is reached, or bad signal): look for news every minute instead
setInterval(() => !document.hidden && DB.live && DB.live.state !== 'joined' && DB.refresh(), 60000);

async function boot() {
  history.replaceState({ ...(NAMED && { app: (history.state && history.state.app) || 'start' }), depth: 0 }, '');
  if (LIVE && S.user) {
    setRoot(loadingScreen);
    const mine = S.unsaved && Date.now() - S.unsaved.at < 864e5 && { uid: S.unsaved.uid, major: S.major, minor: S.minor, classes: S.classes, year: S.year }; // changed, then left before it saved
    try {
      if (!(await soon(DB.load()))) S = fresh();
      else if (mine && mine.uid === DB.uid) {
        const { uid, ...theirs } = mine;
        Object.assign(S, theirs);
      }
      delete S.unsaved; // save() below marks it again if the account still differs
    } catch (e) {
      console.error(e);
      return setRoot(offlineScreen); // never the sample people
    }
    save();
  }
  if (!S.user) authFromLink();
  pageFromLink();
  linked = true;
  start();
}
boot();
