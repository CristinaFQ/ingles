/* app.js — router y vistas. No sabe qué idioma enseña.
   Todo lo específico del curso sale de COURSE.meta:
   marca, dirección del texto, etiquetas de los ejercicios y pantalla final.

   Flujo: content/*.js -> exercises.js -> store.js -> esta capa pinta. */

import * as store from "./store.js";
import { index, forUnit, forReview, freePractice, accepts } from "./exercises.js";
import * as audio from "./audio.js";

const COURSE = window.COURSE;
const META = COURSE.meta;
const L = META.labels;
const ALL = index(COURSE);
const app = document.getElementById("app");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

store.useCourse(META.id);
document.documentElement.dataset.theme = META.theme;
document.documentElement.dataset.rtl = String(!!META.rtl);
document.title = `${META.brand} · ${META.name} desde cero`;

let view = "home";
let ses = null;      // { queue, i, selected, checked, wasOk, title, unitId, answers }
let guarded = false; // hay una entrada de historial que consumir con el botón atrás
let updateReady = false;

audio.init(META.voice, () => { if (view === "home" || view === "stats") VIEWS[view](); });

/** Ajustes que afectan a qué ejercicios se generan. */
const opts = () => ({
  audio: audio.available() && store.setting("audio") !== false,
  typing: store.setting("typing") !== false
});

/* ---------- fragmentos ---------- */

const banner = () => updateReady
  ? `<button class="banner" data-reload="1">Hay una versión nueva. Tócame para actualizar.</button>`
  : "";

const header = () => {
  const s = store.state();
  return `<header>
    <span class="brand">${META.brand}<small>${esc(META.tagline)}</small></span>
    <span class="spacer"></span>
    <span class="stat"><b>${s.xp}</b>puntos</span>
    <span class="stat"><b>${s.days.run}</b>días</span>
  </header>` + banner();
};

const nav = () => {
  const g = META.nav, tab = (id, i, label) =>
    `<button data-view="${id}" aria-current="${view === id}"><i>${g[i]}</i>${label}</button>`;
  return `<nav>${tab("home", 0, "Aprender")}${tab("practice", 1, "Repasar")}
    ${tab("dict", 2, "Diccionario")}${tab("stats", 3, "Progreso")}</nav>`;
};

const sizeOf = t => t.length > 9 ? "phrase" : (t.length > 2 ? "word" : "");

/** Pinta la palabra atenuando las letras que no se pronuncian.
    `silent` puede ser un número (esas últimas letras: francés, «beaucoup») o una lista
    de posiciones (inglés, donde la muda va donde le apetece: «know», «listen»). */
function word(item, cls = "") {
  const t = item.w || "";
  const s = item.silent;
  let inner;
  if (Array.isArray(s)) {
    const mute = new Set(s);
    inner = [...t].map((ch, i) => mute.has(i) ? `<span class="silent">${esc(ch)}</span>` : esc(ch)).join("");
  } else if (s > 0 && s < t.length) {
    inner = esc(t.slice(0, -s)) + `<span class="silent">${esc(t.slice(-s))}</span>`;
  } else {
    inner = esc(t);
  }
  return `<div class="glyph ${cls || sizeOf(t)}">${inner}</div>`;
}

/* ---------- vistas ---------- */

function home() {
  view = "home";
  ses = null;
  // si habíamos metido la entrada de mentira, la consumimos al volver al menú:
  // así el botón atrás desde aquí sale de la app a la primera y no a la segunda
  if (guarded) { guarded = false; history.back(); }
  const done = COURSE.units.filter(u => store.unitDone(u.id)).length;
  const pct = Math.round(done / COURSE.units.length * 100);
  const pending = store.due().length;

  app.innerHTML = header() + `<div class="rail"><i style="width:${pct}%"></i></div>
    <p class="lede">${META.lede.replace("{n}", ALL.length)}</p>
    <p class="sub">Cada unidad enseña primero y pregunta después. Lo que aciertas vuelve más tarde; lo que fallas, mañana.</p>
    ${pending ? `<button class="today" data-view="practice">
        <b>${pending} ${pending === 1 ? "tarjeta te espera" : "tarjetas te esperan"}</b>
        <span>Repaso del día — cinco minutos y listo</span></button>` : ""}
    <div class="units">` +
    COURSE.units.map(u => `<button class="unit" data-unit="${u.id}" data-done="${store.unitDone(u.id) ? 1 : 0}">
        <span class="num">${u.num}</span>
        <span><span class="t">${esc(u.title)}</span><span class="s">${esc(u.subtitle)}</span></span>
        ${store.unitDone(u.id) ? '<span class="chk">✓</span>' : ""}
      </button>`).join("") +
    `</div><button class="ghost" data-view="dict">Buscar en el diccionario →</button>` + nav();
}

