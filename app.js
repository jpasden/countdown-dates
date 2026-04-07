// ── State ──────────────────────────────────────────────────────────────────────
let allEvents = [];
let categories = [];
let activeTab = 'upcoming';
const confettiFired = new Set();

// ── Boot ───────────────────────────────────────────────────────────────────────
document.fonts.ready.then(() => initApp());

async function initApp() {
  try {
    const res = await fetch('events.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    categories = data.categories || [];
    const now = new Date();
    allEvents = (data.events || []).filter(e => new Date(e.date) >= startOfDay(now));
    allEvents.sort((a, b) => new Date(a.date) - new Date(b.date));
    renderTabs();
    renderCards(true);
    setInterval(tickAll, 100);
  } catch (err) {
    document.getElementById('card-grid').innerHTML =
      `<div class="load-error">Couldn't load events. Check events.json.<br><small>${err.message}</small></div>`;
  }
}

function startOfDay(d) {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s;
}

// ── Category helpers ───────────────────────────────────────────────────────────
function getCategoryById(id) {
  return categories.find(c => c.id === id) || { id, label: id, color: '#888', emoji: '📅' };
}

function getEventEmoji(event) {
  return event.emoji || getCategoryById(event.category).emoji || '📅';
}

// ── Tabs ───────────────────────────────────────────────────────────────────────
function renderTabs() {
  const bar = document.getElementById('tab-bar');
  bar.innerHTML = '';

  const tabs = [{ id: 'upcoming', label: 'Upcoming', color: '#aaaaaa' }, ...categories];

  tabs.forEach(tab => {
    const btn = document.createElement('button');
    btn.className = 'tab' + (tab.id === activeTab ? ' active' : '');
    btn.textContent = tab.label;
    btn.dataset.tabId = tab.id;
    btn.style.setProperty('--cat-color', tab.color);
    if (tab.id === activeTab) {
      btn.style.background = tab.color;
    }
    btn.addEventListener('click', () => switchTab(tab.id));
    bar.appendChild(btn);
  });
}

function switchTab(tabId) {
  if (tabId === activeTab) return;

  const cards = document.querySelectorAll('.card');
  gsap.to(cards, {
    y: -30,
    opacity: 0,
    scale: 0.9,
    duration: 0.25,
    ease: 'power2.in',
    stagger: 0.04,
    onComplete: () => {
      activeTab = tabId;
      renderTabs();
      renderCards(false);
    }
  });
}

// ── Cards ──────────────────────────────────────────────────────────────────────
function getVisibleEvents() {
  if (activeTab === 'upcoming') {
    return allEvents.slice(0, 5);
  }
  return allEvents.filter(e => e.category === activeTab);
}

function formatDate(dateStr) {
  const d = new Date(dateStr + (dateStr.includes('T') ? '' : 'T00:00:00'));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function renderCards(isInitial) {
  const grid = document.getElementById('card-grid');
  grid.innerHTML = '';

  const events = getVisibleEvents();

  if (events.length === 0) {
    grid.innerHTML = '<div class="empty-state">Nothing coming up in this category 🎉</div>';
    return;
  }

  events.forEach(event => {
    const cat = getCategoryById(event.category);
    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'card-' + event.id;
    card.style.setProperty('--cat-color', cat.color);

    const showBadge = activeTab === 'upcoming';
    const msLeft = new Date(event.date + (event.date.includes('T') ? '' : 'T00:00:00')) - new Date();
    const timerHtml = buildTimerHtml(event.id, cat.color, Math.max(0, msLeft));

    card.innerHTML = `
      <div class="card-top">
        <span class="card-emoji">${getEventEmoji(event)}</span>
        ${showBadge ? `<span class="card-badge" style="background:color-mix(in srgb,${cat.color} 70%,transparent)">${cat.emoji} ${cat.label}</span>` : ''}
      </div>
      <div class="card-name">${splitNameToSpans(event.name)}</div>
      ${timerHtml}
      <div class="card-date">${formatDate(event.date)}</div>
      ${event.note ? `<div class="card-note">${event.note}</div>` : ''}
    `;

    grid.appendChild(card);
    attachHoverListeners(card);
    checkUrgency(event, card, cat.color, msLeft);
  });

  if (isInitial) {
    gsap.from('.card', {
      y: 60,
      opacity: 0,
      scale: 0.92,
      duration: 0.55,
      ease: 'back.out(1.4)',
      stagger: 0.07
    });
  } else {
    gsap.from('.card', {
      y: 50,
      opacity: 0,
      scale: 0.92,
      duration: 0.5,
      ease: 'back.out(1.6)',
      stagger: 0.07
    });
  }
}

function buildTimerHtml(id, color, msLeft) {
  const { days, hrs, min, sec, tenths } = decompose(msLeft);
  const sep = `<span class="timer-sep" style="color:color-mix(in srgb,${color} 60%,transparent)">:</span>`;
  const dot = `<span class="timer-sep dot" style="color:color-mix(in srgb,${color} 60%,transparent)">.</span>`;

  return `<div class="card-timer" id="timer-${id}">
    <div class="timer-unit">
      <span class="timer-digits" id="${id}-days">${pad(days, 3)}</span>
      <span class="timer-label">days</span>
    </div>
    ${sep}
    <div class="timer-unit">
      <span class="timer-digits" id="${id}-hrs">${pad(hrs, 2)}</span>
      <span class="timer-label">hrs</span>
    </div>
    ${sep}
    <div class="timer-unit">
      <span class="timer-digits" id="${id}-min">${pad(min, 2)}</span>
      <span class="timer-label">min</span>
    </div>
    ${sep}
    <div class="timer-unit">
      <span class="timer-digits sec-digit" id="${id}-sec">${pad(sec, 2)}</span>
      <span class="timer-label">sec</span>
    </div>
    ${dot}
    <div class="timer-unit">
      <span class="timer-digits tenths" id="${id}-tenths">${tenths}</span>
      <span class="timer-label">&nbsp;</span>
    </div>
  </div>`;
}

// ── Tick ───────────────────────────────────────────────────────────────────────
function tickAll() {
  const now = new Date();
  getVisibleEvents().forEach(event => {
    const target = new Date(event.date + (event.date.includes('T') ? '' : 'T00:00:00'));
    const msLeft = Math.max(0, target - now);
    const { days, hrs, min, sec, tenths } = decompose(msLeft);

    const dEl  = document.getElementById(event.id + '-days');
    const hEl  = document.getElementById(event.id + '-hrs');
    const mEl  = document.getElementById(event.id + '-min');
    const sEl  = document.getElementById(event.id + '-sec');
    const tEl  = document.getElementById(event.id + '-tenths');
    if (!dEl) return;

    const prevSec = sEl.textContent;
    dEl.textContent = pad(days, 3);
    hEl.textContent = pad(hrs, 2);
    mEl.textContent = pad(min, 2);
    sEl.textContent = pad(sec, 2);
    tEl.textContent = tenths;

    // Tick animation on second change
    if (prevSec !== pad(sec, 2)) {
      const cat = getCategoryById(event.category);
      gsap.fromTo(`#card-${event.id} .sec-digit`,
        { scale: 1.25, color: '#fff' },
        { scale: 1, color: 'inherit', duration: 0.2, ease: 'power2.out' }
      );
      // Check urgency each second
      checkUrgency(event, document.getElementById('card-' + event.id), cat.color, msLeft);
    }
  });
}

// ── Urgency ────────────────────────────────────────────────────────────────────
const urgencyActive = new Set();

function checkUrgency(event, card, color, msLeft) {
  if (!card) return;
  const hours = msLeft / (1000 * 60 * 60);
  const key7d  = event.id + '-7d';
  const key24h = event.id + '-24h';

  if (hours < 24) {
    if (!urgencyActive.has(key24h)) {
      urgencyActive.add(key24h);
      // Kill any existing 7d pulse
      gsap.killTweensOf(card, 'boxShadow');
      gsap.to(card, {
        boxShadow: `0 0 24px ${color}aa`,
        duration: 0.4,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut'
      });
      // Fire confetti + flash once per session
      if (!confettiFired.has(event.id)) {
        confettiFired.add(event.id);
        fireConfetti(card, color);
      }
    }
  } else if (hours < 24 * 7) {
    if (!urgencyActive.has(key7d)) {
      urgencyActive.add(key7d);
      gsap.to(card, {
        boxShadow: `0 0 18px ${color}88`,
        duration: 0.9,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut'
      });
    }
  }
}

function fireConfetti(card, color) {
  const rect = card.getBoundingClientRect();
  const x = (rect.left + rect.width / 2) / window.innerWidth;
  const y = (rect.top + rect.height / 2) / window.innerHeight;

  confetti({ particleCount: 80, spread: 60, origin: { x, y }, colors: [color, '#fff', '#ffdd57'] });

  const tl = gsap.timeline();
  tl.to(card, { borderColor: '#fff', duration: 0.1 })
    .to(card, { borderColor: color, duration: 0.4, ease: 'power2.out' });
}

// ── Hover ──────────────────────────────────────────────────────────────────────
function attachHoverListeners(card) {
  card.addEventListener('mouseenter', () => {
    gsap.to(card, { y: -4, scale: 1.02, duration: 0.25, ease: 'power2.out' });
  });
  card.addEventListener('mouseleave', () => {
    gsap.to(card, { y: 0, scale: 1, duration: 0.3, ease: 'power2.out' });
  });
}

// ── Name animation helpers ─────────────────────────────────────────────────────
function splitNameToSpans(name) {
  const totalLetters = [...name].filter(c => c !== ' ').length;
  let letterIndex = 0;
  return [...name].map(char => {
    if (char === ' ') return '<span class="card-name-space"> </span>';
    const delay = (letterIndex / Math.max(totalLetters - 1, 1)) * 1.5;
    letterIndex++;
    return `<span class="card-name-letter" style="animation-delay:${delay.toFixed(2)}s,${delay.toFixed(2)}s">${char}</span>`;
  }).join('');
}

// ── Time helpers ───────────────────────────────────────────────────────────────
function decompose(ms) {
  const totalSec = Math.floor(ms / 1000);
  const tenths   = Math.floor((ms % 1000) / 100);
  const sec      = totalSec % 60;
  const min      = Math.floor(totalSec / 60) % 60;
  const hrs      = Math.floor(totalSec / 3600) % 24;
  const days     = Math.floor(totalSec / 86400);
  return { days, hrs, min, sec, tenths };
}

function pad(n, len) {
  return String(n).padStart(len, '0');
}
