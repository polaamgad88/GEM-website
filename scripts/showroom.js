(function(){
  const C=GemCatalog; const host=document.querySelector('#showroomShelfProducts'); if(!host)return;
  let all=[], offset=0; const size=5;
  function draw(){host.replaceChildren();const page=all.slice(offset,offset+size);page.forEach(p=>{const item=C.card(p);item.classList.add('showroom-product');host.append(item)});document.querySelector('#showroomDots').textContent=Array.from({length:Math.max(1,Math.ceil(all.length/size))},(_,i)=>i===Math.floor(offset/size)?'●':'○').join(' ');}
  function move(n){if(!all.length)return;offset=(offset+n*size+all.length)%all.length;draw()}
  document.querySelector('#showroomPrev').onclick=()=>move(-1);document.querySelector('#showroomNext').onclick=()=>move(1);
  (async()=>{try{const result=await C.request('/products/latest',{params:new URLSearchParams({per_page:'100'})});all=C.products(result.data).slice(0,40);draw()}catch{host.textContent='Showroom products are temporarily unavailable.'}})();
})();
