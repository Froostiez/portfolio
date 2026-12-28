import { hx } from './shapes.js';

// ───────── scenes: shape, experiment, sky [top, horizon, moon, light, then clouds, moon x, y, size, eclipse, peaks] ─────────
export const SCENES = [
  ['lab', '', '#17132f #b98ad6 #ffe6f2 #fff0f4 .55 .05 .2 .165 0 .1'],
  ['glace', 'glace-et-lave', '#0a1433 #7a93dc #dfeaff #e4ecff .5 -.17 .29 .07 0 1'],
  ['petales', 'petales', '#2b1d4c #f2a3c4 #fff1e2 #fff2ec .6 .0 .17 .215 0 0'],
  ['concept', 'concept', '#0b0c2c #6a62d2 #d5dcff #e2e4ff .4 .03 .2 .15 1 0'],
  ['raquette', 'raquette', '#10304a #f0ab8c #fff0d8 #fff0dc .5 -.05 .12 .2 0 .15'],
  ['foret', 'foret', '#18262f #a3b8a8 #f6ffe6 #fbffe8 .7 .02 .24 .12 0 .5'],
  ['devise', 'nom-particules', '#040414 #40349a #c4b6ff #cfc6ff .2 0 .175 .17 1 0'],
  ['prairie', 'prairie-au-vent', '#1b1546 #ee9a8e #ffdca6 #ffe6c4 .55 .1 .085 .17 0 .1'],
  ['sceau', 'intro-sceau', '#1d0b1f #b04a5c #ffd0b4 #ffe2d4 .5 0 .175 .2 1 .3'],
  ['galerie', 'galerie-3d', '#131130 #9684da #f2ebff #f4f0ff .35 -.15 .27 .1 0 .3'],
  ['mcts', 'mcts-fire', '#0c0613 #93401f #ffa65c #ffd0a4 .6 .0 .19 .185 1 .4'],
  ['vitre', 'vitre-embuee', '#232a3a #a5aec2 #eef2fa #f2f4fc .85 .17 .3 .06 0 .8'],
  ['flux', 'champ-de-flux', '#06152c #3b8bb0 #c8f5ff #dcf6ff .3 -.03 .19 .14 1 0'],
  ['cascade', 'hero-video', '#40609a #ecd6e8 #ffffff #fff6ea .85 .17 .32 .05 0 1'],
  ['croix', 'champ-de-croix', '#170d29 #b85c96 #ffcce2 #ffe4f0 .4 .03 .1 .23 0 0'],
  ['zoom', 'zoom-infini', '#0a0722 #6f4aca #dcc8ff #eee6ff .3 .0 .17 .13 1 0'],
  ['brush', 'brush-reveal', '#6d7dc6 #f4def4 #fff8f0 #fff4e6 .95 -.19 .3 .055 0 .12'],
  ['point', 'mise-au-point', '#0d0a16 #95604f #ffdca8 #ffe8cc .3 .13 .25 .1 0 .5'],
  ['carte', 'carte-de-flux', '#1a1036 #d9a066 #ffedcf #ffe9cc .45 -.29 .27 .06 0 .25'],
].map(([f, slug, sky]) => {
  const p = sky.split(' ');
  return {
    f,
    slug,
    sky: p
      .slice(0, 4)
      .flatMap((c) => hx(c).map((v) => v ** 2.2))
      .concat(p.slice(4).map(Number)),
  };
});

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
`;
const CAM = `uniform vec4 uCam;uniform float uAs;// focale, décalage vertical, recul, hauteur de l'œil
`;
const NOI = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
`;
// position et aspect d'un grain : lecture dans les textures, puis comportement propre à chaque expérience
const GR =
  HEAD +
  CAM +
  `uniform sampler2DArray uP,uC;uniform int uW,uA,uB,uNA,uNB;uniform float uSA,uSB;uniform float uM,uT,uYaw,uPit,uHeat,uPush,uDive,uCalm;uniform vec3 uMo;
struct G{vec3 p,n,c;float e,s;};
vec4 hash(uint i){uvec4 v=uvec4(i,i^0x9E3779B9u,i*7u+3u,i*13u+11u)*uvec4(1664525u,22695477u,1103515245u,214013u)+1013904223u;v^=v>>16;v*=0x7feb352du;v^=v>>15;v*=0x846ca68bu;v^=v>>16;return vec4(v)/4294967295.;}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 wob(vec3 p,float t){return vec3(sin(p.y*2.3+t+sin(p.z*1.7+t*.6)),sin(p.z*2.1+t*.9+sin(p.x*1.9-t*.5)),sin(p.x*2.2-t*.8+sin(p.y*1.6+t*.7)));}
float reveal(vec3 q){float n=sin(q.x*9.+sin(q.y*7.))*sin(q.y*8.+1.+sin(q.z*6.+q.x*5.));return smoothstep(.1,-.1,length((q.xy-uMo.xy)*vec2(1.,.9))-uMo.z+n*.09);}
float cur(vec3 d,vec3 V,float T){vec3 q=d*2.2;q+=.6*sin(q.yzx*1.3+vec3(T*.11,1.7,T*.08+4.));q+=.32*sin(q.zxy*2.4+vec3(2.,T*.13,.6));float a=length(d-V);
 return (sin(q.x+.6)*.45+sin(q.y*1.5)*.75+sin(q.z*1.2+2.)*.45+uHeat*.12*sin(d.y*7.+T*3.))*(1.-.95*exp(-a*a*5.))+1.7*exp(-a*1.9);}
G get(int sh,ivec2 c,vec4 h){G g;float T=uT;
 if(sh<0){float a=h.x*6.2832,r=sqrt(h.y)*3.4+.1;g.p=vec3(r*cos(a),-1.24,r*sin(a)*1.3+.4);g.n=vec3(0,1,0);g.c=vec3(.36,.24,.62);g.e=.1;g.s=.8;return g;}
 vec4 a=texelFetch(uP,ivec3(c,sh),0),b=texelFetch(uC,ivec3(c,sh*3),0),d=texelFetch(uC,ivec3(c,sh*3+1),0),f=texelFetch(uC,ivec3(c,sh*3+2),0);
 vec3 p=a.xyz,n=b.xyz*2.-1.;float k=a.w,e=d.a,s=f.a*2.,yaw=uYaw,rv=0.;int id=int(b.a*255.+.5);float I=float(id);vec3 col=d.rgb;
 if(sh==9)yaw+=T*.16;else if(sh==6||sh==14||sh==15||sh==17||sh==8||sh==11)yaw*=.75;else if(sh==3||sh==12)yaw+=T*.13;else if(sh==18)yaw=yaw*.6+T*.09;
 if(sh==0){p.y+=.02*sin(T*.7);}
 else if(sh==2){if(id>0){float l=fract(h1(I)+T*.045+uHeat*.0);vec3 ce=vec3((h1(I+3.)*2.-1.)*1.2+.16*sin(T*.9+I),1.5-3.1*l,(h1(I+7.)*2.-1.)*.9);ce.y+=uHeat*.5*sin(I)*exp(-l);float on=smoothstep(-1.2,-1.05,ce.y);ce.y=max(ce.y,-1.225);
   float t1=(T*1.3+I)*on,t2=I*2.+T*.7*on;p.xy=rt(t1*.7+I)*p.xy;n.xy=rt(t1*.7+I)*n.xy;p.yz=rt(mix(1.57,t2,on))*p.yz;n.yz=rt(mix(1.57,t2,on))*n.yz;p+=ce;s*=smoothstep(0.,.05,l)*smoothstep(1.,.93,l);}
  else{float r=length(p.xy);p.z+=.07*sin(T*.7)*r*r;}}
 else if(sh==3){float be=.5+.5*sin(T*1.1-k*3.2);p.xz*=1.+(.09*be-.03)*(1.-.4*k);p.y+=.05*sin(T*1.1-k*2.);vec3 w=wob(p*1.6,T*.7);p+=w*(.02+.085*k)*(1.+uHeat*2.);}
 else if(sh==4){if(id!=1){float ph=T*1.7-(id==2?k*1.25:0.),sw=sin(ph)*.36,y=clamp((p.y+1.15)/2.3,0.,1.);float lag=cos(ph)*.42+.25*cos(ph*2.)*.5;p.x+=lag*y*y*.62;p.x+=0.;vec2 o=vec2(0.,-1.15);p.xy=rt(-sw)*(p.xy-o)+o;n.xy=rt(-sw)*n.xy;p.x-=.2;p.xz=rt(.35)*p.xz;n.xz=rt(.35)*n.xz;}
  else{float ph=T*1.7;p=p*1.15;p.xz=rt(T*4.)*p.xz;n.xz=rt(T*4.)*n.xz;float an=-.9+.35*sin(ph);p.xy=rt(an)*p.xy;n.xy=rt(an)*n.xy;p+=vec3(.72+.1*sin(ph+.6),.78+.12*cos(ph+.6),.45);}}
 else if(sh==6){if(id<9){int j=id==8?1:id;float w=(id==8?.05:.17)*T*(j==2?-1.2:j==3?1.6:1.);p.xz=rt(w)*p.xz;n.xz=rt(w)*n.xz;vec2 ti=j==1?vec2(.3+.06*sin(T*.4),.16):j==2?vec2(-.5+.1*sin(T*.33),-.55):vec2(.95+.12*sin(T*.37),.75);p.yz=rt(ti.x)*p.yz;n.yz=rt(ti.x)*n.yz;p.xy=rt(ti.y)*p.xy;n.xy=rt(ti.y)*n.xy;p.y+=.04;if(id==8)e*=.5+.5*sin(T*2.+k*60.);}else{p=vec3(0,.04,0)+(p-vec3(0,.04,0))*(1.+.12*sin(T*2.));}}
 else if(sh==10){float pu=fract(k*1.2-T*.35);if(id==2){e*=.45+.9*pow(pu,4.);p+=wob(p*8.,T*6.)*.006*k;}else if(id==1){float l=fract(k+T*.16);p=vec3(p.x*(1.+l*2.5)+.12*sin(T+k*30.),-.2+p.y+l*1.9,p.z*(1.+l*2.5));s*=1.-l;col=mix(vec3(1.,.8,.4),vec3(.9,.15,.03),l);}
  else{e+=.35*smoothstep(.9,1.,pu);}p+=wob(p*1.3,T*.6)*.02*k;}
 else if(sh==12){float pu=pow(fract(k-T*.32),7.);e+=pu*.75;s*=1.+pu*.7;col=mix(col,vec3(1.),pu*.5);}
 else if(sh==13){if(id==1){float l=fract(k+T*.2),u=max(0.,(l-.28)/.72),st=floor(p.x*9.+9.),w=.115+.09*u;float br=.05*sin(st*3.+T*2.)*u;p=vec3(.03+p.x*w+br*.3,mix(.27,.2,min(l/.28,1.))-1.45*u*u-.04*fract(st*.37)*u,mix(-.25,.74,min(l/.28,1.))+.13*sqrt(u)+p.z*(.035+.05*u));float sk=.5+.5*sin(p.x*95.+st*2.)*sin(p.x*41.+l*3.);col=mix(vec3(.35,.6,.86),vec3(.97,.99,1.),sk);e*=sk*.6;s*=1.+u*.35;}
  else if(id==2){float l=fract(k+T*.1);p.xz=vec2(.03,.72)+(p.xz-vec2(.03,.72))*(.5+l);p.y+=.14*l;s*=sin(l*3.14)*1.2;}
  p.y+=.03*sin(T*.6)*step(float(id),.5);}
 if(sh==7){if(id==1){float w=sin(p.x*2.3+p.z*1.4-T*1.7)+.5*sin(p.x*5.1-T*2.9+p.z*3.);p.x+=(w*.09+.05)*k*k;p.y-=abs(w)*.02*k*k;col*=1.+.35*max(w,0.)*k;}
  else if(id>1){p+=vec3(sin(T*.5+I),sin(T*.7+I*2.)*.6,cos(T*.4+I*3.))*.16;float bl=.5+.5*sin(T*2.+k*40.);e*=bl;s*=.5+bl;}}
 if(sh==8){float o=.5+.5*sin(T*.55-1.);o=.02+.34*o*o*o+uHeat*.12;if(id==3){float l=fract(k+T*.25);p.z+=l*(.25+1.6*o);p.xy*=1.+l*o*1.6;p.x+=(h.x-.5)*l*o*2.2;p+=wob(p*3.,T)*.08*l;s*=(1.-l)*min(1.,.25+o*4.);}else{float sd=id==1?1.:-1.;p.x+=sd*o*.42;vec2 q=vec2(p.x-sd*.9,p.z);q=rt(-sd*o*.85)*q;p.xz=q+vec2(sd*.9,0.);n.xz=rt(-sd*o*.85)*n.xz;p.y+=sd*o*.05;}p.y+=.05;}
 if(sh==18){const vec3 C=vec3(0.,.25,0.);const float R0=.7;
  if(id<3){vec2 o=(uMo.xy-C.xy)/R0;o*=min(1.,.72/max(length(o),.01));vec3 V=vec3(o,sqrt(1.-dot(o,o)));V.xz=rt(-yaw)*V.xz;
   // lignes de niveau du courant ; l'angle autour du cyclone ajoute six bras en spirale (au raccord, le saut de 6 lignes ne se voit pas)
   const float NL=8.;vec3 X=normalize(cross(V,vec3(.1,1.,.05))),Y=cross(V,X);vec3 d=p,t1=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))),t2=cross(d,t1);
#define VV(q) (cur(q,V,T)*NL+atan(dot(q,Y),dot(q,X))*.95493+T*.3)
#define WR(q) ((q)-6.*floor((q)/6.+.5))
   float ep=.02,v0=VV(d);vec3 da=normalize(d+t1*ep),db=normalize(d+t2*ep);float ra=VV(da)-v0,rb=VV(db)-v0;vec3 gr=(t1*WR(ra)+t2*WR(rb))/ep;float g2=max(dot(gr,gr),4.),s0=0.;
   if(id==1){// le grain glisse jusqu'à la ligne la plus proche, et s'efface quand il change de ligne ou quand il n'y en a pas
    float L=floor(v0)+.5;vec3 st=gr*(v0-L)/g2;st*=min(1.,.14/max(length(st),1e-4));d=normalize(d-st);float w=VV(d)-L;w=WR(w);st=gr*w/g2;st*=min(1.,.06/max(length(st),1e-4));d=normalize(d-st);
    float er=fract(VV(d))-.5;s*=smoothstep(.5,.4,abs(fract(v0)-.5))*smoothstep(.2,.1,abs(er));}
   float a=length(d-V),wl=exp(-a*a*7.),ey=exp(-a*a*40.),near=exp(-a*2.);s0=cur(d,V,T)-1.7*exp(-a*1.9);float r=R0*(1.+.075*s0+.17*wl-.5*ey)-(id==2?.028:0.);
   n=normalize(d-gr*.008*(1.-wl)+(d-V)*(wl*1.2-ey*3.4));
   if(id==1){float pu=.5+.5*sin(dot(d,vec3(5.,7.5,6.))+2.6*sin(d.y*8.+d.x*6.+T*.1)-T*1.7);pu*=pu*pu;col=mix(mix(vec3(.4,.29,1.),vec3(.7,.56,1.),.5+.5*sin(d.x*5.-d.y*9.+d.z*4.)),vec3(1.,.5,.72),clamp(near*2.-.5,0.,1.));e=.06+.4*pu+.3*ey+.2*wl;s*=.85+.5*pu;}
   else{col=mix(col,vec3(1.,.42,.6),ey);e=ey*ey*.6;}
   p=C+d*r;}
  else{float cy=uYaw*.35-yaw;
   if(id==3){// l'anneau : d'autres lignes de courant, qui tournent plus vite près de la planète
    float rr=p.x,an=k*6.28318+T*.2/(rr*sqrt(rr)),w=sin(an*2.+rr*9.-T*.5);p=vec3(cos(an)*rr,.012*w,sin(an)*rr);n=vec3(.12*w*cos(an),1.,.12*w*sin(an));
    e*=.4+6.*pow(.5+.5*sin(an*2.-rr*24.+T*.4),5.);p.yz=rt(.5)*p.yz;n.yz=rt(.5)*n.yz;p.xy=rt(.33)*p.xy;n.xy=rt(.33)*n.xy;p+=C;}
   else{float j=p.x,l=fract((j+T*.3)/9.),an=k*6.28318,rr=(.05+1.2*l)*(1.+.13*sin(an*2.+1.+l*3.)+.08*sin(an*3.-l*5.+T*.2));p=vec3(cos(an)*rr,-1.236,sin(an)*rr);n=vec3(0,1,0);e=.02+.3*pow(.5+.5*sin(an*2.+j*2.-T*.8),6.);s*=smoothstep(0.,.05,l)*smoothstep(1.,.6,l);}
   p.xz=rt(cy)*p.xz;n.xz=rt(cy)*n.xz;}
 }
 p.yz=rt(uPit)*p.yz;n.yz=rt(uPit)*n.yz;
 if(sh==14){vec2 q=vec2(mod(I,13.)-6.,floor(I/13.)-6.)*.196;q.y+=.05;float r=length(q-uMo.xy),wv=.5+.5*sin(length(q)*4.5-T*1.6);float a2=clamp(exp(-r*r*4.)*1.25+wv*wv*wv*.35,0.,1.);
  float A=.7854*(1.-a2)+uHeat;p*=mix(.74,1.12,a2);p.xy=rt(A)*p.xy;n.xy=rt(A)*n.xy;float tw=a2*.9*sin(T*.8+I);p.xz=rt(tw)*p.xz;n.xz=rt(tw)*n.xz;p+=vec3(q,a2*.55-.2-dot(q,q)*.22);col=mix(col,f.rgb,a2);e=a2*a2*.34;}
 else if(sh==15){float x=mod(I-T*.42-uHeat*.5,30.),sc=1.34*pow(.905,x),th=I*.93+T*.05;p.x*=.86;vec3 q=p*sc*.4;q.xy=rt(.12*sin(I*3.))*q.xy;q.xz=rt(-cos(th)*.75)*q.xz;q.yz=rt(sin(th)*.55)*q.yz;n.xz=rt(-cos(th)*.75)*n.xz;n.yz=rt(sin(th)*.55)*n.yz;p=q+vec3(cos(th)*sc*.86,sin(th)*sc*.93+.06,.55-1.9*(1.-sc/1.28));s*=smoothstep(0.,1.,x)*mix(.45,1.,min(1.,sc));e*=mix(1.,.6,smoothstep(8.,28.,x));}
 else if(sh==17){float op=clamp(.5+uMo.y*.45,0.,1.);if(id>0&&id<10){float ph=mix(.98,.2,op);vec2 o=vec2(.88,0.);p.xy=rt(ph)*(p.xy-o)+o;n.xy=rt(ph)*n.xy;p.z+=.05*k-.02;float a3=I*.69813;p.xy=rt(a3)*p.xy;n.xy=rt(a3)*n.xy;}
  else if(id>9){float z=h1(I)*2.2-.9,a3=I*2.399+T*.05,rr=.88*sqrt(h1(I+5.))*mix(1.,.75,step(z,.2));float fo=uMo.y*1.1,bl=min(abs(z-fo),1.4);float rad=.035+.03*h1(I+2.);vec3 ce=vec3(cos(a3)*rr,sin(a3)*rr,z);
   float w=smoothstep(.05,.5,bl);vec2 di=normalize(p.xy+1e-4)*mix(sqrt(k),1.,step(.62,h.x))*(rad+.2*bl);p=ce+mix(p*rad,vec3(di,0.),w);n=mix(n,vec3(0,0,1),w);e*=mix(1.,.45,w);s*=mix(1.,.75,w);}p.y+=.04;}
 p.xz=rt(yaw)*p.xz;n.xz=rt(yaw)*n.xz;
 if(sh==0){rv=reveal(p);if(id==1){float g2=rv*(1.+.25*sin(T*2.+p.x*5.));p+=n*k*g2;n=normalize(n+vec3(0,.4*rv,0));s*=mix(.8,1.,rv);}col=mix(col,f.rgb,rv);e*=mix(.75+.35*sin(T*1.3+p.x*3.+p.y*2.),.35,rv);}
 else if(sh==1){rv=reveal(p);if(id==2){float l2=fract(k+T*.12);p.y-=(l2-k)*1.06*rv*step(k,l2);e*=mix(.25,1.,rv);col=mix(col,f.rgb,rv);}else if(id==1){float l=fract(k+T*.09);p.y=mix(1.4-2.3*l,-.5+2.*l,rv);p.x+=.12*sin(T+k*50.);s*=sin(l*3.14);e=mix(.15,.9,rv);}else if(p.y>.05||id==0){p.y+=0.;}float fl=.75+.35*sin(T*1.5+p.x*6.+sin(p.y*9.-T*2.)*2.);col=mix(col,f.rgb,rv);e=id==1?e:mix(e*.12,e*fl,rv);}
 else if(sh==5){rv=reveal(p);if(id==1){s*=smoothstep(.1,.9,rv);p+=wob(p*3.,T)*.012;}if(id==2){p+=wob(p+k*9.,T*.5)*.15;e=.8*rv;s*=.5+.6*rv;}col=mix(col,f.rgb,rv);}
 else if(sh==11&&id==1){rv=reveal(p);col=mix(col,f.rgb,rv);}else if(sh==11&&id>1){rv=reveal(p);if(id==2){float l=fract(T*.035+k);p.y-=l*l*.35;s*=smoothstep(1.,.85,l)*smoothstep(0.,.1,l);}s*=1.-rv*.85;}
 else if(sh==16){rv=reveal(p);if(id==1){p.y=mix(p.y-.03,p.y,rv);p.x+=sin(T*1.6+p.x*4.)*.012*rv;s*=mix(.35,1.05,rv);}col=mix(col,f.rgb,rv);}
 // l'érosion : quelques grains se détachent et partent au vent
 if(h.w<.028&&uCalm<.5&&sh!=15&&(sh!=18||id==1||id==3)){float l=fract(h.z*7.+T*.13);p+=vec3(1.1,.22,.15)*l*l*(.5+h.x)+wob(p*2.+h.x*4.,T*.7)*.13*l;s*=(1.-l);e+=.12*l;}
 g.p=p;g.n=n;g.c=pow(max(col,0.),vec3(2.2));g.e=e;g.s=s;return g;}
G ga(int i,vec4 h){int j=i%uNA;G g=get(uA,ivec2(j%uW,j/uW),h);g.s*=uSA;return g;}
G gb(int i,vec4 h){int j=i%uNB;G g=get(uB,ivec2(j%uW,j/uW),h);g.s*=uSB;return g;}
G grain(int i,out vec4 h){h=hash(uint(i));G g;if(uM<=0.)g=ga(i,h);else if(uM>=1.)g=gb(i,h);else{G a=ga(i,h),b=gb(i,h);
  // vague de transformation : par nappes, de haut en bas, avec un tourbillon
  float nz=.5+.25*(sin(a.p.x*3.+a.p.z*2.)+sin(b.p.y*3.1+b.p.x*2.));float d=(.5*nz+.35*(1.-clamp(a.p.y*.4+.5,0.,1.))+.15*h.x)*.42;float m=smoothstep(d,d+.58,uM),w=sin(m*3.14159);
  if(uCalm>.5)w=0.;vec3 p=mix(a.p,b.p,m);
  // au milieu du chemin, les grains filent en brins dans une trombe qui touche l'eau
  float st=floor(h.x*15.),y=h.y,th=fract(h.x*15.)-.5,rr=(.07+1.12*pow(y,1.8))*(.66+.42*h1(st+3.))+.05*th*(1.+y),an=st*.41888+y*(4.6+2.*h1(st))-uT*2.2-uM*7.+(h.z-.5)*(.1+.16*y);vec3 tw=vec3(cos(an)*rr+.16*sin(y*5.+uT*1.5)*(1.-y),-1.24+2.75*y+.05*h.w,sin(an)*rr);
  p=mix(p,tw,pow(w,1.35)*.9);p+=wob(p*2.2+h1(st),uT*1.4)*w*.06;p.y=max(p.y,-1.238);
  g.p=p;g.n=mix(a.n,b.n,m);g.c=mix(a.c,b.c,m);g.e=mix(a.e,b.e,m)+w*.16;g.s=mix(a.s,b.s,m)*(1.-w*.22);}
 vec2 q=g.p.xy-uMo.xy;float L=dot(q,q);float k=exp(-L*13.)*uPush;g.p.xy+=q*k*(.6+h.x);g.p.z+=k*.22*(h.y-.3);g.p+=(h.xyz-.5)*uHeat*.05;
 if(uDive>0.){vec3 og=g.p;float D=uDive*uDive;vec3 o=normalize(g.p-vec3(0.,.05,0.)+(h.xyz-.5)*.4);g.p+=o*D*(1.2+4.*h.x*h.x);g.p.xy=rt(D*(.5+h.y))*g.p.xy;
  // dedans : un tunnel fait des grains de la forme traversée
  float q2=smoothstep(.45,.97,uDive),z=fract(h.z*3.+uT*.09),a0=(atan(og.y-.05,og.x)+(h.y-.5)*.9)/6.28318*78.,sn=floor(a0),an=(sn+.5+(fract(a0)-.5)*.5)*.0805537+z*2.2+uT*.1+.5,R=(.86+.62*h1(sn+2.)+.05*h.w)*(1.+.1*sin(z*7.+sn));g.p=mix(g.p,vec3(cos(an)*R,sin(an)*R,uCam.z+.2-9.5*(1.-z)),q2);g.n=mix(g.n,vec3(-cos(an),-sin(an),.6),q2);g.c+=q2*(.03+.05*h.w);g.e+=.32*q2;g.s*=mix(1.,.85,q2);}
 return g;}
`;
const LS = `uniform mat3 uL;uniform float uRad;
vec3 ls(vec3 p){vec3 q=uL*p;return vec3(q.xy/1.95,-q.z/2.6);}
`;
export const shV =
  GR +
  LS +
  `void main(){vec4 h;G g=grain(gl_VertexID,h);gl_Position=vec4(ls(g.p),1.);gl_PointSize=max(1.,uRad*g.s*525./1.95*1.25);if(g.s<.15)gl_Position.x=9.;}`;
