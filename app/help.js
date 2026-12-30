// Free help from Ohio State itself (Columbus), so nobody needs a tutor to get help (owner, 2026-12-30).
// Every place was read on its own official page (url) on 2026-12-30. When a new term's hours go up, change `when` and `term`.
// for:  the classes it covers. 'MATH 1151' also covers 1151.01 and 1151.02; 'FRENCH *' is every French class; 'ECON 4*' is ECON 4000 to 4999;
//       '* 2367' is that number in any subject. Honors classes (1181H) only count when they're named.
// when: \n starts a new line, one day (or run of days) to a line.
// term: the semester the hours were posted for; in any other semester the page says so. No term = the page doesn't tie them to one.
// Class instructors' own hours aren't public (they're in Carmen), so every class ends with INSTRUCTOR_HOURS.
const MSLC = 'https://mslc.osu.edu/tutoring/';
const STAT_HOURS = { name: 'Statistics office hours', how: 'Drop in', url: MSLC + 'statistics-shared-office-hours', term: 'Autumn 2026' };
const MATH_ROOM = { name: 'Math tutoring room', how: 'Drop in', url: MSLC + 'drop-tutoring', term: 'Autumn 2026' };
const HELP = [
  { ...MATH_ROOM, for: 'MATH 1050, MATH 1075, MATH 1120, MATH 1121, MATH 1130, MATH 1148, MATH 1149, MATH 1150', where: 'Cockins Hall 004', when: 'Mon–Thu 10:20am–7:30pm\nFri and Sun 1–4pm in Math Building 010' },
  { ...MATH_ROOM, for: 'MATH 1131, MATH 1140, MATH 1141, MATH 1151, MATH 1156', where: 'Math Building 010', when: 'Mon–Thu 10:20am–7:30pm\nFri and Sun 1–4pm' },
  { ...MATH_ROOM, for: 'MATH 1152, MATH 1172, MATH 2153, MATH 2173, MATH 2177', where: 'Cockins Hall 014', when: 'Mon–Thu 10:20am–7:30pm\nFri and Sun 1–4pm in Math Building 010' },
  {
    for: 'MATH 1050, MATH 1075, MATH 1120, MATH 1121, MATH 1130, MATH 1131, MATH 1140, MATH 1141, MATH 1148, MATH 1149, MATH 1150, MATH 1151, MATH 1152, MATH 1156, MATH 1172, MATH 1181H, MATH 2153, MATH 2173, MATH 2174, MATH 2177, MATH 2182H, MATH 2255, MATH 2415, MATH 2568, MATH 3345',
    name: 'One-on-one math tutoring', how: 'Book', where: 'Cockins Hall', when: '30 minutes a week, same time each week', url: MSLC + 'appointment-tutoring',
  },
  { for: 'MATH 1125, MATH 1126', name: 'Shared office hours', how: 'Drop in', where: 'Cockins Hall 142', when: 'Times are in Carmen', url: 'https://mslc.osu.edu/tutoring' },
  { ...STAT_HOURS, for: 'STAT 1350, STAT 1430, STAT 1450, STAT 2450, STAT 2480', where: 'Cockins Hall 132', when: 'Mon 11:30am–6:15pm\nTue 10:20am–3:55pm\nWed 11:30am–12:25pm and 3–5:05pm\nThu 11:30am–2:45pm and 4:10–5:05pm\nFri 10:20am–2:45pm\nMore times on Zoom' },
  {
    ...STAT_HOURS, for: 'STAT 3201, STAT 3202, STAT 3301, STAT 4620', where: 'Pomerene Hall 151',
    when: 'Mon 10:20–11:15am and 1:50–2:45pm\nTue 11:30am–12:25pm, 1:50–2:45pm and 4:10–5:05pm\nWed 10:20–11:15am, 1:50–2:45pm and 4:10–5:05pm\nThu 11:30am–2:45pm and 5:20–6:15pm\nFri 11:30am–12:25pm\nMore times on Zoom',
  },
  {
    ...STAT_HOURS, for: 'STAT 3410, STAT 3450, STAT 3470, STAT 4201, STAT 4202, STAT 4301', where: 'Cockins Hall 132',
    when: 'Mon 12:40–1:35pm and 3–5:05pm\nTue 10:20–11:15am, 3–3:55pm and 5:20–6:15pm\nWed 10:20–11:15am and 4:10–5:05pm\nThu 11:30am–1:35pm and 4:10–6:15pm\nFri 11:30am–1:35pm\nMore times on Zoom',
  },
  {
    for: 'CHEM 1206, CHEM 1208, CHEM 1210, CHEM 1220, BIOLOGY 1111, BIOLOGY 1112, BIOLOGY 1113, BIOLOGY 1114, PHYSICS 1248, PHYSICS 1249, PHYSICS 1250, PHYSICS 1251, MATH 1140, MATH 1141, MATH 1150, MATH 1151',
    name: 'Amgen STEM Learning Center', how: 'Drop in', where: 'Ramseyer Hall 260', when: 'Mon–Fri 4–8pm\nSun 2–6pm', url: 'https://artsandsciences.osu.edu/current-students/undergraduate-students/student-resources/amgen-stem-learning-center',
  },
  {
    for: 'MATH 1050, MATH 1075, MATH 1140, MATH 1141, MATH 1148, MATH 1149, MATH 1150, MATH 1151, MATH 1172, PHYSICS 1248, PHYSICS 1249, PHYSICS 1250, CHEM 1206, CHEM 1208, CHEM 1210, CSE 1222, CSE 1223, CSE 2221, CSE 2231',
    name: 'Engineering coaching', how: 'Drop in', where: 'Hitchcock Hall 025', when: 'Mon–Fri 10am–5pm', url: 'https://engineering.osu.edu/care-academic-services', term: 'Autumn 2026',
  },
  { for: 'ECON 1*, ECON 2*, ECON 3*, ECON 4*, ECON 5*', name: 'Economics Learning Center', how: 'Drop in', where: 'Bricker Hall 317', when: 'Mon–Fri 9am–5pm', url: 'https://economics.osu.edu/economics-learning-center', term: 'Autumn 2026' },
  { for: 'ACCTMIS 2000, ACCTMIS 2200, ACCTMIS 2300', name: 'Accounting tutor room', how: 'Drop in', where: 'Fisher Hall 045', when: 'Mon–Thu 9am–6pm\nFri 9am–3pm', url: 'https://fisher.osu.edu/academic-departments/amis/current-prospective-students/additional-resources' },
  { for: 'CHEM 1110, CHEM 1206, CHEM 1208, CHEM 1210, CHEM 1220, CHEM 1250, CHEM 1610, CHEM 1620', name: 'Chemistry TA office hours', how: 'Drop in', where: 'Celeste Lab 170', when: 'Times are in Carmen. Lab help is in Celeste 205 and 305', url: 'https://chemistry.osu.edu/undergrad/resources/tutoring' },
  { for: 'CHEM 2310, CHEM 2510, CHEM 2520, CHEM 2540, CHEM 2550, CHEM 2610, CHEM 2620', name: 'Organic chemistry TA office hours', how: 'Drop in', where: 'Celeste Lab 405 for lab help', when: 'Times and other rooms are in Carmen', url: 'https://chemistry.osu.edu/undergrad/resources/tutoring' },
  { for: 'PHYSICS 1*', name: 'Physics tutor room', how: 'Drop in', where: 'Smith Lab 2097', when: 'Usually Mon–Fri 8am–7pm, from week 2 to finals. Exact times are on the door', url: 'https://physics.osu.edu/academic-advising/physics-tutoring' },
  { for: 'ECE 2020, ECE 2050, ECE 2060, ECE 2300, ECE 2560, ECE 3010, ECE 3020, ECE 3030, ECE 3040, ECE 3050', name: 'ECE student tutoring', how: 'Drop in', where: 'Caldwell Lab 267', when: 'Times are posted online and outside the room', url: 'https://ece.osu.edu/support-services' },
  { for: 'MATSCEN 2*, MATSCEN 3*', name: 'Materials science tutoring', how: 'Drop in', where: 'Fontana Labs 2130, or Zoom', when: 'Mon and Wed 3–4pm\nTue 5–6pm\nThu 6–7pm', url: 'https://mse.osu.edu/drop-in-tutoring', term: 'Autumn 2026' },
  { for: 'PSYCH 2220, PSYCH 2220H', name: 'Psych 2220 Learning Lab', how: 'Drop in', where: 'Lazenby Hall 015', when: 'Times are on the lab’s page', url: 'https://psychology.osu.edu/undergraduate/resources/psych-2220-learning-lab' },
  { for: 'FRENCH *', name: 'French tutoring', how: 'Book', where: 'Crane Café in Hagerty Hall, or Zoom', when: 'Mon 10–11am\nTue 3–5pm\nWed 10–11am and 2:30–3:30pm\nThu 10–11am and 3–5pm', url: 'https://frit.osu.edu/ug/conversation-tutoring', term: 'Autumn 2026' },
  { for: 'ITALIAN *', name: 'Italian tutoring', how: 'Email first', where: 'Room is set when you email', when: 'Mon 12:30–1:30pm and 2–3pm\nTue 2–3pm\nWed 10am–12pm and 1–2pm\nThu 11:30am–12:30pm', url: 'https://frit.osu.edu/ug/conversation-tutoring', term: 'Autumn 2026' },
  { for: 'SPANISH *, PORTGSE *, QUECHUA *', name: 'Language tutoring with instructors', how: 'Drop in', where: 'In person, or online', when: 'Open every day of the semester. Each tutor’s times are on the page', url: 'https://sppo.osu.edu/undergraduate/tlc' },
  { for: 'ASTRON 1*, ASTRON 2*', name: 'Class TA', how: 'Email', where: 'Set with your TA', when: 'Ask your class’s TA for help', url: 'https://astronomy.osu.edu/undergraduates/astronomy-help-sessions' },
  { for: 'VMCOLL *', name: 'Vet school peer tutoring', how: 'Book', where: 'You and the tutor pick', when: 'By appointment', url: 'https://vet.osu.edu/education/peer-tutoring' },
  { for: 'THEATRE 2000.05', name: 'Instructor’s office hours', how: 'Drop in', where: 'Room 414', when: 'Mon–Fri 9–11am', url: 'https://osu.simplesyllabus.com/doc/7ozcn3s77', term: 'Spring 2027' },
  { for: 'ENGLISH *, * 2367', name: 'Writing Center', how: 'Book', where: 'Bricker Hall 108, or online', when: 'By appointment, for any class’s writing', url: 'https://cstw.osu.edu/make-writing-center-appointment' },
];
const INSTRUCTOR_HOURS = { name: 'Your instructor’s office hours', how: 'Carmen', where: 'In the syllabus on Carmen', when: '', url: 'https://carmen.osu.edu' };

