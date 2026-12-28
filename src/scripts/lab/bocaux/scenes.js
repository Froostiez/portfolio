// the eighteen small living scenes, one function each: p goes from -W to W and from -1.25 to 1.25
export const HELP = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){return vec2(h2(p),h2(p+17.3));}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float seg(vec2 p,vec2 a,vec2 b){p-=a;b-=a;return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));}
float box(vec2 p,vec2 b,float r){p=abs(p)-b+r;return length(max(p,0.))+min(max(p.x,p.y),0.)-r;}
#define SS(e,d) smoothstep((e)+gPx*1.5,(e)-gPx*.2,d)
vec2 cov(vec2 p,float ar){return vec2(p.x/ar,p.y)/2.6+.5;}
`;
export const SC = {
  reveal: `vec3 scene(vec2 p){vec2 q=p+uS*.06;vec2 u=cov(q,1.79);
 vec2 g=vec2(sin(T*.5)*.55*min(uW,1.6),cos(T*.37)*.5-.25);
 float n=(fb(p*3.+T*.1)-.5)*.7;
 float d=min(length(p-g)-.42-uE*.7,uM.x<8.?length(p-uM)-.5:9.);
 float m=smoothstep(.12,-.12,d+n);
 vec3 a=texture(uA,u).rgb,b=texture(uB,u).rgb;
 float ed=smoothstep(.2,0.,abs(d+n))*.35;
 return mix(a*.92,b*1.12,m)+ed*b;}`,
  petales: `vec3 scene(vec2 p){vec3 c=mix(vec3(.06,.05,.1),vec3(.2,.11,.19),smoothstep(1.3,-1.3,p.y));
 for(int l=0;l<4;l++){float L=float(l),s=2.3+L*.9;vec2 q=p;
  if(uM.x<8.){vec2 d=q-uM;q-=d/(dot(d,d)*6.+.5)*.35;}
  q+=vec2(sin(T*1.3+L+p.y*2.)*.1+uS.x*(.5+.2*L),T*(.3-.03*L)-uE*(.6+sin(p.x*5.+L*2.)*.5));
  q=q*s+L*7.3;vec2 i=floor(q),f=fract(q)-.5;vec2 r=h22(i);if(r.x>.72)continue;
  f-=(r-.5)*.5;float a=r.y*6.3+T*(r.x-.3)*2.5;f=rt(a)*f;f.x/=.35+.6*abs(cos(T*1.4+r.x*20.));
  float d=length(f*vec2(1.,1.7))-.17+.04*smoothstep(.05,.2,f.x)*smoothstep(.06,0.,abs(f.y));
  vec3 k=mix(vec3(1.,.63,.79),vec3(1.,.9,.95),r.y)*(1.-.17*L);k*=.8+.5*smoothstep(-.2,.2,f.x);
  c=mix(c,k,SS(0.,d/s));}
 float hp=-.93+.13*ns(vec2(p.x*2.2+uS.x*2.,1.))+uS.x*p.x*.4-uE*.12;
 for(int l=0;l<4;l++){float L=float(l);vec2 q=(p+vec2(L*.13,L*.09))*6.5;vec2 i=floor(q),f=fract(q)-.5,r=h22(i+L*9.);f-=(r-.5)*.4;f=rt(r.y*6.3)*f;
  float d=length(f*vec2(1.,1.6))-.42;if((i.y+.5)/6.5-L*.09<hp)c=mix(c,mix(vec3(.85,.42,.6),vec3(1.,.86,.92),r.x)*(.62+.13*L)*(.75+.6*f.x+.25),SS(0.,d/6.5));}
 return c;}`,
  prairie: `vec3 scene(vec2 p){float y=(p.y+1.25)/2.5;vec3 c=mix(vec3(.05,.20,.26),vec3(.02,.04,.11),smoothstep(0.,.9,y));
 c+=vec3(.9,.85,1.)*smoothstep(.17,.15,length(p-vec2(.32,.72)))*.85+vec3(.35,.65,.9)*exp(-length(p-vec2(.32,.72))*3.5)*.35;
 for(int l=0;l<4;l++){float L=float(l),w=.115-.016*(3.-L),b=-1.3+(3.-L)*.1;float id0=floor(p.x/w);
  for(int k=-4;k<=4;k++){float id=id0+float(k),r=h1(id+L*31.7),r2=h1(id*1.7+L*11.);float bx=(id+.5+(r-.5)*.7)*w;float H=(.62+.62*r)*(1.-.1*(3.-L));
   float h=(p.y-b)/H;if(h<0.||h>1.05)continue;
   float bend=sin(T*1.1+bx*2.2+L)*.13+sin(T*2.3+bx*5.)*.04-uS.x*.9;
   if(uM.x<8.){float dx=bx-uM.x;bend+=sign(dx)*exp(-dx*dx*9.)*.4;}
   float x=bx+bend*h*h,wd=.021*(1.-h)*(1.+.3*r2)+.002;
   vec3 kk=mix(vec3(.03,.14,.12),mix(vec3(.36,.78,.42),vec3(.55,.92,.72),r2),h)*(.35+.23*L);
   c=mix(c,kk,SS(wd,abs(p.x-x)));
   if(r2>.62){vec2 t=p-vec2(bx+bend,b+H);float fl=length(t)-.035*(.7+.5*sin(atan(t.y,t.x)*5.));c=mix(c,mix(vec3(1.,.66,.81),vec3(1.,.95,.98),r)*(.5+.17*L),SS(0.,fl));}}}
 for(int i=0;i<14;i++){float f=float(i);vec2 q=vec2((h1(f)-.5)*2.*uW+sin(T*.4+f*2.)*.18,-.5+h1(f+9.)*1.2+cos(T*.5+f)*.12);float d=length(p-q);c+=vec3(1.,.85,.45)*(.0011/(d*d+.0006))*(.5+.5*sin(T*2.+f*3.))*(1.+uE*2.);}
 return c;}`,
  flux: `vec3 scene(vec2 p){vec2 q=p+uS*.3;float s=fb(q*.95+vec2(T*.035,4.))*2.+.5*ns(q*2.2-T*.05)+uE*.25*sin(q.y*6.+T*3.);
 vec2 m=uM.x<8.?uM:vec2(sin(T*.3)*.4,cos(T*.23)*.55);float r=length(p-m);s+=exp(-r*2.4)*1.3*(1.+uE);
 vec3 c=vec3(.085,.05,.025);
 for(int k=0;k<3;k++){float N=11.+float(k)*9.;float v=s*N+float(k)*.37;float w=fwidth(v);float d=abs(fract(v)-.5);float id=floor(v);
  float a=atan(p.y-m.y,p.x-m.x);float br=.35+.65*smoothstep(.25,.8,ns(vec2(id*3.1,(q.x+q.y*1.7)*2.6-T*(.7+h1(id)))+vec2(0.,a*.6)));
  float ln=smoothstep(w*1.25,0.,d)*br*smoothstep(1.2,.25,w);
  c+=ln*mix(vec3(1.,.62,.24),vec3(1.,.90,.66),smoothstep(.9,.0,r)*.9+.3*h1(id))*(.95-.24*float(k));}
 return c+vec3(.45,.24,.08)*exp(-r*3.)*.5;}`,
  fils: `vec3 scene(vec2 p){vec2 q=p+uS*.3;vec3 c=mix(vec3(.05,.035,.10),vec3(.13,.07,.21),exp(-dot(p,p)));float s=0.,w=0.;vec2 m=uM.x<8.?uM:vec2(9.);
 vec2 a=q;for(int i=0;i<18;i++){float an=n1(a*.16+T*.0016)*18.;vec2 v=vec2(cos(an),sin(an));vec2 d=a-m;v+=vec2(-d.y,d.x)*exp(-dot(d,d)*7.)*9.;v=normalize(v);a-=v*.017;
  vec2 g=floor(a*62.);float r=h2(g);float k=.5+.5*cos(float(i)*.35-T*(3.+2.*r)+r*40.);s+=k*step(.80,r);w+=k;}
 s=smoothstep(.10,.62,s/w);vec3 k=mix(vec3(.62,.5,1.),vec3(1.,.62,.8),smoothstep(-.8,.8,p.x+.4*p.y));return c+k*s*(1.05+uE);}`,
  encre: `vec3 scene(vec2 p){vec2 q=p*.85;if(uM.x<8.){vec2 d=p-uM;float r=length(d);q+=vec2(-d.y,d.x)*exp(-r*r*5.)*1.3;}q+=uS*vec2(.7,.2)*(p.y+1.);
 float t=T*.12;vec2 a=vec2(fb(q*1.5+t),fb(q*1.5+vec2(5.2,1.3)-t));vec2 b=vec2(fb(q*1.5+3.4*a+vec2(1.7,9.2)+t*1.3),fb(q*1.5+3.4*a+vec2(8.3,2.8)-t));
 float f=fb(q*1.4+3.6*b);vec3 c=mix(vec3(.02,.015,.06),vec3(.2,.13,.5),smoothstep(.22,.55,f));
 c=mix(c,vec3(.52,.34,1.),smoothstep(.45,.68,b.x)*.95);c=mix(c,vec3(.6,.82,1.),smoothstep(.52,.72,b.y*.55+f*.5));
 float e=abs(fract(f*7.+b.x*3.)-.5);c+=vec3(.5,.45,1.)*smoothstep(.09,.0,e)*.22;
 return c*(1.15+uE*.5)*smoothstep(-.1,.5,f+.12);}`,
  croix: `vec3 scene(vec2 p){vec2 m=uM.x<8.?uM:vec2(sin(T*.6)*.5,cos(T*.43)*.7);float N=5.4;vec2 q=(p+uS*.12)*N;vec2 i=floor(q),f=fract(q)-.5;vec2 w=(i+.5)/N;
 float r=length(w-m);float wave=.5+.5*sin(r*7.-T*2.6);float k=clamp(exp(-r*r*2.6)*1.15+wave*wave*wave*.38+uE*.6,0.,1.);
 f=rt(.7854*(1.-k)+uS.x*1.5)*f;float L=mix(.17,.36,k),wd=mix(.022,.06,k);
 float d=min(box(f,vec2(L,wd),wd),box(f,vec2(wd,L),wd));vec3 c=mix(vec3(.10,.03,.045),vec3(.34,.07,.09),exp(-dot(p-m,p-m)*1.6));
 c+=exp(-max(d,0.)*13.)*k*vec3(.5,.18,.33)*.5;return mix(c,mix(vec3(.62,.34,.36),vec3(1.,.80,.72),k),SS(0.,d/N)*(.4+.6*k));}`,
  bokeh: `vec3 scene(vec2 p){float fo=uM.x<8.?uM.y*.8:sin(T*.35);vec3 c=mix(vec3(.02,.045,.08),vec3(.04,.13,.20),.5+.4*p.y);
 for(int i=0;i<30;i++){float f=float(i),z=h1(f*3.3)*2.-1.;vec2 q=vec2((h1(f)*2.-1.)*max(uW,.95),mod(h1(f+5.)*3.+T*.04*(1.+z*.5)+uE*.2*z,3.)-1.5)+uS*(.4+.35*z);
  float bl=abs(z-fo);float R=.035+bl*.17;float d=length(p-q)-R;float s=.008+.03*bl;float a=smoothstep(s,-s,d);float ring=smoothstep(s*2.,0.,abs(d+s));
  vec3 k=i%4==0?vec3(1.,.93,.8):i%4==1?vec3(1.,.66,.32):i%4==2?vec3(1.,.62,.78):vec3(.6,.85,1.);
  c+=k*(a*.55+ring*.3)*mix(1.6,.24,smoothstep(0.,.75,bl));}
 return c;}`,
  devise: `vec3 scene(vec2 p){float N=34.;vec3 c=mix(vec3(.045,.035,.1),vec3(.09,.06,.22),exp(-dot(p,p)*1.3));
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 i=floor(p*N)+vec2(x,y),r=h22(i);vec2 w=(i+.5+(r-.5)*.6)/N;
  float sc=uE*1.1+.5*smoothstep(.6,1.,sin(T*.35))*.0;vec2 dp=(vec2(ns(w*2.+T*.4),ns(w*2.+9.-T*.4))-.5)*sc+uS*.35;
  if(uM.x<8.){vec2 d=w-uM;dp+=d*exp(-dot(d,d)*9.)*-1.4;}
  vec2 s=w+dp;float tx=texture(uA,vec2(s.x/1.36,(s.y+.08)/1.36)*.5+.5).r*step(abs(s.x),1.3)*step(abs(s.y),1.25);
  float tw=.65+.35*sin(T*3.+r.x*40.);float d=length(p-w);float a=max(tx,step(.985,r.x)*.5);
  vec3 k=mix(vec3(.62,.32,1.),vec3(.35,.72,1.),clamp(w.x*.5+.5-w.y*.2,0.,1.));
  c+=k*a*tw*(SS(.011,d)*1.25+.00016/(d*d+.0004));}
 return c;}`,
  sceau: `vec3 scene(vec2 p){float n=fb(p*1.6+vec2(uS.x*2.,T*.12));vec3 c=mix(vec3(.13,.02,.045),vec3(.42,.06,.11),n*(1.-.25*p.y));
 float ray=smoothstep(.45,.9,ns(vec2((p.x+p.y*.35)*4.+T*.1,1.)));c+=vec3(.5,.13,.15)*ray*.25*smoothstep(-1.2,1.2,p.y);
 for(int i=0;i<16;i++){float f=float(i);float R=.012+.03*h1(f);vec2 q=vec2((h1(f+2.)*2.-1.)*uW*.9+sin(T+f)*.04+uS.x*.5,mod(h1(f+4.)*3.+T*(.1+.2*h1(f))+uE*.4,3.)-1.5);float d=length(p-q);c+=vec3(1.,.75,.7)*(smoothstep(.012,0.,abs(d-R))*.3+SS(R*.3,length(p-q-R*.35))*.5);}
 vec2 q=p-vec2(uS.x*.5,.04*sin(T*.8));q=rt(uS.x*1.4+sin(T*.5)*.12)*q;float cs=cos(sin(T*.6)*.6+uE*1.5);q.x/=max(abs(cs),.15);
 vec2 sh=q+vec2(-.05,.09);float ds=length(sh);c*=1.-.55*smoothstep(.8,.5,ds);
 vec4 t=texture(uA,q/.86*.5+.5);if(abs(q.x)<.85&&abs(q.y)<.85)c=mix(c,t.rgb/max(t.a,.01)*(1.+.5*sin(T*.6)*q.x),t.a);
 return c;}`,
  galerie: `vec3 card(vec2 q,float id){vec2 u=clamp(q*.5+.5,.01,.99);float c=mod(id,4.),r=floor(mod(id,8.)/4.);return textureLod(uA,vec2((c+u.x)/4.,1.-(r+1.-u.y)/2.),1.).rgb;}
