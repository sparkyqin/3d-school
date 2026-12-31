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
    page.on("pageerror", lambda e: (print(e),errors.append(str(e))))
    page.add_init_script("""
      window.q=[];window.requestAnimationFrame=f=>q.push(f);
      window.nextFrame=()=>q.splice(0).forEach(f=>f(performance.now()));
    """)
    url = os.environ.get("GAME_URL", "http://127.0.0.1:5299/")
    page.goto(url+"?kids=1&perf=low#debug",wait_until="commit")
    page.wait_for_function("!!window.__game",polling=200,timeout=120000)
    def shot(name):
        if os.getenv("SHOTS"):
            page.screenshot(path="/tmp/"+name+".jpg",quality=92,timeout=120000)
    def click(label):
        page.evaluate("""label=>{
          const b=[...document.querySelectorAll('#foxbook button')].find(b=>!b.disabled&&b.textContent.includes(label));
          if(!b)throw Error('Missing '+label+' in '+document.querySelector('#foxbook').innerText);
          b.click()
        }""",label)
    def school():
        page.evaluate("document.querySelector('#schooltime').click()")
    def data():
        return page.evaluate("JSON.parse(localStorage['orchard-book-v1'])")
    js=page.evaluate
    js("""()=>{
        const g=window.g=__game;
        window.draw=g.renderer.render.bind(g.renderer);
        window.obj=n=>g.scene.getObjectByName(n);
        window.place=t=>[...document.querySelectorAll('#places section button')].find(b=>b.textContent===t).click();
        window.pos=g.girl.position;
    }""")
    js(Path(__file__).with_name("walk-browser.js").read_text().split('  const points')[0]+'}')
    def frames(n=1):
        js("n=>{for(let i=0;i<n;i++)tick()}",n)
    def go(place):
        js("p=>place(p)",place)
        frames(20)
    def photo(name,cam=None):
        if os.getenv("SHOTS"):
            js("""cam=>{if(cam){g.camera.position.set(...cam.slice(0,3));g.camera.lookAt(...cam.slice(3))}
              draw(g.scene,g.camera)}""",cam)
            shot(name)
    frames()
    assert js("g.teacherState.mode==='podium' && g.teacherState.visible")
    assert js("""()=>{
       function clear(x,z){const p={x,z}; g.collidePlayer(p);return p.x===x&&p.z===z}
       for(const s of [-1,1]){
         if(clear(s*10.4,105)||clear(s*6.5,101.49)||clear(-90,78+s*7.5))return false;
       }
       for(let i=0;i<=40;i++)if(!clear(0,95+i*.5)||!clear(-100+i*.5,78))return false;
       return clear(g.gatekeeperPos.x,g.gatekeeperPos.z)&&!clear(-85,89);
    }""")
    for x,z,tx,tz in [(0,96,0,113),(-98,78,-81,78),(33,214,33,224)]:
        at=js('v=>{pos.set(v[0],0,v[1]);return arrive(v[2],v[3])}',[x,z,tx,tz])
        assert abs(at[0]-tx)<.4 and abs(at[1]-tz)<.4,at
        go('校园广场')
    for x in [-10.4,-6.5,6.5,10.4]:
        at=js('x=>{pos.set(x,0,96);return arrive(x,112)}',x)
        assert at[1]<105,at
        go('校园广场')
    print('gate openings and solids passed')
    school()
    click('参加升旗')
    frames(78)
    assert js("obj('school-flag').position.y>3 && obj('school-flag').position.y<6")
    photo('assembly')
    frames(110)
    assert data()['assemblyDay']==1
    assert js("obj('school-flag').position.y===7.82")
    print('assembly passed')
    go('咖啡馆内')
    photo('shop')
    assert js("obj('orchard-fox').visible&&g.scene.children.some(o=>o.name==='shopkeeper'&&o.visible)")
    js("g.tryInteract()")
    click("牛奶咖啡")
    click("喝一口")
    click("谢谢店员")
    go('书店内')
    photo('books')
    js("g.tryInteract()")
    click('星星')
    click('下一页')
    click('下一页')
    click('读完啦')
    print('shops passed')
    go('一楼教室')
    photo('ground')
    go('二楼课堂')
    assert js("obj('lesson-teacher').parent.visible&&obj('lesson-teacher').visible")
    photo('second')
    go('校园广场')
    js("pos.set(82.69,0,95);g.enterState('cat')")
    frames(10)
    assert js("Math.cos(g.girl.rotation.y)>.98 && obj('cat-food').visible")
    photo('cat')
    js('g.exitState()')
    for name,x,z,cam in [
        ('lamp',-28,85,[-10,5,86,-28,5,96]),
        ('guard',-80,83,[-78,4,78,-84,2,86]),
        ('desk',-10,75,[-10,3,75,-10,2.5,68]),
        ('water',31,214,[31,3,214,31,2.8,229]),
        ('gate',0,95,[0,4,87,0,4,105])
    ]:
        js('v=>pos.set(v[0],0,v[1])',[x,z])
        frames(4)
        photo(name,cam)
    go('校园广场')
    js('pos.set(24,0,214);g.tryInteract()')
    frames(10)
    assert js('g.floorY===6')
    js('g.tryInteract()')
    frames(10)
    assert js('g.floorY===0')
    assert not errors,errors
    browser.close()