export const shF = HEAD + `void main(){}`;
export const grV =
  GR +
  LS +
  `uniform sampler2D uSh;uniform float uH,uFlip;uniform mat4 uSky;uniform float uCl;out vec4 vC;out float vE;
void main(){vec4 h;G g=grain(gl_VertexID,h);vec3 p=g.p;vec3 l=ls(p)*.5+.5;float sh=0.;for(int i=0;i<4;i++){vec2 o=(vec2(float(i&1),float(i>>1))-.5+(h.xy-.5)*.9)*.0058;sh+=step(l.z-.017,textureLod(uSh,l.xy+o,0.).r);}sh*=.25;
 vec3 L=vec3(uL[0][2],uL[1][2],uL[2][2]);float nl=length(g.n);vec3 n=g.n/max(nl,.01);n=normalize(n+(h.xyz-.5)*.24);
 vec3 eye=vec3(0.,uCam.w,uCam.z),V=normalize(eye-p);if(dot(n,V)<-.15)n=-n;
 float df=max(dot(n,L),0.);vec3 key=uSky[3].rgb*1.75,rim=uSky[2].rgb,top=uSky[0].rgb,hor=uSky[1].rgb;
 vec3 amb=mix(hor*.2+.012,top*.6+hor*.24+.05,n.y*.5+.5);float fr=pow(1.-max(dot(n,V),0.),3.);
 vec3 bk=normalize(vec3(.45,.3,-.85));float rm=max(dot(n,bk),0.);
 vec3 c=g.c*(key*df*sh+amb)+rim*(rm*.9+fr*.32)*(.25+g.c*.9)*(.45+.55*sh);
 vec3 H=normalize(L+V);float sp=pow(max(dot(normalize(n+(h.yzw-.5)*.5),H),0.),60.);c+=key*sp*sh*.5*(.3+g.c);
 float gli=step(.985,h.y)*pow(.5+.5*sin(uT*2.5+h.x*60.),12.);c+=gli*(rim+key)*.7*(.2+sh);
 c+=g.c*g.e*3.4;vE=g.e;
 if(uFlip>.5)p.y=-2.5-p.y;vec3 q=p-eye;float z=-q.z;vec2 s=q.xy*uCam.x/z;s.x/=uAs;s.y+=uCam.y;
 float fade=smoothstep(.15,.9,z);gl_Position=vec4(s,clamp(z/14.,0.,1.)*2.-1.,1.);if(z<.12||g.s<.06||(uFlip>.5&&p.y>-1.25))gl_Position=vec4(9.);
 float r=uRad*g.s*(.78+.5*h.z)*uCam.x/z*uH;gl_PointSize=clamp(r,1.,uH*mix(.03,.012,uDive));
 float fg=smoothstep(8.,12.,z);vC=vec4(mix(c,hor*.8,fg*.7),fade);}`;
