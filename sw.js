// Guarda la web y sus librerías para abrirla sin cobertura. No guarda el fondo del mapa.
const CACHE='planes-v2';
const HOSTS=[location.host,'cdnjs.cloudflare.com','www.gstatic.com','fonts.googleapis.com','fonts.gstatic.com','upload.wikimedia.org'];
const F='https://www.gstatic.com/firebasejs/13.4.0/firebase-';
const L='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.';
const BASE=['./','index.html','app.js','manifest.json','icon-192.png',F+'app.js',F+'auth.js',F+'firestore.js',L+'js',L+'css'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(BASE)))});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!HOSTS.includes(new URL(e.request.url).host))return;
 // Primero la red (para recibir cambios); si no hay, la copia guardada.
 // no-cache: comprueba siempre si hay versión nueva de la web
 const own=new URL(e.request.url).host===location.host;
 e.respondWith((own?fetch(e.request.url,{cache:'no-cache'}):fetch(e.request)).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
