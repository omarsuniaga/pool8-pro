# HANDOFF · Pool 8 Pro · Entrenador

Documento de traspaso para cualquier persona o agente que continúe el proyecto.
Estado a **7 de diciembre de 2026**, commit `c91c81c` en `main` (fase 1 terminada).
Léelo completo antes de tocar código.

---

## 1. Qué es

Simulador y entrenador de billar (bola 8), inspirado en *8 Ball Pool* de Miniclip, hecho para que su
dueño, **Omar Suniaga** (violinista y desarrollador en Punta Cana), mejore sus jugadas.
No es un clon: es un **entrenador** que tiene:

- física real y determinista,
- solucionador de "tiro perfecto",
- ejercicios y análisis de errores,
- modo contra la PC con niveles imperfectos.

- **Idioma:** toda la interfaz y toda comunicación con Omar va **en español**.
- **Plataforma principal:** su teléfono (PWA instalada), sobre todo en **horizontal**. El vertical también debe funcionar (la mesa se gira).
- **Producción:** https://pool8-pro.netlify.app. Netlify despliega solo con cada `push` a `main` del repo `omarsuniaga/pool8-pro`.
- **Seguridad (pedido explícito de Omar):** *"cuidado con las vulnerabilidades de nuestras cuentas"*.
  - Nunca subas tokens, claves ni `.env`; el `.gitignore` ya los excluye.
  - No uses `--force` al hacer push.
  - No añadas dependencias externas ni CDNs: la app es 100 % autocontenida y funciona sin conexión.

---

## 2. Cómo trabajar con el repo

```
src/engine.js        Motor físico + reglas + solucionador (función ENGINE() que devuelve la API)
src/ui.html          Toda la interfaz (HTML + CSS + JS). Contiene los marcadores /*ENGINE*/ y /*PHASE1*/
src/phase1.js        Módulo de la fase 1 (se inserta en /*PHASE1*/)
build.py             Genera index.html = ui.html con los marcadores sustituidos
index.html           ARCHIVO GENERADO. Es lo que sirve Netlify. Nunca lo edites a mano
sw.js                Service worker. const V='pool8-v12' → súbelo (v13, v14…) en CADA versión publicada
manifest.webmanifest, icons/   PWA (fullscreen, iconos 192/512/maskable/apple-touch)
netlify.toml         publish="." + cabeceras (sin paso de build en Netlify: se sube index.html ya generado)
vercel.json          Alternativa, no se usa
tests/engine.test.js Pruebas del motor (node puro, sin dependencias)
.github/workflows/tests.yml   CI: ejecuta las pruebas y comprueba que index.html está al día con build.py
```

**Flujo obligatorio en cada cambio:**

1. Edita `src/…`.
2. Ejecuta `python3 build.py`.
3. Comprueba la sintaxis: extrae el último `<script>` de `index.html` a un archivo y ejecuta `node --check`.
4. Ejecuta `node tests/engine.test.js` (deben pasar todas; ahora son 16).
5. Prueba en navegador. Se usó Playwright sin pantalla a 858×396 con `has_touch=True` y `device_scale_factor=2`, que imita a un teléfono en horizontal.
   - Todo el JS de la interfaz vive dentro de un bloque `{ … }`, así que las variables **no** son globales.
   - Para inspeccionarlas en pruebas, crea una copia temporal de `index.html` con `window.__ev=s=>eval(s);` justo antes de `const RN=['inferior'`.
   - Después usa `page.evaluate('c=>window.__ev("("+c+")()")', "()=>st.bs.length")`.
6. Sube `V` en `sw.js`.
7. Haz el commit y el `git push origin main` (Netlify publica en ~1 min). Los commits van firmados como Omar:
   `git -c user.name="Omar Suniaga" -c user.email="omarsuniaga@users.noreply.github.com" commit …`
8. Si Omar no ve el cambio en el teléfono, que cierre y vuelva a abrir la app: el service worker usa la red primero para la navegación.

---

## 3. Arquitectura del motor (`src/engine.js`)

Unidades: metros, segundos, rad.

- **Mesa:** `W=2.54`, `H=1.27`.
- **Bolas:** radio `R=0.028575`.
- **Paso fijo:** `HS=0.001` s (determinista bit a bit; hay una prueba para ello).

**Bola** = `{n, x, y, vx, vy, wx, wy, wz, in, m, sl}`

- `n`: 0 es la blanca, 1–7 lisas, 8 la negra, 9–15 rayadas.
- `w*`: velocidad angular.
- `in`: embocada.
- `m`: en movimiento.
- `sl`: deslizando.

**Física**

- **Fricción:** deslizamiento `μs` → rodadura `μr`; el giro vertical decae con `SPD`.
- **Bola–bola** (`collide`): elástica con `EB=0.94`. Rebobina al tiempo exacto de impacto para no solaparse.
  El throw depende de la velocidad: `μ = MUB·(0.00995 + 0.108·e^(−1.088·v))` (modelo de Alciatore).
