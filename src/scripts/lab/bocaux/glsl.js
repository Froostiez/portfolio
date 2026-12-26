// shared shader pieces: baked light, sun rays, air
export const HEAD = `precision highp float;precision highp int;
uniform vec3 uCam,uSun,uSky,uLamp,uFog;uniform float uT,uClip;
uniform sampler2D uGlow,uMW,uMC,uNoise;
const vec3 SD=vec3(SDV),MD=vec3(MDV);
float n1(vec2 p){return texture(uNoise,p).r;}
// a negative base is undefined for pow and gives an invalid number on real graphics cards
float pw(float x,float y){return pow(max(x,0.),y);}
// how much sun reaches a point: the point is pushed back along the ray to the wall or to the ceiling, where a mask holds the openings
float sunAt(vec3 p,float soft){
 float k=(3.4-p.y)/(-SD.y);if(k<0.)return 0.;vec3 q=p-SD*k;
 if(q.z<5.2)return q.z<1.05?0.:textureLod(uMW,vec2((q.x+5.)/38.,(q.z-1.)/3.75),soft+log2(1.+k*.9)).r;
 k=(5.2-p.z)/(-SD.z);q=p-SD*k;return textureLod(uMC,vec2((q.x+5.)/38.,(q.y+5.)/9.5),soft+log2(1.+k*.9)).r;}
// the pale light that falls straight through the holes of the roof
float skyAt(vec3 p,float soft){float k=(5.2-p.z)/(-MD.z);if(k<0.)return 0.;vec3 q=p-MD*k;return textureLod(uMC,vec2((q.x+5.)/38.,(q.y+5.)/9.5),soft+log2(1.+k*.7)).r;}
const vec3 PALE=vec3(.72,.95,1.1);
vec3 glowAt(float x,float ch){return texture(uGlow,vec2((x+5.)/38.,(ch+.5)/3.)).rgb;}
vec3 lit(vec3 A,vec3 B,vec3 P){A*=A*vec3(10.,4.,12.);B*=B*12.;
 float fl=.86+.14*n1(vec2(uT*.55,floor(P.x*.7)*.13+.07));
 return uSun*A.r+uSky*A.g*(.5+.5*min(A.g,1.))+glowAt(P.x,0.)*A.b+glowAt(P.x,1.)*B.r+glowAt(P.x,2.)*B.g+uLamp*B.b*fl;}
float caust(vec2 p){float t=uT*.045;float a=n1(p*.21+vec2(t,t*.7)),b=n1(p*.23-vec2(t*.8,-t*.5)+.37);return pw(1.-abs(a-b)*2.2,14.);}
vec3 air(vec3 c,vec3 P){float d=length(P-uCam);return mix(uFog,c,exp(-d*.034));}
`;
export const ENV = `uniform sampler2D uEnv;
vec3 envAt(vec3 d,float l){vec3 c=textureLod(uEnv,vec2(.5+atan(d.x,d.y)*.15915494,1.-acos(clamp(d.z,-1.,1.))*.31830989),l).rgb;return c*c*6.;}
`;
const VERT = `precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;uniform vec3 uLo,uSp;`;
// baked meshes, textured (atlas) or coloured by vertex
export const worldV = (
  a,
) => `${VERT}uniform float uT;in vec4 position;in vec3 normal;${a.atlas ? 'in vec2 uv;out vec2 vU;' : 'in vec3 ca,cb,cc;out vec3 vC,vA,vB;'}out vec3 vP,vN;
void main(){vec3 p=uLo+position.xyz*uSp;
${a.sway ? 'float w=smoothstep(.0,.5,p.z)*.6+.4;p+=w*vec3(sin(uT*.9+p.x*1.7+p.z*1.3),sin(uT*.7+p.y*2.1+p.z),0.)*.011+w*vec3(sin(uT*2.3+p.x*9.+p.z*7.),0.,cos(uT*2.1+p.x*8.+p.y*7.))*.0035;' : ''}
${a.flo ? 'p+=vec3(sin(uT*.31+p.x*1.1)*.05,cos(uT*.27+p.x*.9+p.y)*.03,sin(uT*.43+p.x*1.3+p.y*.8)*.075);' : ''}
vP=p;vN=normal;${a.atlas ? 'vU=uv;' : 'vC=cc;vA=ca;vB=cb;'}gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`;
export const worldF = (
  a,
) => `${HEAD}${a.shine ? ENV : ''}${a.atlas ? 'uniform sampler2D uC0,uA0,uB0;in vec2 vU;' : 'in vec3 vC,vA,vB;'}in vec3 vP,vN;out vec4 o;
void main(){if(vP.z<uClip)discard;
${a.atlas ? 'vec3 c=texture(uC0,vU).rgb,A=texture(uA0,vU).rgb,B=texture(uB0,vU).rgb;' : 'vec3 c=vC,A=vA,B=vB;'}c*=c;
vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(vP-uCam);vec3 L=lit(A,B,vP);float ao=min(A.g*A.g*4.,1.);
${a.leaf ? 'float th=pw(max(dot(V,-SD),0.),2.);L+=uSun*sunAt(vP,1.)*(.7+2.4*th);L*=1.15;' : ''}
// light that the water throws back on what stands above it
float cz=exp(-max(vP.z,0.)*.75)+smoothstep(4.2,5.2,vP.z)*.35;L+=(uSky*.8+uSun*.25)*ao*caust(N.y*N.y>.4?vP.xz:vP.xy)*cz*1.5;
float wet=smoothstep(.22,.0,vP.z);c*=1.-.45*wet;
vec3 col=c*L;
${a.shine ? `float f=pw(1.-abs(dot(N,V)),4.);vec3 R=reflect(V,N);vec3 e=envAt(R,2.5);col=col*.7+(c*2.4+.03)*e*(.32+.7*f)*(.3+.7*ao)*${a.shine}+uSun*sunAt(vP,1.)*pw(max(dot(R,-SD),0.),24.)*c*9.;` : `float f=pw(1.-max(dot(N,-V),0.),5.);col+=uSky*f*ao*.08*(1.+4.*wet);`}
${a.emit ? 'float gi=smoothstep(.3,-.75,N.z)*.9+.10+.35*pw(1.-max(dot(N,-V),0.),2.);col=col*.8+mix(vec3(.03,.22,.20),vec3(.38,1.,.78),gi)*gi*(.62+.3*sin(uT*.8+vP.x*3.+vP.y*5.));' : ''}
o=vec4(air(col,vP),1.);}`;
export const glassV = `${HEAD}${VERT}in vec4 position;in vec3 normal;out vec3 vP,vN;flat out vec2 vL;uniform vec4 uBob;uniform float uFs;uniform vec3 uCen;
void main(){vL=vec2(sunAt(uCen,2.),skyAt(uCen,2.));if(uFs>.5){vP=vec3(0.);vN=vec3(0.,0.,1.);gl_Position=vec4(position.xy*2.-1.,0.,1.);return;}vec3 p=uLo+position.xyz*uSp+uBob.xyz;vP=p;vN=normal;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`;
// tall windows behind the visitor, only ever seen as reflections
export const WIN = `vec3 win(vec3 P,vec3 R){if(R.y>-.08)return vec3(0.);float t=(-7.-P.y)/R.y;vec2 q=(P+R*t).xz-vec2(uCam.x,1.6);q.x+=3.4;float b=.05+.012*t;vec2 w=abs(vec2(mod(q.x,6.8)-3.4,q.y));float to=min(1.,2.6-w.x*w.x*.42);float a=smoothstep(2.1+b,2.1-b,w.x)*smoothstep(-2.2-b,-2.2+b,q.y)*smoothstep(3.4+b,3.4-b,q.y+w.x*w.x*.32)*step(abs(q.x-3.4),6.8);vec2 g=abs(fract(vec2(q.x/1.4+.07,q.y/1.3))-.5);a*=smoothstep(.0,.05+b*.5,.46-max(g.x,g.y)+.0);return (uSky*2.2+uSun*.9+.2)*a*(.55+.45*smoothstep(-2.,3.,q.y));}
`;
// far side of the glass
export const backF = `${HEAD}${ENV}in vec3 vP,vN;flat in vec2 vL;out vec4 o;uniform vec3 uCol;
void main(){if(vP.z<uClip)discard;vec3 N=-normalize(vN),V=normalize(vP-uCam);float k=1.-abs(dot(N,V));vec3 e=envAt(reflect(V,N),1.+3.*k*k);
 vec3 c=e*(.05+.7*pw(k,4.))+uCol*pw(k,3.)*.14+uSun*vL.x*(.04+.6*pw(max(dot(-N,SD),0.),5.))+PALE*vL.y*(.03+.35*pw(max(dot(-N,MD),0.),4.));o=vec4(c,.06+.35*pw(k,3.));}`;
