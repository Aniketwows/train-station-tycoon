import * as THREE from 'three';
import './style.css';

const app = document.querySelector('#app');
app.innerHTML = `
<div class="shell">
  <header class="topbar">
    <div class="brand"><div class="brand-mark">R</div><div><b>RAILWAY DISTRICT</b><small>STATION OPERATIONS</small></div></div>
    <div class="metrics">
      <div><small>BALANCE</small><b id="money">₹ 125,000</b></div>
      <div><small>DAILY PROFIT</small><b class="positive" id="profit">₹ 4,250</b></div>
      <div><small>PASSENGERS</small><b id="passengers">128</b></div>
      <div><small>STATION RATING</small><b id="rating">92%</b></div>
      <div><small>SIMULATION</small><b id="clock">06:00</b></div>
    </div>
    <button class="icon-btn" id="soundBtn" title="Toggle ambience">♫</button>
  </header>
  <main class="workspace">
    <aside class="sidebar">
      <div class="side-label">OPERATIONS</div>
      <button class="nav active" data-panel="overview">▦ <span>Overview</span></button>
      <button class="nav" data-panel="timetable">◷ <span>Transport plan</span><em id="trainCount">4</em></button>
      <button class="nav" data-panel="platforms">▤ <span>Platforms</span></button>
      <button class="nav" data-panel="staff">♙ <span>Staff</span></button>
      <button class="nav" data-panel="incidents">⚠ <span>Incidents</span><em class="alert-count" id="incidentCount">1</em></button>
      <div class="side-label second">MANAGEMENT</div>
      <button class="nav" data-panel="finance">◈ <span>Finance</span></button>
      <button class="nav" data-panel="upgrades">⬡ <span>Upgrades</span></button>
      <div class="side-bottom"><div class="status-dot"></div><span>All systems operational</span><small>BUILD 0.1.0</small></div>
    </aside>
    <section class="game-area">
      <div class="scene-wrap">
        <div id="scene"></div>
        <div class="scene-top"><div><span class="live-dot"></span> LIVE STATION VIEW <span class="subtle">· CENTRAL TERMINAL</span></div><div class="weather">☀ 24°C &nbsp; CLEAR</div></div>
        <div class="scene-controls"><button id="overviewCam" class="cam active">◫ Overview</button><button id="platformCam" class="cam">▤ Platform</button><button id="trackCam" class="cam">⌁ Track view</button></div>
        <div class="scene-help">DRAG TO ROTATE &nbsp; · &nbsp; SCROLL TO ZOOM &nbsp; · &nbsp; CLICK A TRAIN TO INSPECT</div>
        <div class="toast" id="toast">Welcome to Central Terminal</div>
      </div>
      <div class="bottom-controls">
        <div><small>SIMULATION CONTROL</small><b id="runState">RUNNING</b></div>
        <div class="transport"><button id="pauseBtn">Ⅱ</button><button class="speed selected" data-speed="1">1×</button><button class="speed" data-speed="2">2×</button><button class="speed" data-speed="3">3×</button></div>
        <div class="next-event"><small>NEXT ARRIVAL</small><b id="nextArrival">06:12 · IC 204</b></div>
      </div>
    </section>
    <aside class="inspector" id="inspector">
      <div class="panel-heading"><div><small>STATION CONTROL</small><h2 id="panelTitle">Overview</h2></div><span class="live-pill">LIVE</span></div>
      <div id="panelContent"></div>
    </aside>
  </main>
</div>`;
const $ = id => document.getElementById(id);
const state = {
  running:true, speed:1, minutes:360, money:125000, passengers:128, rating:92,
  trains:[
    {id:'IC 204',name:'Intercity Express',type:'EXPRESS',from:'Jamshedpur',to:'Kolkata',arrival:372,departure:382,platform:2,status:'Approaching',delay:0,passengers:184,capacity:320,progress:0.1,color:0x3f8fbd},
    {id:'RL 118',name:'Regional Link',type:'REGIONAL',from:'Ranchi',to:'Tatanagar',arrival:360,departure:369,platform:1,status:'At platform',delay:0,passengers:96,capacity:180,progress:0.55,color:0xd18a45},
    {id:'LC 052',name:'Local Commuter',type:'LOCAL',from:'Adityapur',to:'Gamharia',arrival:390,departure:398,platform:3,status:'Scheduled',delay:0,passengers:72,capacity:120,progress:0,color:0x65a77a},
    {id:'EX 701',name:'Eastern Mail',type:'EXPRESS',from:'Howrah',to:'Tatanagar',arrival:405,departure:416,platform:2,status:'Scheduled',delay:0,passengers:210,capacity:360,progress:0,color:0x9c78c7}
  ],
  incidents:[{id:1,title:'Platform 3 litter report',severity:'Low',location:'Platform 3',detail:'Cleaning required near the waiting area.',resolved:false,reward:0}],
  selected:null, activePanel:'overview'
};
let scene,camera,renderer,controls,raycaster,mouse,trainMeshes=[],clockDelta=0,toastTimer;
function notify(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600);}
function fmtTime(m){return `${String(Math.floor(m/60)%24).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;}
function init3D(){
 const host=$('scene');scene=new THREE.Scene();scene.background=new THREE.Color(0x9bb3c1);scene.fog=new THREE.Fog(0x9bb3c1,55,130);
 camera=new THREE.PerspectiveCamera(42,host.clientWidth/host.clientHeight,.1,300);camera.position.set(27,25,34);
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(host.clientWidth,host.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xdceeff,0x59604b,2.0));
 const sun=new THREE.DirectionalLight(0xfff0d5,2.4);sun.position.set(-25,35,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
 const mat=(c,r=.8)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(130,100),mat(0x65775f));ground.rotation.x=-Math.PI/2;ground.position.y=-.16;ground.receiveShadow=true;scene.add(ground);
 // station forecourt and platform beds
 const concrete=mat(0x9a9b91), asphalt=mat(0x414b50), roof=mat(0x34434b), glass= new THREE.MeshStandardMaterial({color:0x77a4b2,metalness:.35,roughness:.22});
 function box(w,h,d,x,y,z,m){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o;}
 box(13,.35,8,-3,.1,-15,concrete);box(12,4,5,-3,2.2,-19,glass);box(13,.35,1,-3,4.35,-19,roof);
 for(let x=-8;x<=2;x+=2.5){box(.12,3.8,.12,x,2,-15,roof);}
 // platforms and canopy
 const platformXs=[-7,0,7];
 platformXs.forEach((x,i)=>{
   box(2,.5,43,x,.05,0,concrete);
   box(1.5,.08,42,x,.34,0,mat(0xd6c69a));
   box(2.3,.16,43,x,4.7,0,roof);
   for(let z=-18;z<=18;z+=9){box(.18,4.3,.18,x,2.5,z,roof);}
   // benches
   for(let z=-10;z<=10;z+=10){box(1.1,.25,.4,x,1,z,mat(0x775c45));box(1.1,.7,.12,x,1.35,z-.15,mat(0x775c45));}
   // platform sign
   const sign=box(.9,.55,.08,x,3.8,-17,mat(0x173b40));
 });
 // tracks, sleepers, rails
 const railMat=mat(0x68747a,.3), sleeperMat=mat(0x443d35);
 const trackXs=[-3.5,3.5,10.5];
 trackXs.forEach(x=>{
  box(.12,.16,52,x-.65,.05,0,railMat);box(.12,.16,52,x+.65,.05,0,railMat);
  for(let z=-25;z<=25;z+=1.7)box(1.8,.13,.28,x,-.02,z,sleeperMat);
 });
 // distant trees
 for(let i=0;i<38;i++){let x=(Math.random()-.5)*105,z=-34-Math.random()*35; if(Math.abs(x)<14)continue;let trunk=box(.35,2,.35,x,1,z,mat(0x594735));let crown=new THREE.Mesh(new THREE.ConeGeometry(1.5,4,7),mat(0x416a4c));crown.position.set(x,3.6,z);crown.castShadow=true;scene.add(crown);}
 // entrance road
 box(95,.12,7,0,-.02,29,asphalt);
 // control tower
 box(5,8,5,19,4,-18,mat(0x66747a));box(5.5,.3,5.5,19,8.2,-18,roof);
 // train car builder
 function makeTrain(color){
   const g=new THREE.Group(), body=mat(color,.42), windowMat=new THREE.MeshStandardMaterial({color:0x172d38,metalness:.4,roughness:.18}), wheels=mat(0x20262a);
   const base=new THREE.Mesh(new THREE.BoxGeometry(2.15,1.55,6.2),body);base.position.y=1.35;base.castShadow=true;g.add(base);
   const top=new THREE.Mesh(new THREE.BoxGeometry(1.95,.35,5.4),body);top.position.y=2.25;g.add(top);
   for(let z=-2.35;z<=2.35;z+=.95){const win=new THREE.Mesh(new THREE.BoxGeometry(2.17,.55,.65),windowMat);win.position.set(0,1.72,z);g.add(win);}
   for(let z of [-2,2])for(let x of [-.72,.72]){const wh=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,12),wheels);wh.rotation.z=Math.PI/2;wh.position.set(x,.55,z);g.add(wh);}
   const light=new THREE.Mesh(new THREE.BoxGeometry(.12,.15,.15),mat(0xffe6a1));light.position.set(0,1.1,3.12);g.add(light);
   return g;
 }
 state.trains.forEach((t,i)=>{let g=makeTrain(t.color);g.position.set(trackXs[(t.platform-1)%3],0,18-i*12);scene.add(g);trainMeshes.push(g);});
 // simple orbit controls (native pointer)
 let dragging=false,last={x:0,y:0},spherical=new THREE.Spherical();spherical.setFromVector3(camera.position);let target=new THREE.Vector3(0,0,0);
 renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;last={x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);});
 renderer.domElement.addEventListener('pointerup',()=>dragging=false);
 renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;let dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};spherical.theta-=dx*.006;spherical.phi=Math.max(.25,Math.min(1.35,spherical.phi+dy*.005));camera.position.setFromSpherical(spherical).add(target);camera.lookAt(target);});
 renderer.domElement.addEventListener('wheel',e=>{spherical.radius=Math.max(16,Math.min(75,spherical.radius+e.deltaY*.035));camera.position.setFromSpherical(spherical).add(target);camera.lookAt(target);},{passive:true});
 raycaster=new THREE.Raycaster();mouse=new THREE.Vector2();
 renderer.domElement.addEventListener('click',e=>{const r=renderer.domElement.getBoundingClientRect();mouse.x=((e.clientX-r.left)/r.width)*2-1;mouse.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(mouse,camera);const hits=raycaster.intersectObjects(trainMeshes,true);if(hits.length){let idx=trainMeshes.findIndex(g=>{let p=hits[0].object;while(p&&p.parent!==scene)p=p.parent;return p===g;});if(idx>=0){state.selected=state.trains[idx].id;renderPanel();notify(`${state.selected} selected`);}}});
 function animate(){requestAnimationFrame(animate);renderer.render(scene,camera);}animate();
 new ResizeObserver(()=>{camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);}).observe(host);
 window.setCamera=(kind)=>{if(kind==='overview'){target.set(0,0,0);spherical.radius=43;spherical.phi=.92;spherical.theta=.68;}if(kind==='platform'){target.set(0,0,0);spherical.radius=27;spherical.phi=.72;spherical.theta=.1;}if(kind==='track'){target.set(3,0,5);spherical.radius=23;spherical.phi=.42;spherical.theta=.05;}camera.position.setFromSpherical(spherical).add(target);camera.lookAt(target);};
 window.trainMeshes=trainMeshes;
}
function updateScene(){
 state.trains.forEach((t,i)=>{const g=trainMeshes[i];if(!g)return;let x=[-3.5,3.5,10.5][(t.platform-1)%3];let z;
 if(t.status==='Approaching'){t.progress=Math.min(1,t.progress+.18*state.speed);z=26-t.progress*44;}
 else if(t.status==='At platform'){z=0;}
 else if(t.status==='Departing'){t.progress=Math.min(1,t.progress+.14*state.speed);z=-t.progress*48;}
 else {z=24-i*7;}
 g.position.set(x,0,z);});
}
function renderPanel(){
 const p=state.activePanel, title={overview:'Overview',timetable:'Transport plan',platforms:'Platforms',staff:'Staff',incidents:'Incidents',finance:'Finance',upgrades:'Upgrades'}[p];$('panelTitle').textContent=title;
 const content=$('panelContent');
 if(p==='overview'){
  const arriving=state.trains.filter(t=>t.status==='Approaching').length,at=state.trains.filter(t=>t.status==='At platform').length;
  content.innerHTML=`<div class="welcome-card"><small>GOOD MORNING, MANAGER</small><h3>Central Terminal</h3><p>Your station is running smoothly. Keep trains on time and passengers moving.</p></div>
  <div class="section-title">LIVE OPERATIONS <span>NOW</span></div><div class="stat-grid"><div class="stat-card"><small>ARRIVING</small><b>${arriving}</b><span>Trains inbound</span></div><div class="stat-card"><small>AT PLATFORM</small><b>${at}</b><span>Boarding / dwell</span></div><div class="stat-card"><small>ON TIME</small><b>96%</b><span class="positive">+2.4% today</span></div><div class="stat-card"><small>PLATFORM USE</small><b>2 / 3</b><span>Active platforms</span></div></div>
  <div class="section-title">UPCOMING SERVICES <button class="text-btn" data-goto="timetable">VIEW ALL →</button></div>${state.trains.slice().sort((a,b)=>a.arrival-b.arrival).slice(0,3).map(trainRow).join('')}
  <div class="section-title">STATION HEALTH</div><div class="health-row"><span>Passenger satisfaction</span><b>${state.rating}%</b></div><div class="progress"><i style="width:${state.rating}%"></i></div><div class="health-row"><span>Infrastructure condition</span><b>87%</b></div><div class="progress"><i style="width:87%"></i></div>`;
 } else if(p==='timetable'){
  content.innerHTML=`<div class="section-title">SERVICE TIMETABLE <span>${state.trains.length} SERVICES</span></div><p class="muted">Select a service to inspect it, then change its platform assignment.</p>${state.trains.map(t=>`<div class="train-row ${state.selected===t.id?'chosen':''}" data-train="${t.id}"><div class="train-code">${t.id}</div><div class="train-info"><b>${t.name}</b><small>${t.from} → ${t.to}</small></div><div class="train-time"><b>${fmtTime(t.arrival)}</b><small>${t.status}</small></div><span class="platform-chip">P${t.platform}</span></div>`).join('')}
  ${state.selected?trainDetail(state.trains.find(t=>t.id===state.selected)):''}`;
 } else if(p==='platforms'){
  content.innerHTML=`<div class="section-title">PLATFORM STATUS <span>3 TRACKS</span></div>${[1,2,3].map(n=>{let t=state.trains.find(t=>t.platform===n&&['At platform','Approaching'].includes(t.status));return `<div class="platform-card"><div class="platform-head"><b>Platform ${n}</b><span class="${t?'occupied':'available'}">${t?'IN USE':'AVAILABLE'}</span></div><div class="platform-detail">${t?`${t.id} · ${t.name}`:'No train assigned'}</div><small>${t?`${t.passengers} passengers · ${t.status}`:'Ready for assignment'}</small><div class="platform-actions"><button class="small-btn" data-assign="${n}">Assign next train</button></div></div>`}).join('')}`;
 } else if(p==='staff'){
  content.innerHTML=`<div class="section-title">YOUR TEAM <span>6 EMPLOYEES</span></div>${[['Aarav Mehta','Station Manager','On duty'],['Priya Singh','Traffic Controller','On duty'],['Rahul Das','Platform Assistant','On duty'],['Mina Kumari','Cleaning Staff','On duty'],['S. Verma','Security Officer','On patrol'],['Rohit Kumar','Maintenance','Available']].map((x,i)=>`<div class="staff-row"><div class="avatar">${x[0].split(' ').map(a=>a[0]).join('')}</div><div><b>${x[0]}</b><small>${x[1]}</small></div><span class="staff-status">${x[2]}</span></div>`).join('')}<button class="wide-btn" id="hireBtn">＋ Hire employee · ₹8,000</button>`;
 } else if(p==='incidents'){
  content.innerHTML=`<div class="section-title">ACTIVE INCIDENTS <span>${state.incidents.filter(x=>!x.resolved).length} OPEN</span></div>${state.incidents.filter(x=>!x.resolved).length?state.incidents.filter(x=>!x.resolved).map(x=>`<div class="incident-card"><div class="incident-top"><span class="severity">${x.severity} PRIORITY</span><small>${x.location}</small></div><b>${x.title}</b><p>${x.detail}</p><button class="wide-btn" data-resolve="${x.id}">Dispatch cleaning team · Resolve</button></div>`).join(''):'<div class="empty-state">✓<b>No active incidents</b><p>Your station is clear.</p></div>'}`;
 } else if(p==='finance'){
  content.innerHTML=`<div class="finance-hero"><small>AVAILABLE BALANCE</small><b>₹ ${state.money.toLocaleString('en-IN')}</b><span class="positive">↑ 8.2% this week</span></div><div class="section-title">TODAY'S FINANCIALS</div><div class="finance-line"><span>Ticket revenue</span><b>₹ 12,450</b></div><div class="finance-line"><span>Station services</span><b>₹ 2,800</b></div><div class="finance-line"><span>Staff salaries</span><b class="negative">− ₹ 6,000</b></div><div class="finance-line"><span>Maintenance</span><b class="negative">− ₹ 1,750</b></div><div class="finance-line total"><span>Net operating profit</span><b class="positive">₹ 7,500</b></div><div class="section-title">WEEKLY PERFORMANCE</div><div class="bars">${[35,55,43,68,51,80,65].map((h,i)=>`<i style="height:${h}%"><span>${['M','T','W','T','F','S','S'][i]}</span></i>`).join('')}</div>`;
 } else {
  content.innerHTML=`<div class="section-title">STATION UPGRADES <span>3 AVAILABLE</span></div>${[['Platform shelters','Improve passenger comfort and weather protection.','₹ 18,000','+5% satisfaction'],['Signal control v2','Reduce route clearance time.','₹ 32,000','Faster train turnaround'],['Ticket hall expansion','Increase passenger handling capacity.','₹ 25,000','+80 capacity']].map((x,i)=>`<div class="upgrade-card"><div class="upgrade-icon">${['⌂','⚑','▦'][i]}</div><b>${x[0]}</b><p>${x[1]}</p><div><small>${x[3]}</small><button class="small-btn" data-upgrade="${i}">${x[2]} · BUY</button></div></div>`).join('')}`;
 }
 content.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>switchPanel(b.dataset.goto));
 content.querySelectorAll('[data-train]').forEach(el=>el.onclick=()=>{state.selected=el.dataset.train;renderPanel();});
 content.querySelectorAll('[data-assign]').forEach(el=>el.onclick=()=>assignNext(+el.dataset.assign));
 content.querySelectorAll('[data-resolve]').forEach(el=>el.onclick=()=>resolveIncident(+el.dataset.resolve));
 content.querySelectorAll('[data-upgrade]').forEach(el=>el.onclick=()=>buyUpgrade(+el.dataset.upgrade));
 const hire=$('hireBtn');if(hire)hire.onclick=()=>{if(state.money<8000)return notify('Not enough funds');state.money-=8000;notify('New employee hired and assigned to operations');updateHUD();};
}
function trainRow(t){return `<div class="mini-train"><span class="train-dot ${t.status==='At platform'?'green':''}"></span><div><b>${t.id} · ${t.name}</b><small>${t.from} → ${t.to}</small></div><strong>${fmtTime(t.arrival)}</strong><span class="platform-chip">P${t.platform}</span></div>`;}
function trainDetail(t){if(!t)return '';return `<div class="detail-card"><div class="section-title">SELECTED SERVICE</div><h3>${t.id} · ${t.name}</h3><p class="muted">${t.from} → ${t.to}</p><div class="detail-grid"><div><small>ARRIVAL</small><b>${fmtTime(t.arrival)}</b></div><div><small>DEPARTURE</small><b>${fmtTime(t.departure)}</b></div><div><small>PASSENGERS</small><b>${t.passengers}/${t.capacity}</b></div><div><small>STATUS</small><b>${t.status}</b></div></div><label class="field-label">ASSIGN PLATFORM</label><select id="platformSelect">${[1,2,3].map(n=>`<option value="${n}" ${n===t.platform?'selected':''}>Platform ${n}</option>`).join('')}</select><button class="wide-btn" id="savePlatform">Save assignment</button><button class="wide-btn secondary" id="holdTrain">Hold train</button></div>`;}
function assignNext(platform){let t=state.trains.find(x=>x.status==='Scheduled');if(!t)return notify('No unassigned scheduled services');let conflict=state.trains.find(x=>x.id!==t.id&&x.platform===platform&&['At platform','Approaching'].includes(x.status));if(conflict)return notify(`Conflict: ${conflict.id} is using Platform ${platform}`);t.platform=platform;t.status='Approaching';t.progress=0;notify(`${t.id} assigned to Platform ${platform}`);renderPanel();}
function resolveIncident(id){let x=state.incidents.find(x=>x.id===id);if(x){x.resolved=true;state.rating=Math.min(100,state.rating+1);state.money+=500;notify('Incident resolved · +₹500');updateHUD();renderPanel();}}
function buyUpgrade(i){const costs=[18000,32000,25000],names=['Platform shelters','Signal control v2','Ticket hall expansion'];if(state.money<costs[i])return notify('Insufficient funds');state.money-=costs[i];notify(`${names[i]} upgraded successfully`);updateHUD();renderPanel();}
function updateHUD(){$('money').textContent='₹ '+state.money.toLocaleString('en-IN');$('passengers').textContent=state.passengers;$('rating').textContent=state.rating+'%';$('clock').textContent=fmtTime(state.minutes);$('incidentCount').textContent=state.incidents.filter(x=>!x.resolved).length;}
function switchPanel(p){state.activePanel=p;document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.panel===p));renderPanel();}
function tick(){
 if(!state.running)return;
 state.minutes+=state.speed/3;
 if(state.minutes>=1440)state.minutes=360;
 state.trains.forEach(t=>{
  if(t.status==='Approaching'&&t.progress>=.98){t.status='At platform';t.progress=1;notify(`${t.id} arrived at Platform ${t.platform}`);}
  if(t.status==='At platform'&&state.minutes>=t.departure){t.status='Departing';t.progress=0;notify(`${t.id} departing Platform ${t.platform}`);}
  if(t.status==='Departing'&&t.progress>=.98){t.status='Completed';state.money+=Math.round(t.passengers*28);state.passengers=Math.max(0,state.passengers-t.passengers);notify(`${t.id} departed · ticket revenue received`);}
  if(t.status==='Scheduled'&&state.minutes>=t.arrival-2){t.status='Approaching';t.progress=0;}
 });
 if(Math.floor(state.minutes)%5===0){state.passengers=Math.min(480,state.passengers+1);state.money+=8;}
 updateHUD();updateScene();
 const next=state.trains.filter(t=>t.status==='Scheduled'||t.status==='Approaching').sort((a,b)=>a.arrival-b.arrival)[0];$('nextArrival').textContent=next?`${fmtTime(next.arrival)} · ${next.id}`:'No upcoming services';
}
document.querySelectorAll('.nav').forEach(n=>n.onclick=()=>switchPanel(n.dataset.panel));
$('pauseBtn').onclick=()=>{state.running=!state.running;$('pauseBtn').textContent=state.running?'Ⅱ':'▶';$('runState').textContent=state.running?'RUNNING':'PAUSED';notify(state.running?'Simulation resumed':'Simulation paused');};
document.querySelectorAll('.speed').forEach(b=>b.onclick=()=>{state.speed=+b.dataset.speed;document.querySelectorAll('.speed').forEach(x=>x.classList.toggle('selected',x===b));});
$('overviewCam').onclick=()=>{window.setCamera('overview');setCam('overviewCam')};$('platformCam').onclick=()=>{window.setCamera('platform');setCam('platformCam')};$('trackCam').onclick=()=>{window.setCamera('track');setCam('trackCam')};
function setCam(id){document.querySelectorAll('.cam').forEach(b=>b.classList.toggle('active',b.id===id));}
$('soundBtn').onclick=()=>notify('Ambient audio is not included in this prototype.');
$('panelContent').addEventListener('click',e=>{if(e.target.id==='savePlatform'){let t=state.trains.find(t=>t.id===state.selected),n=+$('platformSelect').value;let c=state.trains.find(x=>x.id!==t.id&&x.platform===n&&['At platform','Approaching'].includes(x.status));if(c)return notify(`Platform conflict with ${c.id}`);t.platform=n;notify('Platform assignment saved');renderPanel();}if(e.target.id==='holdTrain'){let t=state.trains.find(t=>t.id===state.selected);t.status='Held';notify(`${t.id} held by traffic control`);renderPanel();}});
init3D();renderPanel();updateHUD();setInterval(tick,1000);
