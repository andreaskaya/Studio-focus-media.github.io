// ============================================================
// Plateforme de réservation — Andreas Kaya
// Configuration : modifiez les constantes ci-dessous
// ============================================================

const CONFIG = {
  currency: '€',
  depositRate: 0.3,             // Acompte = 30 % du prix
  stripeLink: 'https://buy.stripe.com/VOTRE_LIEN', // ⚠️ Remplacer par votre lien de paiement Stripe
  timezoneNote: 'Heure de Paris (CET)',
  businessHours: ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'],
};

const FORMULES = [
  {
    id: 'coaching', icon: '🚀', name: 'Séance de coaching',
    desc: 'Accompagnement individuel pour atteindre vos objectifs.',
    durations: [
      { label: '30 min', minutes: 30, price: 40 },
      { label: '60 min', minutes: 60, price: 70 },
      { label: 'Pack 3 × 60 min', minutes: 60, price: 180 },
    ],
  },
  {
    id: 'audit', icon: '🔍', name: 'Audit',
    desc: 'Analyse complète de votre projet, site ou stratégie.',
    durations: [
      { label: '45 min', minutes: 45, price: 60 },
      { label: '90 min', minutes: 90, price: 100 },
    ],
  },
  {
    id: 'atelier', icon: '🛠️', name: 'Atelier',
    desc: 'Session pratique en petit groupe ou individuelle.',
    durations: [
      { label: '2 h', minutes: 120, price: 120 },
      { label: 'Demi-journée', minutes: 180, price: 180 },
    ],
  },
  {
    id: 'consultation', icon: '💬', name: 'Consultation',
    desc: 'Point rapide pour répondre à vos questions.',
    durations: [
      { label: '20 min', minutes: 20, price: 25 },
      { label: '45 min', minutes: 45, price: 50 },
    ],
  },
  {
    id: 'prestation', icon: '✨', name: 'Prestation de service',
    desc: 'Mission sur mesure — devis après premier échange.',
    durations: [
      { label: '60 min (échange initial)', minutes: 60, price: 80 },
    ],
  },
];

// ---------- État global ----------
const state = {
  step: 1,
  formule: null,      // objet formule
  duration: null,     // option durée choisie
  date: null,         // Date
  slot: null,         // 'HH:MM'
  info: null,         // {name, email, phone, message}
  payMode: 'deposit', // 'deposit' | 'later'
};

