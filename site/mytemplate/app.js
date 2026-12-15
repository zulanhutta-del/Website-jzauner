(function(){
"use strict";
const W = 1080;
const schmal=matchMedia('(max-width:700px)');
const PS = 0.6;               // preview canvas scale
const st = {photos:[], fmt:'34', border:40, frame:'#ffffff', gap:28, margin:40, sharpen:'off'};
let uid = 1, downloads = null, slides = [];
const $ = id => document.getElementById(id);
const clamp = v => Math.max(0, Math.min(1, v));
const H = () => st.fmt === '34' ? 1440 : 1350;


/* ---------- example photos (shown until real photos are added) ---------- */
function demoPhoto(w,h,c1,c2,label){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,w,h); g.addColorStop(0,c1); g.addColorStop(1,c2);
  x.fillStyle=g; x.fillRect(0,0,w,h);
  const r=x.createRadialGradient(w*.66,h*.38,0,w*.66,h*.38,Math.max(w,h)*.6);
  r.addColorStop(0,'rgba(255,255,255,.16)'); r.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=r; x.fillRect(0,0,w,h);
  x.fillStyle='rgba(255,255,255,.82)'; x.textAlign='center'; x.textBaseline='middle';
  x.font='600 '+Math.round(Math.min(w,h)*.075)+'px system-ui, sans-serif';
  x.fillText(label,w/2,h/2);
  return {id:uid++,demo:true,img:c,prev:c,w,h,orient:h>w?'P':'L',fx:.5,fy:.5,url:c.toDataURL('image/jpeg',.6)};
}
const DEMO = [
  demoPhoto(1000,1500,'#4a1014','#0d0d10','Hochformat-Foto'),
  demoPhoto(1500,1000,'#0f1a24','#2c3e4f','Querformat 1'),
  demoPhoto(1500,1000,'#0e1a12','#2a3d2e','Querformat 2'),
  demoPhoto(1500,1000,'#111316','#373a40','Querformat 3')
];
const list = () => st.photos.length ? st.photos : DEMO;

/* ---------- layout ---------- */
/* ---------- Layouts (ersetzt buildSlides/cells/hitCell der Mac-Quelle) ----------
   Jedes Layout liefert Felder in 1080 × H(). n = Anzahl Fotos, rand = welcher Rahmen-Regler gilt, abstand = nutzt den Abstand.
   Ein Foto merkt sich, wo eine Slide beginnt: lay = Layout am ersten Foto, mit = gehört zur Slide davor. Ohne beides gilt die Automatik. */
const reihe=(x,y,w,h,n,g)=>{ const e=(h-g*(n-1))/n; return Array.from({length:n},(_,i)=>({x,y:y+i*(e+g),w,h:e})); };
const LAYOUTS={
  rahmen:{name:'Einzeln',n:1,rand:'border',f:(b)=>[{x:b,y:b,w:W-2*b,h:H()-2*b}]},
  voll:{name:'Vollbild',n:1,f:()=>[{x:0,y:0,w:W,h:H()}]},
  galerie:{name:'Galerie',n:1,f:(b,m,g,ps)=>{ const p=ps[0], ar=p?p.w/p.h:1.5, bw=W-2*96, bh=H()-2*170, w=Math.min(bw,bh*ar), h=w/ar; return [{x:(W-w)/2,y:(H()-h)/2,w,h}]; }},
  kino:{name:'Kino',n:1,f:()=>{ const h=Math.round(W/2.1); return [{x:0,y:(H()-h)/2,w:W,h}]; }},
  pano:{name:'Panorama',n:1,seiten:2,f:(b,m,g,ps,teil)=>[{x:-teil*W,y:0,w:2*W,h:H()}]},
  zwei:{name:'Zwei',n:2,rand:'margin',abstand:true,f:(b,m,g)=>reihe(m,m,W-2*m,H()-2*m,2,g)},
  paar:{name:'Paar',n:2,rand:'margin',abstand:true,f:(b,m,g)=>{ const w=(W-2*m-g)/2; return [0,1].map(i=>({x:m+i*(w+g),y:m,w,h:H()-2*m})); }},
  detail:{name:'Detail',n:2,f:()=>{ const w=430, h=Math.round(w*1.25); return [{x:0,y:0,w:W,h:H()},{x:W-w-56,y:H()-h-56,w,h,saum:12}]; }},
  drei:{name:'Drei',n:3,rand:'margin',abstand:true,f:(b,m,g)=>reihe(m,m,W-2*m,H()-2*m,3,g)},
  dreivoll:{name:'Drei randlos',n:3,f:()=>reihe(0,0,W,H(),3,0)},
  gross:{name:'Groß + 2',n:3,rand:'margin',abstand:true,f:(b,m,g)=>{ const h=H()-2*m, o=Math.round((h-g)*.62), w=(W-2*m-g)/2, u=h-g-o; return [{x:m,y:m,w:W-2*m,h:o},{x:m,y:m+o+g,w,h:u},{x:m+w+g,y:m+o+g,w,h:u}]; }},
  seite:{name:'Hoch + 2',n:3,rand:'margin',abstand:true,f:(b,m,g)=>{ const w=Math.round((W-2*m-g)*.6), r=W-2*m-g-w; return [{x:m,y:m,w,h:H()-2*m},...reihe(m+w+g,m,r,H()-2*m,2,g)]; }},
  raster:{name:'Raster',n:4,rand:'margin',abstand:true,f:(b,m,g)=>{ const w=(W-2*m-g)/2, h=(H()-2*m-g)/2; return [0,1,2,3].map(i=>({x:m+(i%2)*(w+g),y:m+(i>>1)*(h+g),w,h})); }}
};
function buildSlides(ps){
  const gr=[]; let g=null;
  for(const p of ps){
    if(p.lay&&LAYOUTS[p.lay]){ g={lay:p.lay,photos:[p],fest:true}; gr.push(g); }
    else if(p.mit&&g&&g.fest&&g.photos.length<LAYOUTS[g.lay].n) g.photos.push(p);
    else if(p.orient==='P'){ g={lay:'rahmen',photos:[p]}; gr.push(g); }
    else if(g&&!g.fest&&g.lay==='drei'&&!p.brk&&g.photos.length<3) g.photos.push(p);
    else { g={lay:'drei',photos:[p]}; gr.push(g); }
  }
  const out=[];
  gr.forEach((x,nr)=>{ const L=LAYOUTS[x.lay]; for(let t=0;t<(L.seiten||1);t++) out.push({...x,nr,teil:t,type:L.n===1?'portrait':'stack'}); });
  return out;
}
function cells(s){ const L=LAYOUTS[s.lay]; return L.f(st.border,st.margin,st.gap,s.photos,s.teil||0).map((c,i)=>({...c,p:s.photos[i]||null})); }
const frei=s=>s.teil?0:LAYOUTS[s.lay].n-s.photos.length;
// oberstes Feld zuerst: das kleine Detailbild liegt über dem großen
function hitCell(s,pt){ return cells(s).reverse().find(c=>pt[0]>=c.x&&pt[0]<=c.x+c.w&&pt[1]>=c.y&&pt[1]<=c.y+c.h); }

/* Slides als Gruppen bearbeiten und zurückschreiben. Danach steht die Aufteilung fest, nur neue Fotos ordnen sich automatisch ein. */
const gruppen=()=>slides.filter(s=>!s.teil).map(s=>({lay:s.lay,photos:s.photos.slice()}));
function schreibe(gr){
  st.photos=[];
  gr.filter(g=>g.photos.length).forEach(g=>g.photos.forEach((p,k)=>{ p.lay=k?null:g.lay; p.mit=k>0; p.brk=k===0; st.photos.push(p); }));
}
const rest=(ps,lay)=>ps.length?[{lay:ps.length===LAYOUTS[lay].n?lay:['rahmen','zwei','drei','raster'][ps.length-1],photos:ps}]:[];

/* Layout anwenden. Wer mehrere hintereinander ausprobiert, startet immer vom selben Stand, es geht also nichts durcheinander. */
let probe=null, eigen=false;
function setzeLayout(id,alle){
  if(!st.photos.length) return;
  const nr=slides[aktuell()].nr;
  if(!probe||(!alle&&probe.nr!==nr)) probe={nr,gr:gruppen()};
  const gr=probe.gr.map(g=>({lay:g.lay,photos:g.photos.slice()})), L=LAYOUTS[id];
  if(alle){
    const ps=gr.flatMap(g=>g.photos);
    if(!L){ ps.forEach(p=>{ p.lay=null; p.mit=false; p.brk=false; }); st.photos=ps; }
    else { const neu=[]; for(let i=0;i<ps.length;i+=L.n) neu.push({lay:id,photos:ps.slice(i,i+L.n)}); schreibe(neu); }
  } else {
    const g=gr[probe.nr], alt=g.lay, zuviel=g.photos.splice(L.n); g.lay=id;
    gr.splice(probe.nr+1,0,...rest(zuviel,alt)); schreibe(gr);
  }
  eigen=true; rebuild(); eigen=false;
  const ziel=slides.findIndex(s=>s.nr===(alle?0:probe.nr)); if(ziel>=0) zeige(ziel);
  zeigeWahl();
}

/* Auswahl: Kacheln mit Mini-Vorschau */
const vorlagen=document.createElement('section'); vorlagen.className='side vorlagen'; vorlagen.id='vorlagen'; vorlagen.setAttribute('aria-label','Layout');
const vTitel=document.createElement('h2'); vTitel.textContent='Layout';
const vSeg=document.createElement('div'); vSeg.className='seg'; let fuerAlle=false;
[['Diese Slide',false],['Alle Slides',true]].forEach(([t,a])=>{ const b=document.createElement('button'); b.textContent=t; b.onclick=()=>{ fuerAlle=a; zeigeWahl(); }; vSeg.append(b); });
const vListe=document.createElement('div'); vListe.className='vliste';
function mini(id){
  const L=LAYOUTS[id], s=L&&L.seiten===2?2:1, bild='<rect width="'+(1080*s)+'" height="1440" class="vb"/>';
  if(!L) return '<svg viewBox="0 0 1080 1440" aria-hidden="true">'+bild+'<path d="M540 330l75 235 235 75-235 75-75 235-75-235-235-75 235-75z" class="vf"/><path d="M820 960l38 117 117 38-117 38-38 117-38-117-117-38 117-38z" class="vf"/></svg>';
  const alt=st.fmt; st.fmt='34'; const f=L.f(95,80,60,[],0); st.fmt=alt;
  const r=f.map(c=>(c.saum?'<rect x="'+(c.x-45)+'" y="'+(c.y-45)+'" width="'+(c.w+90)+'" height="'+(c.h+90)+'" class="vb"/>':'')+'<rect x="'+c.x+'" y="'+c.y+'" width="'+c.w+'" height="'+c.h+'" class="vf"/>').join('');
  const trenn=id==='dreivoll'?[480,960].map(y=>'<path d="M0 '+y+'H1080" class="vt"/>').join(''):s===2?'<path d="M1080 0V1440" class="vt ge"/>':'';
  return '<svg viewBox="0 0 '+(1080*s)+' 1440" aria-hidden="true">'+bild+r+trenn+'</svg>';
}
['auto',...Object.keys(LAYOUTS)].forEach(id=>{
  const b=document.createElement('button'); b.className='vk'; b.dataset.l=id; b.innerHTML=mini(id);
  const n=document.createElement('span'); n.textContent=id==='auto'?'Auto':LAYOUTS[id].name; b.append(n);
  b.onclick=()=>setzeLayout(id,fuerAlle||id==='auto'); vListe.append(b);
});
vorlagen.append(vTitel,vSeg,vListe);
function zeigeWahl(){
  [...vSeg.children].forEach((b,i)=>b.classList.toggle('on',!!i===fuerAlle));
  vorlagen.classList.toggle('alle',fuerAlle);
  const s=slides[aktuell()], auto=st.photos.length&&st.photos.every(p=>!p.lay&&!p.mit), gleich=fuerAlle&&new Set(slides.map(x=>x.lay)).size>1;
  const an=!st.photos.length?null:fuerAlle?(auto?'auto':gleich?null:s.lay):s&&s.lay;
  [...vListe.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===an));
}
// Handy: eigener Bereich über der Leiste. Computer: oberste Gruppe in den Einstellungen.
function platziereVorlagen(){ if(schmal.matches) $('app').append(vorlagen); else $('inspector').prepend(vorlagen); }
function drawCell(ctx,c,src){
  const p=c.p, s=Math.max(c.w/p.w,c.h/p.h)*(p.z||1);
  const sw=c.w/s, sh=c.h/s, sx=(p.w-sw)*p.fx, sy=(p.h-sh)*p.fy, k=src.width/p.w;
  ctx.drawImage(src,sx*k,sy*k,sw*k,sh*k,c.x,c.y,c.w,c.h);
}
function paint(ctx,s,scale,srcFor){
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  ctx.fillStyle=st.frame; ctx.fillRect(0,0,W,H());
  for(const c of cells(s)) if(c.p){ if(c.saum){ ctx.fillStyle=st.frame; ctx.fillRect(c.x-c.saum,c.y-c.saum,c.w+2*c.saum,c.h+2*c.saum); } drawCell(ctx,c,srcFor(c.p)); }
}
function drawPreview(s){
  touch();
  if(MTWeb.finger) s.cv.style.touchAction=cells(s).some(c=>c.p&&c.p.w*Math.max(c.w/c.p.w,c.h/c.p.h)*(c.p.z||1)-c.w>c.w*.05)?'none':'pan-x';
  const ctx=s.cv.getContext('2d');
  paint(ctx,s,PS,p=>p.prev);
  if(s.lay==='rahmen'&&!schmal.matches){   // placement guide, preview only — never exported
    const b=st.border;
    ctx.save();
    ctx.setLineDash([16,11]); ctx.lineWidth=3.5; ctx.strokeStyle='#36d6e0';
    ctx.strokeRect(b,b,W-2*b,H()-2*b);
    ctx.restore();
  }
  if(s.type==='stack'){               // free slots, preview only
    for(const c of cells(s)){
      if(c.p) continue;
      ctx.save(); if(c.saum){ ctx.fillStyle=st.frame; ctx.fillRect(c.x-c.saum,c.y-c.saum,c.w+2*c.saum,c.h+2*c.saum); } if(c.saum) ctx.fillRect(c.x,c.y,c.w,c.h);
      ctx.fillStyle='rgba(54,214,224,.10)'; ctx.fillRect(c.x,c.y,c.w,c.h);
      ctx.setLineDash([16,11]); ctx.lineWidth=3.5; ctx.strokeStyle='#36d6e0';
      ctx.strokeRect(c.x+14,c.y+14,c.w-28,c.h-28);
      const n=parseInt(st.frame.slice(1),16), light=(n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>128;
      ctx.fillStyle=light?'#0a7480':'#36d6e0'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='600 38px system-ui, sans-serif';
      ctx.fillText(c.w<440?'+':'+ Foto einfügen',c.x+c.w/2,c.y+c.h/2);
      ctx.restore();
    }
  }
}

/* ---------- motion: things travel from where they are on screen to where they belong ---------- */
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const EASE='cubic-bezier(.32,.72,0,1)';
const ICON={
  brush:'<path d="M18.4 2.6a2 2 0 0 1 2.9 2.9L11 15.8l-3.8.9.9-3.8z"/><path d="M7.2 16.7c-1.6 0-3 1.3-3 3 0 .8-.5 1.3-1.2 1.3 2.2 1.5 6.2 1 6.2-2.3"/>',
  trash:'<path d="M4.5 6.5h15M9.5 6V4.5h5V6M6.5 6.5l.8 12.2a1.8 1.8 0 0 0 1.8 1.8h5.8a1.8 1.8 0 0 0 1.8-1.8l.8-12.2"/>',
  copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 5.5v-.3A1.7 1.7 0 0 0 13.8 3.5H5.7A2.2 2.2 0 0 0 3.5 5.7v8.1a1.7 1.7 0 0 0 1.7 1.7h.3"/>',
  left:'<path d="m14.5 6-6 6 6 6"/>', right:'<path d="m9.5 6 6 6-6 6"/>',
  swap:'<path d="M4 9h15l-4-4M20 15H5l4 4"/>', save:'<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
  grip:'<g fill="currentColor" stroke="none"><circle cx="8" cy="5" r="1.8"/><circle cx="16" cy="5" r="1.8"/><circle cx="8" cy="12" r="1.8"/><circle cx="16" cy="12" r="1.8"/><circle cx="8" cy="19" r="1.8"/><circle cx="16" cy="19" r="1.8"/></g>'
};
const svg=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICON[n]+'</svg>';
const rects=root=>new Map([...root.children].map(c=>[c.dataset.k,c.getBoundingClientRect()]));
function flip(root,old){
  if(calm.matches||!old.size) return;
  for(const c of root.children){
    const o=old.get(c.dataset.k), n=c.getBoundingClientRect();
    if(!o) c.animate([{opacity:0,transform:'scale(.96)'},{opacity:1,transform:'none'}],{duration:260,easing:EASE});
    else if(Math.abs(o.left-n.left)>1||Math.abs(o.top-n.top)>1) c.animate([{transform:'translate('+(o.left-n.left)+'px,'+(o.top-n.top)+'px)'},{transform:'none'}],{duration:400,easing:EASE});
  }
}

/* ---------- stage ---------- */
function rebuild(){ slides=buildSlides(list()); renderStage(); renderRail(); updateStat(); handySync(); }
function renderStage(){
  const sc=$('scroller'), old=rects(sc), x=sc.scrollLeft; sc.innerHTML='';
  document.body.classList.toggle('is-demo',!st.photos.length);
  slides.forEach((s,i)=>{
    const fig=document.createElement('figure'); fig.className='slide'; fig.dataset.k=(st.photos.length?'s':'demo')+s.photos[0].id+(s.teil?'b':'');
    const cv=document.createElement('canvas');
    cv.width=Math.round(W*PS); cv.height=Math.round(H()*PS);
    cv.setAttribute('aria-label','Slide '+(i+1));
    s.cv=cv; drawPreview(s); attachPan(cv,s);
    const cap=document.createElement('figcaption');
    const num=document.createElement('span'); num.className='num'; num.textContent=i+1;
    const lab=document.createElement('span');
    lab.textContent = LAYOUTS[s.lay].name;
    cap.append(num,lab);
    if(frei(s)>0){
      const w=document.createElement('span'); w.className='warn';
      w.textContent = frei(s)===1 ? '1 Platz frei' : frei(s)+' Plätze frei';
      cap.append(w);
    }
    if(st.photos.length && slides.length>1){
      const ctl=document.createElement('span'); ctl.className='ctl';
      const l=ib('left','Slide eine Position nach vorne',()=>swapSlides(i,i-1)); l.disabled=i===0;
      const r=ib('right','Slide eine Position nach hinten',()=>swapSlides(i,i+1)); r.disabled=i===slides.length-1;
      const grip=document.createElement('span'); grip.className='grip'; grip.innerHTML=svg('grip');
      grip.title='Ziehen und auf eine andere Slide ablegen zum Tauschen'; grip.draggable=true;
      grip.addEventListener('dragstart',e=>{ dragFrom=i; e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain','slide-'+i); fig.classList.add('dragging'); });
      grip.addEventListener('dragend',()=>{ dragFrom=null; document.querySelectorAll('.slide').forEach(f=>f.classList.remove('dragging','drop-target')); });
      ctl.append(l,r,grip); cap.append(ctl);
      fig.addEventListener('dragover',e=>{ if(dragFrom===null) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect='move'; if(dragFrom!==i) fig.classList.add('drop-target'); });
      fig.addEventListener('dragleave',e=>{ if(!fig.contains(e.relatedTarget)) fig.classList.remove('drop-target'); });
      fig.addEventListener('drop',e=>{ if(dragFrom===null) return; e.preventDefault(); e.stopPropagation(); const from=dragFrom; dragFrom=null; swapSlides(from,i); });
    }
    fig.append(cv,cap); sc.append(fig);
  });
  sc.scrollLeft=x; flip(sc,old); updateNav();
}
function redrawAll(){ slides.forEach(s=>s.cv && drawPreview(s)); }
function slidePt(cv,e){ const r=cv.getBoundingClientRect(); return [(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H()]; }
function attachPan(cv,s){
  let d=null, moved=0, tap=0; const pts=new Map();
  const spread=()=>{ const [a,b]=[...pts.values()]; return Math.hypot(a[0]-b[0],a[1]-b[1]); };
  const reset=p=>{ p.fx=.5; p.fy=.5; p.z=1; drawPreview(s); };
  cv.addEventListener('pointerdown',e=>{
    const pt=slidePt(cv,e), c=hitCell(s,pt);
    if(d&&pts.size===1){ pts.set(e.pointerId,pt); cv.setPointerCapture(e.pointerId); d.dist=spread(); d.z=d.p.z||1; moved=99; return; }
    if(!c||!c.p||pts.size) return;
    pts.clear(); pts.set(e.pointerId,pt); moved=0;
    cv.setPointerCapture(e.pointerId); d={p:c.p,last:pt}; cv.classList.add('grabbing');
  });
  cv.addEventListener('pointermove',e=>{
    if(!d){ const c=hitCell(s,slidePt(cv,e)); cv.style.cursor = c&&!c.p ? 'pointer' : ''; return; }
    if(!pts.has(e.pointerId)) return;
    const pt=slidePt(cv,e), p=d.p; pts.set(e.pointerId,pt);
    if(pts.size===2){ if(d.dist>0) p.z=Math.max(1,Math.min(4,d.z*spread()/d.dist)); drawPreview(s); return; }
    const c=cells(s).find(x=>x.p===p);
    const sc=Math.max(c.w/p.w,c.h/p.h)*(p.z||1), ox=p.w*sc-c.w, oy=p.h*sc-c.h;
    if(ox>0.5) p.fx=clamp(p.fx-(pt[0]-d.last[0])/ox);
    if(oy>0.5) p.fy=clamp(p.fy-(pt[1]-d.last[1])/oy);
    moved+=Math.abs(pt[0]-d.last[0])+Math.abs(pt[1]-d.last[1]);
    d.last=pt; drawPreview(s);
  });
  const end=e=>{
    if(!pts.delete(e.pointerId)||!d) return;
    if(pts.size){ d.last=[...pts.values()][0]; return; }
    const p=d.p; d=null; cv.classList.remove('grabbing');
    if(e.type==='pointerup'&&e.pointerType==='touch'&&moved<14){ const n=Date.now(); if(n-tap<350){ tap=0; reset(p); } else tap=n; }
  };
  cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',end);
  cv.addEventListener('click',e=>{ const c=hitCell(s,slidePt(cv,e)); if(c&&!c.p) openPicker(s); });
  cv.addEventListener('touchstart',e=>{ if(e.touches.length>1) e.preventDefault(); },{passive:false});
  cv.addEventListener('dblclick',e=>{ const c=hitCell(s,slidePt(cv,e)); if(c&&c.p) reset(c.p); });
  cv.addEventListener('wheel',e=>{
    const c=hitCell(s,slidePt(cv,e));
    if(!c||!c.p) return;
    e.preventDefault();
    c.p.z=Math.max(1,Math.min(4,(c.p.z||1)*Math.exp(-e.deltaY*0.0015)));
    drawPreview(s);
  },{passive:false});
}

/* ---------- photo list ---------- */
function ib(txt,label,fn){ const b=document.createElement('button'); b.className='ib'; b.innerHTML=svg(txt); b.setAttribute('aria-label',label); b.title=label; b.onclick=fn; return b; }
function moveTo(i,j){
  if(i===j||j<0||j>=st.photos.length) return;
  const m=st.photos.map(p=>[p.lay,p.mit,p.brk]), fest=m.some(x=>x[0]);
  const [p]=st.photos.splice(i,1); st.photos.splice(j,0,p);
  if(fest) st.photos.forEach((q,k)=>{ [q.lay,q.mit,q.brk]=m[k]; }); else p.brk=false;
  rebuild();
}
// swap two whole slides; brk marks the first photo of each slide so landscape groups stay together
function swapSlides(i,j){
  if(!st.photos.length||i===j||i<0||j<0||i>=slides.length||j>=slides.length) return;
  const gr=gruppen(), a=slides[i].nr, b=slides[j].nr+(slides[i].nr===slides[j].nr?(j>i?1:-1):0); if(!gr[b]) return;
  [gr[a],gr[b]]=[gr[b],gr[a]]; schreibe(gr);
  rebuild();
  const fig=$('scroller').children[j];
  if(fig) fig.scrollIntoView({behavior:'smooth',inline:'nearest',block:'nearest'});
}
function renderRail(){
  const ol=$('plist'), old=rects(ol); ol.innerHTML=''; ol.classList.remove('sorting');
  document.body.classList.toggle('has-photos',st.photos.length>0);
  st.photos.forEach((p,i)=>{
    const li=document.createElement('li'); li.dataset.k=p.id; li.tabIndex=0;
    li.title='Ziehen zum Umsortieren (Tastatur: ⌥↑ und ⌥↓)';
    const im=document.createElement('img'); im.src=p.thumb||p.url; im.alt=''; im.draggable=false;
    const meta=document.createElement('div'); meta.className='meta';
    const nm=document.createElement('span'); nm.className='nm'; nm.textContent=(p.name||'Foto '+(i+1)).replace(/\.[^.]+$/,'');
    const tag=document.createElement('button'); tag.className='tag'; tag.textContent='Slide '+slideOf(p); tag.title='Slide zeigen'; tag.onclick=()=>zeige(slideOf(p)-1);
    meta.append(nm,tag);
    const acts=document.createElement('div'); acts.className='acts';
    const rt=ib('brush','Retuschieren',()=>openEditor(p));
    if(p.work&&p.undo&&p.undo.length){ rt.classList.add('edited'); rt.title='Retuschiert, erneut bearbeiten'; }
    acts.append(rt,ib('trash','Entfernen',()=>removePhotos([p])));
    li.append(im,meta,acts); ol.append(li);
    if(p.work&&p.undo&&p.undo.length){ const dn=document.createElement('span'); dn.className='done'; dn.title='Retuschiert'; li.append(dn); }
    li.addEventListener('keydown',e=>{
      if(!e.altKey||(e.key!=='ArrowUp'&&e.key!=='ArrowDown')) return;
      e.preventDefault(); const j=i+(e.key==='ArrowUp'?-1:1); if(j<0||j>=st.photos.length) return;
      moveTo(i,j); $('plist').children[j].focus();
    });
    (schmal.matches?attachStrip:attachSort)(li,i);
  });
  $('clearBtn').classList.toggle('hidden', !st.photos.length);
  flip(ol,old);
}
// direct manipulation: the row sticks to the pointer, the others make room, the ends give way softly
function attachSort(li,i){
  let d=null;
  const ol=$('plist');
  li.addEventListener('pointerdown',e=>{ if(e.button!==0||e.target.closest('button')||(e.pointerType==='touch'&&e.target.tagName!=='IMG')) return; d={y:e.clientY,on:false,to:i}; li.setPointerCapture(e.pointerId); });
  li.addEventListener('pointermove',e=>{
    if(!d) return;
    let dy=e.clientY-d.y;
    if(!d.on){ if(Math.abs(dy)<5||st.photos.length<2) return; d.on=true; d.h=li.offsetHeight+2; ol.classList.add('sorting'); li.classList.add('lift'); }
    const min=-i*d.h, max=(st.photos.length-1-i)*d.h, soft=o=>o*60*.55/(60+.55*Math.abs(o));
    if(dy<min) dy=min+soft(dy-min); else if(dy>max) dy=max+soft(dy-max);
    li.style.transform='translateY('+dy+'px)';
    d.to=Math.max(0,Math.min(st.photos.length-1,i+Math.round(dy/d.h)));
    [...ol.children].forEach((o,k)=>{ if(o===li) return; const s=k>i&&k<=d.to?-1:k<i&&k>=d.to?1:0; o.style.transform=s?'translateY('+s*d.h+'px)':''; });
  });
  const end=ok=>{ if(!d) return; const {on,to}=d; d=null; if(!on) return; if(ok&&to!==i) moveTo(i,to); else renderRail(); };
  li.addEventListener('pointerup',()=>end(true)); li.addEventListener('pointercancel',()=>end(false));
}
// removing is forgiving: undo instead of a confirmation question
let trash=null;
function toast(text,undo,commit){ dropTrash(); trash={undo,commit,timer:setTimeout(dropTrash,8000)}; $('toastText').textContent=text; $('toast').setAttribute('aria-hidden','false'); }
function removePhotos(ps){
  if(!ps.length) return;
  const before=st.photos.slice(), gone=ps.slice(), marken=before.map(p=>[p.lay,p.mit,p.brk]);
  toast(gone.length===1?'Foto entfernt':gone.length+' Fotos entfernt',
    ()=>{ before.forEach((p,k)=>{ [p.lay,p.mit,p.brk]=marken[k]; }); st.photos=before.concat(st.photos.filter(p=>!before.includes(p))); rebuild(); },
    ()=>gone.forEach(p=>{ if(!st.photos.includes(p)&&p.url.startsWith('blob:')) URL.revokeObjectURL(p.url); }));
  if(st.photos.some(p=>p.lay)) schreibe(gruppen().map(g=>({lay:g.lay,photos:g.photos.filter(p=>!gone.includes(p))}))); else st.photos=st.photos.filter(p=>!gone.includes(p));
  rebuild();
}
const takeTrash=()=>{ $('toast').setAttribute('aria-hidden','true'); const t=trash; trash=null; if(t) clearTimeout(t.timer); return t; };
function dropTrash(){ const t=takeTrash(); if(t){ if(t.commit) t.commit(); touch(); } }
function undoRemove(){ const t=takeTrash(); if(t) t.undo(); }
$('toastUndo').onclick=undoRemove;
function updateStat(){
  const n=st.photos.length, m=slides.length;
  $('stat').textContent = n ? n+(n===1?' Foto':' Fotos')+' · '+m+(m===1?' Slide':' Slides')+(storeOK?'':' · wird hier nicht gesichert') : 'Noch keine Fotos';
  $('tip').textContent = n ? (MTWeb.finger?'Hoch oder runter ziehen verschiebt · zwei Finger zoomen':'Ziehen verschiebt den Ausschnitt · Mausrad zoomt · Doppelklick setzt zurück') : 'So sieht dein Post aus: Hochformat einzeln, Querformat zu dritt';
  $('fmtDim').textContent=W+' × '+H()+' Pixel';
  $('exportBtn').disabled=!n;
}

/* ---------- upload ---------- */
const fileInput=$('file'), drop=$('drop');
drop.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); fileInput.click(); } });
fileInput.addEventListener('change',e=>{ handleFiles(e.target.files); fileInput.value=''; });
let dragFrom=null;   // index of the slide being dragged, null when files are dragged in
const isFileDrag=e=>dragFrom===null && [...(e.dataTransfer.types||[])].includes('Files');
[drop,$('stage')].forEach(el=>{
  el.addEventListener('dragover',e=>{ if(!isFileDrag(e)) return; e.preventDefault(); drop.classList.add('over'); });
  el.addEventListener('dragleave',()=>drop.classList.remove('over'));
  el.addEventListener('drop',e=>{ if(!isFileDrag(e)) return; e.preventDefault(); drop.classList.remove('over'); if(e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });
});
/* ---------- image info (title / keywords) for the export theme ---------- */
function decodeXml(s){ return s.replace(/&#x([0-9a-f]+);/gi,(m,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(m,d)=>String.fromCodePoint(+d)).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'); }
function jpegSegments(b){
  const out=[]; if(b[0]!==0xFF||b[1]!==0xD8) return out;
  let i=2;
  while(i+4<b.length && b[i]===0xFF){
    const m=b[i+1]; if(m===0xDA||m===0xD9) break;
    const len=(b[i+2]<<8)|b[i+3]; out.push({m,start:i+4,end:Math.min(b.length,i+2+len)}); i+=2+len;
  }
  return out;
}
async function readMeta(f){
  const meta={title:'',keywords:[]};
  try{
    const b=new Uint8Array(await f.slice(0,Math.min(f.size,2*1024*1024)).arrayBuffer());
    const td=new TextDecoder('utf-8');
    for(const s of jpegSegments(b)){
      if(s.m===0xE1){                                   // XMP
        const t=td.decode(b.subarray(s.start,s.end)); if(t.indexOf('<x:xmpmeta')<0) continue;
        const li=tag=>{ const m=t.match(new RegExp('<'+tag+'>[\\s\\S]*?<rdf:li[^>]*>([\\s\\S]*?)</rdf:li>')); return m?decodeXml(m[1]).trim():''; };
        const at=name=>{ const m=t.match(new RegExp(name+'="([^"]*)"'))||t.match(new RegExp('<'+name+'>([^<]*)</'+name+'>')); return m?decodeXml(m[1]).trim():''; };
        meta.title = meta.title || li('dc:title') || at('photoshop:Headline');
        const subj=t.match(/<dc:subject>([\s\S]*?)<\/dc:subject>/);
        if(subj && !meta.keywords.length) meta.keywords=[...subj[1].matchAll(/<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/g)].map(m=>decodeXml(m[1]).trim()).filter(Boolean);
      } else if(s.m===0xED){                            // IPTC inside Photoshop APP13
        const kw=[]; let title='';
        for(let i=s.start;i+5<s.end;i++){
          if(b[i]!==0x1C||b[i+1]!==0x02) continue;
          const ds=b[i+2], len=(b[i+3]<<8)|b[i+4];
          if(len<=0||len>256||i+5+len>s.end) continue;
          const v=td.decode(b.subarray(i+5,i+5+len)).trim();
          if(ds===0x05||ds===0x69){ if(!title) title=v; } else if(ds===0x19) kw.push(v);
          i+=4+len;
        }
        meta.title = meta.title || title;
        if(!meta.keywords.length) meta.keywords=kw.filter(Boolean);
      }
    }
  }catch(e){}
  return meta;
}
function nameTheme(name){
  let s=(name||'').replace(/\.[^.]+$/,'');
  s=s.replace(/^(_?DSC[FN]?|IMG|DJI|GOPR|PXL|_MG|MVIMG|Screenshot|Foto|Photo)[_\-\s]?/i,'');
  s=s.replace(/[_\-.\s]+/g,' ');
  s=s.replace(/\b(copy|kopie|edit|edited|bearbeitet|final|export|v\d+)\b/ig,' ');
  s=s.replace(/\b\d+\b/g,' ').replace(/\s+/g,' ').trim();
  return s.length>=3 && /[a-zäöüß]/i.test(s) ? s : '';
}
function detectTheme(ps){
  const rank=arr=>{ const m=new Map(); arr.forEach(v=>{ const k=v.toLowerCase(); const e=m.get(k)||{v,n:0}; e.n++; m.set(k,e); }); return [...m.values()].sort((a,b)=>b.n-a.n); };
  const titles=rank(ps.map(p=>p.meta&&p.meta.title||'').filter(Boolean));
  if(titles.length) return {theme:titles[0].v, source:'Bildtitel'};
  const kws=rank(ps.flatMap(p=>p.meta&&p.meta.keywords||[]));
  if(kws.length){
    const common=kws.filter(k=>k.n>=Math.ceil(ps.length/2)).slice(0,2);
    return {theme:(common.length?common:kws.slice(0,1)).map(k=>k.v).join(' '), source:'Stichwörtern'};
  }
  const names=rank(ps.map(p=>nameTheme(p.name)).filter(Boolean));
  if(names.length) return {theme:names[0].v, source:'Dateiname'};
  return {theme:'',source:''};
}
function sanitizeTheme(s){
  s=(s||'').normalize('NFC').replace(/[\/\\:*?"<>|#%{}\[\]^~`$\0]+/g,' ').replace(/_/g,' ').trim()
    .replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^[-.]+|[-.]+$/g,'').slice(0,48);
  return s||'Post';
}
const today=()=>{ const d=new Date(), z=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate()); };

function loadPhoto(f){
  return Promise.all([loadImage(f),readMeta(f)]).then(([p,meta])=>{ if(p){ p.name=f.name; p.meta=meta; p.file=f; p.pid=newId(); p.strokes=[]; } return p; });
}
function loadImage(f){
  return new Promise(res=>{
    const url=URL.createObjectURL(f); const img=new Image();
    img.onload=()=>{
      const w=img.naturalWidth, h=img.naturalHeight, r=Math.min(1,1400/Math.max(w,h));
      const c=document.createElement('canvas'); c.width=Math.round(w*r); c.height=Math.round(h*r);
      const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(img,0,0,c.width,c.height);
      res({id:uid++,img,prev:c,w,h,orient:h>=w?'P':'L',fx:.5,fy:.5,url});
    };
    img.onerror=()=>{ URL.revokeObjectURL(url); res(null); };
    img.src=url;
  });
}
async function handleFiles(files){
  const arr=[...files].filter(f=>f.type.startsWith('image/')||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
  const loaded=[]; for(const f of arr){ if(arr.length>1) $('stat').textContent=MTWeb.t('Lade Foto')+' '+(loaded.length+1)+' / '+arr.length; loaded.push(await loadPhoto(f)); }
  MTWeb.sheet(null);
  const ok=loaded.filter(Boolean);
  const neu=ok.slice(), hier=st.photos.length?slides[aktuell()]:null;
  if(hier&&hier.fest&&frei(hier)>0){ const gr=gruppen(), g=gr[hier.nr]; while(neu.length&&g.photos.length<LAYOUTS[g.lay].n) g.photos.push(neu.shift()); schreibe(gr); }
  st.photos.push(...neu);
  const bad=loaded.length-ok.length;
  $('pHint').textContent = bad ? (bad===1?'1 Datei ließ':bad+' Dateien ließen')+' sich nicht öffnen. Speichere sie als JPG und füge sie erneut hinzu.' : '';
  $('pHint').classList.toggle('hidden',!bad);
  rebuild();
}
$('clearBtn').onclick=()=>removePhotos(st.photos);

/* ---------- settings ---------- */
$('fmtSeg').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  [...e.currentTarget.children].forEach(c=>c.classList.toggle('on',c===b));
  st.fmt=b.dataset.f; saveSettings(); rebuild();
});
/* settings persist per viewer, so the frame stays identical from post to post */
const SKEY='acs.settings.v1';
function saveSettings(){ try{ localStorage.setItem(SKEY,JSON.stringify({fmt:st.fmt,border:st.border,frame:st.frame,gap:st.gap,margin:st.margin,sharpen:st.sharpen})); }catch(e){} }
function loadSettings(){
  try{
    const v=JSON.parse(localStorage.getItem(SKEY)||'null'); if(!v) return;
    if(v.fmt==='34'||v.fmt==='45') st.fmt=v.fmt;
    ['border','gap','margin'].forEach(k=>{ if(Number.isFinite(v[k])) st[k]=v[k]; });
    if(/^#[0-9a-f]{6}$/i.test(v.frame||'')) st.frame=v.frame;
    if(['off','leicht','stark'].includes(v.sharpen)) st.sharpen=v.sharpen;
  }catch(e){}
}
function syncUI(){
  [...$('fmtSeg').children].forEach(b=>b.classList.toggle('on',b.dataset.f===st.fmt));
  [['border','borderVal'],['gap','gapVal'],['margin','marginVal']].forEach(([k,l])=>{ $(k).value=st[k]; $(l).textContent=st[k]+' px'; });
  $('frameSw').querySelectorAll('.sw').forEach(s=>s.classList.toggle('on',s.dataset.c===st.frame.toLowerCase()));
  $('framePick').value=st.frame; markCustom(); document.querySelectorAll('input[type=range]').forEach(fill);
  [...$('sharpSeg').children].forEach(b=>b.classList.toggle('on',b.dataset.s===st.sharpen));
}
const fill=el=>el.style.setProperty('--p',((el.value-el.min)/(el.max-el.min)*100)+'%');
const markCustom=()=>$('framePick').classList.toggle('on',!FRAMES.some(([c])=>c===st.frame.toLowerCase()));
function slider(id,key,valId){
  $(id).addEventListener('input',e=>{ st[key]=+e.target.value; $(valId).textContent=e.target.value+' px'; fill(e.target); saveSettings(); redrawAll(); });
}
slider('border','border','borderVal'); slider('gap','gap','gapVal'); slider('margin','margin','marginVal');
$('sharpSeg').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; st.sharpen=b.dataset.s; [...e.currentTarget.children].forEach(c=>c.classList.toggle('on',c===b)); saveSettings(); if(SHARE&&!forceZip) prerender(); });
const FRAMES=[['#ffffff','Weiß'],['#f1eee8','Warmweiß'],['#000000','Schwarz'],['#17191d','Anthrazit']];
(function(){
  const box=$('frameSw');
  const pick=document.createElement('input'); pick.type='color'; pick.id='framePick'; pick.value='#ffffff'; pick.title='Eigene Farbe'; pick.setAttribute('aria-label','Eigene Rahmenfarbe');
  FRAMES.forEach(([c,name],i)=>{
    const s=document.createElement('button'); s.className='sw'+(i===0?' on':''); s.style.background=c; s.dataset.c=c; s.title=name; s.setAttribute('aria-label','Rahmen '+name);
    s.onclick=()=>{ box.querySelectorAll('.sw').forEach(x=>x.classList.remove('on')); s.classList.add('on'); st.frame=c; pick.value=c; markCustom(); saveSettings(); redrawAll(); };
    box.append(s);
  });
  pick.addEventListener('input',e=>{ box.querySelectorAll('.sw').forEach(x=>x.classList.remove('on')); st.frame=e.target.value; markCustom(); saveSettings(); redrawAll(); });
  box.append(pick);
})();

/* ---------- navigation ---------- */
function step(d){
  const sc=$('scroller'), first=sc.querySelector('.slide'); if(!first) return;
  sc.scrollBy({left:d*(first.getBoundingClientRect().width+32),behavior:'smooth'});
}
function updateNav(){
  const sc=$('scroller'), max=sc.scrollWidth-sc.clientWidth;
  $('prevBtn').disabled=max<8||sc.scrollLeft<8; $('nextBtn').disabled=max<8||sc.scrollLeft>max-8;
}
$('scroller').addEventListener('scroll',updateNav,{passive:true});
if(window.ResizeObserver) new ResizeObserver(updateNav).observe($('scroller'));
function showInspector(on){ document.body.classList.toggle('insp',on); $('inspBtn').setAttribute('aria-pressed',on); }
$('inspBtn').onclick=()=>{ const on=!document.body.classList.contains('insp'); showInspector(on); if(!floats.matches) try{ localStorage.setItem('acs.insp',on?'1':'0'); }catch(e){} };
const floats=matchMedia('(max-width:1040px)');
const inspDefault=()=>{ let v=null; try{ v=localStorage.getItem('acs.insp'); }catch(e){} showInspector(!floats.matches && v!=='0'); };
inspDefault(); floats.addEventListener('change',inspDefault);
// while a sheet is open the window behind it is out of reach
const syncInert=()=>{ const open=['expOverlay','pickOverlay','edOverlay','draftOverlay'].some(i=>!$(i).classList.contains('hidden')); $('app').inert=$('dock').inert=document.querySelector('.info').inert=open; document.querySelector('body > .toolbar').inert=open; };
['expOverlay','pickOverlay','edOverlay','draftOverlay'].forEach(i=>new MutationObserver(syncInert).observe($(i),{attributes:true,attributeFilter:['class']}));
$('prevBtn').onclick=()=>step(-1); $('nextBtn').onclick=()=>step(1);
document.addEventListener('keydown',e=>{
  if(ed.p){ edKey(e); return; }
  if(pickSlide){ if(e.key==='Escape') closePicker(); return; }
  if(!$('draftOverlay').classList.contains('hidden')){ if(e.key==='Escape') closeDrafts(); return; }
  if(!$('expOverlay').classList.contains('hidden')){
    if(e.key==='Escape') closeExport();
    else if(e.key==='Enter'&&e.target.id==='expTheme'&&!$('expZip').disabled){ e.preventDefault(); $('expZip').click(); }
    return;
  }
  if(e.key==='Escape'&&floats.matches) showInspector(false);
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&trash){ e.preventDefault(); undoRemove(); return; }
  if(e.target.tagName==='INPUT'||e.altKey) return;
  if(e.key==='ArrowRight') step(1);
  if(e.key==='ArrowLeft') step(-1);
});