- **Banda** (`cushion`): contacto elevado (`sinθ=0.27`, estilo Han 2005), restitución `ER` e impulso de fricción 3D, así que el efecto lateral cambia el rebote.
- **Taco** (`strike`):
  - giro `ω = (5/2R²)·(r × J)`; el efecto lateral está corregido y hay una prueba de que el derecho abre el rebote a la derecha.
  - elevación → massé o swerve.
  - squirt `SQ` (desviación de la blanca con efecto).
- **Troneras:**
  - `PK` son las posiciones físicas y `PAIM` los puntos de puntería.
  - En las "bocas" se desactivan las bandas.
  - Radio de captura 0.085.
  - **No hay rebote en las mandíbulas** (pendiente, sección 6).

**Funciones**

- `simulate(bs, sh, tr)` → `{bs, ev, tr}` simula hasta que todo se para.
- `newEv()` → `{first, pots[], rails, railAfter, br{}, pk{n:k}}`:
  - `first`: la primera bola tocada.
  - `pk`: en qué tronera entró cada bola.
- `step(bs, ev)` avanza un fotograma de simulación y devuelve `true` si algo se mueve.

**Reglas**

- `legalSet(bs, group)` devuelve las bolas legales. Con la mesa abierta son todas menos la 8; cuando tu grupo se acaba, solo `[8]`.
- `judge(legal, group, isBreak, {ev})` → `{foul, why, win, lose, group, cont, scratch, eightBreak}`.
  - El grupo se asigna con la primera bola legal embocada después del saque.
  - Todo es bola 8; **no existe bola 9**.

**Solucionador**

- `cands()` genera candidatos con el método de la bola fantasma. Pueden ser directos o con 1 banda (`banks`).
  - `ease = cos²(corte)/(1+0.5·dist_blanca)/(1+0.4·dist_tronera)·(0.35 si es banda)`.
- `solve(bs, st, prog)`:
  1. Toma los 36 mejores candidatos.
  2. Para cada uno prueba una rejilla de 7 potencias × 5 efectos verticales, y luego efecto lateral en los 3 mejores.
  3. Puntúa la facilidad del siguiente tiro (`nextInfo` / `posScore`).
  4. Prueba la robustez (±0,0035 rad).
  5. Si nada funciona, recurre a una defensa básica (tocar la bola legal más cercana sin falta).
- `st` admite `targets`, `pocket`, `bankOnly`, `drill`, `inHand` e `isBreak` (`solveBreak`).
- El plan devuelto lleva `{shot, meta:{n, k, cut, bank}, next, cueEnd, pots, pos, …}`.
- Se ejecuta en un **Web Worker** creado con `ENGINE.toString()` + `WMAIN` (no hay archivos aparte).
- **Exporta:** `setPhys, PK, mkC, W, H, R, PAIM, spd, clone, mk, rack, strike, step, simulate, newEv, legalSet, judge, cands, nextInfo, solve, clearPath, posScore, isSolid, isStripe`.

---

## 4. Arquitectura de la interfaz (`src/ui.html` + `src/phase1.js`)

**Estado global** (dentro del bloque)

- `st` = `{bs, group, isBreak, inHand, streak, shots, over, ver, call, turn, gMe, gCpu, potOrder, potMe, potCpu}`.
  - `ver` se incrementa al cambiar la mesa; invalida guías y planes cacheados.
- `mode` ∈ `game`, `vs`, `aim`, `pos`, `bank`, `spin`, `lab`, `edit`, `free`.
- `ctl` = `{aim, p, s, b, e}`: ángulo, potencia (0–1), efecto lateral, efecto vertical y elevación.
  Después de cada tiro, `s`, `b` y `e` vuelven a 0 (pedido de Omar).
- `anim` es el tiro en curso, con campos `{sh, bs, ev, si, legal, wasBreak, plan, tr, k, auto, cut, call, replay?, slow?}`.
- `drill` es el ejercicio activo; `vs` es el estado contra la PC.
- `lastShot` = `{pre, sh, post}` es el último tiro, para la repetición y el análisis.

**Flujo de un tiro**

1. `shoot(sh, plan)` guarda `lastShot`, la tronera cantada y la animación.
2. `loop()` avanza `17·spdMul·(anim.slow||1)` pasos por fotograma.
3. `finish()` reparte según el modo:
   - `replay` restaura el estado sin juzgar el tiro;
   - `free` → `finishFree`;
   - `vs` → `finishVs`;
   - los ejercicios → `finishDrill`;
   - la partida normal se juzga en la propia `finish`.

**Renderizado**

- Canvas2D con la mesa prerenderizada (`buildTable`: madera, paño con ruido, diamantes, troneras metálicas).
- Bolas sombreadas por píxel con orientación por cuaternión (`ballImg`/`drawBall`) y taco cilíndrico (`drawCue`).
- En vertical se gira la vista con `S()` y `toPhys()`.
- **Guías:**
  - `drawGuide` / `traceGuide` muestran los rebotes con los números de diamante.
  - `realTrace` da la trayectoria real simulada.
  - `ballPath` usa un color por bola; las rayadas van con su color + blanco.

