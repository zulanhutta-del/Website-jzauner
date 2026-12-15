/* MyTemplate Web: Geräte-Erkennung, Handy-Blätter, Sprachschalter. Läuft vor app.js. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const finger=matchMedia('(pointer:coarse)').matches;
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let teilen=false;
try{ teilen=finger&&!!navigator.canShare&&navigator.canShare({files:[new File([new Uint8Array(1)],'a.jpg',{type:'image/jpeg'})]}); }catch(e){}
document.documentElement.classList.toggle('teilen',teilen);

// genau ein Blatt offen: 'photos', 'layout' oder keins
const schmal=matchMedia('(max-width:700px)');
function sheet(which){
  if(!schmal.matches) return;
  document.body.classList.toggle('sheet-photos',which==='photos');
  document.body.classList.toggle('insp',which==='layout');
  $('tabPhotos').setAttribute('aria-expanded',which==='photos');
  $('tabLayout').setAttribute('aria-expanded',which==='layout');
}
const offen=()=>document.body.classList.contains('sheet-photos')?'photos':document.body.classList.contains('insp')?'layout':null;
$('tabPhotos').onclick=()=>sheet(offen()==='photos'?null:'photos');
$('tabLayout').onclick=()=>sheet(offen()==='layout'?null:'layout');
// Tippen auf die Vorschau schließt das Blatt, ohne dabei den Ausschnitt zu verschieben
$('stage').addEventListener('pointerdown',e=>{ if(schmal.matches&&offen()){ e.stopPropagation(); e.preventDefault(); sheet(null); } },true);
document.addEventListener('keydown',e=>{ if(e.key==='Escape') sheet(null); });

window.MTWeb={finger,teilen,klein:apple||finger,sheet,t:MTSprache.t,region:MTSprache.region};

// Browser bitten, Entwürfe nicht von selbst wegzuräumen
if(navigator.storage&&navigator.storage.persist) $('file').addEventListener('change',()=>navigator.storage.persist().catch(()=>{}),{once:true});
})();