/* ---------- export ---------- */
/* Best-quality export: every photo area is computed from the full-resolution original,
   downscaled bicubic (Catmull-Rom, like Photoshop), optional screen sharpening,
   and saved as JPEG 100 % (the only level where the browser keeps full colour resolution 4:4:4). */
/*HQ-START*/
// Catmull-Rom bicubic (= Photoshop "Bikubisch"); measured best of Lanczos-2/3, Mitchell, Catmull-Rom against an ideal reference
function filterK(x){ x=Math.abs(x); if(x<1) return 1.5*x*x*x-2.5*x*x+1; if(x<2) return -0.5*x*x*x+2.5*x*x-4*x+2; return 0; }
// filter taps for mapping outN output pixels onto the source interval [s0, s0+sLen)
function lzWeights(outN,s0,sLen,inN){
  const scale=sLen/outN, f=Math.max(1,scale), support=2*f, res=new Array(outN);
  for(let o=0;o<outN;o++){
    const center=s0+(o+0.5)*scale;
    const lo=Math.max(0,Math.floor(center-support)), hi=Math.min(inN-1,Math.ceil(center+support));
    const n=hi-lo+1, w=new Float32Array(n); let sum=0;
    for(let k=0;k<n;k++){ const v=filterK((lo+k+0.5-center)/f); w[k]=v; sum+=v; }
    if(sum!==0) for(let k=0;k<n;k++) w[k]/=sum;
    res[o]={i0:lo,n,w};
  }
  return res;
}
// src: RGBA bytes (sw x sh); region (rx,ry,rw,rh) in src pixels -> Float32 RGB (ow x oh), separable two-pass
function resampleHQ(src,sw,sh,rx,ry,rw,rh,ow,oh){
  const wx=lzWeights(ow,rx,rw,sw), wy=lzWeights(oh,ry,rh,sh);
  const y0=wy[0].i0, y1=wy[oh-1].i0+wy[oh-1].n-1, rows=y1-y0+1;
  const tmp=new Float32Array(rows*ow*3);
  for(let y=y0;y<=y1;y++){
    const sOff=y*sw*4, tOff=(y-y0)*ow*3;
    for(let o=0;o<ow;o++){
      const c=wx[o], w=c.w; let r=0,g=0,b=0, p=sOff+c.i0*4;
      for(let k=0;k<c.n;k++,p+=4){ const wk=w[k]; r+=src[p]*wk; g+=src[p+1]*wk; b+=src[p+2]*wk; }
      const t=tOff+o*3; tmp[t]=r; tmp[t+1]=g; tmp[t+2]=b;
    }
  }
  const out=new Float32Array(ow*oh*3), stride=ow*3;
  for(let o=0;o<oh;o++){
    const c=wy[o], w=c.w, base=(c.i0-y0)*stride;
    for(let x=0;x<ow;x++){
      let r=0,g=0,b=0, t=base+x*3;
      for(let k=0;k<c.n;k++,t+=stride){ const wk=w[k]; r+=tmp[t]*wk; g+=tmp[t+1]*wk; b+=tmp[t+2]*wk; }
      const q=(o*ow+x)*3; out[q]=r; out[q+1]=g; out[q+2]=b;
    }
  }
  return out;
}
function gaussKernel(sigma){
  const r=Math.max(1,Math.ceil(sigma*3)), k=new Float32Array(2*r+1); let s=0;
  for(let i=-r;i<=r;i++){ const v=Math.exp(-(i*i)/(2*sigma*sigma)); k[i+r]=v; s+=v; }
  for(let i=0;i<k.length;i++) k[i]/=s;
  return k;
}
// unsharp mask on luminance only (no colour fringes), like Photoshop's Unsharp Mask in luminosity mode
function unsharp(img,w,h,amount,sigma,threshold){
  if(!(amount>0)) return img;
  const k=gaussKernel(sigma), r=(k.length-1)/2, n=w*h;
  const L=new Float32Array(n), T=new Float32Array(n), B=new Float32Array(n);
  for(let i=0,j=0;i<n;i++,j+=3) L[i]=0.299*img[j]+0.587*img[j+1]+0.114*img[j+2];
  for(let y=0;y<h;y++){ const row=y*w; for(let x=0;x<w;x++){ let a=0; for(let i=-r;i<=r;i++){ const xx=x+i<0?0:x+i>=w?w-1:x+i; a+=L[row+xx]*k[i+r]; } T[row+x]=a; } }
  for(let y=0;y<h;y++){ for(let x=0;x<w;x++){ let a=0; for(let i=-r;i<=r;i++){ const yy=y+i<0?0:y+i>=h?h-1:y+i; a+=T[yy*w+x]*k[i+r]; } B[y*w+x]=a; } }
  const out=new Float32Array(img.length);
  for(let i=0,j=0;i<n;i++,j+=3){
    const dl=L[i]-B[i], d=Math.abs(dl)<threshold?0:dl*amount;
    out[j]=img[j]+d; out[j+1]=img[j+1]+d; out[j+2]=img[j+2]+d;
  }
  return out;
}
/*HQ-END*/
const zipLaden=()=>new Promise(r=>{ const e=document.createElement('script'); e.src='/mytemplate/jszip.min.js'; e.onload=e.onerror=()=>r(); document.head.append(e); });
const SHARPEN={off:0, leicht:0.2, stark:0.45};
const tick=()=>new Promise(r=>setTimeout(r,0));
// oriented full-resolution pixels of a photo (retouched version if there is one)
function fullSource(p){
  if(p.demo) return p.img;
  if(p.work) return p.work;
  const r=Math.min(1,Math.sqrt(MAXAREA/(p.w*p.h)));
  const c=document.createElement('canvas'); c.width=Math.round(p.w*r); c.height=Math.round(p.h*r);
  const x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high'; x.fillStyle=st.frame; x.fillRect(0,0,c.width,c.height); x.drawImage(p.img,0,0,c.width,c.height);
  return c;
}
async function renderHQ(s){
  const c=document.createElement('canvas'); c.width=W; c.height=H();
  const ctx=c.getContext('2d'); ctx.fillStyle=st.frame; ctx.fillRect(0,0,W,H());
  for(const cell of cells(s)){
    if(!cell.p) continue;
    if(cell.saum){ ctx.fillStyle=st.frame; ctx.fillRect(Math.round(cell.x-cell.saum),Math.round(cell.y-cell.saum),Math.round(cell.w+2*cell.saum),Math.round(cell.h+2*cell.saum)); }
    await tick();
    const p=cell.p, x0=Math.round(cell.x), y0=Math.round(cell.y), x1=Math.round(cell.x+cell.w), y1=Math.round(cell.y+cell.h);
    const cw=x1-x0, ch=y1-y0; if(cw<1||ch<1) continue;
    let srcC=fullSource(p); const k=srcC.width/p.w;
    // same cover/zoom/position maths as the preview, in source-canvas pixels
    const sc=Math.max(cw/p.w,ch/p.h)*(p.z||1), sw=cw/sc, sh=ch/sc, sx=(p.w-sw)*p.fx, sy=(p.h-sh)*p.fy;
    const vx=Math.max(0,x0), vw=Math.min(W,x1)-vx; if(vw<1) continue;
    const rx=(sx+(vx-x0)/sc)*k, ry=sy*k, rw=vw/sc*k, rh=sh*k;
    const pad=Math.ceil(2*Math.max(1,rw/vw))+2;
    const bx0=Math.max(0,Math.floor(rx)-pad), by0=Math.max(0,Math.floor(ry)-pad);
    const bx1=Math.min(srcC.width,Math.ceil(rx+rw)+pad), by1=Math.min(srcC.height,Math.ceil(ry+rh)+pad);
    const data=srcC.getContext('2d',{willReadFrequently:true}).getImageData(bx0,by0,bx1-bx0,by1-by0).data;
    if(!p.work&&!p.demo){ srcC.width=srcC.height=0; srcC=null; }   // free the temporary full-size copy
    let rgb=resampleHQ(data,bx1-bx0,by1-by0,rx-bx0,ry-by0,rw,rh,vw,ch);
    rgb=unsharp(rgb,vw,ch,SHARPEN[st.sharpen]||0,0.6,1.5);
    const out=ctx.createImageData(vw,ch), d=out.data;
    for(let i=0,j=0;i<rgb.length;i+=3,j+=4){ d[j]=rgb[i]; d[j+1]=rgb[i+1]; d[j+2]=rgb[i+2]; d[j+3]=255; }
    ctx.putImageData(out,vx,y0);
  }
  return c;
}
const toJpg = c => new Promise((r,f)=>c.toBlob(b=>{ c.width=c.height=0; b?r(b):f(new Error('Zu wenig Speicher')); },'image/jpeg',1));
const fname = i => 'slide-'+String(i+1).padStart(2,'0')+'.jpg';
function setMsg(t,cls){ const m=$('expMsg'); m.textContent=t; m.className='msg'+(cls?' '+cls:''); }
async function offer(name,blob,okText){
  if(!downloads && window.self===window.top){
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    setMsg(okText,'ok'); return true;
  }
  if(!downloads){ setMsg('Speichern geht in diesem Fenster nicht. Öffne die Seite direkt im Browser.','err'); return; }
  try{ await downloads.save({filename:name,data:blob}); setMsg(okText,'ok'); return true; }
  catch(err){
    const code=err&&err.code;
    if(code==='declined') setMsg('Abgebrochen.');
    else if(code==='rate_limited') setMsg('Kurz warten und nochmal versuchen.','err');
    else setMsg('Speichern nicht möglich'+(code?' ('+code+')':'')+'.','err');
    return false;
  }
}
/* Handy: erst alle Slides rechnen, dann teilen. Das Teilen-Menü öffnet sich nur direkt nach einem Tippen. */
const SHARE=MTWeb.teilen;
let ready=null, run=0;
async function prerender(){
  const me=++run, btn=$('expZip'), files=[]; ready=null; btn.disabled=true; $('expZipLabel').textContent='Bereite vor …';
  try{
    for(let i=0;i<slides.length;i++){
      setMsg('Erzeuge Slide '+(i+1)+' von '+slides.length+' …');
      const blob=await toJpg(await renderHQ(slides[i])); if(me!==run) return;
      files.push(new File([blob],fname(i),{type:'image/jpeg'}));
    }
    ready=files; btn.disabled=false; $('expZipLabel').textContent='In Fotos sichern'; setMsg('Fertig. Tippe auf „In Fotos sichern“.','ok');
  }catch(e){ if(me!==run) return; btn.disabled=false; forceZip=true; $('expZipLabel').textContent='Als ZIP laden'; setMsg(exportError(e),'err'); }
}
async function share(files){
  try{ await navigator.share({files}); setMsg('Gesichert oder geteilt.','ok'); }
  catch(e){
    if(e&&e.name==='AbortError') setMsg('Abgebrochen.');
    else { forceZip=true; $('expZipLabel').textContent='Als ZIP laden'; setMsg('Teilen geht hier nicht. Lade die Slides als ZIP.','err'); }
  }
}
function openExport(){
  if(!st.photos.length) return;
  const g=$('expGrid'); g.innerHTML=''; setMsg('');
  const free=slides.reduce((a,s)=>a+frei(s),0);
  if(free) setMsg(free===1?'Ein Platz ist noch leer und bleibt in der Rahmenfarbe.':free+' Plätze sind noch leer und bleiben in der Rahmenfarbe.','err');
  $('expInfo').textContent = slides.length+(slides.length===1?' Slide':' Slides')+' · '+W+' × '+H()+' Pixel · JPEG in bester Qualität';
  slides.forEach((s,i)=>{
    const d=document.createElement('div'); d.className='exp-slide';
    const im=document.createElement('img'); { const c=document.createElement('canvas'); c.width=s.cv.width; c.height=s.cv.height; paint(c.getContext('2d'),s,PS,p=>p.prev); im.src=c.toDataURL('image/jpeg',.85); }   // without guides im.alt='Slide '+(i+1);
    const lab=document.createElement('div'); lab.className='lab';
    const sp=document.createElement('span'); sp.textContent=i+1;
    const b=ib('save','Nur Slide '+(i+1)+' sichern');
    b.onclick=async()=>{ if(SHARE&&!forceZip){ if(ready) share([ready[i]]); return; } setMsg('Erzeuge Slide '+(i+1)+' …'); const blob=await toJpg(await renderHQ(s)); offer(fname(i),blob,'Slide '+(i+1)+' gespeichert.'); };
    lab.append(sp,b); d.append(im,lab); g.append(d);
  });
  $('expOverlay').classList.remove('hidden');
  prepareTarget();
  if(SHARE) prerender(); else $('expTheme').focus();
}
function closeExport(){ run++; ready=null; $('expOverlay').classList.add('hidden'); }
$('exportBtn').onclick=openExport;
$('expClose').onclick=closeExport;
$('expOverlay').addEventListener('click',e=>{ if(e.target.id==='expOverlay') closeExport(); });
/* folder name: Datum_Thema_Version, version counts exports of the same theme on the same day */
/* Export folder: picked ONCE in the system folder dialog. The browser then allows writing
   only inside that one folder (no full disk access). The handle is remembered in IndexedDB. */