**Controles** (copian 8 Ball Pool)

- Zonas de pulgar a la izquierda y a la derecha con rotación acumulativa.
- Tocar una bola apunta a ella y prepara su tiro con el asistente.
- Barra de potencia: desde donde presionas hasta casi el borde va de 0 a 100 %. Al soltar se tira; si vuelves por encima del punto inicial, se cancela.
- Botones ±1° y ±0,1°.
- Panel de efecto con ventana flotante transparente que muestra la trayectoria.

**Sonido:** síntesis con Web Audio (choque de bolas, banda, tronera, taco). No usa archivos.

**Otros elementos**

- Tacos (`CUES`): 5 tacos con Fuerza / Puntería / Giro / Tiempo, que afectan a `maxv`, al giro y al reloj.
- Paños (`PRESETS`): `torneo`, `estandar`, `viejo`, `arcade` (por defecto, calibrado con 8BP) y `calib`.
  - `calib` lo genera el calibrador `startLab` / `runCalib`, que resuelve `er` y `mur` con dos tiros.
  - Prueba de referencia de Omar: 100 % de potencia → 4 bandas → se para en el centro.

**Contra la PC**

- `LEVELS`: Principiante, Aficionado, Intermedio, Avanzado, Pro y Adaptativo (Elo, K=32).
- Cada nivel tiene ruido gaussiano de puntería y de fuerza, más una probabilidad de fallo "salvaje" (`wild`).
- Modo de pensamiento (`think`): `easy` (`easyPlan`), `pot` o `pos` (`solve` silencioso).
- `cpuTurn()` está oculto: no aparece "la PC está pensando".
- Marcador estilo 8BP (`renderSb`): avatares con anillo de tiempo (`tickTurn`), bolas embocadas brillantes y pendientes oscuras, y "?" hasta que se decide el grupo.
- Tubo de bolas (`drawTube`) en el orden en que se embocaron.

**Claves de `localStorage`** (todas empiezan por `pool8`, se leen con `store.get/set`):

| Clave | Contenido |
|---|---|
| `pool8assist` | asistente activado |
| `pool8bank` | posiciones guardadas |
| `pool8calib` | paño calibrado |
| `pool8clock` | reloj activado |
| `pool8cueid` | taco elegido |
| `pool8dpr` | límite de calidad gráfica |
| `pool8elo` | Elo de Omar |
| `pool8felt` | color del paño |
| `pool8guide` | tipo de guía |
| `pool8mute` | sonido silenciado |
| `pool8obs` | observaciones |
| `pool8opp` | `cpu` o `human` |
| `pool8phys` | paño elegido |
| `pool8sens` | sensibilidad |
| `pool8stats` | estadísticas |
| `pool8tt` | segundos por turno |
| `pool8tut` | tutorial visto |
| `pool8vslv` | nivel de la PC |

Si añades claves, que empiecen por `pool8`: la copia de seguridad copia todas las que empiezan así.

---

## 5. Hecho

**Antes de la fase 1**

- Física real y calibración.
- Tiro perfecto y jugada perfecta desde el saque, paso a paso.
- Ejercicios (puntería, posición, bandas, efectos) con calificación.
- Teoría de efectos.
- Estadísticas.
- Guías con diamantes.
- Controles 8BP, tacos, 3D, sonido y PWA instalable.
- Modo contra la PC completo con niveles, Elo, temporizador, marcador y tubo.

**Fase 1** (`src/phase1.js` + enganches en `ui.html`, commit `c91c81c`)

1. **Repetición a cámara lenta:**
   - Usa `replay()` y el botón "Repetir"; va al 25 %.
   - Vuelve a simular `lastShot.pre` con `lastShot.sh` (es posible porque el motor es determinista).
   - `stopAuto()` cancela una repetición en curso.
2. **Análisis del error** (`analyzeMiss(lastShot, ev)`):
   - Averigua a qué tronera iba la bola objetivo (la de menor desviación angular).
   - Calcula la corrección exacta de puntería en grados con búsqueda por secante sobre `aim`, simulando, y dice el lado y si era más grueso o más fino.
   - Mide el throw (línea de centros comparada con la salida real) y la falta de fuerza (cm que faltaron hasta la tronera).
   - Explica el scratch.
   - Se muestra en partida, contra la PC (solo en los tiros de Omar), en ejercicios y en práctica libre.
3. **Editor y banco de posiciones:**
   - Modos `edit` y `free`.
   - Paleta de bolas, arrastrar, quitar arrastrando fuera de la mesa, rack completo y vaciar.
   - Guardar con nombre (máximo 60 posiciones) y practicar con "Volver a la posición".
4. **Cantar la tronera de la 8:**
   - `needCall()`, `st.call` y `callRule()`. Si la 8 entra en otra tronera, se pierde.
   - El asistente (`applyPlan`) y la PC cantan automáticamente.
