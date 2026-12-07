# Guía para agentes (Codex)

PlayHour es una PWA para niñas y niños de 3 a 9 años, hecha con TypeScript sin frameworks, Vite, Canvas 2D y vite-plugin-pwa. Lee primero el [README](README.md).

## Comandos

```bash
npm install
npm run dev        # http://localhost:5390
npm run typecheck  # tsc --noEmit
npm test           # Vitest, lógica en src/core/core.test.ts
npm run build      # tipos + dist/ con service worker
npm run preview    # http://localhost:4390
npm run e2e        # con preview corriendo; Chrome en 4 tamaños de pantalla, capturas en e2e-shots/
npm run e2e:mypic  # con preview corriendo; Colorea tu dibujo: foto, líneas, guardar, bote, zoom y pegar
npm run e2e:syl    # con preview corriendo; Sílabas → Familias: leer, contra Robi y completar la palabra
npm run e2e:move   # con preview corriendo; aviso de mudanza en la dirección vieja y llegada con el progreso (NEW_URL=canal de vista previa)
npm run deploy     # pruebas, build y publicación en Firebase Hosting (firebase-tools con sesión iniciada)
npm run deploy:preview  # canal de vista previa "prueba" que vence en 7 días
```

Antes de dar un cambio por terminado: `npm run typecheck`, `npm test` y `npm run build` deben pasar. Si tocaste pantallas, corre también `npm run e2e` (y `npm run e2e:mypic` si tocaste Colorear, Padres o Mis dibujos; `npm run e2e:syl` si tocaste Sílabas); debe terminar con "No console errors or problems".

## Dónde está cada cosa

- `src/core/`: lógica sin interfaz (operaciones, gato, adivinanzas, letras, ábaco, laberinto, sudoku, crucigrama, idiomas, voz, ajustes, progreso). Aquí van las pruebas.
- `src/content/`: dibujos (`characters.ts`, `extra.ts`), vocabulario ES/EN, secciones de palabras con dibujo (`wordbank.ts`) y preguntas para padres (`parentquiz.ts`).
- `src/render/`: canvas de 1200×900; el dibujo vive en una caja de 0–100.
- `src/ui/screens/`: una pantalla por archivo. Se registran en `src/ui/app.ts` y en `ScreenName` (`src/ui/context.ts`).
- `src/ui/pwa.ts`: tarjeta para instalar la app (Inicio), aviso de mudanza en la dirección vieja de GitHub Pages y barra "Hay una versión nueva" (el service worker usa `registerType: 'prompt'`). La llegada con `#traer=…` se importa en `src/main.ts` antes de crear la app.
- `src/core/rest.ts` y `src/ui/restbreak.ts`: descansos para los ojos y límite de juego, con planes "sin supervisión" y "con supervisión". Una pantalla con ronda cronometrada debe devolver `busy()` mientras corre, para que el descanso espere.
- `src/ui/fullscreen.ts`: pantalla completa.
- `src/core/shapes.ts` + `src/ui/screens/build.ts`: Construye con figuras. Cada figura puede llevar `dots` (su dibujo en Unir puntos) para el botón "Ahora únelo con puntos".
- `src/content/world.ts` (continentes y países) + `src/core/geo.ts` + `src/ui/screens/globe.ts`: Países del mundo.
- Para la escuela: `src/content/stories.ts` + `src/ui/screens/stories.ts` (Cuentos), `src/core/syllables.ts` (Sílabas), `src/core/sylfamily.ts` + `src/ui/screens/sylfamily.ts` (modo Familias de Sílabas: familias, "Las difíciles", palabras con dibujo `PRACTICE_WORDS` y el ritmo de Robi `robiPace`; lo practicado se guarda en `pym-syl-families`), `src/core/tables.ts` (Tablas, repaso espaciado guardado en `pym-tables`), `src/core/problems.ts` (Problemas). Cuentos y Sílabas usan el idioma principal de la voz (`primaryLang`), porque son lectura.
- `src/core/flood.ts`: bote de pintura y la máscara de "colorear dentro" (todo lo cerrado por líneas).
- Colorea tu dibujo: `src/core/photo.ts` (foto a líneas comparando cada punto con el papel que lo rodea; `LINE_LEVELS`), `src/core/mypics.ts` (`picStore`, guardado en IndexedDB `playhour-pics`; las pantallas usan sólo `picStore` para poder cambiarlo por una nube con cuentas), `src/ui/mypic.ts` (tablero 1200×900, tinta y los botones `newPicButtons`, que usan Padres y la tarjeta **+ Agregar mi dibujo** de la galería), `src/ui/screens/mypic.ts` (pantalla "Nuevo dibujo", se abre desde Padres o la galería y regresa a `ctx.state.newPicFrom`). En `color.ts`, `ctx.state.colorPic` colorea una imagen en vez de `colorKey`; cualquier entrada a Colorear con un dibujo de la app debe poner `colorPic = null`. El zoom de dos dedos vive en `color.ts` (`.zoomer`).
- Navegación (`src/ui/app.ts`): la barra superior tiene la flecha **Atrás** siempre en el mismo lugar, el título de la pantalla, Ayuda, Voz y el menú **Más** (Inicio, Dibujos, idioma y Padres con pulsación larga). La flecha y el botón atrás del celular usan la misma función: primero `screen.back()` (un paso dentro del juego; devuelve `false` si ya no hay pasos) y luego `backTarget`. No pongas botones "Salir" dentro de las pantallas.
- El título de la barra se toma del `h2` de `.ghead` (texto principal y `small`); ese `h2` no se muestra en la pantalla. Si una pantalla no tiene `.ghead`, agrega su título en `TITLES` de `app.ts`.
- `src/ui/screens/gamekit.ts`: `progressDots`, `shake`, `levelPicker` y `levelUpButton` (niveles Fácil/Normal/Reto/Experto guardados en `settings.levels`; los rangos viven en `PROBLEM_MAX`, `MATH_RANGE`, `MAZE_SIZES`, `SUDOKU_BLANKS`, `CROSSWORD_CFG`, `LETTER_OPTIONS`, `SYL_RANGE` y `SYL_DISTRACTORS`).
- `src/ui/screens/games.ts`: `GAMES` (pantalla, tipo `cat`, nombre, ícono y `help()` por edad) y `GAME_CATS`. Un juego nuevo se agrega ahí; su tipo le da el color (`.cat-read`, `.cat-num`, `.cat-art`, `.cat-think`). Padres muestra su `help()`. `openGame` guarda el último juego (`pym-last-game`) para "Seguir jugando" en Inicio.
- `src/styles.css`: todos los estilos. Se adaptan con consultas de contenedor (`@container app`): vertical, ancho máximo de 600 px y 440 px, y alto máximo de 480 px.

