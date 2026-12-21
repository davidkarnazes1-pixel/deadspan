/* Deadspan Gorge — clean-sheet single-screen arcade survival. */
(function(global){
'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
function rnd(n){let f=Math.sin(n*97.173+45.71)*43758.5453;return f-Math.floor(f)}
const weapons=[
 {name:'Carbine',short:'Carbine',color:'#f7d785',rgb:'f7d785',rate:.110,damage:1,pierce:2,fan:0,speed:172},
 {name:'Pulse Rifle',short:'Pulse',color:'#8ef77d',rgb:'8ef77d',rate:.092,damage:1.7,pierce:3,fan:0,speed:175},
 {name:'Twin Repeater',short:'Repeater',color:'#4af4d4',rgb:'4af4d4',rate:.096,damage:2.25,pierce:3,fan:1,speed:175},
 {name:'Arc Blaster',short:'Arc',color:'#bc99ff',rgb:'bc99ff',rate:.081,damage:3.6,pierce:4,fan:0,speed:220},
 {name:'Nova Cannon',short:'Nova',color:'#ffad62',rgb:'ffad62',rate:.092,damage:5.2,pierce:5,fan:1,speed:205}
];
const powerList=[
 {key:'rapid',name:'Rapid fire',desc:'Fire 20% faster with every fighter.',icon:'ϟ'},
 {key:'damage',name:'Heavy rounds',desc:'Deal 30% more damage.',icon:'✧'},
 {key:'armor',name:'Force field',desc:'Gain three protective shields.',icon:'⬡'},
 {key:'recruits',name:'Reinforcements',desc:'Immediately add three fighters.',icon:'✚'},
 {key:'pierce',name:'Piercing rounds',desc:'Each projectile can hit one extra zombie.',icon:'➶'},
 {key:'gates',name:'Recruit bonus',desc:'All future recruit gates grant one extra fighter.',icon:'＋'}
];
class Run{
 constructor(events=()=>{}){this.events=events;this.world=0;this.mode='menu';this.resetStats();this.preview()}
 resetStats(){this.wave=1;this.count=1;this.level=0;this.armor=0;this.rateBoost=1;this.damageBoost=1;this.pierceBoost=0;this.gateBoost=0;this.kills=0;this.x=0;this.target=0;this.guard=0;this.muzzle=0;this.serial=0;this.cacheSerial=0;this.gateSerial=0;this.elapsed=0;this.duration=24;this.zombies=[];this.bullets=[];this.gates=[];this.caches=[];this.debris=[];this.effects=[];this.choices=[];this.nextGate=0;this.nextSpawn=0;this.nextCache=0;this.fireTime=0}
 get gun(){let w=weapons[Math.min(weapons.length-1,this.level)],over=Math.max(0,this.level-weapons.length+1);return {...w,damage:w.damage*(1+over*.09),rate:w.rate/(1+Math.min(10,over)*.012)}}
 preview(){
  this.zombies=[];for(let row=0;row<15;row++)for(let col=0;col<9;col++)this.addEnemy(.18+col*.087+(rnd(row*19+col)-.5)*.030,48+row*3.7,'walker');
  this.addEnemy(.60,93,'giant');this.gates=[];for(let i=0;i<14;i++)this.addGate(11+i*9,1);
  this.caches=[{id:0,x:-.17,z:36,hp:23,maxHp:26,level:1,hit:0,life:20}];this.mode='menu';
 }
 start(){this.resetStats();this.beginWave(1)}
 beginWave(n){
  this.wave=n;this.elapsed=0;this.duration=Math.min(40,23+(n-1)*1.2);this.guard=0;this.muzzle=0;
  this.zombies=[];this.bullets=[];this.gates=[];this.caches=[];this.debris=[];this.effects=[];this.target=this.x=0;this.fireTime=0;
  // An actual, individual horde: the narrow upper deck feeds a close-packed stream into the arena.
  let rows=13+Math.min(9,Math.floor((n-1)*1.2)),cols=10+Math.min(2,Math.floor((n-1)/3));
  for(let row=0;row<rows;row++)for(let j=0;j<cols;j++){
   let x=.13+(j+.5)*(.84/cols)+(rnd(row*47+j*13+n)-.5)*.029;
   this.addEnemy(x,54+row*3.48+rnd(row*37+j)*2.1,(row+j+n)%23===0&&n>1?'runner':'walker');
  }
  this.addEnemy(.61,95,'giant');if(n>=3)this.addEnemy(.27,120,'giant');
  for(let i=0;i<13;i++)this.addGate(11+i*10,i===4?2:undefined);
  this.nextGate=1.02;this.caches=[];this.addCache(45);this.nextCache=9.5;this.nextSpawn=3.5;
  this.mode='play';this.emit('wave',{wave:n});
 }
 addEnemy(x,z,type){
  const id=this.serial++,n=this.wave,giant=type==='giant',runner=type==='runner';
  const hp=giant?Math.round(65+38*Math.pow(n,1.85)*Math.pow(1.42, Math.max(0,n-3))):Math.max(1,Math.round(1+1.6*Math.pow(n-1,2.1)*Math.pow(1.66, Math.max(0,n-3))+(rnd(id*8)<.12?.8:0)));
  const speed=(giant?6.1:runner?12.2:8.85)+Math.min(4.9,(n-1)*.38)+(giant?0:(rnd(id*17)-.5)*.75);
  this.zombies.push({id,x,z,type,hp,maxHp:hp,speed,hit:0,phase:rnd(id)*TAU});
 }
 addGate(z,forced){
  const i=this.gateSerial++,n=this.wave;
  const amount=forced??(i%11===7?3:i%5===4?2:1);
  this.gates.push({id:i,x:-.73,z,amount,hit:false});
 }
 addCache(z){
  const n=this.wave,id=this.cacheSerial++,hp=Math.round(24+this.level*20+Math.pow(n-1,1.35)*13);
  this.caches.push({id,x:-.16,z,hp,maxHp:hp,level:this.level+1,hit:0,life:12});
 }
 spawnPacket(){
  const n=this.wave,id=this.serial,rows=3+Math.min(3,Math.floor(n/3)),cols=9+Math.min(2,Math.floor(n/3));
  for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
   let x=.13+(j+.5)*(.84/cols)+(rnd(id+r*29+j)-.5)*.026;
   this.addEnemy(x,110+r*3.6+rnd(id+j)*1.2,(id+r*cols+j)%18===0?'runner':'walker');
  }
  if((id+n)%3===0||rnd(id*n)>.73)this.addEnemy(.24+rnd(id)*.54,119,'giant');
 }
 emit(type,params={}){this.events(type,params)}
 setTarget(x){this.target=clamp(x,-.91,.91)}
 select(i){
  if(this.mode!=='choose'||!this.choices[i])return;
  const p=this.choices[i];if(p.key==='rapid')this.rateBoost*=1.2;
  if(p.key==='damage')this.damageBoost*=1.3;
  if(p.key==='armor')this.armor=Math.min(9,this.armor+3);
  if(p.key==='recruits')this.count=Math.min(48,this.count+3);
  if(p.key==='pierce')this.pierceBoost=Math.min(6,this.pierceBoost+1);
  if(p.key==='gates')this.gateBoost++;
  this.beginWave(this.wave+1);this.emit('power',{name:p.name});
 }
 get formation(){
  let n=Math.min(48,this.count);
  const columns=Math.min(8,Math.ceil(Math.sqrt(n*1.35))),rows=Math.ceil(n/columns),sx=.086,sz=2.6;
  let center=clamp(this.x,-.96+(columns-1)*sx*.5,.96-(columns-1)*sx*.5),out=[];
  for(let row=0;row<rows;row++){let size=Math.min(columns,n-row*columns);for(let j=0;j<size;j++)out.push({id:row*columns+j,x:center+(j-(size-1)/2)*sx,z:-row*sz,phase:row*.7+j*.56,type:'player'})}
  return out;
 }
 /** Particles exist in world coordinates; visual renderer handles projection, depth and glow. */
 effect(x,z,y,color,size=1,amount=10,kind='spark'){
  for(let i=0;i<amount&&this.effects.length<500;i++){
   const a=Math.random()*TAU,rad=Math.random()*.18+0.06,life=.20+Math.random()*.37;
   this.effects.push({x,z,y,vx:Math.cos(a)*rad*4.0,vz:Math.sin(a)*rad*13,vy:2+Math.random()*5,life,max:life,color,size:size*(.45+Math.random()*.9),kind});
  }
 }
 fire(){
  let w=this.gun,form=this.formation,n=Math.min(form.length,24),nearest=this.zombies.filter(z=>z.z>1&&z.hp>0);
  const cache=this.caches.find(c=>c.hp>0&&c.z>0);
  for(let j=0;j<n;j++){
   const soldier=form[j];let x=soldier.x,z=1;let best=null,bz=160;
   if(cache&&Math.abs(x-cache.x)<.19){best=cache;bz=cache.z}
   for(const e of nearest){if(e.z<bz&&Math.abs(x-e.x)<(e.type==='giant'?.20:.115)){best=e;bz=e.z}}
   let aim=best?best.x:x,delta=(aim-x)/Math.max(10,bz),extras=w.fan?2:1,damage=w.damage*this.damageBoost*(this.count>24?1+(this.count-24)/96:1);
   for(let k=0;k<extras;k++){
    const off=extras===2?(k===0?-.010:.010):0;
    this.bullets.push({x:x+off,z:z,oldZ:z,vx:(delta+off*.11)*w.speed,vz:w.speed,damage:damage*(extras===2?.66:1),pierce:w.pierce+this.pierceBoost,hits:new Set(),life:.86,color:w.color,level:this.level});
   }
  }
  this.muzzle=.08;this.emit('fire',{level:this.level});
 }
 damagePlayer(e){
  if(this.guard>0){e.hp=0;return}
  let damage=e.type==='giant'?Math.min(8,2+Math.floor((this.wave-1)/2)):Math.min(3,1+Math.floor((this.wave-1)/5));
  while(damage>0&&this.armor>0){this.armor--;damage--}
  if(damage>0)this.count=Math.max(0,this.count-damage);
  this.guard=e.type==='giant'?Math.max(.10,.4-(this.wave-1)*.045):Math.max(.035,.17-(this.wave-1)*.018);this.effect(this.x,1,.7,'#ff9773',1.4,18);
  this.emit('hit',{damage,count:this.count});
  if(this.count<=0){const w=this.wave,k=this.kills;this.mode='dead';this.zombies=[];this.bullets=[];this.gates=[];this.caches=[];this.emit('dead',{wave:w,kills:k});this.wave=0;this.level=0;this.armor=0;this.rateBoost=1;this.damageBoost=1;this.pierceBoost=0;this.gateBoost=0}
 }
 update(dt){
  if(this.mode==='pause')return;
  this.world+=dt;
  if(this.mode!=='play')return;
  this.elapsed+=dt;this.guard=Math.max(0,this.guard-dt);this.muzzle=Math.max(0,this.muzzle-dt);
  this.x=mix(this.x,this.target,1-Math.exp(-dt*17));
  const active=this.elapsed<this.duration;
  if(active){
   this.nextSpawn-=dt;if(this.nextSpawn<=0){this.spawnPacket();this.nextSpawn=Math.max(1.9,3.75-(this.wave-1)*.14)}
   this.nextGate-=dt;if(this.nextGate<=0){this.addGate(132);this.nextGate=Math.max(.76,1.02-(this.wave-1)*.018)}
   this.nextCache-=dt;if(this.nextCache<=0){if(this.caches.length===0)this.addCache(67);this.nextCache=6.8}
  }
  // The conveyor continually carries recruit gates down to your squad; gates are collected by position, never by shooting.
  for(let gate of this.gates){
   gate.z-=dt*(11.75+Math.min(3,(this.wave-1)*.22));
   if(!gate.hit&&gate.z<=1.8){
    gate.hit=true;
    if(this.x<-.41){
     const amount=gate.amount+this.gateBoost,gain=Math.min(amount,48-this.count);
     this.count+=gain;const shield=gain<amount&&gate.id%5===0&&this.armor<3;if(shield)this.armor++;
     this.effect(gate.x,0,.8,'#8effd4',1.3,15,'recruit');if(gain||shield)this.emit('recruit',{gain,amount});
    }
   }
  }
  this.gates=this.gates.filter(g=>g.z>-6&&!g.hit);
  for(const c of this.caches){c.z-=dt*(7.1+Math.min(3,(this.wave-1)*.17));c.hit=Math.max(0,c.hit-dt);c.life-=dt}
  this.caches=this.caches.filter(c=>c.z>0&&c.hp>0&&c.life>0);
  this.fireTime-=dt;if(this.fireTime<=0){this.fire();this.fireTime+=Math.max(.040,this.gun.rate/this.rateBoost)}
  const buckets=Array.from({length:32},()=>[]);for(const e of this.zombies){let i=Math.floor(e.z/6)+1;if(i>=0&&i<buckets.length)buckets[i].push(e)}
  for(let b of this.bullets){
   b.oldZ=b.z;b.z+=b.vz*dt;b.x+=b.vx*dt;b.life-=dt;if(b.z>156||Math.abs(b.x)>1.12)b.life=0;if(b.life<=0)continue;
   let found=[];
   for(const c of this.caches)if(c.hp>0&&!b.hits.has(c)&&c.z>=b.oldZ-2.4&&c.z<=b.z+2.4&&Math.abs(c.x-b.x)<.176)found.push(c);
   for(let i=Math.max(0,Math.floor((b.oldZ-1.9)/6)+1),end=Math.min(buckets.length-1,Math.floor((b.z+1.9)/6)+1);i<=end;i++)for(const e of buckets[i]){if(e.hp>0&&!b.hits.has(e)&&e.z>=b.oldZ-1.9&&e.z<=b.z+1.9&&Math.abs(e.x-b.x)<(e.type==='giant'?.16:.058))found.push(e)}
   found.sort((a,b)=>a.z-b.z);
   for(const t of found){
    b.hits.add(t);t.hp-=b.damage;t.hit=.11;
    if('level'in t){
     this.effect(t.x,t.z,1.1,b.color,.8,3);
     if(t.hp<=0){this.level++;this.effect(t.x,t.z,1.2,'#ffdb86',1.7,34,'upgrade');this.emit('weapon',{level:this.level,name:this.gun.name})}
     b.life=0;break;
    }
    this.effect(t.x,t.z,.9,b.color,.62,t.type==='giant'?4:2);
    if(t.hp<=0){this.kills++;this.effect(t.x,t.z,.8,t.type==='giant'?'#fcbe89':b.color,t.type==='giant'?1.7:.75,t.type==='giant'?28:3);if(t.type==='giant')this.emit('giant',{})}
    if(t.type==='giant'||--b.pierce<=0){b.life=0;break}
   }
  }
  this.bullets=this.bullets.filter(b=>b.life>0);this.zombies=this.zombies.filter(e=>e.hp>0);this.caches=this.caches.filter(c=>c.hp>0);
  for(let e of this.zombies){
   e.z-=e.speed*dt;e.hit=Math.max(0,e.hit-dt);
   if(e.z<10){let v=e.type==='giant'?.38:.48;const attract=this.x+Math.sin(e.id*3.5)*.12;e.x=mix(e.x,attract,Math.min(.065,dt*v*(1+(10-e.z)/12)))}
   if((e.z<2.2&&Math.abs(e.x-this.x)<.21+Math.min(.18,this.count*.008))||e.z< -5){e.hp=0;this.damagePlayer(e);if(this.mode==='dead')return}
  }
  this.zombies=this.zombies.filter(e=>e.hp>0);
  for(let p of this.effects){p.life-=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=18*dt}
  this.effects=this.effects.filter(p=>p.life>0);
  if(!active&&this.zombies.length===0){this.mode='choose';this.bullets=[];this.gates=[];this.caches=[];let a=(this.wave*3+1)%powerList.length,b=(a+2+this.wave%3)%powerList.length;if(a===b)b=(a+1)%powerList.length;this.choices=[powerList[a],powerList[b]];this.emit('clear',{wave:this.wave,choices:this.choices})}
 }
}
global.GorgeRun=Run;global.GorgeWeapons=weapons;
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),canvas=$('playfield'),C=canvas.getContext('2d',{alpha:true});
let scene=null;try{if(typeof GorgeRenderer==='function'&&!new URLSearchParams(location.search).has('classic'))scene=new GorgeRenderer($('world'))}catch(e){console.warn('3D renderer unavailable:',e)}
let W=390,H=844,dpr=1,half=164;
function resize(){let r=canvas.getBoundingClientRect();W=r.width;H=r.height;half=W*.45;dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);C.setTransform(dpr,0,0,dpr,0,0);if(scene)scene.resize(W,H)}
window.addEventListener('resize',resize);resize();
const hudCache={},set=(id,v)=>{v=String(v);if(hudCache[id]!==v){hudCache[id]=v;$(id).textContent=v}};
let muted=false;try{muted=localStorage.getItem('gorge-muted')==='yes'}catch{}
let audio=null,lastShot=-1,toastTimer=0,flashTimer=0;
function tone(freq,end,duration,volume,shape='triangle'){if(muted)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type=shape;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration)}catch{}}
function toast(msg,bad=false){$('toast').textContent=msg;$('toast').className='show'+(bad?' bad':'');toastTimer=1.3}
function show({kicker,title,desc,button='',foot='',choices=null,emblem=false,restart=false}){
 $('screen').classList.remove('hidden');$('kicker').textContent=kicker;$('title').textContent=title;$('title').classList.toggle('small',title.length>10);$('desc').textContent=desc;
 $('emblem').classList.toggle('hidden',!emblem);$('mainButton').classList.toggle('hidden',!button);$('mainButton').textContent=button;$('foot').classList.toggle('hidden',!foot);$('foot').textContent=foot;
 $('choices').classList.toggle('hidden',!choices);$('choices').replaceChildren();$('restart').classList.toggle('hidden',!restart);
 if(choices)choices.forEach((p,i)=>{const btn=document.createElement('button');btn.className='choice';btn.innerHTML='<span class="symbol">'+p.icon+'</span><span class="detail"><b>'+p.name+'</b><small>'+p.desc+'</small></span><span class="arrow">›</span>';btn.onclick=()=>run.select(i);$('choices').append(btn)});
}
const run=new Run((type,data)=>{
 if(type==='wave'){$('screen').classList.add('hidden');$('hint').classList.toggle('hidden',data.wave>1);tone(225,490,.14,.045)}
 if(type==='recruit'){toast(data.gain?'+'+data.gain+' FIGHTER'+(data.gain>1?'S':''):'SHIELD +1');tone(520,1040,.16,.045,'sine')}
 if(type==='weapon'){toast(data.name.toUpperCase());tone(350,920,.24,.05)}
 if(type==='power')toast(data.name.toUpperCase());
 if(type==='hit'){flashTimer=.28;$('flash').classList.add('hit');toast(data.damage?'−'+data.damage+' FIGHTER'+(data.damage>1?'S':''):'SHIELD ABSORBED',true);tone(150,65,.14,.052)}
 if(type==='giant'){toast('MUTANT DOWN');tone(420,730,.24,.05)}
 if(type==='fire'&&run.world-lastShot>.085){lastShot=run.world;tone(data.level>=3?210:115,data.level>=3?70:45,.052,.021,data.level>=3?'triangle':'sawtooth')}
 if(type==='clear'){show({kicker:'PICK ONE POWER-UP',title:'WAVE '+data.wave+' CLEARED',desc:'Your squad carries over to the next wave.',choices:data.choices});tone(480,880,.25,.055)}
 if(type==='dead'){show({kicker:'RUN RESET TO ZERO',title:'OVERRUN',desc:'Wave '+data.wave+' · '+data.kills+' zombies eliminated.',button:'START AGAIN',foot:'One fighter. No retained upgrades.'});tone(120,48,.45,.06,'sawtooth')}
});
global.deadspanRun=run;
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'♪̸':'♪';$('sound').setAttribute('aria-label',muted?'Unmute sound':'Mute sound');try{localStorage.setItem('gorge-muted',muted?'yes':'no')}catch{}};
$('sound').textContent=muted?'♪̸':'♪';
function pause(){if(run.mode==='play'){run.mode='pause';show({kicker:'WAVE '+run.wave,title:'PAUSED',desc:'Take your time.',button:'RESUME',restart:true})}else if(run.mode==='pause'){run.mode='play';$('screen').classList.add('hidden')}}
$('pause').onclick=pause;$('mainButton').onclick=()=>{if(run.mode==='pause')pause();else if(run.mode==='menu'||run.mode==='dead')run.start()};$('restart').onclick=()=>run.start();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run.mode==='play')pause()});
let pointer=null,lastX=0,key={};
canvas.addEventListener('pointerdown',e=>{if(run.mode!=='play')return;pointer=e.pointerId;try{canvas.setPointerCapture(pointer)}catch{}lastX=e.clientX;let r=canvas.getBoundingClientRect();run.setTarget((e.clientX-r.left-W/2)/half);$('hint').classList.add('hidden')});
canvas.addEventListener('pointermove',e=>{if(pointer!==e.pointerId||run.mode!=='play')return;run.setTarget(run.target+(e.clientX-lastX)/half*1.02);lastX=e.clientX});
function up(e){if(e.pointerId===pointer)pointer=null}canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','a','d',' ','Escape'].includes(e.key))e.preventDefault();key[e.key]=true;if(!e.repeat&&(e.key===' '||e.key==='Escape')){if(run.mode==='menu'||run.mode==='dead')run.start();else pause()}});
window.addEventListener('keyup',e=>key[e.key]=false);
function hud(){
 set('wave','WAVE '+run.wave);set('squad',run.count);set('weapon',run.gun.short+(run.level>=5?' +'+(run.level-4):''));set('armor',run.armor);
 set('time',run.mode==='dead'?'DEFEATED':run.elapsed>=run.duration?'CLEAR THE SPAN':Math.max(0,Math.ceil(run.duration-run.elapsed))+'s');
 let p=clamp(run.elapsed/run.duration,0,1)*100+'%';if(hudCache.bar!==p){hudCache.bar=p;$('progress').style.width=p}
}
function fallbackProject(x,z,y=0){let q=1/(1+Math.max(-12,z)/85);return{x:W/2+x*half*q,y:H*.775-z*H*.0054-y*W*.043*q,q}}
function P(x,z,y=0){return scene?.vp&&!scene.lost?scene.project(x,z,y):fallbackProject(x,z,y)}
function label(v,x,y,size,color='#fffbed',edge='#16251f'){
 C.font='1000 '+Math.max(8,size)+'px system-ui,-apple-system,sans-serif';C.textAlign='center';C.textBaseline='middle';C.lineJoin='round';C.strokeStyle=edge;C.lineWidth=Math.max(1.5,size*.13);C.strokeText(v,x,y);C.fillStyle=color;C.fillText(v,x,y)
}
function box(x,y,w,h,color,r=0){C.fillStyle=color;if(r){C.beginPath();C.roundRect(x,y,w,h,r);C.fill()}else C.fillRect(x,y,w,h)}
function ellipse(x,y,rx,ry,color){C.fillStyle=color;C.beginPath();C.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);C.fill()}
function path(pts,color){C.beginPath();for(let i=0;i<pts.length;i++)i?C.lineTo(pts[i].x,pts[i].y):C.moveTo(pts[i].x,pts[i].y);C.closePath();C.fillStyle=color;C.fill()}
function classic(){
 let sky=C.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#4f7162');sky.addColorStop(1,'#24483b');C.fillStyle=sky;C.fillRect(0,0,W,H);
 const deck=(a,b,z1,z2)=>{path([P(a,z1),P(b,z1),P(b,z2),P(a,z2)],'#887257');for(let z=z2;z<z1;z+=3){let a0=P(a,z),b0=P(b,z);C.strokeStyle='#5e5141';C.beginPath();C.moveTo(a0.x,a0.y);C.lineTo(b0.x,b0.y);C.stroke()}};
 deck(-1.03,1.03,18,-27);deck(-1.03,-.44,170,18);deck(-.38,.05,170,18);deck(.10,1.03,170,18);
 for(let g of run.gates){let p=P(g.x,g.z,1),w=half*.49*p.q,h=30*p.q;box(p.x-w/2,p.y-h*.6,w,h,'#45b6df',4)}
 for(let o of run.caches){let p=P(o.x,o.z,.9),w=half*.40*p.q;box(p.x-w/2,p.y-20*p.q,w,32*p.q,'#d49a4b',7)}
 for(let e of [...run.zombies].sort((a,b)=>b.z-a.z)){let p=P(e.x,e.z),s=p.q*W/400*(e.type==='giant'?3.4:1);ellipse(p.x,p.y,8*s,4*s,'#223a2a66');ellipse(p.x,p.y-13*s,7*s,10*s,e.type==='giant'?'#927a5b':'#946c53');ellipse(p.x,p.y-24*s,4.6*s,5.1*s,'#b3ba8c')}
 for(let s of run.formation){let p=P(s.x,s.z),k=p.q*W/400;ellipse(p.x,p.y,10*k,5*k,'#79ffe4');ellipse(p.x,p.y-10*k,7*k,11*k,'#4c87a3');ellipse(p.x,p.y-23*k,5*k,6*k,'#a0cdd1')}
}
let renderFrame=0,lastDrawDelta=1/60,lastXRender=0;
function draw(){
 const form=run.formation,scale=W/400,dt=Math.max(.01,Math.min(.14,lastDrawDelta)),motion=Math.abs(run.x-lastXRender)/dt;lastXRender=run.x;
 C.clearRect(0,0,W,H);
 if(scene){
  try{
   if(!scene.render({zombies:run.zombies,gates:run.gates,caches:run.caches,players:form,bullets:run.bullets,weapon:run.gun,level:run.level,world:run.world,motion,muzzle:run.muzzle,armor:run.armor,mode:run.mode},W,H))throw Error('WebGL context lost');
   canvas.dataset.renderer='webgl2';
  }catch(e){console.warn('3D mode unavailable, switching to 2D:',e);scene=null;$('world').style.display='none';$('compat').style.display='block'}
 }
 if(!scene){canvas.dataset.renderer='classic';classic()}
 // Gate values, supply counters and giant health are readable in world-anchored screen space.
 const gates=[...run.gates].sort((a,b)=>b.z-a.z);
 for(const g of gates){if(g.z>146||g.z< -3)continue;let p=P(g.x,g.z,.91),s=p.q*scale;label('+'+(g.amount+run.gateBoost),p.x,p.y,Math.max(11,28*s),'#f3feff','#18475b')}
 for(const t of run.caches){let p=P(t.x,t.z,1.05),s=p.q*scale,q=P(t.x,t.z,2.7);label(String(Math.max(0,Math.ceil(t.hp))),p.x,p.y,34*s,'#fffcdf','#382d21');label(weapons[Math.min(weapons.length-1,t.level)].short.toUpperCase(),q.x,q.y-6*s,11.5*s,'#ffe3a0','#423221');let b=P(t.x,t.z,.08),wid=40*s;box(b.x-wid/2,b.y+2*s,wid,3.5*s,'#233912',2);box(b.x-wid/2,b.y+2*s,wid*clamp(t.hp/t.maxHp,0,1),3.5*s,'#ffcc62',2)}
 for(const e of run.zombies)if(e.type==='giant'){
  let p=P(e.x,e.z,5.8),s=p.q*scale,w=66*s;if(p.y<90||p.y>H)continue;box(p.x-w/2,p.y,w,7*s,'#242522',3);box(p.x-w/2,p.y,w*clamp(e.hp/e.maxHp,0,1),7*s,'#ea603f',3);label(String(Math.ceil(e.hp)),p.x,p.y-10*s,21*s,'#fff8d5','#492c23')
 }
 if(run.mode==='play'||run.mode==='pause'){
  const groups={};for(const b of run.bullets){const p=P(b.x,b.z,.93),q=P(b.x-b.vx*.027,Math.max(-2,b.z-b.vz*.027),.93);const a=groups[b.color]??(groups[b.color]=[]);a.push([p,q])}
  C.lineCap='round';
  for(const [color,a] of Object.entries(groups)){for(let j=0;j<3;j++){C.strokeStyle=j===2?'#fff9da':color;C.globalAlpha=[.16,.76,1][j];C.lineWidth=[8,3.5,1.4][j]*scale;C.beginPath();for(let [p,q] of a){C.moveTo(q.x,q.y);C.lineTo(p.x,p.y)}C.stroke()}}
  C.globalAlpha=1;C.lineCap='butt';
  for(let p of run.effects){let a=P(p.x,p.z,Math.max(0,p.y)),s=scale*a.q*p.size,alpha=clamp(p.life/p.max,0,1);C.globalAlpha=alpha*.24;ellipse(a.x,a.y,5*s,4*s,p.color);C.globalAlpha=alpha;ellipse(a.x,a.y,1.9*s,1.9*s,'#fff6c9')}
  C.globalAlpha=1;
 }
 renderFrame++;
}
let last=performance.now(),acc=0,idleDraw=0;
function frame(now){let delta=clamp((now-last)/1000,0,.14);last=now;lastDrawDelta=delta;if(run.mode==='play'){if(key.ArrowLeft||key.a)run.setTarget(run.target-delta*1.65);if(key.ArrowRight||key.d)run.setTarget(run.target+delta*1.65)}
 acc+=delta;let n=0;while(acc>=1/60&&n++<9){run.update(1/60);acc-=1/60}if(n>=9)acc=0;
 if(toastTimer>0){toastTimer-=delta;if(toastTimer<=0)$('toast').classList.remove('show')}if(flashTimer>0){flashTimer-=delta;if(flashTimer<=0)$('flash').classList.remove('hit')}
 if(run.elapsed>6)$('hint').classList.add('hidden');hud();if(run.mode==='play'||now-idleDraw>125){draw();idleDraw=now}requestAnimationFrame(frame)
}
hud();requestAnimationFrame(frame);
})(typeof window!=='undefined'?window:globalThis);