export const grF =
  HEAD +
  `uniform float uA1;in vec4 vC;in float vE;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float l=1.-.33*d+.2*dot(q,vec2(-.6,-.7));o=vec4(vC.rgb*mix(l,1.,min(vE,1.))*vC.a,uA1);}`;
export const FS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
// ciel : astre géant, cumulus éclairés, dunes
export const skF =
  HEAD +
  CAM +
  NOI +
  `uniform mat4 uSky;uniform float uCl,uT,uYM;in vec2 v;out vec4 o;
uniform vec4 uMn;uniform float uPk,uWarp,uHd;
vec2 h22(vec2 p){float n=h2(p);return vec2(n,fract(n*57.31+p.x*.137));}
float wo(vec2 p){vec2 i=floor(p),f=fract(p);float d=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 r=g+h22(i+g)-f;d=min(d,dot(r,r));}return 1.-d;}
float cl(vec2 p){float n=ns(p*.75+5.);return n*.55+wo(p*1.5+n)*.3+wo(p*3.7)*.13+wo(p*8.3)*.07;}
float rid(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){float n=1.-abs(ns(p)*2.-1.);s+=a*n*n;p=p*2.07+4.3;a*=.48;}return s;}
void main(){vec2 p=vec2((v.x*2.-1.)*uAs/uCam.x,v.y*uYM);vec3 top=uSky[0].rgb,hor=uSky[1].rgb,mo=uSky[2].rgb;float y=p.y;
 hor*=mix(1.,.72,smoothstep(.0,.14,y));vec3 c=mix(hor,mix(hor,top,.7),smoothstep(0.,.17,y));c=mix(c,top*.8,smoothstep(.1,.38,y));
 vec2 m=p-uMn.xy;float R=uMn.z,E=uMn.w,r=length(m);float al=smoothstep(R,R-.003,r);
 float w=max(r-R,0.)/R;float an=atan(m.y,m.x);
 c+=mo*(.17*exp(-w*2.6)+.05*exp(-w*.8))*(1.-E);
 float ray=.55*ns(vec2(an*3.+2.,uT*.05))+.3*ns(vec2(an*9.,uT*.08+3.))+.15*ns(vec2(an*23.,uT*.1));if(an>2.6){float a2=an-6.28318;float r2=.55*ns(vec2(a2*3.+2.,uT*.05))+.3*ns(vec2(a2*9.,uT*.08+3.))+.15*ns(vec2(a2*23.,uT*.1));ray=mix(ray,r2,smoothstep(2.6,3.1416,an));}
 c+=mix(mo,vec3(1.),.35)*E*(1.9*exp(-w*34.)+.95*exp(-w*(2.+9.*(1.-ray)*(1.-ray)))*ray*ray*1.5+.12*exp(-w*1.5));
 c*=1.-al*mix(smoothstep(-.02,.1,y),1.,E);
 // cumulus : billes empilées, éclairées de côté
 float st=1.;for(int k=0;k<2;k++){float K=float(k);float sc=5.2-1.9*K;vec2 q=vec2(p.x*sc+uT*(.01+.012*K)+uWarp*(1.3+K)+K*9.3,y*sc*1.25+K*3.);float h=y/(.17+.1*K);
  float tw=ns(vec2(q.x*.9+3.,K));float th=mix(.98,.44,uCl)+.5*h*h/(.25+1.5*tw*tw)-.03;if(th>1.1)continue;float n=cl(q),d=smoothstep(th,th+.035+.3*uHd,n);if(d>.002){float n2=cl(q+vec2(-.13,.16));float lit=clamp(.5+(n-n2)*3.6+.22*h,0.,1.);
   vec3 sh=hor*.36+top*.5,li=mix(hor,mo,.68)*(1.02-.55*E);vec3 k2=mix(sh,li,smoothstep(.15,.95,lit));k2=mix(k2,hor*.85,smoothstep(.07,-.01,y)*.7);c=mix(c,k2,d*(.96-.1*K));st*=1.-d;}}
 // montagnes
 if(uPk>.02){float hh=uPk*(.012+.135*pow(rid(vec2(p.x*4.3+11.,1.)),1.5)*(.55+.9*smoothstep(.02,.22,abs(p.x-.03))));float d=smoothstep(.0012,-.0012,y-hh);if(d>0.){float e=.004;float s1=rid(vec2(p.x*9.,y*13.+3.)),s2=rid(vec2((p.x-e)*9.,(y+e)*13.+3.));float lt=clamp(.5+(s1-s2)*7.,0.,1.);float sn=smoothstep(.35,.6,y/max(hh,.001)*.75+s1*.35);vec3 rk=mix(top*.35+hor*.12,hor*.42+top*.2,lt),sw=mix(hor*.5+top*.4,mix(hor,mo,.75)*.95,lt);vec3 k3=mix(rk,sw,sn);k3=mix(k3,hor*.8,smoothstep(.07,0.,y)*.65);c=mix(c,k3,d);st*=1.-d;}}
 for(int k=0;k<3;k++){float K=float(k);float hh=.036-.0125*K+.026*(fb(vec2(p.x*(5.+4.*K)+K*7.+3.,K))-.45);float d=smoothstep(.0012,-.0012,y-hh);vec3 dk=mix(hor*.6,top*.2+hor*.03,.3+.35*K);dk+=mo*.05*smoothstep(.008,0.,hh-y);c=mix(c,dk,d);st*=1.-d;}
 c+=hor*.18*exp(-y*60.);
 o=vec4(c,st);}`;
