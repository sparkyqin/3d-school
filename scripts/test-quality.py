"""Serve dist/ locally, then run this with Python Playwright and Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROME") or None,
        args=["--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
    )
    page = browser.new_page(viewport={"width":844,"height":390}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
      window.q=[];window.requestAnimationFrame=f=>q.push(f);
      window.nextFrame=()=>q.splice(0).forEach(f=>f(performance.now()));
    """)
    url = os.environ.get("GAME_URL", "http://127.0.0.1:5299/")
    page.on("console", lambda m: errors.append(m.text[:800]) if m.type == "error" or "GL_INVALID" in m.text else None)
    page.goto(url+"?visit=street&perf=low#debug",wait_until="commit",timeout=90000)
    page.wait_for_function("!!window.__game",polling=200,timeout=150000)
    page.evaluate("nextFrame()")
    for level, far in [("high",565),("mid",225),("low",126)]:
        result = page.evaluate("""() => {
            document.querySelector('#districts').click()
            document.querySelector('#quality').click()
            document.querySelector('#places').close()
            nextFrame()
            const g=__game
            const gl=g.renderer.getContext()
            return [localStorage.perf,g.camera.far,gl.getError(),g.renderer.shadowMap.enabled]
        }""")
        print(result)
        assert result == [level,far,0,level!="low"], result
    assert not errors,errors
    browser.close()
