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
const save = () => {
  localStorage.setItem(KEY, JSON.stringify(S));
  if (typeof DB !== 'undefined') {
    DB.edits++;
    DB.syncProfile();
  }
};

/* ---------- courses ---------- */
const DEPT_COLOR = {
  BUSFIN: '#BB0000',
  ACCTMIS: '#0A64D6',
  BUSOBA: '#1E8E3E',
  ECON: '#E8710A',
  BUSML: '#7B3FBF',
  MATH: '#0F8C8C',
  CHEM: '#C2185B',
  CSE: '#3949AB',
  STAT: '#558B2F',
  PSYCH: '#6D4C41',
  PHYSICS: '#455A64',
  BUSMHR: '#B8860B',
  BIOLOGY: '#2E7D32',
  ENGLISH: '#5E35B1',
  COMM: '#00838F',
  POLITSC: '#283593',
  ECE: '#AD1457',
  ME: '#EF6C00',
  NURSING: '#00897B',
};
const PALETTE = ['#BB0000', '#0A64D6', '#1E8E3E', '#E8710A', '#7B3FBF', '#0F8C8C', '#C2185B', '#3949AB', '#558B2F', '#B8860B', '#6D4C41', '#455A64'];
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
    color: DEPT_COLOR[dept] || PALETTE[hashStr(dept) % PALETTE.length],
  };
};
const num = (code) => parseFloat((code.split(' ')[1] || '0').replace(/[^\d.]/g, '')) || 0;
const byNum = (a, b) => num(a) - num(b) || a.localeCompare(b);

