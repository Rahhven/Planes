import {initializeApp} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,updateDoc,deleteDoc,getDoc} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// las claves viven en config.js; si falta, la app sigue funcionando sin ellas
const CFG=await import('./config.js').catch(()=>({}));
const TMDB_KEY=CFG.TMDB_KEY||'',YT_KEY=CFG.YT_KEY||'';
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

const SPACES={planes:{name:'Planes',who:['D','A'],lists:[]},pareja:{name:'Viajes',who:['D','A'],lists:['Comida','Rutas','Museos','Turismo','Otros']},
 ruinas:{name:'Ruinas',who:['D','A'],lists:['Industrial','Pueblos','Sanidad','Otros']},
 recetas:{name:'Recetas',who:['D','A'],lists:['Entrantes','Principales','Postres','Otros']}};
// código de provincia: nombre y comunidad
const PROV={},CCAA={AN:['Andalucía','AL:Almería,CA:Cádiz,CO:Córdoba,GR:Granada,H:Huelva,J:Jaén,MA:Málaga,SE:Sevilla'],AR:['Aragón','HU:Huesca,TE:Teruel,Z:Zaragoza'],AS:['Asturias','O:Asturias'],IB:['Baleares','PM:Baleares'],CN:['Canarias','GC:Las Palmas,TF:Santa Cruz de Tenerife'],CB:['Cantabria','S:Cantabria'],CL:['Castilla y León','AV:Ávila,BU:Burgos,LE:León,P:Palencia,SA:Salamanca,SG:Segovia,SO:Soria,VA:Valladolid,ZA:Zamora'],CM:['Castilla-La Mancha','AB:Albacete,CR:Ciudad Real,CU:Cuenca,GU:Guadalajara,TO:Toledo'],CT:['Cataluña','B:Barcelona,GI:Girona,L:Lleida,T:Tarragona'],VC:['Comunidad Valenciana','A:Alicante,CS:Castellón,V:Valencia'],EX:['Extremadura','BA:Badajoz,CC:Cáceres'],GA:['Galicia','C:A Coruña,LU:Lugo,OR:Ourense,PO:Pontevedra'],MD:['Madrid','M:Madrid'],MC:['Murcia','MU:Murcia'],NC:['Navarra','NA:Navarra'],PV:['País Vasco','VI:Álava,SS:Gipuzkoa,BI:Bizkaia'],RI:['La Rioja','LO:La Rioja'],CE:['Ceuta','CE:Ceuta'],ML:['Melilla','ML:Melilla']};
for(const [c,[,l]] of Object.entries(CCAA))for(const x of l.split(',')){const [k,n]=x.split(':');PROV[k]={n,c}}
const CONT={Europa:'ad al at ax ba be bg by ch cy cz de dk ee es fi fo fr gb gg gi gr hr hu ie im is it je li lt lu lv mc md me mk mt nl no pl pt ro rs ru se si sk sm ua va xk',Asia:'ae af am az bd bh bn bt cn ge hk id il in iq ir jo jp kg kh kp kr kw kz la lb lk mm mn mo mv my np om ph pk ps qa sa sg sy th tj tl tm tr tw uz vn ye',África:'ao bf bi bj bw cd cf cg ci cm cv dj dz eg eh er et ga gh gm gn gq gw ke km lr ls ly ma mg ml mr mu mw mz na ne ng rw sc sd sl sn so ss st sz td tg tn tz ug za zm zw','América del Norte':'ag ai aw bb bm bq bs bz ca cr cu cw dm do gd gl gp gt hn ht jm kn ky lc mq ms mx ni pa pr sv sx tc tt us vc vg vi','América del Sur':'ar bo br cl co ec fk gf gy pe py sr uy ve',Oceanía:'as au ck fj fm gu ki mh mp nc nr nu nz pf pg pn pw sb tk to tv vu wf ws'};
const contOf=cc=>Object.keys(CONT).find(k=>cc&&CONT[k].split(' ').includes(cc))||'';
const selOptions=(first,entries,sel)=>`<option value="">${first}</option>`+entries.sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([k,v])=>`<option value="${esc(k)}" ${k==sel?'selected':''}>${esc(v)}</option>`).join('');
const provOptions=(sel,c,first,used)=>`<option value="">${first}</option>`+Object.entries(PROV).filter(([k,v])=>(!c||v.c==c)&&(!used||used.has(k)||k==sel)).sort((a,b)=>a[1].n.localeCompare(b[1].n,'es')).map(([k,v])=>`<option value="${k}" ${k==sel?'selected':''}>${v.n}</option>`).join('');
const tried=new Set();let queue=Promise.resolve();
function locate(space,p){
 const key=p.lat+','+p.lon;
 if(space=='recetas'||p.lat==null||p.geo==key||tried.has(p.id+key))return;
 tried.add(p.id+key);
 // Nominatim admite como mucho una consulta por segundo
 queue=queue.then(async()=>{
  await new Promise(ok=>setTimeout(ok,1100));
  const res=await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&accept-language=es&lat=${p.lat}&lon=${p.lon}`);
  if(!res.ok)return;
  const a=(await res.json()).address;if(!a)return;
  const c=(a['ISO3166-2-lvl4']||'').slice(3),six=(a['ISO3166-2-lvl6']||'').slice(3);
  const only=CCAA[c]&&!CCAA[c][1].includes(',')?CCAA[c][1].split(':')[0]:'';
  const prov=a.country_code=='es'?(p.prov||(PROV[six]?six:only)):'';
  await updateDoc(ref(p.id,space),{prov,city:a.city||a.town||a.village||a.municipality||'',country:a.country||'',cc:a.country_code||'',geo:key});
 }).catch(()=>{});
}
const where=p=>[p.city,p.cc&&p.cc!='es'?p.country:PROV[p.prov]?.n].filter((v,i,l)=>v&&l.indexOf(v)==i).join(', ');
// parecido entre nombres aunque se escriban distinto
const STOP=new Set('el la los las un una de del en y a'.split(' '));
const norm=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w&&!STOP.has(w)).join(' ');
const pairs=t=>{t=t.replace(/ /g,'');const l=[];for(let i=0;i<t.length-1;i++)l.push(t.slice(i,i+2));return l};
function similar(x,y){
 const a=norm(x),b=norm(y);if(!a||!b)return false;
 if(a==b||(Math.min(a.length,b.length)>=5&&(a.includes(b)||b.includes(a))))return true;
 const A=pairs(a),B=pairs(b),n=A.length+B.length;let hit=0;
 for(const g of A){const i=B.indexOf(g);if(i>=0){hit++;B.splice(i,1)}}
 return n>0&&2*hit/n>=.72;
}
const near=(a,b)=>a.lat!=null&&b.lat!=null&&Math.hypot(a.lat-b.lat,(a.lon-b.lon)*Math.cos(a.lat*Math.PI/180))*111<.1;
const linksOf=p=>(p.links||(p.link?[p.link]:[])).filter(web).slice(0,5);
const linkButtons=p=>linksOf(p).length?`<div class="row">${linksOf(p).map(u=>`<a class="btn" target="_blank" rel="noopener" href="${esc(u)}">🔗 ${esc(u.replace(/^https?:\/\/(www\.)?/i,'').split('/')[0])}</a>`).join('')}</div>`:'';
const linkInput=(v='')=>`<input name="link" type="url" value="${esc(v)}" placeholder="Enlace (https://…)">`;
const linkBox=()=>`<div id="links">${linkInput()}</div><button type="button" id="more">+ Otro enlace</button>`;
const web=u=>/^https?:\/\//i.test(u||'');
const searchUrl=(n,num)=>'https://www.google.com/search?q='+encodeURIComponent(`receta ${n} para ${num||2} personas`);
async function photo(n){
 const u='https://es.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=600&gsrsearch='+encodeURIComponent(n);
 const j=await(await fetch(u)).json();
 return Object.values(j.query?.pages||{})[0]?.thumbnail?.source||'';
}
const STATES=['Pendiente','Nos ha gustado, repetiremos','Nos ha gustado, pero no repetiremos','No nos ha gustado'];
const $=s=>document.querySelector(s);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let data={},denied={},unsubs=[],me=null,S={space:'planes',zone:'España',cat:'Todas',show:'todos',sort:'recientes',ccaa:'',prov:'',cont:'',pais:'',view:'recetas',pview:'planes',pf:'pend',ff:'ver',ftype:'',fgenre:'',fstudio:'',fsaga:''},pin=null,editing=null,here=null;
const TABS=[['planes','📅','Planes'],['pelis','🎬','Películas'],['pareja','✈️','Viajes'],['ruinas','🏚️','Ruinas'],['recetas','🍳','Recetas']];
const TAGS=['','Repetiremos','Gustó, sin repetir','No nos gustó'];
const SHOW={todos:['Todos',()=>true],pend:['Pendientes',p=>!p.st],vis:['Visitados',p=>p.st>0],gusta:['Nos han gustado',p=>p.st==1||p.st==2],rep:['Para repetir',p=>p.st==1],no:['No nos gustaron',p=>p.st==3]};
const SORT={recientes:'Más recientes',az:'Alfabético',cerca:'Cercanía',nota:'Mejor valorados'};
const dist=p=>p.lat==null||!here?Infinity:Math.hypot(p.lat-here[0],(p.lon-here[1])*Math.cos(here[0]*Math.PI/180));
const byName=(a,b)=>a.n.localeCompare(b.n,'es');
const ORDER={recientes:(a,b)=>(b.t||0)-(a.t||0),az:byName,cerca:(a,b)=>dist(a)-dist(b)||byName(a,b),nota:(a,b)=>(a.st||9)-(b.st||9)||byName(a,b)};
const opts=(o,sel)=>Object.entries(o).map(([k,v])=>`<option value="${k}" ${k==sel?'selected':''}>${Array.isArray(v)?v[0]:v}</option>`).join('');

function icon(w){
 const ruins=S.space=='ruinas';
 if(S.space=='planes'){
  const film=S.pview=='pelis';
  const art=film?(w=='D'?'<rect x="3" y="13" width="26" height="16" rx="2"/><path d="M3 11l2-7 24 4-1.5 7z"/><path d="M10 5.2l-2 7M17 6.5l-2 7M24 7.8l-2 7" stroke="#1d1b23" stroke-width="2"/>':'<circle cx="9" cy="10.5" r="3.4"/><circle cx="14" cy="7.5" r="3.6"/><circle cx="19.5" cy="8" r="3.5"/><circle cx="24" cy="11" r="3.2"/><circle cx="12.5" cy="11.5" r="3"/><circle cx="18" cy="12" r="3"/><circle cx="27.5" cy="5.5" r="1.6"/><circle cx="4.5" cy="6" r="1.5"/><path d="M5.5 14.5h21l-2.8 16H8.3z"/><rect x="4.5" y="13" width="23" height="3" rx="1.2"/><path d="M10.5 17l.9 12M21.5 17l-.9 12" stroke="#1d1b23" stroke-width="2.4" opacity=".5"/>')
   :(w=='D'?'<rect x="4" y="6" width="24" height="23" rx="3"/><path d="M10 3v6M22 3v6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M4 13h24" stroke="#1d1b23" stroke-width="1.5"/>':'<circle cx="16" cy="16" r="13"/><path d="M16 5v3M16 24v3M5 16h3M24 16h3" stroke="#1d1b23" stroke-width="1.6"/>');
  const y=film?(w=='D'?26:26):(w=='D'?26:20);
  return `<svg viewBox="0 0 32 32" style="color:var(--${w.toLowerCase()})" fill="currentColor" aria-label="${w}">${art}<text x="16" y="${y}" text-anchor="middle" font-size="11" font-weight="700" fill="#1d1b23">${w}</text></svg>`;
 }
 const ant='<circle cx="16" cy="6" r="3.5"/><circle cx="16" cy="12" r="3"/><circle cx="16" cy="21" r="8.5"/><path d="M14 3L10 1M18 3l4-2M13 12L5 9M19 12l8-3M9 19l-6 2M23 19l6 2M11 27l-4 4M21 27l4 4" stroke="currentColor" stroke-width="1.5" fill="none"/>';
 const poppy='<circle cx="7" cy="9" r="5"/><circle cx="25" cy="9" r="5"/><circle cx="16" cy="19" r="11.5"/><circle cx="7" cy="9" r="2.3" fill="#1d1b23" opacity=".35"/><circle cx="25" cy="9" r="2.3" fill="#1d1b23" opacity=".35"/><ellipse cx="16" cy="25.5" rx="4" ry="3" fill="#1d1b23" opacity=".35"/>';
 const wolf='<path d="M5 2l8 7h6l8-7 1 13 3 5-7 3-4 9h-8l-4-9-7-3 3-5z"/>';
 const bat='<path d="M11 12V3l5 5 5-5v9q6-5 11-3-3 3-2 10-4-4-7 0-3-3-7 4-4-7-7-4-3-4-7 0 1-7-2-10 5-2 11 3z"/><circle cx="16" cy="16" r="7.5"/>';
 const art=w=='D'?(ruins?wolf:ant):(ruins?bat:poppy);
 const drum='<ellipse cx="14" cy="13" rx="12" ry="11"/><path d="M20 20l7 7" stroke="currentColor" stroke-width="4"/><circle cx="29" cy="26" r="3"/><circle cx="26" cy="29" r="3"/>';
 const carrot='<path d="M6 11q10-6 20 0L17 31q-1 1-2 0z"/><path d="M16 10L10 2M16 10V1M16 10l6-8" stroke="currentColor" stroke-width="2.5"/>';
 if(S.space=='recetas')return `<svg viewBox="0 0 32 32" style="color:var(--${w.toLowerCase()})" fill="currentColor" aria-label="${w}">${w=='D'?drum:carrot}<text x="${w=='D'?14:16}" y="${w=='D'?17:19}" text-anchor="middle" font-size="11" font-weight="700" fill="#1d1b23">${w}</text></svg>`;
 return `<svg viewBox="0 0 32 32" style="color:var(--${w.toLowerCase()})" fill="currentColor" aria-label="${w}">${art}<text x="16" y="${w=='D'&&!ruins?25:20}" text-anchor="middle" font-size="11" font-weight="700" fill="#1d1b23">${w}</text></svg>`;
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

const inSpain=p=>p.cc?p.cc=='es':(p.lat>35.5&&p.lat<44&&p.lon>-9.6&&p.lon<4.5)||(p.lat>27&&p.lat<29.5&&p.lon>-18.5&&p.lon<-13);
const visible=()=>(data[S.space]||[]).filter(p=>p.kind!='item'&&(S.cat=='Todas'||p.c==S.cat)&&(p.lat==null||inSpain(p)==(S.zone=='España'))&&SHOW[S.show][1](p)&&(S.space=='recetas'||S.zone!='España'||((!S.ccaa||PROV[p.prov]?.c==S.ccaa)&&(!S.prov||p.prov==S.prov)))&&(S.space=='recetas'||S.zone!='Internacional'||((!S.cont||contOf(p.cc)==S.cont)&&(!S.pais||p.cc==S.pais)))).sort(ORDER[S.sort]);
const chip=(k,v,t=v)=>`<button data-k="${k}" data-v="${v}" aria-pressed="${S[k]==v}">${t}</button>`;

function render(){
 const allowed=Object.keys(data);
 if(!allowed.length){
  if(Object.keys(denied).length==Object.keys(SPACES).length){$('#app').hidden=true;$('#msg').textContent=`${auth.currentUser.email} no tiene acceso. Añade este correo a las reglas y recarga.`;}
  return;
 }
 if(!data[S.space]){if(!denied[S.space])return;S.space=allowed[0];S.cat='Todas';form()}
 $('#msg').textContent='';$('#app').hidden=false;
 document.body.className=S.space;
 const food=S.space=='recetas';
 const tab=S.space=='planes'&&S.pview=='pelis'?'pelis':S.space;
 $('#space').innerHTML=TABS.filter(([k])=>data[k=='pelis'?'planes':k]).map(([k,e,n])=>`<button data-tab="${k}" aria-pressed="${tab==k}"><span class="em" aria-hidden="true">${e}</span>${n}</button>`).join('');
 $('#zone').hidden=S.space=='planes';
 $('#zone').innerHTML=S.space=='planes'?'':food?chip('view','recetas','Recetas')+chip('view','compra','🛒 Lista de la compra'):['España','Internacional'].map(z=>chip('zone',z)).join('');
 $('#planui').hidden=S.space!='planes';
 const shop=food&&S.view=='compra';
 document.body.classList.toggle('compra',shop);
 $('#buy').hidden=!shop;
 if(shop){renderShop();return}
 if(S.space=='planes'){renderPlanes();return}
 $('#filters').innerHTML=['Todas',...SPACES[S.space].lists].map(c=>chip('cat',c)).join('');
 $('#show').innerHTML=opts(SHOW,S.show);$('#sort').innerHTML=opts(SORT,S.sort);
 if(food){$('#sort option[value=cerca]').remove();$('#show option[value=vis]').textContent='Hechas';$('#show option[value=pend]').textContent='Por hacer'}
 $('#region').hidden=food||S.zone!='España';
 // solo comunidades y provincias con algún sitio
 const used=new Set(data[S.space].map(p=>p.prov).filter(k=>PROV[k]));
 $('#ccaa').innerHTML='<option value="">Toda España</option>'+Object.entries(CCAA).filter(([k])=>k==S.ccaa||[...used].some(u=>PROV[u].c==k)).map(([k,v])=>`<option value="${k}" ${k==S.ccaa?'selected':''}>${v[0]}</option>`).join('');
 $('#prov').innerHTML=provOptions(S.prov,S.ccaa,'Todas las provincias',used);
 $('#world').hidden=food||S.zone!='Internacional';
 // solo continentes y países con algún sitio
 const abroad=data[S.space].filter(p=>p.cc&&p.cc!='es');
 const conts=[...new Set(abroad.map(p=>contOf(p.cc)).filter(Boolean))];
 $('#cont').innerHTML=selOptions('Todos los continentes',conts.map(c=>[c,c]),S.cont);
 $('#pais').innerHTML=selOptions('Todos los países',Object.entries(Object.fromEntries(abroad.filter(p=>!S.cont||contOf(p.cc)==S.cont).map(p=>[p.cc,p.country||p.cc]))),S.pais);
 for(const p of data[S.space])locate(S.space,p);
 map.invalidateSize();marks.clearLayers();
 const items=visible(),r=S.space=='ruinas';
 for(const p of items)if(p.lat!=null)L.marker([p.lat,p.lon],{icon:L.divIcon({className:'pin v'+(+p.st||0),html:icon(p.who),iconSize:[30,30]})}).bindPopup(esc(p.n)).addTo(marks);
 const card=p=>{
  const rating=`<select data-id="${esc(p.id)}" aria-label="Estado">${STATES.map((t,i)=>`<option value="${i}" ${p.st==i?'selected':''}>${food&&!i?'Por hacer':t}</option>`).join('')}</select>
  <button data-edit="${esc(p.id)}">Editar</button> <button class="trash" data-del="${esc(p.id)}" aria-label="Quitar" title="Quitar"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 11v6M14 11v6"/></svg></button>`;
  if(food){const img=p.img||p.auto;return `<article class="v${+p.st||0}" style="--w:var(--${p.who.toLowerCase()})"><div class="badge">${icon(p.who)}</div><h2>${esc(p.n)}</h2><small>${esc(p.c)} · ${+p.people||2} personas</small>${p.st?` <span class="tag">✓ ${TAGS[p.st]}</span>`:''}
  ${web(img)?`<img class="photo" src="${esc(img)}" alt="${esc(p.n)}" loading="lazy">`:''}<p>${esc(p.note)}</p>
  ${p.ing?`<details><summary>Ingredientes</summary><ul class="steps">${p.ing.split('\n').map(t=>t.replace(/^\s*[-•*]\s*/,'').trim()).filter(Boolean).map(t=>`<li>${esc(t)}</li>`).join('')}</ul><small>Toca un ingrediente para tacharlo.</small></details>`:''}
  ${p.steps?`<details><summary>Procedimiento</summary><ol class="steps">${p.steps.split('\n').map(t=>t.replace(/^\s*(\d+[.)]|[-•])\s*/,'').trim()).filter(Boolean).map(t=>`<li>${esc(t)}</li>`).join('')}</ol><small>Toca un paso para tacharlo.</small></details>`:''}
  <div class="row"><a class="btn go gm" target="_blank" rel="noopener" href="${searchUrl(p.n,p.people)}">Buscar receta</a>
  ${p.ing?`<button data-shop="${esc(p.id)}">🛒 A la compra</button>`:''}
  ${rating}</div>${linkButtons(p)}</article>`}
  const q=encodeURIComponent(p.lat!=null?p.lat+','+p.lon:p.n);
  return `<article class="v${+p.st||0}" style="--w:var(--${p.who.toLowerCase()})"><div class="badge">${icon(p.who)}</div><h2>${esc(p.n)}</h2><small>${esc(p.c)}${where(p)?' · '+esc(where(p)):''}</small>${p.st?` <span class="tag">✓ ${TAGS[p.st]||'Visitado'}</span>`:''}<p>${esc(p.note)}</p>
  ${r?`<p><small>Acceso: ${esc(p.acc)||'sin datos'}<br>Peligros: ${esc(p.risk)||'sin datos'}<br>Última visita: ${esc(p.last)||'ninguna'}</small></p>`:''}
  <div class="row"><a class="btn go gm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${q}">Maps</a>
  <a class="btn go wz" target="_blank" rel="noopener" href="https://waze.com/ul?${p.lat!=null?'ll':'q'}=${q}&navigate=yes">Waze</a>
  <select data-id="${esc(p.id)}" aria-label="Estado">${STATES.map((t,i)=>`<option value="${i}" ${p.st==i?'selected':''}>${t}</option>`).join('')}</select>
  <button data-edit="${esc(p.id)}">Editar</button>
  <button class="trash" data-del="${esc(p.id)}" aria-label="Quitar" title="Quitar"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 11v6M14 11v6"/></svg></button></div>${linkButtons(p)}</article>`};
 const group=(title,l)=>l.length?`<h3>${title} (${l.length})</h3>${l.map(card).join('')}`:'';
 $('#list').innerHTML=group(food?'Por hacer':'Pendientes',items.filter(p=>!p.st))+group(food?'Hechas':'Visitados',items.filter(p=>p.st>0))||'<p>No hay nada con estos filtros.</p>';
}
function fit(){
 if(S.space=='recetas'||S.space=='planes')return;
 const pts=visible().filter(p=>p.lat!=null).map(p=>[p.lat,p.lon]);
 if(pts.length)map.fitBounds(pts,{padding:[30,30],maxZoom:14});
 else map.setView(S.zone=='España'?[40,-3.7]:[30,0],S.zone=='España'?5:2);
}
function form(){
 editing=null;if(S.space=='planes')return;$('#add summary').textContent=S.space=='recetas'?'Añadir receta':'Añadir sitio';
 const s=SPACES[S.space],r=S.space=='ruinas',w=s.who.includes(me)?me:'D';
 const who=`<input type="hidden" name="who" value="${w}">
 <details class="who"><summary aria-label="Cambiar autor">${icon(w)}</summary>${s.who.map(x=>`<button type="button" data-who="${x}">${icon(x)}</button>`).join('')}</details>`;
 if(S.space=='recetas'){$('#form').innerHTML=who+`<input name="n" required maxlength="100" placeholder="Nombre del plato">
 <select name="c">${s.lists.map(c=>`<option>${c}</option>`).join('')}</select>
 <label>Personas <input name="people" type="number" min="1" max="30" value="2"></label>
 <input name="note" maxlength="500" placeholder="Nota">
 <textarea name="ing" rows="6" maxlength="3000" placeholder="Ingredientes, uno por línea"></textarea>
 <textarea name="steps" rows="8" maxlength="6000" placeholder="Procedimiento: un paso por línea"></textarea>
 ${linkBox()}
 <input name="img" type="url" placeholder="Enlace a otra foto (opcional)">
 <button>Guardar receta</button><button type="button" id="cancel" hidden>Cancelar</button>`;return}
 $('#form').innerHTML=who+`
 <input name="n" required maxlength="100" placeholder="Nombre del sitio">
 <button type="button" id="find">Buscar el nombre en el mapa</button>
 <select name="c">${s.lists.map(c=>`<option>${c}</option>`).join('')}</select>
 <input name="note" maxlength="500" placeholder="Nota">
 <input name="pos" placeholder="Coordenadas, o toca el mapa">
 ${r?'<input name="acc" placeholder="Acceso"><input name="risk" placeholder="Peligros"><label>Última visita <input name="last" type="date"></label>':''}
 <select name="prov" aria-label="Provincia">${provOptions('','','Provincia: automática')}</select>${linkBox()}<button>Guardar sitio</button><button type="button" id="cancel" hidden>Cancelar</button>`;
}
function edit(id){
 const p=data[S.space].find(x=>x.id==id);if(!p)return;
 form();editing=id;
 const f=$('#form');
 for(const k of ['n','c','note','acc','risk','last','who','people','ing','steps','img','prov'])if(f.elements[k])f.elements[k].value=p[k]||'';
 if(f.elements.pos)f.pos.value=p.lat!=null?p.lat+', '+p.lon:'';
 f.querySelector('.who summary').innerHTML=icon(p.who);
 if(linksOf(p).length)$('#links').innerHTML=linksOf(p).map(linkInput).join('');
 $('#add summary').textContent=S.space=='recetas'?'Editar receta':'Editar sitio';$('#cancel').hidden=false;
 $('#add').open=true;$('#add').scrollIntoView({behavior:'smooth'});
}
function ask(text,yes,action){
 const box=$('#confirm');
 $('#confirm p').textContent=text;$('#confirm .danger').textContent=yes;
 box.returnValue='';
 box.onclose=()=>{if(box.returnValue=='si')action()};
 box.showModal();
}
function askDelete(id){
 const space=S.space,p=data[space].find(x=>x.id==id);if(!p)return;
 ask(`¿Seguro que quieres quitar «${p.n}»? No se puede deshacer.`,'Sí, quitar',()=>deleteDoc(ref(id,space)).catch(fail));
}
// lista de la compra: se guarda junto a las recetas, marcada como 'item'
const items=()=>(data.recetas||[]).filter(p=>p.kind=='item');
function buy(id,n,from){
 if(items().some(x=>x.id==id))return;
 setDoc(ref(id,'recetas'),{kind:'item',n,from,done:false,who:SPACES.recetas.who.includes(me)?me:'D',t:Date.now()}).catch(fail);
}
function addRecipe(id){
 const p=data.recetas.find(x=>x.id==id);if(!p)return;
 for(const line of p.ing.split('\n')){
  const n=line.replace(/^\s*[-•*]\s*/,'').trim();
  if(n)buy('c_'+p.id+'_'+norm(n).replace(/ /g,'-').slice(0,60),n,p.n);
 }
 S.view='compra';render();
}
// --- corazón diario: un mensaje del otro, una vez al día ---
const LOVE=['Te quiero. Solo quería que lo supieras hoy también.','Eres mi plan favorito.','Eres insoportable, y aun así te elegiría mil veces.','Hoy no hay nada que organizar: solo que te quiero.','Contigo hasta lo desastroso sale bien.','Eres mi sitio favorito, sin necesidad de mapa.','Si hubiera una lista de cosas buenas, tú serías la primera.','Gracias por estar. Te quiero.','Hoy pienso en ti, y eso ya es un buen plan.','Eres mi hogar vaya donde vaya.','Tú y yo, siempre. Aunque se nos olvide la compra.','Te quiero más que a la última croqueta.','Un abrazo a distancia. Hoy y siempre.'];
let loveDay=null,heartT=null,heartOn=false;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const frasesD=()=>(data.planes||[]).filter(p=>p.kind=='frase'&&p.n&&p.who=='D');
// figuritas del recuerdo diario: cada día sale una distinta, con su color
const SPRITES=[
 ['corazón','<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" transform="translate(-4 -4) scale(1.33)"/>','#e8a9c0'],
 ['hormiga','<circle cx="16" cy="6" r="3.5"/><circle cx="16" cy="12" r="3"/><circle cx="16" cy="21" r="8.5"/><path d="M14 3L10 1M18 3l4-2M13 12L5 9M19 12l8-3M9 19l-6 2M23 19l6 2M11 27l-4 4M21 27l4 4" stroke="currentColor" stroke-width="1.5" fill="none"/>','#b7a4d9'],
 ['osito','<circle cx="7" cy="9" r="5"/><circle cx="25" cy="9" r="5"/><circle cx="16" cy="19" r="11.5"/><circle cx="7" cy="9" r="2.3" fill="#1d1b23" opacity=".35"/><circle cx="25" cy="9" r="2.3" fill="#1d1b23" opacity=".35"/><circle cx="12" cy="17" r="1.3" fill="#1d1b23"/><circle cx="20" cy="17" r="1.3" fill="#1d1b23"/><ellipse cx="16" cy="23" rx="4" ry="3" fill="#1d1b23" opacity=".35"/>','#a9c9ad'],
 ['amapola','<circle cx="16" cy="9" r="8"/><circle cx="23" cy="16" r="8"/><circle cx="16" cy="23" r="8"/><circle cx="9" cy="16" r="8"/><circle cx="16" cy="16" r="3.2" fill="#1d1b23" opacity=".6"/>','#e8908a'],
 ['palomitas','<circle cx="9" cy="10.5" r="3.4"/><circle cx="14" cy="7.5" r="3.6"/><circle cx="19.5" cy="8" r="3.5"/><circle cx="24" cy="11" r="3.2"/><circle cx="12.5" cy="11.5" r="3"/><circle cx="18" cy="12" r="3"/><circle cx="27.5" cy="5.5" r="1.6"/><circle cx="4.5" cy="6" r="1.5"/><path d="M5.5 14.5h21l-2.8 16H8.3z"/><rect x="4.5" y="13" width="23" height="3" rx="1.2"/><path d="M10.5 17l.9 12M21.5 17l-.9 12" stroke="#1d1b23" stroke-width="2.4" opacity=".5"/>','#dcc592'],
 ['zanahoria','<path d="M6 11q10-6 20 0L17 31q-1 1-2 0z"/><path d="M16 10L10 2M16 10V1M16 10l6-8" stroke="currentColor" stroke-width="2.5"/>','#e6b088'],
 ['muslito','<ellipse cx="14" cy="13" rx="12" ry="11"/><path d="M20 20l7 7" stroke="currentColor" stroke-width="4"/><circle cx="29" cy="26" r="3"/><circle cx="26" cy="29" r="3"/>','#93b8d9'],
 ['murciélago','<path d="M11 12V3l5 5 5-5v9q6-5 11-3-3 3-2 10-4-4-7 0-3-3-7 4-4-7-7-4-3-4-7 0 1-7-2-10 5-2 11 3z"/><circle cx="16" cy="16" r="7.5"/>','#c08689'],
 ['lobo','<path d="M5 2l8 7h6l8-7 1 13 3 5-7 3-4 9h-8l-4-9-7-3 3-5z"/>','#b4b0b5'],
 ['claqueta','<rect x="3" y="13" width="26" height="16" rx="2"/><path d="M3 11l2-7 24 4-1.5 7z"/><path d="M10 5.2l-2 7M17 6.5l-2 7M24 7.8l-2 7" stroke="#1d1b23" stroke-width="2"/>','#86aee6']
];
const spriteSvg=s=>`<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${s[1]}</svg>`;
function showHeart(test){
 if(heartOn)return;heartOn=true;
 // a ella le salen las frases que escribe él; si aún no hay, las de siempre
 const own=frasesD().map(p=>p.n);
 const msg=(own.length?own:LOVE)[Math.floor(Math.random()*(own.length||LOVE.length))];
 const sp=SPRITES[Math.floor(Math.random()*SPRITES.length)];
 const b=document.createElement('button');b.id='heart';b.setAttribute('aria-label','Un mensaje para ti');
 b.style.setProperty('--c',sp[2]);
 // brillos alrededor
 b.innerHTML='<span class="sp">'+spriteSvg(sp)+'</span>'+Array.from({length:7},(_,k)=>`<i style="--r:${Math.round(k*51+Math.random()*30)}deg;--d:${(Math.random()*2.4).toFixed(2)}s"></i>`).join('');
 b.style.left=(8+Math.random()*68)+'%';b.style.top=(15+Math.random()*58)+'%';
 b.onclick=()=>{
  b.remove();heartOn=false;
  $('#lovepic').innerHTML=spriteSvg(sp);$('#lovepic').style.color=sp[2];
  $('#love p').textContent=msg;$('#love').showModal();
  if(!test&&auth.currentUser){loveDay=today();updateDoc(doc(db,'users',auth.currentUser.uid),{loveDay}).catch(()=>{})}
 };
 document.body.append(b);
}
function scheduleHeart(){
 clearTimeout(heartT);
 if(me!='A'||loveDay==today())return;
 heartT=setTimeout(function tick(){
  if(loveDay==today())return;
  // espera a que carguen los datos y a que la app esté a la vista
  if(document.visibilityState!='visible'||(!data.planes&&!denied.planes))return void(heartT=setTimeout(tick,4000));
  showHeart(false);
 },6000+Math.random()*20000);
}
function exportData(){return Object.fromEntries(Object.entries(data).map(([s,l])=>[s,l.filter(p=>p.kind!='frase'||me=='D')]))}
// --- pestaña Planes: tareas con fecha y películas/series ---
const W=()=>['D','A'].includes(me)?me:'D';
const newRef=space=>doc(collection(db,'spaces',space,'places'));
const pitems=k=>(data.planes||[]).filter(p=>p.kind==k);
const cap=t=>t?t[0].toUpperCase()+t.slice(1):'';
const tidy=g=>cap(String(g||'').replace(/^(película|pelicula|serie( de televisión)?|cine|programa de televisión)\s+(de |del )?(la |las |los )?/i,'').trim());
// géneros en desplegable; lo detectado se ajusta a esta lista cuando coincide
const GENRES=['Acción','Animación','Aventura','Bélica','Ciencia ficción','Comedia','Crimen','Documental','Drama','Familia','Fantasía','Historia','Infantil','Misterio','Música','Romance','Suspense','Terror','Western'];
const GRULES=[['terror|horror|miedo','Terror'],['anim','Animación'],['ciencia|sci-fi|science','Ciencia ficción'],['fantas','Fantasía'],['comedia|humor','Comedia'],['thriller|suspense|suspenso','Suspense'],['misterio|mystery','Misterio'],['romanc','Romance'],['document','Documental'],['crimen|polic','Crimen'],['bélic|guerra|war','Bélica'],['oeste|western','Western'],['music','Música'],['histor','Historia'],['famili','Familia'],['infantil|kids','Infantil'],['aventura','Aventura'],['acción|accion|action','Acción'],['drama','Drama']];
const normGenre=g=>{const t=String(g||'').toLowerCase();for(const [re,n] of GRULES)if(new RegExp(re).test(t))return n;return cap(String(g||'').trim())};
const genreOptions=(sel,first='Sin género')=>`<option value="">${first}</option>`+(sel&&!GENRES.includes(sel)?[...GENRES,sel].sort((a,b)=>a.localeCompare(b,'es')):GENRES).map(g=>`<option ${g==sel?'selected':''}>${esc(g)}</option>`).join('');
const WD='https://www.wikidata.org/w/api.php?format=json&origin=*&';
const SERIES=['Q5398426','Q1259759','Q63952888','Q117467246'],FILMS=['Q11424','Q202866','Q24862','Q24856'];
const jget=async u=>(await fetch(WD+u)).json();
// busca el título en Wikidata y devuelve tipo, género y estudio (si lo encuentra)
// TMDB (clave en config.js). Sin clave se usa solo Wikidata.
const TM='https://api.themoviedb.org/3';
const tget=async u=>{const r=await fetch(`${TM}${u}${u.includes('?')?'&':'?'}api_key=${TMDB_KEY}&language=es-ES`);if(!r.ok)throw new Error(r.status);return r.json()};
const KNOWN=['studio ghibli','pixar','walt disney','dreamworks','marvel','lucasfilm','warner','universal','paramount','netflix','hbo','a24','toei','madhouse','laika','illumination','blumhouse','sony pictures animation','amblin','legendary','studio ponoc','kyoto animation','mappa','ufotable','wit studio'];
const q=t=>encodeURIComponent(t);
async function lookupTmdb(title){
 let pick=null,renamed=false;
 // «Harry Potter 2»: se busca la saga y se coge la 2.ª entrega por fecha
 const m=title.trim().match(/^(.*\D)\s+(\d{1,2})$/);
 if(m){
  const base=((await tget(`/search/movie?query=${q(m[1])}&include_adult=false`)).results||[])[0];
  const col=base&&(await tget(`/movie/${base.id}`)).belongs_to_collection;
  if(col){
   const parts=((await tget(`/collection/${col.id}`)).parts||[]).sort((a,b)=>(a.release_date||'9').localeCompare(b.release_date||'9'));
   const part=parts[+m[2]-1];
   if(part){pick={type:'movie',id:part.id};renamed=true}
  }
 }
 if(!pick){
  const hit=((await tget(`/search/multi?query=${q(title)}&include_adult=false`)).results||[]).find(x=>x.media_type=='movie'||x.media_type=='tv');
  if(!hit)return null;pick={type:hit.media_type,id:hit.id};
 }
 const d=await tget(`/${pick.type}/${pick.id}`);
 const comps=(d.production_companies||[]).map(c=>c.name);
 const studio=comps.find(n=>KNOWN.some(k=>n.toLowerCase().includes(k)))||comps[0]||(d.networks||[])[0]?.name||'';
 return{type:pick.type=='tv'?'Serie':'Película',genre:normGenre((d.genres||[])[0]?.name||''),studio,saga:(d.belongs_to_collection?.name||'').replace(/\s*-?\s*(Colección|Collection|Saga)\s*$/i,''),title:renamed?(d.title||''):''};
}
async function lookup(title){
 if(TMDB_KEY){try{const r=await lookupTmdb(title);if(r)return r}catch(e){}}
 return lookupWD(title);
}
// cortos de terror: con clave de YouTube se escribe el enlace directo; sin ella queda un botón de búsqueda
const ytSearch=n=>'https://www.youtube.com/results?search_query='+q(n+' horror short film');
const mins=iso=>{const m=/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso||'')||[];return (+m[1]||0)*60+(+m[2]||0)+(+m[3]||0)/60};
async function ytLookup(title,strict){
 if(!YT_KEY)return'';
 try{
  const g=u=>fetch(`https://www.googleapis.com/youtube/v3/${u}&key=${YT_KEY}`).then(r=>r.ok?r.json():Promise.reject(r.status));
  const ids=((await g(`search?part=snippet&type=video&maxResults=5&q=${q(title+' horror short film')}`)).items||[]).map(x=>x.id?.videoId).filter(Boolean);
  if(!ids.length)return'';
  const vids=(await g(`videos?part=contentDetails,snippet&id=${ids.join(',')}`)).items||[];
  const short=vids.filter(v=>mins(v.contentDetails?.duration)<=40);
  const hit=short.find(v=>similar(title,v.snippet?.title||''))||(strict?null:short[0]);
  return hit?'https://www.youtube.com/watch?v='+hit.id:'';
 }catch{return''}
}
async function detect(n,typeSel){
 if(typeSel=='Corto')return{type:'Corto',genre:'Terror',studio:'',saga:'',yt:await ytLookup(n,false),title:''};
 const m=await lookup(n);if(m)return m;
 if(!typeSel&&YT_KEY){const y=await ytLookup(n,true);if(y)return{type:'Corto',genre:'Terror',studio:'',saga:'',yt:y,title:''}}
 return null;
}
async function lookupWD(title){
 for(const lang of ['es','en']){
  const ids=((await jget(`action=wbsearchentities&type=item&limit=7&language=${lang}&uselang=es&search=${encodeURIComponent(title)}`)).search||[]).map(x=>x.id);
  if(!ids.length)continue;
  const ents=(await jget(`action=wbgetentities&props=claims&ids=${ids.join('|')}`)).entities;
  const val=(c,pr)=>(c[pr]||[]).map(v=>v.mainsnak?.datavalue?.value?.id).filter(Boolean);
  const hit=ids.find(id=>val(ents[id].claims||{},'P31').some(q=>SERIES.includes(q)||FILMS.includes(q)))||ids.find(id=>(ents[id].claims||{}).P136&&(ents[id].claims||{}).P161);
  if(!hit)continue;
  const c=ents[hit].claims,genres=val(c,'P136').slice(0,2),studio=val(c,'P272')[0];
  const need=[...genres,studio].filter(Boolean);
  const lab=need.length?(await jget(`action=wbgetentities&props=labels&languages=es|en&ids=${need.join('|')}`)).entities:{};
  const name=id=>lab[id]?.labels?.es?.value||lab[id]?.labels?.en?.value||'';
  return{type:val(c,'P31').some(q=>SERIES.includes(q))?'Serie':'Película',genre:normGenre(tidy(name(genres[0]))),studio:studio?name(studio):''};
 }
 return null;
}
const mini=p=>`<span class="mini-ic">${icon(p.who)}</span>`;
const TRASH='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 11v6M14 11v6"/></svg>';
// enlace que abre Google Calendar con el evento ya rellenado (dura 1 hora)
function gcal(p){
 const f=d=>d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+'00';
 const a=new Date(p.when);if(isNaN(a))return'#';
 return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(p.n)}&dates=${f(a)}/${f(new Date(a.getTime()+36e5))}&ctz=Europe/Madrid`;
}
$('#filmgenre').innerHTML=genreOptions('','Género: automático');
function renderPlanes(){
 const pl=S.pview=='planes';
 $('#planform').hidden=!pl;$('#filmform').hidden=pl;
 let h='';
 if(pl){
  const f=S.pf,now=Date.now();
  const list=pitems('plan').filter(p=>f=='todas'||(f=='pend'?!p.done:p.done))
   .sort((a,b)=>!!a.done-!!b.done||(a.when?new Date(a.when).getTime():Infinity)-(b.when?new Date(b.when).getTime():Infinity)||(a.t||0)-(b.t||0));
  h=`<div class="row">${chip('pf','pend','Pendientes')}${chip('pf','hechas','Hechos')}${chip('pf','todas','Todos')}</div>`
   +(list.map(p=>`<article class="${p.done?'done':''}" style="--w:var(--${p.who.toLowerCase()})"><div class="prow">${mini(p)}<input type="checkbox" data-field="done" data-pid="${esc(p.id)}" ${p.done?'checked':''} aria-label="Hecho">
   <textarea class="pname" rows="1" data-field="n" data-pid="${esc(p.id)}" maxlength="120" aria-label="Plan">${esc(p.n)}</textarea></div>
   <div class="prow dates"><input type="datetime-local" class="${!p.done&&p.when&&new Date(p.when).getTime()<now?'late':''}" data-field="when" data-pid="${esc(p.id)}" value="${esc(p.when||'')}" aria-label="Fecha y hora">${p.when?`<a class="btn" target="_blank" rel="noopener" href="${gcal(p)}">📅 Calendario</a>`:''}
   <button class="trash" data-pdel="${esc(p.id)}" aria-label="Quitar">${TRASH}</button></div></article>`).join('')||'<p>No hay planes aquí.</p>');
 }else{
  const f=S.ff,all=pitems('peli'),tp=p=>p.type||'Película';
  const TN={Película:'Película',Serie:'Serie',Corto:'Corto de terror'};
  const have=g=>[...new Set(all.map(g).filter(Boolean))].sort((x,y)=>x.localeCompare(y,'es'));
  const types=have(tp).sort((x,y)=>Object.keys(TN).indexOf(x)-Object.keys(TN).indexOf(y)),genres=have(p=>p.genre),studios=have(p=>p.studio),sagas=have(p=>p.saga);
  // si lo elegido ya no existe, se quita el filtro
  if(S.ftype&&!types.includes(S.ftype))S.ftype='';if(S.fgenre&&!genres.includes(S.fgenre))S.fgenre='';if(S.fstudio&&!studios.includes(S.fstudio))S.fstudio='';if(S.fsaga&&!sagas.includes(S.fsaga))S.fsaga='';
  const sel=(k,first,vals,lab=v=>v)=>`<select data-fk="${k}" aria-label="${first}"><option value="">${first}</option>${vals.map(v=>`<option value="${esc(v)}" ${S[k]==v?'selected':''}>${esc(lab(v))}</option>`).join('')}</select>`;
  const list=all.filter(p=>(f=='todas'||(f=='ver'?!p.done:p.done))&&(!S.ftype||tp(p)==S.ftype)&&(!S.fgenre||p.genre==S.fgenre)&&(!S.fstudio||p.studio==S.fstudio)&&(!S.fsaga||p.saga==S.fsaga));
  const names=list.length?['']:[],groups={'':list};
  h=`<div class="row">${chip('ff','ver','Por ver')}${chip('ff','vistas','Vistas')}${chip('ff','todas','Todas')}</div>
  <div class="row">${sel('ftype','Todos los tipos',types,v=>TN[v]||v)}${sel('fgenre','Todos los géneros',genres)}${sel('fstudio','Todos los estudios',studios)}${sel('fsaga','Todas las sagas',sagas)}</div>`
   +(names.map(g=>`<p><small>${groups[g].length} ${groups[g].length==1?'título':'títulos'}</small></p>`+groups[g].sort((a,b)=>a.n.localeCompare(b.n,'es')).map(p=>`<article class="${p.done?'done':''}" style="--w:var(--${p.who.toLowerCase()})"><div class="prow">${mini(p)}<input type="checkbox" data-field="done" data-pid="${esc(p.id)}" ${p.done?'checked':''} aria-label="Vista">
   <textarea class="pname" rows="1" data-field="n" data-pid="${esc(p.id)}" maxlength="120" aria-label="Título">${esc(p.n)}</textarea></div>
   <div class="prow dates"><select class="mini" data-field="type" data-pid="${esc(p.id)}" aria-label="Tipo">${[['Película','Película'],['Serie','Serie'],['Corto','Corto de terror']].map(([v,t])=>`<option value="${v}" ${(p.type||'Película')==v?'selected':''}>${t}</option>`).join('')}</select><select class="mini" data-field="genre" data-pid="${esc(p.id)}" aria-label="Género">${genreOptions(p.genre||'')}</select><input class="mini" data-field="studio" data-pid="${esc(p.id)}" value="${esc(p.studio||'')}" placeholder="Estudio" maxlength="60"><input class="mini" data-field="saga" data-pid="${esc(p.id)}" value="${esc(p.saga||'')}" placeholder="Saga" maxlength="60">
   ${p.type=='Corto'||p.yt?`<a class="btn go gm" target="_blank" rel="noopener" href="${esc(p.yt||ytSearch(p.n))}">▶ YouTube</a>`:''}
   <button data-relook="${esc(p.id)}" aria-label="Volver a detectar" title="Volver a detectar género, estudio y saga">↻</button><button class="trash" data-pdel="${esc(p.id)}" aria-label="Quitar">${TRASH}</button></div></article>`).join('')).join('')||'<p>No hay nada aquí todavía.</p>');
 }
 if(!pl&&TMDB_KEY)h+='<p><small>Datos de películas y series: TMDB. Este producto usa la API de TMDB pero no está avalado ni certificado por TMDB.</small></p>';
 $('#list').innerHTML=h;
 fitNames();
}
// el nombre se ve entero: la caja crece con el texto
function fitNames(){document.querySelectorAll('.pname').forEach(t=>{t.style.height='auto';t.style.height=t.scrollHeight+'px'})}
addEventListener('input',e=>{if(e.target.classList?.contains('pname'))fitNames()});
addEventListener('keydown',e=>{if(e.target.classList?.contains('pname')&&e.key=='Enter'){e.preventDefault();e.target.blur()}});
function renderShop(){
 const all=items().sort((a,b)=>(a.t||0)-(b.t||0)),groups={};
 for(const x of all)(groups[x.from||'Otras cosas']||=[]).push(x);
 const left=all.filter(x=>!x.done).length;
 $('#list').innerHTML=all.length?`<p>Faltan <b>${left}</b> de ${all.length}. Tachad lo que ya tengáis.</p>`
  +Object.entries(groups).map(([g,l])=>`<article style="--w:var(--a)"><h2>${esc(g)}</h2><button class="trash corner" data-group="${esc(g)}" aria-label="Borrar esta lista" title="Borrar esta lista"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 11v6M14 11v6"/></svg></button>${l.map(x=>`<label class="item ${x.done?'done':''}"><input type="checkbox" data-buy="${esc(x.id)}" ${x.done?'checked':''}> ${esc(x.n)}</label>`).join('')}</article>`).join('')
  +'<div class="row"><button id="uncheck">Desmarcar todo</button><button id="clear" class="danger">Limpiar lista</button></div>'
  :'<p>La lista está vacía. Pulsad «A la compra» en una receta o añadid algo suelto.</p>';
}
const fail=e=>alert('No se ha podido guardar: '+e.message);
const ref=(id,s=S.space)=>doc(db,'spaces',s,'places',id);

