/* exercises.js — convierte items del curso en ejercicios.
   No sabe nada del idioma: los textos salen de COURSE.meta.labels.
   Para añadir un tipo de ejercicio: escribe un generador aquí y píntalo en app.js.

   Esquema de item:
     vocab    { w, ph, es, tip?, silent? }   w = palabra, ph = pronunciación, es = significado
     sounds   { w, name, sound, tip? }       una letra o una grafía
     concept  { t, body, w?, ph? }           solo se lee; se pregunta con unit.quiz */

import { cardId } from "./store.js";

export const shuffle = a => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** k distractores distintos entre sí y de la respuesta.
    Deduplicar es obligatorio: en hebreo varias vocales suenan igual (kamatz y patach
    son «a»), y en francés varias grafías también. Sin esto salen opciones repetidas.
    Si la unidad no da para cuatro, tira del fallback de todo el curso. */
const others = (pool, not, k, fallback = []) => {
  const uniq = [...new Set(pool)].filter(x => x !== not);
  let out = shuffle(uniq).slice(0, k);
  if (out.length < k) {
    const extra = [...new Set(fallback)].filter(x => x !== not && !out.includes(x));
    out = out.concat(shuffle(extra).slice(0, k - out.length));
  }
  return out;
};

/** Todos los items del curso con su unidad e índice. Se calcula una vez al arrancar. */
export function index(course) {
  const out = [];
  course.units.forEach(u => u.items.forEach((item, i) =>
    out.push({ unit: u, item, i, id: cardId(u.id, i) })));
  return out;
}

const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z]/g, "").replace(/kh|ch/g, "j").replace(/qu/g, "k");

/** Compara pronunciaciones con una errata de margen. */
export function accepts(given, expected) {
  const a = norm(given), b = norm(expected);
  if (!a) return false;
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let prev = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1] ? 1 : 0));
    prev = cur;
  }
  return prev[b.length] <= 1;
}

const fill = (tpl, x) => String(tpl).replace("{x}", x);

/* ---------- generadores ---------- */

const GEN = {
  sounds: (ref, all, L, o) => {
    const { unit, item, id } = ref;
    const pool = unit.items, wide = all.filter(r => r.unit.kind === "sounds").map(r => r.item);
    return [
      { kind: "choice", id, promptWord: item.w, q: L.sound, answer: item.sound,
        options: shuffle([item.sound, ...others(pool.map(x => x.sound), item.sound, 3, wide.map(x => x.sound))]) },
      { kind: "choice", id, q: fill(L.which, item.name), targetOptions: true, answer: item.w,
        options: shuffle([item.w, ...others(pool.map(x => x.w), item.w, 3, wide.map(x => x.w))]) }
    ];
  },

  vocab: (ref, all, L, o) => {
    const { unit, item, id } = ref;
    const vocab = all.filter(r => r.unit.kind === "vocab").map(r => r.item);
    const out = [
      { kind: "choice", id, promptWord: item.w, q: L.meaning, answer: item.es,
        options: shuffle([item.es, ...others(vocab.map(x => x.es), item.es, 3)]) }
    ];
    if (!unit.light)
      out.push({ kind: "choice", id, q: fill(L.say, item.es), targetOptions: true, answer: item.w,
        options: shuffle([item.w, ...others(unit.items.map(x => x.w), item.w, 3, vocab.map(x => x.w))]) });
    if (o.audio && item.w)
      out.push({ kind: "listen", id, say: item.w, reveal: item.w, q: L.listen,
        answer: item.es, options: shuffle([item.es, ...others(vocab.map(x => x.es), item.es, 3)]) });
    if (o.typing !== false)
      out.push({ kind: "type", id, promptWord: item.w, q: L.write, hint: item.es, answer: item.ph });
    return out;
  },

  concept: () => []      // los conceptos se leen; su repaso son las preguntas de la unidad
};

const gen = (ref, all, L, o) => (GEN[ref.unit.kind] || GEN.vocab)(ref, all, L, o || {});

/** Ejercicios de una unidad: primero las fichas, luego la práctica barajada. */
export function forUnit(unit, all, L, o) {
  const teach = [], drill = [];
  unit.items.forEach((item, i) => {
    const ref = { unit, item, i, id: cardId(unit.id, i) };
    teach.push({ kind: unit.kind === "concept" ? "read" : "teach", unit, item, id: ref.id });
    drill.push(...gen(ref, all, L, o));
  });
  (unit.quiz || []).forEach((q, n) => drill.push({
    kind: "choice", id: cardId(unit.id, "q" + n), q: q.q,
    answer: q.a, options: shuffle([q.a, ...q.d])
  }));
  return teach.concat(shuffle(drill));
}

/** Sesión de repaso a partir de los cardIds que tocan hoy. */
export function forReview(ids, all, L, o) {
  const byId = Object.fromEntries(all.map(r => [r.id, r]));
  const out = [];
  ids.forEach(id => {
    const ref = byId[id];
    if (!ref) return;                       // tarjeta de una unidad que ya no existe
    const made = gen(ref, all, L, o);
    if (made.length) out.push(made[Math.random() * made.length | 0]);
  });
  return shuffle(out);
}

/** Práctica libre de lo ya visto, cuando no hay nada pendiente. */
export function freePractice(all, seenIds, L, o, n = 20) {
  const pool = all.filter(r => seenIds.has(r.id));
  const src = pool.length ? pool : all.filter(r => r.unit.kind !== "concept");
  return shuffle(src).slice(0, n).flatMap(ref => {
    const made = gen(ref, all, L, o);
    return made.length ? [made[Math.random() * made.length | 0]] : [];
  });
}
