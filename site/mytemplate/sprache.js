/* MyTemplate Web: Englisch/Deutsch. Die App spricht Deutsch, hier wird jeder sichtbare Text vor dem Zeichnen übersetzt.
   Fehlt eine Übersetzung, steht sie in MTSprache.fehlt (zum Prüfen). */
(function(){
"use strict";
const KEY='mt.lang';
let lang; try{ lang=localStorage.getItem(KEY); }catch(e){}
if(lang!=='de'&&lang!=='en') lang=/^de\b/i.test(navigator.language||'')?'de':'en';
const EN={
'Neuer Post':'New post','Entwürfe':'Drafts','Einstellungen ein- oder ausblenden':'Show or hide settings','Exportieren …':'Export …',
'Fotos':'Photos','Alle entfernen':'Remove all','Fotos hinzufügen':'Add photos','oder hierher ziehen':'or drop them here','Vorschau':'Preview',
'Vorherige Slide':'Previous slide','Nächste Slide':'Next slide','Einstellungen':'Settings','Format':'Format','Hochformat':'Portrait','Querformat':'Landscape',
'Rahmen':'Frame','Abstand':'Gap','Rahmenfarbe':'Frame color','Slides exportieren':'Export slides','Thema':'Topic','z. B. Nachtshooting':'e.g. night shoot','Ordner':'Folder','Ändern …':'Change …',
'Nachschärfen':'Sharpen','Aus':'Off','Leicht':'Light','Stark':'Strong','Im Finder zeigen':'Show in Finder','Schließen':'Close','Als ZIP laden':'Download ZIP','In Fotos sichern':'Save to Photos',
'Jeder Post sichert sich automatisch.':'Every post saves itself in this browser.','Foto einfügen':'Insert photo',
'Hochformat-Fotos werden zum Streifen. Den Ausschnitt ziehst du danach in der Vorschau zurecht.':'Portrait photos become a strip. Adjust the crop in the preview afterwards.',
'Neues Foto …':'New photo …','Abbrechen':'Cancel','Retusche':'Retouch','Alle Retuschen verwerfen':'Discard all retouches','Rückgängig':'Undo','Rückgängig (⌘Z)':'Undo (⌘Z)','Fertig':'Done',
'Pinsel':'Brush','Hand':'Hand','Pinsel (B)':'Brush (B)','Verschieben (H oder Leertaste halten)':'Move (H or hold space)','Pinselgröße ( [ und ] )':'Brush size ( [ and ] )','Größe':'Size',
'Herauszoomen':'Zoom out','Einpassen':'Fit','Hineinzoomen':'Zoom in','Widerrufen':'Undo','Bereiche':'Sections','Layout':'Layout',
'Deine Fotos bleiben auf deinem Gerät.':'Your photos stay on your device.','Datenschutz':'Privacy','Impressum':'Legal notice',
'Hochformat-Foto':'Portrait photo','Querformat 1':'Landscape 1','Querformat 2':'Landscape 2','Querformat 3':'Landscape 3','+ Foto einfügen':'+ Insert photo',
'1 Platz frei':'1 free slot','2 Plätze frei':'2 free slots','Slide eine Position nach vorne':'Move slide forward','Slide eine Position nach hinten':'Move slide back',
'Ziehen und auf eine andere Slide ablegen zum Tauschen':'Drag onto another slide to swap','Ziehen zum Umsortieren (Tastatur: ⌥↑ und ⌥↓)':'Drag to reorder (keyboard: ⌥↑ and ⌥↓)',
'Als Querformat verwenden':'Use as landscape','Als Hochformat verwenden':'Use as portrait','Retuschieren':'Retouch','Retuschiert, erneut bearbeiten':'Retouched, edit again','Entfernen':'Remove','Retuschiert':'Retouched',
'Foto entfernt':'Photo removed','Noch keine Fotos':'No photos yet','Lade Foto':'Loading photo',
'Ziehen verschiebt den Ausschnitt · Mausrad zoomt · Doppelklick setzt zurück':'Drag to move the crop · scroll to zoom · double-click to reset',
'Hoch oder runter ziehen verschiebt · zwei Finger zoomen':'Drag up or down to move · pinch to zoom',
'So sieht dein Post aus: Hochformat einzeln, Querformat zu dritt':'Your post: portrait photos alone, landscape photos in threes',
'Eigene Farbe':'Custom color','Eigene Rahmenfarbe':'Custom frame color','Weiß':'White','Warmweiß':'Warm white','Schwarz':'Black','Anthrazit':'Anthracite',
'Rahmen Weiß':'Frame white','Rahmen Warmweiß':'Frame warm white','Rahmen Schwarz':'Frame black','Rahmen Anthrazit':'Frame anthracite',
'Ein Platz ist noch leer und bleibt in der Rahmenfarbe.':'One slot is still empty and keeps the frame color.',
'Abgebrochen.':'Cancelled.','Gesichert oder geteilt.':'Saved or shared.','Teilen geht hier nicht. Lade die Slides als ZIP.':'Sharing does not work here. Download the slides as a ZIP.',
'Speichern geht in diesem Fenster nicht. Öffne die Seite direkt im Browser.':'Saving does not work in this window. Open the page directly in your browser.',
'Bereite vor …':'Preparing …','Fertig. Tippe auf „In Fotos sichern“.':'Ready. Tap “Save to Photos”.','Packe Ordner …':'Packing folder …',
'ZIP nicht verfügbar. Slides einzeln über „JPG“ sichern.':'ZIP is not available. Save the slides one by one.',
'Wie beim letzten Export':'Same as last export','Name des Entwurfs':'Name of the draft','Nicht erkannt, bitte eintragen':'Not detected, please enter one',
'Erkannt aus Bildtitel':'Detected from image title','Erkannt aus Stichwörtern':'Detected from keywords','Erkannt aus Dateiname':'Detected from file name',
'Keine weiteren Fotos vorhanden. Füge unten ein neues hinzu.':'No more photos. Add a new one below.',
'Datei konnte nicht geöffnet werden (z. B. HEIC in Chrome). Als JPG exportieren und erneut versuchen.':'The file could not be opened (e.g. HEIC in Chrome). Export it as JPG and try again.',
'Stelle übermalen und loslassen, dann verschwindet sie':'Paint over a spot and let go to remove it','Retuschiere …':'Retouching …','Retusche fehlgeschlagen.':'Retouching failed.',
'Entfernt.':'Removed.','Entfernt (geglättet, keine passende Struktur in der Nähe).':'Removed (smoothed, no matching texture nearby).','Rückgängig gemacht.':'Undone.',
'Nochmal klicken: Original wiederherstellen':'Click again to restore the original','Original wiederhergestellt.':'Original restored.',
'Neu':'New','Neu …':'New …','Sichern …':'Save …','Slides sichern':'Save slides','Neues Carousel':'New carousel','Sichern':'Save','Fotos auswählen':'Choose photos','Hochformat wird eine eigene Slide, Querformat kommt zu dritt.':'Portrait photos get their own slide, landscape photos come in threes.',
'Farbe':'Color','Als Querformat':'Make landscape','Als Hochformat':'Make portrait','· Hochformat':'· Portrait','· Querformat':'· Landscape',
'Einzelbild':'Single photo','Mehrere Fotos':'Multiple photos','· Einzelbild':'· Single photo','· Mehrere Fotos':'· Multiple photos',
'Diese Slide':'This slide','Alle Slides':'All slides','Auto':'Auto','Einzeln':'Single','Vollbild':'Full','Galerie':'Gallery','Kino':'Cinema','Panorama':'Panorama','Zwei':'Two','Paar':'Pair','Detail':'Detail','Drei':'Three','Drei randlos':'Three full','Groß + 2':'Big + 2','Hoch + 2':'Tall + 2','Raster':'Grid',
'Dieses Layout hat keinen Abstand.':'This layout has no gap.','Dieses Layout ist randlos.':'This layout has no frame.','Slide zeigen':'Show slide',
'Einfügen':'Insert','Tauschen':'Swap','Zieh ein Foto nach oben in ein Feld':'Drag a photo up into a slot',
'Ohne Thema':'Untitled','Kopie':'copy','Entwurf wird geöffnet …':'Opening draft …','Ein Foto fehlt in diesem Entwurf.':'One photo is missing in this draft.',
'Noch keine Entwürfe. Sobald du Fotos hinzufügst, wird dein Post hier gesichert.':'No drafts yet. Your post is saved here as soon as you add photos.','Duplizieren':'Duplicate','Löschen':'Delete',
'1 Datei ließ sich nicht öffnen. Speichere sie als JPG und füge sie erneut hinzu.':'1 file could not be opened. Save it as JPG and add it again.'
};
const MONATE={Jänner:'January',Januar:'January',Februar:'February',März:'March',April:'April',Mai:'May',Juni:'June',Juli:'July',August:'August',September:'September',Oktober:'October',November:'November',Dezember:'December'};
const REGELN=[
  [/^(\d+) Fotos? · (\d+) Slides?( · wird hier nicht gesichert)?$/,(m,a,b,c)=>a+(a==='1'?' photo':' photos')+' · '+b+(b==='1'?' slide':' slides')+(c?' · not saved here':'')],
  [/^(\d+) Fotos entfernt$/,'$1 photos removed'],
  [/^(\d+) × (\d+) Pixel$/,'$1 × $2 pixels'],
  [/^(\d+) Slides? · (\d+) × (\d+) Pixel · JPEG in bester Qualität$/,(m,a,b,c)=>a+(a==='1'?' slide':' slides')+' · '+b+' × '+c+' pixels · best quality JPEG'],
  [/^Erzeuge Slide (\d+) von (\d+) …$/,'Creating slide $1 of $2 …'],[/^Erzeuge Slide (\d+) …$/,'Creating slide $1 …'],
  [/^Slide (\d+) gespeichert\.$/,'Slide $1 saved.'],[/^Nur Slide (\d+) sichern$/,'Save slide $1 only'],
  [/^(\d+) Plätze frei$/,'$1 free slots'],
  [/^(\d+) Plätze sind noch leer und bleiben in der Rahmenfarbe\.$/,'$1 slots are still empty and keep the frame color.'],
  [/^(\d+) Dateien ließen sich nicht öffnen\. .*$/,'$1 files could not be opened. Save them as JPG and add them again.'],
  [/^(\d+) Fotos fehlen in diesem Entwurf\.$/,'$1 photos are missing in this draft.'],
  [/^(Hochformat|Querformat) · Slide (\d+)$/,(m,a,b)=>(a==='Hochformat'?'Portrait':'Landscape')+' · Slide '+b],
  [/^„(.*)“ als ZIP gespeichert\. .*$/,'“$1” saved as a ZIP. Double-click to open the folder.'],
  [/^„(.*)“ gelöscht$/,'“$1” deleted'],[/^(.*) öffnen$/,'Open $1'],
  [/^(\d+) Slides? · (.*)$/,(m,a,b)=>a+(a==='1'?' slide':' slides')+' · '+b.replace(/^Heute/,'Today').replace(/^Gestern/,'Yesterday')],
  [/^Speichern fehlgeschlagen: (.*)$/,'Saving failed: $1'],[/^Foto (\d+)$/,'Photo $1']
];
const fehlt=new Set();
const NEUTRAL=/^[\s\d.,:×·+−%px-]*$|^(MyTemplate|English|Deutsch|@jzauner_|Slide \d+|\d+ px|3:4|4:5)$/;
function t(de){
  if(lang==='de'||!de) return de;
  const k=de.trim(); if(!k||NEUTRAL.test(k)) return de;
  if(EN[k]!==undefined) return de.replace(k,()=>EN[k]);
  for(const [r,f] of REGELN) if(r.test(k)) return k.replace(r,f);
  return de;
}
const FREI='.nm,.exp-path code,[data-frei]';                     // Dateinamen und Ordner nie übersetzen
const done=new WeakMap();
const eigen=n=>{ const e=n.nodeType===1?n:n.parentElement; return !!(e&&e.closest(FREI)); };
function merke(k){ const s=k.trim(); if(s&&!NEUTRAL.test(s)&&EN[s]===undefined&&!Object.values(EN).includes(s)&&!REGELN.some(([r])=>r.test(s))) fehlt.add(s); }
function text(n){ const v=n.nodeValue; if(done.get(n)===v||eigen(n)) return; const x=t(v); if(x!==v){ done.set(n,x); n.nodeValue=x; } else { done.set(n,v); merke(v); } }
const ATTR=['title','aria-label','placeholder'];
function attrs(e){ for(const a of ATTR){ const v=e.getAttribute(a); if(!v) continue; const x=t(v); if(x!==v) e.setAttribute(a,x); } }
function walk(n){
  if(n.nodeType===3) return text(n);
  if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.tagName)) return;
  attrs(n); n.childNodes.forEach(walk);
}
if(lang==='en'){
  document.documentElement.lang='en'; walk(document.body);
  new MutationObserver(ms=>{ for(const m of ms){ if(m.type==='childList') m.addedNodes.forEach(walk); else if(m.type==='characterData') text(m.target); else attrs(m.target); } })
    .observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:ATTR});
  const alt=CanvasRenderingContext2D.prototype.fillText;         // Beschriftungen in der Vorschau
  CanvasRenderingContext2D.prototype.fillText=function(s,...r){ return alt.call(this,t(String(s)),...r); };
}
const btn=document.getElementById('langBtn');
if(btn){ btn.textContent=lang==='en'?'Deutsch':'English'; btn.lang=lang==='en'?'de':'en'; btn.onclick=()=>{ try{ localStorage.setItem(KEY,lang==='en'?'de':'en'); }catch(e){} const los=()=>location.reload(); // erst den Entwurf sichern, dann neu laden
  if(window.MyTemplateSave) Promise.race([MyTemplateSave(),new Promise(r=>setTimeout(r,4000))]).then(los,los); else los(); }; }
window.MTSprache={t,lang,fehlt,region:lang==='en'?'en-GB':'de-AT'};
})();
