// TutorU: free times, requests and the tutor side. Loaded before app.js, which adds these to its
// screens (ROOTS), taps (ACT) and database calls (DB).
// How a session happens: a student picks a free time -> it waits as "pending" -> the TA or tutor
// accepts (it's booked) or declines (the student picks another time).

/* ---------- student: free times for a class ---------- */
function timesScreen(code, di = 0) {
  const ts = tasFor(code).filter((t) => t.taking !== false),
    days = [0, 1, 2, 3, 4, 5, 6].map(dayStart);
  const byDay = days.map((d) => {
    const m = new Map();
    ts.forEach((t) =>
      slotTimes(t, d).forEach((x) => {
        if (isTaken(t, x.at)) return;
        if (!m.has(+x.at)) m.set(+x.at, { x, who: [] });
        m.get(+x.at).who.push(t);
      }),
    );
    return [...m.values()].sort((a, b) => a.x.at - b.x.at);
  });
  const list = byDay[di];
  return `${nav(code, 'Free times')}<header class="lt"><h1>Free times</h1><p class="lede2">Pick a time with someone. They accept it, then you're booked.</p></header>
    <div class="days wk">${days
      .map(
        (d, i) =>
          `<button class="daychip ${i === di ? 'on' : ''}" data-act="tDay" data-i="${i}">${i === 0 ? 'Today' : i === 1 ? 'Tmrw' : DAYS[d.getDay()]}<b>${d.getDate()}</b><span class="dotm ${byDay[i].length ? '' : 'none'}"></span></button>`,
      )
      .join('')}</div>
    ${
      list.length
        ? `<div class="group">${list
            .map(
              ({ x, who }) =>
                `<div class="row slotrow"><span class="tm">${x.s}</span><span class="who">${who
                  .map(
                    (t) =>
                      `<button class="pick" data-act="pickSlot" data-id="${t.id}" data-cid="${code}" data-at="${+x.at}">${av(t, 26)}<span>${esc(first(t))} · ${t.rate ? '$' + t.rate : 'Free'}</span></button>`,
                  )
                  .join('')}</span></div>`,
            )
            .join('')}</div>`
        : `<div class="empty">${ic('calendar-x')}<h3>No free times ${di === 0 ? 'left today' : 'on ' + DAYS[days[di].getDay()]}</h3>Try another day, or message someone to set a time.</div>`
    }`;
}
// "Next open Tue 3:00 PM", or just "Not taking requests" / "Full this week"
const openLine = (t) => {
  const n = nextOpen(t);
  return /^(Today|Tomorrow|Sun|Mon|Tue|Wed|Thu|Fri|Sat) /.test(n) ? 'Next open ' + n : n;
};
const openCount = (code) =>
  tasFor(code)
    .filter((t) => t.taking !== false)
    .reduce((n, t) => n + bookDays(t).reduce((m, d) => m + slotTimes(t, d.d).filter((x) => !isTaken(t, x.at)).length, 0), 0);
const freeTimesRow = (code) => {
  const n = openCount(code);
  return `<div class="group ftimes"><button class="row" data-act="openTimes" data-id="${code}"><span class="rt"><b>Free times this week</b><span>${n ? plural(n, 'open time') + ' · pick one to ask' : 'None open right now'}</span></span>${ic('chevron-right', 'chev')}</button></div>`;
};

/* ---------- student: asking for a time (the booking sheet) ---------- */
// the next 7 days this TA has free times on
function bookDays(t) {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = dayStart(i);
    if (slotTimes(t, d).length) out.push({ d, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAYS[d.getDay()] });
  }
  return out;
}
const campusPlace = (t) => (t.hours.find((h) => h[2] !== 'Zoom') || [0, 0, 'Campus'])[2];
const placeAt = (t, x, fmt) => (fmt === 'Zoom' ? 'Zoom' : x && x.place !== 'Zoom' ? x.place : campusPlace(t));
function requestHTML() {
  const t = T(B.ta),
    days = bookDays(t),
    day = days[B.day],
    times = day ? slotTimes(t, day.d) : [],
    x = times.find((x) => x.s === B.time);
  if (!B.format) B.format = t.formats[0] || 'In person';
  B.on = day ? +day.d : null; // the date itself, in case a day drops off the list while this is open
  const when = day ? (day.label === 'Today' || day.label === 'Tomorrow' ? day.label.toLowerCase() : day.label) : '';
  return `<div class="grabber"></div><div class="sh-head">${av(t, 44)}<span class="rt"><b>Ask ${first(t)} for a time</b><span>${B.cid} · ${t.rate ? `$${t.rate} for 1 hour` : 'Free office hours'}</span></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    ${
      days.length
        ? `<h3 class="sh-label">Day</h3><div class="days">${days.map((d, i) => `<button class="daychip ${B.day === i ? 'on' : ''}" data-act="bDay" data-i="${i}">${d.label}<b>${d.d.getDate()}</b></button>`).join('')}</div>
    <h3 class="sh-label">Time</h3>${
      day
        ? `<div class="times">${times.map((y) => `<button class="slot ${B.time === y.s ? 'on' : ''}" data-act="bTime" data-s="${y.s}" ${isTaken(t, y.at) ? 'disabled' : ''}>${y.s}</button>`).join('')}</div>`
        : `<p class="hint">Pick a day to see free times.</p>`
    }
    <h3 class="sh-label">Where</h3><div class="opts">${t.formats.map((f) => `<button class="opt ${B.format === f ? 'on' : ''}" data-act="bFmt" data-f="${f}">${ic(f === 'Zoom' ? 'video' : 'map-pin')}<span class="rt"><b>${f}</b><span>${f === 'Zoom' ? 'Meet online' : esc(placeAt(t, x, f))}</span></span></button>`).join('')}</div>
    <button class="btn primary block" data-act="sendRequest" ${x ? '' : 'disabled'}>${x ? `Ask for ${when} at ${B.time}` : 'Pick a day and time'}</button>
    <p class="fine">${first(t)} accepts or declines. Nothing is booked until they accept.</p>`
        : `<p class="hint">${first(t)} has no free times this week. Message them to set one up.</p>`
    }`;
}

