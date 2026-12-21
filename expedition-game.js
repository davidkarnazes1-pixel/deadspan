/* Deadspan Expedition — strategic bridge survival, original concept and models. */
(function(global){
'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
function rnd(n){let f=Math.sin(n*97.173+45.71)*43758.5453;return f-Math.floor(f)}
const terrainNames=['Fernwood Crossing','Redstone Ravine','Cypress Marsh','Frostpine Pass','Sunfall Cliffs','Harbor Ruins','Amberwood Valley','Stormwater Gorge'];
const challenges=[
 {name:'The first crossing',rows:12,cols:10,interval:5.0,size:2,pattern:'column'},
 {name:'The running dead',rows:10,cols:9,interval:4.4,size:2,pattern:'rush'},
 {name:'The iron horde',rows:10,cols:10,interval:4.4,size:3,pattern:'armor'},
 {name:'Pincer attack',rows:11,cols:10,interval:4.0,size:2,pattern:'split'},
 {name:'Mutant stampede',rows:10,cols:10,interval:4.0,size:3,pattern:'giants'},
 {name:'Swarm tide',rows:13,cols:10,interval:3.7,size:3,pattern:'swarm'},
 {name:'Break the ranks',rows:11,cols:11,interval:3.8,size:3,pattern:'armor'},
 {name:'The gauntlet',rows:12,cols:11,interval:3.5,size:3,pattern:'split'}
];
const tierColors=['#56b5ec','#ed554b','#f5ce3e','#b07bf9','#5de0a1','#ff9049','#e8edf8','#2cddf5'];
const rankName=t=>['Blue','Red','Yellow','Violet','Emerald','Orange','Silver','Cyan'][t%8]+(t>=8?' '+(Math.floor(t/8)+1):'');
const rankColor=t=>tierColors[t%8];
const weapons=[
 {name:'Carbine',short:'Carbine',color:'#ffe2a1',rgb:'ffe2a1',rate:.143,damage:1,pierce:1,speed:177},
 {name:'Pulse Rifle',short:'Pulse',color:'#79f869',rgb:'79f869',rate:.119,damage:1.52,pierce:2,speed:188},
 {name:'Twin Repeater',short:'Repeater',color:'#52f5f3',rgb:'52f5f3',rate:.090,damage:1.85,pierce:2,speed:195},
 {name:'Arc Blaster',short:'Arc',color:'#bc8fff',rgb:'bc8fff',rate:.106,damage:3.05,pierce:3,speed:215},
 {name:'Nova Cannon',short:'Nova',color:'#ff9c3e',rgb:'ff9c3e',rate:.11,damage:4.35,pierce:4,speed:222}
];
const powerList=[
 {key:'rapid',name:'Rapid fire',desc:'Fire 15% faster.',icon:'ϟ'},
 {key:'damage',name:'Heavy rounds',desc:'Deal 20% more damage.',icon:'✧'},
 {key:'armor',name:'Force field',desc:'Gain four protective shields.',icon:'⬡'},
 {key:'recruits',name:'Reinforcements',desc:'Recruit or promote 5 fighters.',icon:'✚'},
 {key:'pierce',name:'Piercing rounds',desc:'Projectiles penetrate one additional enemy.',icon:'➶'},
 {key:'bombs',name:'Grenade supply',desc:'Add 2 horde-clearing bombs.',icon:'◉'}
];
class Run{
 constructor(events=()=>{}){this.events=events;this.world=0;this.mode='menu';this.resetStats();this.preview()}
 resetStats(){this.wave=1;this.tiers=[0];this.level=0;this.armor=0;this.bombs=0;this.rateBoost=1;this.damageBoost=1;this.pierceBoost=0;this.kills=0;this.waveKills=0;this.x=0;this.target=0;this.guard=0;this.muzzle=0;this.serial=0;this.cacheSerial=0;this.gateSerial=0;this.elapsed=0;this.duration=24;this.zombies=[];this.bullets=[];this.gates=[];this.caches=[];this.pickups=[];this.grenades=[];this.blasts=[];this.effects=[];this.choices=[];this.nextGate=0;this.nextSpawn=0;this.nextCache=0;this.fireTime=0;this.marchElapsed=0;this.marchDuration=4.8;this.bombCooldown=0;this.packet=0}
 get count(){return this.tiers.length}
 get strength(){return this.tiers.reduce((a,t)=>a+t+1,0)}
 get ranks(){const map={};for(const t of this.tiers)map[t]=(map[t]||0)+1;return Object.entries(map).map(([t,count])=>({tier:+t,count,color:rankColor(+t),name:rankName(+t),mult:+t+1})).sort((a,b)=>a.tier-b.tier)}
 get gun(){let w=weapons[Math.min(weapons.length-1,this.level)],over=Math.max(0,this.level-weapons.length+1);return {...w,damage:w.damage*(1+over*.035),rate:w.rate/(1+Math.min(12,over)*.01)}}
 get challenge(){return challenges[(this.wave-1+challenges.length)%challenges.length]}
 get landscape(){return (Math.max(1,this.wave)-1+(this.mode==='march'&&this.marchElapsed>=2.4||this.mode==='choose'?1:0))%terrainNames.length}
 get location(){return terrainNames[this.landscape]}
 get travel(){return this.mode==='march'?Math.max(0,(this.marchElapsed%2.4)*20):0}
 recruit(amount){
   let added=0,promoted=0,maxTier=0;
   for(let i=0;i<amount;i++){
    if(this.count<48){this.tiers.push(0);added++}
    else {let weakest=0;for(let j=1;j<this.tiers.length;j++)if(this.tiers[j]<this.tiers[weakest])weakest=j;
     maxTier=Math.max(maxTier,++this.tiers[weakest]);promoted++}
   }
   this.tiers.sort((a,b)=>b-a);
   if(added||promoted)this.emit('recruit',{gain:added,promoted,tier:maxTier});
   return {added,promoted,maxTier};
 }
 lose(amount){const n=Math.min(amount,this.count);this.tiers.splice(this.count-n,n);return n}
 preview(){
  this.zombies=[];for(let row=0;row<13;row++)for(let col=0;col<10;col++)this.addEnemy(.14+(col+.5)*.084+(rnd(row*19+col)-.5)*.015,47+row*2.9,'walker');
  this.addEnemy(.63,83,'giant');this.gates=[];for(let i=0;i<14;i++)this.addGate(9+i*9,i===4?-1:i===8?-5:i===6?2:i===10?0:1);
  this.caches=[{id:0,x:-.17,z:37,hp:18,maxHp:18,level:1,hit:0,life:20}];this.mode='menu';
 }
 start(){this.resetStats();this.beginWave(1)}
 beginWave(n){
  this.wave=n;this.elapsed=0;this.duration=Math.min(37,25+(n-1)*1.05);this.waveKills=0;this.guard=0;this.muzzle=0;this.marchElapsed=0;this.packet=0;
  this.zombies=[];this.bullets=[];this.gates=[];this.caches=[];this.pickups=[];this.grenades=[];this.blasts=[];this.effects=[];this.target=this.x=0;this.fireTime=0;this.gateSerial=0;
  const ch=this.challenge,rows=ch.rows+Math.min(3,Math.floor((n-1)/5)),cols=ch.cols;
  for(let row=0;row<rows;row++)for(let j=0;j<cols;j++){
   let x=.13+(j+.5)*(.86/cols)+(rnd(row*47+j*13+n)-.5)*.016;
   this.addEnemy(x,(n===1?55:ch.pattern==='rush'?39:ch.pattern==='split'?45:48)+row*(n===1?2.82:3.15)+rnd(row*37+j)*1.1,this.enemyType(ch,row*cols+j));
  }
  this.addEnemy(.64,95,'giant');if(ch.pattern==='rush')for(let j=0;j<7;j++)this.addEnemy(.19+j*.108,32+(j%3)*4,'runner');if(ch.pattern==='giants'||n>=4)this.addEnemy(.29,ch.pattern==='giants'?60:116,'giant');if(ch.pattern==='giants')this.addEnemy(.87,78,'giant');
  for(let i=0;i<13;i++)this.addGate(9+i*10);
  this.nextGate=1.1;this.addCache(42);this.nextCache=3.9;this.nextSpawn=5.0;this.nextBomb=n===1?10:n%3===0?this.duration+10:6.4+(n%3)*2.6;
  this.mode='play';this.emit('wave',{wave:n,place:terrainNames[(n-1)%terrainNames.length],challenge:ch.name});
 }
 enemyType(ch,id){
   if(this.wave===1)return id%31===19?'runner':'walker';
   const r=rnd(id*3+this.wave*11);
   if(ch.pattern==='rush'&&r<.23)return 'runner';
   if((ch.pattern==='armor'||this.wave>=5)&&r<(ch.pattern==='armor'?.22:.10))return 'armored';
   if(r<.10)return 'runner';return 'walker';
 }
 addEnemy(x,z,type){
  const id=this.serial++,n=this.wave,giant=type==='giant',runner=type==='runner',armored=type==='armored';
  const toughness=1+2.3*Math.pow(n-1,1.93)*(n<=3?1:3.3*Math.pow(1.49,n-4));
  const hp=giant?Math.round(56+34*Math.pow(n,1.75)*Math.pow(1.48,Math.max(0,n-3))*(n>=3?1.28:1)):Math.max(1,Math.round(toughness*(armored?3.0:runner?.72:1)));
  const speed=(giant?5.9:runner?11.6:armored?7.2:8.3)+Math.min(3.0,(n-1)*.22)+(giant?0:(rnd(id*17)-.5)*.62);
  this.zombies.push({id,x,z,type,hp,maxHp:hp,speed,hit:0,phase:rnd(id)*TAU,split:this.challenge.pattern==='split'&&id%5===0});
 }
 addGate(z,forced){
  const i=this.gateSerial++,n=this.wave;
  const early=[1,1,2,1,-1,0,1,2,-1,0,3,1,-5,0,1,1,-1,2,0,-5,2,1,0];
  const harder=[1,2,-1,0,1,-5,3,0,1,-1,2,-5,0,2,1,-1,0,3,-5,1,0,1,-1];
  const amount=forced??(n===1?early[i%early.length]:harder[(i+(n-2)%6)%harder.length]);
  if(!amount)return;
  this.gates.push({id:i,x:-.73,z,amount,hit:false});
 }
 addCache(z){
  const n=this.wave,id=this.cacheSerial++,hp=Math.round(18+this.level*29+Math.pow(n-1,1.35)*13+(this.level>0?this.strength*4.5:0));
  this.caches.push({id,x:-.16,z,hp,maxHp:hp,level:this.level+1,hit:0,life:20});
 }
 spawnPacket(){
  const n=this.wave,ch=this.challenge,id=this.serial,rows=ch.size+Math.min(2,Math.floor((n-1)/5)),cols=ch.cols;
  for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
   const compressed=ch.pattern==='split'?(this.packet%2===0?[.13,.56]:[.56,.98]):[.13,.98];
   let x=compressed[0]+(j+.5)*(compressed[1]-compressed[0])/cols+(rnd(id+r*29+j)-.5)*.015;
   this.addEnemy(x,91+r*3.7+rnd(id+j)*1.2,this.enemyType(ch,id+r*cols+j));
  }
  if(ch.pattern==='giants'||(n>=3&&this.packet%2===0))this.addEnemy(.24+rnd(id)*.55,102,'giant');
  this.packet++;
 }
 emit(type,params={}){this.events(type,params)}
 setTarget(x){this.target=clamp(x,-.91,.91)}
 select(i){
  if(this.mode!=='choose'||!this.choices[i])return;
  const p=this.choices[i];if(p.key==='rapid')this.rateBoost*=1.15;
  if(p.key==='damage')this.damageBoost*=1.20;
  if(p.key==='armor')this.armor+=4;
  if(p.key==='recruits')this.recruit(5);
  if(p.key==='pierce')this.pierceBoost=Math.min(4,this.pierceBoost+1);
  if(p.key==='bombs')this.bombs+=2;
  this.beginWave(this.wave+1);this.emit('power',{name:p.name});
 }
 get formation(){
  const n=this.count,cols=Math.max(1,Math.min(this.mode==='march'?7:4,Math.ceil(Math.sqrt(n*(this.mode==='march'?1.12:.75))))),sx=.073,sz=1.48,center=clamp(this.x,-.94+(cols-1)*sx*.5,.94-(cols-1)*sx*.5),out=[];
  // Four files maximum. New ranks occupy the front, but the actual damage is summed by file.
  for(let i=0;i<n;i++){const row=Math.floor(i/cols),col=i%cols,size=Math.min(cols,n-row*cols);
   out.push({id:i,x:center+(col-(size-1)/2)*sx,z:-row*sz+this.travel,phase:row*.8+col*.66,tier:this.tiers[i],type:'player',file:col})}
  return out;
 }
 effect(x,z,y,color,size=1,amount=10,kind='spark'){
  for(let i=0;i<amount&&this.effects.length<460;i++){
   const a=Math.random()*TAU,rad=Math.random()*.18+0.06,life=.20+Math.random()*.37;
   this.effects.push({x,z,y,vx:Math.cos(a)*rad*4.0,vz:Math.sin(a)*rad*13,vy:2+Math.random()*5,life,max:life,color,size:size*(.45+Math.random()*.9),kind});
  }
 }
 fire(){
  let w=this.gun,form=this.formation,cols=Math.min(4,Math.ceil(Math.sqrt(this.count*.75))),lines=new Map();
  const center=clamp(this.x,-.94+(cols-1)*.073*.5,.94-(cols-1)*.073*.5);
  // A lane's projectiles are strictly parallel. Their damage is the sum of fighter ranks in that lane.
  for(const s of form){const x=center+(s.file-(cols-1)/2)*.073;let l=lines.get(s.file)||{x,damage:0};l.damage+=s.tier+1;lines.set(s.file,l)}
  for(let l of lines.values())this.bullets.push({x:l.x,z:1,oldZ:1,vx:0,vz:w.speed,damage:l.damage*w.damage*this.damageBoost,pierce:w.pierce+this.pierceBoost,hits:new Set(),life:.47,color:w.color});
  this.muzzle=.08;this.emit('fire',{level:this.level});
 }
 useBomb(){
  if(this.mode!=='play'||this.bombs<1||this.bombCooldown>0||!this.zombies.length)return false;
  const candidates=this.zombies.filter(e=>e.z>4&&e.z<73);if(!candidates.length)return false;
  // Aim at the densest nearby group, preferring immediate threats.
  let best=candidates[0],score=-Infinity;
  for(let i=0;i<candidates.length;i+=Math.max(1,Math.floor(candidates.length/70))){
   const a=candidates[i];let s=0;
   for(const b of candidates){if(Math.abs(a.x-b.x)<.27&&Math.abs(a.z-b.z)<15)s+=b.type==='giant'?3:1}
   s-=a.z*.19+Math.abs(a.x-this.x)*4;if(s>score){score=s;best=a}
  }
  this.bombs--;this.bombCooldown=1.1;
  this.grenades.push({x:this.x,z:1,tx:best.x,tz:Math.max(5,best.z-best.speed*.56),t:0,duration:.56});
  this.emit('bombThrow',{});return true;
 }
 explode(x,z){
  this.blasts.push({x,z,life:.65,max:.65});this.effect(x,z,1.1,'#ffb840',2.6,75,'explosion');
  for(let e of this.zombies){let d=Math.hypot((e.x-x)/.34,(e.z-z)/19);if(d>1)continue;
   let amount=e.maxHp*(e.type==='giant'?(.52-.16*d):(1.25-.10*d));
   e.hp-=amount;e.hit=.24;if(e.hp<=0){this.kills++;this.waveKills++}
  }
  this.emit('blast',{})
 }
 defeat(){
  const w=this.wave,k=this.kills;this.mode='dead';this.tiers=[];this.zombies=[];this.bullets=[];this.gates=[];this.caches=[];this.pickups=[];this.grenades=[];this.blasts=[];this.emit('dead',{wave:w,kills:k});this.wave=0;this.level=0;this.armor=0;this.bombs=0;this.rateBoost=1;this.damageBoost=1;this.pierceBoost=0;
 }
 damagePlayer(e){
  if(this.guard>0)return;
  let damage=e.type==='giant'?Math.min(7,2+Math.floor((this.wave-1)/3)):e.type==='armored'?2:1;
  while(damage>0&&this.armor>0){this.armor--;damage--}
  let lost=this.lose(damage);
  this.guard=e.type==='giant'?Math.max(.12,.51-(this.wave-1)*.024):Math.max(.045,.21-(this.wave-1)*.017);
  this.effect(this.x,1,.7,'#ff8d70',1.4,18);this.emit('hit',{damage:lost,count:this.count});if(!this.count)this.defeat();
 }
 finishWave(){
  this.mode='march';this.marchElapsed=0;this.zombies=[];this.bullets=[];this.gates=[];this.caches=[];this.pickups=[];this.grenades=[];this.blasts=[];this.effects=[];this.target=0;this.muzzle=0;
  this.emit('march',{wave:this.wave,kills:this.waveKills,from:terrainNames[(this.wave-1)%terrainNames.length],to:terrainNames[this.wave%terrainNames.length]});
 }
 update(dt){
  if(this.mode==='pause')return;
  this.world+=dt;
  if(this.mode==='march'){
   this.marchElapsed+=dt;this.x=mix(this.x,0,1-Math.exp(-dt*3));
   if(this.marchElapsed>=this.marchDuration){
    this.mode='choose';let a=(this.wave*5+1)%powerList.length,b=(a+2+this.wave%3)%powerList.length;if(a===b)b=(a+1)%powerList.length;this.choices=[powerList[a],powerList[b]];this.emit('clear',{wave:this.wave,choices:this.choices});
   }return
  }
  if(this.mode!=='play')return;
  this.elapsed+=dt;this.guard=Math.max(0,this.guard-dt);this.muzzle=Math.max(0,this.muzzle-dt);this.bombCooldown=Math.max(0,this.bombCooldown-dt);
  this.x=mix(this.x,this.target,1-Math.exp(-dt*18));
  const active=this.elapsed<this.duration;
  if(active){
   this.nextSpawn-=dt;if(this.nextSpawn<=0){this.spawnPacket();this.nextSpawn=Math.max(2.65,this.challenge.interval-Math.max(0,this.wave-2)*.10)}
   this.nextGate-=dt;if(this.nextGate<=0){this.addGate(132);this.nextGate=Math.max(.83,1.09-(this.wave-1)*.014)}
   this.nextCache-=dt;
   // A weapon is always coming while the recruit conveyor is active. Do not allow weapon farming after the assault.
   if(!this.caches.length){this.addCache(105);this.nextCache=4.4}
   this.nextBomb-=dt;if(this.nextBomb<=0){this.pickups.push({x:-.16,z:63,id:this.serial++});this.nextBomb=17+(this.wave%4)*3}
  }
  for(let gate of this.gates){
   gate.z-=dt*(10.9+Math.min(2.2,(this.wave-1)*.16));
   if(!gate.hit&&gate.z<=1.8){gate.hit=true;
    if(this.x<-.46){
     if(gate.amount>0){if(active||this.zombies.length>0){const res=this.recruit(gate.amount);this.effect(gate.x,0,.85,res.promoted?rankColor(res.maxTier):'#7efbd7',res.promoted?1.8:1.3,res.promoted?30:15,'recruit')}}
     else {let lost=this.lose(-gate.amount);this.emit('trap',{damage:lost});this.effect(gate.x,0,.8,'#ff594a',1.5,22);if(!this.count){this.defeat();return}}
    }
   }
  }
  this.gates=this.gates.filter(g=>g.z>-6&&!g.hit);
  // Bomb pickups slide through the conveyor gap: move onto them, don't shoot them.
  for(let p of this.pickups){p.z-=dt*9.6;if(p.z<=1.5&&!p.hit){p.hit=true;if(Math.abs(this.x-p.x)<.20){this.bombs++;this.emit('bombPickup',{});this.effect(p.x,0,.7,'#ffbf53',1.2,24)}}}
  this.pickups=this.pickups.filter(p=>!p.hit&&p.z>0);
  for(const c of this.caches){c.z-=dt*(8.3+Math.min(2.0,(this.wave-1)*.12));c.hit=Math.max(0,c.hit-dt);c.life-=dt}
  this.caches=this.caches.filter(c=>c.z>0&&c.hp>0&&c.life>0);
  this.fireTime-=dt;if(this.fireTime<=0){this.fire();this.fireTime+=Math.max(.053,this.gun.rate/this.rateBoost)}
  const buckets=Array.from({length:32},()=>[]);for(const e of this.zombies){let i=Math.floor(e.z/6)+1;if(i>=0&&i<buckets.length)buckets[i].push(e)}
  for(let b of this.bullets){
   b.oldZ=b.z;b.z+=b.vz*dt;b.life-=dt;if(b.z>88||b.life<=0){b.life=0;continue}
   let found=[];
   for(const c of this.caches)if(c.hp>0&&!b.hits.has(c)&&c.z>=b.oldZ-2.2&&c.z<=b.z+2.2&&Math.abs(c.x-b.x)<.13)found.push(c);
   for(let i=Math.max(0,Math.floor((b.oldZ-1.7)/6)+1),end=Math.min(buckets.length-1,Math.floor((b.z+1.7)/6)+1);i<=end;i++)for(const e of buckets[i]){if(e.hp>0&&!b.hits.has(e)&&e.z>=b.oldZ-1.7&&e.z<=b.z+1.7&&Math.abs(e.x-b.x)<(e.type==='giant'?.105:e.type==='armored'?.052:.038))found.push(e)}
   found.sort((a,b)=>a.z-b.z);
   for(const t of found){
    if(t.hp<=0)continue;
    b.hits.add(t);t.hp-=b.damage;t.hit=.11;
    if('level'in t){
     this.effect(t.x,t.z,1.1,b.color,.8,3);
     if(t.hp<=0){this.level++;this.effect(t.x,t.z,1.2,'#ffdb86',1.7,28,'upgrade');this.emit('weapon',{level:this.level,name:this.gun.name})}
     b.life=0;break;
    }
    this.effect(t.x,t.z,.9,b.color,.65,t.type==='giant'?4:2);
    if(t.hp<=0){this.kills++;this.waveKills++;this.effect(t.x,t.z,.8,t.type==='giant'?'#fcbe89':b.color,t.type==='giant'?1.7:.68,t.type==='giant'?28:3);if(t.type==='giant')this.emit('giant',{})}
    if(t.type==='giant'||--b.pierce<=0){b.life=0;break}
   }
  }
  this.bullets=this.bullets.filter(b=>b.life>0);this.zombies=this.zombies.filter(e=>e.hp>0);this.caches=this.caches.filter(c=>c.hp>0);
  for(let g of this.grenades){g.t+=dt;if(g.t>=g.duration){this.explode(g.tx,g.tz);g.done=true}}
  this.grenades=this.grenades.filter(g=>!g.done);for(const b of this.blasts)b.life-=dt;this.blasts=this.blasts.filter(b=>b.life>0);
  for(let e of this.zombies){
   if(e.hp<=0)continue;e.z-=e.speed*dt;e.hit=Math.max(0,e.hit-dt);
   // Enemy lanes stay defined. In pincer waves, stragglers cross the broad lower deck.
   if(e.z<17&&e.split)e.x=mix(e.x,-.48+Math.sin(e.id)*.22,dt*.63);
   if(e.z<8){const attract=this.x+Math.sin(e.id*3.5)*.10;e.x=mix(e.x,attract,Math.min(.055,dt*(e.type==='giant'?.25:.39)))}
   if((e.z<2.1&&Math.abs(e.x-this.x)<.15)||e.z< -4){e.hp=0;this.damagePlayer(e);if(this.mode==='dead')return}
  }
  this.zombies=this.zombies.filter(e=>e.hp>0);
  for(let p of this.effects){p.life-=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=18*dt}
  this.effects=this.effects.filter(p=>p.life>0);
  if(!active&&this.zombies.length===0)this.finishWave();
 }
}
global.GorgeRun=Run;global.GorgeWeapons=weapons;global.ExpeditionRanks={rankName,rankColor,terrainNames};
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
 $('roundRanks').classList.add('hidden');$('screen').classList.remove('hidden');$('kicker').textContent=kicker;$('title').textContent=title;$('title').classList.toggle('small',title.length>10);$('desc').textContent=desc;
 $('marchPanel').classList.add('hidden');$('emblem').classList.toggle('hidden',!emblem);$('mainButton').classList.toggle('hidden',!button);$('mainButton').textContent=button;$('foot').classList.toggle('hidden',!foot);$('foot').textContent=foot;
 $('choices').classList.toggle('hidden',!choices);$('choices').replaceChildren();$('restart').classList.toggle('hidden',!restart);
 if(choices)choices.forEach((p,i)=>{const btn=document.createElement('button');btn.className='choice';btn.innerHTML='<span class="symbol">'+p.icon+'</span><span class="detail"><b>'+p.name+'</b><small>'+p.desc+'</small></span><span class="arrow">›</span>';btn.onclick=()=>run.select(i);$('choices').append(btn)});
}
const run=new Run((type,data)=>{
 if(type==='wave'){$('screen').classList.add('hidden');$('marchPanel').classList.add('hidden');$('hint').classList.toggle('hidden',data.wave>1);toast(data.place.toUpperCase()+' · '+data.challenge.toUpperCase());tone(225,490,.14,.045)}
 if(type==='recruit'){toast(data.promoted?'+'+data.promoted+' PROMOTION'+(data.promoted>1?'S':'')+' · '+rankName(data.tier).toUpperCase():'+'+data.gain+' FIGHTER'+(data.gain>1?'S':''));tone(data.promoted?720:520,1040,.16,.045,'sine')}
 if(type==='trap'){flashTimer=.3;$('flash').classList.add('hit');toast('−'+data.damage+' FIGHTERS · TRAP',true);tone(190,65,.2,.07)}
 if(type==='bombPickup'){toast('BOMB COLLECTED');tone(440,880,.19,.05)}
 if(type==='bombThrow'){tone(240,650,.16,.04)}
 if(type==='blast'){tone(95,30,.35,.10,'sawtooth')}
 if(type==='weapon'){toast(data.name.toUpperCase());tone(350,920,.24,.05)}
 if(type==='power')toast(data.name.toUpperCase());
 if(type==='hit'){flashTimer=.28;$('flash').classList.add('hit');toast(data.damage?'−'+data.damage+' FIGHTER'+(data.damage>1?'S':''):'SHIELD ABSORBED',true);tone(150,65,.14,.052)}
 if(type==='giant'){toast('MUTANT DOWN');tone(420,730,.24,.05)}
 if(type==='fire'&&run.world-lastShot>.085){lastShot=run.world;tone(data.level>=3?210:115,data.level>=3?70:45,.052,.021,data.level>=3?'triangle':'sawtooth')}
 if(type==='march'){$('hint').classList.add('hidden');$('toast').classList.remove('show');toastTimer=0;$('screen').classList.add('hidden');$('marchPanel').classList.remove('hidden');$('marchHeading').textContent='WAVE '+data.wave+' CLEARED';$('marchPlace').textContent='Marching to '+data.to;$('marchKills').textContent=data.kills+' enemies eliminated';renderRanks($('marchRanks'));tone(480,880,.25,.055)}
 if(type==='clear'){show({kicker:run.location.toUpperCase(),title:'CHOOSE A POWER-UP',desc:'Continue to wave '+(data.wave+1)+'. Your army and bombs carry over.',choices:data.choices});renderRanks($('roundRanks'));$('roundRanks').classList.remove('hidden');tone(480,880,.25,.05)}
 if(type==='dead'){show({kicker:'RUN RESET TO ZERO',title:'OVERRUN',desc:'Wave '+data.wave+' · '+data.kills+' zombies eliminated.',button:'START AGAIN',foot:'One fighter. No retained upgrades.'});tone(120,48,.45,.06,'sawtooth')}
});
global.deadspanRun=run;
function renderRanks(el){el.replaceChildren();let head=document.createElement('div');head.className='rankSummary';head.textContent=run.count+' FIGHTERS  ·  '+run.bombs+' BOMBS';el.append(head);for(const r of run.ranks){let d=document.createElement('div');d.className='rankRow';let sw=document.createElement('span');sw.className='helmetDot';sw.style.background=r.color;d.append(sw);let t=document.createElement('span');t.textContent=r.count+' '+r.name+' · '+r.mult+'× damage';d.append(t);el.append(d)}}
$('bombButton').onclick=()=>run.useBomb();
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'♪̸':'♪';$('sound').setAttribute('aria-label',muted?'Unmute sound':'Mute sound');try{localStorage.setItem('gorge-muted',muted?'yes':'no')}catch{}};
$('sound').textContent=muted?'♪̸':'♪';
function pause(){if(run.mode==='play'){run.mode='pause';show({kicker:'WAVE '+run.wave,title:'PAUSED',desc:'Take your time.',button:'RESUME',restart:true})}else if(run.mode==='pause'){run.mode='play';$('screen').classList.add('hidden')}}
$('pause').onclick=pause;$('mainButton').onclick=()=>{if(run.mode==='pause')pause();else if(run.mode==='menu'||run.mode==='dead')run.start()};$('restart').onclick=()=>run.start();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run.mode==='play')pause()});
let pointer=null,lastX=0,key={};
canvas.addEventListener('pointerdown',e=>{if(run.mode!=='play')return;pointer=e.pointerId;try{canvas.setPointerCapture(pointer)}catch{}lastX=e.clientX;let r=canvas.getBoundingClientRect();run.setTarget((e.clientX-r.left-W/2)/half);$('hint').classList.add('hidden')});
canvas.addEventListener('pointermove',e=>{if(pointer!==e.pointerId||run.mode!=='play')return;run.setTarget(run.target+(e.clientX-lastX)/half*1.02);lastX=e.clientX});
function up(e){if(e.pointerId===pointer)pointer=null}canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','a','d',' ','Escape','b','B'].includes(e.key))e.preventDefault();key[e.key]=true;if(!e.repeat&&e.key.toLowerCase()==='b')run.useBomb();if(!e.repeat&&(e.key===' '||e.key==='Escape')){if(run.mode==='menu'||run.mode==='dead')run.start();else pause()}});
window.addEventListener('keyup',e=>key[e.key]=false);
function hud(){
 set('wave','WAVE '+run.wave);set('squad',run.count);set('weapon',run.gun.short+(run.level>=5?' +'+(run.level-4):''));set('armor',run.armor);set('bombCount',run.bombs);set('place',run.location);set('strength',run.strength);$('bombButton').disabled=run.mode!=='play'||!run.bombs||run.bombCooldown>0||!run.zombies.some(e=>e.z>4&&e.z<73);$('bombButton').classList.toggle('hidden',run.mode!=='play');
 set('time',run.mode==='dead'?'DEFEATED':run.mode==='march'?'ADVANCING':run.mode==='choose'?'READY':run.elapsed>=run.duration?'CLEAR THE SPAN':Math.max(0,Math.ceil(run.duration-run.elapsed))+'s');
 let p=(run.mode==='march'?clamp(run.marchElapsed/run.marchDuration,0,1):clamp(run.elapsed/run.duration,0,1))*100+'%';if(hudCache.bar!==p){hudCache.bar=p;$('progress').style.width=p}
}
function fallbackProject(x,z,y=0){if(run.mode==='march')z-=run.travel;let q=1/(1+Math.max(-12,z)/85);return{x:W/2+x*half*q,y:H*.775-z*H*.0054-y*W*.043*q,q}}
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
 for(let g of run.gates){let p=P(g.x,g.z,1),w=half*.49*p.q,h=30*p.q;box(p.x-w/2,p.y-h*.6,w,h,g.amount<0?'#b84342':'#45b6df',4)}
 for(let o of run.caches){let p=P(o.x,o.z,.9),w=half*.40*p.q;box(p.x-w/2,p.y-20*p.q,w,32*p.q,'#d49a4b',7)}
 for(let e of [...run.zombies].sort((a,b)=>b.z-a.z)){let p=P(e.x,e.z),s=p.q*W/400*(e.type==='giant'?3.4:1);ellipse(p.x,p.y,8*s,4*s,'#223a2a66');ellipse(p.x,p.y-13*s,7*s,10*s,e.type==='giant'?'#927a5b':'#946c53');ellipse(p.x,p.y-24*s,4.6*s,5.1*s,'#b3ba8c')}
 for(let s of run.formation){let p=P(s.x,s.z),k=p.q*W/400;ellipse(p.x,p.y,10*k,5*k,'#79ffe4');ellipse(p.x,p.y-10*k,7*k,11*k,'#4c87a3');ellipse(p.x,p.y-23*k,5*k,6*k,rankColor(s.tier))}
}
let renderFrame=0,lastDrawDelta=1/60,lastXRender=0;
function draw(){
 const form=run.formation,scale=W/400,dt=Math.max(.01,Math.min(.14,lastDrawDelta)),motion=Math.abs(run.x-lastXRender)/dt;lastXRender=run.x;
 C.clearRect(0,0,W,H);
 if(scene){
  try{
   if(!scene.render({zombies:run.zombies,gates:run.gates,caches:run.caches,players:form,bullets:run.bullets,weapon:run.gun,level:run.level,world:run.world,motion,landscape:run.landscape,travel:run.travel,pickups:run.pickups,grenades:run.grenades,blasts:run.blasts,muzzle:run.muzzle,armor:run.armor,mode:run.mode},W,H))throw Error('WebGL context lost');
   canvas.dataset.renderer='webgl2';
  }catch(e){console.warn('3D mode unavailable, switching to 2D:',e);scene=null;$('world').style.display='none';$('compat').style.display='block'}
 }
 if(!scene){canvas.dataset.renderer='classic';classic()}
 // Gate values, supply counters and giant health are readable in world-anchored screen space.
 const gates=[...run.gates].sort((a,b)=>b.z-a.z);
 for(const g of gates){if(g.z>146||g.z< -3)continue;let p=P(g.x,g.z,.91),s=p.q*scale;label((g.amount>0?'+':'')+g.amount,p.x,p.y,Math.max(11,28*s),'#fffdf8',g.amount<0?'#681c22':'#124865')}
 for(const t of run.caches){let p=P(t.x,t.z,1.05),s=p.q*scale,q=P(t.x,t.z,2.7);label(String(Math.max(0,Math.ceil(t.hp))),p.x,p.y,34*s,'#fffcdf','#382d21');label(weapons[Math.min(weapons.length-1,t.level)].short.toUpperCase(),q.x,q.y-6*s,11.5*s,'#ffe3a0','#423221');let b=P(t.x,t.z,.08),wid=40*s;box(b.x-wid/2,b.y+2*s,wid,3.5*s,'#233912',2);box(b.x-wid/2,b.y+2*s,wid*clamp(t.hp/t.maxHp,0,1),3.5*s,'#ffcc62',2)}
 for(const t of run.pickups){let p=P(t.x,t.z,1.05),s=p.q*scale;label('BOMB',p.x,p.y,18*s,'#fff1c4','#51331c')}
 for(const e of run.zombies)if(e.type==='giant'){
  let p=P(e.x,e.z,5.8),s=p.q*scale,w=66*s;if(p.y<90||p.y>H)continue;box(p.x-w/2,p.y,w,7*s,'#242522',3);box(p.x-w/2,p.y,w*clamp(e.hp/e.maxHp,0,1),7*s,'#ea603f',3);label(String(Math.ceil(e.hp)),p.x,p.y-10*s,21*s,'#fff8d5','#492c23')
 }
 if(run.mode==='play'||run.mode==='pause'){
  const groups={};for(const b of run.bullets){const p=P(b.x,b.z,.93),q=P(b.x-b.vx*.027,Math.max(-2,b.z-b.vz*.027),.93);const a=groups[b.color]??(groups[b.color]=[]);a.push([p,q])}
  C.lineCap='round';
  for(const [color,a] of Object.entries(groups)){for(let j=0;j<3;j++){C.strokeStyle=j===2?'#fff9da':color;C.globalAlpha=[.16,.76,1][j];C.lineWidth=[8,3.5,1.4][j]*scale;C.beginPath();for(let [p,q] of a){C.moveTo(q.x,q.y);C.lineTo(p.x,p.y)}C.stroke()}}
  C.globalAlpha=1;C.lineCap='butt';
  for(const b of run.blasts){const p=P(b.x,b.z,.13),q=P(b.x+.34*(1-b.life/b.max),b.z,.13),r=Math.abs(q.x-p.x),alpha=clamp(b.life/b.max,0,1);C.globalAlpha=alpha*.24;ellipse(p.x,p.y,r,r*.42,'#ffc96b');C.globalAlpha=alpha;C.strokeStyle='#ffeab0';C.lineWidth=4*scale;C.beginPath();C.ellipse(p.x,p.y,Math.max(1,r),Math.max(1,r*.42),0,0,TAU);C.stroke()}
  for(const g of run.grenades){let t=clamp(g.t/g.duration,0,1),p=P(mix(g.x,g.tx,t),mix(g.z,g.tz,t),.9+Math.sin(t*Math.PI)*5.1);ellipse(p.x,p.y,5.8*scale*p.q,5.8*scale*p.q,'#292a22');ellipse(p.x-1*scale,p.y-2*scale,2.8*scale*p.q,2.8*scale*p.q,'#ffd36c')}
  C.globalAlpha=1;
  for(let p of run.effects){let a=P(p.x,p.z,Math.max(0,p.y)),s=scale*a.q*p.size,alpha=clamp(p.life/p.max,0,1);C.globalAlpha=alpha*.24;ellipse(a.x,a.y,5*s,4*s,p.color);C.globalAlpha=alpha;ellipse(a.x,a.y,1.9*s,1.9*s,'#fff6c9')}
  C.globalAlpha=1;
 }
 renderFrame++;
}
let last=performance.now(),acc=0,idleDraw=0;
function frame(now){let delta=clamp((now-last)/1000,0,.14);last=now;lastDrawDelta=delta;if(run.mode==='play'){if(key.ArrowLeft||key.a)run.setTarget(run.target-delta*1.65);if(key.ArrowRight||key.d)run.setTarget(run.target+delta*1.65)}
 acc+=delta;let n=0;while(acc>=1/60&&n++<9){run.update(1/60);acc-=1/60}if(n>=9)acc=0;
 if(toastTimer>0){toastTimer-=delta;if(toastTimer<=0)$('toast').classList.remove('show')}if(flashTimer>0){flashTimer-=delta;if(flashTimer<=0)$('flash').classList.remove('hit')}
 if(run.elapsed>6)$('hint').classList.add('hidden');hud();$('terrainFade').style.opacity=run.mode==='march'?Math.max(0,1-Math.abs(run.marchElapsed-2.4)/.30):0;if(run.mode==='play'||run.mode==='march'||now-idleDraw>125){draw();idleDraw=now}requestAnimationFrame(frame)
}
hud();requestAnimationFrame(frame);
})(typeof window!=='undefined'?window:globalThis);
