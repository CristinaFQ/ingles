import fs from "fs";
const dir = process.argv[2] || ".";
global.window = {};
eval(fs.readFileSync(`${dir}/content/course.js`, "utf8"));
const C = global.window.COURSE;
const ex = await import(`${process.cwd()}/${dir}/exercises.js`);
const ALL = ex.index(C), L = C.meta.labels;
const bad = [], dup = {};
let counts = {};

for (const o of [{}, { audio: true }, { typing: false }, { audio: true, typing: false }]) {
  const tag = JSON.stringify(o);
  let n = 0, kinds = new Set();
  for (const u of C.units) {
    const q = ex.forUnit(u, ALL, L, o);
    n += q.length;
    q.forEach(e => {
      kinds.add(e.kind);
      if (e.options) {
        if (e.options.length !== 4) bad.push([tag, u.id, "opciones=" + e.options.length]);
        if (!e.options.includes(e.answer)) bad.push([tag, u.id, "falta respuesta"]);
        if (new Set(e.options).size !== 4) bad.push([tag, u.id, "repetidas"]);
      }
      if (/undefined/.test(e.q || "")) bad.push([tag, u.id, "etiqueta sin definir: " + e.q]);
      if (e.kind === "type" && !e.answer) bad.push([tag, u.id, "sin pronunciación"]);
      if (e.kind === "listen" && !e.say) bad.push([tag, u.id, "escucha sin texto"]);
      if (e.kind === "teach") {
        const it = e.item;
        if (u.kind === "vocab" && (!it.w || !it.ph || !it.es)) bad.push([tag, u.id, "item incompleto"]);
        if (u.kind === "sounds" && (!it.w || !it.name || !it.sound)) bad.push([tag, u.id, "sonido incompleto"]);
        const sil = it.silent, len = (it.w || "").length;
        if (Array.isArray(sil)) {
          if (sil.some(i => !Number.isInteger(i) || i < 0 || i >= len))
            bad.push([tag, u.id, "silent fuera de rango: " + it.w]);
          if (sil.some(i => /\s/.test(it.w[i])))
            bad.push([tag, u.id, "silent sobre un espacio: " + it.w]);
        } else if (sil && (sil >= len || sil < 0)) {
          bad.push([tag, u.id, "silent fuera de rango: " + it.w]);
        }
      }
    });
  }
  counts[tag] = n;
  if (o.typing === false && kinds.has("type")) bad.push([tag, "-", "escritura desactivada y sigue apareciendo"]);
  if (o.audio && !kinds.has("listen")) bad.push([tag, "-", "audio activo y no genera escucha"]);
  if (!o.audio && kinds.has("listen")) bad.push([tag, "-", "escucha sin audio activo"]);
}

C.units.forEach(u => u.items.forEach(it => { if (it.w) (dup[it.w] ||= []).push(u.kind); }));
const realDup = Object.entries(dup).filter(([, v]) => v.length > 1 && !v.includes("concept") && !v.includes("sounds"));
Object.entries(C.reference || {}).forEach(([k, rows]) =>
  rows.forEach(r => { if (!Array.isArray(r) || r.length !== 3) bad.push(["reference", k, "fila mal formada"]); }));
if (!C.meta.voice) bad.push(["meta", "-", "sin voz configurada"]);
["listen", "meaning", "say", "write", "sound", "which", "unit", "word"].forEach(k => {
  if (!C.meta.labels[k]) bad.push(["meta", "labels", "falta " + k]);
});

console.log(`\n=== ${C.meta.name} (${C.meta.id}) · voz ${C.meta.voice} ===`);
console.log("unidades:", C.units.length, "| items:", ALL.length);
console.log("ejercicios por combinación de ajustes:", counts);
console.log("referencia:", Object.entries(C.reference || {}).map(([k, v]) => `${k}: ${v.length}`).join(" · ") || "sin tablas");
console.log("duplicados reales:", realDup.map(([w]) => w).join(", ") || "ninguno");
console.log("problemas:", bad.length ? bad.slice(0, 8) : "ninguno");
