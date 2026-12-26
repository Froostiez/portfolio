// Opening of the site with the final FL logo. The three outlines come from the supplied SVG file and are never redrawn:
// 1. every stroke continues in its own direction to the edge of the screen, 2. the lines let go of the corner and leave,
// 3. the arms of the x do the same, and the screen opens along them.
const NS='http://www.w3.org/2000/svg',cl=x=>Math.min(1,Math.max(0,x)),mix=(a,b,k)=>a+(b-a)*k,seg=(t,a,b)=>cl((t-a)/(b-a));
const soft=x=>x*x*(3-2*x),run=x=>x*x*x*(x*(6*x-15)+10),launch=x=>x*x*(.35+.65*x);
const CX=600,CY=577.25;                                    // middle of the logo: the L is the F turned half a circle around it
const INK='#0B0B0B',LILAC='#C9B8F5',WHITE='#FFFFFF';
export const END=2.45;                                     // seconds, from the still logo to the open page

function outline(d){                                       // "M L C Z" path data to a dense list of points
  const n=d.match(/[MLCZ]|-?[\d.]+/g),o=[];let i=0,c='',p=[0,0];const v=()=>+n[i++];
  while(i<n.length){if(/[MLCZ]/.test(n[i]))c=n[i++];if(c==='Z')break;
    if(c==='C'){const a=[v(),v()],b=[v(),v()],e=[v(),v()],m=Math.max(3,Math.ceil(Math.hypot(e[0]-p[0],e[1]-p[1])/5));
      for(let k=1;k<=m;k++){const t=k/m,u=1-t;o.push([0,1].map(j=>u*u*u*p[j]+3*u*u*t*a[j]+3*u*t*t*b[j]+t*t*t*e[j]))}p=e}
    else{p=[v(),v()];o.push(p)}}
  return o}
const half=o=>o.map(([x,y])=>[2*CX-x,2*CY-y]);
const path=o=>o.map(p=>'M'+p.map(q=>q[0].toFixed(2)+' '+q[1].toFixed(2)).join('L')+'Z').join('');

