/* audio.js — pronunciación con la voz del propio dispositivo.
   No descarga nada: usa speechSynthesis. En iOS hay que instalar la voz una vez
   (Ajustes → Accesibilidad → Contenido leído → Voces); después funciona en avión.
   Si no hay voz del idioma, available() da false y la app esconde todo lo de audio. */

let LANG = "";
let voice = null;
let warmed = false;

const pickVoice = () => {
  if (!("speechSynthesis" in window) || !LANG) return null;
  const prefix = LANG.split("-")[0].toLowerCase();
  const all = speechSynthesis.getVoices() || [];
  return all.find(v => v.lang.toLowerCase() === LANG.toLowerCase())
      || all.find(v => v.lang.toLowerCase().startsWith(prefix))
      || null;
};

export function init(lang, onReady) {
  LANG = lang || "";
  if (!("speechSynthesis" in window) || !LANG) return;
  voice = pickVoice();
  // getVoices() suele venir vacío en la primera llamada: hay que esperar al evento.
  speechSynthesis.addEventListener("voiceschanged", () => {
    const found = pickVoice();
    if (found && found !== voice) { voice = found; onReady && onReady(); }
    else if (found && !warmed) { warmed = true; onReady && onReady(); }
  });
}

export const available = () => !!voice;

export function speak(text) {
  if (!text || !available()) return;
  try {
    speechSynthesis.cancel();               // corta lo anterior: si no, se encolan
    const u = new SpeechSynthesisUtterance(String(text));
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.85;                          // algo más lento que el habla normal
    speechSynthesis.speak(u);
  } catch (e) {
    console.warn("No se pudo reproducir:", e);
  }
}

/** Botón de altavoz. Devuelve "" si no hay voz, para no pintar un botón muerto. */
export function button(text, size = "") {
  if (!available()) return "";
  const t = String(text).replace(/"/g, "&quot;");
  return `<button class="say ${size}" data-say="${t}" aria-label="Escuchar">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/>
      <path d="M16.5 8.5a5 5 0 010 7" fill="none" stroke-width="1.8"/>
      <path d="M19 6a8.5 8.5 0 010 12" fill="none" stroke-width="1.8"/></svg></button>`;
}