function practice() {
  view = "practice";
  armBack();
  const ids = store.due(), c = store.counts();
  app.innerHTML = header() +
    `<p class="lede">Repaso</p>
     <p class="sub">Repetición espaciada: cada tarjeta vuelve cuando estás a punto de olvidarla.</p>
     <div class="grid">
       <div class="tile"><b>${c.due}</b><span>tocan hoy</span></div>
       <div class="tile"><b>${c.seen}</b><span>vistas</span></div>
     </div>
     ${ids.length
       ? `<button class="cta" data-start="due">Empezar el repaso (${ids.length})</button>`
       : `<div class="tipbox">Nada pendiente. Vuelve mañana, o practica lo que quieras.</div>`}
     <button class="cta sec" style="margin-top:10px" data-start="free">Práctica libre</button>` + nav();
}

function dict() {
  view = "dict";
  armBack();
  app.innerHTML = header() +
    `<input class="search" id="q" placeholder="Buscar en español o en ${esc(META.name.toLowerCase())}"
       autocomplete="off" autocorrect="off" spellcheck="false">
     <div id="results"></div>
     ${reference()}` + nav();
  const input = document.getElementById("q");
  input.addEventListener("input", () => results(input.value));
  results("");
}

function results(term) {
  const t = term.trim().toLowerCase();
  const has = (v, s) => (v || "").toLowerCase().includes(s);
  const hits = ALL.filter(r => r.unit.kind !== "concept" && (!t ||
    has(r.item.es, t) || has(r.item.ph, t) || has(r.item.name, t) ||
    has(r.item.sound, t) || has(r.item.w, t)));

  const el = document.getElementById("results");
  if (!hits.length) { el.innerHTML = `<div class="empty">Nada con «${esc(term)}».</div>`; return; }

  const boxes = ["nueva", "·", "··", "···", "sabida"];
  const groups = {};
  hits.forEach(r => (groups[r.unit.title] ||= []).push(r));
  el.innerHTML = `<div class="sheet">` + Object.entries(groups).map(([title, rows]) =>
    `<h3>${esc(title)}</h3>` + rows.map(r => {
      const c = store.card(r.id);
      return `<div class="row"><span class="h">${esc(r.item.w)}</span>
        <span class="l">${esc(r.item.ph || r.item.name || "")}</span>
        <span class="m">${esc(r.item.es || r.item.sound || "")}</span>
        ${c.right + c.wrong ? `<span class="box">${boxes[c.box]}</span>` : ""}</div>`;
    }).join("")).join("") + `</div>`;
}

const toggle = (key, label, hint) => {
  const on = store.setting(key) !== false;
  return `<button class="switch" data-toggle="${key}" role="switch" aria-checked="${on}">
    <span><b>${esc(label)}</b><span>${esc(hint)}</span></span>
    <span class="knob ${on ? "on" : ""}"></span></button>`;
};

function reference() {
  const ref = COURSE.reference;
  if (!ref) return "";
  return `<div class="sheet ref">` + Object.entries(ref).map(([title, rows]) =>
    `<h3>${esc(title)}</h3>` + rows.map(([a, b, c]) =>
      `<div class="row"><span class="h">${esc(a)}</span><span class="l">${esc(b)}</span>
       <span class="m">${esc(c)}</span></div>`).join("")).join("") + `</div>`;
}