vec3 scene(vec2 p){vec3 c=mix(vec3(.03,.025,.08),vec3(.17,.08,.34),exp(-dot(p,p)*1.4));float best=-9.;float a0=T*.22+uS.x*2.5+(uM.x<8.?uM.x*.5:0.);
 for(int i=0;i<15;i++){float f=float(i),a=f*2.399+a0*(1.+.0*f),y=(h1(f+3.)-.5)*2.;float z=cos(a),x=sin(a)*max(.78,uW*.62);if(z<best)continue;
  float s=.14+.085*z;float per=1./(1.5-z*.45);vec2 q=(p-vec2(x,y*(1.05+uE*.3)*per*1.15))/(s*vec2(max(abs(cos(a*.5+.0)),.4)*1.2,1.));q=rt((h1(f)-.5)*.3)*q;
  if(max(abs(q.x),abs(q.y))<1.){best=z;c=card(q,f)*mix(.28,1.12,smoothstep(-1.,1.,z))+vec3(.12,.06,.25)*(1.-smoothstep(-1.,.6,z));}}
 for(int i=0;i<18;i++){float f=float(i);vec2 q=vec2(sin(f*2.4+a0*1.3)*max(.9,uW*.8),(h1(f+7.)*2.-1.)*1.2);float d=length(p-q);c+=vec3(.7,.6,1.)*.00012/(d*d+.0002);}
 return c;}`,
  zoom: `vec3 card(vec2 q,float id){vec2 u=clamp(q*.5+.5,.01,.99);float c=mod(id,4.),r=floor(mod(id,8.)/4.);return textureLod(uA,vec2((c+u.x)/4.,1.-(r+1.-u.y)/2.),.5).rgb;}