const LKEY='acs.exports.v1';
let themeMemo={sig:'',val:''}, pathTimer=null, forceZip=false, dirHandle=null;
const photoSig=()=>st.photos.map(p=>p.id).sort((a,b)=>a-b).join(',');
const FOLDER='MyTemplate';
const pickerOK=()=>false;   // Web: ZIP oder Teilen-Menü
function idb(){ return new Promise((res,rej)=>{ const r=indexedDB.open('acs',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); }
async function idbGet(k){ const db=await idb(); return new Promise((res,rej)=>{ const q=db.transaction('kv').objectStore('kv').get(k); q.onsuccess=()=>res(q.result||null); q.onerror=()=>rej(q.error); }); }
async function idbSet(k,v){ const db=await idb(); return new Promise((res,rej)=>{ const t=db.transaction('kv','readwrite'); t.objectStore('kv').put(v,k); t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); }); }
async function knownDir(){ if(!dirHandle){ try{ dirHandle=window.MyTemplateNative ? await MyTemplateNative.folder() : await idbGet('exportDir'); }catch(e){ dirHandle=null; } if(dirHandle&&dirHandle.name!==FOLDER) dirHandle=null; } return dirHandle; }
async function dirPermission(h){ try{ return await h.queryPermission({mode:'readwrite'}); }catch(e){ return 'denied'; } }
async function chooseDir(){
  const h=await window.showDirectoryPicker({id:'expaustemp',mode:'readwrite',startIn:'desktop'});
  if(h.name!==FOLDER){ const e=new Error('Gewählt war „'+h.name+'“. Bitte den Ordner '+FOLDER+' auswählen, nur dort darf gespeichert werden.'); e.name='WrongFolder'; throw e; }
  dirHandle=h; if(!window.MyTemplateNative) try{ await idbSet('exportDir',h); }catch(e){}
  return h;
}
async function writableDir(){            // called from the Save click
  const h=await knownDir();
  if(h){
    let p=await dirPermission(h);
    if(p!=='granted'){ try{ p=await h.requestPermission({mode:'readwrite'}); }catch(e){ p='denied'; } }
    if(p==='granted') return h;
  }
  return chooseDir();
}
async function entryNames(h,kind){ const out=[]; for await (const [name,e] of h.entries()) if(!kind||e.kind===kind) out.push(name); return out; }
async function hasEntry(h,name){ const l=name.toLowerCase(); return (await entryNames(h)).some(n=>n.toLowerCase()===l); }
async function existingNames(h){
  if(h) return entryNames(h,'directory');
  try{ return JSON.parse(localStorage.getItem(LKEY)||'[]'); }catch(e){ return []; }
}
function rememberExport(name){ try{ const a=JSON.parse(localStorage.getItem(LKEY)||'[]'); a.push(name); localStorage.setItem(LKEY,JSON.stringify(a.slice(-300))); }catch(e){} }
function versionFrom(names,date,theme){
  const pre=(date+'_'+theme+'_').toLowerCase(); let max=-1;
  for(const n of names){ const l=String(n).toLowerCase(); if(!l.startsWith(pre)) continue; const r=l.slice(pre.length); if(/^\d+$/.test(r)) max=Math.max(max,parseInt(r,10)); }
  return String(max+1).padStart(2,'0');
}
async function folderName(h){
  const date=today(), theme=sanitizeTheme($('expTheme').value);
  return date+'_'+theme+'_'+versionFrom(await existingNames(h),date,theme);
}
function exportError(e){
  const n=e&&e.name, m=String(e&&e.message||e);
  if(n==='AbortError') return 'Ordnerwahl abgebrochen.';
  if(n==='WrongFolder') return m;
  if(n==='NotFoundError') return 'Der Ordner '+FOLDER+' wurde nicht gefunden. Wähle ihn über „Ändern“ neu aus.';
  if(n==='NotAllowedError') return 'Der Zugriff auf '+FOLDER+' wurde nicht erlaubt. Speichere nochmal und bestätige die Nachfrage.';
  if(n==='SecurityError') return 'Ordnerzugriff ist in diesem Fenster gesperrt. Nochmal klicken lädt den Ordner als ZIP.';
  return 'Speichern fehlgeschlagen: '+m;
}
async function refreshPath(){
  const el=$('expPath'), c=document.createElement('code');
  try{
    if(pickerOK()&&!forceZip){
      const h=await knownDir(), ok=!!h && (await dirPermission(h))==='granted';
      const name = ok ? await folderName(h) : today()+'_'+sanitizeTheme($('expTheme').value)+'_??';
      c.textContent=(h?h.name:FOLDER)+'/'+name+'/';
      el.innerHTML=''; el.append(c);
      if(!h) el.append('');
      else if(!ok) el.append('Den Zugriff bestätigst du beim Speichern kurz.');
      $('expPick').classList.toggle('hidden',!h);
    } else {
      c.textContent=(await folderName(null))+'/';
      el.innerHTML=''; el.append(c);
      $('expPick').classList.add('hidden');
    }
  }catch(e){ el.textContent=exportError(e); }
}
function prepareTarget(){
  const det=detectTheme(st.photos), sig=photoSig(), remembered=themeMemo.sig===sig&&themeMemo.val;
  const own=!remembered&&cur&&cur.named;
  $('expTheme').value = remembered ? themeMemo.val : own ? cur.name : det.theme;
  $('expThemeSrc').textContent = remembered ? 'Wie beim letzten Export' : own ? 'Name des Entwurfs' : (det.source ? 'Erkannt aus '+det.source : 'Nicht erkannt, bitte eintragen');
  forceZip=false; $('expShow').classList.add('hidden');
  $('expZipLabel').textContent = SHARE ? 'In Fotos sichern' : 'Als ZIP laden';
    refreshPath();
}
$('expTheme').addEventListener('input',()=>{ clearTimeout(pathTimer); pathTimer=setTimeout(refreshPath,250); });
async function saveToPicked(){
  const h=await writableDir();
  const date=today(), theme=sanitizeTheme($('expTheme').value);
  let name=await folderName(h), v=parseInt(name.slice(name.lastIndexOf('_')+1),10);
  while(await hasEntry(h,name)){ v++; name=date+'_'+theme+'_'+String(v).padStart(2,'0'); }
  const d=await h.getDirectoryHandle(name,{create:true});
  for(let i=0;i<slides.length;i++){
    setMsg('Speichere Slide '+(i+1)+' von '+slides.length+' …');
    const fn=fname(i);
    if(await hasEntry(d,fn)) throw new Error('Datei existiert schon: '+fn);
    const blob=await toJpg(await renderHQ(slides[i]));
    const fh=await d.getFileHandle(fn,{create:true}), w=await fh.createWritable();
    await w.write(blob); await w.close();
  }
  rememberExport(name);
  setMsg((slides.length===1?'1 JPG':slides.length+' JPGs')+' gespeichert in '+h.name+'/'+name,'ok');
  if(h.reveal){ $('expShow').classList.remove('hidden'); $('expShow').onclick=()=>h.reveal(name).catch(()=>{}); }
  refreshPath();
}
async function saveZip(){
  if(!window.JSZip) await zipLaden();
  if(!window.JSZip){ setMsg('ZIP nicht verfügbar. Slides einzeln über „JPG“ sichern.','err'); return; }
  const name=await folderName(null), zip=new JSZip(), dir=zip.folder(name);
  for(let i=0;i<slides.length;i++){
    setMsg('Erzeuge Slide '+(i+1)+' von '+slides.length+' …');
    dir.file(fname(i), await toJpg(await renderHQ(slides[i])));
  }
  setMsg('Packe Ordner …');
  const blob=await zip.generateAsync({type:'blob',compression:'STORE'});
  if(await offer(name+'.zip',blob,'„'+name+'“ als ZIP gespeichert. Doppelklick öffnet den Ordner.')){ rememberExport(name); refreshPath(); }
}
$('expZip').onclick=async()=>{
  if(SHARE&&!forceZip){ if(ready) share(ready); return; }
  const btn=$('expZip'); btn.disabled=true;
  themeMemo={sig:photoSig(),val:$('expTheme').value.trim()};
  if(themeMemo.val&&cur&&themeMemo.val!==draftName()){ cur.name=themeMemo.val; cur.named=true; touch(); }
  try{ if(pickerOK()&&!forceZip) await saveToPicked(); else await saveZip(); }
  catch(e){
    const n=e&&e.name;
    setMsg(exportError(e), n==='AbortError'?'':'err');
    if(n==='SecurityError'){ forceZip=true; $('expZipLabel').textContent='Als ZIP laden'; refreshPath(); }
  }
  finally{ btn.disabled=false; }
};
$('expPick').onclick=async()=>{
  try{ await chooseDir(); setMsg('Export-Ordner: '+dirHandle.name,'ok'); }catch(e){ setMsg(exportError(e)); }
  refreshPath();
};

/* ---------- picker: fill a free slot in a landscape slide ---------- */
let pickSlide=null;
function slideOf(p){ const i=slides.findIndex(s=>s.photos.includes(p)); return i<0?null:i+1; }
function openPicker(s){
  if(!st.photos.length) return;            // example layout has no free slots
  pickSlide=s;
  const g=$('pickGrid'); g.innerHTML='';
  const others=st.photos.filter(p=>!s.photos.includes(p));
  if(!others.length){
    const n=document.createElement('p'); n.className='empty-note';
    n.textContent='Keine weiteren Fotos vorhanden. Füge unten ein neues hinzu.'; g.append(n);
  }
  others.forEach(p=>{
    const b=document.createElement('button'); b.className='pick';
    const im=document.createElement('img'); im.src=p.thumb||p.url; im.alt='';
    const lab=document.createElement('span');
    lab.textContent=(p.orient==='P'?'Hochformat':'Querformat')+' · Slide '+slideOf(p); b.append(im,lab);
    b.onclick=()=>insertInto(s,p);
    g.append(b);
  });
  $('pickOverlay').classList.remove('hidden');
  $('pickClose').focus();
}
function closePicker(){ pickSlide=null; $('pickOverlay').classList.add('hidden'); }
function insertInto(s,p){
  const gr=gruppen(); gr.forEach(g=>{ g.photos=g.photos.filter(q=>q!==p); }); const g=gr[s.nr]; g.photos.push(p);
  p.fx=.5; p.fy=.5; p.z=1; schreibe(gr);
  closePicker(); rebuild();
}
$('pickClose').onclick=closePicker;
$('pickOverlay').addEventListener('click',e=>{ if(e.target.id==='pickOverlay') closePicker(); });
$('pickUpload').addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); $('pickFile').click(); } });
$('pickFile').addEventListener('change',async e=>{
  const f=e.target.files[0]; e.target.value='';
  if(!f||!pickSlide) return;
  const p=await loadPhoto(f);
  if(!p){ $('pickGrid').innerHTML='<p class="empty-note">Datei konnte nicht geöffnet werden (z. B. HEIC in Chrome). Als JPG exportieren und erneut versuchen.</p>'; return; }
  insertInto(pickSlide,p);
});

