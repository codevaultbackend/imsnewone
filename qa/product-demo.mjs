// Local QA only. No production identity, credentials or inventory.
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

const seed = process.argv.includes("--seed");
const test = process.argv.includes("--test");
const host = "127.0.0.1";
const origin = "http://127.0.0.1:3101";
const path = "/sql/v3/";
const credentials = {email:"qa@example.com", password:"ExampleLogin123!"};
const permissions = {inventory:true, sales:false, purchase:false};
const user = {id:1, name:"Local QA", email:credentials.email, role:"user",
  company_name:"LOCAL TEST", store_name:"Demo store", is_active:true,
  branch_id:1, company_id:1, employee_code:"QA01", designation:"Tester", permissions, branches:[1]};
const context = {success:true, user, company:{id:1, company_name:user.company_name},
  store:{id:1,name:user.store_name},permissions};
const exp = Math.floor(Date.now()/1000)+28800;
const token = "local."+Buffer.from(JSON.stringify({exp})).toString("base64url")+"."+randomUUID();
if (!test) mkdirSync("data",{recursive:true});
const db = new DatabaseSync(test ? ":memory:" : "data/ims-product-demo.sqlite");
db.exec("CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY, code TEXT UNIQUE COLLATE NOCASE, details TEXT, picture BLOB)");
const list = () => db.prepare("SELECT id,details FROM items ORDER BY id DESC").all()
  .map(({id,details})=>({id,...JSON.parse(details)}));
