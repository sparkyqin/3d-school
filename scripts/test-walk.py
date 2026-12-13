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
    page.goto(url+"?visit=home&perf=low#debug",wait_until="commit",timeout=90000)
    page.wait_for_function("!!window.__game",polling=200,timeout=150000)
    results = page.evaluate(Path(__file__).with_name("walk-browser.js").read_text().strip().rstrip(";"))
    assert results["arrived"], results
    assert results["floors"] == [7,14,21,28,35,28,21,14,7,0],results
    assert results["arms"] == 2,results
    assert not errors, errors
    print(results)
    browser.close()
