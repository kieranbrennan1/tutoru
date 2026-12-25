// The website's wall of classes, drifting behind the "Find your TA" page (same tiles and colours as website/wow/3-wall.html).
// app.js says when it shows; it stands still while anything covers it, so the app stays quick.
const WALL = (() => {
  const CLASSES = [
    ['Calculus I', 'Math'], ['General Chemistry', 'Chemistry'], ['Intro to Psychology', 'Psychology'], ['Microeconomics', 'Economics'],
    ['Statistics', 'Math'], ['Organic Chemistry', 'Chemistry'], ['Biology', 'Science'], ['Financial Accounting', 'Business'],
    ['Physics I', 'Physics'], ['Intro to Programming', 'Computer Science'], ['English Composition', 'Writing'], ['Macroeconomics', 'Economics'],
    ['Linear Algebra', 'Math'], ['Anatomy & Physiology', 'Biology'], ['Corporate Finance', 'Business'], ['Spanish I', 'Languages'],
    ['Data Structures', 'Computer Science'], ['Sociology', 'Social Science'], ['US History', 'History'], ['Public Speaking', 'Communication'],
    ['Calculus II', 'Math'], ['Intro to Philosophy', 'Humanities'], ['Marketing', 'Business'], ['Cell Biology', 'Biology'],
  ];
  const TONES = ['kb', 'kr', 'kg', 'ky', 'kk', 'kw'];
  const el = document.getElementById('wall'),
    tilt = el.firstElementChild,
    still = matchMedia('(prefers-reduced-motion: reduce)');
  const cols = [];
  let showing = false,
    frame = 0,
    prev = 0,
    size = '';

  // enough tiles to cover this window (8, 14 or 20 rows, so the last tile never matches the first it loops back to)
  function build() {
    const n = Math.max(5, Math.ceil(innerWidth / 190)),
      rows = 8 + 6 * Math.max(0, Math.ceil((innerHeight * 1.5 - 1344) / 1008));
    if (size === `${n}x${rows}`) return;
    size = `${n}x${rows}`;
    cols.length = 0;
    tilt.replaceChildren();
    for (let c = 0; c < n; c++) {
      // step through the list so neighbours differ; the colour offset keeps touching tiles apart
      const tiles = Array.from({ length: rows }, (_, r) => {
        const [name, subject] = CLASSES[(c * 7 + r * 5) % CLASSES.length];
        return `<div class="face ${TONES[(c * 2 + r + (r > 5 ? 1 : 0)) % TONES.length]}"><span>${subject}</span><b>${name}</b></div>`;
      }).join('');
      const col = document.createElement('div');
      col.className = 'col';
      col.innerHTML = tiles + tiles; // twice, so the loop has no seam
      tilt.append(col);
      cols.push({ el: col, dir: c % 2 ? 1 : -1, speed: 16 + (c % 3) * 6, y: 0, half: 0 });
    }
    for (const c of cols) c.half = c.el.scrollHeight / 2 + 9; // half the tiles plus half of the 18px gap between the two sets
    place(0);
  }
  function place(dt) {
    for (const c of cols) {
      c.y = (c.y + c.speed * dt) % c.half;
      c.el.style.transform = `translate3d(0, ${c.dir < 0 ? -c.y : c.y - c.half}px, 0)`;
    }
  }
  function tick(now) {
    place(Math.min((now - prev) / 1000, 0.05));
    prev = now;
    frame = requestAnimationFrame(tick);
  }
  addEventListener('resize', () => showing && build());
  return {
    // on: the page it sits behind is open. moving: nothing is on top of that page.
    set(on, moving) {
      if (on) build();
      if (on !== showing) el.classList.toggle('on', (showing = on));
      const run = on && moving && !still.matches;
      if (run && !frame) {
        prev = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!run && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
  };
})();