export const bgF =
  HEAD +
  CAM +
  NOI +
  `uniform vec4 uMn;uniform mat4 uSky;
float crat(vec2 p){vec2 i=floor(p),f=fract(p);float s=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);float a=h2(i+g),b=h2(i+g+7.7),rr=.1+.3*a*a*a;vec2 r=(g+.15+.7*vec2(b,fract(a*31.))-f)/rr;float d=length(r);if(d<1.4)s+=(dot(r,vec2(-.7,.7))*smoothstep(1.02,.7,d)*.55+smoothstep(.22,0.,abs(d-1.))*.1)*(.5+b);}return s;}
// ajoute l'astre à un point du ciel, renvoie la lumière qu'il émet
float astre(vec2 p,float st,float full,inout vec3 c){vec2 m=p-uMn.xy;float R=uMn.z,E=uMn.w,r=length(m);float px=.0011;float al=smoothstep(R+px,R-px,r);float hz=mix(smoothstep(-.02,.1,p.y),1.,E);vec3 top=uSky[0].rgb,hor=uSky[1].rgb*.8,mo=uSky[2].rgb;
 if(al>0.){vec2 u=m/R;float zz=sqrt(max(0.,1.-dot(u,u)));vec2 su=u/(.5+.5*zz);float ma=smoothstep(.36,.62,fb(su*1.35+vec2(7.3,2.1)));float tx=mix(.42,.86,ma)+.16*(fb(su*6.)-.5);if(full>.5)tx+=crat(su*2.2+3.)*.34+crat(su*5.3+9.)*.24*(.4+ma)+crat(su*12.)*.12;
  float lim=.3+.75*smoothstep(-.85,.8,dot(vec3(u,zz),normalize(vec3(-.6,.5,.62))));vec3 mc=mix(hor*.35+top*.35,mo*.97,clamp(tx*lim,0.,1.2));mc=mix(mc,top*.06+hor*.015*tx,E);c+=mc*al*st*hz;}
 float w=max(r-R,0.)/R;return st*mix(al*.34*hz,(1.-al)*exp(-w*4.5)*1.1,E);}
uniform sampler2D uS,uR;uniform float uT,uYM,uDive,uGrow;uniform vec4 uRi[5];uniform vec2 uRs;in vec2 v;out vec4 o;float A=0.,RA=0.;
float wh(vec2 q){return .55*ns(q*vec2(1.2,3.)+uT*vec2(.12,.35))+.3*ns(q*vec2(3.1,7.)-uT*vec2(.2,.5))+.15*ns(q*vec2(8.,15.)+uT*.8);}
uniform vec2 uMan;
float man(vec2 p){float d=length(p-vec2(0.,.9))-.085;float w=mix(.2,.085,smoothstep(.12,.76,p.y));vec2 q=vec2(abs(p.x),p.y);d=min(d,max(q.x-w,max(.2-p.y,p.y-.8)));d=min(d,max(abs(q.x-.065)-.038,max(-p.y,p.y-.3)));d=min(d,max(abs(p.x-.16-(.7-p.y)*.22)-.028,max(.44-p.y,p.y-.74)));return d;}
void main(){vec2 n=v*2.-1.;float x=n.x*uAs/uCam.x,y=(n.y-uCam.y)/uCam.x;vec3 c;
 if(y>=0.){vec4 s=texture(uS,vec2(v.x,y/uYM));c=s.rgb;A=astre(vec2(x,y),s.a,1.,c);if(length(vec2(x,y)-uMn.xy)<uMn.z)s.a=0.;vec2 q=vec2(x,y)*190.,i=floor(q);float h=h2(i);float d=length(fract(q)-.5-(vec2(h2(i+3.),h2(i+7.))-.5)*.6);
  c+=smoothstep(.988,1.,h)*smoothstep(.17,.0,d)*s.a*smoothstep(.02,.2,y)*(.6+.4*sin(uT*2.+h*900.))*vec3(.9,.92,1.)*(1.-min(1.,dot(uSky[0].rgb,vec3(3.))));}
 else{float z=(uCam.w+1.25)/(-y);vec2 q=vec2(x*z,z);float e=.035,at=clamp(1.6/z,.0,1.);float a0=wh(q*1.3);vec2 g=vec2(wh(q*1.3+vec2(e,0.))-a0,wh(q*1.3+vec2(0.,e))-a0)/e;g*=.3;
  for(int k=0;k<5;k++){vec4 r=uRi[k];float t=uT-r.z;if(t<0.||t>5.)continue;vec2 d=q-r.xy;float l=length(d);float w=l-t*.62;g+=normalize(d+1e-4)*sin(w*26.)*exp(-w*w*26.)*exp(-t*.9)*r.w;}
  vec2 di=g*at;float sy=max(0.,-y+di.y*.012);vec4 s=texture(uS,vec2(v.x+di.x*.012,min(.999,sy/uYM)));vec2 ru=v+vec2(di.x*.018/uAs,di.y*.022);vec4 rf=texture(uR,ru);RA=rf.a;{vec2 mp=vec2(x+di.x*.024*uAs/uCam.x,sy);astre(mp,s.a,0.,s.rgb);}
  float dep=clamp(-y/.13,0.,1.);vec3 dk=uSky[0].rgb*.12;c=mix(dk,s.rgb,mix(.78,.2,dep));c=mix(c,rf.rgb*mix(.74,.46,dep)+dk*.25,rf.a*mix(.95,.82,dep));
  c+=uSky[2].rgb*pow(max(0.,g.y),3.)*.35*at;c+=uSky[1].rgb*.15*exp(y*70.);}
 // la silhouette et sa lanterne. Le reflet part des pieds, ondule de plus en plus en s'éloignant, et passe derrière celui de la sculpture
 {float H=.0225;vec2 q=(vec2(x,y)-uMan)/H;if(abs(q.x)<3.6&&abs(q.y)<3.6){float re=step(q.y,0.),d=abs(q.y),z=(uCam.w+1.25)/max(.004,-y);
  float wv=sin(z*4.3+uT*1.25)*.5+sin(z*9.1-uT*1.9+1.7)*.32+sin(z*2.1-uT*.7+.6)*.3;q.x+=re*wv*.085*smoothstep(0.,.75,d);q.y=d;
  float aa=mix(.02,.045+.05*d,re),dm=man(q),vis=mix(1.,(.74-.3*smoothstep(0.,1.,d))*(1.-RA),re);vec3 k=uSky[0].rgb*.05+uSky[2].rgb*.35*smoothstep(-.05,.0,dm)*smoothstep(-.1,.1,-q.x)*(1.-.6*re);c=mix(c,k,smoothstep(aa,-aa,dm)*vis);
  vec2 l=q-vec2(.27,.4);l.y*=mix(1.,.55,re);float ld=length(l),fl=.95+.03*sin(uT*2.3)+.02*sin(uT*3.7+1.);c+=vec3(1.,.62,.25)*(1.6*smoothstep(.06,.02,ld)*(1.-.55*re)+.05/(ld*ld*9.+.12)*smoothstep(3.1,.8,ld))*mix(1.,.6*(1.-RA),re)*fl;}}
 o=vec4(c,A);}`;
