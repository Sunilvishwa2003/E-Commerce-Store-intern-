const assert = require('node:assert/strict')
Object.assign(process.env,{DB_PATH:':memory:',PORT:'0',NODE_ENV:'test',ADMIN_PASSWORD:'TestPassword!'})
const server=require('./server')
server.once('listening',async()=>{
  let cookie=''
  async function request(path,method='GET',data,status=200){
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method,headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify(data)
    })
    const result=await response.json()
    assert.equal(response.status,status,JSON.stringify(result))
    if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
    return result
  }
  try {
    const customer={email:'customer@example.test',password:'test12345'}
    const order={name:'Test',phone:'1234567890',address:'Demo address',cart:[{id:1,qty:2,price:3499}]}
    await request('orders','POST',order,401)
    await request('register','POST',customer)
    await request('products/1','DELETE',{},403)
    await request('orders','POST',{...order,cart:[...order.cart,{id:1,price:1,qty:1}]},409)
    assert.equal((await request('shop')).products[0].stock,20)
    assert.equal((await request('orders','POST',order)).total,6998)
    assert.equal((await request('shop')).products[0].stock,18)
    await request('register','POST',{...customer,email:'second@example.test'})
    assert.equal((await request('orders')).length,0)
    await request('login','POST',{email:'admin@volt.test',password:'TestPassword!'})
    await request('orders/1','PUT',{status:'Shipped'})
    const p={name:'Demo',category:'Test',image:'/assets/2.jpg',stock:3,price:34,badge:''}
    await request('products/0','PUT',p)
    const id=(await request('shop')).products.at(-1).id
    await request('products/'+id,'PUT',{...p,price:40})
    assert.equal((await request('shop')).products.at(-1).price,40)
    await request('products/'+id,'DELETE',{})
    await request('logout','POST',{})
    await request('orders','GET',undefined,401)
    await request('login','POST',customer)
    assert.equal((await request('orders'))[0].status,'Shipped')
    console.log('Passed authentication, permissions, checkout, stock rollback, product and order management')
  } finally {server.close()}
})