function stats() {
  view = "stats";
  armBack();
  const s = store.state(), c = store.counts();
  app.innerHTML = header() +
    `<p class="lede">Progreso</p><p class="sub">Todo se guarda en este dispositivo. Nada sale de aquí.</p>
     <div class="grid">
       <div class="tile"><b>${c.learned}</b><span>asentadas</span></div>
       <div class="tile"><b>${c.seen}</b><span>vistas</span></div>
       <div class="tile"><b>${s.best}</b><span>mejor racha</span></div>
       <div class="tile"><b>${s.days.run}</b><span>días seguidos</span></div>
     </div>
     ${c.shaky ? `<div class="tipbox">${c.shaky} tarjetas se te resisten: fallas más que aciertas. Aparecerán antes en el repaso.</div>` : ""}
     <h3 class="sec">Ajustes</h3>
     ${audio.available()
       ? toggle("audio", "Pronunciación en voz alta", "Usa la voz del dispositivo. Sin conexión.")
         + toggle("autoplay", "Sonar sola en las fichas", "Al presentar una palabra nueva.")
       : `<div class="tipbox">No encuentro voz de ${esc(META.name.toLowerCase())} en este dispositivo.
          En Android: Ajustes → Accesibilidad → Salida de texto a voz → idiomas.
          En iPhone: Ajustes → Accesibilidad → Contenido leído → Voces.
          Se descarga una vez y luego funciona sin conexión.</div>`}
     ${toggle("typing", "Ejercicios de escritura", "Escribir la pronunciación, no solo elegir.")}
     <h3 class="sec">Datos</h3>
     <button class="ghost" data-export="1">Exportar progreso</button>
     <button class="ghost" data-import="1">Importar una copia</button>
     <button class="ghost" data-reset="1">Empezar de cero</button>` + nav();
}

/* ---------- sesión de ejercicios ---------- */

function startUnit(id) {
  const u = COURSE.units.find(x => x.id === id);
  ses = { queue: forUnit(u, ALL, L, opts()), i: 0, selected: null, checked: false,
          answers: {}, title: u.title, unitId: id };
  armBack();
  step();
}

function startSession(mode) {
  const seen = new Set(Object.keys(store.state().cards));
  const queue = mode === "due" ? forReview(store.due(), ALL, L, opts()) : freePractice(ALL, seen, L, opts());
  if (!queue.length) return practice();
  ses = { queue, i: 0, selected: null, checked: false, answers: {},
          title: mode === "due" ? "Repaso del día" : "Práctica libre", unitId: null };
  armBack();
  step();
}