5. **2 jugadores** en el mismo teléfono: `vs.opp='human'`, sin Elo, con temporizador para los dos.
6. **Tutorial** de 5 pasos la primera vez, y "Ver tutorial" en el menú.
7. **Copia de seguridad:**
   - Exportar e importar como JSON todas las claves `pool8*`.
   - Al importar se valida: clave con `/^pool8[a-z0-9]*$/i`, valor de texto con JSON válido y menor de 200 KB.
8. **Calidad automática** (`perfSample`): si durante la animación el fotograma medio supera 26 ms, baja `dprCap` 0,5 y lo guarda.
9. **Pruebas automáticas y CI.**

---

## 6. Lo que falta (fase 2 y siguientes)

Prioridad sugerida en este orden. Cada punto incluye qué hacer, dónde y cómo comprobarlo.

### 6.1 Modo bola 9 · prioridad alta

**Reglas:**

- 9 bolas del 1 al 9.
- Rack en rombo con la 1 delante y la 9 en el centro.
- Siempre hay que tocar primero la bola de número más bajo que quede en la mesa.
- Cualquier bola que entre en un tiro legal sirve para seguir.
- Gana quien emboca la 9 legalmente (también en el saque o en combinación).
- Cualquier falta da bola en mano.
- No hay grupos ni hay que cantar.

**Dónde:**

- En `engine.js` añade `rack9(seed)`, y en `legalSet`/`judge` un parámetro `game:'8'|'9'`. Hazlo sin romper la firma actual, por ejemplo con `judge(legal, group, isBreak, res, opts)`.
- En el solucionador, `legal = [mínima]`, pero las bolas a embocar pueden ser cualquiera. Prioriza combinaciones hacia la 9 (enlaza con 6.4). En la versión simple, solo directos a la bola más baja.
- En la interfaz: un selector "Bola 8 / Bola 9" en Partida y en Contra la PC, y un marcador sin grupos que muestre la próxima bola.
- Las bolas 10–15 no aparecen; `isSolid`/`isStripe` dan igual en este modo.

**Comprobar:** pruebas nuevas en `tests/` para tocar primero una bola que no es la más baja (falta), embocar la 9 de rebote (victoria) y la 9 en el saque.

### 6.2 Rebote en las mandíbulas de las troneras · prioridad media

**Ahora:** dentro de la boca se desactivan las bandas y la bola entra si pasa por el radio de captura (0.085). En la realidad, las bolas que entran con mucho ángulo o muy rápido golpean las mandíbulas y escupen.

**Propuesta** (en `step`, zona de tronera):

- Modela cada mandíbula como un segmento o arco (puntas de la banda) con la misma física de `cushion`.
- Aplica captura solo si la bola cruza la línea interna del cajón.
- Las de esquina y las centrales tienen geometría distinta: las centrales son más permisivas al ángulo recto, las de esquina castigan los tiros paralelos a la banda.

**Comprobar:**

- La bola recta a la tronera entra.
- Una bola rápida rozando la mandíbula escupe.
- La prueba de calibración (4 bandas, se para en el centro) y la de "solver limpia rack 5" siguen pasando. Si el solucionador empeora, añade margen de tolerancia en `cands`.

**Riesgo:** cambia la sensación respecto a 8BP, que es bastante permisivo. Haz que se pueda desactivar con el paño `arcade`.

### 6.3 Transferencia de efecto entre bolas · prioridad media

**Ahora:** en `collide`, el throw se aplica con el modelo de fricción, pero la bola objetivo recibe muy poco giro.

**Falta:**

- Transferir el giro lateral a la bola objetivo (throw inducido por efecto, en sentido contrario).
- Transferir una parte del giro vertical (una fracción pequeña, alrededor de 5–10 %, por fricción en el contacto).

**Dónde:** en `collide(a, c)`, el impulso tangencial ya existe; reparte el cambio de ω entre las dos bolas conservando el momento angular respecto al punto de contacto.

**Comprobar:** pruebas en las que, con efecto izquierdo, la objetivo sale con giro de signo opuesto, y el throw por efecto sea de unos 1–3° a velocidad media.

### 6.4 PC más inteligente · prioridad alta

Todo en `engine.js` (solucionador) + `cpuTurn` en `ui.html`.

1. **Combinaciones:** candidatos en los que la blanca golpea a A y A golpea a B hacia la tronera.
   - Con `mkC` en cadena: fantasma de B → dirección que debe llevar A → fantasma de A.
   - `ease` multiplicado por ~0,3.
   - Solo si A es legal (en bola 9, A debe ser la más baja).
2. **Tiros de banda a la blanca (kick):** cuando no hay camino directo a ninguna bola legal.
   - Refleja el fantasma en cada banda (método espejo) y comprueba el camino libre.
   - Para no cometer falta, el éxito mínimo es tocar la legal primero.
3. **Defensas reales** (niveles Avanzado y Pro):
   - Si el mejor tiro tiene probabilidad baja (puntuación < umbral o robustez 0), genera tiros que toquen la legal sin falta.
   - Elige el que **minimice el mejor `ease` del rival** con su grupo (usa `nextInfo` con el grupo del rival).
   - Hoy la "defensa" solo evita la falta.