// ---------- Utilitaires ----------
const $ = (sel) => document.querySelector(sel);
const fmtPrice = (n) => `${n.toLocaleString('fr-FR')}${CONFIG.currency}`;
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const fmtDate = (d) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// Pseudo-aléatoire déterministe (jours "complets" réalistes)
function daySeed(y, m, d) { return (y * 372 + m * 31 + d * 7) % 11; }
function isDayAvailable(date) {
  if (date < new Date(new Date().setHours(0, 0, 0, 0))) return false;
  if (date.getDay() === 0) return false; // Dimanche fermé
  return daySeed(date.getFullYear(), date.getMonth() + 1, date.getDate()) !== 0;
}
function slotsFor(date) {
  const seed = daySeed(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return CONFIG.businessHours.filter((_, i) => (seed + i * 3) % 4 !== 0);
}

// ---------- Étape 1 : formules ----------
function renderFormules() {
  const wrap = $('#formules');
  wrap.innerHTML = '';
  FORMULES.forEach((f) => {
    const div = document.createElement('div');
    div.className = 'formule';
    div.innerHTML = `
      <div class="icon">${f.icon}</div>
      <h3>${f.name}</h3>
      <p>${f.desc}</p>
      ${f.durations.map((d, i) => `
        <div class="duration-opt" style="display:flex;justify-content:space-between;margin-top:6px">
          <label style="cursor:pointer">
            <input type="radio" name="dur-${f.id}" value="${i}" style="accent-color:var(--accent)"> ${d.label}
          </label>
          <strong>${fmtPrice(d.price)}</strong>
        </div>`).join('')}
    `;
    // Sélection de formule / durée
    div.addEventListener('change', (e) => {
      if (e.target.name && e.target.name.startsWith('dur-')) {
        document.querySelectorAll('.formule').forEach((el) => el.classList.remove('selected'));
        div.classList.add('selected');
        state.formule = f;
        state.duration = f.durations[parseInt(e.target.value, 10)];
      }
    });
    wrap.appendChild(div);
  });
}

// ---------- Étape 2 : calendrier ----------
let viewDate = new Date();
viewDate.setDate(1);

function renderCalendar() {
  $('#monthLabel').textContent = viewDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const cal = $('#calendar');
  cal.innerHTML = '';
  ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach((d) => {
    const dow = document.createElement('div');
    dow.className = 'dow'; dow.textContent = d;
    cal.appendChild(dow);
  });
  const first = new Date(viewDate);
  const offset = (first.getDay() + 6) % 7; // Lundi = 0
  for (let i = 0; i < offset; i++) {
    const e = document.createElement('div'); e.className = 'day empty'; cal.appendChild(e);
  }
  const days = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
  const today = new Date();
  for (let d = 1; d <= days; d++) {
    const date = new Date(viewDate.getFullYear(), viewDate.getMonth(), d);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'day';
    btn.textContent = d;
    if (sameDay(date, today)) btn.classList.add('today');
    if (!isDayAvailable(date)) {
      btn.classList.add('disabled');
      btn.disabled = true;
    } else {
      if (slotsFor(date).length) {
        const dot = document.createElement('span'); dot.className = 'dot'; btn.appendChild(dot);
      }
      btn.addEventListener('click', () => {
        document.querySelectorAll('.day').forEach((el) => el.classList.remove('selected'));
        btn.classList.add('selected');
        state.date = date;
        state.slot = null;
        renderSlots();
      });
    }
    cal.appendChild(btn);
  }
}

function renderSlots() {
  const wrap = $('#slotsWrap');
  wrap.classList.remove('hidden');
  $('#slotsTitle').textContent = `Créneaux — ${fmtDate(state.date)} (${CONFIG.timezoneNote})`;
  const box = $('#slots'); box.innerHTML = '';
  const slots = slotsFor(state.date);
  if (!slots.length) {
    box.innerHTML = '<p class="no-slots">Aucun créneau ce jour-là, choisissez une autre date.</p>';
    return;
  }
  slots.forEach((s) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'slot'; b.textContent = s;
    b.addEventListener('click', () => {
      document.querySelectorAll('.slot').forEach((el) => el.classList.remove('selected'));
      b.classList.add('selected');
      state.slot = s;
    });
    box.appendChild(b);
  });
}

// ---------- Étape 4 : paiement ----------
function renderSummary(el, showDeposit) {
  const deposit = Math.round(state.duration.price * CONFIG.depositRate);
  el.innerHTML = `
    <div class="row"><span>Formule</span><strong>${state.formule.icon} ${state.formule.name} — ${state.duration.label}</strong></div>
    <div class="row"><span>Date</span><strong>${fmtDate(state.date)}</strong></div>
    <div class="row"><span>Heure</span><strong>${state.slot}</strong></div>
    <div class="row"><span>Client</span><strong>${state.info.name}</strong></div>
    <div class="row"><span>Prix total</span><strong>${fmtPrice(state.duration.price)}</strong></div>
    ${showDeposit ? `<div class="row total"><span>Acompte à régler</span><strong>${fmtPrice(deposit)}</strong></div>` : ''}
  `;
  return deposit;
}

