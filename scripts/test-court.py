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
    page.goto(url+"?visit=court&perf=low#debug",wait_until="commit",timeout=90000)
    page.wait_for_function("!!window.__game",polling=200,timeout=150000)
    page.wait_for_function("!!__game.scene.getObjectByName('CourtyardBall')",polling=200,timeout=60000)
    results = page.evaluate("""() => {
      let n = performance.now()
      performance.now = () => n
      const g = __game, ball = g.scene.getObjectByName('CourtyardBall')
      g.renderer.render = () => {}
      const advance = count => {while(count--){n+=40;nextFrame()}}
      advance(6)
      const log = []
      for(let i=0;i<5;i++){
        g.tryInteract()
        advance(3)
        const start = ball.position.z, leg = g.girl.userData.legR.rotation.x
        g.tryInteract()
        advance(10)
        const mid = ball.position.z
        advance(53)
        log.push([start, leg, mid, ball.position.z, document.querySelector('#goalScore').textContent])
      }
      document.querySelector('#districts').click()
      ;[...document.querySelectorAll('#places section button')].find(b=>b.textContent==='窗边书桌').click()
      advance(3)
      const curtain = g.scene.getObjectByName('Curtain1')
      if(!document.querySelector('#goalScore').hidden)throw Error("scoreboard still visible")
      for(const expected of [4.58,1.4]){
        g.tryInteract()
        advance(42)
        if(Math.abs(curtain.scale.x-expected)>.02)throw Error("curtain failed: "+curtain.scale.x)
      }
      g.girl.position.set(9,6,208.5)
      advance(3)
      for(const expected of [false,true]){
        g.tryInteract()
        advance(10)
        if(curtain.parent.userData.light!==expected)throw Error("lamp switch failed")
      }
      return log
    }""")
    print(results)
    assert all(abs(a-189.7)<.01 and b>.1 and c<189 and abs(d-189.7)<.01 for a,b,c,d,_ in results)
    assert "本轮 7 / 10" in results[-1][-1]
    assert not errors, errors
    browser.close()