4. **Personalidad:** perfiles con pesos distintos en la puntuación.
   - "Agresivo": prefiere embocar y potencia alta.
   - "Táctico": defiende más.
   - "Showman": bandas y efectos.
   - Se elige al crear la partida o al azar, y se muestra el nombre en el marcador.
5. **Aprendizaje propio:**
   - Pesos de evaluación (posición, distancia, robustez, riesgo de scratch) guardados en `localStorage` (por ejemplo `pool8brain`).
   - Se ajustan con autojuego en segundo plano (Web Worker) o con resultados reales: si un tipo de tiro falla más de lo previsto, se baja su peso.
   - Debe ser acotado, explicable y con botón para reiniciarlo.
   - No debe bloquear el hilo principal.

**Comprobar:**

- Prueba en la que la PC Pro, con la bola tapada, hace un kick legal en ≥ 70 % de los casos.
- Prueba en la que la defensa deja al rival con un `ease` menor que tirar a meter.
- Partidas de autojuego que terminen sin cuelgues.

### 6.5 Rutina diaria · prioridad media

Una sesión guiada de unos 15 minutos que combina los ejercicios existentes según las debilidades de Omar:

- toma `pool8stats` (aciertos por rango de corte, `recShot`) y los resultados de ejercicios;
- elige los 2 rangos peores y añade 1 de mantenimiento.

**Contenido:**

- 3 bloques: puntería, posición y efecto o bandas.
- Contador de racha de días (`pool8daily` con fechas).
- Resumen al final.
- Opcional: recordatorio por notificación de la PWA, solo si Omar lo pide.

**Dónde:** botón "Rutina de hoy" en el menú y en el panel Entrenador. Reutiliza `startDrill(type)` con un parámetro de cola.

### 6.6 Tiros con salto · prioridad baja, solo explicar o limitar

El motor es 2D (las bolas no despegan), así que un salto real implica:

- añadir altura z y velocidad vertical,
- rebote contra la pizarra,
- choques en el aire,
- un taco elevado de más de 30°.

Es un cambio grande y arriesgado para el determinismo y el rendimiento.

**Propuesta mínima:** en la sección de teoría de efectos, explicar el salto (ángulo, potencia, reglas) y que el simulador no lo reproduce. Bloquear en la interfaz una elevación mayor del máximo actual del massé.

**Si se hace de verdad:** hazlo en una rama separada, con pruebas de determinismo y la prueba de calibración intactas.

### 6.7 Pendientes menores y deuda técnica

- **Mejoras para Omar:**
  - Exportar una repetición como vídeo o GIF.
  - Compartir una posición del banco como enlace (codificada en `location.hash`).
  - Editor: rotar la mesa en vertical, y que al soltar una bola sobre otra la desplace de forma más clara.
  - Análisis del error: que los grados se dibujen sobre la mesa (línea de puntería correcta en verde), no solo en texto.
- **Pruebas:** no hay pruebas de interfaz en CI. Se puede añadir Playwright en GitHub Actions con la copia `__ev` descrita en la sección 2.
- **Rendimiento:** con 15 bolas, `solve` tarda ~1–3 s en teléfonos medios. Ya va en Worker; si añades combinaciones o kicks, poda más (máx. 36 candidatos) o reduce la rejilla.
- **Tamaño:** `index.html` ronda las 1500 líneas. Si crece mucho, divide `ui.html` en más módulos con el mismo sistema de marcadores de `build.py`. No introduzcas bundlers.
- **Accesibilidad:** los botones tienen `aria-label`; mantener objetivos táctiles de ≥ 38 px.

---

## 7. Criterios generales de aceptación

Antes de dar algo por terminado:

1. `node tests/engine.test.js` pasa por completo, y las pruebas nuevas cubren la función nueva.
2. `python3 build.py` deja `index.html` igual al del commit (la CI lo verifica).
3. No hay errores en consola en horizontal (858×396) ni en vertical (396×858).
4. La prueba de calibración del paño `arcade` sigue: 100 % → 4 bandas → se para cerca del centro.
5. Todo el texto nuevo está en español y es claro para un jugador, sin jerga de programación.
6. Has subido `V` en `sw.js`, hecho push a `main` y comprobado que Netlify publicó.
7. Has informado a Omar en español, con un resumen corto de qué cambió y cómo probarlo en el teléfono.


## 8. Cola persistente de desarrollo autónomo

Cadencia prevista: cada dos horas. Esta cola complementa las especificaciones anteriores. Consultar la rama activa y los PR antes de escribir. No publicar ni fusionar a main sin aprobación de Omar; el criterio 7.6 queda reservado para la publicación autorizada.

