"""Run against the production build with Playwright. Exercise real walking and a single continuous campus."""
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
    page.goto(url+"#debug")
    page.wait_for_function("!!window.__game",polling=200,timeout=120000)
    js=page.evaluate
    js("""()=>{
      window.clock=performance.now();
      window.tick=(frames=1)=>{while(frames--) q.splice(0).forEach(f=>f(clock+=50))};
      __game.renderer.render=()=>{};
      tick();
      const g=__game,p=g.girl.position;
      window.walkBy=(x,z)=>walk(x,z);
      window.check=at;
      function walk(x,z){
        const n=Math.ceil(Math.hypot(x,z)*10);
        for(let j=0;j<n;j++)g.move(x/n,z/n)
      }
      function at(x,y,z){
        if(Math.hypot(x-p.x,y-p.y,z-p.z)>.15)throw Error('stuck '+p.toArray());
      }
      window.verifyTower=()=>{
        const [h,m]=g.school.hour().split(':').map(Number);
        const rot=name=>g.scene.getObjectByName('tower-'+name).rotation.z;
        if(Math.abs(rot('hour')-(h+m/60)*Math.PI/6)>1e-6||
          Math.abs(rot('minute')-m*Math.PI/30)>1e-6)throw Error('tower clock');
      };
      verifyTower();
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
      for(const x of [-85,148,178]){
        g.go(x,14,0,.1);tick(120);walk(0,-28);at(x,0,-14);
        walk(0,28);at(x,0,14);
      }
      for(const x of [-72.25,82]){
        g.go(x,14,Math.PI,0);walk(0,9);
        if(p.z>20)throw Error('side fence');
      }
      g.go(95,14,Math.PI,0);walk(0,177);at(95,0,191);
      g.go(85,201,0,0);walk(-164,0);at(-79,0,201);
      g.visit(0);document.querySelector('#map').click();tick()
    }""")
    assert js("""()=>{
      const r=[...document.querySelectorAll('#points button')].map(b=>b.getBoundingClientRect());
      return r.length===10&&r.every((a,i)=>r.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top))
    }""")
    js("""()=>{document.querySelectorAll('#points button')[2].click();tick()}""")
    js("""()=>{
      const g=__game;
      for(const z of [65,100,135]){
        g.go(-44,z+12,0,0);walkBy(0,-8);tick();
        check(-44,0,z+4);
        if(document.querySelector('#door').hidden)throw Error("classroom");
        walkBy(0,8);check(-44,0,z+12);
        walkBy(4,0);walkBy(0,-9);
        if(g.girl.position.z<z+7)throw Error('glass');
      }
      g.go(-16,156,Math.PI,0);walkBy(0,10);tick();
      check(-16,0,166);g.school.action()[1]();tick(40);
      if(g.school.state.goals!==1)throw Error('gym');
      walkBy(0,-10);check(-16,0,156);
      window.press=(s)=>{
        const b=[...document.querySelectorAll('#sheet button')].find(o=>o.textContent===s);
        if(!b)throw Error('missing '+s);b.click();tick();
      };
      window.bindDay=()=>{
        plan.click();press('去操场升旗');tick(126);
        if(g.school.state.assemblyDay!==g.school.state.schoolDay)throw Error('flag');
        verifyTower();plan.click();press('去教室');check(-44,0,70);
        door.click();tick();door.click();tick();
      };
      for(let d=0;d<4;d++){
        bindDay();
        for(let j=0;j<4;j++){
          const q=document.querySelector('#sheet h2').textContent;
          for(const b of document.querySelectorAll('#sheet button:not(:first-of-type)')){
            b.click();tick();
            if(document.querySelector('#sheet h2').textContent!==q)break;
          }
          if(j===1)press('下一节课');
        }
        press('背上书包');plan.click();press('迎接新一天');
        if(g.school.state.schoolDay!==d+2||g.school.state.term!==(d+1)%4)throw Error('term')
      }
      if(document.querySelector('a[href*="visit="]'))throw Error('legacy portal');
    }""")
    for suffix in ['?kids=1&visit=lesson','?kids=1&visit=home','?visit=gaoxin']:
        page.goto(url+suffix+'#debug')
        page.wait_for_function("!!window.__game",polling=200,timeout=120000)
        assert js("!!document.querySelector('#street') && __game.school.state.schoolDay===5")
    assert not errors,errors
    browser.close()