/* ---------- retouch: spot healing ---------- */
/*HEAL-START*/
function dilate(M,w,h,k){
  let a=M;
  for(let it=0;it<k;it++){
    const b=new Uint8Array(a);
    for(let y=0;y<h;y++){ const row=y*w;
      for(let x=0;x<w;x++){ const i=row+x; if(a[i]) continue;
        if((x>0&&a[i-1])||(x<w-1&&a[i+1])||(y>0&&a[i-w])||(y<h-1&&a[i+w])) b[i]=1; } }
    a=b;
  }
  return a;
}
function sub(arr,max){ if(arr.length<=max) return arr; const out=[], st=arr.length/max; for(let k=0;k<max;k++) out.push(arr[Math.floor(k*st)]); return out; }
// T: RGBA pixels of a crop (changed in place), M: 1 = pixel to remove.
// 1) find a nearby patch whose surroundings match the ring around the mask (texture, not brightness)
// 2) copy it in, 3) solve a membrane (Laplace) for the colour difference along the edge, so light and tone blend seamlessly.
function healCore(T,cw,ch,M){
  const MD=dilate(M,cw,ch,3), mIdx=[], rIdx=[];
  let bx0=cw,by0=ch,bx1=-1,by1=-1;
  for(let i=0;i<cw*ch;i++){
    if(!MD[i]) continue;
    const x=i%cw,y=(i/cw)|0;
    if(x<bx0)bx0=x; if(x>bx1)bx1=x; if(y<by0)by0=y; if(y>by1)by1=y;
    if(M[i]) mIdx.push(i); else rIdx.push(i);
  }
  if(!mIdx.length||!rIdx.length) return null;
  bx1++; by1++;
  const size=Math.max(bx1-bx0,by1-by0);
  const R=Math.min(Math.max(cw,ch),Math.round(size*2.2+24));
  const rs=sub(rIdx,700), ms=sub(mIdx,400);
  const lum=i=>0.299*T[i*4]+0.587*T[i*4+1]+0.114*T[i*4+2];
  let lm=0; for(const i of rs) lm+=lum(i); lm/=rs.length;
  let vT=0; for(const i of rs){ const d=lum(i)-lm; vT+=d*d; } vT/=rs.length;
  const valid=(dx,dy)=>{
    const x0=bx0+dx,x1=bx1+dx,y0=by0+dy,y1=by1+dy;
    if(x0<0||y0<0||x1>cw||y1>ch) return false;
    return x1<=bx0||x0>=bx1||y1<=by0||y0>=by1;
  };
  const score=(dx,dy)=>{
    const off=dy*cw+dx, n=rs.length; let mr=0,mg=0,mb=0;
    for(const i of rs){ const j=(i+off)*4,k=i*4; mr+=T[k]-T[j]; mg+=T[k+1]-T[j+1]; mb+=T[k+2]-T[j+2]; }
    mr/=n; mg/=n; mb/=n;
    let s=0;
    for(const i of rs){ const j=(i+off)*4,k=i*4; const er=T[k]-T[j]-mr, eg=T[k+1]-T[j+1]-mg, eb=T[k+2]-T[j+2]-mb; s+=er*er+eg*eg+eb*eb; }
    s/=n;
    let im=0; for(const i of ms) im+=lum(i+off); im/=ms.length;
    let vS=0; for(const i of ms){ const d=lum(i+off)-im; vS+=d*d; } vS/=ms.length;
    s+=1.5*Math.abs(vS-vT)+0.05*(mr*mr+mg*mg+mb*mb);
    return s*(1+0.3*Math.hypot(dx,dy)/R);
  };
  const step=Math.max(1,Math.round(size/6));
  let best=null,bs=Infinity;
  for(let dy=-R;dy<=R;dy+=step) for(let dx=-R;dx<=R;dx+=step){
    if(!valid(dx,dy)) continue; const s=score(dx,dy); if(s<bs){ bs=s; best=[dx,dy]; }
  }
  if(best&&step>1){
    const [cx,cy]=best;
    for(let dy=cy-step;dy<=cy+step;dy++) for(let dx=cx-step;dx<=cx+step;dx++){
      if(!valid(dx,dy)) continue; const s=score(dx,dy); if(s<bs){ bs=s; best=[dx,dy]; }
    }
  }
  const use=!!best, off=use?best[1]*cw+best[0]:0;
  const S=(i,c)=>use?T[(i+off)*4+c]:0;
  const Dv=new Float32Array(cw*ch*3), fixed=new Uint8Array(cw*ch), nb=new Int32Array(mIdx.length*4);
  let a0=0,a1=0,a2=0,cnt=0;
  mIdx.forEach((i,k)=>{
    const x=i%cw,y=(i/cw)|0;
    const ns=[x>0?i-1:-1,x<cw-1?i+1:-1,y>0?i-cw:-1,y<ch-1?i+cw:-1];
    ns.forEach((n,q)=>{
      nb[k*4+q]=n;
      if(n<0||M[n]||fixed[n]) return;
      fixed[n]=1;
      for(let c=0;c<3;c++) Dv[n*3+c]=T[n*4+c]-S(n,c);
      a0+=Dv[n*3]; a1+=Dv[n*3+1]; a2+=Dv[n*3+2]; cnt++;
    });
  });
  if(cnt){ a0/=cnt; a1/=cnt; a2/=cnt; }
  for(const i of mIdx){ Dv[i*3]=a0; Dv[i*3+1]=a1; Dv[i*3+2]=a2; }
  const iters=Math.min(1200,80+4*size), w=1.9;
  for(let it=0;it<iters;it++){
    for(let k=0;k<mIdx.length;k++){
      const i=mIdx[k]; let s0=0,s1=0,s2=0,c=0;
      for(let q=0;q<4;q++){ const n=nb[k*4+q]; if(n<0) continue; s0+=Dv[n*3]; s1+=Dv[n*3+1]; s2+=Dv[n*3+2]; c++; }
      if(!c) continue;
      Dv[i*3]+=w*(s0/c-Dv[i*3]); Dv[i*3+1]+=w*(s1/c-Dv[i*3+1]); Dv[i*3+2]+=w*(s2/c-Dv[i*3+2]);
    }
  }
  for(const i of mIdx) for(let c=0;c<3;c++){ const v=S(i,c)+Dv[i*3+c]; T[i*4+c]=v<0?0:v>255?255:Math.round(v); }
  return {bx0,by0,bx1,by1,off:best};
}
/*HEAL-END*/

