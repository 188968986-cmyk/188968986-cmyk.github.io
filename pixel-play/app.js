(function(){
 var params=new URLSearchParams(location.search),page=document.body.dataset.page;
 function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
 function wallpaperCard(w,download){return '<article class="card"><img src="'+esc(w.preview)+'" alt="'+esc(w.name)+'" loading="eager"><div class="body"><h3>'+esc(w.name)+'</h3><div class="meta"><span class="badge">'+esc(w.quality)+'</span><span class="price">Member</span></div><div class="actions">'+(download?'<a class="button" href="'+esc(w.download)+'" download>Download 4K</a>':'<a class="button" href="purchase.html?type=wallpaper&id='+encodeURIComponent(w.id)+'">Get membership</a>')+'</div></div></article>'}
 function stickerCard(p,download){var previews=(p.items||[]).slice(0,4).map(function(i){return '<img src="'+esc(i.src)+'" alt="'+esc(i.name)+'" loading="eager">'}).join('');return '<article class="card sticker-card"><div>'+previews+'</div><div class="body"><h3>'+esc(p.name)+'</h3><div class="meta"><span class="badge">'+p.items.length+' stickers</span><span class="price">Member</span></div><div class="actions">'+(download?'<a class="button" href="assets/downloads/stickers-'+encodeURIComponent(p.id)+'.zip" download>Download pack</a>':'<a class="button" href="purchase.html?type=sticker&id='+encodeURIComponent(p.id)+'">Get membership</a>')+'</div></div></article>'}
 function findItem(type,id){var list=type==='sticker'?window.PIXEL_STICKER_PACKS:window.PIXEL_WALLPAPERS;return list.find(function(x){return String(x.id)===String(id)})}
 function initHome(){var w=document.getElementById('featured-wallpapers'),s=document.getElementById('featured-stickers');if(w)w.innerHTML=window.PIXEL_WALLPAPERS.slice(0,12).map(function(x){return wallpaperCard(x)}).join('');if(s)s.innerHTML=window.PIXEL_STICKER_PACKS.slice(0,6).map(function(x){return stickerCard(x)}).join('')}
 function initWallpapers(){var el=document.getElementById('all-wallpapers');var m=!!currentMember();if(el)el.innerHTML=window.PIXEL_WALLPAPERS.map(function(x){return wallpaperCard(x,m)}).join('')}
 function initStickers(){var el=document.getElementById('all-stickers');var m=!!currentMember();if(el)el.innerHTML=window.PIXEL_STICKER_PACKS.map(function(x){return stickerCard(x,m)}).join('')}
 function currentMember(){try{var m=JSON.parse(localStorage.getItem('pixelMembership'));if(m&&m.expiresAt>Date.now())return m}catch(e){}return null}
 function paymentUrl(order) {
  var c = window.PIXEL_CONFIG;
  var ret = c.siteUrl + 'download.html?order=' + encodeURIComponent(order);
  return c.paymentLink + '&order=' + encodeURIComponent(order) + '&return=' + encodeURIComponent(ret);
}
 function initPurchase(){var type=params.get('type')==='sticker'?'sticker':'wallpaper',item=findItem(type,params.get('id')),el=document.getElementById('order-summary');if(!el)return;var order='PM-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);sessionStorage.setItem('pixelOrder',JSON.stringify({order:order,type:type,id:item?item.id:''}));el.innerHTML='<div class="eyebrow">Annual membership</div><h1>One payment. One year of downloads.</h1><div class="order-row"><span>Plan</span><b>PixelPlay annual membership</b></div><div class="order-row"><span>Duration</span><b>365 days</b></div><div class="order-row"><span>Included</span><b>All wallpapers and sticker packs</b></div><div class="order-row"><span>Fixed price</span><b>$20.00 USD</b></div><div class="order-row"><span>Account</span><b>No login required</b></div><a class="button" href="'+esc(paymentUrl(order))+'">Pay $20.00 with Payoneer</a><p class="note">After payment, return to the download page. Your membership unlocks every wallpaper and sticker pack for one year.</p>'}
 function library(){var w=window.PIXEL_WALLPAPERS.map(function(x){return wallpaperCard(x,true)}).join(''),s=window.PIXEL_STICKER_PACKS.map(function(x){return stickerCard(x,true)}).join('');return '<h2>Your wallpaper library</h2><div class="grid">'+w+'</div><h2>Your sticker library</h2><div class="sticker-grid">'+s+'</div>'}
 function initDownload(){var el=document.getElementById('download-status'),order=params.get('order'),type=params.get('type')==='sticker'?'sticker':'wallpaper',id=params.get('id');if(!order){try{var saved=JSON.parse(sessionStorage.getItem('pixelOrder'));order=saved.order;type=saved.type;id=saved.id}catch(e){}}var existing=currentMember();function ready(){var c=window.PIXEL_CONFIG;if(!existing)localStorage.setItem('pixelMembership',JSON.stringify({order:order,expiresAt:Date.now()+c.membershipDays*86400000}));el.innerHTML='<div class="eyebrow">Membership active</div><h1>Your downloads are ready.</h1><p>Valid for one year from activation. No login required.</p>'+library();var item=findItem(type,id);if(item){var a=document.createElement('a');a.href=type==='sticker'?'assets/downloads/stickers-'+item.id+'.zip':item.download;a.download='';document.body.appendChild(a);a.click();a.remove()}}if(existing){ready();return}if(!order){el.innerHTML='<h1>Membership required</h1><p>Get annual access to every wallpaper and sticker pack.</p><a class="button" href="purchase.html">Get membership</a>';return}el.innerHTML='<h1>Checking payment…</h1><p>Order '+esc(order)+'</p><p class="note">This page checks the payment callback automatically. Keep this page open.</p>';var tries=0,timer=setInterval(function(){tries++;var c=window.PIXEL_CONFIG,proxy='https://api.allorigins.win/get?url='+encodeURIComponent(c.webhookRequestsUrl);fetch(proxy).then(function(r){return r.json()}).then(function(wrapper){var data=JSON.parse(wrapper.contents),requests=data.data||[];for(var i=0;i<requests.length;i++){var content=requests[i].content||'';if(content.indexOf(order)>=0&&/paid|completed/i.test(content)){clearInterval(timer);ready()}}}).catch(function(){});if(tries>=10){clearInterval(timer);el.innerHTML='<h1>Payment is being processed.</h1><p>Keep this page open or return using your Payoneer receipt link.</p>'}},3000)}
 if(page==='home')initHome();if(page==='wallpapers')initWallpapers();if(page==='stickers')initStickers();if(page==='purchase')initPurchase();if(page==='download')initDownload();
})();
function pixelPreviewRepair(){
 var images=document.querySelectorAll('img[src]');
 for(var i=0;i<images.length;i++){
  let img=images[i],src=img.getAttribute('src');
  if(!src||src.indexOf('data:')===0||src.indexOf('http')===0||img.dataset.pixelRepair)continue;
  img.dataset.pixelRepair='1';
  fetch(src).then(function(r){return r.text();}).then(function(text){
   var value=text.trim(),mime=value.indexOf('UEsDB')===0?'application/zip':value.indexOf('/9j/')===0?'image/jpeg':value.indexOf('iVBOR')===0?'image/png':value.indexOf('R0lGOD')===0?'image/gif':value.indexOf('UklGR')===0?'image/webp':'';
   if(mime){img.src='data:'+mime+';base64,'+value;img.dataset.pixelRepair='done';}else{img.dataset.pixelRepair='done';}
  }).catch(function(){img.dataset.pixelRepair='';});
 }
}
function pixelDownloadBlob(href){
 return fetch(href).then(function(r){return r.blob();}).then(function(blob){
  return blob.text().then(function(text){
   var value=text.trim(),mime=value.indexOf('UEsDB')===0?'application/zip':value.indexOf('/9j/')===0?'image/jpeg':value.indexOf('iVBOR')===0?'image/png':value.indexOf('R0lGOD')===0?'image/gif':value.indexOf('UklGR')===0?'image/webp':'';
   if(!mime)return blob;
   var raw=atob(value),bytes=new Uint8Array(raw.length);
   for(var i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   return new Blob([bytes],{type:mime});
  });
 });
}
document.addEventListener('click',function(event){
 var link=event.target.closest('a[download]');
 if(!link)return;
 var href=link.getAttribute('href');
 if(!href||href.indexOf('data:')===0||href.indexOf('http')===0)return;
 event.preventDefault();
 pixelDownloadBlob(href).then(function(blob){
  var url=URL.createObjectURL(blob),temp=document.createElement('a');
  temp.href=url;temp.download=link.download||href.split('/').pop();
  document.body.appendChild(temp);temp.click();temp.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},1500);
 });
});
setInterval(pixelPreviewRepair,1000);
pixelPreviewRepair();