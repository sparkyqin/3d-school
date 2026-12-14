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
    page.goto(url+"?visit=market&perf=low#debug",wait_until="commit",timeout=90000)
    page.wait_for_function("!!window.__game",polling=200,timeout=150000)
    walk = Path(__file__).with_name("walk-browser.js").read_text().split("  const points =")[0]
    results=page.evaluate(walk+"""
      const points=[];
      const go=(x,z)=>{
        const result=arrive(x,z);
        points.push(result);
        if(Math.hypot(x-p.x,z-p.z)>0.68) throw Error('blocked '+[x,z]+JSON.stringify(points.slice(-4)));
      };
      const use=()=>{g.tryInteract();for(let i=0;i<15;i++)tick()};
      const visit=name=>{
        document.querySelector('#districts').click();
        [...document.querySelectorAll('#places section button')].find(b=>b.textContent===name).click();
        tick();
      };
      tick();
      go(-34,215);go(-34,211.6);use();
      go(-23,211.6);use();go(-12,211.6);use();
      if(localStorage['riverside-basket']!=='7')throw Error('shopping '+localStorage['riverside-basket']);
      go(-12,215);go(3,215);go(3,196);go(6,196);go(10,196);go(14,196);go(18,196);go(21,196);go(24,196);go(24,214);
      use();go(24,212.95);use();go(24,210.6);go(26.9,210.6);go(27.6,207.1);use();
      if(!g.scene.getObjectByName('family-meal').visible)throw Error('meal missing');
      go(27.7,209);go(32.34,209);use();
      arrive(35,209);
      if(p.x>33)throw Error('walked through closed bathroom door');
      use();go(35,209);
      visit('客厅');go(26.6,210);go(26.6,201.6);go(22.2,201.6);use();
      if(g.scene.getObjectByName('living-TV').visible)throw Error('television stayed on');
      visit('木桥');go(0,255);go(11,255);arrive(11,244);
      if(p.z<252)throw Error('walked through rail');
      visit('东街美术馆');go(119.6,62);go(112,62);go(116,62);
      return {steps:points.length,meal:localStorage['riverside-basket'],floor:g.floorY};
    }""")
    print(results)
    assert results["meal"]=="15"
    page.reload(wait_until="commit")
    page.wait_for_function("!!window.__game",polling=200,timeout=150000)
    assert page.evaluate("()=>{nextFrame();return __game.scene.getObjectByName('family-meal').visible}")
    assert not errors, errors
    browser.close()