const MAXAREA=MTWeb.klein?16e6:50e6;   // full resolution (A7 IV = 33 MP); cap only for extreme files
function ensureWork(p){
  if(p.work) return p.work;
  const r=Math.min(1,Math.sqrt(MAXAREA/(p.w*p.h)));
  const c=document.createElement('canvas'); c.width=Math.round(p.w*r); c.height=Math.round(p.h*r);
  const x=c.getContext('2d',{willReadFrequently:true}); x.imageSmoothingQuality='high'; x.drawImage(p.img,0,0,c.width,c.height);
  p.work=c; p.undo=[];
  return c;
}
function refreshPrev(p){
  const src=p.work||p.img, r=Math.min(1,1400/Math.max(p.w,p.h));
  const c=document.createElement('canvas'); c.width=Math.round(p.w*r); c.height=Math.round(p.h*r);
  const x=c.getContext('2d'); x.imageSmoothingQuality='high'; x.drawImage(src,0,0,c.width,c.height);
  p.prev=c;
  if(p.work){
    const tr=160/Math.min(p.w,p.h), t=document.createElement('canvas');
    t.width=Math.max(1,Math.round(p.w*tr)); t.height=Math.max(1,Math.round(p.h*tr));
    t.getContext('2d').drawImage(c,0,0,t.width,t.height); p.thumb=t.toDataURL('image/jpeg',.8);
  } else p.thumb=null;
}
function heal(work,pts,r){
  const IW=work.width, IH=work.height;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const [x,y] of pts){ x0=Math.min(x0,x); y0=Math.min(y0,y); x1=Math.max(x1,x); y1=Math.max(y1,y); }
  const pad=Math.ceil(r)+6;
  x0=Math.floor(x0-pad); y0=Math.floor(y0-pad); x1=Math.ceil(x1+pad); y1=Math.ceil(y1+pad);
  const R=Math.round(Math.max(x1-x0,y1-y0)*2.2+24)+4;
  const cx0=Math.max(0,x0-R), cy0=Math.max(0,y0-R), cx1=Math.min(IW,x1+R), cy1=Math.min(IH,y1+R);
  const cw=cx1-cx0, ch=cy1-cy0;
  if(cw<4||ch<4) return null;
  const mc=document.createElement('canvas'); mc.width=cw; mc.height=ch;
  const mx=mc.getContext('2d',{willReadFrequently:true});
  mx.translate(-cx0,-cy0); mx.fillStyle='#fff'; mx.strokeStyle='#fff'; mx.lineCap='round'; mx.lineJoin='round'; mx.lineWidth=r*2;
  mx.beginPath(); mx.arc(pts[0][0],pts[0][1],r,0,Math.PI*2); mx.fill();
  if(pts.length>1){ mx.beginPath(); mx.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++) mx.lineTo(pts[i][0],pts[i][1]); mx.stroke(); }
  const md=mx.getImageData(0,0,cw,ch).data;
  let M=new Uint8Array(cw*ch); for(let i=0;i<M.length;i++) M[i]=md[i*4+3]>16?1:0;
  M=dilate(M,cw,ch,1);
  const wctx=work.getContext('2d',{willReadFrequently:true});
  const img=wctx.getImageData(cx0,cy0,cw,ch), before=new Uint8ClampedArray(img.data);
  const info=healCore(img.data,cw,ch,M);
  if(!info) return null;
  const sx=info.bx0, sy=info.by0, sw=info.bx1-info.bx0, sh=info.by1-info.by0;
  const snap=new ImageData(sw,sh), out=new ImageData(sw,sh);
  for(let y=0;y<sh;y++){
    const a=((sy+y)*cw+sx)*4;
    snap.data.set(before.subarray(a,a+sw*4),y*sw*4);
    out.data.set(img.data.subarray(a,a+sw*4),y*sw*4);
  }
  wctx.putImageData(out,cx0+sx,cy0+sy);
  return {x:cx0+sx,y:cy0+sy,data:snap,fallback:!info.off};
}

