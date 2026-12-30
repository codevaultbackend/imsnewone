"""Production browser regression with synthetic IMS responses. Run from project root."""
from playwright.sync_api import sync_playwright
import os,time,json,base64
from urllib.parse import urlparse,parse_qs
base=os.getenv('TEST_URL','http://127.0.0.1:3101')
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
errors=[]
user=dict(id=12,name='Gustavo Xavier',email='test@example.com',role='user',company_name='Merxenta',is_active=True,branch_id=1,company_id=1,employee_code=None,designation=None,permissions=dict(sales=True,inventory=True,purchase=True),branches=[1])
token='test.'+base64.urlsafe_b64encode(json.dumps({'exp':int(time.time())+3600}).encode()).decode().rstrip('=')+'.test'
requests=[]
def mock(route):
 req=route.request
 url=urlparse(req.url)
 if url.netloc==urlparse(base).netloc:return route.continue_()
 path=url.path.split('/sql/v3/')[-1]
 data={}
 if path=='login' or path=='me':data=dict(user=user,token=token)
 if path=='companies':data={'companies':[dict(id=1,company_name='Merxenta',company_code='MER',status='active')]}
 if path=='sales/sales/dashboard':
  q=parse_qs(url.query);requests.append(q)
  assert req.headers.get('authorization')=='Bearer '+token
  company='company_id' in q
  clients=[]
  for i in range(7):
   orders=[dict(id=i*10+j+1,so_number='SO-2026-%04d'%(i*10+j+1),date='2026-12-26',value=1300000,status='confirmed' if not j else 'invoiced',pending_packing_items=2 if not j else 0,pending_dispatch_items=2,action_required=not j) for j in range(2)]
   clients.append(dict(client_id=i+100,customer_name=['Meridian Electricals','Delhi Hardware','Basai Industries','Kumar Trading','Apex Ltd','Orion','River'][i],client_code='BR1-000'+str(i),gst_number='06ABCDE1234F1Z5',company_id=1,branch_id=1,total_sales_orders=2,total_order_value=2600000,total_invoiced=1,pending_value=1300000,action_required_count=1,sales_orders=orders))
  if q.get('search'):clients=[v for v in clients if q['search'][0].lower() in json.dumps(v).lower()]
  data=dict(success=True,scope=dict(type='company' if company else 'branch',branch_id=None if company else 1,company_id=1),summary=dict(total_customers=200,pending_quotations=12,active_sales_orders=18,sales_returns=None),pagination=dict(total=len(clients),page=1,totalPages=1),customers=clients)
  if q.get('search')==['reject']:return route.fulfill(status=403,json={'message':'Forbidden'},headers={'access-control-allow-origin':'*'})
 route.fulfill(json=data,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'})
def login():
 global p
 p=browser.new_page(viewport={'width':2048,'height':1194})
 p.set_default_timeout(4000);p.on('pageerror',lambda err:errors.append(str(err)))
 p.route('**/*',mock)
 p.goto(base+'/login')
 p.locator('input[type=email]').fill(user['email']);p.locator('input[type=password]').fill('ExampleLogin123!')
 p.locator('button[type=submit]').click()
 p.wait_for_url('**/workspace/**')
def btn(t):return p.get_by_role('button',name=t,exact=True).first
def click(t):btn(t).click()
def snap(name):
 p.wait_for_timeout(200)
 if os.getenv('CAPTURE'):p.screenshot(path=os.path.join(os.environ['CAPTURE'],name+'.png'),full_page=True)
 print(name,p.url,p.locator('body').inner_text()[-130:],flush=True)
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
def goto_sales():
 p.get_by_role('link',name='Sales',exact=True).first.click()
 p.locator('.metrics').wait_for()
 p.get_by_text('Meridian Electricals',exact=True).first.wait_for()
def fillclient():
 for label,value in [('Company Name','New Testing'),('Phone','9876543210'),('Contact Person','Testing'),('Email','test@example.com'),('Address','New Delhi'),('GST No.','06ABCDE1234F1Z5')]:p.get_by_label(label,exact=False).first.fill(value)
login();goto_sales();snap('dashboard')
for selector,expected in [('.metrics',407),('.toolbar',757),('.gridbox',848)]:
 rect=p.locator(selector).first.bounding_box()
 assert abs(rect['y']-expected)<=4 and abs(rect['x']-415)<=3,rect
print(p.locator('header,.heading,.switch,.metrics,.tabs,.toolbar,.gridbox').evaluate_all('els=>els.map(e=>[e.className.slice(0,15),e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])'))
click('Meridian Electricals');snap('client')
click('View Details');p.keyboard.press('Escape')
click('SO-2026-0001');p.locator('.tabs').get_by_text('Delivery Challan').click()
p.locator('.tabs').get_by_text('Invoice').click()
p.go_back();p.locator('.tabs [aria-pressed=true]').filter(has_text='Delivery Challan').wait_for()
click('Sales Order');snap('orders')
click('Sales');click('Create Sale');snap('intake')
click('Add Product');assert p.get_by_label('Company Name').is_visible()
p.get_by_label('Company Name').fill('Preserve')
click('New Client');p.keyboard.press('Escape')
assert p.get_by_label('Company Name').input_value()=='Preserve'
fillclient();click('Add Product');snap('requirements')
p.get_by_label('Product',exact=True).first.fill('Cable')
p.get_by_label('Quantity').first.fill('10')
p.get_by_label('Rate (₹)').first.fill('100')
p.get_by_label('GST (%)').first.fill('18')
click('Review');p.get_by_text('₹1,180',exact=False).first.wait_for();click('Save draft');snap('newso')
click('Create PL')
p.get_by_label('Packing instructions').fill('One carton')
click('Save draft');snap('pl')
click('Review');click('Save draft');click('View');click('Create DC')
p.get_by_label('Transporter and vehicle').fill('Vehicle 22')
click('Save draft');snap('dc')
click('View');click('Create Invoice');p.get_by_label('Invoice terms').fill('30 days')
click('Save draft');snap('invoice')
click('Fill E-way bill');p.get_by_label('E-way bill number').fill('123456789012');click('Save draft')
click('View Invoice');p.get_by_text('E-way bill 123456789012').wait_for();p.keyboard.press('Escape')
with p.expect_download(timeout=10000) as pending:
 p.locator('.download').first.click()
assert pending.value.path().read_bytes()[:5]==b'%PDF-'
click('Sales');click('Create Return');p.locator('dialog .sales button').first.click();p.get_by_label('Return reason').fill('Wrong item');click('Save draft');snap('return')
click('Sales');click('Create Customer');fillclient();click('Save draft')
p.get_by_text('New Testing saved',exact=False).wait_for()
click('Quotations');click('Create Quotation');fillclient();click('Add Product')
p.get_by_label('Product',exact=True).first.fill('Sheet');click('Review');click('Save draft')
click('Convert to SO');click('Save draft');snap('converted')
click('Sales');click('Next page');p.get_by_text('Showing 6',exact=False).wait_for()
click('Previous page')
click('Filters');p.locator('select[name=status]').select_option(label='Invoiced');click('Apply')
click('Date');p.get_by_label('From').fill('2026-12-30');p.get_by_label('To',exact=True).fill('2026-12-01');click('Apply');p.locator("dialog [role=alert]").wait_for();click('Reset')
p.get_by_label('Search records').fill('reject');btn('Retry').wait_for()
p.get_by_label('Search records').fill('Meridian');btn('Meridian Electricals').wait_for()
p.get_by_label('Search records').fill('');click('Night theme');click('Collapse sidebar');snap('dark')
click('Sales menu');p.locator('dialog').get_by_text('Sales Order',exact=True).click();click('Expand sidebar')
click('Sales')
for width in [1440,1280,1024,768,390,360]:
 p.set_viewport_size(dict(width=width,height=820));snap('view'+str(width))
click('Open menu');p.get_by_role('dialog').get_by_text('Sales Order',exact=True).click();snap('mobileOrders');assert p.locator('table.list tr').last.bounding_box()['height'] < 390
click('Open menu');p.get_by_role('dialog').get_by_text('Sales',exact=True).click();click('Create Sale');snap('mobileForm')
assert all(not ('company_id' in q or 'branch_id' in q) for q in requests)
assert not errors,errors
print('Employee QA passed')
p.close()
user.update(role='super_admin',branch_id=None,company_id=None,branches=['ALL'])
login()
snap('companies')
click('View Company')
goto_sales()
assert requests[-1].get('company_id')==['1'] and 'branch_id' not in requests[-1]
snap('admin')
p.evaluate("history.pushState(null,'','?store=1')")
p.wait_for_timeout(800)
assert requests[-1].get('branch_id')==['1'] and 'company_id' not in requests[-1],requests[-1]
assert not errors,errors
print('Admin QA passed')
browser.close()
pw.stop()