// a vessel: real refraction towards a plane that holds the living scene
export const vesselF = (help, scene, d) => `${HEAD}${ENV}${WIN}
#define T uT
uniform vec3 uCen,uFw,uRt,uUp,uCol;uniform vec2 uS,uM;uniform float uSc,uE,uW,uLv,uFlip,uDep,uGain,uHov,uR0,uFull,uMask,uFs,uFa,uOn;uniform vec2 uRes;uniform vec4 uMap;uniform sampler2D uA,uB;
in vec3 vP,vN;flat in vec2 vL;out vec4 o;float gPx;
${help.replace(/uPx/g, 'gPx')}
${scene}
vec3 show(vec2 p){vec3 c=max(scene(p),0.);return c*c*1.25+c*.10;}
float mote(vec2 q,float s){q*=s;vec2 i=floor(q),f=fract(q)-.5;vec2 r=h22(i);f-=(r-.5)*.6;return smoothstep(.10,0.,length(f))*step(.7,r.x)*(.5+.5*sin(uT*1.6+r.y*40.));}
void main(){
if(uFs>.5){vec2 f=gl_FragCoord.xy;gPx=uMap.w;vec2 q=(f-uMap.xy);float r=length(q)/uMask;float e=smoothstep(.72,1.,r);q*=1.-.35*e*e*step(r,1.);if(r>1.)discard;
 vec3 c=show(q*uMap.z)*uGain;float k=smoothstep(.86,1.,r);c*=1.-.55*smoothstep(.7,.97,r)*(1.-uFull);c+=(uCol*.5+.5)*pw(k,3.)*.6*(1.-uFull);o=vec4(c,1.)*smoothstep(1.,1.-2.5/uMask,r)*uFa;return;}
 if(vP.z<uClip)discard;
 vec3 V=normalize(vP-uCam),N=normalize(vN);if(dot(N,V)>0.)N=-N;float nv=max(dot(N,-V),0.),k=1.-nv;vec3 R=reflect(V,N);
 float F=.035+.965*pw(k,5.);float sv=sunAt(vP,0.);
 vec3 env=envAt(R,1.+4.*k*k*k)+win(vP,R)*${d.kind == 'flat' ? '.28' : '1.3'};
 // dust and old water marks on the glass
 float du=smoothstep(.5,.78,n1(vP.xz*.37+vP.y*.21)*.6+n1(vP.xz*1.9+vP.y)*.4)*.6+smoothstep(.35,.95,N.z)*.5*n1(vP.xy*1.3);
 float back=max(dot(N,-SD),0.);
 vec3 gl=env*(F*1.25+.03)+uSun*vL.x*(pw(max(dot(R,-SD),0.),60.)*14.+pw(max(dot(N,SD),0.),7.)*.55)+PALE*vL.y*(pw(max(dot(R,-MD),0.),70.)*10.+pw(max(dot(N,MD),0.),5.)*.35+.05*pw(max(N.z,0.),3.))
  +(uSun*sv+PALE*vL.y*.4+uSky*.2)*du*.075+uCol*pw(k,3.5)*.30;
 vec3 d=${d.kind == 'flat' ? 'refract(V,N,1./1.12)' : 'refract(V,N,1./1.30)'};
 vec3 C=uCen-uFw*uDep;float t=dot(C-vP,uFw)/min(dot(d,uFw),-.05);vec3 H=vP+d*t;
 vec2 p=vec2(dot(H-C,uRt),dot(H-C,uUp))/uSc;gPx=clamp(length(fwidth(p))*.7,.0015,.03);
 vec3 c=vec3(0.);float a=1.,occ=1.-.86*pw(k,2.6);
 vec2 pf=vec2(p.x,p.y*(1.-2.*uFlip));
 ${
   d.lv
     ? `float zl=uCen.z+uLv*uSc+dot(vP-uCen,uRt)*uS.x*1.1+.006*sin(dot(vP,uRt)*22.+uT*5.)*uE*3.;
 if(vP.z<zl){c=show(pf)*occ;float m=smoothstep(.02*uSc,0.,zl-vP.z);c+=(uCol*.6+.35)*m*.55;}
 else{float tz=(zl-vP.z)/min(d.z,-1e-3);vec3 Q=vP+d*tz;float rq=length((Q-uCen).xy);if(d.z<0.&&rq<uR0*1.02){c=show(vec2(pf.x,uLv-.1))*.55+uCol*.07+envAt(reflect(d,vec3(0,0,1)),2.)*.22;float m=smoothstep(uR0*.9,uR0,rq);c+=(uCol*.5+.3)*m*.4;a=.93;}else{a=.1+.25*pw(k,2.);c=vec3(0.);}}`
     : `c=show(pf)*occ;`
 }
 ${d.crt ? `float sl=.82+.18*sin(p.y*420.);c*=sl*(.94+.06*n1(vec2(uT*.9,p.y*.3)));c+=vec3(.5,.75,1.)*.05*smoothstep(.06,0.,abs(fract(p.y*.3+uT*.06)-.5));` : ''}
 ${d.mirror ? `float ta=smoothstep(.42,.75,n1(p*.23+.3)*.7+length(p*vec2(1.25,.78))*.36);c=mix(c,vec3(.05,.045,.05)+env*.2,ta*.5);` : ''}
 ${d.fog ? '' : ''}
 ${
   d.kind == 'flat'
     ? ''
     : `// light beams and motes that hang inside, at their own depth
 vec3 bm=vec3(0.);float mo=0.;for(int i=0;i<4;i++){float f=(float(i)+.5)/4.;vec3 q=vP+d*t*f*1.7;bm+=(uSun*sunAt(q,-1.)+PALE*skyAt(q,-1.)*.8)*(.15+1.9*smoothstep(.35,.8,n1(q.xz*.55+vec2(uT*.01,-uT*.007))));
  vec2 g=vec2(dot(q-uCen,uRt),dot(q-uCen,uUp))/uSc+vec2(sin(uT*.2+f*9.)*.1,uT*(.02+.03*f));mo+=mote(g+f*3.7,3.4+f*3.)*(1.-f*.5);}
 float ins=a*occ;c=c*(.86+.3*smoothstep(-.9,.9,N.z))+bm*(uCol*.9+.1)*.024*ins+(uCol*.6+.5)*mo*.30*ins;`
 }
 // a coloured mist fills the glass until its scene is ready
 vec3 mi=uCol*(.05+.30*n1(p*.30+vec2(uT*.012,-uT*.02))+.10*n1(p*.9-uT*.02))*occ;c=mix(mi,c*uGain,uOn)*(1.+.35*uHov);
 o=vec4(air(c*(1.-F)*a+gl,vP),clamp(a+F*.6+du*.1,0.,1.));
}`;
export const fullV = `in vec3 position;out vec3 vP,vN;void main(){vP=vec3(0.);vN=vec3(0.);gl_Position=vec4(position.xy,0.,1.);}`;
export const outF = `${HEAD}in vec3 vP;out vec4 o;
float fb(vec2 p){return n1(p)*.5+n1(p*2.1+.3)*.27+n1(p*4.3+.7)*.15+n1(p*9.1)*.08;}
void main(){if(vP.z<uClip)discard;vec3 d=normalize(vP-uCam);float e=d.z/length(d.xy);float az=atan(d.x,d.y);
 float sd=smoothstep(-.45,.55,az);vec3 c=mix(mix(vec3(2.7,1.30,.50),vec3(1.55,.62,.36),smoothstep(-.02,.24,e)),vec3(.62,.38,.46),smoothstep(.2,.7,e));
 vec3 c2=mix(mix(vec3(1.7,.66,.42),vec3(.62,.25,.42),smoothstep(-.02,.17,e)),vec3(.12,.12,.34),smoothstep(.12,.5,e));c=mix(c,c2,sd);c=mix(c,vec3(.10,.15,.34),smoothstep(.55,1.2,e));
 c+=vec3(2.6,1.25,.45)*pw(max(dot(d,-SD),0.),8.)*.7;
 // every window has its own moon, hung just outside, one phase further than the last
 float cl=smoothstep(.42,.72,fb(vec2(az*.35+uT*.0016,e*1.3)));float wk=clamp(floor((uCam.x+d.x/max(d.y,.05)*(3.4-uCam.y)+1.5)/4.3+.5),0.,7.);
 float tm=(5.6-uCam.y)/max(d.y,.05);vec2 q=(uCam.xz*vec2(1.,1.)+d.xz*tm-vec2(-1.5+4.3*wk+.25*sin(wk*2.4),4.05+.18*sin(wk*1.7)))/.74;float r=length(q);
 float cr=fb(q*.13+.2+wk*.21)*.75+fb(q*.45+.6)*.4;float sh=sqrt(max(0.,1.-r*r));vec3 mn=vec3(q.x,q.y,sh);float ph=(wk+.75)/8.*3.1416;float lt=smoothstep(-.06,.22,dot(mn,normalize(vec3(sin(ph),.12,-cos(ph)))));
 vec3 mo=vec3(2.5,2.2,1.9)*(.16+1.05*smoothstep(.3,.72,cr))*lt*(.55+.45*sh);float m=smoothstep(1.,.975,r);
 c+=vec3(1.3,.95,.8)*exp(-max(r-1.,0.)*2.6)*(.16+.34*wk/7.)*(1.-m);c=mix(c,mo+c*mix(.74,.3,lt),m*(1.-cl*.25));c=mix(c,c*.7+mix(vec3(1.2,.55,.30),vec3(.75,.30,.36),sd)*.5,cl*.45);
 for(int i=0;i<4;i++){float f=float(i);float h=.17-f*.062+.13*(n1(vec2(az*(.33+f*.2)+f*.31+uCam.x*.004*(f+1.),.2+f*.2))-.5)+(.03+.03*f)*abs(n1(vec2(az*(3.+f*2.)+uCam.x*.02*(f+1.),.6))-.5);float a=smoothstep(.006,-.006,e-h);vec3 k=mix(mix(vec3(1.15,.58,.36),vec3(.62,.28,.36),sd),vec3(.04,.065,.075),pw(f/3.,.7));k=mix(k,mix(vec3(1.6,.8,.42),vec3(.95,.42,.40),sd),smoothstep(0.,.16,h-e)*.45*(1.-f*.28));c=mix(c,k,a);}
 o=vec4(c*.62,1.);}`;
