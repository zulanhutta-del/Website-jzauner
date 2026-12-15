/* MyTemplate Web: Geräte-Erkennung, Sprachschalter. Läuft vor app.js. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const finger=matchMedia('(pointer:coarse)').matches;
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let teilen=false;
try{ teilen=finger&&!!navigator.canShare&&navigator.canShare({files:[new File([new Uint8Array(1)],'a.jpg',{type:'image/jpeg'})]}); }catch(e){}
document.documentElement.classList.toggle('teilen',teilen);

window.MTWeb={finger,teilen,klein:apple||finger,sheet:()=>{},t:MTSprache.t,region:MTSprache.region};

// Browser bitten, Entwürfe nicht von selbst wegzuräumen
if(navigator.storage&&navigator.storage.persist) ['file','newFile'].forEach(i=>$(i).addEventListener('change',()=>navigator.storage.persist().catch(()=>{}),{once:true}));
})();
