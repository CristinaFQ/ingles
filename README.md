# English — inglés desde cero, sin conexión

Curso de inglés en español para empezar de nada. 14 unidades, 273 palabras y sonidos,
repetición espaciada y audio con la voz del dispositivo. Es una PWA: se instala en el
móvil y funciona en modo avión.

**En vivo:** https://cristinafq.github.io/ingles/

## Instalarlo en el iPhone

Abre la URL **en Safari** (en iOS solo Safari instala webs como app) → Compartir →
Añadir a pantalla de inicio. Ábrela una vez con conexión: ahí se descarga todo.
Después funciona sin datos.

Para el audio, descarga la voz inglesa una vez en Ajustes → Accesibilidad →
Contenido leído → Voces → Inglés. Si no está, la app esconde los botones de altavoz
y no genera ejercicios de escucha.

## Tocar el contenido

Todo vive en `content/course.js`. El motor (`app.js`, `exercises.js`, `store.js`)
no hay que tocarlo para añadir material.

```js
{ "w": "to know", "ph": "tu nóu", "es": "saber", "silent": [3], "tip": "Opcional" }
```

`silent` marca las letras que no se pronuncian: un número (las últimas) o una lista de
posiciones contando desde cero, espacios incluidos.

Añade items **al final** y **no reordenes**: el progreso guardado usa el índice.
Después de cualquier cambio, `node test.mjs`.

## Publicar cambios

```sh
git add -A && git commit -m "qué cambia" && git push
```

**Sube `VERSION` en `sw.js` antes de subir.** Si no, los móviles siguen sirviendo la
copia cacheada. Va por `ingles-v1`.
