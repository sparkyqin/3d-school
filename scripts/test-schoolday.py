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
    def school():
        page.evaluate("document.querySelector('#schooltime').click()")
    def bag(loc):
        assert page.evaluate("loc=>__game.scene.getObjectByName('school-bag').userData.location===loc",loc)
    def data():
        return page.evaluate("JSON.parse(localStorage['orchard-book-v1'])")
    tick()
    assert page.locator('#stats').count()==0
    shot('spring')
    bag('carry')
    for n in ['夏天','秋天','冬天']:
        school()
        click('看四季')
        click(n)
        tick()
        shot(['summer','autumn','winter'][['夏天','秋天','冬天'].index(n)])
        school()
        tick()
    for day,answers in enumerate([
        ['根','阳光','处处闻啼鸟','花落知多少'],
        ['5 只','4 只','fish','green'],
        ['松果','银杏','4 个','2 个'],
        ['雨','千山鸟飞绝','水','冰']
    ]):
        if day:
            school()
            click('背上书包')
            tick()
        school()
        click('去二楼教室')
        tick()
        page.evaluate('__game.tryInteract()')
        click('放下书包')
        tick()
        bag('lesson')
        if day==0:
            shot('lesson')
            page.reload(wait_until='commit')
            page.wait_for_function('!!window.__game',polling=200,timeout=120000)
            tick()
            bag('lesson')
            school()
            click('回教室找书包')
            tick()
        school()
        page.locator('#foxbook section .primary').first.evaluate('b=>b.click()')
        if day==0:
            click('果实')
            assert data()['answer']==0
            shot('quiz')
        click(answers[0])
        click(answers[1])
        click('下一节课')
        click(answers[2])
        click(answers[3])
        click('背上书包')
        tick()
        bag('carry')
        school()
        click('回家放书包')
        tick()
        school()
        click('把书包放在家里')
        tick()
        bag('desk')
        if not day:shot('deskbag')
        school()
        click('睡一觉')
        tick()
        assert data()['term']==(day+1)%4 and data()['period']==0
        print('school day',day+1,'passed')
    assert not errors,errors
    browser.close()
