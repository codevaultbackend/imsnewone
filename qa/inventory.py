"""Run against the isolated product demo on a fresh test database."""
from playwright.sync_api import sync_playwright
import os,time
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--no-sandbox"])
 p=b.new_page(viewport=dict(width=2048,height=1284))
 p.set_default_timeout(8000)
 p.on("pageerror",lambda err:print(err))
 p.on("response",lambda r:print(r.status,r.url) if ":8107" in r.url else None)
 p.goto("http://127.0.0.1:3101/login")
 p.locator('input[type=email]').fill('qa@example.com')
 p.locator('input[type=password]').fill('ExampleLogin123!')
 p.locator('button[type=submit]').click()
 p.get_by_role('link',name='Inventory',exact=True).first.click()
 def click(title):p.get_by_role("button",name=title,exact=True).first.click()
 def check(name):
  for width in [2048,1440,1280,1024,768,390,360,320]:
   p.set_viewport_size(dict(width=width,height=1000))
   p.wait_for_timeout(120)
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(name,width)
   if os.getenv("CAPTURE") and width in (2048,360):p.screenshot(path=os.path.join(os.environ['CAPTURE'],name+str(width)+'.png'),full_page=True)
  p.set_viewport_size(dict(width=1440,height=1000))
 click('Add New Item')
 click('Add New Row')
 stamp=str(time.time_ns())
 for i in (1,2):
  for k,v in dict(product_name='Copper Cable '+str(i),product_code='QA-'+stamp+str(i),category='Wires & Cables',sub_category='Building Wires',hsn_code="85444999",size=str(i*2.5),quantity='10',uom='Mtr',brand='Havells').items():p.locator('[name="'+str(i)+'-'+k+'"]').fill(v)
 p.locator("form fieldset").first.evaluate("e=>e.parentElement.scrollLeft=0")
 check('multi')
 click('Save Products')
 p.locator('table').get_by_text('Copper Cable 2',exact=True).first.wait_for()
 assert p.get_by_text('2.5',exact=True).first.is_visible()
 assert p.get_by_text('85444999',exact=True).count()>=2
 check("listed")
 click("Inventory overview")
 p.get_by_text('Copper Cable 1',exact=True).first.wait_for()
 check("overview")
 assert p.locator('th').all_text_contents()[2:5]==['Quantity','Units','Size (Sq.mm)']
 assert p.locator('td[data-label="Units"]').first.inner_text()=="Mtr"
 assert p.locator('td[data-label="Size (Sq.mm)"]').last.inner_text()=="2.5"
 click('Inventory IN')
 p.get_by_text('Copper Cable 2',exact=True).first.wait_for()
 check('receipts')
 click('View')
 p.get_by_text('Receipt details',exact=True).wait_for()
 p.get_by_text('Copper Cable 2',exact=True).first.wait_for()
 click('Receipts')
 click('Products received')
 p.get_by_text('Copper Cable 2',exact=True).first.wait_for()
 check('products')
 click('Summary')
 p.get_by_text('20',exact=True).first.wait_for()
 check('summary')
 print("PASS inventory")
 b.close()
