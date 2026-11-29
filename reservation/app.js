/* ==========================================================
   Studio Kaya — Plateforme de réservation (démo front-end)
   Formules, calendrier, acompte, confirmation & connecteurs agenda
   ========================================================== */

const FORMULES = [
  { id: "coaching", icon: "🌱", name: "Séance de coaching", duration: 60, price: 90, deposit: 20, desc: "Séance individuelle pour avancer sur vos objectifs.", img: "https://d2lm3begjhzc49.cloudfront.net/generated-images/b3df5b9c.webp" },
  { id: "audit",    icon: "🔍", name: "Audit personnalisé", duration: 90, price: 150, deposit: 30, desc: "Analyse complète de votre situation avec plan d'action.", img: "https://d2lm3begjhzc49.cloudfront.net/generated-images/02b552fe.webp" },
  { id: "atelier",  icon: "🎓", name: "Atelier de groupe", duration: 120, price: 49, deposit: 15, desc: "Atelier collectif interactif (8 participants max).", img: "https://d2lm3begjhzc49.cloudfront.net/generated-images/16b1016e.webp" },
  { id: "consult",  icon: "⚡", name: "Consultation express", duration: 30, price: 45, deposit: 10, desc: "Réponse rapide à une question précise en visio.", img: "https://d2lm3begjhzc49.cloudfront.net/generated-images/a95d2c79.webp" }
];

const OPEN_HOURS = { start: 9, end: 18 }; // 09:00 → 18:00
const SAT_END = 13; // samedi matin uniquement

const state = { formule: null, date: null, slot: null };

/* ---------- Utilitaires ---------- */
const $ = (s) => document.querySelector(s);
const fmtEUR = (n) => n.toLocaleString("fr-FR") + " €";

function hash(str) {
  let h = 0;
  for (const c of str) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

const DAYS_FR = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function dateKey(d) {
  return d.toISOString().slice(0, 10);
}

function fmtLong(d) {
  return DAYS_FR[d.getDay()] + " " + d.getDate() + " " + MONTHS_FR[d.getMonth()];
}

/* ---------- Génération des créneaux ---------- */
function slotsFor(date, formule) {
  if (date.getDay() === 0) return []; // dimanche fermé
  const endHour = date.getDay() === 6 ? SAT_END : OPEN_HOURS.end;
  const step = formule.duration + 15; // prestation + pause
  const slots = [];
  for (let t = OPEN_HOURS.start * 60; t + formule.duration <= endHour * 60; t += step) {
    const hh = String(Math.floor(t / 60)).padStart(2, "0");
    const mm = String(t % 60).padStart(2, "0");
    // Disponibilité pseudo-aléatoire déterministe (~75 % libre)
    if (hash(dateKey(date) + hh + mm) % 8 !== 0) slots.push(hh + ":" + mm);
  }
  return slots;
}

/* ---------- Révélation au scroll ---------- */
const revealObserver = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revealObserver.unobserve(e.target); } }),
  { threshold: 0.12 }
);
function initReveal() {
  document.querySelectorAll(".reveal:not(.in)").forEach((el) => revealObserver.observe(el));
}

/* ---------- Stepper / navigation ---------- */
function goToStep(n) {
  document.querySelectorAll(".step").forEach((p) => p.classList.add("hidden"));
  document.querySelector('[data-panel="' + n + '"]').classList.remove("hidden");
  document.querySelectorAll(".stepper li").forEach((li) => {
    const s = +li.dataset.step;
    li.classList.toggle("active", s === n || s < n);
  });
  document.getElementById("reserver").scrollIntoView({ behavior: "smooth", block: "start" });
}

document.querySelectorAll("[data-back]").forEach((b) =>
  b.addEventListener("click", () => goToStep(+b.dataset.back))
);

/* ---------- Étape 1 : formules ---------- */
function renderFormules() {
  const grid = $("#formules-grid");
  grid.innerHTML = FORMULES.map(
    (f) => `
    <article class="formule" data-id="${f.id}">
      <div class="formule-img"><img src="${f.img}" alt="${f.name}" loading="lazy"></div>
      <div class="formule-body">
        <div class="dur">${f.icon} ${f.duration} min</div>
        <h3>${f.name}</h3>
        <p>${f.desc}</p>
        <div class="price">${fmtEUR(f.price)} <small>/ séance</small></div>
        <div class="formule-actions">
          <button class="btn btn-dark btn-sm btn-book">Réserver</button>
          <a class="btn btn-ghost btn-sm" href="contact.html?plan=${f.id}">WhatsApp / Email</a>
        </div>
      </div>
    </article>`
  ).join("");

  grid.querySelectorAll(".formule").forEach((el) => {
    el.querySelector(".btn-book").addEventListener("click", (e) => {
      e.stopPropagation();
      selectFormule(el);
    });
    el.addEventListener("click", () => selectFormule(el));
  });
}

