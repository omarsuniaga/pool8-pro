# Construye index.html insertando el motor físico y los módulos en la interfaz.
import pathlib
ui = pathlib.Path('src/ui.html').read_text(encoding='utf-8')
eng = pathlib.Path('src/engine.js').read_text(encoding='utf-8')
ph1 = pathlib.Path('src/phase1.js').read_text(encoding='utf-8')
render3d = pathlib.Path('src/render3d.js').read_text(encoding='utf-8')
out = ui.replace('/*ENGINE*/', eng).replace('/*PHASE1*/', ph1).replace('/*RENDER3D*/', render3d)
pathlib.Path('index.html').write_text(out, encoding='utf-8')
print('index.html listo')
