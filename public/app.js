const $ = s => document.querySelector(s)
const dialog=$('dialog'), search=$('input')
const paths={
  bag:'M4 7h16l1 14H3L4 7Z M8 9V6a4 4 0 0 1 8 0v3',
  user:'M17 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0M3 22a9 8 0 0 1 18 0',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
}
const icon=k=>`<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
document.querySelectorAll('i').forEach(i=>i.innerHTML=icon(i.dataset.icon))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>'₹'+n.toLocaleString('en-IN')
const btn=(act,label,id='',cls='')=>`<button type="button" data-act="${act}" data-id="${esc(id)}" class="${cls}">${label}</button>`
const pic=p=>`<img src="${esc(p.image)}" alt="${esc(p.name)}">`
let products=[], user, category='', pending=false, timer
let cart=JSON.parse(localStorage.cart||'{}')
const find=id=>products.find(p=>p.id===Number(id))
const lines=()=>products.filter(p=>cart[p.id])
const total=()=>lines().reduce((n,p)=>n+p.price*cart[p.id],0)
function toast(s){
  clearTimeout(timer)
  $('#toast').textContent=s
  timer=setTimeout(()=>$('#toast').textContent='',2300)
}
function show(title,html){
  $('#content').innerHTML='<h2>'+esc(title)+'</h2>'+html+'<p role="alert" id="error"></p>'
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
function fail(e){if(dialog.open)$('#error').textContent=e.message;else toast(e.message)}
async function api(path,method='GET',data={}){
  const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(data)})
  const value=await r.json()
  if(!r.ok)throw Error(value.error)
  return value
}
async function refresh(){
  const data=await api('shop')
  products=data.products
  user=data.user
  render()
}
// Display products matching the category and search box.
function render(){
  localStorage.cart=JSON.stringify(cart)
  $('#count').textContent=lines().reduce((n,p)=>n+cart[p.id],0)
  $('h1').textContent=search.value?'Search results':'Shop electronics'
  $('#categories').innerHTML=['',...new Set(products.map(p=>p.category))].map(c=>btn('category',esc(c||'All products'),c,'pill '+(category===c?'active':''))).join('')
  const list=products.filter(p=>(!category||p.category===category) &&
    (p.name+' '+p.category).toLowerCase().includes(search.value.trim().toLowerCase()))
  $('#grid').innerHTML=list.map(p=>`<article>
    <button class="product" data-act="detail" data-id="${p.id}"><span class="photo">${pic(p)}</span>
    <strong>${esc(p.name)}</strong>${money(p.price)}</button>
    ${p.badge?`<span class="badge ${p.badge}">${p.badge}</span>`:''}
    <button class="add" data-act="add" data-id="${p.id}" aria-label="Add ${esc(p.name)} to cart" ${p.stock?'':'disabled'}>${p.stock?'Add to cart':'Sold out'}</button>
    </article>`).join('')||'<p>No products here yet.</p>'+btn('reset','Show all products')
}
search.oninput=render

// Cart and account screens
function bag(){
  show('Your cart',lines().length?lines().map(p=>`<div class="row">${pic(p)}<strong>${esc(p.name)}<br>${money(p.price*cart[p.id])}</strong>
    <div class="qty">${btn('minus','−',p.id)}${cart[p.id]}${btn('add','+',p.id)}</div>${btn('remove','Remove',p.id)}</div>`).join('')+
    '<h3>Total '+money(total())+'</h3>'+btn('checkout','Checkout','','dark'):
    '<p>Your cart is empty.</p>'+btn('close','Continue shopping','','dark'))
}
const input=(name,title,type='text',value='',attrs='')=>`<label>${title}<input required name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`
const form=(action,fields,label,id='')=>`<form data-id="${id}" id="${action}">${fields}<button class="dark">${label}</button></form>`
function auth(register=false){
  show(register?'Create account':'Sign in',form(register?'register':'login',input('email','Email','email')+input('password','Password','password','','minlength="8" maxlength="128" placeholder="At least 8 characters"'),register?'Create account':'Sign in')+
    btn(register?'login':'register',register?'Already registered? Sign in':'New here? Create account'))
}
function account(){
  if(!user)return auth()
  show(user.admin?'Admin dashboard':'My account','<p>'+esc(user.email)+'</p>'+
    (user.admin?btn('inventory','Manage products','','dark'):'')+
    btn('orders',user.admin?'Manage orders':'My orders','','dark')+btn('logout','Sign out'))
}
function checkout(){
  if(!user){pending=true;return auth()}
  if(!lines().length)return bag()
  show('Checkout',form('checkout',input('name','Full name')+input('phone','Phone','tel')+
    '<label>Delivery address<textarea name="address" required placeholder="Street, city, state and PIN code"></textarea></label>'+
    '<p>Free delivery · Cash on delivery</p><strong>Total '+money(total())+'</strong>','Place order'))
}
// Admin screens. The server checks permissions for every change.
function inventory(){
  show('Manage products',btn('edit','Add product',0,'dark')+products.map(p=>`<div class="row">${pic(p)}<strong>${esc(p.name)}<br>${money(p.price)} · ${p.stock} left</strong>${btn('edit','Edit',p.id)}${btn('delete','Delete',p.id)}</div>`).join('')+btn('account','Back','','dark'))
}
const options=(arr,current)=>arr.map(s=>`<option ${s===current?'selected':''} value="${s}">${s||'None'}</option>`).join('')
function edit(p={id:0,image:'/assets/2.jpg'}){
  show(p.id?'Edit product':'Add product',form('product',input('name','Product name','text',p.name)+input('category','Category','text',p.category)+
    input('price','Price (₹)','number',p.price,'min="1"')+input('stock','Stock','number',p.stock,'min="0"')+
    input('image','Image path or HTTPS URL','text',p.image)+'<label>Badge<select name="badge">'+options(['','Deal','New'],p.badge)+'</select></label>','Save product',p.id))
}
async function orders(){
  const data=await api('orders')
  show(user.admin?'Manage orders':'My orders', (data.map(o=>`<div class="row"><strong>#${o.id} · ${money(o.total)}</strong>${esc(o.status)}</div>
    <p>${esc(o.name)} · ${esc(o.phone)}<br>${esc(o.address)}</p>
    <p>${JSON.parse(o.items).map(i=>esc(i.name)+' × '+i.qty).join(', ')}</p>
    ${user.admin?form('status','<select name="status">'+options(['Placed','Processing','Shipped','Delivered'],o.status)+'</select>','Update status',o.id):''}`).join('')||'<p>No orders yet.</p>')+btn('account','Back'))
}
dialog.onclose=()=>pending=false
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]')
  if(!b)return
  const {act,id}=b.dataset,p=find(id)
  try{
    switch(act){
      case 'close':return dialog.close()
      case 'reset':search.value='';category='';return render()
      case 'category':category=id;return render()
      case 'detail':return show(p.name,pic(p)+'<p>'+esc(p.category)+' · '+p.stock+' in stock</p><h3>'+money(p.price)+'</h3>'+(p.stock?btn('add','Add to cart',id,'dark'):'Sold out'))
      case 'bag':return bag()
      case 'add':case 'minus':case 'remove':
        const qty=act==='remove'?0:(cart[id]||0)+(act==='add'?1:-1)
        if(qty>Math.min(p.stock,999))throw Error('Stock limit reached')
        if(qty)cart[id]=qty;else delete cart[id]
        render()
        return dialog.open?bag():toast(p.name+' added to cart')
      case 'checkout':return checkout()
      case 'account':return account()
      case 'login':case 'register':return auth(act==='register')
      case 'logout':await api('logout','POST');await refresh();return dialog.close()
      case 'inventory':return inventory()
      case 'orders':return await orders()
      case 'edit':return edit(p)
      case 'delete':if(confirm('Delete '+p.name+'?')){await api('products/'+id,'DELETE');await refresh();inventory()}
    }
  }catch(error){fail(error)}
})
// Submit whichever form is currently open in the dialog.
dialog.onsubmit=async e=>{
  e.preventDefault()
  const f=e.target,data=Object.fromEntries(new FormData(f)),id=f.dataset.id
  e.submitter.disabled=true
  try{
    if(f.id==='checkout'){
      data.cart=lines().map(p=>({id:p.id,qty:cart[p.id],price:p.price}))
      const order=await api('orders','POST',data)
      cart={};render()
      show('Order placed','<p>Order #'+order.id+' · Pay '+money(order.total)+' on delivery.</p>'+btn('orders','View orders','','dark'))
      await refresh()
    }else if(f.id==='product'){
      await api('products/'+id,'PUT',{...data,price:+data.price,stock:+data.stock})
      await refresh();inventory()
    }else if(f.id==='status'){
      await api('orders/'+id,'PUT',data);await orders()
    }else{
      await api(f.id,'POST',data);await refresh()
      if(pending){pending=false;checkout()}else account()
    }
  }catch(error){fail(error);if(f.id==='checkout')await refresh().catch(fail)}
  finally{e.submitter.disabled=false}
}
refresh().catch(fail)
