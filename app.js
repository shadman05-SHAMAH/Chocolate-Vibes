// Keep business facts in one place. Values not supplied by the brand stay unset.
const catalog = [
  {id:'signature-dark',name:'Signature Dark Chocolate Bar',category:'bars',description:'A considered classic, made for the slow moment.',price:null,weight:null,art:'',badge:'SIGNATURE'},
  {id:'creamy-milk',name:'Creamy Milk Chocolate Bar',category:'bars',description:'Silky, familiar, and always worth sharing.',price:null,weight:null,art:'art-milk'},
  {id:'pistachio-kunafa',name:'Pistachio Kunafa Chocolate',category:'kunafa',description:'Creamy pistachio with a crisp golden crunch.',price:null,weight:null,art:'art-pistachio',badge:'KUNAFA'},
  {id:'salted-caramel',name:'Salted Caramel Crunch',category:'bars',description:'A little sweetness, with a satisfying crunch.',price:null,weight:null,art:'art-caramel'},
  {id:'hazelnut-praline',name:'Hazelnut Praline Bar',category:'bars',description:'A nutty, indulgent chocolate bar.',price:null,weight:null,art:'art-hazelnut'},
  {id:'celebration-box',name:'Celebration Chocolate Box',category:'gifts',description:'A thoughtful selection for a moment worth marking.',price:null,weight:null,art:'art-gift',badge:'GIFTING'}
];
const state={filter:'all',query:'',cart:[]};
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const grid=$('#shop-grid'), drawer=$('.cart-drawer'), scrim=$('.drawer-scrim'), modal=$('.modal-backdrop'), toast=$('.toast');