## Reglas del proyecto

- Los textos que ve el usuario van en español. Las palabras que se practican van en español o inglés según `settings.lang` (usa `pickText`, `spellLang` y `ctx.sayPair`).
- Sólo personajes originales. No uses personajes, nombres ni arte con licencia.
- Todo se adapta a la edad (`settings.age`: `'3-4' | '5-6' | '7-9'`). Los niños de 3–4 años no leen: usa voz, dibujos y pocas opciones.
- Sin cuentas, anuncios ni envío de datos. Todo se guarda en `localStorage`, siempre con `readJSON`/`writeJSON` de `src/core/storage.ts`; si agregas un dato del niño, ponlo en `DATA_KEYS` para que entre en la copia de seguridad y, más adelante, en la sincronización.
- Los botones deben ser grandes y fáciles de tocar. Revisa celular, tableta y laptop.
- Usa el constructor DOM `h()` de `src/ui/dom.ts`, no innerHTML con datos.
- Al colorear, los rellenos blancos de `details` no tapan la pintura (las líneas se ponen encima como tinta). Aun así, en modo línea evita rellenos de color.
- Un dibujo nuevo necesita: contorno, cantidad de puntos por edad, `details`, vocabulario y su clave en `CharKey` y `CHARACTER_ORDER`. Las pruebas revisan la separación de los puntos.
- Anota los cambios visibles en `CHANGELOG.md` y actualiza el `README.md` si cambia lo que incluye la app.
- El código está en GitHub (rama `main`). La app vive en Firebase Hosting (proyecto `playhour-app`, https://playhour-app.web.app; `firebase.json` tiene la caché y las cabeceras de seguridad, incluida la CSP: si agregas algo que cargue de otro dominio, agrégalo ahí). Cada push a `main` publica en Firebase con `.github/workflows/deploy.yml` (necesita el secreto `FIREBASE_SERVICE_ACCOUNT_PLAYHOUR_APP`) y cada pull request tiene su vista previa. GitHub Pages sigue publicando la misma app sólo para el aviso de mudanza (`src/core/move.ts`, `renderMoved` en `src/ui/pwa.ts`).
- **Al terminar cada petición, pregunta siempre al usuario si desea subir los cambios** (commit y push a `main`, que los publica en la página). No hagas commits ni push sin que el usuario lo confirme en esa petición.
