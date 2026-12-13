import {initializeApp} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,updateDoc,deleteDoc,getDoc} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const fb=initializeApp({
 apiKey:"AIzaSyC9-jcXDBCz0wdQiwgfrgXJ0MvqQ3U3eJQ",
 authDomain:"planes-377ed.firebaseapp.com",
 projectId:"planes-377ed",
 storageBucket:"planes-377ed.firebasestorage.app",
 messagingSenderId:"54768709380",
 appId:"1:54768709380:web:08f011dd4b2f57f86bea51"
});
const auth=getAuth(fb);
const db=initializeFirestore(fb,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});

const SPACES={pareja:{name:'Nosotros',who:['D','A'],lists:['Comida','Rutas','Museos','Turismo','Otros']},
 ruinas:{name:'Ruinas',who:['D','J'],lists:['Industrial','Pueblos','Sanidad','Otros']}};
const STATES=['Pendiente','Nos ha gustado, repetiremos','Nos ha gustado, pero no repetiremos','No nos ha gustado'];
const $=s=>document.querySelector(s);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let data={},denied={},unsubs=[],me=null,S={space:'pareja',zone:'España',cat:'Todas',show:'todos',sort:'recientes'},pin=null,editing=null,here=null;
const TAGS=['','Repetiremos','Gustó, sin repetir','No nos gustó'];
const SHOW={todos:['Todos',()=>true],pend:['Pendientes',p=>!p.st],vis:['Visitados',p=>p.st>0],gusta:['Nos han gustado',p=>p.st==1||p.st==2],rep:['Para repetir',p=>p.st==1],no:['No nos gustaron',p=>p.st==3]};
const SORT={recientes:'Más recientes',az:'Alfabético',cerca:'Cercanía',nota:'Mejor valorados'};
const dist=p=>p.lat==null||!here?Infinity:Math.hypot(p.lat-here[0],(p.lon-here[1])*Math.cos(here[0]*Math.PI/180));
const byName=(a,b)=>a.n.localeCompare(b.n,'es');
const ORDER={recientes:(a,b)=>(b.t||0)-(a.t||0),az:byName,cerca:(a,b)=>dist(a)-dist(b)||byName(a,b),nota:(a,b)=>(a.st||9)-(b.st||9)||byName(a,b)};
const opts=(o,sel)=>Object.entries(o).map(([k,v])=>`<option value="${k}" ${k==sel?'selected':''}>${Array.isArray(v)?v[0]:v}</option>`).join('');

function icon(w){
 const art=w=='D'?'<circle cx="16" cy="6" r="3.5"/><circle cx="16" cy="12" r="3"/><circle cx="16" cy="21" r="8.5"/><path d="M14 3L10 1M18 3l4-2M13 12L5 9M19 12l8-3M9 19l-6 2M23 19l6 2M11 27l-4 4M21 27l4 4" stroke="currentColor" stroke-width="1.5" fill="none"/>'
 :w=='A'?'<circle cx="16" cy="9" r="8"/><circle cx="23" cy="16" r="8"/><circle cx="16" cy="23" r="8"/><circle cx="9" cy="16" r="8"/>'
 :'<path d="M11 12V3l5 5 5-5v9q6-5 11-3-3 3-2 10-4-4-7 0-3-3-7 4-4-7-7-4-3-4-7 0 1-7-2-10 5-2 11 3z"/><circle cx="16" cy="16" r="7.5"/>';
 return `<svg viewBox="0 0 32 32" style="color:var(--${w.toLowerCase()})" fill="currentColor" aria-label="${w}">${art}<text x="16" y="${w=='D'?25:20}" text-anchor="middle" font-size="11" font-weight="700" fill="#1d1b23">${w}</text></svg>`;
}

const map=L.map('map').setView([40,-3.7],5);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
const marks=L.layerGroup().addTo(map);
function setPin(lat,lon){
 if(pin)pin.remove();
 pin=L.circleMarker([lat,lon],{radius:8}).addTo(map);
 $('#form').pos.value=lat.toFixed(5)+', '+lon.toFixed(5);$('#add').open=true;
}
map.on('click',e=>setPin(e.latlng.lat,e.latlng.lng));

const inSpain=p=>(p.lat>35.5&&p.lat<44&&p.lon>-9.6&&p.lon<4.5)||(p.lat>27&&p.lat<29.5&&p.lon>-18.5&&p.lon<-13);
const visible=()=>(data[S.space]||[]).filter(p=>(S.cat=='Todas'||p.c==S.cat)&&(p.lat==null||inSpain(p)==(S.zone=='España'))&&SHOW[S.show][1](p)).sort(ORDER[S.sort]);
const chip=(k,v,t=v)=>`<button data-k="${k}" data-v="${v}" aria-pressed="${S[k]==v}">${t}</button>`;