vec3 scene(vec2 p){vec2 v=uM.x<8.?uM*.25:vec2(sin(T*.3),cos(T*.24))*.1;p-=v;vec3 c=mix(vec3(.015,.025,.07),vec3(.08,.17,.46),exp(-dot(p,p)*2.2));float tr=T*.09+uE*.12;
 for(int i=0;i<24;i++){float k=float(i)-fract(tr*16./3.);float id=float(i)+floor(tr*16./3.);float z=.3+k*.13;if(z<.1)continue;
  float a=id*2.399+uS.x*2.;vec2 q=(p+v*(1.-1./(1.+z))-vec2(cos(a),sin(a))*.3/z)/(.15/z);
  if(max(abs(q.x),abs(q.y*1.25))<1.){float fo=exp(-z*.42);return mix(vec3(.06,.12,.34),card(q,id),fo)*smoothstep(.1,.3,z);}}
 return c;}`,
  arbre: `vec3 scene(vec2 p){vec3 c=mix(vec3(.05,.04,.1),vec3(.12,.07,.2),exp(-dot(p,p)));vec2 q=p-vec2(0.,-1.2);float L=.62,d=9.,g=0.,id=1.;float gr=6.2+.8*sin(T*.4);
 float sw=uS.x*.55+sin(T*.7)*.03;float fire=9.;vec2 e=q;float side=0.;
 for(int i=0;i<8;i++){float f=float(i);float l=L*clamp(gr-f,0.,1.);float s=length(vec2(e.x,e.y-clamp(e.y,0.,l)))-.018*pow(.74,f);
  d=min(d,s);float path=step(h1(id*1.37+floor(T*.45)),.62)*step(side,.5);if(f<.5)path=1.;if(path>.5&&side<.5)fire=min(fire,s);else side=1.;
  e.y-=l;float b=e.x<0.?-1.:1.;id=id*2.+(b>0.?1.:0.);float an=.8*pow(.52,f)*(.9+.14*h1(id))*b+sw;e=rt(-an)*e;e=vec2(e.x,e.y);L*=.79;}
 float tip=length(e);
 c+=vec3(.55,.42,1.)*(SS(0.,d)*.75+.0045/(max(d,0.)+.018));
 c+=mix(vec3(1.,.25,.05),vec3(1.,.8,.35),.5+.5*sin(T*7.+p.y*9.))*(SS(.004,fire)*1.1+.011/(max(fire,0.)+.02))*(.8+uE);
 c+=vec3(1.,.7,.85)*SS(.016,tip);
 for(int i=0;i<18;i++){float f=float(i);float y=fract(h1(f)+T*(.05+.08*h1(f+1.)));vec2 s=vec2((h1(f+3.)-.5)*1.6+sin(T+f+y*6.)*.12+uS.x*y,-1.1+y*2.4);float r=length(p-s);c+=vec3(1.,.45,.12)*.00016/(r*r+.00012)*(1.-y)*(1.+3.*uE);}
 return c;}`,
  raquette: `vec3 scene(vec2 p){vec3 c=mix(vec3(.02,.065,.08),vec3(.07,.24,.24),exp(-dot(p-vec2(0.,.2),p-vec2(0.,.2))));
 float cy=fract(T*.28);float sw=sin(T*1.76);float bend=cos(T*1.76)*.22-uS.x*1.1;
 if(uM.x<8.){sw=clamp(uM.x,-1.,1.)*1.1;}
 vec2 q=p-vec2(0.,-1.12);for(int g=2;g>=0;g--){float G=float(g);float a=sw*.42*min(1.,uW*.75)-cos(T*1.76)*G*.07;vec2 r=rt(-a)*q;r.y=r.y;float h=clamp(r.y/1.5,0.,1.5);r.x+=bend*h*h*.55*(1.+G*.3);
  float al=g==0?1.:.16/G;
  float hd=SS(.03,abs(r.x))*step(0.,r.y)*step(r.y,.55);float sh=SS(.0135,abs(r.x))*step(.5,r.y)*step(r.y,1.27);
  vec2 e=(r-vec2(0.,1.66))/vec2(.33,.42);float el=(length(e)-1.)*.36;float fr=SS(.02,abs(el));
  vec2 s=abs(fract(r*17.)-.5);float st=SS(.05,min(s.x,s.y)*1.)*step(el,0.);
  c=mix(c,vec3(.75,.72,.9),st*.42*al);c=mix(c,vec3(.95,.93,1.),max(fr,sh)*al);c=mix(c,mix(vec3(1.,.66,.81),vec3(.7,.35,.55),.5+.5*sin(r.y*70.+r.x*30.)),hd*al);}
 vec2 b=vec2(sin(T*.88)*1.15*min(1.,uW*1.1),.2+.75*abs(cos(T*.88)))+vec2(0.,uE*.2);vec2 v=p-b;v=rt(-cos(T*.88)*1.2)*v;
 float fe=max(abs(v.y-.1)-.09,abs(v.x)-(.035+.42*max(v.y,0.)));c=mix(c,vec3(.97,.96,1.)*(.75+.25*step(.0,sin(v.x*110./(1.+v.y*6.)))),SS(0.,fe));c=mix(c,vec3(1.,.72,.85),SS(.045,length(v)));
 return c;}`,
  vitre: `vec3 scene(vec2 p){vec2 u=cov(p+uS*.03,1.5);vec2 g=vec2(sin(T*.33)*.5,-.25+cos(T*.27)*.35);float d=min(length(p-g)-.28,uM.x<8.?length(p-uM)-.45:9.);
 float fog=smoothstep(-.12,.22,d+(fb(p*4.)-.5)*.35-uE*.5);vec2 off=vec2(0);float hit=0.;
 for(int l=0;l<3;l++){float s=4.+float(l)*4.5;vec2 q=(p+uS*.1*float(l))*s;q.y+=l==0?T*.0:0.;if(l==0){float cx=floor(q.x);q.y+=T*(.25+.5*h1(cx))+h1(cx)*9.+uE*2.;}
  vec2 i=floor(q),f=fract(q)-.5,r=h22(i+float(l)*3.);if(r.x>(l==0?.35:.6))continue;f-=(r-.5)*.45;f.y*=l==0?.75:1.;f.x+=.03*sin(f.y*20.);float R=.12+.17*r.y;float dd=length(f);
  if(dd<R){vec2 nn=f/R;off=-nn*(.35+.3*dot(nn,nn));hit=1.-.7*pow(length(nn),5.);if(length(nn-vec2(-.35,.4))<.22)hit=2.;}}
 for(int k=0;k<1;k++){float cx=floor(p.x*4.);float fx=fract(p.x*4.)-.5;float tr=smoothstep(.09,.05,abs(fx-(h1(cx)-.5)*.4+.03*sin(p.y*9.)))*step(.62,h1(cx+4.));fog*=1.-.65*tr;}
 vec3 sharp=texture(uA,u).rgb,bl=textureLod(uA,u,5.2).rgb;vec3 m=bl*.8+vec3(.13,.13,.15);m+=(h2(floor(p*150.))-.5)*.05;
 vec3 c=mix(sharp*1.08,m,fog);if(hit>0.)c=hit>1.5?vec3(1.):textureLod(uA,clamp(u+off,0.,1.),1.5).rgb*hit*1.15;
 return c;}`,
  cascade: `vec3 scene(vec2 p){float y=p.y;vec3 c=mix(vec3(.55,.66,.85),vec3(.92,.84,.9),smoothstep(.2,1.3,y));
 for(int l=0;l<3;l++){float L=float(l);float m=.75-L*.32+.5*fb(vec2(p.x*(1.2+L*.5)+L*5.,L));vec3 k=mix(vec3(.42,.5,.7),vec3(.09,.11,.2),L*.5);c=mix(c,k*(.75+.5*ns(p*vec2(7.,2.5)+L*4.)),smoothstep(.012,-.012,y-m));}
 float cx=.09*sin(y*2.)+uS.x*(1.2-y)*.45;float wd=.2+.11*(1.-y)*(.7+.3*ns(vec2(y*4.,T)));float dx=abs(p.x-cx);
 vec2 q=vec2((p.x-cx)/wd,y);float f=.6*ns(vec2(q.x*7.,y*1.3+T*2.6))+.4*ns(vec2(q.x*17.,y*2.2+T*4.3));float a=smoothstep(1.,.55,dx/wd+(.5-f)*.55)*smoothstep(.93,.84,y);
 if(uM.x<8.)a*=1.-.8*smoothstep(.3,.1,length(p-uM));
 c=mix(c,mix(vec3(.42,.6,.9),vec3(1.),f*1.25),a);
 float mi=fb(vec2(p.x*2.2+T*.12,y*2.5-T*.35));c=mix(c,vec3(.88,.93,1.),smoothstep(-.35,-1.15,y+mi*.6-.25-uE*.5)*.95);
 return c;}`,
};
// experiment, scene played inside its vessel, pictures it needs
export const VESSELS = [
  ['glace-et-lave', 'reveal', ['glace-base', 'glace-reveal']],
  ['petales', 'petales'],
  ['concept', 'encre'],
  ['raquette', 'raquette'],
  ['foret', 'reveal', ['foret-base', 'foret-reveal']],
  ['nom-particules', 'devise'],
  ['prairie-au-vent', 'prairie'],
  ['intro-sceau', 'sceau', ['sceau']],
  ['galerie-3d', 'galerie', ['atlas']],
  ['mcts-fire', 'arbre'],
  ['vitre-embuee', 'vitre', ['p50']],
  ['champ-de-flux', 'fils'],
  ['carte-de-flux', 'flux'],
  ['hero-video', 'cascade'],
  ['champ-de-croix', 'croix'],
  ['zoom-infini', 'zoom', ['atlas']],
  ['brush-reveal', 'reveal', ['brush-base', 'brush-reveal']],
  ['mise-au-point', 'bokeh'],
];