export const dnF =
  HEAD +
  `uniform sampler2D uS;uniform vec2 uD;uniform float uTh;in vec2 v;out vec4 o;void main(){vec4 k=vec4(0);for(int j=0;j<2;j++)for(int i=0;i<2;i++)k+=min(texture(uS,v+(vec2(i,j)-.5)*uD*2.),vec4(9.));k*=.25;float l=max(k.r,max(k.g,k.b));o=vec4(k.rgb*smoothstep(uTh,uTh+.9,l),k.a);}`;
export const blF =
  HEAD +
  `uniform sampler2D uS;uniform vec2 uD;in vec2 v;out vec4 o;void main(){vec3 c=texture(uS,v).rgb*.196;c+=(texture(uS,v+uD*1.41).rgb+texture(uS,v-uD*1.41).rgb)*.297;c+=(texture(uS,v+uD*3.29).rgb+texture(uS,v-uD*3.29).rgb)*.0945;c+=(texture(uS,v+uD*5.2).rgb+texture(uS,v-uD*5.2).rgb)*.0104;o=vec4(c,1.);}`;
// rayons : la lumière de l'astre, découpée par la sculpture
export const ryF =
  HEAD +
  `uniform sampler2D uS;uniform vec2 uSun;uniform float uT;in vec2 v;out vec4 o;void main(){vec2 d=(uSun-v)*.92/26.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5);vec2 p=v+d*j;float s=0.,k=1.;for(int i=0;i<26;i++){s+=texture(uS,p).a*k;k*=.957;p+=d;}o=vec4(vec3(s/15.5),1.);}`;
