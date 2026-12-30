(function(){
 const C=GemCatalog,$=s=>document.querySelector(s);let source=[],all=[],page=0,size=20;
 function render(){const host=$('#showroomGallery');host.replaceChildren();all.slice(page*size,(page+1)*size).forEach(p=>host.append(C.card(p)));$('#showroomPagePrev').disabled=page===0;$('#showroomPageNext').disabled=(page+1)*size>=all.length;const n=$('#showroomPageNumbers');n.textContent=`Page ${page+1} of ${Math.max(1,Math.ceil(all.length/size))}`}
 function filter(){const brand=$('#showroomBrand').value;all=source.filter(p=>!brand||C.key(p.brand)===C.key(brand));page=0;render()}
 $('#showroomPagePrev').onclick=()=>{if(page){page--;render()}};$('#showroomPageNext').onclick=()=>{if((page+1)*size<all.length){page++;render()}};
 (async()=>{try{const r=await C.request('/products/latest',{params:new URLSearchParams({per_page:'100'})});source=C.products(r.data);all=source.slice();const s=C.node('select');s.id='showroomBrand';s.id='showroomBrand';s.innerHTML='<option value="">All brands</option>'+C.options(all.map(p=>p.brand)).map(b=>`<option>${b}</option>`).join('');s.onchange=filter;$('#showroomFilters').append(s);render()}catch{ $('#showroomGallery').textContent='Showroom products are temporarily unavailable.'}})();
})();
