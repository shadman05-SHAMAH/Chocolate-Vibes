// Keep business facts in one place. Values not supplied by the brand stay unset.
const catalog=[];
const state={filter:'all',query:'',cart:[]};
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const grid=$('#shop-grid'), drawer=$('.cart-drawer'), scrim=$('.drawer-scrim'), modal=$('.modal-backdrop'), toast=$('.toast');
const escapeHtml=(value)=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money=(value)=>new Intl.NumberFormat('en-BD',{style:'currency',currency:'BDT',maximumFractionDigits:0}).format(Number(value)||0);
const track=(event,path='/')=>fetch('/api/analytics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,path})}).catch(()=>{});

function renderProducts(){
  const matches=catalog.filter(p=>(state.filter==='all'||p.category===state.filter)&&p.name.toLowerCase().includes(state.query.toLowerCase()));
  if(!matches.length){grid.innerHTML=`<div class="no-results"><p class="eyebrow">${catalog.length?'NOTHING IN THIS PART OF THE PANTRY':'THE COLLECTION IS BEING PREPARED'}</p><h3>${catalog.length?'Try another search.':'Please check back soon.'}</h3></div>`;return}
  grid.innerHTML=matches.map((p,i)=>`<article class="product-card"><div class="product-visual"><span class="product-index">${String(i+1).padStart(2,'0')} / ${String(matches.length).padStart(2,'0')}</span>${p.image_url?`<img class="product-photo" src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" loading="lazy" />`:'<div class="product-placeholder" aria-hidden="true">✳</div>'}${p.category==='kunafa'?'<span class="product-tag">KUNAFA</span>':''}<button class="quick-add" data-add="${escapeHtml(p.id)}" aria-label="Add ${escapeHtml(p.name)} to your bag">+</button></div><div class="product-meta"><h3>${escapeHtml(p.name)}</h3><span class="price">${money(p.price)}</span><p>${escapeHtml(p.description)}</p></div></article>`).join('');
}
function announce(message){toast.textContent=message;toast.classList.add('show');clearTimeout(announce.timer);announce.timer=setTimeout(()=>toast.classList.remove('show'),2300)}
function renderCart(){
  $('.cart-count').textContent=state.cart.reduce((n,x)=>n+x.qty,0);
  $('.drawer-count').textContent=`(${state.cart.reduce((n,x)=>n+x.qty,0)})`;
  const items=$('.cart-items'),empty=$('.cart-empty'),foot=$('.cart-foot');
  empty.style.display=state.cart.length?'none':'block';foot.style.display=state.cart.length?'block':'none';
  items.innerHTML=state.cart.map(item=>`<div class="cart-row"><div class="cart-thumb" aria-hidden="true">✳</div><div><h3>${escapeHtml(item.name)}</h3><p>Qty ${item.qty} · ${money(item.price)} each</p></div><button class="remove-item" data-remove="${escapeHtml(item.id)}">Remove</button></div>`).join('');
  $('.subtotal strong').textContent=money(state.cart.reduce((sum,item)=>sum+Number(item.price)*item.qty,0));
}
function setCartOpen(open){drawer.classList.toggle('open',open);drawer.setAttribute('aria-hidden',String(!open));scrim.hidden=!open;document.body.classList.toggle('locked',open||!modal.hidden);if(open) $('.close-drawer').focus()}
function setModalOpen(open){modal.hidden=!open;document.body.classList.toggle('locked',open||drawer.classList.contains('open'));if(open) $('input[name="name"]',modal).focus()}
document.addEventListener('click',e=>{
  const add=e.target.closest('[data-add]');if(add){const product=catalog.find(p=>p.id===add.dataset.add);if(!product)return;const found=state.cart.find(x=>x.id===product.id);if(found)found.qty++;else state.cart.push({...product,qty:1});renderCart();track('add_to_bag','/shop');announce(`${product.name} added to your bag.`);return}
  const remove=e.target.closest('[data-remove]');if(remove){state.cart=state.cart.filter(p=>p.id!==remove.dataset.remove);renderCart();return}
  const filterLink=e.target.closest('[data-category],[data-shop-filter]');if(filterLink){const targetFilter=filterLink.dataset.category||filterLink.dataset.shopFilter;state.filter=targetFilter==='seasonal'?'all':targetFilter;$$('.filter').forEach(b=>b.classList.toggle('active',b.dataset.filter===state.filter));renderProducts()}
});
$$('.filter').forEach(button=>button.addEventListener('click',()=>{state.filter=button.dataset.filter;$$('.filter').forEach(b=>b.classList.toggle('active',b===button));renderProducts()}));
$('#product-search').addEventListener('input',e=>{state.query=e.target.value;renderProducts()});
$('.cart-toggle').addEventListener('click',()=>setCartOpen(true));$('.close-drawer').addEventListener('click',()=>setCartOpen(false));scrim.addEventListener('click',()=>setCartOpen(false));$('.continue-shopping').addEventListener('click',()=>setCartOpen(false));
$('.checkout-open').addEventListener('click',()=>{if(!state.cart.length)return;setCartOpen(false);setModalOpen(true)});$('.modal-close').addEventListener('click',()=>setModalOpen(false));modal.addEventListener('click',e=>{if(e.target===modal)setModalOpen(false)});
$('#order-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,data=Object.fromEntries(new FormData(form));const error=$('.form-error');const submit=form.querySelector('[type="submit"]');if(!state.cart.length){error.textContent='Your bag is empty.';return}error.textContent='';submit.disabled=true;submit.textContent='Saving your order…';try{const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customer:{name:data.name,email:data.email,phone:data.phone,address:data.address,notes:data.notes},payment_method:data.payment_method,items:state.cart.map(item=>({product_id:item.id,quantity:item.qty}))})});const result=await response.json();if(!response.ok)throw new Error(result.error||'We could not save the order.');state.cart=[];renderCart();setModalOpen(false);announce(`Order received · ${result.order_number.slice(0,8).toUpperCase()}. We’ll contact you to confirm.`);form.reset()}catch(err){error.textContent=err.message}finally{submit.disabled=false;submit.innerHTML='Place order <span>↗</span>'}});
$('.search-toggle').addEventListener('click',()=>{document.querySelector('#shop').scrollIntoView({behavior:'smooth'});setTimeout(()=>$('#product-search').focus(),450)});
const menuButton=$('.mobile-menu'),nav=$('.main-nav');menuButton.addEventListener('click',()=>{const open=menuButton.getAttribute('aria-expanded')!=='true';menuButton.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open)});$$('.main-nav a').forEach(a=>a.addEventListener('click',()=>{menuButton.setAttribute('aria-expanded','false');nav.classList.remove('open')}));
window.addEventListener('scroll',()=>$('.site-header').classList.toggle('scrolled',window.scrollY>40),{passive:true});
// Keep both cinematic background videos muted, inline, and looping. Retry after
// browsers suspend playback while a tab is hidden or a device wakes from sleep.
const backgroundVideos=$$('.hero-video,.feature-video');
backgroundVideos.forEach(video=>{
  video.muted=true;
  video.defaultMuted=true;
  video.loop=true;
  video.playsInline=true;
});
const playBackgroundVideos=()=>{
  if(document.visibilityState==='hidden')return;
  backgroundVideos.forEach(video=>{
    if(video.paused){
      const attempt=video.play();
      if(attempt&&typeof attempt.catch==='function')attempt.catch(()=>{});
    }
  });
};
backgroundVideos.forEach(video=>{
  video.addEventListener('canplay',playBackgroundVideos);
  video.addEventListener('pause',()=>{if(document.visibilityState==='visible')playBackgroundVideos()});
});
playBackgroundVideos();
document.addEventListener('visibilitychange',playBackgroundVideos);
window.addEventListener('pageshow',playBackgroundVideos);
window.addEventListener('focus',playBackgroundVideos);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){setCartOpen(false);setModalOpen(false);menuButton.setAttribute('aria-expanded','false');nav.classList.remove('open')}});
renderCart();
track('page_view','/');
fetch('/api/products').then(response=>{if(!response.ok)throw new Error('Catalog unavailable');return response.json()}).then(products=>{catalog.push(...products);renderProducts()}).catch(()=>{grid.innerHTML='<div class="no-results"><p class="eyebrow">THE CHOCOLATE EDIT</p><h3>Our collection is temporarily unavailable.</h3></div>'});
