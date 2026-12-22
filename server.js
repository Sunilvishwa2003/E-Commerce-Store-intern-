const http = require('node:http')
const fs = require('node:fs')
const crypto = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')
const jwt = require('jsonwebtoken')
const { PORT = 3000, NODE_ENV, JWT_SECRET, ADMIN_PASSWORD, DB_PATH = 'store.db' } = process.env
const production = NODE_ENV === 'production'
if (production && (!(JWT_SECRET?.length >= 32) || !(ADMIN_PASSWORD?.length >= 12)))
  throw Error('Set JWT_SECRET and ADMIN_PASSWORD before deployment')
const key = JWT_SECRET || crypto.randomBytes(32)
const db = new DatabaseSync(DB_PATH)
const sql = query => db.prepare(query)
db.exec(`
  CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, hash TEXT, admin INTEGER);
  CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, category TEXT, price INTEGER, stock INTEGER, image TEXT, badge TEXT);
  CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user INTEGER, name TEXT, address TEXT, phone TEXT, items TEXT, total INTEGER, status TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
`)
function hash(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password,salt,64).toString('hex')
}
sql('INSERT INTO users(email,hash,admin) VALUES(?,?,1) ON CONFLICT(email) DO UPDATE SET hash=excluded.hash,admin=1')
  .run('admin@volt.test',hash(ADMIN_PASSWORD || 'VoltDemo123!'))
