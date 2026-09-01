import fs from "fs";
global.window = {};
eval(fs.readFileSync("./content/course.js", "utf8"));
const C = global.window.COURSE;
const ex = await import(process.cwd() + "/exercises.js");
const ALL = ex.index(C), L = C.meta.labels;
const U = C.units.find(u => u.kind === "vocab");
const queue = ex.forUnit(U, ALL, L, { audio: true });

// réplica de la máquina de estados de app.js
const ses = { queue, i: 0, selected: null, checked: false, wasOk: false, answers: {} };
const goTo = i => { ses.i = i; const s = ses.answers[i];
  ses.selected = s ? s.selected : null; ses.checked = !!s; ses.wasOk = s ? s.wasOk : false; };
const check = ok => { ses.checked = true; ses.wasOk = ok; ses.answers[ses.i] = { selected: ses.selected, wasOk: ok }; };
const next = () => { if (ses.i + 1 >= ses.queue.length) return "FIN"; goTo(ses.i + 1); };
const back = () => { if (ses.i === 0) return "MENU"; goTo(ses.i - 1); };

let grades = 0;
const gradeIfNeeded = () => { if (!ses.checked) { grades++; check(true); } };

// saltar las fichas de enseñar y plantarse en los ejercicios
goTo(U.items.length);
console.log("primer ejercicio:", ses.queue[ses.i].kind);
// contestar cinco
for (let n = 0; n < 5; n++) { if (ses.queue[ses.i].options) { ses.selected = 0; gradeIfNeeded(); } next(); }
const antes = grades;
// retroceder tres y volver: no debe volver a puntuar nada
back(); back(); back();
const restaurado = ses.checked;
for (let n = 0; n < 3; n++) { if (ses.queue[ses.i].options && !ses.checked) { ses.selected = 0; gradeIfNeeded(); } next(); }

console.log("puntuaciones antes de retroceder:", antes);
console.log("al retroceder recupera la respuesta:", restaurado);
console.log("puntuaciones tras ir y volver:", grades, grades === antes ? "(sin duplicar)" : "(¡DUPLICA!)");
console.log("atrás en la primera tarjeta:", (goTo(0), back()));