/* A letter, in the position of the F. Fixed: its outer edges. */
const T0=198.75,T1=218.32,S0=545.5,S1=573.5,A0=579.9,A1=599.35,R=60.12,IX=S1-R,IY=T0+R;
function letter(pts,arm){
  const near=(x,y)=>{let b=0,m=1e9;pts.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<m){m=d;b=i}});return b};
  // The inner curves, and the corners into which they tighten when the lines pull on them. [from, to, corner, first radius, last radius]
  const list=arm?[[near(178.2,218.4),near(545.48,464.34),[S0,T1],250,32],[near(545.48,464.34),near(349.4,579.88),[S0,A0],95,.5],[near(349.38,599.37),pts.length-1,[S0,A1],95,.5]]
    :[[near(182.8,218.27),near(545.5,468),[S0,T1],250,32]];
  const far=list.map(([a,b])=>{const l=[0];for(let i=a+1;i<=b;i++)l.push(l[l.length-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return l.map(v=>v/l[l.length-1])});
  const goal=pts.slice(),tighten=k=>list.forEach(([a,b,c,r0,r1],n)=>{
    const p=pts[a],e=pts[b],flat=Math.abs(p[1]-c[1])<Math.abs(p[0]-c[0]),A=flat?[p[0],c[1]]:[c[0],p[1]],B=flat?[c[0],e[1]]:[e[0],c[1]];
    const la=Math.hypot(A[0]-c[0],A[1]-c[1]),lb=Math.hypot(B[0]-c[0],B[1]-c[1]),r=mix(r0,r1,k),ra=Math.min(r,la),rb=Math.min(r1>1?mix(r0,IY-T1,k):r,lb),q=[A];
    for(let i=0;i<=20;i++){const f=i/20*Math.PI/2,u=(1-Math.sin(f))*ra/la,v=(1-Math.cos(f))*rb/lb;q.push([c[0]+(A[0]-c[0])*u+(B[0]-c[0])*v,c[1]+(A[1]-c[1])*u+(B[1]-c[1])*v])}q.push(B);
    const m=[0];for(let i=1;i<q.length;i++)m.push(m[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));
    for(let i=a,k=1;i<=b;i++){const s=far[n][i-a]*m[m.length-1];while(k<m.length-1&&m[k]<s)k++;const f=(s-m[k-1])/(m[k]-m[k-1]||1);goal[i]=[mix(q[k-1][0],q[k][0],f),mix(q[k-1][1],q[k][1],f)]}});
  const kind=pts.map(([x,y])=>x<176?1:x>540&&y>740?2:arm&&x<347&&y>570&&y<610?3:0);
  // tight: 0 the logo, 1 plain lines. gb, ga, gs: how far the bar, the arm and the stem have run.
  return{whole:(tight,gb,ga,gs)=>tighten(tight)||[pts.map((p,i)=>{const g=goal[i],x=mix(p[0],g[0],tight),y=mix(p[1],g[1],tight),k=kind[i];return k===1?[x-gb,y]:k===2?[x,y+gs]:k===3?[x-ga,y]:[x,y]})],
    // The lines have let go: out = how far each tail has gone from the corner.
    loose:(out,X,Y)=>{const o=[],L=40,cut=s=>{const f=Math.PI/4*(1-Math.min(1,s/L));return f},
        cap=(a,b,dx,dy,r)=>{const c=[];for(let i=1;i<12;i++){const f=Math.PI*i/12,k=(1-Math.cos(f))/2,z=Math.sin(f)*r;c.push([mix(a[0],b[0],k)+dx*z,mix(a[1],b[1],k)+dy*z])}return c},
        grow=w=>w/2*soft(cl(out/60));
      const bar=[],bin=[],hb=grow(T1-T0),hs=grow(S1-S0),sb=out+hb,ss=out+hs,xe=CX-X-60,ye=CY+Y+60;
      const at=(f,q)=>q?[IX+R*Math.sin(f),IY-R*Math.cos(f)]:[IX+(S0-IX)*Math.sin(f),IY+(T1-IY)*Math.cos(f)];
      const fb=cut(sb),xb=IX-Math.max(0,sb-L);
      if(xb>xe){for(let i=0;i<=10;i++){bar.push(at(fb*(1-i/10),1));bin.push(at(fb*(1-i/10),0))}if(sb>L){bar.length=bin.length=0;bar.push([xb,T0]);bin.push([xb,T1])}
        o.push([...cap(bin[0],bar[0],Math.cos(fb),Math.sin(fb),hb),...bar,[xe,T0],[xe,T1],...bin.reverse()])}
      const fs=Math.PI/2-cut(ss),ys=IY+Math.max(0,ss-L),a=[],b=[];
      if(ys<ye){if(ss>L){a.push([S1,ys]);b.push([S0,ys])}else for(let i=0;i<=10;i++){const f=mix(fs,Math.PI/2,i/10);a.push(at(f,1));b.push(at(f,0))}
        o.push([...cap(b[0],a[0],-Math.cos(fs),-Math.sin(fs),hs),...a,[S1,ye],[S0,ye],...b.reverse()])}
      if(arm){const h=grow(A1-A0),x=S0-out-h;if(x>xe)o.push([...cap([x,A1],[x,A0],1,0,h),[x,A0],[xe,A0],[xe,A1],[x,A1]])}
      return o}}}

/* The x: its four arms, drawn out along their own direction. */
const XX=881.95,XY=352;
const arms=(pts,g)=>pts.map(([x,y])=>{const a=x-XX,b=y-XY;return Math.min(Math.abs(a),Math.abs(b))>74?[x+Math.sign(a)*g,y+Math.sign(b)*g]:[x,y]});
// Four panels that meet on the x and slide away from it. o: how far they are; c: how round their points are.
function panels(o,X,Y){const c=30*soft(cl((o-12)/90)),r=X*2+Y*2+400,E=[];
  for(const[dx,dy]of[[0,-1],[1,0],[0,1],[-1,0]]){const p=[];for(let i=-60;i<=60;i++){const u=Math.sign(i)*(i/60)**2*r,v=o-3+Math.sqrt(u*u+c*c);p.push([XX+dx*v+dy*u,XY+dy*v+dx*u])}p.push([XX+dx*(o+r)+dy*r,XY+dy*(o+r)+dx*r],[XX+dx*(o+r)-dy*r,XY+dy*(o+r)-dx*r]);E.push(p)}
  return path(E)}

export function opening(svg,logo){                         // logo: path data of the F, the L and the x, as in the file
  const el=(f,d)=>{const e=svg.appendChild(document.createElementNS(NS,'path'));e.setAttribute('fill',f);if(d)e.setAttribute('d',d);return e},set=(e,d)=>{if(e.last!==d)e.setAttribute('d',e.last=d)};
  svg.textContent='';const lilac=el(LILAC),dark=el(INK),x=el(LILAC),f=el(WHITE),l=el(WHITE);
  const F=letter(outline(logo[0]),true),L=letter(half(outline(logo[1])),false),xp=outline(logo[2]);
  return function draw(t){                                 // t in seconds, 0 = the still logo
    const w=svg.clientWidth,h=svg.clientHeight,s=Math.min(h*.52/757,w*.66/877,1.1),X=w/2/s,Y=h/2/s,full=`M${CX-X-9} ${CY-Y-9}h${2*X+18}v${2*Y+18}h${-2*X-18}Z`;
    svg.setAttribute('viewBox',`${CX-X} ${CY-Y} ${2*X} ${2*Y}`);
    const one=(q,e,M,d,turn)=>{const u=t-d;
      if(u<=0)return set(e,q);
      const go=(a,b,D)=>launch(seg(u,a,b))*D,out=run(seg(u,.80,1.36))*(X+Y+260);
      const p=out>0?M.loose(out,X,Y):M.whole(soft(seg(u,.16,.80)),go(0,.62,X-410),go(.05,.66,X-240),go(.02,.60,Y-180));
      set(e,path(turn?p.map(half):p))};
    one(logo[0],f,F,0,false);one(logo[1],l,L,.05,true);
    const g=launch(seg(t,1.10,1.54))*(X+Y+300),o=run(seg(t,1.42,2.25))*(X+Y+420),b=run(seg(t,1.58,END))*(X+Y+420);
    set(x,o>70?'':g>0?path([arms(xp,g)]):logo[2]);set(dark,o>0?panels(o,X,Y):full);set(lilac,b>0?panels(b,X,Y):full);
    return run(seg(t,1.58,END))}}
