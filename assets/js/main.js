/* ============================================================
   TwinIsle Digital: main.js
   ============================================================ */

// Lead capture webhook (n8n). Payload keeps the old fields
// (name, phone, service, source) so the existing workflow still works.
const N8N_WEBHOOK = 'https://n8n.twinisle.digital/webhook/lead-capture';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Year ──────────────────────────────────────────────────────
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ── Header border on scroll ───────────────────────────────────
const header = document.querySelector('.site-header');
const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ── Mobile menu ───────────────────────────────────────────────
const toggle = document.querySelector('.menu-toggle');
const nav = document.getElementById('site-nav');

function setMenu(open) {
  nav.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelectorAll('.roll > span').forEach(s => { s.textContent = open ? 'Close' : 'Menu'; });
  document.body.style.overflow = open ? 'hidden' : '';
}
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); toggle.focus(); } });
window.matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

// ── Reveal on scroll ──────────────────────────────────────────
if (!reduceMotion && 'IntersectionObserver' in window) {
  const items = document.querySelectorAll('.card, .price-card, .tile, .service, .steps li, .why-list > div, .faq-list details');
  items.forEach(el => el.classList.add('reveal'));
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(el => io.observe(el));
}

// ── Waves (cursor-reactive) ───────────────────────────────────
(function waves() {
  const canvas = document.getElementById('waves');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#FF5B2E';
  const LINES = 5;
  let w = 0, h = 0, dpr = 1, t = 0, running = false, visible = false;
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, power: 0 };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    pointer.x += (pointer.tx - pointer.x) * 0.12;
    pointer.y += (pointer.ty - pointer.y) * 0.12;
    for (let i = 0; i < LINES; i++) {
      const baseY = h * (i + 1) / (LINES + 1);
      const isAccent = i === Math.floor(LINES / 2);
      ctx.beginPath();
      ctx.lineWidth = isAccent ? 3 : 1.5;
      ctx.strokeStyle = isAccent ? accent : (i % 2 ? '#33343A' : '#26272C');
      for (let x = 0; x <= w; x += 8) {
        const ambient = Math.sin(x * 0.006 + t * 0.9 + i * 0.7) * (h * 0.06)
                      + Math.sin(x * 0.013 - t * 0.6 + i) * (h * 0.025);
        const dx = x - pointer.x;
        const dy = baseY - pointer.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const pull = Math.exp(-(dist * dist) / (2 * 140 * 140)) * pointer.power;
        const ripple = Math.sin(dx * 0.045 - t * 4) * pull * (h * 0.22);
        const y = baseY + ambient + ripple;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function loop() {
    if (!running) return;
    t += 0.016;
    pointer.power *= 0.985;
    draw();
    requestAnimationFrame(loop);
  }
  function start() { if (!running && visible && !reduceMotion) { running = true; requestAnimationFrame(loop); } }
  function stop() { running = false; }

  const wrap = canvas.parentElement;
  wrap.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    pointer.tx = e.clientX - r.left; pointer.ty = e.clientY - r.top;
    if (pointer.x < -9000) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
    pointer.power = Math.min(1, pointer.power + 0.08);
  });
  wrap.addEventListener('pointerleave', () => { pointer.tx = -9999; pointer.ty = -9999; });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible ? start() : stop();
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  window.addEventListener('resize', resize);
  resize();
})();

// ── Assessment form ───────────────────────────────────────────
(function form() {
  const formEl = document.querySelector('.contact-form');
  if (!formEl) return;
  const status = formEl.querySelector('.form-status');
  const btn = formEl.querySelector('button[type="submit"]');
  const btnLabels = btn.querySelectorAll('.roll > span');
  const setBtn = text => btnLabels.forEach(s => { s.textContent = text; });
  const original = btnLabels[0].textContent;

  formEl.addEventListener('submit', async e => {
    e.preventDefault();
    if (!formEl.reportValidity()) return;

    const data = new FormData(formEl);
    if (data.get('company_website')) return; // bot

    const payload = {
      name: data.get('name').trim(),
      business_name: data.get('business_name').trim(),
      phone: data.get('phone').trim(),
      email: (data.get('email') || '').trim(),
      service: data.get('service'),
      budget: data.get('budget'),
      message: (data.get('message') || '').trim(),
      source: 'twinisle.digital',
      submitted_at: new Date().toISOString()
    };

    btn.disabled = true;
    setBtn('Sending...');
    status.classList.remove('error');
    status.textContent = '';

    const results = await Promise.allSettled([
      fetch(N8N_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }),
      // Netlify Forms backup copy (works when hosted on Netlify)
      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(data).toString()
      })
    ]);

    const ok = results.some(r => r.status === 'fulfilled' && r.value.ok);
    btn.disabled = false;

    if (ok) {
      formEl.reset();
      setBtn('Request sent ✓');
      status.textContent = `Thanks, ${payload.name.split(' ')[0]}. We'll message you on WhatsApp within one business day to book your assessment.`;
      setTimeout(() => setBtn(original), 4000);
    } else {
      setBtn(original);
      status.classList.add('error');
      status.innerHTML = 'Something went wrong sending that. Please try again, or <a href="https://wa.me/18687896409">message us on WhatsApp</a>.';
    }
  });
})();
