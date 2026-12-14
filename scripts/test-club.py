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
    def press(selector):
        page.locator(selector).first.evaluate('b=>b.click()')
    def state():
        return page.evaluate("JSON.parse(localStorage['orchard-book-v1'])")
    def friend(name):
        press('#foxbar button')
        click('好友')
        click(name)
        if '一起玩' not in page.locator('#foxbook').inner_text():
            click('去')
            tick()
            assert name in page.locator('#foxpal').inner_text()
            press('#foxpal')
        click("一起玩")
    tick()
    shot("pal")
    friend('果果')
    for _ in range(2):
        click('小雨')
        click('安安')
    assert state()['friends']==[1,0,0]
    click('挥挥手')
    tick()
    friend('小雨')
    for label in ['🌷','🌻','🌷','🌻']:click(label)
    click('挥挥手')
    tick()
    friend('安安')
    for label in ['哆','来','咪','哆']:click(label)
    assert state()['friends']==[1,1,1]
    click('去摆家具')
    for i,slot in enumerate([2,13,16]):
        press('[data-kind="%s"]'%(i+6))
        press('[data-slot="%s"]'%slot)
    click('转向')
    shot('layout')
    print('layout',page.evaluate('[foxbook.clientHeight,foxbook.scrollHeight]'))
    click('收起')
    click('撤销')
    assert len(state()['layouts'][0])==9
    click('方案 2')
    press('[data-kind="2"]')
    press('[data-slot="5"]')
    a=page.locator('[data-slot="5"]').bounding_box()
    b=page.locator('[data-slot="14"]').bounding_box()
    page.mouse.move(a['x']+12,a['y']+12)
    page.mouse.down()
    page.mouse.move(b['x']+12,b['y']+12,steps=5)
    page.mouse.up()
    assert state()['layouts'][1][0]['slot']==14
    click('方案 1')
    click('进小屋')
    tick()
    shot("club")
    assert not page.evaluate("document.querySelector('#prompt').offsetHeight>0 && document.querySelector('#prompt').innerText.includes('乘电梯')")
    press('#foxpal')
    click('弹钢琴')
    click('咪')
    click('×')
    press('#foxpal')
    click('开灯')
    assert state()['lamps']
    tick()
    shot('litclub')
    assert page.evaluate("__game.scene.getObjectByName('fox-club').visible")
    walk = Path(__file__).with_name("walk-browser.js").read_text().split("  const points =")[0]
    route=page.evaluate(walk+"""
      return [arrive(9.45,214.43),arrive(9.45,212.95),arrive(24,214.43)]
    }""")
    print(route)
    assert route[0][0]<10 and route[1][1]>214 and route[2][0]>23
    page.reload(wait_until='commit')
    page.wait_for_function("!!window.__game",polling=200,timeout=120000)
    tick()
    assert page.evaluate("__game.scene.getObjectByName('fox-club').children.length===9")
    press('#foxpal')
    assert '蛋糕台' in page.locator('#foxbook').inner_text()
    assert not errors, errors
    print('friends, rewards, layout, reload passed')
    browser.close()