function step() {
  const e = ses.queue[ses.i];
  if (!e) return finish();
  const pct = Math.round(ses.i / ses.queue.length * 100);
  let body = "";

  if (e.kind === "read") {
    body = `<div class="slab">${META.rtl ? '<span class="arrow">← se lee así</span>' : ""}
      ${e.item.w ? word(e.item, "phrase") : ""}
      <div class="name">${esc(e.item.t)}</div>
      ${e.item.ph ? `<div class="mean">${esc(e.item.ph)}</div>` : ""}
      <div class="tip">${e.item.body}</div></div>
      <div class="foot"><button class="cta" data-next="1">Entendido</button></div>`;
  }
  else if (e.kind === "teach") {
    const isSound = e.unit.kind === "sounds";
    body = `<div class="eyebrow">${isSound ? L.unit : L.word}</div>
      <div class="slab">${META.rtl ? '<span class="arrow">←</span>' : ""}
        ${word(e.item, isSound ? "" : sizeOf(e.item.w))}
        ${isSound ? "" : audio.button(e.item.w, "big")}
        <div class="name">${esc(isSound ? e.item.name : e.item.ph)}</div>
        <div class="mean">${esc(isSound ? e.item.sound : e.item.es)}</div>
        ${e.item.tip ? `<div class="tip">${e.item.tip}</div>` : ""}
      </div>
      <div class="foot"><button class="cta" data-next="1">Siguiente</button></div>`;
  }
  else if (e.kind === "listen") {
    body = `<div class="eyebrow">Escucha</div>
      <div class="slab listen">
        <button class="say huge" data-say="${esc(e.say).replace(/"/g, "&quot;")}" aria-label="Repetir">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/>
          <path d="M16.5 8.5a5 5 0 010 7" fill="none" stroke-width="1.8"/>
          <path d="M19 6a8.5 8.5 0 010 12" fill="none" stroke-width="1.8"/></svg></button>
        ${ses.checked ? `<div class="reveal">${esc(e.reveal)}</div>` : `<div class="reveal muted">toca para repetir</div>`}
      </div>
      <p class="q" style="margin-top:18px">${esc(e.q)}</p>
      <div class="opts">${e.options.map((o, k) =>
        `<button class="opt" data-opt="${k}" aria-pressed="${ses.selected === k}">${esc(o)}</button>`).join("")}</div>`;
  }
  else if (e.kind === "choice") {
    body = `<div class="eyebrow">Elige</div>
      ${e.promptWord ? `<div class="slab tight">${word({ w: e.promptWord })}${audio.button(e.promptWord)}</div>` : ""}
      <p class="q" style="margin-top:${e.promptWord ? "18px" : "0"}">${esc(e.q)}</p>
      <div class="opts">${e.options.map((o, k) =>
        `<button class="opt ${e.targetOptions ? "target" : ""}" data-opt="${k}"
           aria-pressed="${ses.selected === k}">${esc(o)}</button>`).join("")}</div>`;
  }
  else {
    body = `<div class="eyebrow">Escribe</div>
      <div class="slab tight">${word({ w: e.promptWord })}</div>
      <p class="q" style="margin-top:18px">${esc(e.q)}</p>
      <p class="qs">Significa «${esc(e.hint)}». Sin tildes está bien.</p>
      <input class="txt" id="tx" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">`;
  }

  let foot = "";
  if (e.kind === "choice" || e.kind === "listen" || e.kind === "type")
    foot = ses.checked
      ? `<div class="verdict ${ses.wasOk ? "ok" : "no"}" role="status" aria-live="polite">${ses.wasOk
           ? "Bien." : `Era: <b>${esc(e.answer)}</b>`}</div>
         <button class="cta" data-next="1">Continuar</button>`
      : `<button class="cta" data-check="1" ${e.kind !== "type" && ses.selected === null ? "disabled" : ""}>Comprobar</button>`;

  app.innerHTML = header() + `<div class="rail"><i style="width:${pct}%"></i></div>
    <div class="top">
      <button class="x" data-back="1" aria-label="Anterior" ${ses.i === 0 ? "disabled" : ""}>←</button>
      <span class="crumb">${esc(ses.title)} · ${ses.i + 1}/${ses.queue.length}</span>
      <button class="menu" data-view="home">Menú</button>
    </div>
    <div class="stage">${body}<div class="foot">${foot}</div></div>`;

  if ((e.kind === "choice" || e.kind === "listen") && ses.checked)
    document.querySelectorAll("[data-opt]").forEach((b, k) => {
      if (e.options[k] === e.answer) b.classList.add("ok");
      else if (k === ses.selected) b.classList.add("no");
      b.disabled = true;
    });

  const tx = document.getElementById("tx");
  if (tx) { if (ses.checked) tx.disabled = true; else tx.focus({ preventScroll: true }); }

  // en el ejercicio de escucha siempre suena; en las fichas, solo si lo tiene puesto
  if (e.kind === "listen" && !ses.checked) audio.speak(e.say);
  else if (e.kind === "teach" && e.unit.kind !== "sounds"
           && store.setting("autoplay") !== false) audio.speak(e.item.w);
}

function check() {
  const e = ses.queue[ses.i];
  const ok = e.kind !== "type"
    ? e.options[ses.selected] === e.answer
    : accepts(document.getElementById("tx").value, e.answer);
  ses.checked = true; ses.wasOk = ok;
  ses.answers[ses.i] = { selected: ses.selected, wasOk: ok };   // para poder volver atrás
  store.grade(e.id, ok);
  if (!ok) ses.queue.push(Object.assign({}, e));   // vuelve al final de esta sesión
  step();
}

/** Coloca la sesión en la posición i, recuperando la respuesta si ya la diste.
    Así al retroceder ves lo que contestaste y no se vuelve a puntuar. */