/* ---------- student: Sessions, on the Classes page ---------- */
// Only when, what, who and where (owner, 2026-12-29: "simple but look expensive ... only keep the key and important parts").
// Price and Cancel are one tap away.
const mySessions = () => S.sessions.filter((s) => T(s.ta) && !S.dismissed.includes(s.id)).sort((a, b) => a.when.localeCompare(b.when));
const pastSessions = () => mySessions().filter((s) => isPast(s) && ['booked', 'done'].includes(sesStatus(s))).reverse();
const isOff = (s) => ['declined', 'cancelled'].includes(sesStatus(s));
const sesNote = (s) => {
  const who = esc(first(T(s.ta)));
  return { pending: `Waiting for ${who}`, declined: `${who} can't make it`, cancelled: `${who} cancelled` }[sesStatus(s)] || '';
};
// the page: a month like Apple's Calendar with a dot under each day that has a session, and every session listed beside it
const CAL = { y: 0, m: 0, day: null }; // the month on show, and the day that is open (null: none)
const dayOf = (at) => new Date(at).setHours(0, 0, 0, 0);
const dot = (s) => `<i class="dot-s ${isOff(s) ? 'off' : isPast(s) ? 'past' : sesStatus(s) === 'pending' ? 'wait' : ''}"></i>`;
// one session, the same everywhere on this page; the date is left out under a day that already says it
function sesRow(s, dated = true) {
  const [tag, act] = isPast(s) ? ['div', ''] : ['button', isOff(s) ? `data-act="newTime" data-cid="${s.cid}" data-id="${s.id}"` : `data-act="openSession" data-id="${s.id}"`];
  return `<${tag} class="sx-row" ${act}><span class="sx-day">${dated ? `<b>${dateLong(new Date(s.at))}</b><span>${s.time}</span>` : `<b>${s.time}</b>`}</span><span class="sx-what"><b>${esc(shortName(s.cid))}</b><span>${esc(T(s.ta).name)}</span></span><span class="sx-where">${isOff(s) ? '<b>New time</b>' : esc(s.place)}</span></${tag}>`;
}
function calendar(list) {
  if (!CAL.y) [CAL.y, CAL.m] = [new Date().getFullYear(), new Date().getMonth()];
  const on = {};
  list.forEach((s) => (on[dayOf(s.at)] ||= []).push(s));
  const lead = new Date(CAL.y, CAL.m, 1).getDay(),
    weeks = Math.ceil((lead + new Date(CAL.y, CAL.m + 1, 0).getDate()) / 7),
    today = dayStart(0).getTime();
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(CAL.y, CAL.m, 1 - lead + i),
      at = d.getTime(),
      has = on[at];
    const cls = `cal-d ${d.getMonth() === CAL.m ? '' : 'out'} ${at === today ? 'today' : ''} ${at === CAL.day && has ? 'sel' : ''}`;
    if (!has) return `<span class="${cls}"><b>${d.getDate()}</b></span>`;
    return `<button class="${cls} has" data-act="calDay" data-at="${at}" aria-pressed="${at === CAL.day}" aria-label="${dateLong(d)}, ${plural(has.length, 'session')}"><b>${d.getDate()}</b><span class="dots">${has.slice(0, 3).map(dot).join('')}</span></button>`;
  });
  const open = on[CAL.day];
  return `<section class="cal"><header><h2>${new Date(CAL.y, CAL.m, 1).toLocaleDateString('en-US', { month: 'long' })} <span>${CAL.y}</span></h2><button data-act="calMonth" data-n="-1" aria-label="Month before">${ic('chevron-left')}</button><button data-act="calMonth" data-n="1" aria-label="Next month">${ic('chevron-right')}</button></header>
    <div class="cal-w" aria-hidden="true">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span>${d}</span>`).join('')}</div>
    <div class="cal-g">${cells.join('')}</div>
    ${open ? `<div class="cal-open"><h3>${new Date(CAL.day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</h3>${open.map((s) => sesRow(s, false)).join('')}</div>` : ''}</section>`;
}
// it sits under the classes on the main page (owner, 2026-12-29: Classes and Sessions combined, "to optimize space")
function sessionsPart() {
  const list = mySessions().filter((s) => !isPast(s)),
    past = pastSessions();
  // the headings say what state a session is in, with the same dot the calendar uses
  const part = (name, has) => (has.length ? `<section class="sx-part"><h2>${dot(has[0])}${name}</h2>${has.map((s) => sesRow(s)).join('')}</section>` : '');
  const is = (st) => list.filter((s) => sesStatus(s) === st);
  return `<div class="sx">${calendar([...past, ...list.filter((s) => !isOff(s))])}<div class="sx-all scrolls">${
      list.length
        ? part('Confirmed', is('booked')) + part('Waiting for a yes', is('pending')) + part("Tutor can't make it", list.filter(isOff))
        : `<div class="sx-none"><h2>Nothing coming up</h2></div>`
    }${past.length ? `<button class="sx-past" data-act="pastSessions">Past sessions${ic('chevron-right')}</button>` : ''}</div></div>`;
}
// the session window that is open keeps up when its session changes (saved, accepted, turned down)
let sesWindow = null;
function keepSession() {
  if (!sesWindow || sesWindow.el !== sheetEl) return (sesWindow = null);
  // a refresh makes new copies of the sessions, so find it again by its id
  const s = S.sessions.includes(sesWindow.s) ? sesWindow.s : S.sessions.find((x) => x.id === sesWindow.s.id);
  if (!s || isOff(s)) return closeSheet(); // its row now says what happened
  sesWindow.s = s;
  if (sesWindow.was === s.id + sesStatus(s)) return;
  sesWindow.was = s.id + sesStatus(s);
  setSheet(sessionHTML(s));
}
function sessionHTML(s) {
  const line = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>${esc(shortName(s.cid))}</b><span>${esc(T(s.ta).name)}</span></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    <dl class="sx-facts">${line('When', `${s.label}, ${s.time}`)}${line('Where', esc(s.place))}${line('Price', s.rate ? `$${s.rate}` : 'Free')}${line('Status', sesNote(s) || 'Confirmed')}</dl>
    <button class="btn secondary block" data-act="cancelSession" data-id="${s.id}">Cancel session</button>
    <p class="fine">Please cancel at least 2 hours ahead.</p>`;
}
function pastHTML() {
  const row = (s) => {
    const n = S.rated[s.id];
    return `<div class="sx-row was"><span class="sx-what"><b>${esc(shortName(s.cid))}</b><span>${esc(T(s.ta).name)}, ${MONTHS[new Date(s.at).getMonth()]} ${new Date(s.at).getDate()}</span></span>${n ? `<span role="img" aria-label="You gave ${plural(n, 'star')}">${stars(n)}</span>` : `<button class="btn secondary sm" data-act="rate" data-id="${s.id}">Rate</button>`}</div>`;
  };
  return `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>Past sessions</b></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div><div class="sx-list">${pastSessions().map(row).join('')}</div>`;
}