/* ---------- TAs ---------- */
const GEN_INDEX = {};
let DB_HELPERS = null; // TAs and tutors from Supabase once signed in for real; null = not loaded yet (sample people in the demo)
// made-up people and reviews only ever show in the demo (config.js), never to a real visitor: fake reviews are illegal (FTC, 16 CFR 465)
const SAMPLES = (window.TUTORU_CONFIG || {}).emailReady === false;
const allTAs = () => DB_HELPERS || (SAMPLES ? HAND_TAS : []);
function tasFor(code) {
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
const icons = () => window.lucide && lucide.createIcons();
const AVC = ['#8C6B5D', '#5D7A8C', '#6B8C5D', '#8C5D78', '#5F5D8C', '#8C7C5D', '#5D8C86'];
const avColor = (n) => AVC[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length];
const initials = (n) =>
  esc(n)
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
const av = (t, s = 44) => `<span class="av" style="--s:${s}px;background:${avColor(t.name)}">${initials(t.name)}</span>`;
const first = (t) => t.name.split(' ')[0];
const price = (t) => (t.rate ? `$${t.rate}/hr` : 'Free');
const roleLine = (t, code) =>
  t.kind === 'ta' ? 'Course TA · Free office hours' : `Tutor · ${price(t)}${code && t.grades && t.grades[code] ? ' · Got an ' + t.grades[code] : ''}`;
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
// Undergrad or grad, declared on the year step before the year itself (owner, 2026-12-17). Until a year is picked,
// LEVEL holds the side tapped; after that it follows the saved year.
let LEVEL = null;
const levelPick = () => LEVEL || (S.year ? (S.year === 'g' ? 'g' : 'u') : null);
const levelName = () => (!S.year ? '' : S.year === 'g' ? 'Grad student' : `Undergrad · ${yearName()}`);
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
  const st = el.scrollTop;
  // a redraw (a new message, a refresh) never wipes what someone is typing
  const box = el.querySelector('.composer input, [data-input]'),
    kept = box && { v: box.value, on: document.activeElement === box };
  el.innerHTML = el._fn(...el._args);
  icons();
  el.scrollTop = st;
  const now = kept && el.querySelector('.composer input, [data-input]');
  if (now && kept.v) {
    now.value = kept.v;
    if (now.dataset.input) now.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (now && kept.on) now.focus({ preventScroll: true });
}
function syncChrome() {
  const top = cur();
  if (!top) return;
  const setup = !S.user || (tutorView() ? !S.mine : !S.classes.length) || !!top.querySelector('.onboard');
  $app.classList.toggle('setup', setup); // signing in or setting up: no tabs at all
  $app.classList.toggle('notabs', setup || !!top.querySelector('.chat'));
  if (typeof WALL !== 'undefined') WALL.set(stack[0]._fn === home, top._fn === home && !sheetEl); // only decoration: the app works without it
  document.getElementById('topcover').classList.toggle('on', !top.classList.contains('pushed') && top.scrollTop > 8);
  drawTabs();
  askRating();
}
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
  prev && prev.classList.add('behind');
  if (el.querySelector('.chat')) el.scrollTop = 1e6;
  history.pushState({ depth: stack.length - 1 }, '');
  syncChrome();
}
// one screen takes the place of another; the browser's back button still goes to the one underneath
function swap(fn, ...args) {
  const el = make(fn, args);
  el.classList.add('pushed');
  stack.pop().remove();
  $stack.append(el);
  stack.push(el);
  syncChrome();
}
function pop(fromBrowser) {
  if (stack.length < 2) return;
  if (fromBrowser !== true) history.back();
  const el = stack.pop(),
    under = cur();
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
// The browser's (or Android's) back button does the same as the app's: closes the sheet, then goes back a screen.
window.addEventListener('popstate', (e) => {
  const depth = (e.state && e.state.depth) || 0;
  if (depth < stack.length - 1) {
    if (sheetEl) {
      ACT.closeSheet();
      return history.pushState({ depth: stack.length - 1 }, '');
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
}

const TABS = [
  ['classes', 'book-open', 'Classes'],
  ['sessions', 'calendar', 'Sessions'],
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
function drawTabs() {
  const tv = tutorView();
  const unread = Object.values(tv ? S.tthreads : S.threads).filter((t) => t.unread).length,
    live = S.sessions.filter((s) => !isPast(s) && ['pending', 'booked'].includes(sesStatus(s))).length,
    asks = S.reqs.filter((r) => r.status === 'pending' && r.at > Date.now()).length;
  const dot = (k) =>
    (k === 'messages' || k === 'tmsgs') && unread ? unread : k === 'sessions' && live ? live : k === 'today' && asks ? asks : 0;
  // the logo shows on a computer and always goes to the website's home page
  const logo = `<a class="brand" href="../" aria-label="TutorU home page"><img class="tu" src="icons/tu.svg" alt=""><img class="word" src="icons/wordmark.svg" alt=""></a>`;
  document.getElementById('tabbar').innerHTML = logo + (tv ? TTABS : TABS)
    .map(([k, i, l]) => `<button class="t-${k} ${S.tab === k ? 'on' : ''}" ${S.tab === k ? 'aria-current="page"' : ''} data-act="tab" data-k="${k}">${ic(i)}<span>${l}</span>${dot(k) ? `<span class="dot">${dot(k)}</span>` : ''}</button>`)
    .join('');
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
const ROOTS = { classes: home, sessions: studentSessions, messages: inbox, profile, today: todayScreen, tmsgs: tInbox, listing };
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
  if (!S.year) setRoot(yearStep, [false]);
  else if (!S.major || !majorObj()) {
    setRoot(yearStep, [false]);
    push(majorStep, false);
  } else if (S.minor === undefined) {
    setRoot(yearStep, [false]);
    push(majorStep, false);
    push(minorStep, false);
  } else if (!S.classes.length) setRoot(classesStep, [false]);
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
    n = tasFor(code).length;
  return `<button class="row has-sq" data-act="openClass" data-id="${code}"><span class="sq" style="background:${c.color}">${c.short}</span><span class="rt"><b>${c.code}</b><span>${esc(c.title)}</span></span><span class="meta">${n ? plural(n, 'person') : 'No one yet'}</span>${ic('chevron-right', 'chev')}</button>`;
}
function taRow(t, code, rank) {
  return `<button class="row has-av" data-act="openTA" data-id="${t.id}" data-cid="${code || t.courses[0]}">${rank ? `<span class="a-rank">${rank}</span>` : ''}${av(t)}<span class="rt"><b>${t.name}${t.kind === 'ta' ? ic('badge-check') : ''}</b><span>${roleLine(t, code)}</span><span class="next">${ic('clock')} ${openLine(t)}</span></span><span class="rating">${t.reviews ? ic('star') + t.rating.toFixed(1) : 'New'}</span></button>`;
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
    (ts.length ? `<h2 class="glabel">TAs and tutors</h2><div class="group">${ts.map((t) => taRow(t)).join('')}</div>` : '')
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
/* ---------- email sign-in (students and tutors confirm an Ohio State email) ---------- */
const CFG = window.TUTORU_CONFIG || {};
const LIVE = !!(CFG.supabaseUrl && CFG.supabaseKey && CFG.emailReady);
const CODE_LEN = CFG.codeLength || 6;
const RESEND_WAIT = 60;
// Same accounts as the website. mode: 'welcome' (Sign up / Log in buttons), 'signup' (name, school email, password, then a code),
// 'login' (email + password) or 'reset' (a code, then a new password). step: 'email', 'code' or 'newpw'.
const AUTH = { mode: 'welcome', step: 'email', role: 'student', first: '', last: '', email: '', pw: '', showPw: false, id: '', sentAt: 0, busy: false, err: '', testCode: '' };
const fullName = () => `${AUTH.first.trim()} ${AUTH.last.trim()}`.trim();
// The website's Log in and Sign up buttons open app/#login and app/#signup (#tutor = sign up as a tutor).
function authFromLink() {
  const h = location.hash.slice(1);
  if (!['login', 'signup', 'tutor'].includes(h)) return;
  AUTH.mode = h === 'login' ? 'login' : 'signup';
  if (h === 'tutor') AUTH.role = 'tutor';
  history.replaceState(null, '', location.pathname + location.search);
}
// The website's My classes button opens app/#classes: always the Classes page, never the page that was open last.
// Someone who both tutors and takes classes gets their student side; a tutor with no classes gets Today.
function classesFromLink() {
  if (location.hash !== '#classes') return;
  history.replaceState(history.state, '', location.pathname + location.search);
  if (!S.user) return;
  if (tutorView() && S.classes.length) S.mode = 'student';
  S.tab = tutorView() ? 'today' : 'classes';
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
// Accepts "buckeye.1", "buckeye.1@osu.edu" or "buckeye.1@buckeyemail.osu.edu".
function osuEmail(v) {
  v = v.trim().toLowerCase();
  if (v && !v.includes('@')) v += '@osu.edu';
  const m = v.match(/^([a-z][a-z-]*\.\d{1,5})@(osu\.edu|buckeyemail\.osu\.edu)$/);
  return m ? { email: v, id: m[1] } : null;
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
  if (AUTH.mode === 'signup') return signupStep();
  if (AUTH.mode === 'login') return loginStep();
  return `<div class="signin onboard">
    <div>
      <img class="app-logo" src="icons/logo.svg" alt="TutorU">
      <h1>Find a tutor for any class.</h1>
      <p class="lede">Every TA and tutor for your classes, in one place.</p>
      <div class="steps">
        <div><span class="n">1</span><p><b>Sign up with your school email</b><span>We email you a code, so only real students and tutors get in.</span></p></div>
        <div><span class="n">2</span><p><b>Add your classes</b><span>We bring up the TAs and tutors for each one.</span></p></div>
        <div><span class="n">3</span><p><b>Book a time</b><span>Free office hours or a paid tutor.</span></p></div>
      </div>
    </div>
    <div class="authbtns">
      <button class="btn primary block" data-act="authMode" data-m="signup">Sign up</button>
      <button class="btn secondary block" data-act="authMode" data-m="login">Log in</button>
    </div>
  </div>`;
}
const authNav = (to = 'welcome') => `<div class="nav"><button class="back" data-act="authMode" data-m="${to}">${ic('chevron-left')}<span>Back</span></button><span class="nav-title"></span><span></span></div>`;
function signupStep() {
  const tutor = AUTH.role === 'tutor';
  return `${authNav()}<div class="signin onboard form">
    <div>
      <h1>Create your account.</h1>
      <p class="lede">${tutor ? 'Next you tell us the class you want to tutor.' : 'We email you a code to confirm it’s you.'}</p>
    </div>
    <div class="authform">
      <div class="seg role">${[
        ['student', "I'm a student"],
        ['tutor', "I'm a tutor"],
      ]
        .map(([k, l]) => `<button class="${AUTH.role === k ? 'on' : ''}" data-act="pickRole" data-r="${k}">${l}</button>`)
        .join('')}</div>
      <div class="namepair">
        <div><label class="fld-label" for="first">First name</label>
        <input id="first" class="fld" placeholder="Brutus" value="${esc(AUTH.first)}" autocomplete="given-name" autocapitalize="words" spellcheck="false"></div>
        <div><label class="fld-label" for="last">Last name</label>
        <input id="last" class="fld" placeholder="Buckeye" value="${esc(AUTH.last)}" autocomplete="family-name" autocapitalize="words" spellcheck="false"></div>
      </div>
      <label class="fld-label" for="email">Ohio State email</label>
      <input id="email" class="fld" type="email" inputmode="email" placeholder="buckeye.1@osu.edu" value="${esc(AUTH.email)}" autocapitalize="off" autocorrect="off" autocomplete="email" spellcheck="false">
      ${pwField('Password', 'new-password', 'At least 8 characters')}
      <p class="err" id="siErr">${esc(AUTH.err)}</p>
      <button class="btn primary block" data-act="sendCode" ${AUTH.busy ? 'disabled' : ''}>${AUTH.busy ? 'Sending...' : 'Email me a code'}</button>
      <p class="fine">Already have an account? <button class="swap" data-act="authMode" data-m="login">Log in</button></p>
      <p class="fine"><a href="../privacy.html">How we use your info</a></p>
    </div>
  </div>`;
}
const emailField = () => `<label class="fld-label" for="email">Ohio State email</label>
      <input id="email" class="fld" type="email" inputmode="email" placeholder="buckeye.1@osu.edu" value="${esc(AUTH.email)}" autocapitalize="off" autocorrect="off" autocomplete="email" spellcheck="false">`;
const pwField = (label, auto, ph) => `<label class="fld-label pwl" for="pw">${label}</label>
      <div class="pwbox"><input id="pw" class="fld" type="${AUTH.showPw ? 'text' : 'password'}" placeholder="${ph}" value="${esc(AUTH.pw)}" autocomplete="${auto}" spellcheck="false"><button type="button" data-act="showPw">${AUTH.showPw ? 'Hide' : 'Show'}</button></div>`;
const authScreen = (title, lede, body, back = 'welcome') => `${back ? authNav(back) : ''}<div class="signin onboard form">
    <div><h1>${title}</h1><p class="lede">${lede}</p></div>
    <div class="authform">${body}</div>
  </div>`;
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
  return `<div class="signin onboard verify">
    <div>
      <div class="logo">${ic('mail')}</div>
      <h1>Check your email.</h1>
      <p class="lede">We sent a ${CODE_LEN}-digit code to <b>${esc(AUTH.email)}</b>. It can take a minute, so check Junk too.</p>
    </div>
    <div style="margin-top:28px">
      <label class="fld-label" for="code">Code</label>
      <input id="code" class="fld code" inputmode="numeric" pattern="[0-9]*" maxlength="${CODE_LEN}" placeholder="${'0'.repeat(CODE_LEN)}" autocomplete="one-time-code">
      <p class="err" id="siErr">${esc(AUTH.err)}</p>
      <button class="btn primary block" data-act="verifyCode" ${AUTH.busy ? 'disabled' : ''}>${AUTH.busy ? 'Checking...' : 'Confirm'}</button>
      <div class="authlinks"><button id="resend" data-act="resendCode" ${waitLeft() ? 'disabled' : ''}>${resendLabel()}</button><button data-act="changeEmail">Use a different email</button></div>
      ${LIVE ? '' : `<p class="fine testmode">Test mode: email isn't connected yet. Your code is <b>${AUTH.testCode}</b>.</p>`}
    </div>
  </div>`;
}
function yearStep(fromProfile) {
  const lv = levelPick();
  const rows = lv === 'u' ? STUDY_YEARS.filter((y) => y[0] !== 'g') : lv === 'g' ? STUDY_YEARS.filter((y) => y[0] === 'g') : [];
  return `<div class="onboard">${fromProfile ? nav('Profile', 'Year') : ''}
    <header class="step-head">${fromProfile ? '' : '<p class="eyebrow">Step 1 of 4</p>'}<h1>Undergrad or grad?</h1></header>
    <div class="seg level">${[
      ['u', 'Undergrad'],
      ['g', 'Grad'],
    ]
      .map(([k, l]) => `<button class="${lv === k ? 'on' : ''}" data-act="pickLevel" data-v="${k}">${l}</button>`)
      .join('')}</div>
    ${
      rows.length
        ? `${lv === 'u' ? '<p class="college">What year are you?</p>' : '<p class="college">&nbsp;</p>'}<div class="group">${rows
            .map(
              ([k, l, sub]) =>
                `<button class="row choice ${S.year === k ? 'on' : ''}" data-act="pickYear" data-v="${k}" data-f="${fromProfile ? 1 : ''}"><span class="rt"><b>${l}</b>${lv === 'g' ? `<span>${sub}</span>` : ''}</span>${S.year === k ? ic('check', 'chk') : ic('chevron-right', 'chev')}</button>`,
            )
            .join('')}</div>`
        : ''
    }</div>`;
}
const progRow = (m, act, on, fromProfile) =>
  `<button class="row choice ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(m.name)}" data-f="${fromProfile ? 1 : ''}" data-k="${norm(m.name + (m.degree || ''))}"><span class="rt"><b>${esc(m.name)}</b></span>${on ? ic('check', 'chk') : ''}</button>`;
// Majors and minors: first the areas (Business, Engineering ...), each opening into its own list.
const AREA_OPEN = new Set();
function groupedRows(list, act, isOn, fromProfile) {
  const cols = [...new Set(list.map((m) => m.college || 'Other'))].sort((a, b) => a.localeCompare(b));
  return `<div class="group areas">${cols
    .map((col) => {
      const ms = list.filter((m) => (m.college || 'Other') === col).sort((a, b) => a.name.localeCompare(b.name));
      const open = AREA_OPEN.has(act + col) || ms.some(isOn);
      return `<div class="area ${open ? 'open' : ''}"><button class="row area-head" data-act="toggleArea" data-a="${esc(act + col)}"><span class="rt"><b>${esc(col)}</b></span>${ic('chevron-down', 'chev')}</button><div class="area-list"><div>${ms
        .map((m) => progRow(m, act, isOn(m), fromProfile))
        .join('')}</div></div></div>`;
    })
    .join('')}</div>`;
}
function majorStep(fromProfile) {
  const g = isGrad(),
    list = programList();
  return `<div class="onboard">${nav(fromProfile ? 'Profile' : 'Year', g ? 'Program' : 'Major')}
    <header class="step-head">${fromProfile ? '' : '<p class="eyebrow">Step 2 of 4</p>'}<h1>${g ? "What's your program?" : "What's your major?"}</h1></header>
    <label class="searchbar">${ic('search')}<input type="search" data-input="filter" placeholder="${g ? 'Search programs' : 'Search majors'}" autocomplete="off"></label>
    ${groupedRows(list, 'pickMajor', (m) => S.major === m.name, fromProfile)}
    ${list.length ? '' : '<div class="empty">Majors are still loading.</div>'}</div>`;
}
function minorStep(fromProfile) {
  const g = isGrad(),
    list = minorList();
  return `<div class="onboard">${nav(fromProfile ? 'Profile' : g ? 'Program' : 'Major', 'Minor')}
    <header class="step-head">${fromProfile ? '' : '<p class="eyebrow">Step 3 of 4</p>'}<h1>${g ? 'Do you have a graduate minor?' : 'Do you have a minor?'}</h1></header>
    <div class="group"><button class="row choice ${S.minor === null ? 'on' : ''}" data-act="pickMinor" data-v="" data-f="${fromProfile ? 1 : ''}"><span class="rt"><b>No minor</b></span>${S.minor === null ? ic('check', 'chk') : ''}</button></div>
    <label class="searchbar" style="margin-top:20px">${ic('search')}<input type="search" data-input="filter" placeholder="Search minors" autocomplete="off"></label>
    ${groupedRows(list, 'pickMinor', (m) => S.minor === m.name, fromProfile)}</div>`;
}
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
function sectionHTML([t, list], i) {
  const open = OPEN.has(t) || list.length <= SHOWN + 3;
  const shown = open ? list : list.slice(0, SHOWN);
  return `<p class="college">${esc(t)}</p><div class="group">${shown.map(pickRow).join('')}${
    open ? '' : `<button class="row more" data-act="showAll" data-sec="${esc(t)}">Show all ${list.length}</button>`
  }</div>`;
}
function pickRow(code) {
  const c = course(code),
    on = S.classes.includes(code);
  return `<button class="row pick ${on ? 'on' : ''}" data-act="toggleClass" data-id="${code}"><span class="rt"><b>${c.code}</b><span>${esc(c.title)}</span></span><span class="check">${ic(on ? 'check' : 'plus')}</span></button>`;
}
function ctaLabel(fromProfile) {
  const n = S.classes.length;
  return n ? (fromProfile ? 'Save' : `Continue with ${plural(n, 'class')}`) : 'Pick at least one class';
}
function classesStep(fromProfile) {
  const newTerm = !fromProfile && S.lastClasses; // a new semester started since they last picked
  const head = newTerm
    ? `<p class="eyebrow">${esc(termNow())}</p><h1>New semester, new classes.</h1><p>Pick what you're taking now to find your TAs.</p>`
    : `${fromProfile ? '' : '<p class="eyebrow">Step 4 of 4</p>'}<h1>What are you taking this semester?</h1><p>You'll pick new ones each semester.</p>`;
  return `<div class="onboard">${newTerm ? '' : nav(fromProfile ? 'Profile' : 'Minor', 'Your classes')}
    <header class="step-head">${head}</header>
    <label class="searchbar">${ic('search')}<input type="search" data-input="courses" placeholder="Search any Ohio State course" autocomplete="off"><button class="clear" data-act="clearCourses">${ic('circle-x')}</button></label>
    <div class="js-cbody">${courseSections().map(sectionHTML).join('')}</div>
    <div class="js-cres hidden"></div>
    <div class="bottom-cta"><button class="btn primary block" data-act="doneClasses" data-from="${fromProfile ? 1 : ''}" ${S.classes.length ? '' : 'disabled'}>${ctaLabel(fromProfile)}</button></div></div>`;
}

/* ---------- main screens ---------- */
// on a phone the logo sits at the top of each main page (on a computer it's in the left bar); both go to the website's home page
const phoneLogo = '<a class="mbrand" href="../" aria-label="TutorU home page"><img src="icons/wordmark.svg" alt=""></a>';
function home() {
  const top = myTAs()
    .sort((a, b) => byStars(a[0], b[0]))
    .slice(0, 5);
  let up = '';
  const nx = S.sessions.filter((s) => ['pending', 'booked'].includes(sesStatus(s)) && !isPast(s) && T(s.ta)).sort((a, b) => a.when.localeCompare(b.when))[0];
  if (nx) {
    const t = T(nx.ta),
      wait = sesStatus(nx) === 'pending';
    up = `<h2 class="a-head">Up next. <span>${wait ? `Waiting for ${esc(first(t))} to accept.` : 'Your next session.'}</span></h2><div class="group"><button class="row has-av upnext" data-act="tab" data-k="sessions">${av(t, 40)}<span class="rt"><b>${nx.cid} with ${first(t)}</b><span>${nx.label} · ${nx.time} · ${esc(nx.place)}</span></span>${ic('chevron-right', 'chev')}</button></div>`;
  }
  return `${phoneLogo}<header class="a-hero"><h1>Find your TA.</h1><p class="a-sub">Every TA and tutor for your classes. All in one place.</p>${searchField('Search classes or TAs')}</header>
    <div class="js-body">${up}
    <h2 class="a-head">Your classes. <span>Pick one to see who can help.</span></h2>
    <div class="shelf">${S.classes
      .map((code) => {
        const c = course(code),
          ts = tasFor(code),
          free = ts.filter((t) => t.kind === 'ta').length;
        return `<button class="a-card" style="--c:${c.color}" data-act="openClass" data-id="${code}"><span class="k">${c.code}</span><b>${esc(c.title)}</b><span class="m">${ts.length ? `${plural(ts.length, 'person')} can help${free ? ` · ${free} free` : ''}` : 'No one yet'}</span><span class="a-link">${ts.length ? 'See who' : 'Open'}</span></button>`;
      })
      .join('')}<button class="a-card add" data-act="editClasses">${ic('circle-plus')}Add a class</button></div>
    ${top.length ? `<h2 class="a-head">${top[0][0].reviews ? 'Top rated. <span>The best-reviewed TAs and tutors in your classes.</span>' : 'Ready to help. <span>TAs and tutors in your classes.</span>'}</h2>
    <div class="group a-top">${top.map(([t, c], i) => taRow(t, c, i + 1)).join('')}</div>` : ''}</div>
    <div class="js-results"></div>`;
}
function classScreen(code, f = 'all', back = 'Classes') {
  const c = course(code),
    all = tasFor(code),
    list = all.filter((t) => f === 'all' || t.kind === f),
    free = all.filter((t) => t.kind === 'ta').length;
  return `${nav(back, c.code)}<header class="class-head" style="--c:${c.color}"><p class="code">${c.code}</p><h1>${esc(c.title)}</h1><p class="sub">${all.length ? `${plural(all.length, 'person')} can help${free ? ` · ${free} with free office hours` : ''}` : 'No TAs or tutors yet'}</p></header>${all.length ? freeTimesRow(code) : ''}
    ${all.length ? `<div class="seg">${[
      ['all', 'All'],
      ['ta', 'Course TAs'],
      ['tutor', 'Tutors'],
    ]
      .map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-act="seg" data-f="${k}">${l}</button>`)
      .join('')}</div>
    <div class="group">${list.map((t) => taRow(t, code)).join('') || '<div class="empty">None yet for this class.</div>'}</div>
    <p class="foot">TA office hours are free. Tutors got an A or A- in this class and set their own price.</p>` : `<div class="empty">${ic('users')}<h3>No one here yet</h3>TAs and tutors show up here as soon as they join.</div>`}
    ${S.classes.includes(code) ? '' : `<div class="addclass"><button class="btn secondary block" data-act="addClass" data-id="${code}">${ic('plus')}Add to my classes</button></div>`}`;
}
function taScreen(id, code, back) {
  const t = T(id),
    rv = DB_HELPERS || !SAMPLES ? REVIEWS[id] || [] : [0, 1].map((i) => REVIEW_POOL[(hashStr(id) + i * 2) % REVIEW_POOL.length]).map(([body, who]) => ({ stars: 5, body, when: `${who} · ${code}` })); // only the demo has sample reviews
  return `${nav(back, t.name)}<div class="ta-head">${av(t, 92)}<h1>${t.name}</h1>
    <span class="badge ${t.kind}">${t.kind === 'ta' ? ic('badge-check') + 'Course TA' : ic('graduation-cap') + 'Tutor'}</span><p class="sub">${esc(t.year)}</p></div>
    <div class="stats"><div><b>${t.reviews ? t.rating.toFixed(1) : 'New'}</b><span>${t.reviews ? plural(t.reviews, 'review') : 'no reviews yet'}</span></div><div><b>${t.sessions}</b><span>sessions</span></div><div><b>${price(t).replace('/hr', '')}</b><span>${t.rate ? 'per hour' : 'office hours'}</span></div></div>
    <h2 class="glabel">Helps with</h2><div class="group">${t.courses
      .map((k) => {
        const c = course(k);
        return `<button class="row has-sq" data-act="openClass" data-id="${k}"><span class="sq" style="background:${c.color}">${c.short}</span><span class="rt"><b>${c.code}</b><span>${esc(c.title)}</span></span><span class="grade">${t.grades && t.grades[k] ? 'Got an ' + t.grades[k] : 'TA'}</span>${ic('chevron-right', 'chev')}</button>`;
      })
      .join('')}</div>
    ${t.bio ? `<h2 class="glabel">About</h2><div class="group pad">${esc(t.bio)}</div>` : ''}
    <h2 class="glabel">Free hours</h2><div class="group">${!t.hours.length ? '<div class="pad muted">None set yet. Send a message to find a time.</div>' : t.hours.map((h) => `<div class="row hrow"><span class="day">${h[0]}</span><span class="rt"><b style="font-weight:500">${h[1]}</b><span>${ic(h[2] === 'Zoom' ? 'video' : 'map-pin')}${esc(h[2])}</span></span></div>`).join('')}</div>
    <h2 class="glabel">Reviews</h2><div class="group">${rv.map((r) => `<div class="review">${stars(r.stars)}${r.body ? `<p>${esc(r.body)}</p>` : ''}<small>${esc(r.when)}</small></div>`).join('') || `<div class="pad muted">No reviews yet.</div>`}</div>
    <div class="actionbar"><button class="btn secondary" data-act="message" data-id="${id}" data-cid="${code}">${ic('message-circle')}Message</button>${t.taking === false ? `<button class="btn primary" disabled>Not taking requests</button>` : `<button class="btn primary" data-act="book" data-id="${id}" data-cid="${code}">Ask for a time</button>`}</div>`;
}
// Two areas: people suggested (the TAs and tutors in their classes and anyone they've booked, highest stars first), and the chats they've started.
function inbox() {
  const ids = Object.keys(S.threads)
    .filter((id) => T(id) && S.threads[id].msgs.length)
    .sort((a, b) => S.threads[b].at - S.threads[a].at);
  const seen = new Set(ids),
    open = [...S.sessions.filter((s) => T(s.ta)).map((s) => [T(s.ta), s.cid]), ...myTAs()].filter(([t]) => !seen.has(t.id) && seen.add(t.id)).sort((a, b) => byStars(a[0], b[0])),
    empty = S.classes.filter((c) => !tasFor(c).length);
  const chatRow = (id) => {
    const t = T(id),
      th = S.threads[id],
      last = th.msgs[th.msgs.length - 1];
    return `<button class="row has-av" data-act="openChat" data-id="${id}">${av(t, 48)}<span class="rt"><b>${t.name}${th.unread ? '<span class="unread"></span>' : ''}</b><span>${last.me ? 'You: ' : ''}${esc(last.text)}</span></span>${ic('chevron-right', 'chev')}</button>`;
  };
  const newRow = ([t, c]) =>
    `<button class="row has-av" data-act="message" data-id="${t.id}" data-cid="${c}">${av(t, 48)}<span class="rt"><b>${t.name}</b><span>${t.kind === 'ta' ? 'Course TA' : 'Tutor'} · ${esc(c)}</span></span><span class="rating">${t.reviews ? ic('star') + t.rating.toFixed(1) : 'New'}</span><span class="say">Message</span></button>`;
  const waitRow = (code) => {
    const c = course(code);
    return `<button class="row has-sq" data-act="openClass" data-id="${code}"><span class="sq" style="background:${c.color}">${c.short}</span><span class="rt"><b>${c.code}</b><span>No tutor yet. You can message them here once one joins.</span></span>${ic('chevron-right', 'chev')}</button>`;
  };
  return `${phoneLogo}<header class="lt"><h1>Messages</h1></header>
    <div class="msgcols"><section>
    ${open.length ? `<h2 class="glabel">Suggested. <span>Highest rated for your classes.</span></h2><div class="group">${open.map(newRow).join('')}</div>` : ''}
    ${empty.length ? `<h2 class="glabel">${open.length ? 'Your other classes.' : 'Suggested.'}</h2><div class="group">${empty.map(waitRow).join('')}</div>` : ''}
    ${open.length || empty.length ? '' : '<h2 class="glabel">Suggested.</h2><div class="group pad muted">You have a chat with everyone in your classes.</div>'}</section>
    ${chatsArea(ids.map(chatRow))}</div>`;
}
const chatsArea = (rows) => `<section class="${rows.length ? 'has' : ''}"><h2 class="glabel">Your chats.</h2>${rows.length ? `<div class="group">${rows.join('')}</div>` : '<div class="group pad muted">None yet. Message someone and your chat shows up here.</div>'}</section>`;
function chat(id) {
  const t = T(id),
    th = S.threads[id] || { msgs: [] };
  return `<div class="chat"><div class="nav"><button class="back" data-act="back">${ic('chevron-left')}<span>Back</span></button><span class="nav-title nav-person">${av(t, 32)}${first(t)}</span><span></span></div>
    <div class="msgs"><p class="stamp">${t.kind === 'ta' ? 'Course TA' : 'Tutor'}</p>${th.msgs.map((m) => `<div class="bub ${m.me ? 'me' : ''}">${esc(m.text)}</div>`).join('')}</div>
    <form class="composer" data-form="send" data-id="${id}"><input placeholder="Message ${first(t)}" autocomplete="off"><button aria-label="Send">${ic('arrow-up')}</button></form></div>`;
}
function profile() {
  const nm = S.user.name;
  return `${phoneLogo}<header class="lt"><h1>Profile</h1></header>
    <div class="group me"><span class="av" style="--s:56px;background:var(--accent)">${esc(nm ? initials(nm) : S.user.id[0].toUpperCase())}</span><span class="rt"><b>${esc(nm || S.user.email)}</b><span>${ic('badge-check')}${nm ? esc(S.user.email) : 'Email confirmed'}</span></span></div>
    <h2 class="glabel">Your studies.</h2><div class="group">
      <button class="row kv" data-act="editYear"><span class="rt"><b>Year</b></span><span class="v">${esc(levelName() || 'Pick one')}</span>${ic('chevron-right', 'chev')}</button>
      <button class="row kv" data-act="editMajor"><span class="rt"><b>${isGrad() ? 'Program' : 'Major'}</b></span><span class="v">${esc(S.major || 'Pick one')}</span>${ic('chevron-right', 'chev')}</button>
      <button class="row kv" data-act="editMinor"><span class="rt"><b>Minor</b></span><span class="v">${esc(S.minor || 'None')}</span>${ic('chevron-right', 'chev')}</button>
      <button class="row kv" data-act="editClasses"><span class="rt"><b>Classes this semester</b></span><span class="v">${S.classes.length}</span>${ic('chevron-right', 'chev')}</button></div>
    ${S.admin ? `<h2 class="glabel">Admin.</h2><div class="group"><button class="row kv" data-act="openApprove"><span class="rt"><b>Approve tutors</b></span>${ic('chevron-right', 'chev')}</button></div>` : ''}
    <h2 class="glabel">Help other students.</h2><div class="group">${
      S.mine || S.user.role === 'tutor'
        ? `<button class="row has-sq" data-act="switchMode"><span class="sq" style="background:var(--accent)">${ic('graduation-cap')}</span><span class="rt"><b>Switch to tutor view</b><span>Your requests, messages and listing</span></span>${ic('chevron-right', 'chev')}</button>`
        : S.tutor
        ? `<div class="row has-sq"><span class="sq" style="background:var(--ok)">${ic('hourglass')}</span><span class="rt"><b>Tutor application</b><span>${S.tutor.cid} · ${S.tutor.status === 'rejected' ? 'not approved' : 'in review'}</span></span></div>`
        : `<button class="row has-sq" data-act="becomeTutor"><span class="sq" style="background:var(--accent)">${ic('graduation-cap')}</span><span class="rt"><b>Become a tutor</b><span>Got an A? Get paid to help.</span></span>${ic('chevron-right', 'chev')}</button>`
    }</div>
    ${leaveGroup()}`;
}
// the end of Profile and of a tutor's Account
const leaveGroup = () => `<div class="group" style="margin-top:28px"><a class="row kv" href="../privacy.html"><span class="rt"><b>Privacy</b></span>${ic('chevron-right', 'chev')}</a>
      <button class="row danger" data-act="signout">Sign out</button></div>
    <button class="leave" data-act="askDelete">Delete account</button>`;
const DEL = { busy: false, err: '', at: 0 };
const deleteHTML = () => `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>Delete your account?</b></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    <p class="hint">This removes your account, classes, sessions, chats and reviews${S.mine || S.tutor ? ', and your tutor listing' : ''}. Upcoming sessions are cancelled. You can't undo it.</p>
    <p class="err" role="alert">${esc(DEL.err)}</p>
    <button class="btn primary block" style="margin-top:8px" data-act="deleteAccount" ${DEL.busy ? 'disabled' : ''}>${DEL.busy ? 'Deleting...' : 'Delete my account'}</button>`;

/* ---------- sheets ---------- */
let B = null,
  sheetEl = null,
  scrimEl = null,
  sheetHeld = false; // true while a sheet has to be finished (rating a session)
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
  icons();
  sheetEl.getBoundingClientRect();
  scrimEl.classList.add('on');
  sheetEl.classList.add('on');
  $app.classList.add('notabs');
}
function setSheet(html) {
  sheetEl.innerHTML = html;
  icons();
}
function closeSheet(now) {
  if (!sheetEl) return;
  const s = sheetEl,
    m = scrimEl;
  sheetEl = scrimEl = null;
  if (now) {
    s.remove();
    m.remove();
    return;
  }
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
    undo && undo();
    el.classList.remove('on');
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
    Object.assign(AUTH, { mode: d.m, step: 'email', err: '', pw: '', showPw: false });
    redrawTop(); // nothing is selected on open, so saved names and emails only show once a box is tapped
  },
  pickRole(d) {
    authKeep();
    AUTH.role = d.r;
    AUTH.err = '';
    redrawTop();
  },
  async sendCode() {
    if (AUTH.busy) return;
    authKeep();
    if (AUTH.mode === 'signup' && (!AUTH.first.trim() || !AUTH.last.trim())) {
      AUTH.err = 'Add your first and last name.';
      redrawTop();
      return document.getElementById(AUTH.first.trim() ? 'last' : 'first')?.focus({ preventScroll: true });
    }
    const ok = osuEmail(AUTH.email);
    if (!ok) {
      AUTH.err = 'Use your Ohio State email, like buckeye.1@osu.edu';
      return redrawTop();
    }
    if (AUTH.mode === 'signup' && AUTH.pw.length < 8) {
      AUTH.err = 'Use at least 8 characters for your password.';
      return redrawTop();
    }
    Object.assign(AUTH, ok, { busy: true, err: '' });
    redrawTop();
    try {
      await MAIL.send(AUTH.email, AUTH.role);
      Object.assign(AUTH, { step: 'code', sentAt: Date.now(), busy: false });
    } catch (e) {
      Object.assign(AUTH, { busy: false, err: authError(e) });
    }
    redrawTop();
    if (AUTH.step === 'code') document.getElementById('code')?.focus({ preventScroll: true });
  },
  resendCode() {
    if (waitLeft()) return;
    ACT.sendCode().then(() => !AUTH.err && toast('New code sent'));
  },
  changeEmail() {
    Object.assign(AUTH, { step: 'email', err: '', sentAt: 0 });
    redrawTop();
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
      await MAIL.verify(AUTH.email, code);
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
        await MAIL.setPassword(AUTH.pw); // saved only once the email is proven theirs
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
    const ok = osuEmail(AUTH.email);
    AUTH.err = !ok ? 'Use your Ohio State email, like buckeye.1@osu.edu' : !AUTH.pw ? 'Type your password.' : '';
    if (AUTH.err) return redrawTop();
    await ACT.tryAuth(ok, () => MAIL.login(ok.email, AUTH.pw));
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
      await go();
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
    Object.assign(AUTH, { mode: 'welcome', step: 'email', busy: false, err: '', first: '', last: '', email: '', pw: '', showPw: false, testCode: '' });
    if (LIVE)
      try {
        if (!(await DB.load())) return ACT.signout();
      } catch (e) {
        console.error(e);
        save();
        return setRoot(offlineScreen);
      }
    save();
    start();
    // A new tutor goes straight on to their tutor details: the class, their grade, price and a few lines about them.
    if (signup && tutorView() && !S.mine && !S.tutor) setTimeout(() => ACT.becomeTutor(), 350);
  },
  pickLevel(d) {
    LEVEL = d.v;
    redrawTop();
  },
  pickYear(d) {
    const was = isGrad();
    S.year = d.v;
    LEVEL = null;
    if (was !== isGrad()) {
      // undergrad majors and grad programs are different lists
      if (!majorObj()) S.major = null;
      if (S.minor && !minorObj()) S.minor = undefined;
    }
    OPEN.clear();
    save();
    if (d.f) {
      changed();
      if (S.major) pop();
      else swap(majorStep, true);
    } else {
      draw(cur());
      push(majorStep, false);
    }
  },
  toggleArea(d, el) {
    const box = el.closest('.area'),
      open = !box.classList.contains('open');
    box.classList.toggle('open', open);
    open ? AREA_OPEN.add(d.a) : AREA_OPEN.delete(d.a);
  },
  showAll(d) {
    OPEN.add(d.sec);
    redrawTop();
  },
  editYear() {
    LEVEL = null;
    push(yearStep, true);
  },
  pickMajor(d) {
    S.major = d.v;
    save();
    if (d.f) {
      changed();
      pop();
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
      pop();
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
    push(classesStep, true);
  },
  editMajor() {
    push(majorStep, true);
  },
  editMinor() {
    push(minorStep, true);
  },
  tab(d) {
    S.tab = d.k;
    save();
    setRoot(ROOTS[d.k]);
  },
  back() {
    pop();
  },
  openClass(d) {
    push(classScreen, d.id, 'all', titleOf(cur()));
  },
  openTA(d) {
    push(taScreen, d.id, d.cid, titleOf(cur()));
    if (LIVE) DB.loadReviews(d.id);
  },
  seg(d) {
    const el = cur();
    el._args[1] = d.f;
    draw(el);
  },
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
    if (!s || (LIVE && /^s\d+$/.test(s.id))) return toast('Still sending. Try again in a second.');
    S.sessions.splice(i, 1);
    if (LIVE) DB.setBooking(s, 'cancelled');
    changed();
    redrawTop();
    toast('Session cancelled', () => {
      if (LIVE) {
        s.status = 'pending';
        DB.setBooking(s, 'pending');
      }
      S.sessions.splice(i, 0, s);
      changed();
      redrawTop();
    });
  },
  message(d) {
    S.threads[d.id] = S.threads[d.id] || { msgs: [], at: Date.now(), cid: d.cid };
    save();
    push(chat, d.id);
  },
  openChat(d) {
    if (S.threads[d.id]) S.threads[d.id].unread = false;
    if (LIVE) DB.markRead(d.id);
    save();
    push(chat, d.id);
    changed();
  },
  becomeTutor() {
    TP = { name: S.user.name || '', cid: '', grade: 'A', rate: 20, bio: '', err: '' };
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
    S = fresh();
    save();
    AUTH.mode = 'welcome';
    setRoot(signin);
  },
};

Object.assign(ACT, TUTOR_ACT);

let dragging = false;
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]');
  if (!a || a.closest('#toast') || dragging) return;
  ACT[a.dataset.act] && ACT[a.dataset.act](a.dataset, a);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'first') document.getElementById('last')?.focus({ preventScroll: true });
  if (e.key === 'Enter' && e.target.id === 'last') document.getElementById('email')?.focus({ preventScroll: true });
  if (e.key === 'Enter' && e.target.id === 'email') AUTH.mode === 'reset' ? ACT.sendCode() : document.getElementById('pw')?.focus({ preventScroll: true });
  if (e.key === 'Enter' && e.target.id === 'pw') AUTH.step === 'newpw' ? ACT.savePw() : AUTH.mode === 'login' ? ACT.login() : ACT.sendCode();
  if (e.key === 'Escape' && sheetEl) ACT.closeSheet();
  if (e.key === 'Enter' && e.target.id === 'code') ACT.verifyCode();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'code') {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, CODE_LEN);
    if (e.target.value.length === CODE_LEN) ACT.verifyCode();
    return;
  }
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
    scr.querySelector('.js-results').innerHTML = results(v);
    icons();
    syncChrome();
  }
  if (k === 'filter') {
    scr.querySelectorAll('[data-k]').forEach((r) => (r.style.display = r.dataset.k.includes(n) ? '' : 'none'));
    scr.querySelectorAll('.area').forEach((a) => {
      a.style.display = a.querySelector('[data-k]:not([style*="none"])') ? '' : 'none';
      a.classList.toggle('found', !!n);
    });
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
      ? `<p class="college">${plural(hits.length, 'course')}</p><div class="group">${hits.map(pickRow).join('')}</div>`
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
    th.msgs.push({ me: true, text });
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
  th.msgs.push({ me: true, text });
  th.at = Date.now();
  save();
  redrawTop();
  cur().querySelector('.composer input').focus();
  cur().scrollTop = 1e6;
  if (LIVE) return DB.send(id, th.cid, text);
  setTimeout(() => {
    th.msgs.push({
      me: false,
      text:
        t.kind === 'ta'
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

/* ---------- swipe from the left edge to go back (follows the finger, carries momentum) ---------- */
let drag = null;
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);
$app.addEventListener('pointerdown', (e) => {
  const x = e.clientX - $app.getBoundingClientRect().left;
  if (stack.length < 2 || x > 24 || sheetEl || wide.matches) return;
  drag = { x0: e.clientX, top: cur(), under: stack[stack.length - 2], w: $app.clientWidth, hist: [[e.clientX, e.timeStamp]], on: false, id: e.pointerId, x: 0 };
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
  drag.under.style.transform = `translateX(${-28 + (28 * x) / drag.w}%)`;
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

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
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
    const [p, h, b, m, a, rt] = await Promise.all([
      c.from('profiles').select('*').eq('id', DB.uid).maybeSingle(),
      c.from('helpers').select('*').or(`approved.eq.true,user_id.eq.${DB.uid}`),
      c.from('bookings').select('*').eq('student_id', DB.uid).gte('starts_at', new Date(Date.now() - 120 * 864e5).toISOString()),
      c.from('messages').select('*').eq('student_id', DB.uid).order('created_at'),
      c.from('tutor_applications').select('*').eq('user_id', DB.uid).order('created_at', { ascending: false }).limit(1),
      c.rpc('tutoru_my_ratings'),
    ]);
    if (stale()) return 'stale';
    const err = [p, h, b, m, a].find((r) => r.error);
    if (err) throw err.error;
    if (!p.data) {
      // deleted on another device: sign this one out too, so nothing of theirs stays here
      await c.auth.signOut({ scope: 'local' }).catch(() => {});
      return false;
    }
    const mine = h.data.find((r) => r.user_id === DB.uid && r.approved);
    S.mine = mine ? mine.id : null;
    DB_HELPERS = h.data.filter((r) => r.approved && !r.sample).map((r) => ({
      id: r.id,
      user_id: r.user_id,
      taking: r.taking,
      sample: r.sample,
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
    }));
    const pr = p.data;
    S.user = { id: pr.email.split('@')[0], email: pr.email, role: pr.role, name: session.user.user_metadata?.name || '', verified: true };
    S.admin = !!pr.is_admin;
    S.major = pr.major || null;
    S.minor = pr.major ? pr.minor : undefined;
    S.classes = pr.classes || [];
    S.year = pr.year || null;
    const over = (r) => Date.parse(r.starts_at) + 36e5 <= Date.now();
    // coming up: everything still open, plus times the tutor cancelled; past: only sessions that were accepted
    const rows = b.data.filter((r) =>
      over(r) ? ['booked', 'done'].includes(r.status) : r.status !== 'cancelled' || (r.cancelled_by && r.cancelled_by !== DB.uid),
    );
    DB.knowsRated = !rt.error; // without the list, never ask again for one they already gave
    S.rated = Object.fromEntries((rt.data || []).map((r) => [r.booking_id, r.stars]));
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
    S.threads = {};
    m.data.forEach(DB.addMsg);
    S.tutor = a.data[0] ? { cid: a.data[0].course, status: a.data[0].status } : null;
    DB.synced = JSON.stringify([S.major, S.minor ?? null, S.classes, S.year ?? null]);
    await DB.loadTaken();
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
    th.msgs.push({ me, text: r.body, dbId: r.id });
    th.at = Date.parse(r.created_at);
    if (!me && !r.read_at) th.unread = true;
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
    clearTimeout(DB.timer);
    const timer = (DB.timer = setTimeout(async () => {
      const { error } = await (await sbClient()).from('profiles').update({ major: S.major, minor: S.minor ?? null, classes: S.classes, year: S.year ?? null }).eq('id', DB.uid);
      if (DB.timer === timer) DB.timer = null; // a newer change may already be waiting its turn
      if (error) return DB.fail(error);
      DB.synced = now;
    }, 500));
  },
  async setBooking(s, status) {
    if (!LIVE) return true;
    const { error } = await (await sbClient()).from('bookings').update({ status }).eq('id', s.id);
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
  async apply(course, grade, rate, bio, name) {
    const { error } = await (await sbClient()).from('tutor_applications').insert({ course, grade: grade === 'A-' ? 'A-' : 'A', rate, bio: bio || null, name: name || null });
    if (error) DB.fail(error);
    return !error;
  },
};

Object.assign(DB, TUTOR_DB);
document.addEventListener('visibilitychange', () => !document.hidden && DB.refresh());
window.addEventListener('online', () => DB.refresh());

async function boot() {
  history.replaceState({ depth: 0 }, '');
  if (LIVE && S.user) {
    setRoot(loadingScreen);
    try {
      if (!(await DB.load())) S = fresh();
    } catch (e) {
      console.error(e);
      return setRoot(offlineScreen); // never the sample people
    }
    save();
  }
  if (!S.user) authFromLink();
  classesFromLink();
  start();
}
boot();