function goTo(i) {
  ses.i = i;
  const seen = ses.answers[i];
  ses.selected = seen ? seen.selected : null;
  ses.checked = !!seen;
  ses.wasOk = seen ? seen.wasOk : false;
}

function next() {
  if (ses.i + 1 >= ses.queue.length) return finish();
  goTo(ses.i + 1);
  step();
}

function back() {
  if (ses.i === 0) return home();
  goTo(ses.i - 1);
  step();
}

function finish() {
  if (ses.unitId) store.finishUnit(ses.unitId);
  store.touchDay();
  const c = META.celebrate;
  app.innerHTML = header() + `<div class="done-wrap stage">
    <div class="big">${esc(c.w)}</div>
    <h2>${esc(ses.title)}, terminado</h2>
    <p><i>${esc(c.ph)}</i> — ${esc(c.note)}</p>
    <button class="cta" data-view="home">Volver</button>
    ${ses.unitId ? `<button class="cta sec" style="margin-top:10px" data-unit="${ses.unitId}">Repetir la unidad</button>` : ""}
  </div>`;
}

/* ---------- botón atrás del sistema ---------- */
/* En Android el botón atrás cerraría la app entera, porque esto es una sola página.
   Metemos una entrada de historial de mentira: al retroceder la consumimos y
   navegamos por dentro. Desde el menú principal no la ponemos, para que atrás
   sí salga de la app, que es lo que espera cualquiera. */

function armBack() {
  if (guarded) return;
  history.pushState({ app: true }, "");
  guarded = true;
}

window.addEventListener("popstate", () => {
  guarded = false;
  if (ses && ses.i > 0) { armBack(); back(); }
  else if (ses) home();
  else if (view !== "home") home();
});

/* ---------- eventos ---------- */

const VIEWS = { home, practice, dict, stats };

app.addEventListener("click", ev => {
  const t = ev.target.closest("[data-view],[data-unit],[data-opt],[data-check],[data-next],[data-back],[data-start],[data-reset],[data-export],[data-import],[data-say],[data-toggle],[data-reload]");
  if (!t) return;
  const d = t.dataset;
  if (d.say !== undefined) { audio.speak(d.say); return; }
  if (d.toggle) { store.setting(d.toggle, store.setting(d.toggle) === false); return VIEWS[view](); }
  if (d.reload) return location.reload();
  if (d.import) {
    const raw = prompt("Pega aquí la copia exportada:");
    if (!raw) return;
    try { store.importJSON(raw); alert("Progreso restaurado."); home(); }
    catch (err) { alert("No he podido leer esa copia: " + err.message); }
    return;
  }
  if (d.opt !== undefined) { if (!ses.checked) { ses.selected = +d.opt; step(); } return; }
  if (d.back) return back();
  if (d.check) return check();
  if (d.next) return next();
  if (d.unit) return startUnit(d.unit);
  if (d.start) return startSession(d.start);
  if (d.view) return VIEWS[d.view]();
  if (d.export) {
    const json = store.exportJSON();
    navigator.clipboard?.writeText(json)
      .then(() => alert("Progreso copiado al portapapeles. Guárdalo donde quieras."))
      .catch(() => alert(json));
    return;
  }
  if (d.reset && confirm("Se borra todo el progreso de este curso. ¿Seguro?")) { store.reset(); home(); }
});

document.addEventListener("keydown", ev => {
  if (!ses) return;
  const e = ses.queue[ses.i];
  if (!e) return;
  if (/^[1-4]$/.test(ev.key) && !ses.checked && e.options) {
    const k = +ev.key - 1;
    if (k < e.options.length) { ses.selected = k; step(); }
    return;
  }
  if (ev.key === "ArrowLeft") return back();
  if (ev.key !== "Enter") return;
  if (ses.checked) next();
  else if (e.kind === "type") check();
  else if (e.kind === "choice" && ses.selected !== null) check();
});

store.touchDay();
home();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  // el service worker se activa solo; avisamos para recargar y ver lo nuevo
  let refreshed = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshed) return;
    refreshed = true;
    updateReady = true;
    if (!ses) VIEWS[view] ? VIEWS[view]() : home();
  });
}
