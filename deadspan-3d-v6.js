/* Deadspan V5 - original real-time WebGL2 battlefield. No dependencies or external assets. */
(function(){
'use strict';
const TAU=Math.PI*2, ZS=.28, Z=(z)=>-z*ZS;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)};
function mul(a,b){let c=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)c[i*4+j]+=a[k*4+j]*b[i*4+k];return c}
function view(eye,at){let z=unit(sub(eye,at)),x=unit(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function perspective(fov,asp,n,f){let t=1/Math.tan(fov/2),d=1/(n-f);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)*d,-1,0,0,2*f*n*d,0])}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])}
const eye=[0,48,24],look=[0,0,-14],V=view(eye,look),sun=unit([-0.63,.95,.38]),sunEye=[sun[0]*85,sun[1]*85,-25+sun[2]*85],lightVP=mul(ortho(-42,42,-54,54,10,165),view(sunEye,[0,0,-25]));
const colorCache={};function rgb(s){return colorCache[s]||(colorCache[s]=[parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255])}
function hash(n){let f=Math.sin(n*91.439+9.138)*43758.5453;return f-Math.floor(f)}
// Face construction with original geometric bevels, UV spheres and faceted cylinders.
function primitives(){
 let b=[],bevel=[],ball=[],cyl=[],plane=[],taper=[],trunk=[];
 function tri(a,b,c,na,nb,nc,out){for(let [v,n] of [[a,na],[b,nb],[c,nc]])out.push(...v,...n)}
 function quad(a,b,c,d,na,nb,nc,nd,out){tri(a,b,c,na,nb,nc,out);tri(a,c,d,na,nc,nd,out)}
 const faces=[[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]];
 for(let [n,u,v] of faces){
  let pt=(x,y)=>n.map((q,i)=>q*.5+u[i]*x+v[i]*y);
  quad(pt(-.5,-.5),pt(.5,-.5),pt(.5,.5),pt(-.5,.5),n,n,n,n,b);
  let vals=[-.5,-.39,.39,.5],get=(x,y)=>{let p=pt(x,y),core=p.map(q=>clamp(q,-.39,.39)),normal=unit(sub(p,core));return [core.map((q,i)=>q+normal[i]*.11),normal]};
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){let a=get(vals[i],vals[j]),bb=get(vals[i+1],vals[j]),c=get(vals[i+1],vals[j+1]),d=get(vals[i],vals[j+1]);quad(a[0],bb[0],c[0],d[0],a[1],bb[1],c[1],d[1],bevel)}
 }
 const seg=10,rings=7;
 function sp(i,j){let phi=i*TAU/seg,th=j*Math.PI/rings,v=[Math.sin(th)*Math.cos(phi),Math.cos(th),Math.sin(th)*Math.sin(phi)];return [v.map(x=>x*.5),v]}
 for(let i=0;i<seg;i++)for(let j=0;j<rings;j++){let a=sp(i,j),bb=sp(i+1,j),c=sp(i+1,j+1),d=sp(i,j+1);quad(a[0],bb[0],c[0],d[0],a[1],bb[1],c[1],d[1],ball)}
 for(let i=0;i<16;i++){let a=i*TAU/16,bb=(i+1)*TAU/16,n=[Math.cos(a),0,Math.sin(a)],m=[Math.cos(bb),0,Math.sin(bb)],p=[n[0]*.5,-.5,n[2]*.5],q=[m[0]*.5,-.5,m[2]*.5],r=[m[0]*.5,.5,m[2]*.5],s=[n[0]*.5,.5,n[2]*.5];quad(p,q,r,s,n,m,m,n,cyl);tri([0,.5,0],s,r,[0,1,0],[0,1,0],[0,1,0],cyl);tri([0,-.5,0],q,p,[0,-1,0],[0,-1,0],[0,-1,0],cyl)}
 quad([-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5],[0,1,0],[0,1,0],[0,1,0],[0,1,0],plane);
 function lathe(profile,out,segments){
  for(let j=0;j<profile.length-1;j++){
   const [y0,r0]=profile[j],[y1,r1]=profile[j+1],slope=(r1-r0)/(y1-y0);
   for(let i=0;i<segments;i++){
    const a=i*TAU/segments,bb=(i+1)*TAU/segments;
    const n=unit([Math.cos(a),-slope,Math.sin(a)]),m=unit([Math.cos(bb),-slope,Math.sin(bb)]);
    const p=[r0*Math.cos(a),y0,r0*Math.sin(a)],q=[r0*Math.cos(bb),y0,r0*Math.sin(bb)],r=[r1*Math.cos(bb),y1,r1*Math.sin(bb)],s=[r1*Math.cos(a),y1,r1*Math.sin(a)];
    quad(p,q,r,s,n,m,m,n,out);
   }
  }
 }
 lathe([[-.5,.08],[-.39,.37],[.05,.48],[.39,.43],[.5,.08]],taper,8);
 lathe([[-.5,.15],[-.39,.34],[-.15,.43],[.22,.50],[.37,.43],[.5,.14]],trunk,10);
 return {box:b,bevel,ball,cyl,plane,taper,trunk};
}
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos; layout(location=1) in vec3 norm;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3; layout(location=6) in vec4 tint;
uniform mat4 vp,lightVP; out vec3 wp,wn; out vec4 col,ls;
void main(){mat4 m=mat4(m0,m1,m2,m3);vec4 w=m*vec4(pos,1.);wp=w.xyz;
wn=normalize(m0.xyz*norm.x/max(dot(m0.xyz,m0.xyz),.0001)+m1.xyz*norm.y/max(dot(m1.xyz,m1.xyz),.0001)+m2.xyz*norm.z/max(dot(m2.xyz,m2.xyz),.0001));
col=tint;ls=lightVP*w;gl_Position=vp*w;}`;
const fragment=`#version 300 es
precision highp float;
in vec3 wp,wn;in vec4 col,ls;uniform vec3 sun,eye;uniform float tm;uniform sampler2D shadowTex;uniform float shadowEnabled;out vec4 frag;
float rnd(vec2 x){vec3 q=fract(vec3(x.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y);}
float shadow(vec3 n){vec3 p=ls.xyz/ls.w*.5+.5;if(shadowEnabled<.5||p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
float bias=max(.0017*(1.-dot(n,sun)),.00065);vec2 dx=vec2(1.)/vec2(textureSize(shadowTex,0));float vis=0.;
for(int i=0;i<2;i++)for(int j=0;j<2;j++){vis+=p.z-bias<=texture(shadowTex,p.xy+(vec2(float(i),float(j))-.5)*dx*1.5).r?1.:0.;}
return mix(.44,1.,vis/4.);}
void main(){vec3 base=col.rgb,n=normalize(wn),v=normalize(eye-wp);float mat=col.a,rough=.72,emit=0.;
if(mat>6.5){ // Coastal water with two traveling wave systems and broken sunlight.
 float a=sin(wp.x*1.85+wp.z*.49+tm*.85),b=sin(wp.z*2.8-wp.x*.83-tm*1.15),c=noise(wp.xz*1.6+vec2(tm*.17,-tm*.12));
 n=normalize(vec3(.115*a+.09*b,1.,.19*b-.085*a));base=mix(vec3(.09,.28,.27),vec3(.29,.57,.51),.35+.20*a+.17*b+.24*c);
 float ripple=pow(max(0.,sin(wp.z*4.6+sin(wp.x*1.45)*1.9+tm*.75)),19.)*smoothstep(.58,.89,c);
 base+=vec3(.13,.22,.17)*ripple;rough=.19;
} else if(mat>5.5){emit=1.;}
else if(mat>4.5){ // Timber with grain and mottled weathering
 float g=noise(vec2(wp.y*4.+wp.x*14.,wp.z*1.8)),grain=noise(vec2(wp.y*18.+wp.x*32.,wp.z*3.));
 base*=.72+.25*g+.18*grain;rough=.68;
} else if(mat>3.5){ // Oxidized painted steel
 base*=.85+.27*noise(wp.xz*4.+wp.y);rough=.36;
} else if(mat>2.5){ // Worn road surface: aggregate, scuffed seams and broad patching
 vec2 p=wp.xz;float a=noise(p*.75),b=noise(p*5.),c=rnd(floor(p*49.));
 float grit=(c-.5)*.11;float mott=.79+.20*a+.12*b+grit;
 base*=mott;float wornPatch=smoothstep(.76,.9,noise(p*.21+8.));base*=1.-wornPatch*.17;
 float stain=smoothstep(.68,.88,noise(p*.36+vec2(7.,5.))*noise(p*.17+3.)*1.65);base*=1.-.15*stain;rough=.95;
} else if(mat>1.5){ // Concrete/stone
 base*=.83+.20*noise(wp.xz*3.4+wp.y*.78)+.11*rnd(floor(wp.xz*26.));rough=.94;
} else if(mat>.5){rough=.35;base*=.91+.12*noise(wp.xz*9.+wp.y);}
if(emit>.5){frag=vec4(base*1.12,1.);return;}
float nd=max(0.,dot(n,sun)),sh=shadow(n);
float spec=pow(max(dot(n,normalize(sun+v)),0.),mix(65.,8.,rough))*(1.-rough)*sh;
vec3 sky=vec3(.74,.83,.86)*(.27+.17*max(n.y,0.));vec3 direct=vec3(1.0,.94,.80)*(.97*nd*sh);
vec3 lit=base*(sky+direct)+spec*vec3(1.,.91,.74)*.52;
float dist=length(eye-wp);lit=mix(lit,vec3(.49,.64,.64),smoothstep(90.,160.,dist)*.38);
frag=vec4(clamp(lit,0.,1.),1.);}`;
const sv=`#version 300 es
precision highp float;layout(location=0)in vec3 pos;layout(location=2)in vec4 m0;layout(location=3)in vec4 m1;layout(location=4)in vec4 m2;layout(location=5)in vec4 m3;
uniform mat4 vp;void main(){gl_Position=vp*mat4(m0,m1,m2,m3)*vec4(pos,1.);}`;
const sf=`#version 300 es
precision mediump float;void main(){}`;
function makeProgram(gl,v,f){function sh(t,s){let a=gl.createShader(t);gl.shaderSource(a,s);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));return a}let p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
function blank(){return {box:[],bevel:[],ball:[],cyl:[],plane:[],taper:[],trunk:[]}}
class Battlefield{
 constructor(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if(!gl)throw Error('WebGL2 is unavailable');
  this.canvas=canvas;this.gl=gl;this.main=makeProgram(gl,vertex,fragment);this.sh=makeProgram(gl,sv,sf);
  this.u={};for(let k of ['vp','lightVP','sun','eye','tm','shadowTex','shadowEnabled'])this.u[k]=gl.getUniformLocation(this.main,k);
  this.shVP=gl.getUniformLocation(this.sh,'vp');this.mesh={};
  for(let [key,data] of Object.entries(primitives())){
   let geom=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,geom);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
   const make=()=>{let vao=gl.createVertexArray(),buffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,geom);
    for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(let i=2;i<7;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,80,(i-2)*16);gl.vertexAttribDivisor(i,1)}
    gl.bindVertexArray(null);return {vao,buffer,count:0,capacity:0}};
   this.mesh[key]={num:data.length/6,static:make(),dynamic:make()};
  }
  let sm=1024;this.sm=sm;this.depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.depth);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,sm,sm,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  this.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.depth,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  this.shadows=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  this.static=blank();this.dynamic=blank();this.W=0;this.H=0;this.frame=0;this.quality=.86;this.lastRender=0;this.avgDt=16.7;this.qualityCheck=0;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});canvas.addEventListener('webglcontextrestored',()=>location.reload());
 }
 resize(W,H,dpr){if(W===this.W&&H===this.H&&dpr===this.dpr)return;this.W=W;this.H=H;this.dpr=dpr;this.canvas.width=Math.max(1,Math.round(W*dpr));this.canvas.height=Math.max(1,Math.round(H*dpr));
  const asp=W/H,fov=39*Math.PI/180;this.vp=mul(perspective(fov,asp,.3,230),V);
  const depth=-(V[14]);this.X=asp*.846*depth*Math.tan(fov/2);this.X=Math.max(4.9,this.X);
  this.environment();this.upload(this.static,'static');this.frame=0;
 }
 flare(z){const n=clamp((z-10)/92,0,1);return 1+.40*n*n*(3-2*n)}
 xAt(x,z){return x*this.X*this.flare(z)}
 project(x,z,y=0){let a=this.vp,p=this.xAt(x,z),k=Z(z),w=a[3]*p+a[7]*y+a[11]*k+a[15];return {x:(.5+.5*(a[0]*p+a[4]*y+a[8]*k+a[12])/w)*this.W,y:(.5-.5*(a[1]*p+a[5]*y+a[9]*k+a[13])/w)*this.H,q:clamp(-V[14]/w,.35,1.45),depth:w}}
 // Euler rotations: column-major transform for instanced meshes.
 part(batch,kind,x,y,z,sx,sy,sz,c,mat=0,rx=0,ry=0,rz=0){
  let a=Math.cos(rx),b=Math.sin(rx),d=Math.cos(ry),e=Math.sin(ry),f=Math.cos(rz),g=Math.sin(rz),r=rgb(c);
  batch[kind].push(d*f*sx,(a*g+b*e*f)*sx,(b*g-a*e*f)*sx,0,-d*g*sy,(a*f-b*e*g)*sy,(b*f+a*e*g)*sy,0,e*sz,-b*d*sz,a*d*sz,0,x,y,z,1,r[0],r[1],r[2],mat);
 }
 // Locally modeled parts on characters (yaw rotates the entire pose).
 actor(t,tm,player=false){
  const giant=t.type==='giant',runner=t.type==='runner',id=t.id||0,ds=giant?3.35:player?1.42:runner?1.17:1.27,xf=this.xAt(t.x,t.z),zf=Z(t.z),yaw=player?Math.PI:Math.sin(id*7.3)*.09,sn=Math.sin(yaw),cs=Math.cos(yaw),phase=tm*(player?9:runner?10:giant?4.6:6.3)+id*2.3;
  const moving=player?clamp((t.motion||0)*1.7,0,1):1,gait=Math.sin(phase)*moving,bob=Math.abs(gait)*.045,tilt=giant?.02:runner?.12:.045,detail=giant||player||t.z<77;
  const b=this.dynamic,hit=t.hit>0;
  const part=(shape,x,y,z,sx,sy,sz,c,m=0,rx=0,ry=0,rz=0)=>{
   this.part(b,shape,xf+(cs*x+sn*z)*ds,(y+bob)*ds,zf+(-sn*x+cs*z)*ds,sx*ds,sy*ds,sz*ds,c,m,rx,ry+yaw,rz);
  };
  const limb=(start,end,w,d,col,shape='bevel',mat=0)=>{
   let x=(start[0]+end[0])/2,y=(start[1]+end[1])/2,z=(start[2]+end[2])/2,dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
   // A limb goes down from its upper joint; angle around X and Z along the segment.
   let len=Math.hypot(dx,dy,dz),rx=Math.atan2(-dz,-dy),rz=Math.atan2(dx,Math.hypot(dy,dz));
   part(shape,x,y,z,w,len+w*.12,d,col,mat,rx,0,rz)
  };
  const skin=hit?'e1ba86':giant?'aa9876':runner?'b8aa8b':['b4b293','a9a081','9fac88','b2ae92'][id%4],skin2=giant?'77795e':'7f8e73';
  const pants=player?'384a46':giant?'48433c':['474944','55534a','514743','454b4a'][id%4],shirt=player?'4a87a0':giant?'a08c6e':['8c6048','8a6a5e','a45f50','8a8059','667c78'][id%5],vest=player?'344b55':giant?'776a54':'6c5248';
  // Boots, calves, knees & independent swinging thighs.
  for(let side of [-1,1]){
   let swing=gait*side*(player?.15:runner?.34:giant?.18:.25),stride=Math.abs(swing),xx=side*(giant?.19:.145);
   let hip=[xx,.86,0],knee=[xx+side*.018,.52,swing*.7],ankle=[xx+side*.028,.15,-swing*.91];
   limb(hip,knee,giant?.27:.22,giant?.25:.205,pants);
   limb(knee,ankle,giant?.21:.173,.19,pants);
   part('bevel',ankle[0],.10,stride*.14+ankle[2],giant?.24:.2,.19,.33,player?'222c2f':'343a38',1);
   if(player)part('bevel',knee[0],.48,knee[2]+.08,.23,.19,.12,'58645e',1);
  }
  let tw=giant?.91:.57,td=giant?.50:.32;
  part('bevel',0,.89,0,giant?.60:.43,.28,td,pants);
  part(giant?'trunk':'bevel',0,1.20,0,tw,.72,td,shirt,0,tilt);
  if(giant){
   part('ball',-.23,1.33,.15,.47,.37,.31,skin);
   part('ball',.23,1.33,.15,.47,.37,.31,skin);
   part('ball',0,1.06,.15,.64,.35,.29,'a49375');
   part('bevel',-.30,1.14,.18,.15,.50,.14,'75554b',0,0,0,-.13);
   part('bevel',.30,1.15,.18,.15,.49,.14,'75554b',0,0,0,.13);
   part('bevel',0,1.00,.27,.61,.13,.08,'554b40',1);
   part('bevel',0,1.00,.32,.12,.10,.055,'939686',1);
   part('bevel',0,.89,.17,.62,.17,.13,'3e3e36');
   part('ball',0,1.59,0,.34,.27,.34,skin2);
  }else if(player){
   part('bevel',0,1.21,.12,.51,.48,.18,vest,1);
   part('bevel',0,1.22,-.18,.46,.42,.18,'518098');
   part('box',0,1.27,-.285,.25,.21,.055,'75816b');
   for(let x of [-.17,0,.17])part('bevel',x,1.065,.24,.12,.18,.10,'8d9276');
   part('box',0,.99,0,.51,.085,.38,'252d2b',1);
   part('bevel',0,.99,.218,.14,.09,.038,'a9a999',1);
   for(let x of [-.21,.21])part('bevel',x,1.38,-.10,.13,.13,.25,'899584',1);
  }else{
   part('bevel',-.13,1.18,.16,.17,.32,.045,vest);
   if(detail){part('box',.11,1.02,.175,.15,.17,.045,skin2);part('box',-.14,1.30,.18,.06,.14,.03,'ad9a76',0,0,0,.24)}
   part('box',0,.91,.02,.46,.09,.34,'49483f');
   if(detail)part('box',.14,1.39,.17,.09,.08,.035,'bcb498');
  }
  for(let side of [-1,1]){
   let shoulder=[side*(giant?.49:.31),1.39,0],elbow,hand;
   if(player){elbow=[side*.38,1.17,.19];hand=side===1?[.14,1.27,.52]:[-.10,1.24,.54]}
   else{let s=gait*side;elbow=[side*(giant?.60:.36),1.13,giant?.19:.21+s*.08];hand=[side*(giant?.56:.32),giant?1.03:1.17+s*.04,giant?.46:.50+s*.13]}
   part('ball',shoulder[0],shoulder[1],shoulder[2],giant?.43:.27,giant?.34:.26,giant?.39:.26,player?'537d8b':giant?skin:shirt);
   if(giant)part('bevel',shoulder[0]+side*.06,1.49,-.035,.36,.16,.39,side<0?'66726a':'79665a',1,0,0,-side*.27);
   limb(shoulder,elbow,giant?.38:.20,giant?.38:.195,player?shirt:skin,giant?'taper':'bevel');
   limb(elbow,hand,giant?.35:.155,giant?.33:.145,player?'3f5966':skin,giant?'taper':'bevel');
   part(giant?'taper':'bevel',hand[0],hand[1],hand[2],giant?.27:.135,giant?.26:.13,giant?.28:.17,player?'292e2d':skin2);
   if(giant)part('bevel',hand[0],hand[1]+.08,hand[2]-.07,.26,.10,.27,'5a5e52',1);
  }
  // Face, helmet, jaw and eyes are real geometry.
  part('cyl',0,1.49,0,.22,.21,.22,skin2);
  part('ball',0,1.67,.065,giant?.35:.34,.40,giant?.33:.33,skin);
  part('bevel',0,1.55,.13,giant?.29:.25,.17,.23,skin2);
  if(player){
   part('ball',0,1.79,.015,.42,.31,.40,'5a8b9e',1);
   part('bevel',0,1.73,.19,.43,.09,.23,'304b57',1);
   part('bevel',0,1.72,.208,.28,.10,.08,'202b2d',1);
   part('box',0,1.71,-.185,.22,.07,.05,'b2ab80',1);
   // Rifle points downrange, held across both hands.
   part('bevel',.085,1.28,.51,.14,.17,.64,'252c2a',1);
   part('box',.085,1.34,.30,.12,.12,.29,'77847c',1);
   part('cyl',.085,1.29,.94,.073,.43,.073,'353b38',1,Math.PI/2);
   part('box',.085,1.18,.44,.12,.23,.19,'252d2e',1,.22);
   part('cyl',.085,1.29,1.16,.105,.13,.105,'202a2b',1,Math.PI/2);
  }else{
   part('ball',0,1.79,-.035,giant?.38:.35,.17,.3,giant?'626354':'535c52');
   if(detail)for(let x of [-.084,.084]){
    part('bevel',x,1.68,.18,.082,.055,.045,'4b5745');
    part('ball',x,1.683,.205,.045,.033,.03,'d6cf9c',1);
   }
   if(detail)part('bevel',0,1.63,.207,.071,.08,.06,skin);
   part('box',0,1.565,.211,giant?.16:.12,.045,.025,'3c4438');
   if(giant){part('bevel',-.25,1.14,-.08,.16,.37,.28,'777761');part('bevel',.25,1.14,-.08,.16,.37,.28,'777761')}
  }
 }

 crowdActor(t,tm){
  const id=t.id||0,runner=t.type==='runner',s=(runner?.99:1.04)*(0.94+hash(id*131)*.12),x=this.xAt(t.x,t.z),z=Z(t.z);
  const ph=tm*(runner?10.8:7.8)+id*1.619,bob=(.018+Math.abs(Math.sin(ph))*.027)*s,lean=runner?.18:.11;
  const flesh=t.hit>0?'e5c8a0':['b5b28c','b1af8c','a7aa7f','b3aa8f','a2b293'][id%5],cloth=['a54f3e','a56850','866344','9e5446','8f6a53','a3785f','765d4b','b16e55'][id%8],pants=['47433f','4d4d43','544d40','3a4948','5a5048'][id%5];
  let b=this.dynamic,near=t.z<40;
  const p=(kind,xx,yy,zz,sx,sy,sz,c,m=0,rx=0,rz=0)=>this.part(b,kind,x+xx*s,yy*s+bob,z+zz*s,sx*s,sy*s,sz*s,c,m,rx,0,rz);
  const bone=(a,bb,w,d,c,kind='taper')=>{let dx=bb[0]-a[0],dy=bb[1]-a[1],dz=bb[2]-a[2];p(kind,(a[0]+bb[0])*.5,(a[1]+bb[1])*.5,(a[2]+bb[2])*.5,w,Math.hypot(dx,dy,dz)+w*.22,d,c,0,Math.atan2(-dz,-dy),Math.atan2(dx,Math.hypot(dy,dz)))};
  p('trunk',0,1.17,.065,.52,.59,.34,cloth,0,lean);
  p('taper',0,.87,.005,.37,.26,.27,pants);
  p('ball',0,1.61,.13,.31,.38,.33,flesh,0,lean);
  p('ball',0,1.75,.10,.30,.14,.31,'53584b');
  for(let side of [-1,1]){
   let swing=Math.sin(ph)*side*(runner?.30:.225),hip=[side*.12,.88,0],knee=[side*.13,.49,swing*.70],foot=[side*.14,.13,-swing*.93];
   bone(hip,knee,.20,.19,pants);bone(knee,foot,.15,.15,pants);p('bevel',foot[0],.09,foot[2]+.065,.16,.15,.28,'333a36',1);
   let shoulder=[side*.24,1.39,.05],elbow=[side*.30,1.15,.17+swing*.22],hand=[side*.27,1.20,.46+swing*.34];
   bone(shoulder,elbow,.18,.18,cloth);bone(elbow,hand,.13,.14,flesh);p('ball',hand[0],hand[1],hand[2],.13,.12,.15,'9d9d7c');
  }
  if(near){
   p('bevel',0,1.53,.235,.23,.13,.13,'8a9276');
   p('box',0,1.49,.30,.125,.035,.025,'434b3d');
   for(let side of [-1,1])p('ball',side*.067,1.65,.285,.07,.047,.035,'c4c99d');
   p('box',-.14,1.11,.23,.09,.18,.022,'9d9a79');
  }
 }

 environment(){
  let b=this.static=blank(),X=this.X;
  const p=(...args)=>this.part(b,...args),box=(x,y,z,w,h,d,c,m=0,rx=0,ry=0,rz=0)=>p('box',x,y,z,w,h,d,c,m,rx,ry,rz),bev=(x,y,z,w,h,d,c,m=0,rx=0,ry=0,rz=0)=>p('bevel',x,y,z,w,h,d,c,m,rx,ry,rz);
  const xx=(x,z)=>this.xAt(x,z);
  const rail=(lane,a,bz,y,w,h,c,m=4)=>{
    const x1=xx(lane,a),x2=xx(lane,bz),z1=Z(a),z2=Z(bz),dx=x2-x1,dz=z2-z1;
    box((x1+x2)*.5,y,(z1+z2)*.5,w,h,Math.hypot(dx,dz)+.022,c,m,0,Math.atan2(dx,dz));
  };
  p('plane',0,-1.75,-23,300,1,320,'589f8a',7);
  // Lower staging apron, thick structural deck and outward-flaring combat span.
  box(0,-.46,Z(-10),X*2.095,.86,42*ZS,'7f8d86',2);
  box(0,-.053,Z(-10),X*2.06,.10,42*ZS,'77766b',3);
  for(let z=11;z<186;z+=3.5){
   let end=Math.min(186,z+3.5),mid=(z+end)*.5,wx=X*this.flare(mid);
   box(0,-.46,Z(mid),wx*1.34,.86,(end-z)*ZS+.007,'7d8c83',2);
   box(0,-.053,Z(mid),wx*1.292,.10,(end-z)*ZS-.002,'79786e',3);
  }
  for(let z=-24;z<180;z+=14){
   let w=z<11?X*2.035:X*this.flare(z)*1.26;
   box(0,.008,Z(z),w,.012,.052,'51564e',1);
   box(0,.011,Z(z)+.055,w,.011,.023,'94968b',2);
  }
  // Worn strips, cracks and patched tarmac rather than clean painted highway lines.
  for(let i=0;i<120;i++){
   let z=-17+hash(i*67)*194,x=(hash(i*71+2)-.5)*1.15;
   box(xx(x,z),.013,Z(z),.018+hash(i*7)*.09,.012,.13+hash(i*15)*.53,i%5?'696d64':'a0a398',3,0,(hash(i)*2-1)*.42);
  }
  for(let side of [-1,1]){
   let edge=side*.65,inner=side*.675,outer=side*1.025,lane=side*.845;
   // Dark raised curbs and weathered rails follow the flare. Stone posts add strong daylight shadows.
   for(let z=11;z<183;z+=4){
    let end=Math.min(z+4,183);
    rail(edge,z,end,.14,.22,.30,'a2a390',2);
    rail(edge,z,end,.57,.13,.15,'56625c',4);
    rail(edge,z,end,.79,.15,.11,'a3a79b',4);
   }
   for(let z=13;z<180;z+=7){
    let x=xx(edge,z);
    bev(x,.35,Z(z),.25,.73,.25,'b1b2a0',2);box(x,.49,Z(z)+.145,.21,.12,.04,'b5a26f',1);box(x,.045,Z(z),.43,.08,.46,'747e73',2);
   }
   for(let z=11;z<90;z+=3.5){
    const end=Math.min(90,z+3.5);
    for(let line of [inner,outer]){
     rail(line,z,end,-.24,.16,.27,'455a5a',4);rail(line,z,end,.085,.15,.10,'aeb6a7',4);rail(line,z,end,-.57,.22,.12,'647774',4);
    }
   }
   for(let z of [12,30,48,66,84]){
    let x=xx(lane,z),w=X*this.flare(z);
    box(x,-.36,Z(z),w*.36,.23,.25,'6a8580',4);box(x,-1.04,Z(z),w*.27,1.15,.34,'657971',2);
   }
   // A broad stone-and-metal landing bay holds the large numbered reward barrel.
   let z=82,w=X*this.flare(z),x=xx(lane,z);
   box(x,-.17,Z(z),w*.36,.34,13.9*ZS,'969b8b',2);
   for(let z0 of [11.3,76.5,87]){
    for(let side2 of [inner,outer]){
     let x0=xx(side2,z0);
     bev(x0,.33,Z(z0),.27,.69,.34,'b0b29f',2);box(x0,.46,Z(z0)+.18,.24,.09,.035,'d5ad47',1);
    }
   }
   for(let sx of [inner,outer])rail(sx,77,87,.52,.12,.13,'677773',4);
   for(let i=0;i<7;i++){let dy=w*.31/7;box(xx(lane,75.8)-w*.155+(i+.5)*dy,.027,Z(75.8),dy*.85,.033,.23,i%2?'c9a84e':'444c43',2)}
   for(let z=-25;z<9;z+=3){let x=xx(side*1.025,z);box(x,.11,Z(z),.20,.27,2.88*ZS,'a1aa99',2);if(z%2)bev(x,.36,Z(z),.22,.57,.27,'aeb4a4',2)}
  }
 }

 machinery(t,tm){
  const b=this.dynamic,X=this.X,side=t.side||Math.sign(t.x),extent=clamp(t.extent||13,13,78),p=(...a)=>this.part(b,...a),box=(...a)=>p('box',...a),bev=(...a)=>p('bevel',...a),cyl=(...a)=>p('cyl',...a);
  const stepLen=65/Math.max(1,t.steps||8);
  const slab=(za,zb,idx)=>{
   if(zb<=za+.08)return;
   const mid=(za+zb)/2,x=this.xAt(t.x,mid),z=Z(mid),w=X*this.flare(mid)*.31,dx=this.xAt(t.x,zb)-this.xAt(t.x,za),dz=Z(zb)-Z(za),yaw=Math.atan2(dx,dz),len=Math.hypot(dx,dz);
   box(x,-.025,z,w,.19,len,'325e73',4,0,yaw);
   box(x,.085,z,w*.91,.065,len*.92,idx%4===3?'c2a658':'4fa4ce',4,0,yaw);
   for(let sg of [-1,1])box(x+sg*w*.455,.12,z,.08,.13,len,'688184',4,0,yaw);
   box(x,.124,Z(za+.15),w*.88,.043,.055,'d0d4c5',4,0,yaw);
  };
  slab(11.3,Math.min(13,extent),0);
  let i=0;for(let zz=13;zz<extent;zz+=stepLen)slab(zz,Math.min(zz+stepLen,extent),++i);
  if(t.type==='bridge'){
   this.crate({...t,type:t.kind,z:78,locked:true},tm);
   const z=Z(t.z),x=this.xAt(t.x,t.z),w=X*this.flare(t.z)*.30,angle=tm*2.5+t.progress*1.8;
   cyl(x,.47,z,.92,w,.92,'236b97',4,0,0,Math.PI/2);
   for(let j=0;j<3;j++){let xx=x+(j-1)*w*.36;cyl(xx,.47,z,.96,.12,.96,'c7cfc2',1,0,0,Math.PI/2)}
   for(let j=0;j<12;j++){let a=j*TAU/12+angle;box(x,.47+Math.cos(a)*.45,z+Math.sin(a)*.45,w*.85,.06,.052,'82c1df',4,a,0,0)}
   cyl(x-w*.51,.47,z,.30,.16,.30,'3a4c4c',1,0,0,Math.PI/2);cyl(x+w*.51,.47,z,.30,.16,.30,'3a4c4c',1,0,0,Math.PI/2);
  }else this.crate(t,tm);
 }
 crate(t,tm){
  let b=this.dynamic,x=this.xAt(t.x,t.z),z=Z(t.z),w=this.X*this.flare(t.z)*.335,r=.78,green=t.type==='fighter',c=green?'407f7a':'c68e35',band=green?'a5b5a7':'aeb7ae',
   a=t.locked?0:-Z(t.z-78)/r+t.id*.7,cy=.80,p=(...args)=>this.part(b,...args);
  // A rolling, physically modeled stave barrel with metal hoops and wooden end caps.
  p('cyl',x,cy,z,r*2,w,r*2,c,5,0,0,Math.PI/2);
  for(let j=0;j<12;j++){let q=j*TAU/12+a,cc=green?(j%3?'4b9986':'347769'):(j%3?'dfaa48':'a97632');p('bevel',x,cy+Math.cos(q)*r*.94,z+Math.sin(q)*r*.94,w*.96,.055,.24,cc,5,q,0,0)}
  for(let i of [-.38,.38])p('cyl',x+i*w,cy,z,r*2.08,.105,r*2.08,band,1,0,0,Math.PI/2);
  for(let s of [-1,1]){p('cyl',x+s*w*.51,cy,z,r*1.78,.07,r*1.78,green?'73856b':'ae854c',5,0,0,Math.PI/2);p('cyl',x+s*w*.55,cy,z,r*.37,.05,r*.37,'666e60',1,0,0,Math.PI/2)}
  if(t.locked){p('bevel',x,.25,z+.43,w*1.11,.42,.23,'70604a',5);p('box',x,.36,z+.57,w*.90,.11,.04,'b3b29b',1);for(let s of [-1,1])p('box',x+s*w*.4,.26,z+.58,.12,.42,.05,'727f79',1)}
 }
 upload(batch,name){const gl=this.gl;for(let [key,arr] of Object.entries(batch)){let mesh=this.mesh[key][name];mesh.count=arr.length/20;if(!mesh.count)continue;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);let v=new Float32Array(arr);
   if(mesh.capacity<v.byteLength){mesh.capacity=Math.ceil(v.byteLength*1.3);gl.bufferData(gl.ARRAY_BUFFER,mesh.capacity,name==='static'?gl.STATIC_DRAW:gl.DYNAMIC_DRAW)}
   gl.bufferSubData(gl.ARRAY_BUFFER,0,v)}}
 drawMeshes(shadow=false){const gl=this.gl;for(let [key,m] of Object.entries(this.mesh)){if(shadow&&key==='plane')continue;for(let which of ['static','dynamic']){let q=m[which];if(q.count){gl.bindVertexArray(q.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,m.num,q.count)}}}gl.bindVertexArray(null)}
 render(state,W,H,dpr){
  if(this.lost)return false;
  const now=performance.now(),gap=now-this.lastRender;this.lastRender=now;
  if(gap>5&&gap<750)this.avgDt=this.avgDt*.91+gap*.09;
  if(++this.qualityCheck>16){this.qualityCheck=0;if(this.avgDt>29&&this.quality>.55)this.quality=Math.max(.55,this.quality-(this.avgDt>50?.22:.12));else if(this.avgDt<17.5&&this.quality<1)this.quality=Math.min(1,this.quality+.035)}
  this.resize(W,H,Math.max(.85,dpr*this.quality));let b=this.dynamic=blank(),tm=state.world;
  for(let t of state.zombies){if(t.type==='giant')this.actor(t,tm);else this.crowdActor(t,tm)}
  for(let t of state.supplies)this.machinery(t,tm);
  for(let t of state.players)this.actor(t,tm,true);
  // Gold tracer bolts are 3D emissive geometry. The 2D overlay adds the fast light streaks.
  for(let b0 of state.bullets){let z=Z(b0.z),x=this.xAt(b0.x,b0.z);this.part(b,'bevel',x,1.25,z,.055,.055,.94,'ffd47b',6,0,Math.atan2(-b0.vx*this.X,b0.vz*ZS),0)}
  if(state.muzzle>0){for(let t of state.players){this.part(b,'ball',this.xAt(t.x,t.z)-.115,1.84,Z(t.z)-1.62,.21,.20,.25,'fff0a5',6)}}
  this.upload(b,'dynamic');const gl=this.gl;
  if(this.shadows&&(this.frame===0||this.frame%(this.quality<.85?3:2)===0)){gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.viewport(0,0,this.sm,this.sm);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(this.sh);gl.uniformMatrix4fv(this.shVP,false,lightVP);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.2,1.3);this.drawMeshes(true);gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
  gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clearColor(.33,.55,.52,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.main);
  gl.uniformMatrix4fv(this.u.vp,false,this.vp);gl.uniformMatrix4fv(this.u.lightVP,false,lightVP);gl.uniform3fv(this.u.sun,sun);gl.uniform3fv(this.u.eye,eye);gl.uniform1f(this.u.tm,tm);gl.uniform1f(this.u.shadowEnabled,this.shadows?1:0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.depth);gl.uniform1i(this.u.shadowTex,0);this.drawMeshes();this.frame++;return true;
 }
}
window.Deadspan3D=Battlefield;
})();