/* ---------- retouch editor ---------- */
const ed={p:null,vs:1,fit:1,ox:0,oy:0,tool:'brush',size:30,stroke:null,pending:null,hover:null,space:false,pan:null,resetArm:false};
const edCanvas=$('edCanvas'), edStage=$('edStage'), edLayer=document.createElement('canvas');
function edMsg(t,cls){ const m=$('edMsg'); m.textContent=t||'Stelle übermalen und loslassen, dann verschwindet sie'; m.className='stat'+(cls?' '+cls:''); }
function openEditor(p){
  if(!p||p.demo) return;
  MTWeb.sheet(null); edFingers.clear(); ed.pinch=null;
  ensureWork(p); ed.p=p; ed.stroke=ed.pending=ed.pan=null; ed.resetArm=false;
  $('edReset').textContent='Alle Retuschen verwerfen';
  $('edOverlay').classList.remove('hidden');
  if(document.activeElement) document.activeElement.blur();
  sizeEd(); fitEd(); updEdUI(); drawEd(); edMsg('');
}
function closeEditor(){
  const p=ed.p; if(!p) return;
  ed.p=null; ed.space=false; ed.stroke=ed.pending=ed.pan=null;
  $('edOverlay').classList.add('hidden');
  refreshPrev(p); rebuild();
}
function sizeEd(){
  const r=edStage.getBoundingClientRect(), d=window.devicePixelRatio||1;
  edCanvas.width=edLayer.width=Math.max(1,Math.round(r.width*d));
  edCanvas.height=edLayer.height=Math.max(1,Math.round(r.height*d));
}
function fitEd(){
  const r=edStage.getBoundingClientRect(), wk=ed.p.work;
  const free=Math.max(80,r.height-$('edTools').offsetHeight-34);      // keep the floating tools clear of the photo
  ed.fit=Math.min(r.width/wk.width,free/wk.height)*0.95; ed.vs=ed.fit;
  ed.ox=(wk.width-r.width/ed.vs)/2; ed.oy=(wk.height-free/ed.vs)/2;
}
function zoomAt(f,sx,sy){
  const nv=Math.max(ed.fit*0.5,Math.min(16,ed.vs*f)), ix=sx/ed.vs+ed.ox, iy=sy/ed.vs+ed.oy;
  ed.vs=nv; ed.ox=ix-sx/nv; ed.oy=iy-sy/nv; drawEd();
}
const edTool=()=>ed.space?'hand':ed.tool;
function strokePath(c,s){
  c.beginPath(); c.arc(s.pts[0][0],s.pts[0][1],s.r,0,Math.PI*2); c.fill();
  if(s.pts.length>1){ c.beginPath(); c.moveTo(s.pts[0][0],s.pts[0][1]); for(let i=1;i<s.pts.length;i++) c.lineTo(s.pts[i][0],s.pts[i][1]); c.stroke(); }
}
function drawEd(){
  if(!ed.p) return;
  const d=window.devicePixelRatio||1, c=edCanvas.getContext('2d'), k=d*ed.vs;
  c.setTransform(1,0,0,1,0,0); c.globalAlpha=1; c.fillStyle='#0d0d0e'; c.fillRect(0,0,edCanvas.width,edCanvas.height);
  c.setTransform(k,0,0,k,-ed.ox*k,-ed.oy*k);
  c.imageSmoothingEnabled=ed.vs<2; c.imageSmoothingQuality='high';
  c.drawImage(ed.p.work,0,0);
  const s=ed.stroke||ed.pending;
  if(s){
    const l=edLayer.getContext('2d');
    l.setTransform(1,0,0,1,0,0); l.clearRect(0,0,edLayer.width,edLayer.height);
    l.setTransform(k,0,0,k,-ed.ox*k,-ed.oy*k);
    l.fillStyle=l.strokeStyle='#ff3b3b'; l.lineCap='round'; l.lineJoin='round'; l.lineWidth=s.r*2;
    strokePath(l,s);
    c.setTransform(1,0,0,1,0,0); c.globalAlpha=.5; c.drawImage(edLayer,0,0); c.globalAlpha=1;
  }
  if(ed.hover&&edTool()==='brush'&&!ed.pending){
    c.setTransform(d,0,0,d,0,0); c.lineWidth=1.5;
    c.beginPath(); c.arc(ed.hover[0],ed.hover[1],ed.size/2,0,Math.PI*2); c.strokeStyle='rgba(0,0,0,.65)'; c.stroke();
    c.beginPath(); c.arc(ed.hover[0],ed.hover[1],Math.max(1,ed.size/2-1.5),0,Math.PI*2); c.strokeStyle='#fff'; c.stroke();
  }
  edCanvas.style.cursor = edTool()==='hand' ? (ed.pan?'grabbing':'grab') : 'none';
}
const edFingers=new Map();
const edSpan=()=>{ const [a,b]=[...edFingers.values()]; return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}; };
// Finger hoch: true, solange eine Zwei-Finger-Geste lief (dann wird nicht gemalt)
function edLift(e){ if(e.pointerType==='touch') ed.hover=null; const war=!!ed.pinch; edFingers.delete(e.pointerId); if(!edFingers.size) ed.pinch=null; if(war) drawEd(); return war; }
function edPt(e){ const r=edCanvas.getBoundingClientRect(), sx=e.clientX-r.left, sy=e.clientY-r.top; return [sx,sy,sx/ed.vs+ed.ox,sy/ed.vs+ed.oy]; }
edCanvas.addEventListener('pointerdown',e=>{
  if(!ed.p||ed.pending) return;
  e.preventDefault(); edCanvas.setPointerCapture(e.pointerId);
  const [sx,sy,ix,iy]=edPt(e);
  if(e.pointerType==='touch'){
    edFingers.set(e.pointerId,[sx,sy]);
    if(edFingers.size===2){ ed.stroke=ed.pan=null; ed.pinch=edSpan(); drawEd(); return; }
    if(edFingers.size>2) return;
  }
  if(edTool()==='hand'||e.button===1||e.button===2){ ed.pan={sx,sy,ox:ed.ox,oy:ed.oy}; drawEd(); return; }
  if(e.button!==0) return;
  ed.stroke={r:(ed.size/2)/ed.vs,pts:[[ix,iy]]}; drawEd();
});
edCanvas.addEventListener('pointermove',e=>{
  if(!ed.p) return;
  const [sx,sy,ix,iy]=edPt(e); ed.hover=[sx,sy];
  if(edFingers.has(e.pointerId)){
    edFingers.set(e.pointerId,[sx,sy]);
    if(ed.pinch&&edFingers.size===2){ const n=edSpan(), o=ed.pinch; ed.pinch=n; ed.ox-=(n.x-o.x)/ed.vs; ed.oy-=(n.y-o.y)/ed.vs; zoomAt(n.d/o.d,n.x,n.y); return; }
    if(ed.pinch) return;
  }
  if(ed.pan){ ed.ox=ed.pan.ox-(sx-ed.pan.sx)/ed.vs; ed.oy=ed.pan.oy-(sy-ed.pan.sy)/ed.vs; }
  else if(ed.stroke){ const l=ed.stroke.pts[ed.stroke.pts.length-1]; if(Math.hypot(ix-l[0],iy-l[1])*ed.vs>1.5) ed.stroke.pts.push([ix,iy]); }
  drawEd();
});
edCanvas.addEventListener('pointerup',e=>{
  if(edLift(e)) return;
  if(ed.pan){ ed.pan=null; drawEd(); return; }
  if(ed.stroke){ const s=ed.stroke; ed.stroke=null; applyHeal(s); }
});
edCanvas.addEventListener('pointercancel',e=>{ edLift(e); ed.pan=null; ed.stroke=null; drawEd(); });
edCanvas.addEventListener('pointerleave',()=>{ ed.hover=null; drawEd(); });
edCanvas.addEventListener('contextmenu',e=>e.preventDefault());
edCanvas.addEventListener('wheel',e=>{
  if(!ed.p) return; e.preventDefault();
  const [sx,sy]=edPt(e); zoomAt(Math.exp(-e.deltaY*0.0018),sx,sy);
},{passive:false});
function applyHeal(s){
  const p=ed.p; s={r:Math.round(s.r*100)/100,pts:s.pts.map(([x,y])=>[Math.round(x*10)/10,Math.round(y*10)/10])}; ed.pending=s; edMsg('Retuschiere …'); drawEd();
  setTimeout(()=>{
    let res=null;
    try{ res=heal(p.work,s.pts,s.r); }catch(err){ edMsg('Retusche fehlgeschlagen.','err'); }
    ed.pending=null;
    if(res){
      p.undo.push(res); if(p.undo.length>30) p.undo.shift(); p.strokes.push(s); touch();
      edMsg(res.fallback?'Entfernt (geglättet, keine passende Struktur in der Nähe).':'Entfernt.','ok');
    }
    drawEd(); updEdUI();
  },20);
}
function edUndo(){
  const p=ed.p; if(!p||!p.undo.length||ed.pending) return;
  const u=p.undo.pop(); p.strokes.pop(); touch(); p.work.getContext('2d').putImageData(u.data,u.x,u.y);
  drawEd(); updEdUI(); edMsg('Rückgängig gemacht.');
}
function updEdUI(){
  $('edUndo').disabled=!(ed.p&&ed.p.undo.length); $('edReset').classList.toggle('hidden',$('edUndo').disabled);
  [...$('edTool').children].forEach(b=>b.classList.toggle('on',b.dataset.t===ed.tool));
  $('edSize').value=ed.size; $('edSizeVal').textContent=ed.size+' px'; fill($('edSize'));
}
function edKey(e){
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){ e.preventDefault(); edUndo(); return; }
  if(e.key===' '){ e.preventDefault(); if(!ed.space){ ed.space=true; drawEd(); } return; }
  if(e.key==='['){ ed.size=Math.max(6,Math.round(ed.size/1.2)); updEdUI(); drawEd(); }
  else if(e.key===']'){ ed.size=Math.min(160,Math.round(ed.size*1.2)); updEdUI(); drawEd(); }
  else if(e.key==='b'||e.key==='B'){ ed.tool='brush'; updEdUI(); drawEd(); }
  else if(e.key==='h'||e.key==='H'){ ed.tool='hand'; updEdUI(); drawEd(); }
  else if(e.key==='Escape'||e.key==='Enter'){ e.preventDefault(); closeEditor(); }
}
document.addEventListener('keyup',e=>{ if(ed.p&&e.key===' '){ e.preventDefault(); ed.space=false; drawEd(); } });
$('edTool').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; ed.tool=b.dataset.t; b.blur(); updEdUI(); drawEd(); });
$('edSize').addEventListener('input',e=>{ ed.size=+e.target.value; $('edSizeVal').textContent=ed.size+' px'; fill(e.target); });
$('edZoomIn').onclick=()=>{ const r=edStage.getBoundingClientRect(); zoomAt(1.4,r.width/2,r.height/2); };
$('edZoomOut').onclick=()=>{ const r=edStage.getBoundingClientRect(); zoomAt(1/1.4,r.width/2,r.height/2); };
$('edFit').onclick=()=>{ fitEd(); drawEd(); };
$('edUndo').onclick=edUndo;
$('edDone').onclick=closeEditor;
$('edReset').onclick=()=>{
  if(!ed.resetArm){
    ed.resetArm=true; $('edReset').textContent='Nochmal klicken: Original wiederherstellen';
    setTimeout(()=>{ ed.resetArm=false; $('edReset').textContent='Alle Retuschen verwerfen'; },3500);
    return;
  }
  const p=ed.p; p.work=null; p.strokes=[]; touch(); ensureWork(p); ed.resetArm=false;
  $('edReset').textContent='Alle Retuschen verwerfen'; drawEd(); updEdUI(); edMsg('Original wiederhergestellt.');
};
if(window.ResizeObserver) new ResizeObserver(()=>{ if(ed.p){ sizeEd(); drawEd(); } }).observe(edStage);