if (!sql("SELECT * FROM sqlite_sequence WHERE name='products'").get()) {
  const catalog = [
    ['Studio Pro','Headphones',3499,2,'Deal'], ['Pulse Watch','Watches',4999,7,'New'],
    ['Boom Mini','Speakers',2499,5,''], ['Air Buds','Earbuds',1799,6,'New'],
    ['Cloud Wireless','Headphones',2999,11,'New'], ['Orbit Classic','Watches',1999,3,'Deal'],
    ['Bass Go','Speakers',3999,9,'Deal'], ['Mono Wired','Headphones',899,8,''],
    ['Sonic Max','Headphones',4499,1,'Deal'], ['Retro On-Ear','Headphones',2499,10,'']
  ]
  for (const [name,category,price,image,badge] of catalog)
    sql('INSERT INTO products(name,category,price,stock,image,badge) VALUES(?,?,?,20,?,?)')
      .run(name,category,price,'/assets/'+image+'.jpg',badge)
}
function check(ok, message='Check your input', status=400) {
  if (!ok) throw Object.assign(Error(message),{status})
}
function field(value,max=100) {
  check(typeof value==='string' && value.trim() && value.length<=max)
  return value.trim()
}
function checkout(user,body) {
  const {cart} = body
  check(Array.isArray(cart) && cart.length && cart.length<=100)
  db.exec('BEGIN IMMEDIATE')
  try {
    let total=0
    const items=cart.map(({id,qty,price})=>{
      check(Number.isSafeInteger(id) && Number.isInteger(qty) && qty>0 && qty<=999)
      const p=sql('SELECT * FROM products WHERE id=?').get(id)
      check(p && p.stock>=qty && p.price===price,'Stock or price changed. Refresh your cart.',409)
      sql('UPDATE products SET stock=stock-? WHERE id=?').run(qty,id)
      total+=qty*p.price
      return {id,name:p.name,price:p.price,qty}
    })
    check(/^[+\d ()-]{7,20}$/.test(field(body.phone)))
    const result=sql("INSERT INTO orders(user,name,address,phone,items,total,status) VALUES(?,?,?,?,?,?,'Placed')")
      .run(user.id,field(body.name),field(body.address,500),body.phone,JSON.stringify(items),total)
    db.exec('COMMIT')
    return {id:result.lastInsertRowid,total}
  } catch(e) { db.exec('ROLLBACK'); throw e }
}
async function api(req,res,path) {
  const method=req.method
  const token=req.headers.cookie?.match(/(?:^|; *)volt=([^;]+)/)?.[1]
  let user
  if(token) {
    try { user=sql('SELECT id,email,admin FROM users WHERE id=?').get(jwt.verify(token,key,{algorithms:['HS256']}).id) } catch {}
  }
  if(method==='GET' && path==='/api/shop')
    return {user,products:sql('SELECT * FROM products ORDER BY id').all()}
  let b={}
  if(method!=='GET'){
    check(req.headers['content-type']==='application/json')
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){raw+=chunk;check(raw.length<=32000)}
    try { b=JSON.parse(raw) } catch { check(false) }
    check(b && typeof b==='object')
  }
  const cookie=(value,seconds)=>res.setHeader('Set-Cookie','volt='+value+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+seconds+(production?'; Secure':''))
  if(method==='POST' && path==='/api/logout'){cookie('',0);return {}}
  if(method==='POST' && ['/api/register','/api/login'].includes(path)){
    const email=field(b.email,200).toLowerCase()
    check(/^\S+@\S+\.\S+$/.test(email),'Enter a valid email')
    check(typeof b.password==='string' && b.password.length>=8 && b.password.length<=128,'Use 8–128 characters')
    let account=sql('SELECT * FROM users WHERE email=?').get(email)
    if(path==='/api/register'){
      check(!account,'Email already in use',409)
      account=sql('INSERT INTO users(email,hash,admin) VALUES(?,?,0) RETURNING id').get(email,hash(b.password))
    } else check(account && hash(b.password,account.hash.split(':')[0])===account.hash,'Incorrect email or password',401)
    cookie(jwt.sign({id:account.id},key,{expiresIn:'8h'}),28800)
    return {}
  }
  check(user,'Sign in first',401)
  if(path==='/api/orders'){
    if(method==='POST')return checkout(user,b)
    if(method==='GET')return user.admin ? sql('SELECT * FROM orders ORDER BY id DESC').all() :
      sql('SELECT * FROM orders WHERE user=? ORDER BY id DESC').all(user.id)
  }
  check(user.admin,'Admin access required',403)
  const id=Number(path.split('/').pop())
  if(method==='PUT' && /^\/api\/orders\/\d+$/.test(path)){
    check(['Placed','Processing','Shipped','Delivered'].includes(b.status))
    check(sql('UPDATE orders SET status=? WHERE id=?').run(b.status,id).changes)
    return {}
  }
  if(/^\/api\/products\/\d+$/.test(path)){
    if(method==='DELETE'){check(sql('DELETE FROM products WHERE id=?').run(id).changes);return {}}
    if(method==='PUT'){
      check(Number.isInteger(b.price) && b.price>0 && b.price<=1000000 && Number.isInteger(b.stock) && b.stock>=0 && b.stock<=9999)
      check(['New','Deal',''].includes(b.badge) && /^(https:\/\/|\/assets\/\d+\.jpg$)/.test(field(b.image,1500)))
      const args=[field(b.name,80),field(b.category,40),b.price,b.stock,b.image,b.badge]
      if(id)check(sql('UPDATE products SET name=?,category=?,price=?,stock=?,image=?,badge=? WHERE id=?').run(...args,id).changes)
      else sql('INSERT INTO products(name,category,price,stock,image,badge) VALUES(?,?,?,?,?,?)').run(...args)
      return {}
    }
  }
  check(false,'Not found',404)
}
module.exports=http.createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  try {
    if(path.startsWith('/api/')){
      res.setHeader('Content-Type','application/json')
      return res.end(JSON.stringify(await api(req,res,path)))
    }
    const file=path==='/'?'/index.html':path
    if(!/^\/(index\.html|style\.css|app\.js|assets\/\d+\.jpg)$/.test(file) || !fs.existsSync('public'+file)){
      res.writeHead(404);return res.end()
    }
    res.setHeader('Content-Type',({html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',jpg:'image/jpeg'})[file.split('.').pop()])
    fs.createReadStream('public'+file).pipe(res)
  } catch(e){
    res.statusCode=e.status||500
    if(!e.status) console.error(e)
    res.end(JSON.stringify({error:e.status?e.message:'Server error'}))
  }
}).listen(Number(PORT),production?'0.0.0.0':'127.0.0.1',()=>console.log('Volt on port '+PORT))