function render(){
 const allowed=Object.keys(data);
 if(!allowed.length){
  if(Object.keys(denied).length==2){$('#app').hidden=true;$('#msg').textContent=`${auth.currentUser.email} no tiene acceso. Añade este correo a las reglas y recarga.`;}
  return;
 }
 if(!allowed.includes(S.space)){S.space=allowed[0];S.cat='Todas';form()}
 $('#msg').textContent='';$('#app').hidden=false;
 document.body.className=S.space=='ruinas'?'ruinas':'';
 $('#space').innerHTML=Object.keys(SPACES).filter(s=>data[s]).map(s=>chip('space',s,SPACES[s].name)).join('');
 $('#filters').innerHTML=['España','Internacional'].map(z=>chip('zone',z)).join('')+['Todas',...SPACES[S.space].lists].map(c=>chip('cat',c)).join('');
 $('#show').innerHTML=opts(SHOW,S.show);$('#sort').innerHTML=opts(SORT,S.sort);
 map.invalidateSize();marks.clearLayers();
 const items=visible(),r=S.space=='ruinas';
 for(const p of items)if(p.lat!=null)L.marker([p.lat,p.lon],{icon:L.divIcon({className:'pin v'+(+p.st||0),html:icon(p.who),iconSize:[30,30]})}).bindPopup(esc(p.n)).addTo(marks);
 const card=p=>{
  const q=encodeURIComponent(p.lat!=null?p.lat+','+p.lon:p.n);
  return `<article class="v${+p.st||0}" style="--w:var(--${p.who.toLowerCase()})"><div class="badge">${icon(p.who)}</div><h2>${esc(p.n)}</h2><small>${esc(p.c)}</small>${p.st?` <span class="tag">✓ ${TAGS[p.st]||'Visitado'}</span>`:''}<p>${esc(p.note)}</p>
  ${r?`<p><small>Acceso: ${esc(p.acc)||'sin datos'}<br>Peligros: ${esc(p.risk)||'sin datos'}<br>Última visita: ${esc(p.last)||'ninguna'}</small></p>`:''}
  <div class="row"><a class="btn go gm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${q}">Maps</a>
  ${r?'':`<a class="btn go wz" target="_blank" rel="noopener" href="https://waze.com/ul?${p.lat!=null?'ll':'q'}=${q}&navigate=yes">Waze</a>`}
  <select data-id="${esc(p.id)}" aria-label="Estado">${STATES.map((t,i)=>`<option value="${i}" ${p.st==i?'selected':''}>${t}</option>`).join('')}</select>
  <button data-edit="${esc(p.id)}">Editar</button>
  <button data-del="${esc(p.id)}">Quitar</button></div></article>`};
 const group=(title,l)=>l.length?`<h3>${title} (${l.length})</h3>${l.map(card).join('')}`:'';
 $('#list').innerHTML=group('Pendientes',items.filter(p=>!p.st))+group('Visitados',items.filter(p=>p.st>0))||'<p>No hay sitios con estos filtros.</p>';
}
function fit(){
 const pts=visible().filter(p=>p.lat!=null).map(p=>[p.lat,p.lon]);
 if(pts.length)map.fitBounds(pts,{padding:[30,30],maxZoom:14});
 else map.setView(S.zone=='España'?[40,-3.7]:[30,0],S.zone=='España'?5:2);
}
function form(){
 editing=null;$('#add summary').textContent='Añadir sitio';
 const s=SPACES[S.space],r=S.space=='ruinas',w=s.who.includes(me)?me:'D';
 $('#form').innerHTML=`<input type="hidden" name="who" value="${w}">
 <details class="who"><summary aria-label="Cambiar autor">${icon(w)}</summary>${s.who.map(x=>`<button type="button" data-who="${x}">${icon(x)}</button>`).join('')}</details>
 <input name="n" required maxlength="100" placeholder="Nombre del sitio">
 <button type="button" id="find">Buscar el nombre en el mapa</button>
 <select name="c">${s.lists.map(c=>`<option>${c}</option>`).join('')}</select>
 <input name="note" maxlength="500" placeholder="Nota">
 <input name="pos" placeholder="Coordenadas, o toca el mapa">
 ${r?'<input name="acc" placeholder="Acceso"><input name="risk" placeholder="Peligros"><label>Última visita <input name="last" type="date"></label>':''}
 <button>Guardar sitio</button><button type="button" id="cancel" hidden>Cancelar</button>`;
}
function edit(id){
 const p=data[S.space].find(x=>x.id==id);if(!p)return;
 form();editing=id;
 const f=$('#form');
 for(const k of ['n','c','note','acc','risk','last','who'])if(f.elements[k])f.elements[k].value=p[k]||'';
 f.pos.value=p.lat!=null?p.lat+', '+p.lon:'';
 f.querySelector('.who summary').innerHTML=icon(p.who);
 $('#add summary').textContent='Editar sitio';$('#cancel').hidden=false;
 $('#add').open=true;$('#add').scrollIntoView({behavior:'smooth'});
}
const fail=e=>alert('No se ha podido guardar: '+e.message);
const ref=(id,s=S.space)=>doc(db,'spaces',s,'places',id);

addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.k){S[d.k]=d.v;if(d.k=='space'){S.cat='Todas';form()}render();fit()}
 if(d.who){$('#form').who.value=d.who;const m=b.closest('details');m.querySelector('summary').innerHTML=icon(d.who);m.open=false}
 if(d.pick){me=d.pick;setDoc(doc(db,'users',auth.currentUser.uid),{who:me}).catch(fail);$('#first').hidden=true;listen()}
 if(d.edit)edit(d.edit);
 if(b.id=='cancel'){if(pin)pin.remove();$('#add').open=false;form()}
 if(d.del&&confirm('¿Quitar este sitio?'))deleteDoc(ref(d.del)).catch(fail);
 if(b.id=='find'){
  const q=$('#form').n.value.trim();if(!q)return;
  try{
   const [hit]=await(await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(q))).json();
   if(!hit)return alert('No lo encuentro. Toca el punto en el mapa.');
   setPin(+hit.lat,+hit.lon);map.setView([+hit.lat,+hit.lon],15);
  }catch{alert('Sin conexión para buscar. Toca el punto en el mapa.')}
 }
});
addEventListener('change',e=>{const id=e.target.dataset.id;if(id)updateDoc(ref(id),{st:+e.target.value}).catch(fail)});
$('#form').addEventListener('submit',e=>{
 e.preventDefault();
 const f=Object.fromEntries(new FormData(e.target));
 const m=f.pos.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
 if(f.pos&&!m)return alert('Escribe las coordenadas como 40.41, -3.69');
 delete f.pos;
 const p={...f,lat:m?+m[1]:null,lon:m?+m[2]:null};
 if(editing)updateDoc(ref(editing),p).catch(fail);
 else setDoc(doc(collection(db,'spaces',S.space,'places')),{...p,st:0,t:Date.now()}).catch(fail);
 S.show='todos';
 if(m)S.zone=inSpain(p)?'España':'Internacional';
 S.cat='Todas';if(pin)pin.remove();$('#add').open=false;form();render();fit();
});
$('#show').onchange=e=>{S.show=e.target.value;render();fit()};
$('#sort').onchange=e=>{
 const v=e.target.value;
 if(v!='cerca'||here){S.sort=v;render();return}
 navigator.geolocation.getCurrentPosition(g=>{here=[g.coords.latitude,g.coords.longitude];S.sort=v;render()},
  ()=>{alert('Para ordenar por cercanía hay que permitir la ubicación.');render()});
};
$('#export').onclick=()=>{
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
 a.download='planes-copia-'+new Date().toISOString().slice(0,10)+'.json';a.click();
};
$('#import').onchange=async e=>{
 try{
  const copy=JSON.parse(await e.target.files[0].text());
  if(!confirm('Se añadirán o sobrescribirán los sitios de la copia. ¿Seguir?'))return;
  for(const s in data)for(const {id,...p} of copy[s]||[])setDoc(ref(id,s),p).catch(fail);
 }catch{alert('Ese archivo no es una copia válida.')}
 e.target.value='';
};

function stop(){unsubs.forEach(u=>u());unsubs=[];data={};denied={}}
function listen(){
 stop();form();
 let first=true;
 for(const s in SPACES)unsubs.push(onSnapshot(collection(db,'spaces',s,'places'),snap=>{
  data[s]=snap.docs.map(d=>({id:d.id,...d.data()})).filter(p=>SPACES[s].who.includes(p.who));
  render();if(first){first=false;fit()}
 },()=>{denied[s]=true;delete data[s];render()}));
}
$('#login').onclick=()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(e=>$('#msg').textContent='No se pudo entrar: '+e.code);
$('#logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{
 $('#login').hidden=!!u;$('#app').hidden=true;$('#first').hidden=true;
 if(!u){stop();$('#msg').textContent='Entra con tu cuenta para ver vuestros sitios.';return}
 $('#msg').textContent='Cargando…';
 try{me=(await getDoc(doc(db,'users',u.uid))).data()?.who}catch{me=null}
 if(me)return listen();
 $('#msg').textContent='';$('#first').hidden=false;
 $('#first').querySelectorAll('button').forEach(b=>b.remove());
 $('#first').insertAdjacentHTML('beforeend',['D','A','J'].map(w=>`<button class="pick" data-pick="${w}">${icon(w)}</button>`).join(''));
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