// poussière au premier plan, hors du plan de netteté
export const duV =
  HEAD +
  CAM +
  `uniform vec2 uMan;uniform float uT,uH,uWarp;uniform mat4 uSky;out vec3 c;float h1(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){float i=float(gl_VertexID);float z=1.3+3.6*h1(i);vec2 s=vec2(fract(h1(i+.3)+uT*(.006+.01*h1(i+.9))+uWarp*.35/z)*2.4-1.2,fract(h1(i+.6)+.02*sin(uT*.3+i)+uT*.004)*2.3-1.15);gl_Position=vec4(s,0.,1.);gl_PointSize=uH*(.004+.028*pow(h1(i+.2),3.)/z*2.);c=mix(uSky[2].rgb,uSky[1].rgb,h1(i+.4))*(.05+.16*pow(h1(i+.7),3.))*(.6+.4*sin(uT*.8+i));vec2 dm=(s-vec2(uMan.x*uCam.x/uAs,uMan.y*uCam.x+uCam.y))*vec2(uAs,1.);c*=smoothstep(.09,.2,length(dm));}`;
export const duF =
  HEAD + `in vec3 c;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(c*smoothstep(1.,.72,d)*(.7+.5*smoothstep(.5,.9,d)),0.);}`;
export const cpF =
  HEAD +
  `uniform sampler2D uS,uB1,uB2,uRy;uniform float uT,uFl,uAs,uRk;uniform vec3 uMc;uniform vec3 uFc;in vec2 v;out vec4 o;
void main(){vec2 q=v-.5;vec3 c=texture(uS,v).rgb;c.r=texture(uS,v+q*dot(q,q)*.006).r;c.b=texture(uS,v-q*dot(q,q)*.006).b;c+=texture(uB1,v).rgb*.35+texture(uB2,v).rgb*.45;c+=uMc*texture(uRy,v).r*uRk;c=mix(c,uFc,uFl);
 c*=1.-.55*dot(q*vec2(.8,1.),q*vec2(.8,1.))*1.6;c=c*1.05;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.32);
 c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;o=vec4(c,1.);}`;
