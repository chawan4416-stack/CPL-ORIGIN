"""Run with a local CPL-DEV build served on port 8777. In-memory API only."""
import os
from playwright.sync_api import sync_playwright
mock = """
window.supabase={createClient(url,key,opts){
 if(!url.includes('kczisspagwqzdvaeemir')||!opts.auth.storageKey.includes('kczisspagwqzdvaeemir'))throw Error('wrong project')
 return {auth:{getSession:async()=>({data:{session:{user:{id:'demo'}}}}),onAuthStateChange(){}},
 from(name){
 let rows=JSON.parse(localStorage.rows||'[]'),op,v,f={};
 return {eq(k,x){f[k]=x;return this},order(){return this},select(){return this},
 range:async()=>({data:rows}),insert(p){op='insert';v=p;return this},update(p){op='update';v=p;return this},delete(){op='delete';return this},
 async single(){
 let c=rows.find(c=>c.id===f.id&&c.revision===f.revision)
 if(op==='insert'){c={...v,revision:1,races:[],started:'2025-05-01'};rows.unshift(c)}
 if(op==='delete')rows=rows.filter(x=>x!==c)
 if(op==='update'){
 Object.assign(c,v);let b=c.initial
 for(const r of c.races)b+=r.stake*(r.odds/10-1)
 c.reason=c.races.at(-1)?.odds===null?'miss':b>=c.goal?'goal':c.manual||c.ended?'manual':null
 c.ended=c.reason?'2025-05-08':null
 }
 localStorage.rows=JSON.stringify(rows)
 if(sessionStorage.fail){delete sessionStorage.fail;throw Error('lost response')}
 return {data:c}
 }}
 }}
}}
"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('BROWSER_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for w in (320,390,430):
  p=browser.new_page(viewport={'width':w,'height':844},is_mobile=True,has_touch=True)
  p.set_default_timeout(2600)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('dialog',lambda d:d.accept())
  p.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(content_type='application/javascript',body=mock))
  p.goto('http://127.0.0.1:8777/')
  def click(t): p.get_by_text(t,exact=True).first.click()
  def fill(n,v): p.fill('[name='+n+']',str(v))
  def fits(): assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll("dialog[open],section,details")].every(e=>e.scrollWidth<=e.clientWidth+1)')
  def set_odds():
   slider=p.locator('#odds-range')
   slider.focus()
   slider.press('Home')
   for _ in range(14): slider.press('ArrowRight')
   assert p.inner_text('#odds-value')=='2.3倍'
  def start():
   p.locator('[data-field=initial] [data-amount="10000"]').click()
   for _ in range(2):p.locator('[data-field=goal] [data-amount="10000"]').click()
   assert p.input_value('[name=goal]')=='20000'
   click('開始する')
  def race(hit):
   click('レース結果を記録');fits()
   fill('day','2025-05-01' if hit else '2025-05-08')
   if not hit: assert p.input_value('[name=track]')=='大井'
   p.select_option('[name=track]','大井' if hit else '中山')
   assert p.input_value('[name=ticket]')=='複勝'
   if hit:
    for amount in (1000,1000,1000,100,100):p.locator(f'[data-field=stake] [data-amount="{amount}"]').click()
    p.select_option('[name=ticket]','ワイド')
   else:p.locator('[data-field=stake] [data-amount="5000"]').click()
   p.select_option('[name=result]','的中' if hit else '不的中')
   assert p.is_visible('#odds')==hit
   if hit:set_odds()
   click('保存する')
  assert p.eval_on_selector_all('.home-entry','es=>es.map(e=>e.offsetHeight)')==[56,56]
  assert p.is_visible('#course-guide') and p.eval_on_selector('.home-visual','e=>e.naturalWidth>0')
  click('転がし');start();race(True);fits()
  assert p.inner_text('strong')=='14,160円'
  race(True);assert '登録済み' in p.inner_text('[role=alert]');click('キャンセル')
  p.reload();race(False);fits()
  assert '9,160円' in p.inner_text('summary')
  click('集計');fits()
  assert p.locator('tbody tr').count()==25 and ' '.join(p.locator('tbody').all_inner_texts()).count('—')==23
  click('過去の履歴');p.locator('summary').click();click('編集')
  p.select_option('[name=result]','的中');set_odds();click('保存する')
  assert '20,660円' in p.inner_text('summary') and '目標達成' in p.inner_text('summary')
  click('削除');assert '14,160円' in p.inner_text('summary')
  click('集計');assert ' '.join(p.locator('tbody').all_inner_texts()).count('—')==24
  click('過去の履歴');p.locator('summary').click();click('記録全体を削除')
  click('実践記録');start();click('任意終了');assert '任意終了' in p.inner_text('summary')
  click('実践記録');start();p.evaluate("sessionStorage.fail=1");race(True)
  assert p.inner_text('strong')=='14,160円' and p.locator('article').count()==1
  assert not errors,errors
  print('PASS',w)