/* ---------- student: rating a finished session ---------- */
let R = null; // the review being written
const LATER = new Set(); // sessions whose rating couldn't be saved just now
// Every finished session has to be rated: the oldest unrated one opens on the main pages and stays until it has its stars.
function askRating() {
  if (sheetEl || stack.length !== 1 || !S.user || tutorView() || $app.classList.contains('setup') || (LIVE && !(DB.ready && DB.knowsRated))) return;
  const s = S.sessions
    .filter((x) => isPast(x) && ['booked', 'done'].includes(sesStatus(x)) && T(x.ta) && !S.rated[x.id] && !LATER.has(x.id))
    .sort((a, b) => a.at - b.at)[0];
  if (!s) return;
  R = { id: s.id, stars: 0, body: '', must: true };
  openSheet(rateHTML(), true);
}
setInterval(() => cur() && askRating(), 60000); // a session can finish while the app is open
function rateHTML() {
  const s = S.sessions.find((x) => x.id === R.id),
    t = T(s.ta);
  return `<div class="grabber"></div><div class="sh-head">${av(t, 44)}<span class="rt"><b>How was ${first(t)}?</b><span>${s.cid} · ${s.label}</span></span>${R.must ? '' : `<button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button>`}</div>
    <div class="starpick">${[1, 2, 3, 4, 5].map((n) => `<button class="${n <= R.stars ? 'on' : ''}" data-act="setStars" data-n="${n}" aria-label="${plural(n, 'star')}">${ic('star')}</button>`).join('')}</div>
    <textarea class="field" id="rBody" maxlength="1000" placeholder="What helped? (optional)">${esc(R.body)}</textarea>
    <button class="btn primary block" data-act="sendReview" ${R.stars ? '' : 'disabled'}>${R.stars ? 'Post review' : 'Pick a star to continue'}</button>
    <p class="fine">Your stars count toward ${first(t)}'s rating. Students see your review, not your name.</p>`;
}

/* ---------- tutor: Today ---------- */
const pretty = (h) => String(h || 'Student').replace(/^./, (c) => c.toUpperCase());
const who = (sid) => ({ name: pretty(S.names[sid]) });
const meNow = () => T(S.mine);
function todayScreen() {
  const me = meNow(),
    now = Date.now(),
    owed = (r) => r.rate ?? me.rate,
    reqs = S.reqs.filter((r) => r.status === 'pending' && r.at > now),
    up = S.reqs.filter((r) => r.status === 'booked' && r.at > now - 36e5),
    done = S.reqs.filter((r) => r.status === 'booked' && r.at <= now - 36e5);
  const row = (r, acts) =>
    `<div class="row ses">${dateBox(r.at)}<span class="rt"><b>${esc(who(r.sid).name)}</b><span>${esc(shortName(r.cid))}</span><span>${clock(r.at)}, ${esc(r.place || r.format)}</span></span><span class="end acts">${acts}</span></div>`;
  const note = !me.hours.length
    ? `<div class="group pad tnote">${ic('calendar-plus')}<span>Add the hours you're free so students can ask for a time.<br><button class="btn primary sm" data-act="addHours">Add free hours</button></span></div>`
    : me.taking === false
      ? `<div class="group pad tnote">${ic('pause')}<span>You're not taking new requests.<br><button class="btn primary sm" data-act="toggleTaking">Turn back on</button></span></div>`
      : '';
  return `${phoneLogo}<header class="lt"><h1>Today</h1></header><div class="ag">${note}<div class="agcols"><section>
    <h2 class="glabel">Requests ${reqs.length ? '<span>Accept the ones you want</span>' : ''}</h2>${
      reqs.length
        ? `<div class="group">${reqs.map((r) => row(r, `<button class="btn primary sm" data-act="accept" data-id="${r.id}">Accept</button><button class="btn secondary sm" data-act="decline" data-id="${r.id}">Decline</button>`)).join('')}</div>`
        : `<div class="group pad muted">No new requests. Students ask for times inside your free hours.</div>`
    }
    </section><section><h2 class="glabel">Coming up</h2>${
      up.length
        ? `<div class="group">${up.map((r) => row(r, `<button class="btn secondary sm" data-act="openTChat" data-id="${r.sid}" data-cid="${r.cid}">Message</button><button class="cancel" data-act="tCancel" data-id="${r.id}">Cancel</button>`)).join('')}</div>`
        : `<div class="group pad muted">Nothing booked yet.</div>`
    }
    </section></div>${done.reduce((n, r) => n + owed(r), 0) ? `<h2 class="glabel">This month</h2><div class="group pad earned"><b>$${done.reduce((n, r) => n + owed(r), 0)}</b><span>earned from ${plural(done.length, 'session')}</span></div>` : ''}</div>`;
}

/* ---------- tutor: Messages ---------- */
const tChatIds = () =>
  Object.keys(S.tthreads)
    .filter((sid) => S.tthreads[sid].msgs.length)
    .sort((a, b) => S.tthreads[b].at - S.tthreads[a].at);