const server = createServer(async (req,res)=>{
  const send=(status,body)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(body))};
  const fail=(status,message)=>send(status,{success:false,message});
  if(req.headers.host!==host+":"+server.address().port || (req.headers.origin && req.headers.origin!==origin)) return fail(403,"Local demo only");
  res.setHeader("Access-Control-Allow-Origin",origin);
  res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type, Accept");
  if(req.method==="OPTIONS"){res.writeHead(204);res.end();return}
  try {
    const route=req.url.split("?")[0];
    const chunks=[];
    let total=0;
    for await (const chunk of req) {
      total+=chunk.length;
      if(total>6*1024*1024)return fail(413,"File too large");
      chunks.push(chunk);
    }
    const body=Buffer.concat(chunks);
    if(route===path+"login" && req.method==="POST"){
      const input=JSON.parse(body);
      if(input.email!==credentials.email || input.password!==credentials.password)return fail(401,"Use local QA credentials");
      return send(200,{success:true,user,token});
    }
    if(req.headers.authorization!=="Bearer "+token || Date.now()>=exp*1000)return fail(401,"Restart the demo and log in");
    if(route===path+"me")return send(200,{...context,token});
    if(route===path+"dashboard-USER")return send(200,{...context,dashboard:{inventory:{inventory_value:0,total_items:list().length},purchase:null,sales:null}});
    if(route===path+"inventory-USER" && req.method==="GET"){
      const items=list(), n=items.length;
      return send(200,{...context,items,summary:{total_skus:n,total_items:n,total_quantity:items.reduce((a,b)=>a+Number(b.quantity),0),in_stock:n,low_stock:0,out_of_stock:0,total_stock_value:0},
        filters:{categories:["Wires & Cables","General"],stock_status:["in_stock","out_of_stock","low_stock"]},
        pagination:{page:1,limit:Math.max(n,20),total_items:n,total_pages:1,has_next_page:false,has_previous_page:false}});
    }
    if(route.startsWith("/api/inventory-in")&&req.method==="GET"){
      const rows=list();
      if(route==="/api/inventory-in/summary")return send(200,{success:true,data:{totalReceipts:rows.length,totalQuantity:rows.reduce((a,r)=>a+Number(r.quantity),0)}});
      if(route==="/api/inventory-in/products")return send(200,{success:true,data:{products:rows.map(r=>({productCode:r.item_code,productName:r.item_name,hsnCode:r.hsn,size:r.size,uom:r.unit,totalQuantity:r.quantity,receiptCount:1}))}});
      if(route==="/api/inventory-in")return send(200,{success:true,data:{inventoryIns:rows}});
      const item=rows.find(r=>String(r.id)===route.split("/").at(-1));
      return item?send(200,{success:true,data:item}):fail(404,"Receipt not found");
    }
    if(route!=="/api/inventory-in" || req.method!=="POST")return fail(404,"Outside local product demo");
    const json=req.headers["content-type"]?.includes("application/json");
    const form=json?new FormData():await new Response(body,{headers:{"Content-Type":req.headers["content-type"]||""}}).formData();
    if(json)for(const [k,v] of Object.entries(JSON.parse(body)))form.set(k,String(v));
    const data=Object.fromEntries([...form].filter(([,v])=>typeof v==="string").map(([k,v])=>[k,v.trim()]));
    const {productCode,productName,hsnCode,size,quantity,uom,category,subCategory,brand}=data;
    if(!productCode || !productName || !category || !uom || !Number.isFinite(Number(quantity)) || Number(quantity)<0.001)return fail(422,"Check code, name, category, unit and quantity");
    if(hsnCode && !/^\d{4,8}$/.test(hsnCode))return fail(422,"HSN requires 4 to 8 digits");
    if(size && (!Number.isFinite(Number(size)) || Number(size)<=0))return fail(422,"Enter a positive size");
    const image=form.get("productImage");
    if(image && (typeof image==="string" || image.size>5242880 || !["image/png","image/jpeg","image/webp"].includes(image.type)))return fail(422,"Invalid product image");
    const picture=image ? Buffer.from(await image.arrayBuffer()) : null;
    const item={item_name:productName,item_code:productCode,sku:productCode,hsn:hsnCode||null,size:size||null,quantity,unit:uom,category,sub_category:subCategory,brand,stock_status:"in_stock",specifications:data,image_bytes:picture?.length||0};
    const result=db.prepare("INSERT INTO items(code,details,picture) VALUES(?,?,?) ON CONFLICT(code) DO NOTHING").run(productCode,JSON.stringify(item),picture);
    if(!result.changes)return fail(409,"Product code already exists");
    return send(201,{success:true,item:{id:result.lastInsertRowid,...item}});
  } catch {return fail(400,"Check request body and multipart fields")}
});
await new Promise(resolve=>server.listen(test||seed?0:8107,host,resolve));
const base="http://"+host+":"+server.address().port;
if(seed && !test){
  try {
    const login=await fetch(base+path+"login",{method:"POST",body:JSON.stringify(credentials)});
    assert.equal(login.status,200);
    const headers={Authorization:"Bearer "+(await login.json()).token};
    const code="QA-CU-025";
    const read=async()=>{
      const res=await fetch(base+path+"inventory-USER",{headers});
      assert.equal(res.status,200);
      return (await res.json()).items.filter(row=>row.item_code===code);
    };
    if(!(await read()).length){
      const body=new FormData();
      for(const [key,val] of Object.entries({productName:"QA Test Copper Wire",productCode:code,category:"Wires & Cables",subCategory:"Building Wires",brand:"Polycab",hsnCode:"85444999",size:"2.5",quantity:"10",uom:"Mtr"}))body.set(key,val);
      const response=await fetch(base+"/api/inventory-in",{method:"POST",headers,body});
      assert.equal(response.status,201);
      console.log("POST /api/inventory-in: 201 Created");
    }else console.log("Already exists. Skipped POST.");
    const rows=await read();
    assert.equal(rows.length,1);
    const {id,item_code,item_name,hsn,size,quantity,unit}=rows[0];
    assert.deepEqual([item_name,hsn,size,quantity,unit],["QA Test Copper Wire","85444999","2.5","10","Mtr"]);
    console.table([{id,item_code,item_name,hsn,size,quantity,unit}]);
    console.log("PASS: inventory-USER returned exactly one matching product.");
  }finally{server.close();db.close()}
}else if(test){
  try{
    const call=(route,options={})=>fetch(base+path+route,options);
    assert.equal((await call("inventory-USER")).status,401);
    const login=await (await call("login",{method:"POST",body:JSON.stringify(credentials)})).json();
    const headers={Authorization:"Bearer "+login.token};
    const form=new FormData();
    for(const [k,v] of Object.entries({productName:"QA Test Copper Wire",productCode:"TEST-001",category:"Wires & Cables",hsnCode:"85444999",size:"2.5",quantity:"10",uom:"Mtr"}))form.set(k,v);
    form.set("productImage",new Blob(["demo"],{type:"image/png"}),"demo.png");
    const create=()=>fetch(base+"/api/inventory-in",{method:"POST",headers,body:form});
    assert.equal((await create()).status,201);
    assert.equal((await create()).status,409);
    form.set("hsnCode","bad");
    assert.equal((await create()).status,422);
    const {items}=await (await call("inventory-USER",{headers})).json();
    assert.equal(items.length,1);
    assert.deepEqual([items[0].hsn,items[0].size,items[0].quantity,items[0].image_bytes],["85444999","2.5","10",4]);
    console.table(items.map(({item_name,hsn,size,quantity,unit})=>({item_name,hsn,size,quantity,unit})));
    console.log("PASS: login, authorization, create, image bytes, duplicate, invalid HSN, inventory read");
  }finally{server.close();db.close()}
}else{
  console.log("Local QA only | "+origin+"/login | "+credentials.email+" | "+credentials.password);
  const child=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","-H",host,"-p","3101"],{stdio:"inherit",env:{...process.env,NEXT_PUBLIC_IMS_API_URL:base,NEXT_PUBLIC_PRODUCT_CREATE:"/api/inventory-in",NEXT_PUBLIC_PRODUCT_UPDATE:"",NEXT_PUBLIC_PRODUCT_DELETE:""}});
  child.on("exit",code=>{server.close();db.close();process.exitCode=code??0});
}