export const waterF = `${HEAD}uniform sampler2D uMir;uniform vec2 uRes;uniform vec4 uRip[8];in vec3 vP;out vec4 o;
void main(){vec2 p=vP.xy;float d=length(vP-uCam);
 vec2 n=vec2(n1(p*.17+uT*vec2(.006,.009))-n1(p*.17+vec2(.011,0.)+uT*vec2(.006,.009)),n1(p*.17+uT*vec2(.006,.009))-n1(p*.17+vec2(0.,.011)+uT*vec2(.006,.009)))*1.0;
 n+=vec2(n1(p*.61-uT*vec2(.013,.007))-n1(p*.61+vec2(.02,0.)-uT*vec2(.013,.007)),n1(p*.61-uT*vec2(.013,.007))-n1(p*.61+vec2(0.,.02)-uT*vec2(.013,.007)))*.35;float ring=0.;
 for(int i=0;i<8;i++){vec4 r=uRip[i];float a=uT-r.z;if(a<0.||a>5.)continue;vec2 v=p-r.xy;float l=length(v)+1e-4;float w=l-a*.62;float g=exp(-w*w*90.)*exp(-a*1.1)*r.w;n+=v/l*sin(w*46.)*g*.5;ring+=g*max(0.,sin(w*46.+1.));}
 vec3 V=normalize(vP-uCam);vec2 uv=gl_FragCoord.xy/uRes+n*vec2(.22,.5)/(1.+d*.12);
 vec3 m=vec3(0.);for(int i=0;i<3;i++)m+=textureLod(uMir,clamp(uv+vec2(0.,(float(i)-1.)*.008),.002,.998),1.).rgb;m/=3.;float F=.10+.90*pw(1.-max(-V.z,0.),3.);
 float sv=sunAt(vP,0.);float ca=caust(p*1.3);float sc=smoothstep(.55,.72,n1(p*.09+.2))*.5;
 float pv=skyAt(vP,0.);vec3 b=vec3(.008,.026,.026)*(uSky*3.+uSun*.4)+(uSun*sv+PALE*pv*.5)*(vec3(.07,.10,.07)+ca*.34)+sc*vec3(.03,.045,.015)*uSky*2.;
 vec3 c=b+m*F*1.05+uSun*sv*ring*.6+uSky*ring*.35;o=vec4(air(c,vP),mix(.78,1.,F));}`;
