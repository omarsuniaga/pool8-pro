# Construye index.html insertando el motor físico en la interfaz.
import pathlib
ui = pathlib.Path('src/ui.html').read_text(encoding='utf-8')
eng = pathlib.Path('src/engine.js').read_text(encoding='utf-8')
pathlib.Path('index.html').write_text(ui.replace('/*ENGINE*/', eng), encoding='utf-8')
print('index.html listo')