const tChatRow = (sid, on) => threadRow(who(sid), S.tthreads[sid], 'openTChat', sid, on);
function tInbox() {
  const ids = tChatIds(),
    seen = new Set(ids),
    open = S.reqs.filter((r) => !seen.has(r.sid) && seen.add(r.sid)); // students who asked for a time but haven't written
  const newRow = (r) =>
    `<button class="row thread" data-act="openTChat" data-id="${r.sid}" data-cid="${r.cid}">${av(who(r.sid), 48)}<span class="rt"><b>${esc(who(r.sid).name)}</b><span>${esc(shortName(r.cid))}, ${whenLabel(r.at).replace(' · ', ' at ')}</span></span><span class="say">Message</span></button>`;
  return `${phoneLogo}<header class="lt"><h1>Messages</h1></header>
    <div class="msgcols"><section><h2 class="glabel">Your students <span>They asked you for a time</span></h2><div class="scrolls">${open.length ? `<div class="group">${open.map(newRow).join('')}</div>` : '<div class="group pad muted">Students who ask you for a time show up here to message.</div>'}</div></section>
    ${chatsArea(ids.map((sid) => tChatRow(sid)))}</div>`;
}
function tChat(sid) {
  const p = who(sid),
    th = S.tthreads[sid] || { msgs: [] };
  return chatPage(
    tChatIds().map((k) => tChatRow(k, k === sid)).join(''),
    p,
    `Student${th.cid ? ', ' + course(th.cid).title : ''}`,
    th.msgs,
    `<form class="composer" data-form="tsend" data-id="${sid}"><input placeholder="Reply to ${esc(p.name)}" maxlength="2000" autocomplete="off"><button aria-label="Send">${ic('arrow-up')}</button></form>`,
  );
}

/* ---------- tutor: My listing ---------- */
const RATES = [0, 10, 15, 20, 25, 30],
  MAX_RATE = 200; // the database takes whole dollars up to this
const TOO_HIGH = `The most you can charge is $${MAX_RATE} an hour.`;
// the usual prices, or a tutor's own (owner, 2026-12-29: "some people may choose more than $30 an hour"). on = which form it's in
const rateRow = (rate, own, on) =>
  `${RATES.map((r) => `<button class="opt ${own === '' && rate === r ? 'on' : ''}" data-act="setRate" data-r="${r}" data-on="${on}">${r ? '$' + r : 'Free'}</button>`).join('')}<label class="opt own ${own === '' ? '' : 'on'}"><span>$</span><input data-own="${on}" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="Your own" aria-label="Your own price per hour, in dollars" value="${esc(own)}"></label>`;
let ownSave; // a price typed on My listing saves a moment after they leave the box, unless they tapped one of the usual ones
function listing() {
  const me = meNow(),
    on = me.taking !== false;
  return `${phoneLogo}<header class="lt"><h1>My listing</h1></header>
    <div class="group"><button class="row kv" data-act="toggleTaking"><span class="rt"><b>Taking new students</b><span>${on ? 'Students can ask for your free times' : 'Off. No new requests'}</span></span><span class="switch ${on ? 'on' : ''}"></span></button></div>
    <h2 class="glabel">About you</h2><div class="group"><button class="row kv" data-act="editAbout"><span class="rt"><b>${esc(me.name)}${me.year ? ` · ${esc(me.year)}` : ''}</b><span>${esc(me.bio || 'Say what you help with')}</span></span>${ic('chevron-right', 'chev')}</button></div>
    <h2 class="glabel">Classes</h2><div class="group">${me.courses
      .map((k) => {
        const c = course(k);
        return `<div class="row has-sq">${callNo(k)}<span class="rt"><b>${esc(shortName(c.code))}</b></span><span class="grade">${me.grades && me.grades[k] ? 'Got an ' + me.grades[k] : 'TA'}</span></div>`;
      })
      .join(
        '',
      )}${S.tutor && S.tutor.status === 'pending' ? `<div class="row has-sq">${callNo(S.tutor.cid)}<span class="rt"><b>${esc(shortName(S.tutor.cid))}</b><span>In review</span></span></div>` : ''}
      <button class="row add" data-act="becomeTutor">${ic('plus')}<span>Add a class</span></button></div>
    ${
      me.kind === 'tutor'
        ? `<h2 class="glabel">Price per hour</h2><div class="chiprow padx">${rateRow(me.rate, RATES.includes(me.rate) ? '' : String(me.rate), 'listing')}</div>`
        : ''
    }
    <h2 class="glabel">Free hours</h2><div class="group">${me.hours
      .map(
        (h, i) =>
          `<div class="row hrow"><span class="day">${h[0]}</span><span class="rt"><b style="font-weight:500">${h[1]}</b><span>${ic(h[2] === 'Zoom' ? 'video' : 'map-pin')}${esc(h[2])}</span></span><button class="x" data-act="delHours" data-i="${i}" aria-label="Remove ${h[0]} ${h[1]}">${ic('x')}</button></div>`,
      )
      .join('')}<button class="row add" data-act="addHours">${ic('plus')}<span>Add free hours</span></button></div>
    <p class="foot">Students see these as one-hour free times. Nothing is booked until you accept.</p>
    ${accountGroup('Use TutorU as a student')}`;
}
function accountGroup(switchLabel) {
  return `<h2 class="glabel">Account</h2><div class="group">
      <div class="row"><span class="rt"><b>${esc(S.user.email)}</b><span>${ic('badge-check')}Email confirmed</span></span></div>
      ${S.admin ? `<button class="row kv" data-act="openApprove"><span class="rt"><b>Approve tutors</b></span>${ic('chevron-right', 'chev')}</button>` : ''}
      <button class="row kv" data-act="switchMode"><span class="rt"><b>${switchLabel}</b></span>${ic('chevron-right', 'chev')}</button></div>
    ${leaveGroup()}`;
}

