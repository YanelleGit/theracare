// Scroll motion for TheraCare. No libraries. Everything stays readable if this file fails to load.
{
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));

  /* ---- things that play once when they come into view ---- */
  if (!calm.matches && 'IntersectionObserver' in window) {
    root.classList.add('js');
    const seen = new IntersectionObserver(list => list.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
    }), { threshold: 0.2 });
    $$('[data-reveal],.draw,.card').forEach(el => seen.observe(el));
  }

  /* ---- parallax ---- */
  const hero = $('.hero');
  const layers = Object.fromEntries($$('[data-hero]').map(el => [el.dataset.hero, el]));
  const ends = Object.fromEntries($$('[data-end]').map(el => [el.dataset.end, el]));
  const start = $('.start'), sketch = $('.start .big'), sketchInk = $('.start .ink'), steps = $$('.step');
  const land = $('.land'), team = $('.team');
  const flights = $$('.flight').map(svg => {
    const path = $('.dash', svg);
    return { trail: $('.trail', svg), plane: $('.plane', svg), path, len: path.getTotalLength() };
  });
  flights.forEach(f => { f.trail.style.strokeDasharray = '1 1.2'; });
  let vh, vw, y = scrollY, mx = 0, tx = 0, running = false, step = -1;
  const pos = {};

  // Read sizes once per resize, so scrolling never forces layout.
  const measure = () => {
    vh = innerHeight; vw = root.clientWidth;
    const top = el => { let t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; };
    pos.hero = hero.offsetHeight;
    pos.walk = vh * .6 + pos.hero * .5; // how far you scroll while the hero parts
    for (const [k, el] of Object.entries({ start, land, team })) pos[k] = { top: top(el), h: el.offsetHeight };
  };
  const paint = () => {
    // Hero: trees and mountain part as you walk between them
    const p = clamp(y / pos.walk);
    const out = Math.pow(p, 1.5); // slow to start, so you see them part
    if (y < pos.hero + vh) {
      const set = (k, x, yy, s = 1, r = 0) => { layers[k].style.transform = `translate3d(${x}px,${yy}px,0) scale(${s}) rotate(${r}deg)`; };
      set('rays', mx * 6, 0);
      set('sun', mx * 10, -p * pos.hero * .62);
      set('ridge', mx * 12, p * 30 - p * pos.hero * .1);
      set('tree2', mx * 18 - out * vw * .22, p * 20, 1 + p * .25);
      set('tree1', mx * 38 - out * vw * .42, p * 60, 1 + p * .5);
      set('mountain', mx * -28 + out * vw * .42, p * 40, 1 + p * .4);
      layers.copy.style.transform = `translate3d(${mx * -6}px,${-p * pos.hero * .22}px,0) scale(${1 - p * .1})`;
      layers.copy.style.opacity = clamp(1.3 - p * 2.4);
    }
    // Paper planes trace the dashed lines
    flights.forEach((f, i) => {
      const t = i ? clamp((y - pos.team.top - pos.team.h + vh * 1.15) / (vh * .95)) : clamp((y - pos.team.top + vh * .85) / (vh * .95));
      f.trail.style.strokeDashoffset = 1 - t;
      const at = t * f.len, a = f.path.getPointAtLength(at), b = f.path.getPointAtLength(Math.min(f.len, at + 2)), c = f.path.getPointAtLength(Math.max(0, at - 2));
      f.plane.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${Math.atan2(b.y - c.y, b.x - c.x) * 180 / Math.PI})`);
    });
    // Steps: the picture inks itself in as each one lights up
    const s = pos.start, pinned = s.h > vh * 1.5;
    const q = pinned ? clamp((y - s.top + 72) / (s.h - vh)) : clamp((y - s.top + vh * .45) / (s.h * .75));
    const n = Math.min(2, Math.floor(q * 3));
    if (n !== step) { step = n; steps.forEach((el, i) => el.classList.toggle('on', i === n)); }
    sketch.classList.toggle('scrub', pinned);
    const at = pinned ? clamp((y - s.top + vh * .55) / (s.h - vh * .75)) : 0;
    sketchInk.style.maskPosition = sketchInk.style.webkitMaskPosition = pinned ? `${100 - at * 100}% 0` : '';
    // Closing hills rise into place
    const e = 1 - clamp((y + vh - pos.land.top) / (pos.land.h + vh * .35));
    ends.sun.style.transform = `translate3d(0,${e * 150}px,0)`;
    ends.dune.style.transform = `translate3d(0,${e * 70}px,0)`;
    ends.mtn.style.transform = `translate3d(${e * 90}px,${e * 170}px,0)`;
  };

  const tick = () => {
    const dy = scrollY - y, dm = tx - mx;
    y = Math.abs(dy) < .4 ? scrollY : y + dy * .16;
    mx = Math.abs(dm) < .002 ? tx : mx + dm * .07;
    paint();
    running = y !== scrollY || mx !== tx;
    if (running) requestAnimationFrame(tick);
  };
  const wake = () => { if (!running) { running = true; requestAnimationFrame(tick); } };

  if (!calm.matches) {
    measure(); paint();
    addEventListener('scroll', wake, { passive: true });
    new ResizeObserver(() => { measure(); wake(); }).observe(document.body);
    addEventListener('resize', () => { measure(); wake(); });
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      hero.addEventListener('pointermove', e => { tx = e.clientX / vw * 2 - 1; wake(); });
      hero.addEventListener('pointerleave', () => { tx = 0; wake(); });
    }
  }

  /* ---- one path: pick a need, see who can help, request a session ---- */
  const cards = $$('.card'), list = $('#cards'), topicBox = $('#r-topic'), whoBox = $('#r-who');
  const label = t => $(`#r-topic option[value="${t}"]`).textContent;
  const pickTopic = t => {
    const who = cards.filter(c => !t || c.dataset.topics.split(' ').includes(t));
    cards.forEach(c => { c.hidden = !who.includes(c); });
    list.scrollLeft = 0;
    $$('.need').forEach(a => { a.dataset.topic === t ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
    $('#showing').textContent = t ? `Showing the ${who.length} therapists who can help with ${label(t)}.` : 'Showing everyone on the team.';
    $('#change').textContent = t ? 'Change what you need help with' : 'Choose what you need help with';
    topicBox.value = t;
    // A therapist who no longer matches should not stay selected
    if (whoBox.value && !who.some(c => $('[data-person]', c).dataset.person === whoBox.value)) whoBox.value = '';
    summary();
  };
  const summary = () => {
    const t = topicBox.value, w = whoBox.value;
    $('#picked').textContent = t || w ? `${t ? label(t) : 'A session'} with ${w || 'any therapist'}. Add your name and you’re done.` : 'Check your choices, add your name, and you’re done.';
  };
  document.addEventListener('click', e => {
    const need = e.target.closest('[data-topic]'), person = e.target.closest('[data-person]');
    if (need) pickTopic(need.dataset.topic);
    if (person) { whoBox.value = person.dataset.person; summary(); }
  });
  topicBox.addEventListener('change', () => pickTopic(topicBox.value));
  whoBox.addEventListener('change', summary);
  pickTopic(topicBox.value); // keeps the page in step if the browser restored the form

  /* ---- therapist cards slide sideways on phones ---- */
  const go = dir => {
    const items = cards.filter(c => !c.hidden);
    if (items.length < 2) return;
    const w = items[1].offsetLeft - items[0].offsetLeft, now = Math.round(list.scrollLeft / w);
    list.scrollTo({ left: (now + dir + items.length) % items.length * w, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  $$('.arrows button').forEach(b => b.addEventListener('click', () => go(+b.dataset.dir)));
  list.addEventListener('keydown', e => {
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (dir && list.scrollWidth > list.clientWidth) { e.preventDefault(); go(dir); }
  });

  /* ---- menu and request form ---- */
  const menu = $('.menu');
  menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); } });
  const box = $('.mailbox');
  box.addEventListener('animationend', e => { if (e.animationName === 'post') box.classList.remove('send'); });
  $('#request-form').addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(e.target);
    const body = [`Name: ${d.get('name')}`, `Help with: ${label(d.get('topic'))}`, `Therapist: ${d.get('who') || 'No preference'}`, d.get('time') && `Times that suit me: ${d.get('time')}`].filter(Boolean).join('\r\n');
    location.href = 'mailto:Tmianelle@gmail.com?subject=' + encodeURIComponent('TheraCare session request from ' + d.get('name')) + '&body=' + encodeURIComponent(body);
    $('#form-note').textContent = 'Your email app should open now. Nothing is sent until you press send there. If it did not open, write to Tmianelle@gmail.com.';
    box.classList.add('send');
  });
}
