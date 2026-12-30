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
requests=[];writes=[]
def mock(route):
 req=route.request
 url=urlparse(req.url)
 if url.netloc==urlparse(base).netloc:return route.continue_()
 path=url.path.split('/sql/v3/')[-1]
 data={}
 if path=='login' or path=='me':data=dict(user=user,token=token)
 if path=='stores/1/employees':data={'employees':[]}
 if path=='companies':data={'companies':[dict(id=1,company_name='Merxenta',company_code='MER',status='ACTIVE')]}
 ctx=dict(success=True,user={'id':12},store={'id':1,'name':'Basai Store'},company={'id':1,'company_name':'Merxenta'},permissions=user['permissions'])
 if path=='dashboard-USER':data=dict(ctx,dashboard=dict(inventory={'inventory_value':125000},purchase=dict(pending_orders=1,received_orders=4,purchase_returns=0),sales=dict(pending_orders=2,completed_orders=4,sales_returns=None)))
 if path=='inventory-USER':
  data=dict(ctx,items=[dict(stock_id=101,product_name='Copper Wire',stock_status='GOOD',quantity=12,gst_percent=18,rate=100)],summary=dict(total_stock_value=1200,total_products=1),filters=dict(categories=[],stock_status=['GOOD']),pagination=dict(page=1,limit=20,total_items=1,total_pages=1,has_next_page=False,has_previous_page=False))
 if path=='companies/1/stores':data={'stores':[dict(id=1,company_id=1,name='Basai Store',code='CA-004',status='ACTIVE',type='store')]}
 if path.startswith('companies/1/stores/1/'):
  data={'success':True,'data':dict(rfqs=[],grns=[],suppliers=[],summary=dict(totalRFQs=18,approvedRFQs=10,pendingRFQs=6,rejectedRFQs=2,totalGRNs=3,approvedGRNs=2,pendingGRNs=1,totalSuppliers=10,totalInvoices=24),pagination=dict(page=1,total=0,totalPages=1))}
 if path in ['sales/clients-create','sales/qt-gen'] and req.method!='OPTIONS':
  assert req.method=='POST' and req.headers['authorization']=='Bearer '+token
  body=req.post_data_json;writes.append(body)
  assert 'branch_id' not in body and 'company_id' not in body
  if path=='sales/clients-create':
   assert set(body)==set('company_name contact_person phone email address po_number gst_number'.split())
   data=dict(success=True,client=dict(id=25,name=body['company_name'],client_type='CUSTOMER',client_code='BR1-0025',branch_id=1))
  else:
   assert 'gst_percent' not in body and 'quotation_id' not in body
   assert body['products']==[dict(stock_id=101,quantity=10,unit_price=100)]
   if body['directly_convert_to_so']:
    assert 'valid_till' not in body and body['client_id']==25
    data=dict(success=True,document_type='SALES_ORDER',quotation=None,sales_order=dict(id=152,client_id=25,branch_id=1,so_number='SO-1-0152',status='pending',total_amount=1180,gst_amount=180))
   else:
    assert 'valid_till' in body and 'billing_address' not in body
    data=dict(success=True,document_type='QUOTATION',quotation=dict(id=45,client_id=body['client_id'],branch_id=1,quotation_no='QT-1-0045',status='pending',total_amount=1180,gst_amount=180))
  return route.fulfill(status=201,json=data,headers={'access-control-allow-origin':'*'})
 if path in ['sales/items','sales/sales-orders','sales/packing-lists']:
  if req.method!='OPTIONS':assert req.headers['authorization']=='Bearer '+token
  q=parse_qs(url.query)
  record=dict(id=15,company_id=1,branch_id=1,client_id=100,so_number='SO-1-0015',customer_name='Meridian Electricals',status='partially_packed',created_at='2026-12-26',total_products='2',total_amount='26000',pending_packing_items='1',total_packing_lists='1')
  data=dict(success=True,pagination=dict(page=1,total=1,totalPages=1,limit=20))
  if path=='sales/items':data=dict(success=True,total=1,page=1,limit=100,data=[dict(stock_id=101,product_name='Copper Wire',category='Electrical',quantity=12,gst_percent=18,unit_price=100)])
  elif path=='sales/sales-orders':data.update(orders=[record])
  else:
   record.update(id=25,packing_number='PL-1-0025',sales_order_id=15,total_packages=2,status_label='Pending Approval',can_view_pl=True,can_download_pl=True,can_approve=True,can_reject=True)
   data.update(packing_lists=[record])
 if path=='sales/pl/25/json':data={'success':True,'remarks':'Dispatch ready'}
 if path=='sales/sales-orders/15/packing-form':data={'success':True,'instructions':'Verify stock'}
 if path=='sales/pl/25/pdf' and req.method=='GET':return route.fulfill(body=b'%PDF-1.4',content_type='application/pdf',headers={'access-control-allow-origin':'*'})
 if path.startswith('sales/packing-lists/25/') and req.method=='PATCH':
  assert user['role']=='super_admin'
  data={'success':True}
 if path=='sales/dashboard-user-sales':
  q=parse_qs(url.query);requests.append(q)
  assert req.headers.get('authorization')=='Bearer '+token
  company='company_id' in q
  clients=[]
  for i in range(7):
   orders=[dict(id=i*10+j+1,so_number='SO-2026-%04d'%(i*10+j+1),date='2026-12-26',value=1300000,status='confirmed' if not j else 'invoiced',pending_packing_items=2 if not j else 0,pending_dispatch_items=2,action_required=not j) for j in range(2)]
   clients.append(dict(client_id=i+100,customer_name=['Meridian Electricals','Delhi Hardware','Basai Industries','Kumar Trading','Apex Ltd','Orion','River'][i],client_code='BR1-000'+str(i),gst_number='06ABCDE1234F1Z5',company_id=1,branch_id=1,total_sales_orders=2,total_order_value=2600000,total_invoiced=1,pending_value=1300000,action_required_count=1,sales_orders=orders))
  if q.get('search'):clients=[v for v in clients if q['search'][0].lower() in json.dumps(v).lower()]
  size=int(q['limit'][0]);num=int(q['page'][0]);total=len(clients)
  clients=clients[(num-1)*size:num*size]
  data=dict(success=True,scope=dict(type='company' if company else 'branch',branch_id=None if company else 1,company_id=1),summary=dict(total_customers=200,pending_quotations=12,active_sales_orders=18,sales_returns=None),pagination=dict(total=total,page=num,limit=size,totalPages=(total+size-1)//size),customers=clients)
  if q.get('search')==['reject']:return route.fulfill(status=403,json={'message':'Forbidden'},headers={'access-control-allow-origin':'*'})
 route.fulfill(json=data,headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'})
def login():
 global p
 p=browser.new_page(viewport={'width':2048,'height':1194})
 p.set_default_timeout(15000);p.on('pageerror',lambda err:errors.append(str(err)))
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
 for label,value in [('Company Name','New Testing'),('Phone','9876543210'),('Contact Person','Testing'),('Email','test@example.com'),('Address','New Delhi'),('GST No.','06ABCDE1234F1Z5')]:p.locator('dialog').get_by_label(label,exact=False).first.fill(value)
if os.getenv('MATRIX'):
 exec(open('qa/matrix.py').read())
 browser.close();pw.stop();raise SystemExit()
login();goto_sales();snap('dashboard')
assert p.locator("header label").bounding_box()["x"]+p.locator("header label").bounding_box()["width"] < btn("Night theme").bounding_box()["x"]
for selector,expected in [('.metrics',342),('.toolbar',692),('.gridbox',783)]:
 rect=p.locator(selector).first.bounding_box()
 assert abs(rect['y']-expected)<=4 and abs(rect['x']-415)<=3,rect
print(p.locator('header,.heading,.switch,.metrics,.tabs,.toolbar,.gridbox').evaluate_all('els=>els.map(e=>[e.className.slice(0,15),e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])'))
click('Next page');btn('Orion').wait_for();assert requests[-1]['page']==['2']
click('Previous page');btn('Meridian Electricals').wait_for()
click('Meridian Electricals');snap('client')
click('View Details');p.keyboard.press('Escape')
click('SO-2026-0001');p.locator('.tabs').get_by_text('Delivery Challan').click()
p.locator('.tabs').get_by_text('Invoice').click()
p.go_back();p.locator('.tabs [aria-pressed=true]').filter(has_text='Delivery Challan').wait_for()
click('Sales Order');btn('Create PL').wait_for();snap('orders')
click('Create PL');p.get_by_text('Verify stock').wait_for();p.keyboard.press('Escape')
click('View PL');btn('PDF').wait_for();assert not btn('Approve').count()
click('View PL');p.get_by_text('Dispatch ready').wait_for();p.keyboard.press('Escape')
with p.expect_download() as intercepted:click('PDF')
assert intercepted.value.path().read_bytes().startswith(b'%PDF-')
click('Sales');click('Create Sale');snap('intake')
click('Add Product');assert p.get_by_label('Company Name').is_visible()
click('New Client');fillclient();p.locator('dialog button[type=submit],dialog button.primary').first.click()
p.get_by_text('Client created successfully',exact=False).wait_for()
p.get_by_label('Directly Convert to Sales Order').check()
assert not p.get_by_label('Valid Till').count()
p.get_by_label('Payment Terms').fill('Net 30')
click('Add Product');snap('requirements')
def product():
 p.get_by_label('Stock ID',exact=True).first.fill('101')
 p.get_by_label('Quantity',exact=True).first.fill('10')
 p.get_by_label('Unit price (₹)').first.fill('100')
product();click('Add Product');p.get_by_label('Stock ID',exact=True).last.fill('101')
click('Review');p.get_by_text('Combine duplicate stock IDs.').wait_for();click('Remove product 2')
click('Review');p.get_by_text('₹1,180',exact=True).first.wait_for();click('Create Sales Order');btn('SO-1-0152').wait_for();snap('newso')
click('Create PL')
p.get_by_label('Product',exact=True).first.fill('Cable')
p.get_by_label('Packing instructions').fill('One carton')
click('Save draft');snap('pl')
click('Review');click('Save draft');click('View');click('Create DC')
p.get_by_label('Transporter and vehicle').fill('Vehicle 22')
click('Save draft');snap('dc')
click('View');click('Create Invoice');p.get_by_label('Invoice terms').fill('30 days')
click('Save draft');snap('invoice')
click('Fill E-way bill');p.get_by_label('E-way bill number').fill('123456789012');click('Save draft')
click('View Invoice');p.get_by_text('E-way bill 123456789012').wait_for();p.keyboard.press('Escape')
with p.expect_download(timeout=15000) as pending:
 p.locator('.download').first.click()
assert pending.value.path().read_bytes()[:5]==b'%PDF-'
click('Sales');click('Create Return');p.locator('dialog .sales button').first.click();p.get_by_label('Return reason').fill('Wrong item');click('Save draft');snap('return')
click('Sales');click('Quotations');click('Create Quotation')
p.get_by_label('Company Name').select_option('100');p.get_by_label('Valid Till').fill('2027-05-01')
click('Add Product');product();click('Review');click('Create Quotation')
btn('QT-1-0045').wait_for();assert not btn('Convert to SO').count()
assert len(writes)==3;snap('quotation')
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
click('Open menu');p.get_by_role('dialog').get_by_text('Sales Order',exact=True).click();btn('Create PL').wait_for();snap('mobileOrders');assert p.locator('table.list tr').last.bounding_box()['height'] < 390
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
snap('admin');assert not btn('Create Customer').count() and not btn('Create Sale').count()
p.get_by_label("Sales scope").select_option("1")
p.wait_for_timeout(800)
assert requests[-1].get('branch_id')==['1'] and 'company_id' not in requests[-1],requests[-1]
assert not errors,errors
click('Packing List');btn('Approve').wait_for()
p.on('dialog',lambda d:d.accept())
for name in ['Approve','Reject']:
 with p.expect_response(lambda r:r.request.method=='PATCH' and r.url.endswith('/'+name.lower())):click(name)
print('Admin QA passed')
browser.close()
pw.stop()