function selectFormule(el) {
  const grid = $("#formules-grid");
  grid.querySelectorAll(".formule").forEach((e) => e.classList.remove("selected"));
  el.classList.add("selected");
  state.formule = FORMULES.find((f) => f.id === el.dataset.id);
  state.date = null;
  state.slot = null;
  renderCalendar();
  $("#summary-line").innerHTML = `Formule choisie : <strong>${state.formule.name}</strong> — ${state.formule.duration} min — acompte de ${fmtEUR(state.formule.deposit)}`;
  setTimeout(() => goToStep(2), 250);
}

/* ---------- Étape 2 : calendrier & créneaux ---------- */
function renderCalendar() {
  const cal = $("#calendar");
  const today = new Date();
  let html = "";
  for (let i = 1; i <= 21; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    const count = slotsFor(d, state.formule).length;
    html += `
      <button class="day ${count === 0 ? "off" : ""}" ${count === 0 ? "disabled" : ""} data-key="${dateKey(d)}">
        <div class="dow">${DAYS_FR[d.getDay()]}</div>
        <div class="dom">${d.getDate()}</div>
        <div class="slots-count">${count === 0 ? "complet" : count + " créneaux"}</div>
      </button>`;
  }
  cal.innerHTML = html;

  cal.querySelectorAll(".day").forEach((btn) =>
    btn.addEventListener("click", () => {
      cal.querySelectorAll(".day").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      const key = btn.dataset.key;
      state.date = new Date(key + "T12:00:00");
      state.slot = null;
      renderSlots();
    })
  );
}

function renderSlots() {
  const wrap = $("#slots-wrap");
  const box = $("#slots");
  const slots = slotsFor(state.date, state.formule);
  wrap.classList.remove("hidden");
  box.innerHTML = slots
    .map((s) => `<button class="slot" data-time="${s}">${s}</button>`)
    .join("");

  box.querySelectorAll(".slot").forEach((el) =>
    el.addEventListener("click", () => {
      box.querySelectorAll(".slot").forEach((e) => e.classList.remove("selected"));
      el.classList.add("selected");
      state.slot = el.dataset.time;
      $("#to-step-3").disabled = false;
    })
  );
}

$("#to-step-3").addEventListener("click", () => {
  updateSummary2();
  renderRecap();
  goToStep(3);
});

/* ---------- Étape 3 : résumés & paiement ---------- */
function updateSummary2() {
  $("#summary-line-2").innerHTML =
    `📅 <strong>${fmtLong(state.date)}</strong> à <strong>${state.slot}</strong> — ${state.formule.name} (${state.formule.duration} min)`;
  $("#pay-amount").textContent = fmtEUR(state.formule.deposit);
}

function renderRecap() {
  $("#recap").innerHTML = `
    <h3>Récapitulatif</h3>
    <div class="row"><span>Prestation</span><span>${state.formule.name}</span></div>
    <div class="row"><span>Durée</span><span>${state.formule.duration} min</span></div>
    <div class="row"><span>Date</span><span>${fmtLong(state.date)}</span></div>
    <div class="row"><span>Heure</span><span>${state.slot}</span></div>
    <div class="row"><span>Prix séance</span><span>${fmtEUR(state.formule.price)}</span></div>
    <div class="row total"><span>Acompte à payer</span><span>${fmtEUR(state.formule.deposit)}</span></div>`;
}

/* Formatage carte (démo) */
$("#card-number").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
});
$("#card-exp").addEventListener("input", (e) => {
  let v = e.target.value.replace(/\D/g, "").slice(0, 4);
  e.target.value = v.length > 2 ? v.slice(0, 2) + "/" + v.slice(2) : v;
});
$("#card-cvc").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4);
});

/* ---------- Connecteurs agenda ---------- */
function pad(n) { return String(n).padStart(2, "0"); }

function icsDate(d) {
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00";
}

function isoLocal(d) {
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":00";
}

