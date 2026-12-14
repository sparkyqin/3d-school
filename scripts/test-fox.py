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
    page.goto(url+"?kids=1&perf=low#debug",wait_until="commit")
    page.wait_for_function("!!window.__game",polling=200,timeout=120000)
    def tick():
        page.evaluate('nextFrame()')
    def shot(name):
        if os.getenv("SHOTS"):
            page.screenshot(path="/tmp/"+name+".jpg",quality=92,timeout=120000)
    def click(label):
        page.evaluate("""label=>{
          const b=[...document.querySelectorAll('#foxbook button')].find(b=>!b.disabled&&b.textContent.includes(label));
          if(!b)throw Error('Missing '+label+' in '+document.querySelector('#foxbook').innerText);
          b.click()
        }""",label)
    tick()
    shot('fox')
    assert page.evaluate("__game.scene.getObjectByName('orchard-fox').visible")
    box=page.locator('#foxbar button').first.bounding_box()
    page.touchscreen.tap(box['x']+20,box['y']+20)
    assert page.locator('#foxbook').is_visible()
    assert page.evaluate('foxbook.scrollHeight<=foxbook.clientHeight+1')
    shot('menu')
    click("换装")
    page.locator('#foxbook .swatches button').nth(3).evaluate("b=>b.click()")
    click("手帐")
    click("开始玩")
    click("苹果")
    assert page.locator('#foxbook p').inner_text().startswith('试试')
    for i,seq in enumerate([['盘子','苹果','梨'],['🍎']*3,['剥橘子','榨果汁','分享'],['播种','浇水','晒太阳'],list('鱼戏莲叶间'),[],list('哆咪嗦嗦咪哆'),[]]):
        if i:
            click('下一章')
            tick()
            page.locator('#foxgo').evaluate('b=>b.click()')
        if i==5:
            # Turn over cards in pairs. Revisit mismatches using the visible faces.
            matches={}
            for j in range(0,6,2):
                faces=[]
                for k in (j,j+1):
                    card=page.locator('#foxbook .card').nth(k)
                    card.evaluate("b=>b.click()")
                    if not page.locator('#foxbook .card').count(): break
                    faces.append(card.text_content())
                if len(faces)==2 and faces[0]!=faces[1]:
                    for idx,face in enumerate(faces):
                        matches.setdefault(face,[]).append(j+idx)
                    page.wait_for_function("Array.from(document.querySelectorAll('#foxbook .card')).every(b=>b.disabled||b.textContent==='🌊')",polling=100)
            for indices in matches.values():
                assert len(indices)==2
                for k in indices:
                    page.locator('#foxbook .card').nth(k).evaluate('b=>b.click()')
        if i==7:
            box=page.locator('#foxbook canvas').bounding_box()
            shot('paint')
            for n in range(7):
                page.locator('#foxbook .swatches button').nth(n).evaluate("b=>b.click()")
                page.mouse.move(box['x']+22+n*14,box['y']+25)
                page.mouse.down()
                page.mouse.move(box['x']+50+n*14,box['y']+110,steps=4)
                page.mouse.up()
            click('挂到美术馆')
        for item in seq:click(item)
        stage=page.evaluate("JSON.parse(localStorage['orchard-book-v1']).stage")
        print("chapter",i+1,stage)
        assert stage==i+1
    click('去美术馆')
    tick()
    page.reload(wait_until='commit')
    page.wait_for_function("!!window.__game",polling=200,timeout=120000)
    tick()
    assert page.evaluate("JSON.parse(localStorage['orchard-book-v1']).top===3")
    assert page.evaluate("JSON.parse(localStorage['orchard-book-v1']).stage===8")
    page.locator('#foxgo').evaluate('b=>b.click()')
    tick()
    assert page.evaluate("__game.scene.getObjectByName('little-artist').material.map.image.width===640")
    shot('exhibit')
    assert page.evaluate("__game.scene.getObjectByName('campus-rainbow').visible && __game.scene.getObjectByName('desk-sunflower').visible")
    assert page.evaluate("__game.scene.getObjectByName('desk-picture').material.map.image.width===640")
    assert not errors,errors
    browser.close()