export const quadV = `in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
// light in the air: the rays, and a halo round each vessel
export const airF = `${HEAD}uniform sampler2D uDepth;uniform mat4 uInv;uniform vec4 uG[6];uniform vec3 uGc[6];uniform vec2 uRes;uniform float uAmt;in vec2 vU;out vec4 o;
void main(){float z=texture(uDepth,vU).r;vec4 h=uInv*vec4(vU*2.-1.,z*2.-1.,1.);vec3 P=h.xyz/h.w;vec3 rd=P-uCam;float L=min(length(rd),13.);rd=normalize(rd);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float s=0.,sk=0.,mi=0.;const int NN=NSTEP;
 for(int i=0;i<NN;i++){float t=(float(i)+j)/float(NN)*L;vec3 q=uCam+rd*t;if(q.y>3.4||q.z>5.2||q.z<0.)continue;
  float v=sunAt(q,-1.),w=skyAt(q,-.5);mi+=exp(-q.z*2.6)*smoothstep(.3,.75,n1(q.xy*.13+vec2(uT*.005,uT*.003)))*(1.+v*2.5+w);if(v+w<.004)continue;float n=n1(q.xz*.11+vec2(uT*.006,-uT*.004)+q.y*.05)*.6+n1(q.xy*.33+vec2(-uT*.012,uT*.008))*.4;n=.3+1.6*smoothstep(.25,.8,n);s+=v*n;sk+=w*n*(.35+.65*smoothstep(0.,2.6,q.z));}
 s*=L/float(NN);sk*=L/float(NN);s/=1.+s*.42;sk/=1.+sk*.3;float mu=max(dot(rd,-SD),0.);vec3 c=uSun*s*(.055+.13*pw(mu,3.))+PALE*sk*.06+mi*L/float(NN)*.55*(uSky*.16+(glowAt(P.x,0.)+glowAt(P.x,1.)+glowAt(P.x,2.))*.11+uSun*.012);
 for(int i=0;i<6;i++){vec3 w=uG[i].xyz-uCam;float b=dot(w,rd);float hh=sqrt(max(dot(w,w)-b*b,0.)+uG[i].w);float a=(atan((L-b)/hh)-atan(-b/hh))/hh;c+=uGc[i]*a*.0085;}
 o=vec4(c*uAmt,1.);}`;
// an invalid pixel must never spread through the picture
const OK = `float ok1(float x){return x>0.&&x<1e4?min(x,60.):0.;}vec3 ok(vec3 c){return vec3(ok1(c.r),ok1(c.g),ok1(c.b));}`;
export const downF = `precision highp float;uniform sampler2D uX;uniform vec2 uPxl;in vec2 vU;out vec4 o;${OK}vec3 g(vec2 d){return ok(texture(uX,vU+uPxl*d).rgb);}void main(){vec3 s=g(vec2(0.))*4.+g(vec2(1,1))+g(vec2(-1,1))+g(vec2(1,-1))+g(vec2(-1,-1));o=vec4(min(s/8.,vec3(40.)),1.);}`;
export const upF = `precision highp float;uniform sampler2D uX,uY;uniform vec2 uPxl;uniform float uK;in vec2 vU;out vec4 o;void main(){vec4 s=vec4(0.);for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 d=vec2(cos(a),sin(a));s+=texture(uX,vU+d*uPxl*2.)+2.*texture(uX,vU+vec2(d.x-d.y,d.x+d.y)*uPxl);}o=mix(texture(uY,vU),s/12.,uK);}`;
export const endF = `precision highp float;uniform sampler2D uX,uBl,uAir,uSoft,uDepth;uniform vec2 uRes;uniform float uT,uFoc,uDof,uNear,uFar,uFade;in vec2 vU;out vec4 o;
${OK}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float dep(vec2 u){float z=texture(uDepth,u).r*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
vec3 aces(vec3 x){x*=.72;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=vU-.5;float r=dot(c,c);vec2 ab=c*r*.006;
 vec3 x=ok(vec3(texture(uX,vU+ab).r,texture(uX,vU).g,texture(uX,vU-ab).b));
 float d=dep(vU);float co=clamp(abs(1./uFoc-1./d)*uFoc*1.15-.22,0.,1.)*uDof;x=mix(x,texture(uSoft,vU).rgb,co);
 x+=texture(uAir,vU).rgb;vec3 b=texture(uBl,vU).rgb;x=mix(x,b,.09)+max(b-.6,0.)*.20;
 x*=1.-r*1.05;x=aces(x*1.25);float l=dot(x,vec3(.3,.59,.11));x=mix(x,x*vec3(1.03,.99,.95),smoothstep(.3,.9,l));x+=vec3(.000,.007,.013)*(1.-l)*(1.-l);
 x=pow(x,vec3(1./2.2));x=mix(x,x*x*(3.-2.*x),.32);x+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.022*(1.-.5*l);o=vec4(x*uFade,1.);}`;

export const caF = `${HEAD}uniform vec3 uCen,uCol;uniform float uR0,uHov;in vec3 vP;out vec4 o;
float one(vec3 D,out float u){vec3 w=vP-uCen;u=length(w-D*dot(w,D))/uR0;float f=caust(vP.xy*2.6+D.xy*uT*.1)*1.6+.35;return exp(-u*u*2.2)*f+smoothstep(.16,0.,abs(u-.9))*.45;}
void main(){if(vP.z<uClip)discard;float a,b;float s=one(SD,a)*sunAt(uCen,2.),k=one(MD,b)*skyAt(uCen,2.);float d=length((vP-uCen).xy)/uR0;
 vec3 t=uCol*.8+.25;vec3 c=t*(uSun*s*1.1+PALE*k*.75)+uCol*exp(-d*d*.9)*(.10+.08*uHov);o=vec4(c*.62,1.);}`;