addEventListener('click',async e=>{
 const step=e.target.closest('.steps li');if(step)step.classList.toggle('done');
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.tab){if(d.tab=='pelis'||d.tab=='planes'){S.space='planes';S.pview=d.tab}else S.space=d.tab;S.cat='Todas';form();render();fit();return}
 if(d.k){S[d.k]=d.v;if(d.k=='space'){S.cat='Todas';form()}render();fit()}
 if(d.who){$('#form').who.value=d.who;const m=b.closest('details');m.querySelector('summary').innerHTML=icon(d.who);m.open=false}
 if(d.pick){me=d.pick;$('#lovebtn').hidden=me!='D';setDoc(doc(db,'users',auth.currentUser.uid),{who:me}).catch(fail);$('#first').hidden=true;listen()}
 if(d.edit)edit(d.edit);
 if(b.id=='more'&&$('#links').children.length<5)$('#links').insertAdjacentHTML('beforeend',linkInput());
 if(b.id=='cancel'){if(pin)pin.remove();$('#add').open=false;form()}
 if(d.del)askDelete(d.del);
 if(d.shop)addRecipe(d.shop);
 if(d.relook){const id=d.relook,p=(data.planes||[]).find(x=>x.id==id);if(p)ask(`¿Volver a detectar «${p.n}»? Se reemplazarán su género, estudio y saga.`,'Sí, detectar',()=>detect(p.n,p.type=='Corto'?'Corto':'').then(m=>m?updateDoc(ref(id,'planes'),{type:m.type,genre:m.genre,studio:m.studio,saga:m.saga||'',...(m.yt?{yt:m.yt}:{}),...(m.title?{n:m.title}:{})}):alert('No he encontrado nada con ese título.')).catch(()=>alert('No se ha podido buscar ahora.')))}
 if(d.pdel){const id=d.pdel,p=(data.planes||[]).find(x=>x.id==id);if(p)ask(`¿Quitar «${p.n}»? No se puede deshacer.`,'Sí, quitar',()=>deleteDoc(ref(id,'planes')).catch(fail))}
 if(d.group){const ids=items().filter(x=>(x.from||'Otras cosas')==d.group).map(x=>x.id);ask(`¿Borrar de la compra la lista «${d.group}»? La receta no se borra.`,'Sí, borrar',()=>ids.forEach(id=>deleteDoc(ref(id,'recetas')).catch(fail)))}
 if(b.id=='uncheck')for(const x of items().filter(x=>x.done))updateDoc(ref(x.id,'recetas'),{done:false}).catch(fail);
 if(b.id=='clear'){const ids=items().map(x=>x.id);ask('¿Vaciar toda la lista de la compra?','Sí, vaciar',()=>ids.forEach(id=>deleteDoc(ref(id,'recetas')).catch(fail)))}
 if(b.id=='find'){
  const q=$('#form').n.value.trim();if(!q)return;
  try{
   const [hit]=await(await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q='+encodeURIComponent(q))).json();
   if(!hit)return alert('No lo encuentro. Toca el punto en el mapa.');
   setPin(+hit.lat,+hit.lon);map.setView([+hit.lat,+hit.lon],15);
  }catch{alert('Sin conexión para buscar. Toca el punto en el mapa.')}
 }
});
addEventListener('change',e=>{
 if(e.target.dataset.fk){S[e.target.dataset.fk]=e.target.value;render();return}
 const fl=e.target.dataset.field;
 if(fl){const v=e.target.type=='checkbox'?e.target.checked:e.target.value.trim();if(fl!='n'||v)updateDoc(ref(e.target.dataset.pid,'planes'),{[fl]:fl=='genre'?cap(v):v}).catch(fail)}
 if(e.target.dataset.buy)updateDoc(ref(e.target.dataset.buy,'recetas'),{done:e.target.checked}).catch(fail);const id=e.target.dataset.id;if(id)updateDoc(ref(id),{st:+e.target.value}).catch(fail)});
