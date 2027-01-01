"""Run against the production build with Playwright. Exercise real walking and district transitions."""
import os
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
      window.step=()=>q.splice(0).forEach(f=>f(performance.now()));
    """)
    url = os.environ.get("GAME_URL", "http://127.0.0.1:5299/")
    page.goto(url+"?kids=1&visit=gaoxin#debug")
    page.wait_for_function("!!window.__game",polling=200,timeout=120000)
    js=page.evaluate
    js("""()=>{
      step();
      const g=__game,p=g.girl.position;
      function walk(x,z){
        const n=Math.ceil(Math.hypot(x,z)*10);
        for(let j=0;j<n;j++)g.move(x/n,z/n)
      }
      function at(x,y,z){
        if(Math.hypot(x-p.x,y-p.y,z-p.z)>.15)throw Error('stuck '+p.toArray());
      }
      walk(0,14);at(-.5,0,24.7);
      walk(0,60.3);walk(-37,0);at(-37.5,0,85);
      g.visit(0);walk(0,-5);if(p.z<8.5)throw Error('road');
      g.visit(0);walk(0,3.3);walk(26.5,0);walk(0,-2.8);walk(27,0);walk(0,2.8);
      at(53,0,14);
      walk(-19,0);at(34,6,14);
      walk(0,-14);at(34,6,0);
      walk(0,-14);walk(19,0);at(53,0,-14);
      if(g.bridge)throw Error('stairs');
      walk(0,-3.5);walk(-20,0);walk(0,-6);walk(-39,0);walk(0,-36);
      at(-6,0,-59.5);
      g.visit(0);document.querySelector('#map').click();step()
    }""")
    assert js("""()=>{
      const r=[...document.querySelectorAll('#points button')].map(b=>b.getBoundingClientRect());
      return r.length===10&&r.every((a,i)=>r.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top))
    }""")
    js("""()=>{document.querySelectorAll('#points button')[2].click();step()}""")
    assert page.locator('#door').is_visible()
    assert page.locator('#door').get_attribute('href')=='?kids=1&visit=lesson'
    js("document.querySelector('#door').click()")
    page.wait_for_function("!!document.querySelector('#places') && document.body.classList.contains('kids')",polling=250,timeout=120000)
    assert js("location.search.includes('visit=lesson') && !!document.querySelector('#places section button').textContent.includes('高新一小')")
    assert not errors,errors
    browser.close()
