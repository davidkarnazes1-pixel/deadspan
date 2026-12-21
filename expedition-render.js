/* Deadspan Expedition: original, dependency-free WebGL2 scene. GPU-articulated characters,
   instanced scenery, directional shadows, procedural timber, water and fog. */
(function(global){
'use strict';
const PI=Math.PI,TAU=PI*2,DEPTH=.36,zn=z=>-z*DEPTH,clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=v=>{let l=Math.hypot(...v)||1;return v.map(x=>x/l)};
function matMul(a,b){let c=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)c[i*4+j]+=a[k*4+j]*b[i*4+k];return c}
function view(eye,target){let z=norm(sub(eye,target)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function persp(fov,asp,n,f){let t=1/Math.tan(fov/2),d=1/(n-f);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)*d,-1,0,0,2*f*n*d,0])}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])}
const EYE=[0,28,20],TARGET=[0,0,-13],VIEW=view(EYE,TARGET),SUN=norm([-0.52,.93,.30]),LVP=matMul(ortho(-36,36,-43,43,4,140),view([SUN[0]*71,SUN[1]*71,-25+SUN[2]*71],[0,0,-25]));
const BIOMES=[
 {kind:'forest',fog:'8fc3ad',water:'229b8d',rock:['52765a','718a60','586b4d'],canopy:['37883d','5e9b41','427e36','75a745','286f39'],deck:['9f805a','aa8a61','9a7952','b0936b','95734c'],rail:'796549',beam:'685744',land:'397b40'},
 {kind:'canyon',fog:'cfb897',water:'388c8d',rock:['b66e4b','c98b60','aa5e3f','dfa16b'],canopy:['8b8d47','ad9c65','647f45'],deck:['bb946a','c2a77e','b18c60','a78258'],rail:'987957',beam:'8b6346',land:'b47950'},
 {kind:'marsh',fog:'83bcb1',water:'33897d',rock:['55745c','647f56','718d5e'],canopy:['55883c','408362','829d4f','2e7855'],deck:['93785b','a68b65','8a7056','a48c6b'],rail:'647457',beam:'5f5c45',land:'567a49'},
 {kind:'snow',fog:'c9dfe6',water:'508ba8',rock:['9baeb6','c9d1d0','6f8796'],canopy:['53756d','4b7166','6b8884'],deck:['8e9da1','a6afb0','839a9e','b9c1bd'],rail:'778f98',beam:'697b84',land:'dfe9e6'},
 {kind:'coast',fog:'a1d5e9',water:'2d9dbf',rock:['b8b5a1','d1c4a1','9b9c83'],canopy:['618d55','7ca760','407d50'],deck:['b6b69d','a5ac9b','d0bd98','a7a89c'],rail:'778d91',beam:'83897b',land:'bdb598'},
 {kind:'harbor',fog:'b3cbd3',water:'477f90',rock:['818d87','98a2a0','697a7d'],canopy:['557e65','778d62'],deck:['929d9c','a0aaa4','899895','b1b9ac'],rail:'526f76',beam:'53666c',land:'828f94'},
 {kind:'autumn',fog:'d8c2a0',water:'418d92',rock:['827b63','a28a5c','6a7864'],canopy:['cc8a33','b76935','d7ab43','a45632','7f9850'],deck:['b39766','a88a61','c1a477','ad8e64'],rail:'8b7451',beam:'735a40',land:'a49058'},
 {kind:'storm',fog:'92adb0',water:'467e82',rock:['6b7e7a','758d88','4c676b'],canopy:['4c7762','667d62','416a54'],deck:['8e9180','9f9c82','807d71','b0a98f'],rail:'66776f',beam:'536462',land:'607b68'}
];
const rgbCache={};function rgb(s){s=s.replace('#','');return rgbCache[s]||(rgbCache[s]=[parseInt(s.slice(0,2),16)/255,parseInt(s.slice(2,4),16)/255,parseInt(s.slice(4,6),16)/255])}
function hash(n){let x=Math.sin(n*91.187+34.783)*43758.5453;return x-Math.floor(x)}
function tri(out,a,b,c,na,nb,nc){out.push(...a,...na,...b,...nb,...c,...nc)}
function quad(out,a,b,c,d,na,nb,nc,nd){tri(out,a,b,c,na,nb,nc);tri(out,a,c,d,na,nc,nd)}
const faces=[[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]];
function primitives(){
 let box=[],bevel=[],sphere=[],ballLow=[],cyl=[],cone=[],pine=[],torus=[],plane=[],body=[],limb=[],miniSphere=[],miniBody=[],miniLimb=[],leafy=[];
 for(const [n,u,v] of faces){
  const pt=(x,y)=>n.map((p,i)=>p*.5+u[i]*x+v[i]*y);
  quad(box,pt(-.5,-.5),pt(.5,-.5),pt(.5,.5),pt(-.5,.5),n,n,n,n);
  let vals=[-.5,-.39,.39,.5],q=(x,y)=>{let p=pt(x,y),c=p.map(q=>clamp(q,-.39,.39)),nn=norm(sub(p,c));return [c.map((a,i)=>a+nn[i]*.11),nn]};
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){let a=q(vals[i],vals[j]),b=q(vals[i+1],vals[j]),c=q(vals[i+1],vals[j+1]),d=q(vals[i],vals[j+1]);quad(bevel,a[0],b[0],c[0],d[0],a[1],b[1],c[1],d[1])}
 }
 function sp(out,segs,rings){
  let v=(i,j)=>{let ph=i*TAU/segs,th=j*PI/rings,n=[Math.sin(th)*Math.cos(ph),Math.cos(th),Math.sin(th)*Math.sin(ph)];return [n.map(x=>x*.5),n]};
  for(let i=0;i<segs;i++)for(let j=0;j<rings;j++){let a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);quad(out,a[0],b[0],c[0],d[0],a[1],b[1],c[1],d[1])}
 }
 sp(sphere,12,8);sp(ballLow,8,5);sp(miniSphere,6,3);
 function lathe(out,profile,segments,faceted=false){
  for(let j=0;j<profile.length-1;j++){
   const [y0,r0]=profile[j],[y1,r1]=profile[j+1],sl=(r1-r0)/Math.max(.0001,y1-y0);
   for(let i=0;i<segments;i++){let a=i*TAU/segments,b=(i+1)*TAU/segments,n=norm([Math.cos(a),-sl,Math.sin(a)]),m=norm([Math.cos(b),-sl,Math.sin(b)]),n2=faceted?norm(n.map((q,k)=>q+m[k])):n,m2=faceted?n2:m;
    let p=[r0*Math.cos(a),y0,r0*Math.sin(a)],q=[r0*Math.cos(b),y0,r0*Math.sin(b)],r=[r1*Math.cos(b),y1,r1*Math.sin(b)],s=[r1*Math.cos(a),y1,r1*Math.sin(a)];
    quad(out,p,q,r,s,n2,m2,m2,n2)
   }
  }
 }
 lathe(cyl,[[-.5,.5],[.5,.5]],12,true);lathe(cone,[[-.5,.50],[.5,0]],10,true);
 for(let i=0;i<12;i++){let a=i*TAU/12,b=(i+1)*TAU/12,p=[Math.cos(a)*.5,-.5,Math.sin(a)*.5],q=[Math.cos(b)*.5,-.5,Math.sin(b)*.5],r=[p[0],.5,p[2]],s=[q[0],.5,q[2]];tri(cyl,[0,-.5,0],q,p,[0,-1,0],[0,-1,0],[0,-1,0]);tri(cyl,[0,.5,0],r,s,[0,1,0],[0,1,0],[0,1,0])}
 lathe(body,[[-.5,.12],[-.38,.34],[-.08,.43],[.20,.50],[.37,.43],[.5,.08]],9);
 lathe(limb,[[-.5,.06],[-.4,.33],[-.02,.47],[.33,.43],[.5,.08]],8);
 lathe(miniBody,[[-.5,.18],[-.26,.38],[.21,.50],[.5,.17]],6);lathe(miniLimb,[[-.5,.13],[-.22,.39],[.25,.45],[.5,.12]],5);
 // Needle-cluster silhouette: tiered, subtly jagged crowns rather than a flat triangle.
 for(let k=0;k<3;k++){
  let y=-.5+k*.25,r=.5-k*.075;
  for(let j=0;j<11;j++){let a=j*TAU/11,b=(j+1)*TAU/11,ra=r*(.85+hash(j*23+k*11)*.26),rb=r*(.85+hash((j+1)%11*23+k*11)*.26),p=[ra*Math.cos(a),y+(j%2)*.035,ra*Math.sin(a)],q=[rb*Math.cos(b),y+((j+1)%2)*.035,rb*Math.sin(b)],t=[0,y+.40,0],nn=norm(cross(sub(q,p),sub(t,p)));if(nn[1]<0)nn=nn.map(v=>-v);tri(pine,p,q,t,nn,nn,nn)}
 }
 // Leaf sprays are small oriented diamond pairs, distributed over an irregular crown.
 for(let i=0;i<72;i++){
   const a=i*2.39996323,yy=1-2*(i+.5)/72,r=Math.sqrt(Math.max(0,1-yy*yy)),n=[Math.cos(a)*r,yy,Math.sin(a)*r];
   const rad=.43+.09*hash(i*13),p=n.map(v=>v*rad),u=norm(cross(Math.abs(n[1])>.9?[1,0,0]:[0,1,0],n)),v=cross(n,u),sz=.10+hash(i*9)*.095;
   const at=(a,b)=>p.map((x,j)=>x+u[j]*a*sz+v[j]*b*sz);
   const nn=norm(n.map((x,j)=>x+u[j]*(hash(i*7)-.5)*.65));
   quad(leafy,at(-1,0),at(0,-.68),at(1,0),at(0,.85),nn,nn,nn,nn);
 }
 function tor(i,j){let a=i*TAU/24,b=j*TAU/7,rad=.44+.055*Math.cos(b),p=[Math.cos(a)*rad,.055*Math.sin(b),Math.sin(a)*rad],n=[Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)];return [p,n]}
 for(let i=0;i<24;i++)for(let j=0;j<7;j++){let a=tor(i,j),b=tor(i+1,j),c=tor(i+1,j+1),d=tor(i,j+1);quad(torus,a[0],b[0],c[0],d[0],a[1],b[1],c[1],d[1])}
 quad(plane,[-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5],[0,1,0],[0,1,0],[0,1,0],[0,1,0]);
 return {box,bevel,sphere,ballLow,cyl,cone,pine,torus,plane,body,limb,miniSphere,miniBody,miniLimb,leafy};
}
const GLSL_HEAD=`#version 300 es
precision highp float;
`;
const propVertex=GLSL_HEAD+`
layout(location=0)in vec3 pos;layout(location=1)in vec3 normal;
layout(location=2)in vec4 m0;layout(location=3)in vec4 m1;layout(location=4)in vec4 m2;layout(location=5)in vec4 m3;layout(location=6)in vec4 tint;
uniform mat4 vp,lightVP;out vec3 wp,wn;out vec4 col,lp;
void main(){vec4 w=mat4(m0,m1,m2,m3)*vec4(pos,1.);wp=w.xyz;wn=normalize(m0.xyz*normal.x/max(dot(m0.xyz,m0.xyz),.00001)+m1.xyz*normal.y/max(dot(m1.xyz,m1.xyz),.00001)+m2.xyz*normal.z/max(dot(m2.xyz,m2.xyz),.00001));col=tint;lp=lightVP*w;gl_Position=vp*w;}`;
const actorVertex=GLSL_HEAD+`
layout(location=0)in vec3 pos;layout(location=1)in vec3 normal;layout(location=2)in vec4 tint;layout(location=3)in vec4 bone;
layout(location=4)in vec4 instance;layout(location=5)in vec4 anim;
uniform mat4 vp,lightVP;uniform float tm;out vec3 wp,wn;out vec4 col,lp;
vec3 rotX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
void main(){
 float phase=anim.x,move=anim.y,id=bone.w,g=sin(phase),a=0.;
 if(id>.5&&id<2.5)a=g*(id<1.5?1.:-1.)*.39*move;
 else if(id>2.5&&id<4.5)a=g*(id<3.5?-1.:1.)*.15*move;
 else if(id>4.5&&id<6.5)a=g*(id<5.5?1.:-1.)*.26*move;
 vec3 p=pos,n=normal;
 if(id>.5){p=rotX(p-bone.xyz,a)+bone.xyz;n=rotX(n,a);}
 float bob=abs(g)*.038*move;
 vec3 v=rotY(p*instance.z,instance.w)+vec3(instance.x,bob*instance.z,instance.y);
 wp=v;wn=rotY(n,instance.w);col=tint;
 // Slightly different shirts and skin tones per instance make the same mesh read as many people.
 float variant=anim.z;
 if(tint.a>12.5&&tint.a<14.5){
  float rank=mod(floor(variant+.5),8.);vec3 rankTint=vec3(.24,.66,.94);
  if(rank>.5)rankTint=vec3(.95,.20,.15);if(rank>1.5)rankTint=vec3(1.,.80,.13);if(rank>2.5)rankTint=vec3(.68,.32,.98);
  if(rank>3.5)rankTint=vec3(.18,.82,.48);if(rank>4.5)rankTint=vec3(1.,.46,.11);if(rank>5.5)rankTint=vec3(.85,.90,.99);if(rank>6.5)rankTint=vec3(.12,.86,.92);
  col.rgb=rankTint*(tint.a>13.5?.74:1.);col.a=2.;
 }
 if(tint.a>10.5&&tint.a<11.5){col.rgb*=vec3(.85+.24*sin(variant*6.28),.85+.35*cos(variant*8.1),.91+.32*sin(variant*5.7+1.));col.a=0.;}
 if(tint.a>11.5&&tint.a<12.5){col.rgb*=.85+.24*variant;col.a=0.;}
 if(anim.w>0.)col.rgb=mix(col.rgb,vec3(1.,.88,.55),.36*anim.w);
 lp=lightVP*vec4(v,1.);gl_Position=vp*vec4(v,1.);
}`;
const frag=GLSL_HEAD+`
in vec3 wp,wn;in vec4 col,lp;uniform vec3 eye,sun,fogTint;uniform float tm,shadowEnabled;uniform sampler2D shadowTex;out vec4 fragColor;
float hash(vec2 v){vec3 p=fract(vec3(v.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float shadow(vec3 n){vec3 p=lp.xyz/lp.w*.5+.5;if(shadowEnabled<.5||p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
 vec2 pix=vec2(1.)/vec2(textureSize(shadowTex,0));float b=max(.00165*(1.-dot(n,sun)),.0006),v=0.;
 for(int i=0;i<2;i++)for(int j=0;j<2;j++)v+=p.z-b<=texture(shadowTex,p.xy+(vec2(float(i),float(j))-.5)*pix*1.5).r?1.:0.;
 return mix(.48,1.,v/4.);
}
void main(){
 vec3 n=normalize(wn),base=col.rgb,eyeVec=normalize(eye-wp);
 float mat=col.a,rough=.68,em=0.;vec2 p=wp.xz;
 if(mat>8.5&&mat<9.5){ // foliage: soft needle and canopy mottling
  base*=.62+.48*noise(wp.xz*1.15+wp.y*.4)+.25*noise(wp.xz*6.+wp.y*2.);rough=.93;
 }else if(mat>7.5&&mat<8.5){ // deep river with traveling ripples
  float a=sin(p.x*.8+p.y*.51+tm*.55),b=sin(p.y*1.7-p.x*.6-tm*.8),g=noise(p*.55+vec2(tm*.05,-tm*.10));n=normalize(vec3(.07*a,.98,.12*b));base=col.rgb*(.48+.29*g+.13*a+.09*b);base+=.095*pow(max(0.,sin(p.y*3.7+a*.8+tm*.9)),18.);rough=.22;
 }else if(mat>6.5&&mat<7.5){ // glowing cyan recruitment glass
  float f=pow(max(dot(n,eyeVec),.0),.48);base*=.92+.26*f;float shine=pow(max(0.,sin(wp.y*12.-tm*2.)),12.);base+=vec3(.07,.14,.19)*shine;em=.55;rough=.22;
 }else if(mat>5.5&&mat<6.5){em=1.;rough=.2;}
 else if(mat>4.5&&mat<5.5){ // stained timber grain running along each board
  float w=noise(vec2(wp.x*.75,wp.z*13.+wp.y*8.)),fine=noise(vec2(wp.x*3.,wp.z*42.+wp.y*17.)),m=noise(p*.57);
  float bands=pow(max(0.,sin(wp.z*40.+wp.x*.8+5.*noise(p*.22))),13.);base*=.73+.27*w+.20*fine+.15*m-.12*bands;rough=.84;
 }else if(mat>3.5&&mat<4.5){ // rocks and weathered masonry
  base*=.84+.22*noise(p*2.+wp.y*.5);rough=.94;
 }else if(mat>2.5&&mat<3.5){ // oxidized metal
  base*=.85+.20*noise(p*4.+wp.y*2.);rough=.39;
 }else if(mat>1.5&&mat<2.5){rough=.28;base*=.87+.18*noise(p*7.+wp.y);}
 else if(mat>.5&&mat<1.5){rough=.34;}
 float nd=max(dot(n,sun),0.),sh=shadow(n),spec=pow(max(dot(n,normalize(sun+eyeVec)),0.),mix(75.,9.,rough))*(1.-rough)*sh;
 vec3 ambient=vec3(.89,.94,1.)*(.29+.19*max(n.y,0.));vec3 direct=vec3(1.,.96,.84)*(.91*nd*sh);
 vec3 lit=base*(ambient+direct)+spec*vec3(1.,.92,.72)*.51;
 lit=mix(lit,base*1.20,em);
 float d=length(eye-wp);vec3 fog=fogTint;float haze=smoothstep(48.,140.,d)*.38;lit=mix(lit,fog,haze);fragColor=vec4(clamp(lit,0.,1.),1.);
}`;
const shadowFrag=GLSL_HEAD+`void main(){}`;
function program(gl,vert,fr){
 function c(type,s){let sh=gl.createShader(type);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
 let p=gl.createProgram();gl.attachShader(p,c(gl.VERTEX_SHADER,vert));gl.attachShader(p,c(gl.FRAGMENT_SHADER,fr));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
}
function matrix(sx,sy,sz,rx=0,ry=0,rz=0){
 let a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz);
 return [c*e*sx,(a*f+b*d*e)*sx,(b*f-a*d*e)*sx,0,-c*f*sy,(a*e-b*d*f)*sy,(b*e+a*d*f)*sy,0,d*sz,-b*c*sz,a*c*sz,0]
}
// Model each character once as colored triangle geometry. Bones are deformed on the GPU,
// meaning a dense horde is only one instanced draw per animated model type.
function model(prim,kind){
 const out=[],isPlayer=kind==='fighter',giant=kind==='brute',armored=kind==='armored',runner=kind==='runner',S=(c)=>rgb(c);
 function part(shape,x,y,z,sx,sy,sz,color,mat=0,rx=0,ry=0,rz=0,bone=0,pivot=[0,0,0]){
  let a=matrix(sx,sy,sz,rx,ry,rz),v=prim[shape],c=S(color);
  for(let k=0;k<v.length;k+=6){
   let p=[v[k],v[k+1],v[k+2]],n=[v[k+3],v[k+4],v[k+5]];
   let q=[a[0]*p[0]+a[4]*p[1]+a[8]*p[2]+x,a[1]*p[0]+a[5]*p[1]+a[9]*p[2]+y,a[2]*p[0]+a[6]*p[1]+a[10]*p[2]+z];
   let nn=norm([a[0]*n[0]/(sx*sx)+a[4]*n[1]/(sy*sy)+a[8]*n[2]/(sz*sz),a[1]*n[0]/(sx*sx)+a[5]*n[1]/(sy*sy)+a[9]*n[2]/(sz*sz),a[2]*n[0]/(sx*sx)+a[6]*n[1]/(sy*sy)+a[10]*n[2]/(sz*sz)]);
   out.push(...q,...nn,...c,mat,...pivot,bone)
  }
 }
 function bone(a,b,w,d,color,id,pivot,shape='limb',mat=0){
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],mid=a.map((v,i)=>(v+b[i])*.5),len=Math.hypot(dx,dy,dz)+w*.15;
  part(shape,...mid,w,len,d,color,mat,Math.atan2(-dz,-dy),0,Math.atan2(dx,Math.hypot(dy,dz)),id,pivot)
 }
 let skin=isPlayer?'d6b89a':giant?'9b9a7c':'b3b49d',shadowSkin=isPlayer?'af967c':giant?'6d7162':'858a7f',pants=isPlayer?'354e6b':giant?'393733':'454950',cloth=isPlayer?'4899d6':armored?'56686d':runner?'a84434':'9a594a',boot=isPlayer?'233447':'302f2a';
 const ball=giant||isPlayer?'sphere':'ballLow';
 // Flexible legs with distinct boots and ankle joint.
 let hipY=giant?.87:.90,hipX=giant?.20:.12;
 for(let side of [-1,1]){
  let id=side<0?1:2,pivot=[side*hipX,hipY,0],knee=[side*(hipX+.018),.49,.06],foot=[side*(hipX+.035),.11,-.02],th=giant?.28:.185,sh=giant?.24:.145;
  bone(pivot,knee,th,th*.98,pants,id,pivot,'limb',isPlayer?0:12);bone(knee,foot,sh,sh*.96,pants,id,pivot,'limb',isPlayer?0:12);
  part(giant?'bevel':'ballLow',foot[0],.10,.06,giant?.24:.18,.19,giant?.37:.30,boot,1,0,0,0,id,pivot);
  if(isPlayer)part('bevel',knee[0],.50,.14,.18,.19,.16,'7092a0',2,0,0,0,id,pivot);
 }
 part('body',0,.87,0,giant?.64:.36,.32,giant?.44:.27,pants,isPlayer?0:12);
 part('body',0,1.19,.03,giant?.82:.43,giant?.69:.57,giant?.53:.30,giant?skin:cloth,isPlayer?0:giant?0:11,.08);
 if(isPlayer){
  part('bevel',0,1.22,.14,.39,.42,.19,'34638b',2);part('bevel',0,1.22,-.15,.40,.40,.18,'295171',2);
  part('bevel',0,1.25,-.27,.33,.31,.16,'46695d');part('box',0,1.26,-.36,.22,.09,.032,'86b69a',14);
  for(let s of [-1,1]){part('bevel',s*.16,1.03,.12,.12,.13,.17,'9ea78c');part('bevel',s*.15,1.39,-.13,.10,.15,.22,'85aaa9',2)}
  part('bevel',0,.99,.04,.40,.085,.30,'293b3f',2);
 }else if(giant){
  part(ball,-.20,1.32,.23,.46,.35,.29,skin);part(ball,.20,1.32,.23,.46,.35,.29,skin);
  part('body',0,1.05,.17,.57,.35,.31,'b9a07e');
  part('bevel',-.31,1.25,.20,.15,.53,.12,'ce7948',2,0,0,-.12);
  part('bevel',.31,1.25,.20,.15,.53,.12,'ce7948',2,0,0,.12);
  part('bevel',0,.97,.22,.64,.13,.13,'5b5143',3);part('bevel',0,.97,.31,.16,.11,.08,'abb19d',1);
  part('bevel',0,1.25,-.23,.62,.41,.13,'985c3b',3);
  part('box',0,1.38,.292,.45,.07,.06,'5e493b',2);part('bevel',.0,1.27,.31,.22,.26,.09,'d0824e',3);
  part('bevel',-.30,1.42,.05,.27,.15,.37,'a69b7d',2,0,0,-.2);part('bevel',.30,1.42,.05,.27,.15,.37,'a69b7d',2,0,0,.2);
 }else{
  part('body',-.11,1.23,.16,.20,.33,.13,runner?'b96a48':'b2a189',11,.13);
  part('box',.10,1.30,.178,.15,.05,.028,'563d36',0,0,0,-.33);
  if(armored){part('bevel',0,1.23,.17,.42,.35,.13,'4c565f',2);part('bevel',0,1.23,-.15,.39,.37,.15,'535a60',2);for(let a of [-1,1])part('bevel',a*.205,1.45,.04,.21,.12,.23,'737c80',2);part('box',0,1.28,.25,.23,.055,.046,'c5a271',2)}
  part('ballLow',.08,1.06,.15,.16,.17,.09,shadowSkin,12);
  part('box',0,.98,.021,.38,.065,.29,'4d4b3f');
 }
 // Arms are actually articulated, not painted animation frames.
 for(let s of [-1,1]){
  let shoulder=[s*(giant?.46:.23),1.40,.03],elbow,hand,id=s<0?3:4;
  if(isPlayer){elbow=[s*.29,1.20,.21];hand=s<0?[-.045,1.31,.46]:[.10,1.30,.40]}
  else{elbow=[s*(giant?.59:.32),giant?1.13:1.13,.16];hand=[s*(giant?.56:.30),giant?1.02:1.19,giant?.38:.49]}
  let a=giant?.35:.19,bb=giant?.29:.14,piv=shoulder,code=isPlayer?0:id;
  part(ball,shoulder[0],shoulder[1],shoulder[2],giant?.40:.24,giant?.32:.24,giant?.37:.24,isPlayer?cloth:giant?skin:cloth,isPlayer?0:giant?0:11,0,0,0,code,piv);
  bone(shoulder,elbow,a,a*.94,isPlayer?cloth:giant?skin:cloth,code,piv,'limb',isPlayer?0:giant?0:11);
  bone(elbow,hand,bb,bb*.92,isPlayer?'527381':skin,code,piv,'limb',isPlayer?0:12);
  part(ball,...hand,giant?.24:.14,giant?.24:.13,giant?.26:.13,isPlayer?'303f40':shadowSkin,0,0,0,0,code,piv);
  if(giant){part('bevel',shoulder[0]+s*.04,1.49,-.045,.34,.16,.36,'677768',2,0,0,-s*.23,code,piv);part('bevel',hand[0],hand[1]+.08,hand[2]-.04,.25,.135,.23,'6a6353',3,0,0,0,code,piv)}
 }
 // Head, jaw and separate face features.
 part('limb',0,1.50,.06,giant?.29:.17,.24,giant?.26:.17,shadowSkin);
 part(ball,0,1.68,.11,giant?.37:.30,giant?.42:.37,giant?.35:.32,skin,0,.09);
 if(isPlayer){
  part('sphere',0,1.79,.07,.42,.33,.39,'527e88',13);
  part('bevel',0,1.72,.22,.36,.10,.14,'233f46',1);part('bevel',0,1.74,-.08,.24,.08,.09,'8ab7b2',14);
  for(let s of [-1,1])part('sphere',s*.175,1.73,.064,.08,.15,.10,'385864',1);
  // Compact, fictional carbine. No identifiable real-world weapon model.
  part('bevel',.08,1.31,.43,.13,.15,.54,'2d3f45',2);part('box',.08,1.34,.57,.11,.11,.32,'7ea8ae',2);
  part('cyl',.08,1.33,.81,.065,.30,.065,'31474d',2,PI/2);part('cyl',.08,1.33,.97,.077,.09,.077,'8cadaa',2,PI/2);
  part('bevel',.08,1.19,.40,.12,.19,.15,'20343a',2);part('box',.08,1.43,.40,.08,.047,.08,'93c5c4',1)
 }else{
  part(ball,0,1.80,.08,giant?.36:.29,.13,giant?.32:.30,armored?'667780':'4e4b40');if(armored)part('bevel',0,1.79,.09,.34,.18,.34,'67747b',2);
  part(ball,0,1.56,.22,giant?.30:.24,.19,.17,shadowSkin);
  for(let s of [-1,1]){
   part('ballLow',s*(giant?.105:.075),1.69,.251,.079,.061,.048,'515e4f');
   part('ballLow',s*(giant?.105:.075),1.69,.281,.047,.037,.035,runner?'ffa37d':'e5e4cc',6);
   if(giant)part('ballLow',s*.18,1.65,.12,.075,.105,.087,skin)
  }
  part('ballLow',0,1.64,.281,.075,.077,.064,skin);part('box',0,1.55,.28,giant?.19:.13,.05,.022,'38493b');part('box',0,1.57,.288,.10,.018,.024,'b7b69c');
 }
 return out;
}
function uniforms(gl,p){const u={};for(let k of ['vp','lightVP','eye','sun','fogTint','tm','shadowTex','shadowEnabled'])u[k]=gl.getUniformLocation(p,k);return u}
class GorgeRenderer{
 constructor(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,depth:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!gl)throw Error('WebGL2 unavailable');
  this.canvas=canvas;this.gl=gl;this.propP=program(gl,propVertex,frag);this.actorP=program(gl,actorVertex,frag);this.propShadow=program(gl,propVertex,shadowFrag);this.actorShadow=program(gl,actorVertex,shadowFrag);
  this.propU=uniforms(gl,this.propP);this.actorU=uniforms(gl,this.actorP);this.psU=uniforms(gl,this.propShadow);this.asU=uniforms(gl,this.actorShadow);
  this.prim=primitives();this.props={};this.models={};
  for(let [key,data] of Object.entries(this.prim)){
   const geo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,geo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
   const make=()=>{let vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,geo);
    for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)}
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=2;i<7;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,80,(i-2)*16);gl.vertexAttribDivisor(i,1)}gl.bindVertexArray(null);
    return{vao,buf,count:0,capacity:0}};
   this.props[key]={verts:data.length/6,bridge:make(),landscape:make(),moving:make()};
  }
  for(const k of ['walker','walkerFar','fighter','brute','armored','runner']){
   let data=model(k==='walkerFar'||k==='runner'||k==='armored'?{...this.prim,ballLow:this.prim.miniSphere,limb:this.prim.miniLimb,body:this.prim.miniBody}:this.prim,k),geo=gl.createBuffer(),buf=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,geo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
   for(let [idx,size,offset] of [[0,3,0],[1,3,12],[2,4,24],[3,4,40]]){gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,size,gl.FLOAT,false,56,offset)}
   gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=4;i<6;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,(i-4)*16);gl.vertexAttribDivisor(i,1)}
   gl.bindVertexArray(null);this.models[k]={verts:data.length/14,vao,buf,count:0,capacity:0};
  }
  this.sm=1024;this.depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.depth);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,this.sm,this.sm,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  this.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.depth,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);this.shadow=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  this.biome=0;this.marching=false;this.eye=EYE;this.W=0;this.H=0;this.quality=.86;this.avg=16.7;this.qTick=0;this.last=0;this.frames=0;this.resolution=0;this.lost=false;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});canvas.addEventListener('webglcontextrestored',()=>location.reload());
 }
 newBatch(){return Object.fromEntries(Object.keys(this.prim).map(k=>[k,[]]))}
 XAt(x,z){return x*this.X}
 resize(W,H){
  if(W<=0||H<=0)return;
  const px=Math.max(.76,Math.min(1.55,devicePixelRatio||1)*this.quality),ww=Math.round(W*px),hh=Math.round(H*px);
  if(this.canvas.width!==ww||this.canvas.height!==hh){this.canvas.width=ww;this.canvas.height=hh}
  if(this.W===W&&this.H===H)return;
  this.W=W;this.H=H;const aspect=W/H,fov=48*PI/180;
  this.projection=persp(fov,aspect,.25,235);this.vp=matMul(this.projection,VIEW);this.X=aspect*.90*(-VIEW[14])*Math.tan(fov/2);
  this.X=Math.max(4.15,this.X);this.buildWorld();this.frames=0;
 }
 project(x,z,y=0){
  let p=this.XAt(x,z),k=zn(z),a=this.vp,w=a[3]*p+a[7]*y+a[11]*k+a[15];return{x:(.5+.5*(a[0]*p+a[4]*y+a[8]*k+a[12])/w)*this.W,y:(.5-.5*(a[1]*p+a[5]*y+a[9]*k+a[13])/w)*this.H,q:clamp(-VIEW[14]/w,.37,1.4)}
 }
 part(b,k,x,y,z,sx,sy,sz,c,m=0,rx=0,ry=0,rz=0){const t=matrix(sx,sy,sz,rx,ry,rz),v=rgb(c);b[k].push(...t,x,y,z,1,...v,m)}
 fillSlot(slot,arr){const gl=this.gl,v=new Float32Array(arr);gl.bindBuffer(gl.ARRAY_BUFFER,slot.buf);if(slot.capacity<v.byteLength){slot.capacity=Math.ceil(v.byteLength*1.35)+64;gl.bufferData(gl.ARRAY_BUFFER,slot.capacity,gl.DYNAMIC_DRAW)}if(v.length)gl.bufferSubData(gl.ARRAY_BUFFER,0,v);slot.count=arr.length}
 uploadProps(b,which){for(let [k,arr] of Object.entries(b)){let s=this.props[k][which];this.fillSlot(s,arr);s.count=arr.length/20}}
 uploadModels(actors){for(let [k,arr] of Object.entries(actors)){let s=this.models[k];this.fillSlot(s,arr);s.count=arr.length/8}}
 buildWorld(){
  let b=this.newBatch(),land=this.newBatch(),X=this.X;
  const p=(...args)=>this.part(b,...args),q=(...args)=>this.part(land,...args),box=(...x)=>p('box',...x),bevel=(...x)=>p('bevel',...x);
  const biome=BIOMES[this.biome%BIOMES.length],k=biome.kind,wo=biome.deck;
  const choose=(a,i)=>a[Math.abs(i)%a.length];
  // Broad daylight vista below a physical elevated bridge. Each chapter changes the entire landscape.
  const waterDepth=k==='marsh'?-5.2:k==='harbor'?-5.8:-10.8;
  q('plane',0,waterDepth,-26,250,1,250,biome.water,8);
  for(const side of [-1,1]){
   for(let i=0;i<19;i++){
    let z=-60+i*7.2,x=side*(X+10+hash(i*17+side)*9),yy=waterDepth+hash(i*27+side)*2;
    if(k==='canyon'||k==='coast'){
     let tall=k==='canyon'?9+hash(i*7)*9:6+hash(i*11)*7;
     q('bevel',x+side*2,yy+tall*.32,z,12+hash(i*3)*7,tall,9+hash(i*19)*5,choose(biome.rock,i),4,0,hash(i*12)*.39);
     for(let j=0;j<3;j++)q('box',x+side*2,yy+tall*.55-j*1.6,z,12+hash(i*3)*7.15,.17,9+hash(i*19)*5.15,choose(biome.rock,i+j+1),4,0,hash(i*12)*.39);
     q('bevel',x-side*3,yy-1,z,7,4,10,choose(biome.rock,i+1),4,0,hash(i*3)*PI);
    }else if(k==='harbor'){
     q('box',x+side*1.5,yy+1,z,13,3,9,'8a9691',4);
     if(i%2===0){let h=4+hash(i*15)*5;q('box',x+side*2,yy+h*.5+2,z,8,h,6,choose(biome.rock,i),4);for(let j=0;j<4;j++)q('box',x-side*2.05,yy+2.8+j*.8,z,0.06,.39,3.5,'3f6370',2)}
     else for(let j=0;j<2;j++){q('box',x-side*1.6,yy+3.5+j*1.7,z,4,1.65,6,choose(['b57d49','577d7c','9d5750','afa46c'],i+j),3);for(let l=0;l<5;l++)q('box',x-side*3.64,yy+3.5+j*1.7,z-2.4+l*1.2,.06,1.5,.09,'596f70',2)}
    }else{
     q('sphere',x,yy-2,z,15+hash(i*3)*9,7+hash(i*19)*8,12+hash(i*7)*8,choose(biome.rock,i),4,0,hash(i*12)*PI);
     q('sphere',x+side*3,yy+.3,z+1.3,12,3.1,11,biome.land,k==='snow'?4:9)
    }
   }
   const trees=k==='harbor'?10:k==='canyon'?23:k==='coast'?34:57;
   for(let i=0;i<trees;i++){
    let row=Math.floor(i/9),z=12-row*9.3+(hash(i*7+side)-.5)*9,x=side*(X+4.0+(i%9)*2.15+hash(i*19+side)*1.8);
    let h=(k==='canyon'?3.4:k==='marsh'?8:k==='coast'?7:9)+hash(i*11+side)*(k==='canyon'?2.1:8.5);
    let base=waterDepth-.9+Math.min(3.5,(Math.abs(x)-X)*.19)+hash(i*23)*1.2,w=(2.5+hash(i*31)*2.5),c=choose(biome.canopy,i+side+5);
    if(k==='canyon'){q('sphere',x,base+1.4,z,w*.75,1.4,w*.65,c,9);continue}
    if(k==='harbor'){q('sphere',x,base+1.5,z,w*.75,2,w*.9,c,9);continue}
    q('cyl',x,base+h*.39,z,.29+h*.014,h*.78,.29+h*.014,k==='snow'?'7d7a69':'796343',5);
    if(k==='snow'||(k==='storm'&&i%2===0)){
      q('pine',x,base+h*.58,z,w,h*.63,w,c,9,0,hash(i*31)*TAU);q('pine',x,base+h*.85,z,w*.64,h*.46,w*.64,c,9,0,hash(i*7)*TAU);
      if(k==='snow'){q('pine',x,base+h*.69,z,w*.90,h*.48,w*.9,'dce8e3',4);q('cone',x,base+h*.96,z,w*.42,h*.33,w*.42,'edf3ed',4)}
    }else if(k==='marsh'){
      q('sphere',x,base+h*.74,z,w*.68,h*.50,w*.8,c,9);q('sphere',x,base+h*.88,z-.4,w*.47,h*.31,w*.53,choose(biome.canopy,i+1),9);
      for(let j=0;j<3;j++)q('sphere',x+Math.cos(j*2.5)*w*.22,base+h*.55,z+Math.sin(j*2.5)*w*.22,w*.24,h*.36,w*.23,'7b976a',9);
    }else{
      // Rounded multi-lobed oak crowns rather than uniform polygonal cones.
      q('sphere',x,base+h*.80,z,w*.96,h*.39,w*.92,c,9);
      q('leafy',x,base+h*.80,z,w*1.12,h*.47,w*1.07,choose(biome.canopy,i+2),9,0,hash(i*35)*TAU);
      for(let j=0;j<4;j++){let a=j*1.57+hash(i)*3.1,xx=x+Math.cos(a)*w*.29,zz=z+Math.sin(a)*w*.29,yy=base+h*(.72+hash(j+i)*.12),color=choose(biome.canopy,i+j);
       q('cyl',x+Math.cos(a)*w*.13,base+h*.55,z+Math.sin(a)*w*.13,.19,h*.30,.19,'76664d',5,Math.sin(a)*.44,0,-Math.cos(a)*.44);
       q('ballLow',xx,yy,zz,w*.65,h*.25,w*.58,color,9);
       q('leafy',xx,yy,zz,w*.82,h*.34,w*.76,color,9,hash(i+j)*.5,hash(j*39+i)*TAU);
      }
    }
   }
   for(let i=0;i<32;i++){
    let z=11-i*2.4,x=side*(X+3+hash(i*61)*8),y=waterDepth+.7+hash(i*27)*2.2;
    if(k==='coast'||k==='canyon'||k==='snow')q('ballLow',x,y,z,1.5+hash(i)*3,1+hash(i*7)*2,2.2+hash(i*9)*2,choose(biome.rock,i),4);
    else if(k!=='harbor')q('ballLow',x,y,z,1.5+hash(i)*2.8,1+hash(i*7)*1.8,1.6+hash(i*9)*2,choose(biome.canopy,i),9)
   }
   // Landmarks that make the scenery identifiable while the army marches.
   if(k==='harbor'){for(let i=0;i<3;i++){let x=side*(X+11),z=-8-i*18,y=waterDepth+10;
      q('box',x,y-2,z,.52,12,.52,'ccaa55',3);q('box',x-side*3.4,y+4,z,7,.38,.38,'ccaa55',3);q('box',x-side*6.3,y+1.6,z,.05,4.5,.05,'454b49',2);q('box',x-side*6.3,y-.6,z,.43,.23,.43,'a6915a',2)}}
   if(k==='coast'){let x=side*(X+11),z=-29,y=waterDepth+10;q('cyl',x,y-2,z,2.0,14,2.0,'d6ded9',4);q('cyl',x,y+4,z,2.4,1,2.4,'bc6a53',2);q('cyl',x,y+5,z,1.65,1.1,1.65,'fff1b7',6);q('cone',x,y+6,z,2.7,1.6,2.7,'987151',4)}
  }
  const wood=wo,stone=k==='harbor'||k==='snow'||k==='coast';
  function lane(a,c,z0,z1,type){
   const width=(c-a)*X,x=(a+c)*X*.5,zmid=(z0+z1)*.5,len=(z1-z0)*DEPTH;
   box(x,-.32,zn(zmid),width+.05,.55,len,biome.beam,stone?4:5);
   box(x,-.08,zn(zmid),width-.02,.14,len,type==='conveyor'?'516568':biome.beam,type==='conveyor'?3:stone?4:5);
   for(let t=z0;t<z1;t+=2.08){let end=Math.min(z1,t+2.08),mid=(end+t)*.5,cc=wood[Math.floor(hash(t*8+a*33)*wood.length)];
    const thick=(end-t)*DEPTH;
    if(type==='conveyor'){
     box(x,.018,zn(mid),width*.94,.05,thick*.89,'476c75',3);
     p('cyl',x,.085,zn(mid),.14,width*.88,.14,'a0bdb4',2,0,0,PI/2)
    }else{
     box(x,.003,zn(mid),width-.035,.062,thick-.027,cc,stone?4:5);
     if(hash(t*12)>.43){let shift=(hash(t*16)-.5)*width*.75;box(x+shift,.041,zn(mid),.020,.014,thick*.65,biome.beam,stone?4:5)}
     for(let side of [-1,1]){p('cyl',x+side*(width*.45),.041,zn(mid),.043,.016,.043,'5c5b51',2)}
    }
   }
   // Thick longitudinal runners visible through the river gap.
   for(let xx of [a+.05,c-.05])box(xx*X,-.47,zn(zmid),.22,.34,len,biome.beam,stone?4:5);
  }
  if(this.marching)lane(-1.035,1.035,-23,207,'deck');else{lane(-1.035,1.035,-23,19,'deck');lane(-1.035,-.445,19,177,'conveyor');lane(-.410,.065,19,177,'cache');lane(.105,1.035,19,177,'enemy')}
  function rail(x,z0,z1,side){
   const xx=x*X,mid=(z0+z1)*.5,len=(z1-z0)*DEPTH;
   box(xx,.13,zn(mid),.16,.14,len,biome.rail,stone?4:5);
   for(let z=z0;z<=z1;z+=6.0){
    const zz=zn(z),hh=.82+hash(z*17+x)*.15;
    bevel(xx,hh*.5,zz,.18,hh,.20,biome.rail,stone?4:5);
    p('cyl',xx,hh*.81,zz,.23,.085,.23,'c9b797',5);
    p('cyl',xx,hh*.69,zz,.225,.07,.225,'c0ae8f',5);
    bevel(xx,hh,zz,.24,.10,.24,'75634c',5)
   }
   box(xx,.66,zn(mid),.057,.055,len,'b6a081',5);box(xx,.39,zn(mid),.047,.052,len,'b4a58d',5);
  }
  rail(-1.035,-23,this.marching?207:177,-1);rail(1.035,-23,this.marching?207:177,1);
  if(!this.marching){for(let x of [-.445,-.410,.065,.105])rail(x,19,177,Math.sign(x));
  // Brass conveyor lip and painted orientation marks on the broad apron.
  box(-.74*X,.064,zn(18.8),X*.54,.10,.23,'c7aa6c',3);
  for(let i=0;i<8;i++){let sx=X*.51/8;box(-.74*X-X*.255+(i+.5)*sx,.123,zn(18.8),sx*.8,.018,.19,i%2?'e4c46a':'344d49',2)}
  for(let z of [12,5,-2,-9]){box(-.74*X,.045,zn(z),.41,.016,.09,'8fe8d5',6);box(-.74*X-.15,.045,zn(z)+.095,.09,.016,.30,'7edbc9',6,0,.67);box(-.74*X+.15,.045,zn(z)+.095,.09,.016,.30,'7edbc9',6,0,-.67)}
  }
  for(let z of [20,46,72,98,124,150]){for(let x of [-.74,-.16,.57]){box(x*X,-.76,zn(z),X*.28,.31,.36,'5e4c3e',5);box(x*X,-4.0,zn(z),.39,6.8,.43,'5e5243',5)}}
  this.uploadProps(b,'bridge');this.uploadProps(land,'landscape');
 }
 makeGate(b,g,world){
  let p=(...args)=>this.part(b,...args),x=g.x*this.X,z=zn(g.z),w=this.X*.53,y=.84,h=1.50;
  p('bevel',x,y,z,w,h,.23,g.amount<0?'ca423c':g.amount>1?'367fe7':'259ee9',7);
  p('box',x,y+.61,z,w*.91,.09,.30,g.amount<0?'ffae8e':'c6faff',6);
  p('box',x,y-.63,z,w*.91,.084,.30,g.amount<0?'f7756c':'65dcff',6);
  for(let s of [-1,1]){p('bevel',x+s*w*.47,y,z,.10,h,.28,g.amount<0?'b83d36':'71c9ed',2);p('box',x+s*w*.46,y,z+.135,.045,h*.78,.025,g.amount<0?'ffab95':'d9faff',6)}
  p('bevel',x,.14,z,w*1.04,.15,.35,'3c6c75',3);
  if(g.amount>1){for(let s of [-1,1])p('box',x+s*.24,y+.40,z+.135,.10,.07,.03,'ffd99b',6)}
 }
 makeCache(b,t,world,level){
  let p=(...args)=>this.part(b,...args),x=t.x*this.X,z=zn(t.z),w=this.X*.405,h=1.72,col=t.hit>0?'e9c982':'bc8843';
  // A unique armored energy capsule, inset bands and a hovering fictional upgrade weapon.
  p('cyl',x,h*.5,z,w,h,w*.80,col,3);
  p('cyl',x,1.58,z,w*1.04,.16,w*.85,'e9c472',2);p('cyl',x,.15,z,w*1.04,.20,w*.85,'d0aa61',2);
  for(let j=0;j<10;j++){let a=j*TAU/10,xx=x+Math.cos(a)*w*.46,zz=z+Math.sin(a)*w*.37;p('bevel',xx,.90,zz,.13,1.38,.16,j%3?'9e703f':'d1a45b',3,0,-a)}
  p('bevel',x,.94,z+w*.38,w*.79,.73,.075,'896b42',3);
  p('torus',x,1.74,z,w*1.15,.28,w*.98,'ffdf83',6);
  p('torus',x,1.78,z,w*1.02,.12,w*.85,'ffefb2',6);
  let y=2.22+Math.sin(world*3.2+t.id)*.10,spin=Math.sin(world*.8)*.24,weaponColor=['8ee99e','79d9ff','6df2cf','b99cff','ffb875'][Math.min(4,Math.max(0,level))],c='35576a';
  const part=(k,xx,yy,zz,sx,sy,sz,col,m=0,ry=0)=>p(k,x+xx,y+yy,z+zz,sx,sy,sz,col,m,0,ry+spin);
  part('bevel',-.06,0,0,w*.75,.21,.26,c,2);
  part('box',w*.34,.01,0,w*.42,.10,.13,'95b3b0',2);
  part('box',w*.55,.015,0,.28,.11,.15,weaponColor,6);
  part('bevel',-w*.42,.02,0,w*.24,.25,.24,'325264',2);
  part('bevel',-.07,-.16,0,.17,.24,.20,'354b4b',2);
  part('box',w*.08,.13,0,.25,.055,.16,weaponColor,6);
 }
 actorArray(state){
  let a={walker:[],walkerFar:[],fighter:[],brute:[],armored:[],runner:[]};
  for(const t of state.zombies){
   // Frustum trim only outside the visible horizon. All units remain in the simulation.
   if(t.z>174||t.z<-9)continue;
   let k=t.type==='giant'?'brute':t.type==='armored'?'armored':t.type==='runner'?'runner':t.z>(this.quality<.75?22:41)?'walkerFar':'walker',size=t.type==='giant'?3.15:t.type==='runner'?.98:t.type==='armored'?1.17:1.05;
   let phase=state.world*(t.type==='giant'?4.8:t.type==='runner'?11:7.6)+t.phase,variant=hash(t.id*13);
   a[k].push(t.x*this.X,zn(t.z),size,Math.sin(t.id*17.3)*.12,phase,1,variant,clamp(t.hit*9,0,1))
  }
  let move=state.mode==='march'?1:clamp(state.motion*1.45,0,.7);
  for(let t of state.players){a.fighter.push(t.x*this.X,zn(t.z),state.players.length>24?.95:1.06,PI,state.world*9+t.phase,move,t.tier||0,0)}
  return a;
 }
 uniforms(p,u,vp,tm,shadowTex=true){
  const gl=this.gl;gl.useProgram(p);if(u.vp!==null)gl.uniformMatrix4fv(u.vp,false,vp);if(u.lightVP!==null)gl.uniformMatrix4fv(u.lightVP,false,LVP);
  if(u.eye!==null)gl.uniform3fv(u.eye,this.eye);if(u.fogTint!==null)gl.uniform3fv(u.fogTint,rgb(BIOMES[this.biome].fog));if(u.sun!==null)gl.uniform3fv(u.sun,SUN);if(u.tm!==null)gl.uniform1f(u.tm,tm);if(u.shadowEnabled!==null)gl.uniform1f(u.shadowEnabled,this.shadow?1:0);
  if(u.shadowTex!==null&&shadowTex){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.depth);gl.uniform1i(u.shadowTex,0)}
 }
 drawProps(whichs){const gl=this.gl;for(let [key,m] of Object.entries(this.props)){for(let w of whichs){let s=m[w];if(s.count){gl.bindVertexArray(s.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,m.verts,s.count)}}}gl.bindVertexArray(null)}
 drawModels(shadowPass=false){const gl=this.gl;for(let [k,m] of Object.entries(this.models))if(m.count&&!(shadowPass&&k==='walkerFar'&&this.quality<.75)){gl.bindVertexArray(m.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,m.verts,m.count)}gl.bindVertexArray(null)}
 render(state,W,H){
  if(this.lost)return false;
  let now=performance.now(),gap=now-this.last;this.last=now;
  if(state.mode==='play'&&gap>4&&gap<1500)this.avg=this.avg*.93+gap*.07;
  if(state.mode==='play'&&++this.qTick>18){this.qTick=0;if(this.avg>26&&this.quality>.55)this.quality=Math.max(.55,this.quality-(this.avg>48?.18:.09));else if(this.avg<17.5&&this.quality<1)this.quality=Math.min(1,this.quality+.035)}
  this.resize(W,H);
  const biome=state.landscape??0,marching=state.mode==='march';
  if(biome!==this.biome||marching!==this.marching){this.biome=biome;this.marching=marching;this.buildWorld();this.frames=0;}
  const shift=zn(state.travel||0);this.eye=[EYE[0],EYE[1],EYE[2]+shift];
  this.vp=matMul(this.projection,marching?view(this.eye,[TARGET[0],TARGET[1],TARGET[2]+shift+5.5]):VIEW);
  let b=this.newBatch(),tm=state.world;
  for(const g of state.gates)if(g.z<155&&g.z>-7)this.makeGate(b,g,tm);
  for(const c of state.caches)this.makeCache(b,c,tm,state.level);
  for(const t of state.pickups||[]){let x=t.x*this.X,z=zn(t.z),w=.86;
   this.part(b,'bevel',x,.62,z,w,1.20,w,'b68a37',3);this.part(b,'box',x,.22,z,w*1.06,.12,w*1.06,'e9c37a',2);this.part(b,'box',x,1.06,z,w*1.06,.13,w*1.06,'eac97a',2);
   this.part(b,'sphere',x,1.65+Math.sin(tm*3)*.1,z,.58,.58,.58,'333d39',2);this.part(b,'box',x,1.95,z,.16,.18,.14,'c1a75b',2);this.part(b,'ballLow',x,2.07,z,.15,.15,.15,'ffda70',6);}

  for(const t of state.players){
   let x=t.x*this.X,z=zn(t.z),c=state.armor?'8bd9fc':'5de8bd';
   if(state.mode!=='march'&&t.id<4)this.part(b,'torus',x,.073,z,.56,.08,.52,c,6);
   if(state.muzzle>0){this.part(b,'ballLow',x-.08,1.41,z-1.0,.14,.14,.22,state.weapon.rgb,6)}
  }
  this.uploadProps(b,'moving');this.uploadModels(this.actorArray(state));const gl=this.gl;
  if(this.shadow&&(this.frames===0||this.frames%(this.quality<.75?4:2)===0)){
   gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.viewport(0,0,this.sm,this.sm);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.2,1.5);
   this.uniforms(this.propShadow,this.psU,LVP,tm,false);this.drawProps(this.quality>=.84?['landscape','bridge','moving']:['bridge','moving']);
   this.uniforms(this.actorShadow,this.asU,LVP,tm,false);this.drawModels(true);gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clearColor(...rgb(BIOMES[this.biome].fog),1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  this.uniforms(this.propP,this.propU,this.vp,tm);this.drawProps(['landscape','bridge','moving']);
  this.uniforms(this.actorP,this.actorU,this.vp,tm);this.drawModels();this.frames++;
  return true;
 }
}
global.GorgeRenderer=GorgeRenderer;
})(typeof window!=='undefined'?window:globalThis);
