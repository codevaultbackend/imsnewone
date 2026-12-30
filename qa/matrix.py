# Executed by sales.py with MATRIX=1. All external traffic is intercepted.
def menu(side):
 return side.locator(':scope > a, :scope > div.sales-nav > button:first-child').evaluate_all('els => els.map(el=>el.getAttribute("aria-label"))')
def widthcheck(w,view):
 p.set_viewport_size({'width':w,'height':810})
 p.wait_for_timeout(50)
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,view,'page overflow')
 if w>=1024:
  rail=p.locator('aside').first
  assert rail.is_visible()
  assert rail.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(w,view,'rail overflow')
  assert p.locator('aside [aria-current=page]').count()==1,(view,'active link')
 else:assert btn('Open menu').is_visible()
for mask in ([] if os.getenv("MATRIX")=="admin" else [7,0,1,2,3,4,5,6]):
 sales,purchase,inventory=[bool(mask & b) for b in (1,2,4)]
 user.update(permissions=dict(sales=sales,purchase=purchase,inventory=inventory))
 login()
 nav=p.locator('aside nav').first
 nav.wait_for()
 expected=['Dashboard']+(['Inventory'] if inventory else [])+(['RFQ'] if purchase or sales else [])+(['GRN','Purchase'] if inventory or purchase else [])+(['Sales'] if sales else [])+(['Reports'] if mask else [])
 for label in expected:
  if label!='Dashboard':
   nav.get_by_role('link',name=label,exact=True).click()
   p.wait_for_url('**/workspace/user/'+label.lower())
  nav.locator('[aria-current=page]').first.wait_for()
  p.wait_for_timeout(225)
  assert menu(nav)==expected,(label,mask,menu(nav),expected)
  assert nav.locator('[aria-current=page]').first.get_attribute('aria-label')==label
  assert not p.locator('main [role=alert]').count(),p.locator('main').inner_text()[:300]
  if label=='RFQ': assert btn('Create New RFQ').is_visible()==purchase
  if label=='Sales' and not inventory:
   click('Create Sale');p.get_by_label('Company Name').select_option('100');click('Add Product');p.get_by_text('Choose a stock ID',exact=False).wait_for();click('Cancel')
  for w in ([2048,1440,1280,1024,768,390,360] if mask==7 else [1440,360]):
   widthcheck(w,label)
   if mask==7 and w in (1440,360) and os.getenv('CAPTURE'):p.screenshot(path=os.path.join(os.environ['CAPTURE'],label+str(w)+'.png'),full_page=True)
  click('Open menu')
  drawer=p.locator('dialog nav')
  drawer.wait_for()
  assert menu(drawer)==expected
  p.keyboard.press('Escape')
  widthcheck(1440,label)
  click('Collapse sidebar')
  assert menu(nav)==expected and nav.locator('a span').count()==0
  widthcheck(1440,label)
  click('Expand sidebar')
 print('PASS',mask,expected,flush=True)
 p.close()
assert not errors,errors
user.update(role='super_admin',company_id=None,branch_id=None,branches=['ALL'])
login()
click('View Company')
for label in ('Dashboard','Store Overview','Employee Management','Sales'):
 nav=p.locator('aside nav').first
 if label!='Dashboard':nav.get_by_role('link',name=label,exact=True).click()
 nav.locator('[aria-current=page][aria-label="'+label+'"]').wait_for()
 p.wait_for_timeout(450)
 for w in [1440,1024,768,360]:
  widthcheck(w,label)
  if w==1440 and os.getenv('CAPTURE'):p.screenshot(path=os.path.join(os.environ['CAPTURE'],'admin'+label.replace(' ','')+'.png'),full_page=True)
 click('Open menu');p.locator('dialog nav').wait_for();p.keyboard.press('Escape')
 widthcheck(1440,label)
 click('Collapse sidebar');widthcheck(1440,label);click('Expand sidebar')
 print('PASS admin',label,flush=True)
assert not errors,errors