const HELP_FOR = HELP.map((h) => h.for.split(', ').map((x) => x.split(' ')));
// Everywhere free that covers this class, the instructor's own hours last.
function helpFor(code) {
  const [subject, number] = code.split(' '),
    base = number.split('.')[0],
    covers = ([s, n]) => (s === '*' || s === subject) && (n === number || n === base || (n.endsWith('*') && base.startsWith(n.slice(0, -1))));
  return HELP.filter((h, i) => HELP_FOR[i].some(covers)).concat(INSTRUCTOR_HOURS);
}

// the days it is open, short: 'Mon–Thu, Sun'. A place with no fixed times says how to get one instead.
const HELP_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function helpDays(h) {
  const on = new Set();
  for (const [, a, b] of h.when.matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b(?:–(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b)?/g)) for (let i = HELP_WEEK.indexOf(a); i <= HELP_WEEK.indexOf(b || a); i++) on.add(i);
  const runs = [];
  for (const i of [...on].sort()) runs.length && runs.at(-1)[1] === i - 1 ? (runs.at(-1)[1] = i) : runs.push([i, i]);
  return runs.map(([a, b]) => HELP_WEEK[a] + (b > a ? '–' + HELP_WEEK[b] : '')).join(', ') || (h.how === 'Book' ? 'By appointment' : h.how.startsWith('Email') ? 'By email' : '');
}