| ID | Referencia | Tarea | Estado |
|---|---|---|---|
| P2-01 | 6.1 | Validar bola 9 en móvil y solver | EN VALIDACIÓN |
| PWA-01 | 9 | Caché aislada, respuestas válidas y fallback offline | PENDIENTE |
| PWA-02 | 9 | Instalación asistida Android/iOS | PENDIENTE |
| PWA-03 | 9 | Actualización controlada sin interrumpir partidas | PENDIENTE |
| PWA-04 | 9 | Versión visible | PENDIENTE |
| PWA-05 | 9 | Indicador offline | PENDIENTE |
| PWA-06 | 9 | Iconos y capturas verificadas | PENDIENTE |
| PWA-07 | 9 | Persistencia y respaldo | PENDIENTE |
| PWA-08 | 9 | Pruebas PWA Playwright | PENDIENTE |
| PWA-09 | 9 | Rendimiento y accesibilidad | PENDIENTE |
| PWA-10 | 9 | Accesos directos | PENDIENTE |
| CUE-01 | 10 | Arquitectura modular y compatibilidad con taco actual | ASUMIDA-COLAB |
| CUE-02 | 10 | Catálogo de materiales y componentes con unidades | PENDIENTE |
| CUE-03 | 10 | Editor paramétrico y representación gráfica | PENDIENTE |
| CUE-04 | 10 | Modelo físico de impacto y efectos calibrado | PENDIENTE |
| CUE-05 | 10 | Banco comparativo y pruebas reproducibles | PENDIENTE |
| CUE-06 | 10 | Guardar, importar y compartir diseños | PENDIENTE |
| P5-01 | 6.7 | Compartir posiciones por enlace | PENDIENTE |
| P4-01 | 6.5 | Detectar debilidades | PENDIENTE |
| P4-02 | 6.5 | Rachas | PENDIENTE |
| P4-03 | 6.7 | Corrección visual | PENDIENTE |
| P4-04 | 6.5 | Rutina diaria | PENDIENTE |
| P3-01 | 6.4 | Personalidades PC | PENDIENTE |
| P5-02 | 6.6 | Teoría de salto | PENDIENTE |
| P3-02 | 6.4 | Combinaciones | PENDIENTE |
| P3-03 | 6.4 | Kicks | PENDIENTE |
| P3-04 | 6.4 | Defensas | PENDIENTE |
| P4-05 | 6.5 | Ejercicios adaptativos | PENDIENTE |
| P5-03 | 6.7 | Editor | PENDIENTE |
| P5-04 | 6.7 | Exportar repeticiones | PENDIENTE |
| P5-05 | 6.7 | Playwright | PENDIENTE |
| P2-02 | 6.2 | Mandíbulas | PENDIENTE |
| P2-03 | 6.3 | Transferencia de efecto | PENDIENTE |
| P3-05 | 6.4 | Planificación múltiple | PENDIENTE |
| P3-06 | 6.4 | Autoaprendizaje | PENDIENTE |
| P5-06 | 6.7 | Rendimiento, modularidad y accesibilidad | PENDIENTE |
| P5-07 | 6.6 | Evaluar salto real | PENDIENTE |

### Protocolo de recuperación

- Una sola tarea ASUMIDA o EN VALIDACIÓN. Confirmar su estado en un commit antes de implementar.
- Reconciliar HANDOFF con Git, PR y CI al inicio; no asumir que una interrupción fue causada por tokens.
- Guardar incrementos pequeños con ID de tarea y checkpoint; comprobar SHA antes de escribir. Si hay otra sesión activa, no competir por la rama.
- TERMINADA exige pruebas y criterios verificables; si faltan pruebas, EN VALIDACIÓN. BLOQUEADA exige causa y acción necesaria; solo avanzar otra independiente si es seguro.
- Si quedan recursos tras cerrar una tarea, asumir la siguiente. Si se interrumpe, retomar la misma en la próxima sesión.

### Checkpoint inicial

- Tarea: P2-01. Rama: `feature/phase2-nine-ball`. PR: #1.
- Implementación previa: rack y reglas de bola 9, selector, marcador y solver básico. CI del commit `09732eef07895e4b8f184fe9d78fb5197212a0fd` aprobada; 29 pruebas del motor reportadas.
- Pendiente: comprobar estado actual, pruebas de solver bola 9 de extremo a extremo, interfaz horizontal y vertical, y corregir regresiones. No afirmar validación móvil sin evidencia.
- Próximo paso: revisar PR y ejecutar o habilitar pruebas reproducibles de interfaz; si el entorno no lo permite, documentar bloqueo y mantener la validación pendiente.

## 9. Consolidación PWA (aprobada por Omar)

Prioridad tras P2-01; adelantar infraestructura Playwright P5-05 como dependencia de validación de P2-01 y PWA-08, sin duplicar trabajo. Verificar instalación real Android/iOS/escritorio, manifest e iconos, contexto seguro, registro SW y offline tras primera carga; probar recarga offline, conservación de datos, actualización explícita en momento seguro, ambas orientaciones y consola. No prometer persistencia absoluta: ofrecer respaldo. Mantener motor local y sin dependencias de producción. PWA-01: limitar limpieza a cachés propias, no almacenar errores HTTP, esperar escrituras y usar fallback válido. PWA-03: coordinar worker en espera y UI antes de cambiar skipWaiting. PWA-02: instrucciones manuales cuando no exista beforeinstallprompt. PWA-10: comprobar rutas reales de shortcuts. No publicar sin aprobación.

