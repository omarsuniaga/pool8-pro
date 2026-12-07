# Construye index.html insertando el motor físico y los módulos en la interfaz.
# Uso: python3 build.py          → index.html (producción)
#      python3 build.py --test   → además build-test/ con un gancho de inspección SOLO para pruebas
import pathlib
import shutil
import sys

ui = pathlib.Path('src/ui.html').read_text(encoding='utf-8')
eng = pathlib.Path('src/engine.js').read_text(encoding='utf-8')
ph1 = pathlib.Path('src/phase1.js').read_text(encoding='utf-8')
out = ui.replace('/*ENGINE*/', eng).replace('/*PHASE1*/', ph1)
pathlib.Path('index.html').write_text(out, encoding='utf-8')
print('index.html listo')

if '--test' in sys.argv:
    # window.__ev permite a Playwright leer el estado interno (st, mode, anim…).
    # Nunca debe aparecer en index.html de producción.
    anchor = "const RN=['inferior'"
    assert out.count(anchor) == 1, 'ancla del gancho de pruebas no encontrada'
    dest = pathlib.Path('build-test')
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir()
    (dest / 'index.html').write_text(out.replace(anchor, 'window.__ev=s=>eval(s);\n' + anchor, 1), encoding='utf-8')
    for f in ['sw.js', 'manifest.webmanifest']:
        shutil.copy(f, dest / f)
    shutil.copytree('icons', dest / 'icons')
    print('build-test/ listo')
