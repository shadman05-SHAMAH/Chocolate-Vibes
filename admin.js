const $=(selector,root=document)=>root.querySelector(selector);
const escapeHtml=(value)=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money=(value)=>new Intl.NumberFormat('en-BD',{style:'currency',currency:'BDT',maximumFractionDigits:0}).format(Number(value)||0);
const loginPanel=$('#login-panel'),dashboard=$('#dashboard'),loginForm=$('#login-form'),modal=$('#product-modal'),productForm=$('#product-form'),signOut=$('#sign-out');
let config,session,products=[];

async function initialize(){
  const response=await fetch('/api/admin-config');
  config=await response.json();
  if(!response.ok)throw new Error(config.error||'Dashboard configuration is missing.');
  const saved=sessionStorage.getItem('storeOwnerSession');
  if(saved){try{session=JSON.parse(saved);if(session.expires_at*1000>Date.now())await showDashboard();else sessionStorage.removeItem('storeOwnerSession')}catch{sessionStorage.removeItem('storeOwnerSession')}}
}
async function authRequest(path,body){
  const response=await fetch(`${config.url}/auth/v1/${path}`,{method:'POST',headers:{apikey:config.anonKey,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result=await response.json();if(!response.ok)throw new Error(result.msg||result.message||'Sign in failed.');return result;
}
async function db(path,{method='GET',body,prefer}={}){
  if(!session)throw new Error('Please sign in again.');
  const response=await fetch(`${config.url}/rest/v1/${path}`,{method,headers:{apikey:config.anonKey,Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const text=await response.text();let result;try{result=text?JSON.parse(text):null}catch{result=text}
  if(!response.ok)throw new Error(result?.message||result?.hint||`Request failed (${response.status}).`);return result;
}
async function uploadPhoto(file){
  if(!file)return productForm.elements.image_url.value||null;
  if(file.size>5*1024*1024)throw new Error('Choose an image smaller than 5 MB.');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Choose a JPG, PNG, or WebP image.');
  const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
  const key=`${crypto.randomUUID()}.${extension}`;
  const response=await fetch(`${config.url}/storage/v1/object/product-images/${key}`,{method:'POST',headers:{apikey:config.anonKey,Authorization:`Bearer ${session.access_token}`,'Content-Type':file.type,'x-upsert':'false'},body:file});
  if(!response.ok)throw new Error('Photo upload failed. Check that the owner account has image upload access.');
  return `${config.url}/storage/v1/object/public/product-images/${key}`;
}
function showMessage(target,message,isError=true){target.textContent=message;target.classList.toggle('success-message',!isError)}
async function showDashboard(){
  const userResponse=await fetch(`${config.url}/auth/v1/user`,{headers:{apikey:config.anonKey,Authorization:`Bearer ${session.access_token}`}});
  if(!userResponse.ok)throw new Error('Your sign-in has expired. Please sign in again.');
  const user=await userResponse.json();
  const owner=await db(`store_admins?select=user_id&user_id=eq.${encodeURIComponent(user.id)}`);
  if(!owner.length)throw new Error('This login is not on the store owner list. Ask the owner to grant dashboard access.');
  await refreshDashboard();
  loginPanel.hidden=true;dashboard.hidden=false;signOut.hidden=false;
}
async function refreshDashboard(){
  const [productData,orderData,visitData]=await Promise.all([
    db('products?select=*&order=created_at.desc'),
    db('orders?select=*,order_items(*)&order=created_at.desc'),
    db('analytics_daily?select=count&event=eq.page_view')
  ]);
  products=productData;
  $('#products-stat').textContent=String(products.filter(p=>p.active).length);
  $('#orders-stat').textContent=String(orderData.filter(o=>o.status==='new').length);
  $('#visits-stat').textContent=String(visitData.reduce((sum,row)=>sum+Number(row.count),0));
  renderProducts();renderOrders(orderData);
}
function renderProducts(){
  const body=$('#products-table');
  if(!products.length){body.innerHTML='<tr><td colspan="6" class="admin-empty">No products yet. Add your first chocolate to start building the collection.</td></tr>';return}
  body.innerHTML=products.map(p=>`<tr><td data-label="Product"><div class="table-product">${p.image_url?`<img src="${escapeHtml(p.image_url)}" alt=""/>`:'<span class="table-placeholder">✳</span>'}<span><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(p.description)}</small></span></div></td><td data-label="Price">${money(p.price)}</td><td data-label="Category">${escapeHtml(p.category)}</td><td data-label="Stock">${p.inventory===null?'—':escapeHtml(p.inventory)}</td><td data-label="Visibility">${p.active?'Live':'Hidden'}</td><td data-label="Actions"><button data-edit-product="${escapeHtml(p.id)}">Edit</button> <button data-delete-product="${escapeHtml(p.id)}">Delete</button></td></tr>`).join('');
}
const paymentName={cod:'Cash on delivery',bkash_manual:'bKash',nagad_manual:'Nagad'};
function renderOrders(orders){
  const body=$('#orders-table');
  if(!orders.length){body.innerHTML='<tr><td colspan="7" class="admin-empty">No orders yet. Customer orders will appear here.</td></tr>';return}
  const statuses=['new','confirmed','preparing','dispatched','completed','cancelled'];
  body.innerHTML=orders.map(o=>`<tr><td data-label="Order"><strong>${escapeHtml(o.id.slice(0,8).toUpperCase())}</strong></td><td data-label="Customer"><div class="order-customer"><strong>${escapeHtml(o.customer_name)}</strong><a href="mailto:${escapeHtml(o.customer_email)}">${escapeHtml(o.customer_email)}</a><a href="tel:${escapeHtml(o.customer_phone)}">${escapeHtml(o.customer_phone)}</a><span>${escapeHtml(o.delivery_address)}</span>${o.notes?`<span>Note: ${escapeHtml(o.notes)}</span>`:''}</div></td><td data-label="Items"><div class="order-items">${(o.order_items||[]).map(i=>`${escapeHtml(i.product_name)} × ${escapeHtml(i.quantity)}`).join('<br/>')}</div></td><td data-label="Total">${money(o.subtotal)}</td><td data-label="Payment">${paymentName[o.payment_method]||escapeHtml(o.payment_method)}</td><td data-label="Status"><select data-order-status="${escapeHtml(o.id)}" aria-label="Update order status">${statuses.map(status=>`<option value="${status}" ${o.status===status?'selected':''}>${status.replace('_',' ')}</option>`).join('')}</select></td><td data-label="Placed">${new Intl.DateTimeFormat('en-BD',{dateStyle:'medium',timeStyle:'short'}).format(new Date(o.created_at))}</td></tr>`).join('');
}
loginForm.addEventListener('submit',async event=>{
  event.preventDefault();const message=$('.admin-message',loginForm);showMessage(message,'Signing in…',false);
  try{const credentials=Object.fromEntries(new FormData(loginForm));session=await authRequest('token?grant_type=password',{email:credentials.email,password:credentials.password});session.expires_at=session.expires_at||Math.floor(Date.now()/1000)+session.expires_in;sessionStorage.setItem('storeOwnerSession',JSON.stringify(session));await showDashboard()}
  catch(error){session=null;sessionStorage.removeItem('storeOwnerSession');showMessage(message,error.message)}
});
signOut.addEventListener('click',async()=>{if(session)await fetch(`${config.url}/auth/v1/logout`,{method:'POST',headers:{apikey:config.anonKey,Authorization:`Bearer ${session.access_token}`}}).catch(()=>{});session=null;sessionStorage.removeItem('storeOwnerSession');dashboard.hidden=true;loginPanel.hidden=false;signOut.hidden=true});
$('#refresh-dashboard').addEventListener('click',async()=>{try{await refreshDashboard();showMessage($('#order-message'),'Dashboard refreshed.',false)}catch(error){showMessage($('#order-message'),error.message)}});
$('#new-product').addEventListener('click',()=>{productForm.reset();productForm.elements.id.value='';productForm.elements.image_url.value='';productForm.elements.active.checked=true;$('#product-modal-title').innerHTML='Add a <em>product.</em>';modal.hidden=false;productForm.elements.name.focus()});
$('.admin-modal-close').addEventListener('click',()=>{modal.hidden=true});
modal.addEventListener('click',event=>{if(event.target===modal)modal.hidden=true});
$('#products-table').addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-product]');
  if(edit){const p=products.find(item=>item.id===edit.dataset.editProduct);if(!p)return;productForm.reset();for(const key of ['id','name','description','price','category','inventory','image_url'])productForm.elements[key].value=p[key]??'';productForm.elements.active.checked=p.active;$('#product-modal-title').innerHTML='Edit your <em>product.</em>';modal.hidden=false;return}
  const remove=event.target.closest('[data-delete-product]');
  if(remove){const product=products.find(item=>item.id===remove.dataset.deleteProduct);if(!product||!window.confirm(`Delete ${product.name}? Existing orders keep their saved product details.`))return;try{await db(`products?id=eq.${product.id}`,{method:'DELETE'});await refreshDashboard();showMessage($('#product-message'),'Product deleted.',false)}catch(error){showMessage($('#product-message'),error.message)}}
});
productForm.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.currentTarget;const message=$('.admin-message',form);const submit=form.querySelector('[type=submit]');submit.disabled=true;showMessage(message,'Saving product…',false);
  try{const data=Object.fromEntries(new FormData(form));const image_url=await uploadPhoto(form.elements.image.files[0]);const product={name:data.name.trim(),description:data.description.trim(),category:data.category,price:Number(data.price),currency:'BDT',image_url,inventory:data.inventory===''?null:Number(data.inventory),active:form.elements.active.checked,updated_at:new Date().toISOString()};if(!Number.isFinite(product.price)||product.price<0||product.inventory!==null&&(!Number.isInteger(product.inventory)||product.inventory<0))throw new Error('Enter a valid price and stock quantity.');if(data.id)await db(`products?id=eq.${data.id}`,{method:'PATCH',body:product,prefer:'return=minimal'});else await db('products',{method:'POST',body:product,prefer:'return=minimal'});modal.hidden=true;await refreshDashboard();showMessage($('#product-message'),'Product saved and catalog updated.',false)}catch(error){showMessage(message,error.message)}finally{submit.disabled=false}
});
$('#orders-table').addEventListener('change',async event=>{
  const select=event.target.closest('[data-order-status]');if(!select)return;
  try{await db(`orders?id=eq.${select.dataset.orderStatus}`,{method:'PATCH',body:{status:select.value},prefer:'return=minimal'});showMessage($('#order-message'),'Order status updated.',false);$('#orders-stat').textContent=String([...document.querySelectorAll('[data-order-status]')].filter(item=>item.value==='new').length)}catch(error){showMessage($('#order-message'),error.message);await refreshDashboard()}
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')modal.hidden=true});
initialize().catch(error=>{const message=$('.admin-message',loginForm);showMessage(message,error.message)});