## 10. Laboratorio de tacos

Solicitud de Omar: módulo independiente para diseñar tacos, estructuras físicas y materiales. Crear módulo fuente separado integrado por build.py sin dependencias de producción; preservar taco predeterminado y calibración existente. Separar geometría, materiales, masa/centro de masa, visualización y modelo de impacto. Componentes: suela, virola, flecha, unión, empuñadura, culata, contrapeso y protector. Unidades SI internamente, rangos y procedencia de parámetros; distinguir valores medidos de estimados. Editor paramétrico con perfiles y guardado local versionado; validar importaciones. Banco de pruebas con tiros idénticos y métricas de velocidad, efecto, desviación y repetibilidad; no atribuir ventajas por material sin calibración. Modelo incremental de impacto, masa efectiva, restitución, fricción y límites de deslizamiento; no confundir flexión con desviación ni prometer fidelidad experimental sin mediciones. Mantener motor 2D y determinismo; salto real fuera de alcance inicial. Prioridad después de consolidación PWA, sin interrumpir tarea asumida. No publicar sin aprobación.

### Asignación colaborativa CUE-01
ChatGPT, por solicitud directa de Omar. Rama independiente `feature/cue-lab` desde main; núcleo estructural puro, sin tocar motor ni UI inicialmente. P2-01 sigue en su rama. No asumir CUE-01 automáticamente mientras exista este trabajo; revisar PR y checkpoint.

Checkpoint CUE-01: núcleo `src/cue-lab.js` y `tests/cue-lab.test.js` en `feature/cue-lab`, commit `573815813ddd7dbd8cb6ad2cff00d607ef3ab8de`, PR #2. Pruebas estructurales ejecutadas con adaptador JS; falta Node/CI, integración build/UI y revisión cruzada. Mantener ASUMIDA-COLAB; motor intacto.

Checkpoint CUE-01 avanzado: `b473540faebc5e374127cd5aa2474ac21e689a59` en PR #2. Capas concéntricas, hueco variable, contrapesos puntuales, inercia axial/transversal y EI local mediante cuadratura. 23 aserciones aprobadas con adaptador JS; Node/CI pendientes. EI supone adherencia perfecta y módulo efectivo nominal; contrapesos puntuales no aportan inercia axial propia. Próximo: editor gráfico, integración build y CI, revisión Claude. No modificar motor todavía.

### P2-01 — checkpoint 2026-12-07
CI del SHA `9638c1e2d936e9370dbfd56065593afbce508a3e` correcta (run 47786993672). Regresión integral bola 9 desde saque: 30/30 pruebas con adaptador JS, commit `dcc487caa46cb9ae816fd625f89157d3b9a83d0c`. Pendiente CI nueva y validación móvil. Rama `test/playwright-mobile` de Claude activa; no duplicar su infraestructura. CUE-01 colaborativa queda fuera de esta ejecución; no ampliar ingeniería estructural. No fusionar ni publicar.


## 11. Prioridades y coordinación revisadas — aprobación de Omar, 2026-12-07

Objetivo: mejorar el juego de billar, su física, jugabilidad, estrategia y entrenamiento; evitar sobreingeniería. Esta sección prevalece sobre el orden anterior, sin eliminar especificaciones ni declarar tareas terminadas sin evidencia.

Orden: (1) cerrar bola 9 y QA móvil; (2) física, controles, combinaciones, kicks, defensas y planificación; (3) entrenamiento, acabado visual y experiencia móvil/PWA; (4) herramientas complementarias, personalización y salto experimental. Priorizar seguridad offline y estabilidad cuando sean dependencias. Cue Lab: conservar código existente, limitar alcance a perfiles de tacos, impacto compartido y comparación de tiros; 3D ligero opcional, no profundizar ingeniería estructural.

P2-01 sigue EN VALIDACIÓN, pendiente de evidencia móvil. Si depende de Claude o CI externa, registrar dependencia y siguiente comprobación; tras verificar que no hay escritura concurrente, permitir una única tarea autónoma independiente por ejecución, sin cerrar artificialmente P2-01. No tocar motor simultáneamente con cambios de Claude ni abrir más de dos PR por agente. Al alcanzar límite, trabajar en revisión, pruebas o ramas existentes seguras. Consultar ramas, PR, CI e Issues si existen; HANDOFF sigue siendo registro hasta migración acordada. Distinguir ASUMIDA-AUTO y ASUMIDA-COLAB; registrar responsable, rama, SHA, criterios y checkpoint antes de escribir. No liberar asignaciones ajenas automáticamente. No fusionar main ni publicar sin autorización específica.

| ID | Referencia | Tarea | Estado |
|---|---|---|---|
| VIS-01 | 11 | Acabado gráfico profesional, validación móvil | ASUMIDA-COLAB |
| VIS-02 | 11 | Jerarquía de controles, marcador y navegación contextual | PENDIENTE |