function buildAgendaLinks(booking) {
  const start = new Date(state.date);
  start.setHours(+state.slot.slice(0, 2), +state.slot.slice(3), 0, 0);
  const end = new Date(start.getTime() + booking.duration * 60000);

  const title = booking.formule + " — Studio Kaya";
  const details = "Réservation " + booking.ref + " avec Studio Kaya. Durée : " + booking.duration + " min.";

  const google = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    "&text=" + encodeURIComponent(title) +
    "&dates=" + icsDate(start) + "/" + icsDate(end) +
    "&details=" + encodeURIComponent(details);

  const outlook = "https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent" +
    "&subject=" + encodeURIComponent(title) +
    "&startdt=" + encodeURIComponent(isoLocal(start)) +
    "&enddt=" + encodeURIComponent(isoLocal(end)) +
    "&body=" + encodeURIComponent(details);

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Studio Kaya//Reservation//FR",
    "BEGIN:VEVENT",
    "UID:" + booking.ref + "@studiokaya",
    "DTSTART:" + icsDate(start),
    "DTEND:" + icsDate(end),
    "SUMMARY:" + title,
    "DESCRIPTION:" + details,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
  const icsHref = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);

  $("#agenda-btns").innerHTML = `
    <a class="btn btn-dark" href="${google}" target="_blank" rel="noopener">📅 Google Agenda</a>
    <a class="btn btn-dark" href="${outlook}" target="_blank" rel="noopener">🗓️ Outlook</a>
    <a class="btn btn-ghost" href="${icsHref}" download="reservation-${booking.ref}.ics">⬇️ Fichier .ics (Apple…)</a>`;
}

/* ---------- Soumission ---------- */
$("#booking-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const error = $("#form-error");

  const ok =
    f.name.value.trim() &&
    f.email.value.includes("@") &&
    f.phone.value.trim().length >= 8 &&
    $("#card-number").value.replace(/\s/g, "").length >= 12 &&
    $("#card-exp").value.length === 5 &&
    $("#card-cvc").value.length >= 3 &&
    $("#cgv").checked;

  if (!ok) {
    error.classList.remove("hidden");
    return;
  }
  error.classList.add("hidden");

  const ref = "RES-" + Date.now().toString(36).toUpperCase();
  const booking = {
    ref,
    name: f.name.value.trim(),
    email: f.email.value.trim(),
    formule: state.formule.name,
    duration: state.formule.duration,
    price: state.formule.price,
    deposit: state.formule.deposit,
    date: fmtLong(state.date),
    slot: state.slot,
    created: new Date().toLocaleString("fr-FR")
  };

  const all = JSON.parse(localStorage.getItem("kaya_bookings") || "[]");
  all.push(booking);
  localStorage.setItem("kaya_bookings", JSON.stringify(all));

  $("#confirm-text").innerHTML =
    `Merci <strong>${booking.name}</strong> ! Votre <strong>${booking.formule}</strong> est réservé le <strong>${booking.date}</strong> à <strong>${booking.slot}</strong>.<br>Un email de confirmation sera envoyé à <strong>${booking.email}</strong>.`;
  $("#confirm-ref").textContent = "Référence : " + ref;
  buildAgendaLinks(booking);
  renderBookings();
  goToStep(4);

  f.reset();
  ["#card-number", "#card-exp", "#card-cvc"].forEach((s) => (document.querySelector(s).value = ""));
});

$("#new-booking").addEventListener("click", () => {
  state.formule = null;
  state.date = null;
  state.slot = null;
  $("#to-step-3").disabled = true;
  $("#slots-wrap").classList.add("hidden");
  $("#agenda-btns").innerHTML = "";
  renderFormules();
  goToStep(1);
});

/* ---------- Mes réservations (localStorage) ---------- */
function renderBookings() {
  const all = JSON.parse(localStorage.getItem("kaya_bookings") || "[]");
  const box = $("#bookings-list");
  if (!all.length) {
    box.innerHTML = '<p class="empty">Aucune réservation pour le moment — votre première réservation apparaîtra ici.</p>';
    return;
  }
  box.innerHTML = all
    .map(
      (b) => `
      <div class="booking-item">
        <div>
          <strong>${b.formule}</strong> — <span class="meta">${b.date} à ${b.slot} · ${b.duration} min</span><br>
          <span class="ref">${b.ref}</span> <span class="meta">· ${b.name} · acompte ${fmtEUR(b.deposit)}</span>
        </div>
        <span class="badge">Confirmé</span>
      </div>`
    )
    .join("");
}

/* ---------- Init ---------- */
renderFormules();
renderBookings();
initReveal();