function renderProducts(){
  const matches=catalog.filter(p=>(state.filter==='all'||p.category===state.filter)&&p.name.toLowerCase().includes(state.query.toLowerCase()));
  if(!matches.length){grid.innerHTML='<div class="no-results"><p class="eyebrow">NOTHING IN THIS PART OF THE PANTRY</p><h3>Try another search.</h3></div>';return}
  grid.innerHTML=matches.map((p,i)=>`<article class="product-card"><div class="product-visual"><span class="product-index">0${i+1} / 0${catalog.length}</span>${p.badge?`<span class="product-tag">${p.badge}</span>`:''}<div class="product-art ${p.art}" role="img" aria-label="Illustrated ${p.name} packaging"></div><button class="quick-add" data-add="${p.id}" aria-label="Add ${p.name} to your bag">+</button></div><div class="product-meta"><h3>${p.name}</h3><span class="price">${p.price===null?'Ask for price':p.price}</span><p>${p.description}</p></div></article>`).join('');
}
function announce(message){toast.textContent=message;toast.classList.add('show');clearTimeout(announce.timer);announce.timer=setTimeout(()=>toast.classList.remove('show'),2300)}
function renderCart(){
  $('.cart-count').textContent=state.cart.reduce((n,x)=>n+x.qty,0);
  $('.drawer-count').textContent=`(${state.cart.reduce((n,x)=>n+x.qty,0)})`;
  const items=$('.cart-items'),empty=$('.cart-empty'),foot=$('.cart-foot');
  empty.style.display=state.cart.length?'none':'block';foot.style.display=state.cart.length?'block':'none';
  items.innerHTML=state.cart.map(item=>`<div class="cart-row"><div class="cart-thumb" aria-hidden="true">21</div><div><h3>${item.name}</h3><p>Qty ${item.qty} · Price confirmed on request</p></div><button class="remove-item" data-remove="${item.id}">Remove</button></div>`).join('');
}
function setCartOpen(open){drawer.classList.toggle('open',open);drawer.setAttribute('aria-hidden',String(!open));scrim.hidden=!open;document.body.classList.toggle('locked',open||!modal.hidden);if(open) $('.close-drawer').focus()}
function setModalOpen(open){modal.hidden=!open;document.body.classList.toggle('locked',open||drawer.classList.contains('open'));if(open) $('input[name="name"]',modal).focus()}
document.addEventListener('click',e=>{
  const add=e.target.closest('[data-add]');if(add){const product=catalog.find(p=>p.id===add.dataset.add);const found=state.cart.find(x=>x.id===product.id);if(found)found.qty++;else state.cart.push({...product,qty:1});renderCart();announce(`${product.name} added to your bag.`);return}
  const remove=e.target.closest('[data-remove]');if(remove){state.cart=state.cart.filter(p=>p.id!==remove.dataset.remove);renderCart();return}
  const filterLink=e.target.closest('[data-category],[data-shop-filter]');if(filterLink){const targetFilter=filterLink.dataset.category||filterLink.dataset.shopFilter;state.filter=targetFilter==='seasonal'?'all':targetFilter;$$('.filter').forEach(b=>b.classList.toggle('active',b.dataset.filter===state.filter));renderProducts()}
});
$$('.filter').forEach(button=>button.addEventListener('click',()=>{state.filter=button.dataset.filter;$$('.filter').forEach(b=>b.classList.toggle('active',b===button));renderProducts()}));
$('#product-search').addEventListener('input',e=>{state.query=e.target.value;renderProducts()});
$('.cart-toggle').addEventListener('click',()=>setCartOpen(true));$('.close-drawer').addEventListener('click',()=>setCartOpen(false));scrim.addEventListener('click',()=>setCartOpen(false));$('.continue-shopping').addEventListener('click',()=>setCartOpen(false));
$('.checkout-open').addEventListener('click',()=>{if(!state.cart.length)return;setCartOpen(false);setModalOpen(true)});$('.modal-close').addEventListener('click',()=>setModalOpen(false));modal.addEventListener('click',e=>{if(e.target===modal)setModalOpen(false)});
$('#order-form').addEventListener('submit',e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));if(!data.name.trim()||!data.email.trim()||!data.phone.trim()||!data.address.trim()){$('.form-error').textContent='Please complete the required fields.';return}const subject=encodeURIComponent('Chocolate Vibes order request');const lines=state.cart.map(p=>`• ${p.name} × ${p.qty}`).join('%0D%0A');const body=encodeURIComponent(`Hello Chocolate Vibes,\n\nI'd like to ask about availability for:\n${state.cart.map(p=>`${p.name} × ${p.qty}`).join('\n')}\n\nName: ${data.name}\nEmail: ${data.email}\nPhone: ${data.phone}\nDelivery address: ${data.address}\nNotes: ${data.notes||'—'}\n\nPlease confirm pricing and delivery details.`);$('.form-error').textContent='';announce('Your email app will open to send the request.');setModalOpen(false);window.location.href=`mailto:?subject=${subject}&body=${body}`;});
$('.search-toggle').addEventListener('click',()=>{document.querySelector('#shop').scrollIntoView({behavior:'smooth'});setTimeout(()=>$('#product-search').focus(),450)});
const menuButton=$('.mobile-menu'),nav=$('.main-nav');menuButton.addEventListener('click',()=>{const open=menuButton.getAttribute('aria-expanded')!=='true';menuButton.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open)});$$('.main-nav a').forEach(a=>a.addEventListener('click',()=>{menuButton.setAttribute('aria-expanded','false');nav.classList.remove('open')}));
window.addEventListener('scroll',()=>$('.site-header').classList.toggle('scrolled',window.scrollY>40),{passive:true});
// The hero is the only eager video. Other motion starts when visible, and never under reduced motion.
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(!reduced){const lazyVideos=$$('.feature-video, .story-image video');const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){const video=entry.target;video.load();if(video.classList.contains('feature-video'))video.play().catch(()=>{});observer.unobserve(video)}}),{rootMargin:'150px'});lazyVideos.forEach(v=>observer.observe(v));$('.video-toggle').addEventListener('click',async()=>{const video=$('.feature-video');if(!video.paused){video.pause();$('.video-toggle').classList.remove('playing');$('.video-toggle').innerHTML='Play film <span>▶</span>';return}try{await video.play();$('.video-toggle').classList.add('playing');$('.video-toggle').innerHTML='Pause film <span>Ⅱ</span>'}catch{announce('The film could not play. Please try again.')}})}else{$$('.feature-video,.story-image video,.hero-video').forEach(v=>v.removeAttribute('autoplay'))}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){setCartOpen(false);setModalOpen(false);menuButton.setAttribute('aria-expanded','false');nav.classList.remove('open')}});
renderProducts();renderCart();