// ---------- Étape 5 : ICS ----------
function icsEscape(s) { return s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'); }
function downloadIcs() {
  const [h, m] = state.slot.split(':').map(Number);
  const start = new Date(state.date); start.setHours(h, m, 0, 0);
  const end = new Date(start.getTime() + state.duration.minutes * 60000);
  const z = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AndreasKaya//Booking//FR', 'BEGIN:VEVENT',
    `UID:${Date.now()}@andreaskaya.github.io`,
    `DTSTART:${z(start)}`, `DTEND:${z(end)}`,
    `SUMMARY:${icsEscape(state.formule.name + ' — ' + state.duration.label)}`,
    `DESCRIPTION:${icsEscape('Avec Andreas Kaya. ' + CONFIG.timezoneNote)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'rendez-vous.ics';
  a.click();
}

// ---------- Navigation entre étapes ----------
function goTo(step) {
  state.step = step;
  for (let i = 1; i <= 5; i++) $('#panel-' + i).classList.toggle('hidden', i !== step);
  document.querySelectorAll('#stepsBar li').forEach((li) => {
    li.classList.toggle('active', parseInt(li.dataset.step, 10) <= step);
  });
  $('#btnBack').classList.toggle('hidden', step === 1 || step === 5);
  const next = $('#btnNext');
  next.classList.toggle('hidden', step === 5);
  next.textContent = step === 4 ? 'Confirmer & payer →' : 'Continuer →';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function validate() {
  if (state.step === 1) {
    if (!state.formule || !state.duration) { alert('Sélectionnez une formule et une durée.'); return false; }
  }
  if (state.step === 2) {
    if (!state.date || !state.slot) { alert('Choisissez une date puis un créneau horaire.'); return false; }
  }
  if (state.step === 3) {
    const form = $('#infoForm');
    const fd = new FormData(form);
    const name = (fd.get('name') || '').toString().trim();
    const email = (fd.get('email') || '').toString().trim();
    const err = $('#formError');
    err.classList.add('hidden');
    if (!name) { err.textContent = 'Merci d\'indiquer votre nom.'; err.classList.remove('hidden'); return false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Adresse e-mail invalide.'; err.classList.remove('hidden'); return false; }
    state.info = { name, email, phone: fd.get('phone'), message: fd.get('message') };
  }
  return true;
}

// ---------- Boutons ----------
$('#btnNext').addEventListener('click', () => {
  if (!validate()) return;
  if (state.step === 1) { renderCalendar(); goTo(2); }
  else if (state.step === 2) goTo(3);
  else if (state.step === 3) {
    const deposit = renderSummary($('#paySummary'), true);
    $('#depositAmount').textContent = fmtPrice(deposit) + ' (30 %)';
    goTo(4);
  }
  else if (state.step === 4) {
    // Mode acompte : redirection vers Stripe (lien de paiement à configurer)
    if (state.payMode === 'deposit' && !CONFIG.stripeLink.includes('VOTRE_LIEN')) {
      window.open(CONFIG.stripeLink, '_blank', 'noopener');
    }
    renderSummary($('#finalSummary'), false);
    goTo(5);
  }
});
$('#btnBack').addEventListener('click', () => goTo(Math.max(1, state.step - 1)));

// Choix du mode de paiement
document.querySelectorAll('.pay-choice').forEach((el) => {
  el.addEventListener('click', () => {
    document.querySelectorAll('.pay-choice').forEach((o) => o.classList.remove('selected'));
    el.classList.add('selected');
    el.querySelector('input').checked = true;
    state.payMode = el.dataset.pay;
  });
});

$('#prevMonth').addEventListener('click', () => {
  const t = new Date();
  if (viewDate.getFullYear() === t.getFullYear() && viewDate.getMonth() === t.getMonth()) return;
  viewDate.setMonth(viewDate.getMonth() - 1);
  renderCalendar();
});
$('#nextMonth').addEventListener('click', () => {
  viewDate.setMonth(viewDate.getMonth() + 1);
  renderCalendar();
});
$('#downloadIcs').addEventListener('click', () => {
  downloadIcs();
  const note = $('#icsNote');
  note.textContent = 'Fichier rendez-vous.ics téléchargé — ouvrez-le pour l\'ajouter à votre calendrier.';
  note.classList.remove('hidden');
});

// ---------- Init ----------
renderFormules();
goTo(1);