/* ---------- tutor: before approval ---------- */
function tutorStart() {
  const a = S.tutor;
  const body =
    a && a.status === 'pending'
      ? `<div class="group pad"><b>You're in review.</b><br>${esc(a.cid)}. We check your grade, usually within 2 days. Your tutor tabs open here once you're approved.</div>`
      : `<div class="group pad">${a && a.status === 'rejected' ? `Your ${esc(a.cid)} application wasn't approved. You can apply for another class.<br><br>` : ''}Tutor any class you got an A or A- in. Set your price and free hours, and accept the students you want.</div>
         <div class="addclass"><button class="btn primary block" data-act="becomeTutor">Apply to tutor</button></div>`;
  return `<header class="lt"><h1>Tutor with TutorU.</h1></header>${body}${accountGroup('Use TutorU as a student')}`;
}

/* ---------- Kieran (admin): approve tutors ---------- */
let APPS = null;
function approveScreen() {
  return `${nav(backLabel(), 'Approve tutors')}<header class="lt"><h1>Approve tutors.</h1></header>${
    APPS === null
      ? `<div class="empty">Loading…</div>`
      : APPS.length
        ? `<div class="group">${APPS.map(
            (a) =>
              `<div class="row sess"><span class="rt"><b>${esc(a.name || pretty(a.handle))} · ${esc(a.course)}</b><span>Got an ${a.grade} · ${a.rate ? '$' + a.rate + '/hr' : 'Free'} · ${esc(a.handle)}</span>${a.bio ? `<span class="next">${esc(a.bio)}</span>` : ''}<span class="acts"><button class="btn primary sm" data-act="decideApp" data-id="${a.id}" data-s="approved">Approve</button><button class="btn secondary sm" data-act="decideApp" data-id="${a.id}" data-s="rejected">Turn down</button></span></span></div>`,
          ).join('')}</div>`
        : `<div class="empty">${ic('check')}<h3>All caught up</h3>No tutor applications waiting.</div>`
  }`;
}

/* ---------- sheets: apply to tutor, add free hours ---------- */
let TP = null; // tutor application being filled in
function applyHTML(step) {
  if (step === 'done')
    return `<div class="grabber"></div><div class="done"><div class="tick">${ic('check')}</div><h2>Sent for review</h2><p>We check your grade, usually within 2 days. ${S.mine ? 'The class shows on your listing once it’s approved.' : 'Your tutor tabs open once you’re approved.'}</p><button class="btn primary block" data-act="closeSheet">Done</button></div>`;
  return `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>${S.mine ? 'Add a class' : 'Become a tutor'}</b><span>Tutor classes you got an A or A- in.</span></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    ${S.mine || S.user.name ? '' : `<h3 class="sh-label">Your name</h3><input class="field" id="tName" maxlength="60" placeholder="First and last name" value="${esc(TP.name)}" autocomplete="name">`}
    <h3 class="sh-label">Class</h3>${
      TP.cid
        ? `<button class="opt on picked" data-act="tClear"><span class="rt"><b>${esc(TP.cid)}</b><span>${esc(course(TP.cid).title)}</span></span>${ic('x')}</button>`
        : `<input class="field" id="tFind" data-input="tfind" placeholder="Search, like ACCTMIS 2200" autocomplete="off"><div class="js-tres"></div>`
    }
    <h3 class="sh-label">Your grade</h3><div class="chiprow">${['A', 'A-'].map((g) => `<button class="opt ${TP.grade === g ? 'on' : ''}" data-act="tSet" data-k="grade" data-v="${g}">${g}</button>`).join('')}</div>
    <h3 class="sh-label">Price per hour</h3><div class="chiprow">${rateRow(TP.rate, TP.own, 'apply')}</div>
    <h3 class="sh-label">About you</h3><textarea class="field" id="tBio" maxlength="1000" placeholder="What you help with and how you teach it">${esc(TP.bio)}</textarea>
    <p class="err">${esc(TP.err || '')}</p>
    <button class="btn primary block" data-act="submitApply" ${TP.busy ? 'disabled' : ''}>${TP.busy ? 'Sending...' : 'Send for review'}</button>`;
}
function tpKeep() {
  const n = document.getElementById('tName'),
    b = document.getElementById('tBio');
  if (n) TP.name = n.value;
  if (b) TP.bio = b.value;
}
function courseHits(q) {
  const n = norm(q);
  if (!n) return '';
  const hits = allCodes()
    .filter((c) => codeIndex(c).includes(n))
    .sort(byFit)
    .slice(0, 6);
  return hits.length
    ? `<div class="group tres">${hits.map((c) => `<button class="row" data-act="tChoose" data-id="${c}"><span class="rt"><b>${c}</b><span>${esc(course(c).title)}</span></span></button>`).join('')}</div>`
    : `<p class="hint">No course matches “${esc(q)}”.</p>`;
}

let AB = null; // the tutor's own "about you" being edited
const aboutHTML = () => `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>About you</b><span>Students see this on your page.</span></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    <h3 class="sh-label">Year and major</h3><input class="field" id="abYear" maxlength="60" placeholder="Junior, Finance" value="${esc(AB.year)}" autocomplete="off">
    <h3 class="sh-label">How you help</h3><textarea class="field" id="abBio" maxlength="1000" placeholder="What you help with and how you teach it">${esc(AB.bio)}</textarea>
    <button class="btn primary block" data-act="saveAbout">Save</button>`;

let H = null; // free hours being added
const HOUR_OPTS = Array.from({ length: 16 }, (_, i) => {
  const x = i + 7;
  return `${x % 12 || 12}:00 ${x < 12 ? 'AM' : 'PM'}`;
}); // 7 AM to 10 PM
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function hoursHTML() {
  return `<div class="grabber"></div><div class="sh-head"><span class="rt"><b>Add free hours</b><span>Students can ask for any hour inside this time.</span></span><button class="x" data-act="closeSheet" aria-label="Close">${ic('x')}</button></div>
    <h3 class="sh-label">Day</h3><div class="chiprow">${WEEK.map((d) => `<button class="opt ${H.day === d ? 'on' : ''}" data-act="hDay" data-d="${d}">${d}</button>`).join('')}</div>
    <h3 class="sh-label">Time</h3><div class="hpair"><select class="field" id="hFrom">${HOUR_OPTS.slice(0, -1)
      .map((s, i) => `<option value="${i}" ${i === H.from ? 'selected' : ''}>${s}</option>`)
      .join(
        '',
      )}</select><span>to</span><select class="field" id="hTo">${HOUR_OPTS.map((s, i) => (i ? `<option value="${i}" ${i === H.to ? 'selected' : ''}>${s}</option>` : '')).join('')}</select></div>
    <h3 class="sh-label">Where</h3><div class="chiprow">${['In person', 'Zoom'].map((f) => `<button class="opt ${H.fmt === f ? 'on' : ''}" data-act="hFmt" data-f="${f}">${f}</button>`).join('')}</div>
    ${H.fmt === 'Zoom' ? '' : `<input class="field" id="hPlace" placeholder="Thompson Library, 2nd floor" value="${esc(H.place)}" style="margin-top:10px">`}
    <p class="err">${esc(H.err || '')}</p>
    <button class="btn primary block" data-act="saveHours">Add hours</button>`;
}
function hKeep() {
  const f = document.getElementById('hFrom'),
    t = document.getElementById('hTo'),
    p = document.getElementById('hPlace');
  if (f) H.from = +f.value;
  if (t) H.to = +t.value;
  if (p) H.place = p.value;
}

/* ---------- taps ---------- */
const TUTOR_ACT = {
  rate(d) {
    R = { id: d.id, stars: 0, body: '' };
    openSheet(rateHTML());
  },
  setStars(d) {
    R.body = document.getElementById('rBody').value;
    R.stars = +d.n;
    setSheet(rateHTML());
  },
  sendReview() {
    R.body = document.getElementById('rBody').value.trim();
    const s = S.sessions.find((x) => x.id === R.id);
    if (!R.stars || !s || S.rated[s.id]) return;
    S.rated[s.id] = R.stars;
    if (LIVE) DB.review(s, R.stars, R.body);
    else {
      const t = T(s.ta); // the demo works out the new average itself; for real the database does
      Object.assign(t, { rating: (t.rating * t.reviews + R.stars) / (t.reviews + 1), reviews: t.reviews + 1 });
    }
    closeSheet();
    changed();
    redrawTop();
    toast('Review posted. Thank you.');
  },
  editAbout() {
    AB = { year: meNow().year || '', bio: meNow().bio || '' };
    openSheet(aboutHTML());
  },
  saveAbout() {
    DB.updateMe({ year: document.getElementById('abYear').value.trim(), bio: document.getElementById('abBio').value.trim() });
    closeSheet();
  },
  // student
  openTimes(d) {
    push(timesScreen, d.id, 0);
  },
  tDay(d) {
    const el = cur();
    el._args[1] = +d.i;
    draw(el);
  },
  pickSlot(d) {
    const t = T(d.id),
      at = +d.at,
      days = bookDays(t),
      di = days.findIndex((x) => slotTimes(t, x.d).some((y) => +y.at === at));
    if (di < 0) return;
    B = { ta: t.id, cid: d.cid, day: di, time: slotTimes(t, days[di].d).find((y) => +y.at === at).s, format: null };
    openSheet(requestHTML());
  },
  sendRequest() {
    const t = T(B.ta),
      day = bookDays(t).find((x) => +x.d === B.on),
      x = day && slotTimes(t, day.d).find((y) => y.s === B.time);
    if (!x || isTaken(t, x.at)) {
      B.day = B.time = null;
      setSheet(requestHTML());
      return toast('That time just went. Pick another.');
    }
    const place = placeAt(t, x, B.format),
      d = x.at;
    const s = {
      id: 's' + Date.now(),
      ta: t.id,
      cid: B.cid,
      at: +d,
      when: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}`,
      label: dateLong(d),
      time: B.time,
      format: B.format,
      place,
      rate: t.rate,
      status: 'pending',
    };
    S.sessions.push(s);
    if (LIVE) DB.request(s);
    else
      setTimeout(() => {
        // sample TAs accept on their own after a moment
        if (!S.sessions.includes(s)) return; // cancelled meanwhile
        s.status = 'booked';
        changed();
        redrawTop();
        toast(`${first(t)} accepted · ${s.label}, ${s.time}`);
      }, 3000);
    changed();
    redrawTop();
    if (navigator.vibrate) navigator.vibrate(12);
    setSheet(
      `<div class="grabber"></div><div class="done"><div class="tick">${ic('send')}</div><h2>Request sent.</h2><p>${B.cid} with ${t.name}<br>${s.label} · ${s.time}<br>${esc(place)}</p><p class="fine">${first(t)} will accept it or decline. We'll email you as soon as they do.</p><button class="btn primary block" data-act="closeSheet">Done</button></div>`,
    );
  },
  openSession(d) {
    const s = S.sessions.find((x) => x.id === d.id);
    if (!s) return;
    openSheet(sessionHTML(s));
    sesWindow = { s, el: sheetEl, was: s.id + sesStatus(s) };
  },
  calMonth(d) {
    const m = new Date(CAL.y, CAL.m + +d.n, 1);
    Object.assign(CAL, { y: m.getFullYear(), m: m.getMonth(), day: null });
    redrawTop();
  },
  calDay(d) {
    CAL.day = CAL.day === +d.at ? null : +d.at;
    redrawTop();
  },
  pastSessions() {
    openSheet(pastHTML());
  },
  newTime(d) {
    S.dismissed.push(d.id);
    changed();
    redrawTop();
    push(timesScreen, d.cid, 0);
  },
  // tutor
  accept(d) {
    TUTOR_ACT.decide(d.id, 'booked', 'Accepted. We emailed them.');
  },
  decline(d) {
    TUTOR_ACT.decide(d.id, 'declined', 'Declined. We emailed them.');
  },
  tCancel(d) {
    TUTOR_ACT.decide(d.id, 'cancelled', 'Session cancelled. We emailed them.');
  },
  decide(id, status, msg) {
    const r = S.reqs.find((x) => x.id === id);
    if (!r) return;
    const was = r.status;
    r.status = status;
    if (status === 'cancelled') S.reqs = S.reqs.filter((x) => x !== r);
    changed();
    redrawTop();
    toast(msg);
    DB.setBooking(r, status).then((ok) => {
      if (ok !== false) return;
      r.status = was;
      if (!S.reqs.includes(r)) S.reqs.push(r);
      changed();
      redrawTop();
    });
  },
  openTChat(d) {
    const beside = cur()._fn === tChat;
    if (beside && cur()._args[0] === d.id) return; // already open
    if (!S.tthreads[d.id]) S.tthreads[d.id] = { msgs: [], at: Date.now(), cid: d.cid || '' };
    if (S.tthreads[d.id].unread) {
      S.tthreads[d.id].unread = false;
      DB.markTRead(d.id);
    }
    save();
    (beside ? swap : push)(tChat, d.id);
    changed();
    cur().scrollTop = 1e6;
    DB.older(S.tthreads, d.id, S.mine, d.id);
  },
  toggleTaking() {
    DB.updateMe({ taking: meNow().taking === false });
  },
  setRate(d) {
    clearTimeout(ownSave);
    if (d.on === 'listing') return DB.updateMe({ rate: +d.r });
    tpKeep();
    Object.assign(TP, { rate: +d.r, own: '' });
    setSheet(applyHTML());
  },
  // typed: the box lights up in place of the usual prices
  ownRate(box) {
    box.value = box.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    const own = box.value,
      row = box.closest('.chiprow');
    row.querySelectorAll('button').forEach((b) => b.classList.toggle('on', own === '' && box.dataset.own === 'apply' && +b.dataset.r === TP.rate));
    row.querySelector('.own').classList.toggle('on', own !== '');
    if (box.dataset.own === 'apply') TP.own = own;
  },
  // finished typing on My listing
  saveOwn(v) {
    clearTimeout(ownSave);
    ownSave = setTimeout(() => {
      if (v !== '' && +v <= MAX_RATE) return DB.updateMe({ rate: +v });
      if (v !== '') toast(TOO_HIGH);
      if (cur() && cur()._fn === listing) redrawTop(); // back to the price they had
    }, 300);
  },
  addHours() {
    H = { day: null, from: 7, to: 9, fmt: 'In person', place: campusPlace(meNow()) === 'Campus' ? '' : campusPlace(meNow()), err: '' };
    openSheet(hoursHTML());
  },
  hDay(d) {
    hKeep();
    H.day = d.d;
    setSheet(hoursHTML());
  },
  hFmt(d) {
    hKeep();
    H.fmt = d.f;
    setSheet(hoursHTML());
  },
  saveHours() {
    hKeep();
    const place = H.fmt === 'Zoom' ? 'Zoom' : H.place.trim();
    const clash = meNow().hours.find((h) => {
      if (h[0] !== H.day) return false;
      const a = hour24(startTime(h[1])),
        b = hour24(h[1].split(' – ')[1]),
        f = H.from + 7,
        e = H.to + 7;
      return f < b && e > a;
    });
    H.err = !H.day
      ? 'Pick a day.'
      : H.to <= H.from
        ? 'The end time has to be after the start.'
        : clash
          ? `That overlaps your ${clash[0]} ${clash[1]} hours.`
          : !place
            ? 'Where do you meet?'
            : '';
    if (H.err) return setSheet(hoursHTML());
    const hours = [...meNow().hours, [H.day, `${HOUR_OPTS[H.from]} – ${HOUR_OPTS[H.to]}`, place]].sort(
      (a, b) => WEEK.indexOf(a[0]) - WEEK.indexOf(b[0]) || hour24(startTime(a[1])) - hour24(startTime(b[1])),
    );
    DB.updateMe({ hours, formats: [...new Set(hours.map((h) => (h[2] === 'Zoom' ? 'Zoom' : 'In person')))] });
    closeSheet();
  },
  delHours(d) {
    const old = meNow().hours,
      hours = old.filter((_, i) => i !== +d.i);
    DB.updateMe({ hours, formats: hours.length ? [...new Set(hours.map((h) => (h[2] === 'Zoom' ? 'Zoom' : 'In person')))] : ['In person', 'Zoom'] });
    toast('Hours removed', () => DB.updateMe({ hours: old, formats: meNow().formats.length ? [...new Set(old.map((h) => (h[2] === 'Zoom' ? 'Zoom' : 'In person')))] : ['In person', 'Zoom'] }));
  },
  switchMode() {
    S.mode = tutorView() ? 'student' : 'tutor';
    S.tab = S.mode === 'tutor' ? 'today' : 'classes';
    save();
    start();
  },
  // admin
  openApprove() {
    APPS = null;
    push(approveScreen);
    DB.loadApps().then(() => cur() && cur()._fn === approveScreen && redrawTop());
  },
  async decideApp(d) {
    const a = APPS.find((x) => x.id === d.id);
    if (!a || a.busy) return; // already on its way
    a.busy = true;
    const ok = await soon(DB.decideApp(d.id, d.s)).catch((e) => DB.fail(e));
    a.busy = false;
    if (!ok) return;
    APPS = APPS.filter((a) => a.id !== d.id);
    redrawTop();
    toast(d.s === 'approved' ? 'Approved. Their listing is live.' : 'Turned down.');
  },
  // applying to tutor
  tChoose(d) {
    tpKeep();
    TP.cid = d.id;
    setSheet(applyHTML());
  },
  tClear() {
    tpKeep();
    TP.cid = '';
    setSheet(applyHTML());
    document.getElementById('tFind')?.focus();
  },
  tSet(d) {
    tpKeep();
    TP[d.k] = d.v;
    setSheet(applyHTML());
  },
  async submitApply() {
    tpKeep();
    TP.err = !S.mine && !TP.name.trim() ? 'Add your name.' : !TP.cid ? 'Pick the class you want to tutor.' : S.tutor && S.tutor.status === 'pending' && S.tutor.cid === TP.cid ? 'You already sent that class. We\'re checking it now.' : S.mine && meNow().courses.includes(TP.cid) ? 'You already tutor that class.' : +TP.own > MAX_RATE ? TOO_HIGH : '';
    if (TP.err) return setSheet(applyHTML());
    if (TP.busy) return; // a second tap never sends it twice
    const tp = TP,
      sheet = sheetEl;
    tp.busy = true;
    setSheet(applyHTML());
    const sent = !LIVE || (await soon(DB.apply(tp.cid, tp.grade, tp.own === '' ? tp.rate : +tp.own, tp.bio.trim(), tp.name.trim())).catch((e) => DB.fail(e)));
    tp.busy = false;
    if (!sent) {
      if (sheetEl === sheet) {
        tpKeep();
        setSheet(applyHTML()); // everything they typed is still there
      }
      return;
    }
    S.tutor = { cid: tp.cid, status: 'pending' };
    changed();
    redrawTop();
    if (sheetEl && sheetEl === sheet) setSheet(applyHTML('done'));
  },
};

