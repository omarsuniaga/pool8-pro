#!/usr/bin/env python3
"""Pruebas reproducibles de interfaz móvil (Playwright) para Pool 8 Pro.

Cubre:
- P5-05: infraestructura Playwright móvil (horizontal 858x396 y vertical 396x858, táctil).
- P2-01: validación de bola 9 en móvil (rack, marcador, solver en Worker, tiro, repetición y vs PC).
- DOC-01: verificación de cero peticiones externas (sin CDNs).
- Base PWA: manifest, iconos accesibles y registro de Service Worker.

Ejecutar: python3 tests/mobile_ui.py
"""
from __future__ import annotations

import functools
import http.server
import json
import pathlib
import socketserver
import sys
import threading
import urllib.parse
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
INJECT_TARGET = "const RN=['inferior'"
INJECT_CODE = "window.__ev=s=>eval(s);"

fails = 0
total = 0


def ok(cond: bool, name: str, info: str = "") -> None:
    global fails, total
    total += 1
    if cond:
        print(f"  ✓ {name}", flush=True)
    else:
        fails += 1
        print(f"  ✗ {name}" + (f" → {info}" if info else ""), flush=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A003
        pass

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/__test__.html":
            html = (ROOT / "index.html").read_text(encoding="utf-8")
            assert INJECT_TARGET in html, "No se encontró el marcador de instrumentación en index.html"
            instrumented = html.replace(INJECT_TARGET, INJECT_CODE + INJECT_TARGET, 1).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(instrumented)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(instrumented)
            return
        super().do_GET()


def start_server() -> tuple[socketserver.TCPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def ev(page, expr: str):
    return page.evaluate("(c)=>window.__ev('('+c+')()')", expr)


def check_viewport(browser, base_url: str, label: str, width: int, height: int, expect_rot: bool) -> None:
    print(f"\nInterfaz móvil · {label} ({width}×{height})")
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        has_touch=True,
        is_mobile=True,
        device_scale_factor=2,
    )
    page = ctx.new_page()
    console_errors: list[str] = []
    page_errors: list[str] = []
    external_urls: list[str] = []

    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on(
        "request",
        lambda r: external_urls.append(r.url)
        if r.url.startswith(("http://", "https://")) and not r.url.startswith(base_url)
        else None,
    )

    # 1) Carga real de producción (index.html) para verificar 0 CDNs, manifest y SW
    page.goto(base_url + "/", wait_until="networkidle")
    page.wait_for_timeout(800)

    tut_visible = page.locator("#tut").is_visible()
    ok(tut_visible, "tutorial inicial se muestra en el primer arranque")
    if tut_visible:
        page.click("#tutSkip")
        page.wait_for_timeout(150)
    ok(not page.locator("#tut").is_visible(), "tutorial se cierra correctamente")

    # Comprobar geometría básica y controles dentro del viewport
    boxes = page.evaluate(
        """() => {
        const ids = ['cv', 'pwr', 'bShoot', 'bMenu'];
        const out = {};
        for (const id of ids) {
            const el = document.getElementById(id);
            const r = el.getBoundingClientRect();
            out[id] = { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
        }
        return out;
    }"""
    )
    ok(boxes["cv"]["w"] > 180 and boxes["cv"]["h"] > 180, "canvas de mesa visible con tamaño útil", str(boxes["cv"]))
    ok(
        boxes["pwr"]["w"] >= 32 and boxes["pwr"]["h"] >= 32
        and boxes["pwr"]["right"] <= width + 1 and boxes["pwr"]["bottom"] <= height + 1,
        "barra de fuerza dentro del viewport",
        str(boxes["pwr"]),
    )
    ok(
        boxes["bShoot"]["w"] >= 38 and boxes["bShoot"]["h"] >= 38
        and boxes["bShoot"]["right"] <= width + 1 and boxes["bShoot"]["bottom"] <= height + 1,
        "botón Tirar accesible (>= 38 px) dentro del viewport",
        str(boxes["bShoot"]),
    )
    ok(
        boxes["bMenu"]["w"] >= 38 and boxes["bMenu"]["h"] >= 38,
        "botón Menú accesible (>= 38 px)",
        str(boxes["bMenu"]),
    )

    # Verificar registro del Service Worker en producción
    sw_ready = page.evaluate(
        """async () => {
        if (!('serviceWorker' in navigator)) return false;
        const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise(r => setTimeout(() => r(null), 5000)),
        ]);
        return Boolean(reg && reg.active);
    }"""
    )
    ok(sw_ready, "service worker registrado y activo")

    # 2) Flujo instrumentado para validar estado interno (orientación, bola 9, solver, tiro, repetición, vs PC, editor, bola 8)
    page.goto(base_url + "/__test__.html", wait_until="networkidle")
    page.wait_for_timeout(300)

    rot = ev(page, "()=>V.rot")
    ok(rot is expect_rot, f"rotación de mesa esperada (V.rot={expect_rot})", f"V.rot={rot}")

    # Cambiar a Bola 9 desde el menú e iniciar partida individual
    page.click("#bMenu")
    page.wait_for_selector("#menu.open")
    page.click('#gameType button[data-game="9"]')
    page.click('.mlist button[data-mode="game"]')
    page.wait_for_timeout(200)

    state9 = ev(
        page,
        "()=>({game:st.game,len:st.bs.length,firstBall:st.bs[1].n,legal:E.legalSet(st.bs,null,st),has9:st.bs.some(b=>b.n===9&&!b.in),status:$('status').textContent})",
    )
    ok(
        state9["game"] == "9" and state9["len"] == 10 and state9["firstBall"] == 1 and state9["legal"] == [1] and state9["has9"],
        "bola 9: partida inicia con 10 bolas, 1 delante y objetivo legal [1]",
        str(state9),
    )
    ok("Bola 9" in state9["status"] and "Primero: 1" in state9["status"], "barra de estado muestra Bola 9 y Primero: 1", state9["status"])

    # Solver de tiro perfecto en Bola 9 (Web Worker real)
    page.click("#bHint")
    page.wait_for_function("() => !document.getElementById('bApply').disabled", timeout=25000)
    hint_info = ev(page, "()=>({hasHint:Boolean(hint&&hint.plan),isBreak:Boolean(hint&&hint.plan&&hint.plan.isBreak),txt:$('hintTxt').textContent})")
    ok(hint_info["hasHint"] and hint_info["isBreak"] and "Saque" in hint_info["txt"], "bola 9: solver en Worker calcula saque perfecto", str(hint_info))

    # Aplicar sugerencia y tirar (acelerado 4× para rapidez en CI)
    ev(page, "()=>{spdMul=4;}")
    page.click("#bApply")
    page.click("#pClose")
    page.click("#bShoot")
    page.wait_for_function("() => window.__ev('(()=>anim===null && st.shots>=1)()')", timeout=20000)
    after_break = ev(page, "()=>({shots:st.shots,isBreak:st.isBreak,hasLast:Boolean(lastShot),game:st.game})")
    ok(after_break["shots"] == 1 and not after_break["isBreak"] and after_break["hasLast"], "bola 9: tiro de saque termina limpio y guarda lastShot", str(after_break))

    # Repetición a cámara lenta tras el tiro
    page.click("#bReplay")
    page.wait_for_function("() => window.__ev('(()=>Boolean(anim && anim.replay))()')", timeout=5000)
    page.wait_for_function("() => window.__ev('(()=>anim===null)()')", timeout=25000)
    after_replay = ev(page, "()=>({animNull:anim===null,shots:st.shots,len:st.bs.length})")
    ok(after_replay["animNull"] and after_replay["shots"] == 1 and after_replay["len"] == 10, "bola 9: repetición a cámara lenta se ejecuta y restaura estado", str(after_replay))

    # Modo vs PC en Bola 9: validar marcador sin grupos y sin desborde horizontal
    page.click("#bMenu")
    page.wait_for_selector("#menu.open")
    page.click('.mlist button[data-mode="vs"]')
    page.wait_for_timeout(300)

    vs9 = ev(
        page,
        """()=>({
            mode,
            game: st.game,
            len: st.bs.length,
            sbVis: getComputedStyle($('sb')).display !== 'none',
            meSlots: $('sbMe').querySelectorAll('.sl').length,
            cpuSlots: $('sbCpu').querySelectorAll('.sl').length,
            meTgts: Array.from($('sbMe').querySelectorAll('.sl.tgt')).map(e=>e.textContent),
            sbRect: $('sb').getBoundingClientRect().toJSON(),
            meRect: $('sbMe').getBoundingClientRect().toJSON(),
            cpuRect: $('sbCpu').getBoundingClientRect().toJSON(),
        })""",
    )
    ok(
        vs9["mode"] == "vs" and vs9["game"] == "9" and vs9["len"] == 10 and vs9["sbVis"],
        "bola 9 vs PC: arranca con 10 bolas y marcador visible",
        str(vs9),
    )
    ok(
        vs9["meSlots"] == 9 and vs9["cpuSlots"] == 9 and vs9["meTgts"] == ["1"],
        "bola 9 vs PC: marcador muestra bolas 1–9 y resalta la 1 como objetivo",
        str(vs9),
    )
    ok(
        vs9["meRect"]["left"] >= -1 and vs9["cpuRect"]["right"] <= width + 1,
        "bola 9 vs PC: marcador cabe completo en el ancho móvil sin recortarse",
        f"me.left={vs9['meRect']['left']:.1f}, cpu.right={vs9['cpuRect']['right']:.1f}, vw={width}",
    )

    # Editor de posiciones accesible en móvil
    page.click("#bMenu")
    page.wait_for_selector("#menu.open")
    page.click('.mlist button[data-mode="edit"]')
    page.wait_for_timeout(200)
    ok(page.locator("#secEdit").is_visible(), "editor de posiciones abre correctamente en móvil")

    # Regreso a Bola 8
    page.click("#bMenu")
    page.wait_for_selector("#menu.open")
    page.click('#gameType button[data-game="8"]')
    page.click('.mlist button[data-mode="game"]')
    page.wait_for_timeout(200)
    state8 = ev(page, "()=>({game:st.game,len:st.bs.length})")
    ok(state8["game"] == "8" and state8["len"] == 16, "regreso a bola 8 restaura rack de 16 bolas", str(state8))

    # Cero errores de consola / excepciones / peticiones externas (DOC-01)
    ok(len(console_errors) == 0, "sin errores de consola", "; ".join(console_errors))
    ok(len(page_errors) == 0, "sin excepciones no capturadas", "; ".join(page_errors))
    ok(len(external_urls) == 0, "cero peticiones externas / CDNs (DOC-01)", "; ".join(external_urls))

    ctx.close()


def check_manifest_and_assets(browser, base_url: str) -> None:
    print("\nActivos PWA (base PWA-08)")
    ctx = browser.new_context()
    req = ctx.request
    r = req.get(base_url + "/manifest.webmanifest")
    ok(r.status == 200, "manifest.webmanifest responde HTTP 200", f"status={r.status}")
    manifest = json.loads(r.text())
    ok(bool(manifest.get("name")) and bool(manifest.get("icons")), "manifest contiene nombre e iconos")
    for icon in manifest.get("icons", []):
        ir = req.get(base_url + "/" + icon["src"].lstrip("./"))
        ok(ir.status == 200, f"icono accesible: {icon['src']}", f"status={ir.status}")
    swr = req.get(base_url + "/sw.js")
    ok(swr.status == 200 and "googleapis" not in swr.text(), "sw.js accesible y sin excepción Google Fonts")
    ctx.close()


def main() -> int:
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                check_manifest_and_assets(browser, base_url)
                check_viewport(browser, base_url, "Horizontal", 858, 396, expect_rot=False)
                check_viewport(browser, base_url, "Vertical", 396, 858, expect_rot=True)
            finally:
                browser.close()
    finally:
        httpd.shutdown()

    print(f"\n{total - fails}/{total} pruebas móviles correctas")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
