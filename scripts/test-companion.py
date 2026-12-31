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
    js=page.evaluate
    js("""()=>{
        const g=window.g=__game;
        window.obj=n=>g.scene.getObjectByName(n);
        window.place=t=>[...document.querySelectorAll('#places section button')].find(b=>b.textContent===t).click();
        window.pos=g.girl.position;
    }""")
    js(Path("scripts/walk-browser.js").read_text().split('  const points')[0]+'}')
    def frames(n=1):
        js("n=>{for(let i=0;i<n;i++)tick()}",n)
    def go(place):
        js("p=>place(p)",place)
        frames(20)
    go('梧桐苑 · 卧室')
    js("""()=>{
      const advance=tick, fox=obj('orchard-fox'), q=fox.position;
      window.tick=()=>{
        advance();
        if(g.floorY!==6)return;
        const {walls,pieces,door,bathClosed}=g.homeLayout();
        if(!fox.visible||q.x<9||q.x>39||q.z<198||q.z>216)throw Error('outside '+q.toArray());
        for(const [u,v,w,d] of [...walls,...pieces,door,...(bathClosed?[[33.39,208.68,.16,3.08]]:[])])
          if(Math.abs(q.x-u)<w/2+.72&&Math.abs(q.z-v)<d/2+.72)
            throw Error('fox '+q.toArray()+' in '+[u,v,w,d]);
      };
      for(const [x,z] of [[16.9,203.35],[17.25,206],[19.7,206],[26.7,205.7],[26.7,210.3],[24,210.6]]){
        arrive(x,z);
        if(Math.hypot(pos.x-x,pos.z-z)>1)throw Error('stuck '+pos.toArray());
      }
      g.tryInteract();
      for(let i=0;i<20;i++)tick();
      arrive(24,214);
      for(let i=0;i<100;i++)tick();
      if(q.z<212)throw Error('door '+q.toArray());
      arrive(11,214.43);
      for(let i=0;i<110;i++)tick();
      if(q.x>14)throw Error('club '+q.toArray());
    }""")
    for room in ["窗边书桌","客厅","厨房与餐桌","洗手间","狐狐小屋"]:
        go(room)
        js("""()=>{for(let i=0;i<12;i++){
          document.dispatchEvent(new MouseEvent("mousemove",{movementX:238}));
          for(let j=0;j<16;j++)tick();
        }}""")
    go("校园广场")
    assert js("""()=>{
      const staff=g.scene.children.filter(o=>o.name==='shopkeeper');
      for(const actor of staff){
        const model=actor.children[0], home=actor.position.clone();
        for(const d of [3,25,55,18,2]){
          pos.copy(home);pos.y=0;pos.z+=d;
          tick();
          if(actor.visible!==(d<42)||actor.children[0]!==model||!actor.position.equals(home))
            throw Error('clerk '+actor.userData.shop+' '+d);
        }
      }
      return [staff.length,new Set(staff.map(a=>a.userData.style)).size];
    }""") == [19,5]
    go('校园广场')
    js("""()=>{
      document.dispatchEvent(new MouseEvent('mousemove',{movementX:Math.round(g.camYaw/.0022)}));
      for(const x of [73,76]){
        pos.set(x,0,132);
        for(let i=0;i<20;i++)tick();
        if(g.camera.position.z>=134)throw Error('florist '+g.camera.position.toArray());
      }
    }""")
    assert not errors,errors
    browser.close()