/* ---------- database calls for all of the above ---------- */
const TUTOR_DB = {
  // times already asked for: of everyone here, or just these people. True if something changed.
  async loadTaken(ids = (DB_HELPERS || []).map((t) => t.id)) {
    if (!ids.length) return false;
    const { data, error } = await (await sbClient()).rpc('tutoru_taken_times', { ids });
    if (error) throw error;
    return DB.setTaken(ids, data);
  },
  setTaken(ids, rows) {
    const only = new Set(ids),
      was = [...TAKEN].filter((k) => only.has(k.split('|')[0])),
      now = new Set(rows.flatMap((r) => r.times.map((t) => r.helper_id + '|' + Date.parse(t))));
    was.forEach((k) => TAKEN.delete(k));
    now.forEach((k) => TAKEN.add(k));
    return was.length !== now.size || was.some((k) => !now.has(k));
  },
  async loadTutor(stale) {
    const c = await sbClient(),
      from = dayStart(0);
    from.setDate(1);
    const [b, m, n] = await Promise.all([
      c.from('bookings').select('id,student_id,course,starts_at,rate,status,format,place').eq('helper_id', S.mine).in('status', ['pending', 'booked']).gte('starts_at', from.toISOString()).order('starts_at'),
      c.rpc('tutoru_tutor_chats'), // the newest 50 messages of each chat
      c.rpc('tutoru_my_students'),
    ]);
    if (stale && stale()) return 'stale';
    const err = [b, m, n].find((r) => r.error);
    if (err) throw err.error;
    S.names = Object.fromEntries(n.data.map((r) => [r.id, r.handle]));
    S.reqs = b.data.map((r) => ({
      id: r.id,
      sid: r.student_id,
      cid: plain(r.course),
      at: Date.parse(r.starts_at),
      rate: r.rate,
      status: r.status,
      format: r.format,
      place: r.place || '',
    }));
    const had = S.tthreads;
    S.tthreads = {};
    m.data.forEach((r) => {
      const th = S.tthreads[r.student_id] || (S.tthreads[r.student_id] = { msgs: [], cid: r.course, at: 0 });
      const me = r.sender_id === DB.uid;
      th.msgs.push({ me, text: r.body, dbId: r.id, at: Date.parse(r.created_at) });
      th.at = Date.parse(r.created_at);
      if (!me && !r.read_at) th.unread = true;
    });
    DB.keepOlder(had, S.tthreads);
  },
  refreshTutor() {
    clearTimeout(DB.rt);
    DB.rt = setTimeout(async () => {
      const before = new Set(S.reqs.filter((r) => r.status === 'pending').map((r) => r.id)),
        open = cur() && cur()._fn === tChat ? cur()._args[0] : null;
      try {
        await DB.loadTutor();
      } catch (e) {
        return console.error(e);
      }
      const fresh = S.reqs.filter((r) => r.status === 'pending' && !before.has(r.id));
      if (open && S.tthreads[open] && S.tthreads[open].unread) {
        S.tthreads[open].unread = false;
        DB.markTRead(open);
      }
      changed();
      if (tutorView()) {
        redrawTop();
        if (open) cur().scrollTop = 1e6;
        if (fresh.length) toast(`New request from ${who(fresh[0].sid).name}`);
      }
    }, 250);
  },
  // the student's own request changed (the tutor accepted, declined or cancelled)
  myBooking(r) {
    const s = S.sessions.find((x) => x.id === r.id);
    if (!s || sesStatus(s) === r.status) return;
    const t = T(s.ta),
      n = t ? first(t) : 'Your tutor';
    const own = r.cancelled_by === DB.uid; // cancelled by themselves on another device
    if (['declined', 'cancelled'].includes(r.status)) TAKEN.delete(s.ta + '|' + s.at); // that time is open again
    if (r.status === 'cancelled' && (own || !r.cancelled_by)) S.sessions = S.sessions.filter((x) => x !== s);
    else s.status = r.status;
    const msg = {
      booked: `${n} accepted · ${s.label}, ${s.time}`,
      declined: `${n} can't make ${s.time}. Pick another time.`,
      cancelled: `${n} cancelled ${s.label}, ${s.time}`,
    }[r.status];
    changed();
    redrawTop();
    if (msg && !(r.status === 'cancelled' && own)) toast(msg);
  },
  async request(s) {
    const { data, error } = await (await sbClient())
      .from('bookings')
      .insert({ helper_id: s.ta, course: s.cid, starts_at: new Date(s.at).toISOString(), format: s.format, place: s.place })
      .select('id')
      .single();
    if (error) {
      S.sessions = S.sessions.filter((x) => x !== s);
      closeSheet(); // it says "Request sent.", and it wasn't
      changed();
      redrawTop();
      if (error.code === '23505') {
        TAKEN.add(s.ta + '|' + s.at);
        return toast('Someone just asked for that time. Pick another.');
      }
      if (error.code === '42501') {
        // the database said no: they stopped taking requests, or the time just passed
        LISTS.expire(s.ta);
        LISTS.want(s.cid); // fetches the class again and redraws
        redrawTop();
        return toast("That time isn't open anymore. Pick another.");
      }
      return DB.fail(error);
    }
    s.id = data.id;
    TAKEN.add(s.ta + '|' + s.at);
    changed();
    redrawTop(); // the Cancel button now knows the real session
  },
  async markTRead(sid) {
    await (await sbClient())
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('helper_id', S.mine)
      .eq('student_id', sid)
      .neq('sender_id', DB.uid)
      .is('read_at', null);
  },
  async sendT(sid, cid, body) {
    const { error } = await (await sbClient()).from('messages').insert({ student_id: sid, helper_id: S.mine, course: cid || null, body });
    if (error) DB.unsent(S.tthreads[sid], body, error);
  },
  async updateMe(fields) {
    const me = meNow(),
      old = {};
    Object.keys(fields).forEach((k) => (old[k] = me[k]));
    Object.assign(me, fields);
    changed();
    redrawTop();
    const { error } = await inOrder(async () => (await sbClient()).from('helpers').update(fields).eq('id', S.mine)).catch((error) => ({ error }));
    if (error) {
      Object.keys(fields).forEach((k) => me[k] === fields[k] && (me[k] = old[k])); // unless it was changed again since
      changed();
      redrawTop();
      DB.fail(error);
    }
  },
  async loadApps() {
    const c = await sbClient();
    const { data, error } = await c.from('tutor_applications').select('id,user_id,course,grade,rate,bio,name,created_at').eq('status', 'pending').order('created_at').limit(200);
    if (error) return DB.fail(error);
    const ids = [...new Set(data.map((a) => a.user_id))];
    const { data: ps } = ids.length ? await c.from('profiles').select('id,email').in('id', ids) : { data: [] };
    const h = Object.fromEntries((ps || []).map((p) => [p.id, p.email.split('@')[0]]));
    APPS = data.map((a) => ({ ...a, handle: h[a.user_id] || '' }));
  },
  async decideApp(id, status) {
    const { error } = await (await sbClient()).from('tutor_applications').update({ status }).eq('id', id);
    if (error) {
      DB.fail(error);
      return false;
    }
    return true;
  },
};
