# Construye index.html insertando el motor físico y los módulos en la interfaz.
import pathlib
ui = pathlib.Path('src/ui.html').read_text(encoding='utf-8')
eng = pathlib.Path('src/engine.js').read_text(encoding='utf-8')
ph1 = pathlib.Path('src/phase1.js').read_text(encoding='utf-8')
cue = pathlib.Path('src/cue-lab.js').read_text(encoding='utf-8')
editor = pathlib.Path('src/cue-editor.js').read_text(encoding='utf-8')
out = ui.replace('/*ENGINE*/', eng).replace('/*PHASE1*/', ph1).replace('/*CUELAB*/', cue).replace('/*CUEEDITOR*/', editor)
pathlib.Path('index.html').write_text(out, encoding='utf-8')
print('index.html listo')
