# English — inglés desde cero, sin conexión

Curso de inglés en español para empezar de nada. 14 unidades, 273 palabras y sonidos,
repetición espaciada y audio con la voz del propio dispositivo. Es una PWA: se instala
en el móvil y funciona sin datos.

**En vivo:** https://cristinafq.github.io/ingles/

## Instalarlo en Android

Abre la URL en **Chrome**. Suele salir solo el aviso de *Instalar aplicación*; si no,
menú de los tres puntos → **Instalar aplicación**. Ábrela una vez con conexión: ahí es
cuando se descarga todo. Después funciona en modo avión.

Queda como una app de verdad: icono propio, sin barra de navegador, y el **botón atrás
del sistema navega por dentro** — una tarjeta atrás dentro de una lección, y desde el
menú principal sale de la app.

Para el audio: Ajustes → Accesibilidad → **Salida de texto a voz** → motor de Google →
engranaje → Instalar datos de voz → English. Sin eso, la app esconde los botones de
altavoz y no genera ejercicios de escucha.

## En iPhone

Igual pero en **Safari** (en iOS solo Safari instala webs como app) → Compartir →
Añadir a pantalla de inicio. Las voces van en Ajustes → Accesibilidad → Contenido
leído → Voces.

## Moverse por la app

Dentro de una lección, **←** vuelve a la tarjeta anterior y **Menú** sale al índice.
Al retroceder ves lo que contestaste y no se vuelve a puntuar. Con teclado: flecha
izquierda atrás, Enter comprueba o avanza, teclas 1-4 eligen opción.

## Tocar el contenido

Todo vive en `content/course.js`. El motor (`app.js`, `exercises.js`, `store.js`) no
hay que tocarlo para añadir material.

```js
{ "w": "to know", "ph": "tu nóu", "es": "saber", "silent": [3], "tip": "Opcional" }
```

`silent` marca las letras que no se pronuncian: un número (las últimas) o una lista de
posiciones contando desde cero, espacios incluidos.

Añade items **al final** y **no reordenes**: el progreso guardado usa el índice.
Después de cualquier cambio: `node test.mjs` y `node test-nav.mjs`.

## Publicar cambios

```sh
git add -A && git commit -m "qué cambia" && git push
```

**Sube `VERSION` en `sw.js` antes de subir.** Si no, los dispositivos siguen sirviendo
la copia cacheada. Va por `ingles-v2`.
