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
  const hero = $('.hero'), team = $('.team');
  const layers = Object.fromEntries($$('[data-hero]').map(el => [el.dataset.hero, el]));
  const ends = Object.fromEntries($$('[data-end]').map(el => [el.dataset.end, el]));
  const start = $('.start'), sketch = $('.start .big'), sketchInk = $('.start .ink'), steps = $$('.step');
  const belt = $('.belt'), land = $('.land'), services = $('.services');
  const flights = $$('.flight').map(svg => {
    const path = $('.dash', svg);
    return { trail: $('.trail', svg), plane: $('.plane', svg), path, len: path.getTotalLength() };
  });
  flights.forEach(f => { f.trail.style.strokeDasharray = '1 1.2'; });
  let vh, vw, floats, y = scrollY, mx = 0, tx = 0, running = false, step = -1;
  const pos = {};

  // Read sizes once per resize, so scrolling never forces layout.
  const measure = () => {
    vh = innerHeight; vw = root.clientWidth;
    const top = el => { let t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; };
    pos.hero = hero.offsetHeight;
    pos.walk = vh * .6 + pos.hero * .5; // how far you scroll while the hero parts
    for (const [k, el] of Object.entries({ start, belt, land, services })) pos[k] = { top: top(el), h: el.offsetHeight };
    pos.beltW = belt.firstElementChild.offsetWidth;
    floats = $$('[data-speed]').map(el => ({ el, mid: top(el.parentElement) + el.offsetHeight / 2, s: +el.dataset.speed }));
  };
  const through = (b, from = 1, to = 0) => clamp((y - (b.top - vh * from)) / (b.h + vh * (from - to)));

  const paint = () => {
    const small = vw < 761;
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
    // Cards and drawings drift at their own speeds
    for (const f of floats) {
      const d = f.mid - (y + vh / 2);
      if (Math.abs(d) < vh * 1.2) f.el.style.transform = `translate3d(0,${(d * f.s * (small ? .35 : 1)).toFixed(1)}px,0)`;
    }
    // Paper planes trace the dashed lines
    flights.forEach((f, i) => {
      const t = i ? clamp((y - pos.services.top - pos.services.h + vh * 1.15) / (vh * .95)) : clamp((y - pos.services.top + vh * .85) / (vh * .95));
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
    // Topics drift sideways
    belt.style.transform = `translate3d(${-through(pos.belt) * Math.min(pos.beltW * .6, 1100)}px,0,0)`;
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

  /* ---- carousels ---- */
  const box = $('.mailbox');
  box.addEventListener('animationend', e => { if (e.animationName === 'post') box.classList.remove('send'); });
  const go = (list, dir) => {
    const items = [...list.children], w = items[1].offsetLeft - items[0].offsetLeft;
    const now = Math.round(list.scrollLeft / w), next = (now + dir + items.length) % items.length;
    list.scrollTo({ left: next * w, behavior: calm.matches ? 'auto' : 'smooth' });
    if (list.id === 'qs') { box.classList.remove('send'); void box.offsetWidth; box.classList.add('send'); }
  };
  $$('.arrows button').forEach(b => b.addEventListener('click', () => go(document.getElementById(b.dataset.for), +b.dataset.dir)));
  $$('#qs,#cards').forEach(list => list.addEventListener('keydown', e => {
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (dir && list.scrollWidth > list.clientWidth) { e.preventDefault(); go(list, dir); }
  }));

  /* ---- menu and contact form ---- */
  const menu = $('.menu');
  menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); } });
  $('#contact-form').addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(e.target);
    location.href = 'mailto:Tmianelle@gmail.com?subject=' + encodeURIComponent('Website inquiry from ' + data.get('name')) + '&body=' + encodeURIComponent(data.get('message'));
    $('#form-note').textContent = 'Your email app should open now. Nothing is sent until you press send there. If it did not open, write to Tmianelle@gmail.com.';
  });
}
