# pool8-pro

Simulaciones del pool. **Pool 8 Pro · Entrenador**: simulador de pool (PWA) con física real, tiro perfecto, ejercicios y laboratorio de efectos de la bola blanca.

- `src/engine.js`: motor físico determinista (deslizamiento y rodadura, banda con contacto elevado, throw entre bolas, impacto 3D del taco con elevación) y el solver de tiro perfecto.
- `src/ui.html`: interfaz, render 3D, sonido y entrenador.
- `index.html`: se genera con `python3 build.py`.
- `sw.js`, `manifest.webmanifest`, `icons/`: PWA instalable que funciona sin conexión.

Es un sitio estático, sin dependencias ni secretos. Netlify publica la raíz del repositorio (ver `netlify.toml`).