VIS-01: rama feature/visual-polish, último checkpoint conocido 227fcb759d9a7f0b55eaaf4d39df7aa49fa5c342; comprobar SHA actual, renderizado, controles y rendimiento; sin alterar geometría física. VIS-02: reducir saturación sin perder funciones ni accesibilidad. P5-05: trabajo de Claude en test/playwright-mobile, verificar estado real antes de asumir. CUE-01: revisar PR #2 y limitar alcance; no ampliar estructura. Los estados de la tabla original permanecen hasta reconciliación con evidencia.


## 12. Dirección gráfica 3D — decisión de Omar

Realismo tridimensional como requisito. Evolucionar Canvas2D actual hacia renderizador GPU 3D real separado del motor físico determinista; conservar Canvas2D como fallback y vista de entrenamiento.
| ID | Referencia | Tarea | Estado |
|---|---|---|---|
| VIS-03 | 12 | Prototipo GPU 3D, cámaras cenital y perspectiva | ASUMIDA-COLAB |
| VIS-04 | 12 | Modelos y materiales de mesa, bolas y tacos reutilizables | PENDIENTE |
| VIS-05 | 12 | Calidad adaptativa, rendimiento móvil, offline y equivalencia física | PENDIENTE |

Evaluar WebGL2 nativo frente a biblioteca local versionada; nueva dependencia de producción requiere aprobación específica. Sin CDN obligatorio. Prototipo desde main actualizado, preservar bola 8/9, controles, determinismo y calibración. Cámaras ortográfica, perspectiva y vista de tiro; rotación de bolas, materiales, sombras y detalle de tacos. No confundir gráficos 3D con física vertical. Objetivo 60 FPS en equipos capaces y 30 FPS en calidad reducida, medir hardware real. No fusionar ni desplegar sin autorización.

VIS-03: ChatGPT, rama feature/render3d desde main; prototipo WebGL2 sin dependencias, vista de inspección sincronizada, pruebas de geometría y fallback.


### Desglose de ejecución gráfica 3D
| ID | Tarea | Estado |
|---|---|---|
| VIS-03A | Validar shaders, geometría, cámaras y fallback WebGL2 en navegador | PENDIENTE |
| VIS-04A | Bolas numeradas, franjas y rotación sincronizada | PENDIENTE |
| VIS-04B | Mesa, paño, bandas, troneras, madera y sombras | PENDIENTE |
| VIS-04C | Taco 3D, materiales, elevación y punto de impacto | PENDIENTE |
| VIS-03B | Jugabilidad 3D: puntería, potencia, efectos, controles táctiles | PENDIENTE |
| VIS-02A | Marcador, navegación y controles contextuales en ambas orientaciones | PENDIENTE |
| VIS-05A | Calidad adaptable, medición FPS, offline y regresión física | PENDIENTE |

Subtareas de VIS-02/03/04/05, no duplicar conteo de tareas principales. Prioridad: validar prototipo, bolas, mesa, taco, jugabilidad, interfaz, optimización. Checkpoint VIS-03: rama feature/render3d, SHA c750d3ea3f101d5823e86c40598d2c1878a0c5fd, src/render3d.js integrado en build/index, botón de inspección, SW actualizado. Sintaxis JS aprobada; shaders, navegador, CI y rendimiento no verificados. Vista de inspección, no jugabilidad 3D completa. Motor físico intacto. VIS-03 ASUMIDA-COLAB, pendiente validación; no duplicar trabajo. No publicar sin autorización.

Checkpoint VIS-04A: feature/render3d SHA 31c66905a0481a59c4343dac67a1eea658147557. Atlas 15 números, franjas y marcas blanca, orientación compartida qMat/qGet; corrección de ejes y UV. Sintaxis JS comprobada, falta ejecución WebGL2 real y validación visual; no declarar terminada. SW v3. Próximo: pruebas navegador y taco 3D.

Checkpoint VIS-03B/04B/04C/05A: feature/render3d SHA d401e86924a13d5b05da80818cbffc8033ce28c7. Taco segmentado, materiales procedurales paño/madera, controles ángulo/potencia/efectos/elevación/tiro, arrastre, calidad por DPR, fallback y workflow Chromium 858x396/396x858. Sintaxis JS aprobada; CI navegador pendiente de resultado, FPS hardware real y realismo visual pendientes. No declarar terminadas. SW v5. Sin cambios motor ni producción.

QA 3D: run 47879385809 falló por tutorial interceptando clic; corregido test 8222e4d, run 47879930044 success ambas orientaciones. Reparaciones posteriores: perspectiva, evitar dibujo 2D simultáneo, guardas turno, selector tronera, fallback explícito, capturas CI. Head feature/render3d 428ab30fe083de31da75eebe06dcafe5f356327a, SW v6; nueva CI pendiente. No cerrar VIS hasta validar último SHA, inspección visual, FPS real, offline y equivalencia física.
