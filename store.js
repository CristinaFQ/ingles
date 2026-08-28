/* store.js — progreso y repetición espaciada.
   Todo vive en localStorage. Nada sale del dispositivo.

   Modelo de una tarjeta:
     { box: 0..4, due: timestamp, right: n, wrong: n }
   Cajas de Leitner: aciertas y sube de caja (repasas más tarde);
   fallas y vuelve a la caja 0 (mañana otra vez). */

const KEY_BASE = "curso";
const DAY = 86400000;
const INTERVALS = [0, 1, 3, 7, 21];   // días de espera por caja

let KEY = KEY_BASE + ":v1:hebreo";

/** Cada curso guarda su progreso por separado: dos apps en el mismo dominio
    (hebreo y francés en el mismo GitHub Pages) no se pisan. */
export function useCourse(id) {
  KEY = `${KEY_BASE}:v1:${id}`;
  S = load();
}

const empty = () => ({
  xp: 0, streak: 0, best: 0,
  days: { last: null, run: 0 },
  units: {},          // id -> { done: true, at: ts }
  cards: {},          // cardId -> { box, due, right, wrong }
  settings: { audio: true, autoplay: true, typing: true }
});

let S;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    return Object.assign(empty(), JSON.parse(raw));
  } catch (e) {
    console.warn("No se pudo leer el progreso:", e);
    return empty();
  }
}

S = load();

let pending = null;
function save() {                       // agrupado, para no escribir en cada tecla
  clearTimeout(pending);
  pending = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { console.warn("No se pudo guardar el progreso:", e); }
  }, 250);
}

export const state = () => S;

/* --- racha de días --- */
export function touchDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (S.days.last === today) return;
  const yest = new Date(Date.now() - DAY).toISOString().slice(0, 10);
  S.days.run = S.days.last === yest ? S.days.run + 1 : 1;
  S.days.last = today;
  save();
}

/* --- tarjetas --- */
export const cardId = (unitId, i) => unitId + ":" + i;

export function card(id) {
  return S.cards[id] || { box: 0, due: 0, right: 0, wrong: 0 };
}

export function grade(id, ok) {
  const c = card(id);
  if (ok) { c.box = Math.min(c.box + 1, INTERVALS.length - 1); c.right++; S.xp += 10; S.streak++; }
  else    { c.box = 0; c.wrong++; S.streak = 0; }
  c.due = Date.now() + INTERVALS[c.box] * DAY;
  S.best = Math.max(S.best, S.streak);
  S.cards[id] = c;
  save();
  return c;
}

/** Tarjetas que tocan hoy, las más atrasadas primero. */
export function due(limit = 30) {
  const now = Date.now();
  return Object.entries(S.cards)
    .filter(([, c]) => c.due <= now)
    .sort((a, b) => a[1].due - b[1].due)
    .slice(0, limit)
    .map(([id]) => id);
}

export function counts() {
  const all = Object.values(S.cards);
  return {
    seen: all.length,
    due: due(9999).length,
    learned: all.filter(c => c.box >= 3).length,
    shaky: all.filter(c => c.wrong > c.right).length
  };
}

/* --- unidades --- */
export const unitDone = id => !!(S.units[id] && S.units[id].done);
export function finishUnit(id) { S.units[id] = { done: true, at: Date.now() }; save(); }

/* --- mantenimiento --- */
export function setting(key, value) {
  if (value === undefined) return S.settings[key];
  S.settings[key] = value;
  save();
  return value;
}

export function reset() { S = empty(); save(); }

export function exportJSON() { return JSON.stringify(S, null, 1); }

/** Restaura una copia exportada. Lanza si el JSON no tiene forma de progreso,
    para no dejar el almacén en un estado a medias. */
export function importJSON(text) {
  const data = JSON.parse(text);
  if (!data || typeof data !== "object" || typeof data.cards !== "object")
    throw new Error("Eso no parece una copia de progreso.");
  S = Object.assign(empty(), data);
  S.settings = Object.assign(empty().settings, data.settings || {});
  save();
}