/* ---------- drafts: every post saves itself; originals, crops and retouches survive closing the app ---------- */
// storage: the Mac app keeps files in its own folder, everywhere else the browser's database is used
const store=window.MyTemplateNative&&MyTemplateNative.store ? MyTemplateNative.store : (()=>{
  const open=()=>new Promise((res,rej)=>{ const r=indexedDB.open('mytemplate',1); r.onupgradeneeded=()=>r.result.createObjectStore('ablage'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
  const run=async(mode,f)=>{ const db=await open(); try{ return await new Promise((res,rej)=>{ const t=db.transaction('ablage',mode), q=f(t.objectStore('ablage')); t.oncomplete=()=>res(q.result); t.onerror=t.onabort=()=>rej(t.error); }); } finally{ db.close(); } };
  return { put:(k,blob)=>run('readwrite',s=>s.put(blob,k)), get:k=>run('readonly',s=>s.get(k)).then(b=>b||null), del:k=>run('readwrite',s=>s.delete(k)), list:pre=>run('readonly',s=>s.getAllKeys()).then(a=>a.filter(k=>k.startsWith(pre))) };
})();
let cur=null, loading=false, saveTimer=null, chain=Promise.resolve(), storeOK=true;
const newId=()=>crypto.randomUUID();
const asJson=o=>new Blob([JSON.stringify(o)],{type:'application/json'});
const readDraft=async k=>{ const b=await store.get(k); if(!b) return null; try{ return JSON.parse(await b.text()); }catch(e){ return null; } };
const draftName=()=> cur&&cur.named ? cur.name : (detectTheme(st.photos).theme||MTWeb.t('Ohne Thema'));
function touch(){ if(loading||!storeOK) return; clearTimeout(saveTimer); saveTimer=setTimeout(saveNow,700); }
function saveNow(){ clearTimeout(saveTimer); saveTimer=null; if(loading) return chain; return chain=chain.then(writeDraft).catch(storeFailed); }
function storeFailed(e){ storeOK=false; console.warn('Entwürfe:',e); $('draftsBtn').classList.add('hidden'); updateStat(); }
// Eingefrorener Tab hält die Sperre: nach 4 Sekunden ohne sie weiter
const allein=f=>{ if(!navigator.locks||!AbortSignal.timeout) return f(); let dran=false; return navigator.locks.request('mytemplate-ablage',{signal:AbortSignal.timeout(4000)},()=>{ dran=true; return f(); }).catch(e=>{ if(dran) throw e; return f(); }); };
const writeDraft=()=>allein(schreibeEntwurf);
async function schreibeEntwurf(){
  if(!storeOK) return;
  if(!st.photos.length){ if(!trash&&cur&&cur.saved){ const id=cur.id; cur=null; await store.del('entwurf-'+id); } return; }
  if(!cur) cur={id:newId(),created:Date.now(),named:false,name:''};
  const neu=merkmal(); if(cur.saved&&cur.merkmal===neu) return;
  const c=cur, photos=st.photos.slice(), rec={id:c.id,created:c.created,updated:Date.now(),named:c.named,name:draftName(),slides:slides.length,
    set:{fmt:st.fmt,border:st.border,frame:st.frame,gap:st.gap,margin:st.margin},
    photos:photos.map(p=>({pid:p.pid,name:p.name,type:p.file?p.file.type:'',orient:p.orient,fx:p.fx,fy:p.fy,z:p.z||1,brk:!!p.brk,lay:p.lay||null,mit:!!p.mit,strokes:p.strokes||[]}))};
  { const t=document.createElement('canvas'), k=.3; t.width=Math.round(W*k); t.height=Math.round(H()*k); paint(t.getContext('2d'),slides[0],k,p=>p.prev); rec.thumb=t.toDataURL('image/jpeg',.82); }
  const da=new Set(await store.list('foto-'));
  for(const p of photos) if(!p.stored||!da.has('foto-'+p.pid)){ await store.put('foto-'+p.pid,p.file); p.stored=true; }
  await store.put('entwurf-'+c.id,asJson(rec)); c.saved=true; c.merkmal=neu;
  try{ localStorage.setItem('acs.draft',c.id); }catch(e){}
}
const merkmal=()=>JSON.stringify([cur.named,draftName(),st.fmt,st.border,st.frame,st.gap,st.margin,st.photos.map(p=>[p.pid,p.orient,p.fx,p.fy,p.z||1,!!p.brk,p.lay||0,!!p.mit,p.strokes||0])]);
async function allDrafts(){ const out=[]; for(const k of await store.list('entwurf-')){ const d=await readDraft(k); if(d) out.push(d); } return out.sort((a,b)=>b.updated-a.updated); }
// originals that no draft uses any more are cleaned up at start
async function tidy(ds){ const used=new Set(ds.flatMap(d=>d.photos.map(p=>'foto-'+p.pid))); for(const k of await store.list('foto-')) if(!used.has(k)&&!st.photos.some(p=>'foto-'+p.pid===k)) await store.del(k); }
async function openDraft(id){
  dropTrash(); await saveNow();
  const d=await readDraft('entwurf-'+id); if(!d) return false;
  const before=st.photos.slice(); loading=true; $('stat').textContent='Entwurf wird geöffnet …';
  try{
    const ps=[]; let missing=0;
    for(const r of d.photos){
      const b=await store.get('foto-'+r.pid), p=b&&await loadPhoto(new File([b],r.name||'Foto.jpg',{type:r.type||b.type||'image/jpeg'}));
      if(!p){ missing++; continue; }
      Object.assign(p,{pid:r.pid,stored:true,orient:r.orient,fx:r.fx,fy:r.fy,z:r.z,brk:r.brk,lay:r.lay||null,mit:!!r.mit});
      if(r.strokes&&r.strokes.length){            // retouches are stored as brush strokes and applied again to the original
        ensureWork(p); p.strokes=[];
        for(const s of r.strokes){ await tick(); const u=heal(p.work,s.pts,s.r); if(u){ p.strokes.push(s); p.undo.push(u); if(p.undo.length>30) p.undo.shift(); } }
        refreshPrev(p);
      }
      ps.push(p);
    }
    const added=st.photos.filter(p=>!before.includes(p)); releasePhotos(before);      // photos added meanwhile join the draft
    Object.assign(st,d.set); st.photos=ps.concat(added); cur={id:d.id,created:d.created,named:d.named,name:d.name,saved:true};
    themeMemo={sig:'',val:''};
    $('pHint').textContent=missing?(missing===1?'Ein Foto fehlt':missing+' Fotos fehlen')+' in diesem Entwurf.':''; $('pHint').classList.toggle('hidden',!missing);
    try{ localStorage.setItem('acs.draft',d.id); }catch(e){}
  } finally{ loading=false; }
  syncUI(); $('scroller').scrollLeft=0; rebuild();
  if($('pHint').classList.contains('hidden')&&st.photos.length===d.photos.length) cur.merkmal=merkmal();
  return true;
}
const releasePhotos=ps=>ps.forEach(p=>{ if(p.url&&p.url.startsWith('blob:')) URL.revokeObjectURL(p.url); if(p.work){ p.work.width=p.work.height=0; } });
async function newPost(){
  dropTrash(); await saveNow(); releasePhotos(st.photos);
  cur=null; st.photos=[]; themeMemo={sig:'',val:''}; loadSettings(); syncUI(); rebuild();
  try{ localStorage.setItem('acs.draft','neu'); }catch(e){}
}
const when=t=>{ const d=new Date(t), n=new Date(), day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(), diff=Math.round((day(n)-day(d))/864e5), hm=d.toLocaleTimeString(MTWeb.region,{hour:'2-digit',minute:'2-digit'});
  return diff===0?'Heute, '+hm:diff===1?'Gestern, '+hm:d.toLocaleDateString(MTWeb.region,{day:'numeric',month:'long',...(d.getFullYear()!==n.getFullYear()?{year:'numeric'}:{})}); };
async function renderDrafts(){
  const g=$('draftGrid'), ds=await allDrafts(); g.innerHTML='';
  if(!ds.length){ const n=document.createElement('p'); n.className='empty-note'; n.textContent='Noch keine Entwürfe. Sobald du Fotos hinzufügst, wird dein Post hier gesichert.'; g.append(n); }
  ds.forEach(d=>{
    const c=document.createElement('div'); c.className='draft'+(cur&&cur.id===d.id?' on':''); c.dataset.id=d.id;
    const b=document.createElement('button'); b.className='pick'; b.setAttribute('aria-label',d.name+' öffnen');
    const im=document.createElement('img'); if(/^data:image\/jpeg/.test(d.thumb||'')) im.src=d.thumb; im.alt=''; b.append(im);
    b.onclick=async()=>{ closeDrafts(); if(!(cur&&cur.id===d.id)) await openDraft(d.id); };
    const nm=document.createElement('input'); nm.type='text'; nm.value=d.name; nm.maxLength=48; nm.setAttribute('aria-label','Name des Entwurfs');
    nm.onkeydown=e=>{ if(e.key==='Enter') nm.blur(); e.stopPropagation(); };
    nm.onchange=async()=>{ const v=nm.value.trim(); if(!v){ nm.value=d.name; return; } d.name=v; d.named=true; if(cur&&cur.id===d.id){ cur.name=v; cur.named=true; await saveNow(); } else await store.put('entwurf-'+d.id,asJson(d)); };
    const sub=document.createElement('div'); sub.className='dsub'; const s=document.createElement('span'); s.textContent=d.slides+(d.slides===1?' Slide':' Slides')+' · '+when(d.updated);
    const cp=ib('copy','Duplizieren',async()=>{ if(cur&&cur.id===d.id) await saveNow(); const o=await readDraft('entwurf-'+d.id); if(!o) return; Object.assign(o,{id:newId(),name:o.name+' '+MTWeb.t('Kopie'),named:true,created:Date.now(),updated:Date.now()}); await store.put('entwurf-'+o.id,asJson(o)); renderDrafts(); });
    const rm=ib('trash','Löschen',()=>deleteDraft(d));
    sub.append(s,cp,rm); c.append(b,nm,sub); g.append(c);
  });
}
async function deleteDraft(d){
  const open=cur&&cur.id===d.id; if(open) await saveNow();
  const rec=await readDraft('entwurf-'+d.id)||d;
  await store.del('entwurf-'+d.id); if(open){ cur=null; releasePhotos(st.photos); st.photos=[]; loadSettings(); syncUI(); rebuild(); }
  renderDrafts();
  toast('„'+rec.name+'“ gelöscht',async()=>{ await store.put('entwurf-'+rec.id,asJson(rec)); if(open) await openDraft(rec.id); renderDrafts(); });
}
async function openDrafts(){ await saveNow(); await renderDrafts(); $('draftOverlay').classList.remove('hidden'); }
function closeDrafts(){ if(document.activeElement) document.activeElement.blur(); $('draftOverlay').classList.add('hidden'); }
$('draftsBtn').onclick=openDrafts; $('draftClose').onclick=closeDrafts;
$('draftNew').onclick=()=>{ $('newFile').click(); closeDrafts(); };
$('draftOverlay').addEventListener('click',e=>{ if(e.target.id==='draftOverlay') closeDrafts(); });
document.addEventListener('visibilitychange',()=>{ if(document.hidden&&saveTimer) saveNow(); });
window.MyTemplateSave=()=>saveNow();            // called by the Mac app before it quits
async function resume(){
  try{
    // Aufräumen nur, wenn kein anderer Tab offen ist: dessen Fotos stehen vielleicht noch in keinem Entwurf
    const ds=await allDrafts();
    if(navigator.locks){
      await navigator.locks.request('mytemplate-offen',{ifAvailable:true},async frei=>{ if(frei) await tidy(await allDrafts()); });
      navigator.locks.request('mytemplate-offen',{mode:'shared'},()=>new Promise(()=>{}));
    } else await tidy(ds);
    let want=null; try{ want=localStorage.getItem('acs.draft'); }catch(e){}
    const d=want==='neu'?null:(ds.find(x=>x.id===want)||ds[0]);
    if(d&&!st.photos.length) await openDraft(d.id);
  }catch(e){ storeFailed(e); }
}

/* ---------- Handy-Oberfläche (wird von bauen.py in app.js eingesetzt und kennt deshalb st, slides, openEditor …) ----------
   Oben: Entwürfe · Titel · Neu.  Unten: Fotos · Layout | Sichern.  Beide Bereiche sind flach, die Vorschau rückt zusammen und bleibt ganz sichtbar. */
let panel=null, wahl=null, param='format';

function setPanel(name){
  const alt=panel; panel=schmal.matches?name:null;
  // Wechsel zwischen zwei offenen Bereichen: Fläche bleibt stehen, nur der Inhalt blendet um
  document.body.classList.toggle('wechsel',!!(alt&&panel&&alt!==panel));
  document.body.classList.toggle('p-photos',panel==='photos');
  document.body.classList.toggle('p-layout',panel==='layout');
  document.body.classList.toggle('p-vorlagen',panel==='vorlagen');
  $('tabPhotos').setAttribute('aria-pressed',panel==='photos');
  $('tabLayout').setAttribute('aria-pressed',panel==='layout');
  $('tabVorlagen').setAttribute('aria-pressed',panel==='vorlagen');
  if(panel==='layout') setParam(param,false);
  if(panel==='vorlagen'){ probe=null; zeigeWahl(); const k=vListe.querySelector('[aria-pressed=true]'); if(k) vListe.scrollLeft=k.offsetLeft-vListe.clientWidth/2; }
}
MTWeb.sheet=setPanel;
$('tabPhotos').onclick=()=>{ if(!st.photos.length) return $('file').click(); setPanel(panel==='photos'?null:'photos'); };
$('tabLayout').onclick=()=>setPanel(panel==='layout'?null:'layout');
$('tabVorlagen').onclick=()=>setPanel(panel==='vorlagen'?null:'vorlagen');
$('tabSave').onclick=()=>$('exportBtn').click();
$('leerBtn').onclick=()=>$('file').click();

/* Neu: erst Fotos wählen, dann beginnt das neue Carousel. Abbrechen ändert nichts, der alte Post liegt in den Entwürfen. */
$('newBtn').onclick=()=>$('newFile').click();
$('newFile').addEventListener('change',async e=>{
  const fs=[...e.target.files]; e.target.value=''; if(!fs.length) return;
  if(st.photos.length) await newPost();
  $('scroller').scrollLeft=0; handleFiles(fs);
});

/* Layout: immer nur ein Wert, live am Foto */
const PARAMS=[
  ['format','Format','<rect x="6" y="3.5" width="12" height="17" rx="2.5"/>'],
  ['rahmen','Rahmen','<rect x="5" y="3" width="14" height="18" rx="2.5"/><rect x="8" y="6" width="8" height="12" rx=".8"/>'],
  ['gap','Abstand','<rect x="4.5" y="3.5" width="15" height="6" rx="1.5"/><rect x="4.5" y="14.5" width="15" height="6" rx="1.5"/><path d="M12 11v2"/>'],
  ['farbe','Farbe','<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>']
];
const symbol=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
const insp=$('inspector'), teil={format:$('fmtSeg').closest('.group'),border:$('border').closest('.row'),margin:$('margin').closest('.row'),gap:$('gap').closest('.row'),farbe:$('frameSw').closest('.group')};
const leiste=document.createElement('div'); leiste.className='params';
PARAMS.forEach(([k,name,bild])=>{ const b=document.createElement('button'); b.dataset.p=k; b.innerHTML=symbol(bild); const s=document.createElement('span'); s.textContent=name; b.append(s); b.onclick=()=>setParam(k); leiste.append(b); });
insp.append(leiste);
const ohne=document.createElement('p'); ohne.className='ohne'; insp.append(ohne);
// Rahmen und Abstand gelten je nach Layout. Passt die Slide nicht, wird eine passende gezeigt.
const passt={rahmen:s=>!!LAYOUTS[s.lay].rand,gap:s=>!!LAYOUTS[s.lay].abstand};
function setParam(k,spring=true){
  param=k; let s=slides[aktuell()]; const t=passt[k];
  if(t&&s&&!t(s)&&spring){ const i=slides.findIndex(t); if(i>=0){ s=slides[i]; zeige(i); } }
  const ok=!t||(s&&t(s)), an=!ok?null:k==='rahmen'?teil[LAYOUTS[s.lay].rand]:teil[k];
  Object.values(teil).forEach(e=>e.classList.toggle('an',e===an));
  insp.querySelectorAll('.group').forEach(g=>g.classList.toggle('mit',g.classList.contains('an')||!!g.querySelector('.an')));
  ohne.textContent=ok?'':k==='gap'?'Dieses Layout hat keinen Abstand.':'Dieses Layout ist randlos.';
  [...leiste.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===k));
}

/* Blättern: Wischen, Seitenpunkte zeigen die Position, Tippen links/rechts blättert (wie der Seitenindikator in iOS) */
/* Computer: die angeklickte Slide zählt, dort sind oft mehrere gleichzeitig zu sehen */
let akt=0;
function markiereSlide(i){ akt=Math.max(0,Math.min(slides.length-1,i)); [...$('scroller').children].forEach((f,k)=>f.classList.toggle('akt',k===akt&&slides.length>1&&st.photos.length>0)); }
$('scroller').addEventListener('pointerdown',e=>{ if(schmal.matches) return; const f=e.target.closest('.slide'); if(f){ markiereSlide([...$('scroller').children].indexOf(f)); zeigeWahl(); } });
function aktuell(){ if(!schmal.matches) return Math.max(0,Math.min(akt,slides.length-1)); const sc=$('scroller'), m=sc.scrollLeft+sc.clientWidth/2; let best=0, d=Infinity; [...sc.children].forEach((f,i)=>{ const x=Math.abs(f.offsetLeft-sc.offsetLeft+f.offsetWidth/2-m); if(x<d){ d=x; best=i; } }); return best; }
function zeige(i){ if(!schmal.matches) markiereSlide(i); const sc=$('scroller'), f=sc.children[Math.max(0,Math.min(slides.length-1,i))]; if(f) sc.scrollTo({left:f.offsetLeft-sc.offsetLeft+f.offsetWidth/2-sc.clientWidth/2,behavior:calm.matches?'auto':'smooth'}); }
function punkte(){
  const p=$('dots'), n=slides.length, i=aktuell(); p.setAttribute('aria-label','Slide '+(i+1)+' / '+n);
  if(n>12){ p.textContent=(i+1)+' / '+n; return; }
  if(p.childElementCount!==n||p.firstChild&&p.firstChild.nodeType===3){ p.textContent=''; for(let k=0;k<n;k++) p.append(document.createElement('i')); }
  [...p.children].forEach((e,k)=>e.classList.toggle('on',k===i));
}
$('dots').onclick=e=>{ const r=$('dots').getBoundingClientRect(); zeige(aktuell()+(e.clientX<r.left+r.width/2?-1:1)); };
let warte=0, hinweisUhr=0;
$('scroller').addEventListener('scroll',()=>{ if(!schmal.matches||warte) return; warte=requestAnimationFrame(()=>{ warte=0; punkte(); if(zug) zugBewegen(); else folge(); }); },{passive:true});

/* Fotostreifen: antippen wählt */
const pacts=document.createElement('div'); pacts.className='pacts';
const pa=(icon,name,fn)=>{ const b=document.createElement('button'); b.innerHTML=svg(icon); const s=document.createElement('span'); s.textContent=name; b.append(s); b.onclick=()=>wahl&&fn(wahl); pacts.append(b); return s; };
pa('brush','Retusche',p=>openEditor(p));
pa('trash','Entfernen',p=>removePhotos([p]));
document.querySelector('.photos').append(pacts);
function waehle(p){
  wahl=p||null; const ol=$('plist');
  [...ol.children].forEach((li,i)=>li.classList.toggle('sel',st.photos[i]===wahl));
  const li=ol.querySelector('.sel'); if(li&&panel==='photos'){ const x=li.offsetLeft-ol.offsetLeft; if(x<ol.scrollLeft||x+li.offsetWidth>ol.scrollLeft+ol.clientWidth) ol.scrollTo({left:x-ol.clientWidth/2+li.offsetWidth/2,behavior:'smooth'}); }
}
function folge(){ const s=slides[aktuell()]; if(panel==='vorlagen') zeigeWahl(); if(panel==='layout'&&passt[param]) setParam(param,false); if(s&&st.photos.length&&!(wahl&&s.photos.includes(wahl))) waehle(s.photos[0]); }
/* Ziehen: im Streifen seitlich = umsortieren, nach oben auf ein Feld = einfügen oder tauschen.
   Start durch langes Drücken oder sofort, wenn der Finger nach oben zieht. */
let zug=null, randUhr=0;
const zielbox=document.createElement('div'); zielbox.className='zielbox'; zielbox.setAttribute('aria-hidden','true'); const zielwort=document.createElement('span'); zielbox.append(zielwort); document.body.append(zielbox);
function feldBei(x,y){
  const figs=[...$('scroller').children];
  for(let n=0;n<figs.length;n++){
    const r=slides[n].cv.getBoundingClientRect(); if(x<r.left-8||x>r.right+8||y<r.top-30||y>r.bottom+30) continue;
    const k=r.width/W; let best=null, d=Infinity;
    cells(slides[n]).forEach(c=>{ const x0=Math.max(0,c.x), x1=Math.min(W,c.x+c.w), f={left:r.left+x0*k,top:r.top+c.y*k,width:(x1-x0)*k,height:c.h*k}; const e=Math.hypot(Math.max(f.left-x,0,x-f.left-f.width),Math.max(f.top-y,0,y-f.top-f.height)); if(e<=d){ d=e; best={n,p:c.p,f}; } });
    return best;
  }
  return null;
}
function zugBewegen(){
  if(!zug) return; const {x,y,geist,p}=zug;
  const oben=y<$('dots').getBoundingClientRect().bottom; zug.oben=oben;
  geist.style.transform='translate('+(x-36)+'px,'+(y-(oben?74:44))+'px) scale('+(oben?1.25:1.08)+')';
  const z=oben?feldBei(x,y):null; zug.ziel=z&&z.p!==p?z:null;
  zielbox.classList.toggle('an',!!zug.ziel);
  if(zug.ziel){ const f=zug.ziel.f; Object.assign(zielbox.style,{left:f.left+'px',top:f.top+'px',width:f.width+'px',height:f.height+'px'}); zielbox.classList.toggle('links',x>f.left+f.width/2); const w=zug.ziel.p?'Tauschen':'Einfügen'; if(zielwort.dataset.w!==w){ zielwort.dataset.w=w; zielwort.textContent=w; } }
  // am Rand halten blättert weiter
  const seite=oben?(x<40?-1:x>innerWidth-40?1:0):0;
  if(seite!==zug.seite){ clearInterval(randUhr); zug.seite=seite; if(seite) randUhr=setInterval(()=>zeige(aktuell()+seite),520); }
}
function ablegen(p,z){
  dropTrash();
  const gr=gruppen(), von=gr.find(g=>g.photos.includes(p)), nach=gr[slides[z.n].nr], q=z.p;
  const mitte=o=>{ o.fx=.5; o.fy=.5; o.z=1; };
  if(q){ const i=von.photos.indexOf(p), j=nach.photos.indexOf(q); von.photos[i]=q; nach.photos[j]=p; if(von!==nach){ mitte(p); mitte(q); } }
  else { von.photos.splice(von.photos.indexOf(p),1); nach.photos.push(p); mitte(p); }
  schreibe(gr);                            // übrige Slides bleiben, wie sie sind
  rebuild(); waehle(p); zeige(slides.findIndex(s=>s.photos.includes(p)));
}
function attachStrip(li,i){
  let d=null, t=0; const ol=$('plist'), p=st.photos[i];
  const heben=e=>{
    clearTimeout(t); d.on=true; d.w=li.offsetWidth+8; try{ li.setPointerCapture(d.id); }catch(_){}
    const geist=document.createElement('img'); geist.src=p.thumb||p.url; geist.alt=''; geist.className='geist'; document.body.append(geist);
    ol.classList.add('sorting'); li.classList.add('weg'); document.body.classList.add('zieht');
    zug={p,geist,x:d.lx,y:d.ly,seite:0,ziel:null}; zugBewegen(); if(navigator.vibrate) navigator.vibrate(8);
  };
  li.addEventListener('click',()=>{ waehle(p); zeige(slides.findIndex(s=>s.photos.includes(p))); });
  li.addEventListener('contextmenu',e=>e.preventDefault());
  li.addEventListener('touchmove',e=>{ if(d&&d.on&&e.cancelable) e.preventDefault(); },{passive:false});
  li.addEventListener('pointerdown',e=>{ if(e.button!==0||zug) return; d={id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,on:false,to:i}; t=setTimeout(()=>d&&heben(),260); });
  li.addEventListener('pointermove',e=>{
    if(!d||e.pointerId!==d.id) return; const dx=e.clientX-d.x, dy=e.clientY-d.y; d.lx=e.clientX; d.ly=e.clientY;
    if(!d.on){ if(dy<-7&&-dy>Math.abs(dx)) heben(); else if(Math.hypot(dx,dy)>8){ clearTimeout(t); d=null; } if(!d||!d.on) return; }
    zug.x=e.clientX; zug.y=e.clientY; zugBewegen();
    d.to=zug.oben?i:Math.max(0,Math.min(st.photos.length-1,i+Math.round(dx/d.w)));
    [...ol.children].forEach((o,k)=>{ if(o===li) return; const s=k>i&&k<=d.to?-1:k<i&&k>=d.to?1:0; o.style.transform=s?'translateX('+s*d.w+'px)':''; });
  });
  const end=ok=>{
    clearTimeout(t); if(!d) return; const {on,to}=d; d=null; if(!on) return;
    const {geist,ziel,oben}=zug; clearInterval(randUhr); zug=null; zielbox.classList.remove('an'); document.body.classList.remove('zieht');
    if(ok&&ziel){
      geist.animate([{opacity:1},{opacity:0,transform:'translate('+(ziel.f.left+ziel.f.width/2-30)+'px,'+(ziel.f.top+ziel.f.height/2-30)+'px) scale(2)'}],{duration:calm.matches?1:220,easing:EASE}).onfinish=()=>geist.remove();
      document.body.classList.add('kann-ziehen'); try{ localStorage.setItem('mt.zieh','1'); }catch(_){}
      ablegen(p,ziel); return;
    }
    const r=li.getBoundingClientRect();    // nichts getroffen: zurück an den Platz
    geist.animate([{},{transform:'translate('+r.left+'px,'+r.top+'px) scale(1)'}],{duration:calm.matches?1:260,easing:EASE}).onfinish=()=>geist.remove();
    if(ok&&!oben&&to!==i){ moveTo(i,to); waehle(p); zeige(slides.findIndex(s=>s.photos.includes(p))); } else renderRail(), waehle(p);
  };
  li.addEventListener('pointerup',e=>{ if(d&&e.pointerId===d.id) end(true); }); li.addEventListener('pointercancel',e=>{ if(d&&e.pointerId===d.id) end(false); });
}
try{ if(localStorage.getItem('mt.zieh')) document.body.classList.add('kann-ziehen'); }catch(_){}

/* nach jedem Neuaufbau */
function handySync(){
  const n=st.photos.length;
  document.body.style.setProperty('--ar',H()/W);
  $('tabSave').disabled=!n; $('tabLayout').disabled=!n; $('tabVorlagen').disabled=!n;
  if(!eigen) probe=null;
  if(!schmal.matches) markiereSlide(akt);
  zeigeWahl();
  if(!n&&panel) setPanel(null);
  if(!schmal.matches) return;
  if(wahl&&!st.photos.includes(wahl)) wahl=null;
  punkte(); if(wahl) waehle(wahl); else folge();
  if(!$('pHint').classList.contains('hidden')){ setPanel('photos'); clearTimeout(hinweisUhr); hinweisUhr=setTimeout(()=>$('pHint').classList.add('hidden'),7000); }
}
platziereVorlagen();
schmal.addEventListener('change',()=>{ setPanel(null); platziereVorlagen(); rebuild(); });

/* ---------- boot ---------- */
loadSettings();
syncUI();
rebuild();
resume();
if(document.fonts && document.fonts.ready){
  document.fonts.ready.then(()=>{
    DEMO.forEach((p,i)=>{ const f=[['#4a1014','#0d0d10','Hochformat-Foto'],['#0f1a24','#2c3e4f','Querformat 1'],['#0e1a12','#2a3d2e','Querformat 2'],['#111316','#373a40','Querformat 3']][i];
      const n=demoPhoto(p.w,p.h,f[0],f[1],f[2]); p.img=n.img; p.prev=n.prev; p.url=n.url; });
    if(!st.photos.length) redrawAll();
  });
}
})();