$('#form').addEventListener('submit',e=>{
 e.preventDefault();
 const f=Object.fromEntries(new FormData(e.target));
 const m=(f.pos||'').match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
 if(f.pos&&!m)return alert('Escribe las coordenadas como 40.41, -3.69');
 delete f.pos;delete f.link;
 const links=new FormData(e.target).getAll('link').map(u=>u.trim()).filter(web).slice(0,5);
 const p={...f,links,link:'',lat:m?+m[1]:null,lon:m?+m[2]:null};
 const old=(data[S.space]||[]).find(x=>x.id==editing);
 // si cambian las coordenadas, la provincia anterior ya no vale
 if(old&&(old.lat!=p.lat||old.lon!=p.lon)&&p.prov==old.prov)p.prov='';
 if(old&&(old.lat!=p.lat||old.lon!=p.lon))Object.assign(p,{city:'',country:'',cc:'',geo:''});
 const twin=(data[S.space]||[]).find(x=>x.id!=editing&&x.kind!='item'&&(similar(x.n,p.n)||near(x,p)));
 if(twin&&(!old||old.n!=p.n)&&!confirm(`Ya existe algo parecido: «${twin.n}» (${twin.c}). ¿Guardar de todas formas?`))return;
 const target=editing?ref(editing):doc(collection(db,'spaces',S.space,'places'));
 if(editing)updateDoc(target,p).catch(fail);
 else setDoc(target,{...p,st:0,t:Date.now()}).catch(fail);
 if(S.space=='recetas'&&!p.img)photo(p.n).then(auto=>updateDoc(target,{auto})).catch(()=>{});
 S.show='todos';S.ccaa=S.prov=S.cont=S.pais='';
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
$('#ccaa').onchange=e=>{S.ccaa=e.target.value;S.prov='';render();fit()};
$('#prov').onchange=e=>{S.prov=e.target.value;render();fit()};
$('#cont').onchange=e=>{S.cont=e.target.value;S.pais='';render();fit()};
$('#pais').onchange=e=>{S.pais=e.target.value;render();fit()};
$('#planform').onsubmit=e=>{
 e.preventDefault();const f=e.target,n=f.n.value.trim();if(!n)return;
 setDoc(newRef('planes'),{kind:'plan',n,when:f.when.value,done:false,who:W(),t:Date.now()}).catch(fail);f.reset();
};
$('#filmform').onsubmit=e=>{
 e.preventDefault();const f=e.target,n=f.n.value.trim();if(!n)return;
 const genre=cap(f.genre.value.trim()),studio=f.studio.value.trim(),typeSel=f.type.value,r=newRef('planes');
 setDoc(r,{kind:'peli',n,genre,studio,type:typeSel,done:false,who:W(),t:Date.now()}).catch(fail);
 // género, estudio, saga o enlace de YouTube automáticos, salvo lo que hayáis puesto vosotros
 detect(n,typeSel).then(m=>{if(!m)return;const u={};if(!typeSel)u.type=m.type;if(!genre)u.genre=m.genre;if(!studio)u.studio=m.studio;if(m.saga)u.saga=m.saga;if(m.yt)u.yt=m.yt;if(m.title)u.n=m.title;return updateDoc(r,u)}).catch(()=>{});
 f.reset();
};
$('#lovebtn').onclick=()=>{$('#lovetext').value=frasesD().map(p=>p.n).join('\n');$('#lovebox').showModal()};
$('#lovesave').onclick=()=>{
 const lines=$('#lovetext').value.split('\n').map(t=>t.trim().slice(0,200)).filter(Boolean).slice(0,60);
 frasesD().forEach(p=>deleteDoc(ref(p.id,'planes')).catch(fail));
 lines.forEach(n=>setDoc(newRef('planes'),{kind:'frase',n,who:'D',t:Date.now()}).catch(fail));
 $('#lovebox').close();
};
$('#lovetest').onclick=()=>{$('#lovebox').close();showHeart(true)};
$('#buy').onsubmit=e=>{e.preventDefault();const n=e.target.item.value.trim();if(n)buy('c_x_'+Date.now(),n,'');e.target.reset()};
$('#export').onclick=()=>{
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(exportData(),null,1)],{type:'application/json'}));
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
  data[s]=snap.docs.map(d=>({id:d.id,...d.data()})).map(p=>p.who=='J'?{...p,who:'D'}:p).filter(p=>SPACES[s].who.includes(p.who));
  render();if(first){first=false;fit()}
 },()=>{denied[s]=true;delete data[s];render()}));
}
$('#login').onclick=()=>signInWithPopup(auth,new GoogleAuthProvider()).catch(e=>$('#msg').textContent='No se pudo entrar: '+e.code);
$('#logout').onclick=()=>signOut(auth);
onAuthStateChanged(auth,async u=>{
 $('#login').hidden=!!u;$('#app').hidden=true;$('#first').hidden=true;
 if(!u){clearTimeout(heartT);stop();$('#msg').textContent='Entra con tu cuenta para ver vuestros sitios.';return}
 $('#msg').textContent='Cargando…';
 let ud=null;try{ud=(await getDoc(doc(db,'users',u.uid))).data()}catch{}
 me=ud?.who||null;loveDay=ud?.loveDay||null;$('#lovebtn').hidden=me!='D';
 if(me){listen();scheduleHeart();return}
 $('#msg').textContent='';$('#first').hidden=false;
 $('#first').querySelectorAll('button').forEach(b=>b.remove());
 $('#first').insertAdjacentHTML('beforeend',['D','A'].map(w=>`<button class="pick" data-pick="${w}">${icon(w)}</button>`).join(''));
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');

