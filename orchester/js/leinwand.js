// Leinwand: malt jedes Einzelbild aus tausenden Pinselstrichen (WebGL 2).
// Ablauf: Motiv mischen (Saal, Aussicht, dazu Dunst, Dampf, Regen und Feuer aus den fünf Gefühlen) -> Striche auftragen (Farbe + Relief) -> Bild beleuchten.

const RAUSCH = `
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 zufall(uvec3 v){ return vec3(pcg(v)>>8u)/16777216.; }
float w2(vec2 p){ uvec2 q=uvec2(ivec2(p)+20000); return zufall(uvec3(q,7u)).x; }
float rausch(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(w2(i),w2(i+vec2(1,0)),f.x),mix(w2(i+vec2(0,1)),w2(i+vec2(1,1)),f.x),f.y); }
vec2 wirbel(vec2 p,float t){ float e=.06; vec2 q=p+vec2(t*.05,-t*.035); float a=rausch(q+vec2(0,e))-rausch(q-vec2(0,e)),b=rausch(q+vec2(e,0))-rausch(q-vec2(e,0)); return vec2(a,-b)/(2.*e); }`;

const VOLL = `#version 300 es
in vec2 ecke; out vec2 uv; void main(){ uv=ecke; gl_Position=vec4(ecke*2.-1.,0,1); }`;

const NEBEL = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uAlt; uniform float uT,uDt,uVerh,uZug; uniform int uN; uniform vec4 uS[24]; uniform vec4 uF[24]; ${RAUSCH}
void main(){ vec2 p=vec2(uv.x*uVerh,uv.y); vec2 v=wirbel(p*2.6,uT)*.05+wirbel(p*6.,uT*1.7)*.018; v.y+=.03*uZug; v.x/=uVerh;
 vec4 c=texture(uAlt,uv-v*uDt*(.6+uZug)); c*=pow(.36,uDt); c=max(c-.0006,0.);
 for(int i=0;i<uN;i++){ vec2 d=(uv-uS[i].xy)*vec2(uVerh,1.); float g=exp(-dot(d,d)/(uS[i].z*uS[i].z))*uS[i].w; c+=vec4(uF[i].rgb*g,g); }
 o=c/max(1.,c.a/1.6); }`;

// Motiv: Saal und Landschaft greifen ineinander; der Wechsel läuft als Welle von der Bühne durch den Raum
const MOTIV = `#version 300 es
precision highp float; in vec2 uv; layout(location=0) out vec4 oF; layout(location=1) out vec4 oR;
uniform sampler2D uSaal,uSaalR,uSaalM,uLA,uLAR,uLB,uLBR,uNeb; uniform float uT,uVerh,uWechsel,uOffen,uBunt,uSaallicht,uPuls,uNebel; uniform vec2 uHerd; uniform vec3 uSchA,uLicA,uSchB,uLicB; uniform vec4 uTonA,uTonB,uQuelle; uniform float uGlut,uWind,uLicht,uDampf,uSehn; ${RAUSCH}
float wolken(vec2 p){ return rausch(p)*.5+rausch(p*2.1+7.)*.3+rausch(p*4.3+13.)*.2; }
vec3 ton(vec3 c,vec3 s,vec3 l,vec4 t){ float g=dot(c,vec3(.3,.59,.11)); vec3 z=mix(s,l,smoothstep(.02,.92,g)); c=mix(vec3(g),c,t.x); c=mix(c,z*(.35+.9*g),t.y); return c*t.z; }
void main(){ vec2 p=vec2(uv.x*uVerh,uv.y),h=(uv-uHerd)*vec2(uVerh,1.); float r=length(h)/1.15,n=rausch(p*26.)*.6+rausch(p*9.+3.)*.4;
 float w=smoothstep(0.,.09,uWechsel*1.32-r*.72-n*.36); vec3 s=texture(uSaal,uv).rgb; vec4 sr=texture(uSaalR,uv),m=texture(uSaalM,uv);
 vec3 a=ton(s,uSchA,uLicA,uTonA),b=ton(s,uSchB,uLicB,uTonB); vec3 c=mix(a,b,w); c*=mix(1.,uSaallicht,m.g); c+=c*m.b*uPuls;
 vec3 l=mix(texture(uLA,uv).rgb,texture(uLB,uv).rgb,w); vec4 lr=mix(texture(uLAR,uv),texture(uLBR,uv),step(.5,w));
 float of=smoothstep(-.06,.1,m.r*1.25+uOffen*(.35+.65*m.r)*1.1+(n-.5)*.55-1.02); of*=step(.02,m.r); c=mix(c,l,of); lr.b=max(lr.b,.60*smoothstep(.93,1.,m.r)); vec4 R=mix(sr,lr,of);
 // Licht im Dunst: um die Sonne hinter dem Bogen löst sich alles auf
 vec2 qs=(uv-uQuelle.xy)*vec2(uVerh,1.); float ds=length(qs),fe=R.b,frei=1.-.6*fe; vec3 luft=mix(vec3(.50,.53,.58),vec3(1.,.90,.62),smoothstep(.12,.75,uLicht)); c*=mix(vec3(.66,.61,.62),vec3(1.03,1.,.93),smoothstep(0.,.85,uLicht)); c*=mix(vec3(.95,1.,1.05),vec3(1.07,.985,.93),uSehn);
 float str=.5+.5*sin(atan(qs.y,qs.x)*13.+rausch(vec2(atan(qs.y,qs.x)*3.,uT*.12))*6.),sch=exp(-ds*ds*mix(13.,3.4,uLicht))*(.25+.75*uLicht)*(.86+.14*str); c=mix(c,luft*(.90+.08*uLicht),clamp(sch*(.44+.24*uDampf),0.,.70)*frei*mix(1.,.10+.12*uDampf,max(of,smoothstep(.8,1.,m.r))));
 // Dampf: ziehende Schwaden, dicht um Orchester und Gewölbe
 vec2 zug=vec2(-uT*(.022+.07*uWind),-uT*.012); float wo=wolken(p*vec2(1.7,2.6)+zug+.35*vec2(rausch(p*3.+zug*2.),rausch(p*3.+9.-zug))),di=smoothstep(.60-.34*uDampf,.98-.36*uDampf,wo+.16*exp(-ds*2.2))*uDampf*smoothstep(0.,.30,uv.y); c=mix(c,mix(vec3(.60,.62,.66),vec3(1.,.955,.85),.25+.75*uLicht)*(.72+.34*wo),di*.62*(1.-.35*fe)*mix(1.,.28,of));
 // Regen: schräge Bahnen, die mit dem Wind schneller fallen
 vec2 la=vec2(.47,-.88),qu=vec2(.88,.47); float re=rausch(vec2(dot(p,qu)*64.,dot(p,la)*5.-uT*(1.2+5.*uWind)))*.6+rausch(vec2(dot(p,qu)*23.+5.,dot(p,la)*2.6-uT*(.8+3.*uWind)))*.4; float na=uWind*uWind*smoothstep(.12,.5,uv.y); c+=(re-.5)*vec3(.40,.385,.35)*na*(.5+.5*uLicht); c=mix(c,vec3(.55,.57,.60)*(.6+.6*re),na*.17); R.rg=mix(R.rg,vec2(.222,.084),.72*na*(1.-fe));
 // Feuer unter dem Gewölbe, wie die Glut im Kessel
 vec2 qf=(uv-uQuelle.zw)*vec2(uVerh*.62,1.25); float fl=.82+.22*rausch(vec2(uT*2.6,3.))+.5*uPuls,fd=dot(qf,qf); float ff=uGlut*uGlut*fl*(.45+.55*uBunt)*(1.-.45*of); c+=(vec3(1.,.55,.20)*exp(-fd*mix(80.,24.,uGlut))*.62+vec3(.72,.27,.10)*exp(-fd*mix(30.,8.,uGlut))*.34)*ff; float mx=max(c.r,max(c.g,c.b)); if(mx>.72){ float nm=.72+.28*(1.-exp(-(mx-.72)/.42)); c=mix(c*nm/mx,vec3(1.,.90,.66)*nm,clamp((mx-.92)*.75,0.,.8)); }
 vec4 f=texture(uNeb,uv); float d=clamp(f.a*uNebel,0.,1.); vec3 fc=f.rgb/max(f.a,.001); float hell=dot(c,vec3(.33)); c=mix(c,mix(fc*(.35+hell*1.1),fc,.35),d*.62*(1.-R.b*.5)); c+=fc*d*.1;
 float g=dot(c,vec3(.3,.59,.11)); vec3 gris=mix(vec3(.10,.085,.105),vec3(.83,.76,.65),smoothstep(0.,.95,g*1.05)); float bu=smoothstep(0.,.14,uBunt*1.5-r*.85-n*.42); c=mix(gris,c,bu); float g2=dot(c,vec3(.3,.59,.11)); c=clamp(mix(vec3(g2),c,1.+.16*bu),0.,1.); c=mix(c,c*c*(3.-2.*c),.25);
 oF=vec4(clamp(c,0.,1.),R.b); oR=vec4(R.rg,of,1.); }`;

const UNTER = `#version 300 es
precision highp float; in vec2 uv; layout(location=0) out vec4 oF; layout(location=1) out vec4 oH; uniform sampler2D uMotiv; uniform float uWerden; ${RAUSCH}
void main(){ vec3 c=textureLod(uMotiv,uv,2.4).rgb; float n=rausch(uv*vec2(420.,260.)),w=smoothstep(0.,.2,uWerden*1.25-rausch(uv*vec2(26.,17.))*.7-rausch(uv*7.)*.35); c=mix(vec3(.62,.54,.43)*(.8+.3*dot(c,vec3(.6))),c,w); oF=vec4(c*(.86+.2*n),1.); oH=vec4(vec3(.26+.10*n),1.); }`;

const STRICH_F = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec2 vUv; flat in vec4 vA; flat in vec3 vB; flat in vec4 vP; layout(location=0) out vec4 oF; layout(location=1) out vec4 oH; uniform sampler2DArray uPinsel;
void main(){ if(vUv.x>vP.y) discard; vec4 t=texture(uPinsel,vec3(vUv,vP.x)); float a=smoothstep(.38,.62,t.r)*vA.a; if(a<.02) discard;
 vec3 c=mix(vA.rgb,vB,smoothstep(.35,.75,t.b)); c*=.9+.2*t.g; oF=vec4(c*a,a); oH=vec4(vec3((.22+.78*t.g)*vP.z)*a,a); }`;

// Hintergrund: jeder Strich hat seinen Platz, wird gemalt, treibt mit der Strömung und wird übermalt
const GRUND_V = `#version 300 es
precision highp float; layout(location=0) in vec2 ecke; out vec2 vUv; flat out vec4 vA; flat out vec3 vB; flat out vec4 vP;
uniform vec2 uGr,uMass; uniform float uT,uTrift,uLebhaft,uLod,uWerden,uWirbel; uniform int uN,uPrim,uStufe; uniform ivec2 uRaster; uniform sampler2D uMotiv,uRicht; ${RAUSCH}
void main(){ uint i=uint(gl_InstanceID),z=(i*uint(uPrim))%uint(uN); ivec2 c=ivec2(int(z)%uRaster.x,int(z)/uRaster.x); vec3 h=zufall(uvec3(z,uint(uStufe),11u)); float T=mix(2.4,6.5,h.x)/uLebhaft,l=uT/T+h.y,ge=floor(l),ph=fract(l);
 vec3 a=zufall(uvec3(z,uint(uStufe)+5u,uint(ge))),b=zufall(uvec3(uint(ge),z,uint(uStufe)+31u)); vec2 uv=(vec2(c)+.5+(a.xy-.5)*1.5)/vec2(uRaster); vec4 m=textureLod(uMotiv,uv,uLod); vec4 r=textureLod(uRicht,uv,1.); vec2 q=r.rg*2.-1.; float fein=m.a,wo=.5*atan(q.y,q.x+1e-5);
 float frei=1.-smoothstep(.0,.55,fein); vec2 asp=vec2(uGr.x/uGr.y,1.); wo+=(rausch(uv*asp*4.+uT*.07)-.5)*1.5*uWirbel*frei+(a.z-.5)*mix(.5,.18,fein); vec2 d=vec2(cos(wo),sin(wo)); if(h.z>.5) d=-d;
 float da=1.; if(uStufe==1) da=step(.1,fein+b.x*.75); if(uStufe==2) da=step(.36,fein+b.x*.2); if(uStufe==0) da=step(fein,.75);
 float L=uMass.x*mix(1.15,.5,fein)*(.65+.7*b.y),B=uMass.y*mix(1.1,.62,fein)*(.7+.6*b.z); vec2 e=d*L*.42/uGr; vec4 m1=textureLod(uMotiv,uv-e,uLod),m2=textureLod(uMotiv,uv+e,uLod); float un=max(distance(m1.rgb,m.rgb),distance(m2.rgb,m.rgb)); L*=1.-.5*smoothstep(.12,.45,un); B=min(B,L/2.5);
 vec2 r2=textureLod(uRicht,uv+e*1.2,1.).rg*2.-1.; float w2_=.5*atan(r2.y,r2.x+1e-5),bi=mod(w2_-.5*atan(q.y,q.x+1e-5)+1.5708,3.14159)-1.5708; bi=clamp(bi,-.9,.9)+(b.x-.5)*.35*frei;
 vec2 pos=uv*uGr+d*(ph-.5)*uTrift*frei*(.4+a.x)+vec2(sin(uT*.8+a.y*6.3),cos(uT*.66+a.x*6.3))*uTrift*.05; float x=(ecke.x-.5),be=bi*x; float dick=B*smoothstep(1.,.86,ph)*da; vec2 s=vec2(d.x*cos(be)-d.y*sin(be),d.y*cos(be)+d.x*sin(be)); vec2 P=pos+s*x*L+vec2(-s.y,s.x)*ecke.y*dick;
 vec3 co=m.rgb; float g=dot(co,vec3(.3,.59,.11)); vec3 k=(b-.5); co*=1.+(a.z-.5)*.24; co+=k*vec3(.09,.05,.1)*(.35+g); co*=mix(vec3(1.07,1.,.88),vec3(.91,.98,1.15),smoothstep(.25,.75,a.y)); if(b.x>.82) co=mix(co,co.brg*vec3(1.,.95,1.1),.12*(1.-fein*.5)); if(b.y>.9) co+=vec3(.10,.07,.02)*g; if(b.z>.9) co=mix(co,vec3(.22,.20,.24),.16*(1.-g));
 vA=vec4(clamp(co,0.,1.),.96); vB=clamp(mix(m1.rgb,m2.rgb,step(.5,a.x))*(1.+(b.z-.5)*.3)+k.zxy*.05,0.,1.); vP=vec4(floor(b.y*7.99),smoothstep(0.,.07,ph)*1.02*step(a.x*.9,uWerden*1.05),mix(1.,.55,fein)*(.55+.7*b.x),0.);
 vUv=vec2(ecke.x,ecke.y+.5); gl_Position=vec4(P/uGr*2.-1.,0,1); if(da<.5||uv.x<-.03||uv.x>1.03||uv.y<-.03||uv.y>1.03) gl_Position=vec4(9,9,9,1); }`;

// Gesetzte Striche: Musiker, Dirigent, Klangspuren. Koordinaten in Pixeln, y nach unten
const HAND_V = `#version 300 es
precision highp float; layout(location=0) in vec2 ecke; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; out vec2 vUv; flat out vec4 vA; flat out vec3 vB; flat out vec4 vP; uniform vec2 uGr; uniform float uSk; ${RAUSCH}
void main(){ float x=ecke.x-.5,be=i1.y*x,w=i0.z; vec2 s=vec2(cos(w+be),sin(w+be)); vec2 P=(i0.xy+s*x*i0.w+vec2(-s.y,s.x)*ecke.y*i1.x)*uSk; vec3 z=zufall(uvec3(uint(i1.z*4096.),uint(gl_InstanceID)&7u,3u));
 vA=i2; vB=clamp(i2.rgb*(1.+(z.x-.5)*.5)+(z-.5)*.09,0.,1.); vP=vec4(floor(z.y*7.99),1.1,i1.w,0.); vUv=vec2(ecke.x,ecke.y+.5); gl_Position=vec4(P.x/uGr.x*2.-1.,1.-P.y/uGr.y*2.,0,1); }`;

const WISCH_V = `#version 300 es
precision highp float; layout(location=0) in vec2 ecke; out vec2 vUv; flat out vec4 vA; flat out vec3 vB; flat out vec4 vP; uniform vec2 uGr,uMass; uniform float uT; uniform int uN,uPrim; uniform ivec2 uRaster; uniform sampler2D uKopie; ${RAUSCH}
float hl(vec2 p){ return dot(textureLod(uKopie,p,2.).rgb,vec3(.3,.59,.11)); }
void main(){ uint i=uint(gl_InstanceID),z=(i*uint(uPrim))%uint(uN); ivec2 c=ivec2(int(z)%uRaster.x,int(z)/uRaster.x); vec3 h=zufall(uvec3(z,77u,5u)); float l=uT/mix(.5,1.5,h.x)+h.y,ge=floor(l); vec3 a=zufall(uvec3(z,uint(ge),9u)),b=zufall(uvec3(uint(ge),z,21u)); vec2 uv=(vec2(c)+a.xy*1.4-.2)/vec2(uRaster),e=5./uGr;
 vec2 g=vec2(hl(uv+vec2(e.x,0))-hl(uv-vec2(e.x,0)),hl(uv+vec2(0,e.y))-hl(uv-vec2(0,e.y))); float k=length(g); float da=step(.02+.05*b.x*b.x,k)+step(.93,b.z); float wo=k>.012?atan(g.x,-g.y):(a.z-.5)*3.; wo+=(b.x-.5)*.5; vec2 d=vec2(cos(wo),sin(wo)); vec3 co=textureLod(uKopie,uv,1.).rgb,c2=textureLod(uKopie,uv+d*uMass.x*.5/uGr,1.).rgb; co*=1.+(b.y-.5)*.22; co+=(b-.5)*vec3(.07,.05,.09);
 float L=uMass.x*(.6+.8*b.z)*(1.-.3*smoothstep(.1,.4,k)),B=uMass.y*(.7+.6*a.z)*min(da,1.); vec2 P=uv*uGr+d*(ecke.x-.5)*L+vec2(-d.y,d.x)*ecke.y*B; vA=vec4(clamp(co,0.,1.),.92); vB=clamp(c2*(1.+(a.x-.5)*.2),0.,1.); vP=vec4(floor(b.y*7.99),1.1,.75,0.); vUv=vec2(ecke.x,ecke.y+.5); gl_Position=vec4(P/uGr*2.-1.,0,1); }`;

const LICHT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uBild,uRelief,uGewebe; uniform vec2 uGr; uniform float uSk,uRand,uDunkel,uT,uGlanz,uSehn; ${RAUSCH}
void main(){ vec2 e=1./uGr; vec4 f=texture(uBild,uv); vec3 c=f.rgb; vec2 g=texture(uGewebe,uv*uGr/uSk/256.).rg; float h0=texture(uRelief,uv).r;
 float dx=texture(uRelief,uv+vec2(e.x,0)).r-texture(uRelief,uv-vec2(e.x,0)).r,dy=texture(uRelief,uv+vec2(0,e.y)).r-texture(uRelief,uv-vec2(0,e.y)).r; float duenn=1.-smoothstep(.15,.6,h0); dx+=(g.r-.5)*.10*duenn; dy+=(g.g-.5)*.10*duenn;
 vec3 n=normalize(vec3(-dx*1.05,-dy*1.05,1.)),L=normalize(vec3(-.5,.62,.75)); float di=dot(n,L)/.7,sp=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),46.);
 vec3 bl=textureLod(uBild,uv,4.).rgb*.55+textureLod(uBild,uv,6.).rgb*.45; c+=max(bl-.42,0.)*uGlanz; c*=mix(1.,di,.62); c+=sp*.12*smoothstep(.2,.8,h0)*(.3+dot(c,vec3(.33)));
 // Sehnsucht: streng ist das Bild blass und flach wie eine Kreidezeichnung, schwärmend werden die Schatten tief, die Farben satt, und das Licht läuft über
 float se=uSehn-.55,auf=max(se,0.)/.45,ab=max(-se,0.)/.55,lu=dot(c,vec3(.3,.59,.11)); c=mix(vec3(lu),c,1.+.42*auf-.46*ab); c=max(c,0.); vec3 kk=min(c,1.); c=mix(c,kk*kk*(3.-2.*kk),.72*auf); c=mix(c,vec3(.13,.13,.14)+c*.74,.75*ab); lu=clamp(lu,0.,1.); c+=auf*(vec3(.050,-.006,.030)*(1.-lu)*(1.-lu)+vec3(.075,.020,-.035)*lu*lu)+auf*max(bl-.30,0.)*vec3(.42,.26,.16);
 vec2 q=uv*(1.-uv); float vi=pow(clamp(q.x*q.y*16.,0.,1.),.22); c*=mix(.62-.20*auf,1.03,vi); 
 vec2 k=min(uv,1.-uv)*uGr/uSk; float ka=min(k.x,k.y)+(rausch(uv*uGr/uSk*.045)-.5)*uRand*1.5+(rausch(uv*uGr/uSk*vec2(.35,.35))-.5)*uRand*.5; vec3 lein=vec3(.70,.62,.50)*(.86+.28*(g.r*.5+g.g*.5))*(.9+.1*rausch(uv*90.)); float rd=uRand>.5?smoothstep(uRand*.35,uRand*.5,ka):1.; c=mix(lein*.62,c,rd);
 c=mix(c,c*c*.35,uDunkel); c+=(w2(uv*uGr+fract(uT)*91.)-.5)*.012; o=vec4(c,1.); }`;

// ---------------------------------------------------------------- Pinsel: Deckung, Relief, Farbschlieren
function pinselDaten() {
  const W = 256, H = 64, V = 8, out = new Uint8Array(W * H * V * 4); let s = 1234567;
  const r = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
  const kurve = (n, k) => { const a = Array.from({ length: k + 2 }, r); return Array.from({ length: n }, (_, i) => { const x = i / n * k, j = Math.floor(x), f = x - j, u = f * f * (3 - 2 * f); return a[j] * (1 - u) + a[j + 1] * u; }); };
  const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let v = 0; v < V; v++) {
    const fein = kurve(H, 30), grob = kurve(H, 7), anf = kurve(H, 9), end = kurve(H, 13), sch = kurve(H, 11), trocken = .25 + .5 * r() * (v % 3 === 0 ? 1.5 : .8), rauh = Array.from({ length: H }, (_, y) => kurve(W, 14 + (y % 5) * 6)), krumm = kurve(W, 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x + .5) / W, q = ((y + .5) / H * 2 - 1) + (krumm[x] - .5) * .16, i = ((v * H + y) * W + x) * 4, form = Math.min(1, st(-.02, .1, u) * .5 + .52) * (1 - st(.72, 1.02, u) * .34);
      const kante = st(1.0, .84, Math.abs(q) / form + (rauh[y][x] - .5) * .1), a0 = st(.005 + anf[y] * .07, .03 + anf[y] * .07, u), e0 = 1 - st(.86 - end[y] * .26 * (.6 + trocken), .92 - end[y] * .2 * trocken, u);
      const last = 1 - trocken * st(.3, 1, u) * (.55 + .9 * (1 - fein[y])), dürr = st(last - .32, last + .12, .35 + rauh[y][x] * .75), deck = kante * a0 * e0 * (1 - dürr * .92 * st(.3, .85, u));
      const wulst = st(.55, .86, Math.abs(q) / form) * .4 + st(.14, .02, u) * .25 + st(.7, .9, u) * .22;
      out[i] = 255 * deck; out[i + 1] = 255 * Math.min(1, .18 + fein[y] * .5 + grob[y] * .2 + wulst * .7 + (rauh[y][x] - .5) * .14); out[i + 2] = 255 * Math.min(1, sch[y] * .85 + rauh[y][x] * .15); out[i + 3] = 255;
    }
  }
  return { W, H, V, out };
}
function gewebeDaten() {
  const N = 256, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const p = 4, a = Math.floor(x / p), b = Math.floor(y / p), o = (a + b) % 2, u = Math.sin((x % p + .5) / p * Math.PI), v = Math.sin((y % p + .5) / p * Math.PI), z = Math.random() * .3, h = (o ? u : v) * .8 + z, i = (y * N + x) * 4;
    d[i] = 255 * Math.min(1, h * (o ? .9 : .7)); d[i + 1] = 255 * Math.min(1, h * (o ? .7 : .9)); d[i + 2] = 128; d[i + 3] = 255;
  } return { N, d };
}

export class Leinwand {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl2'); this.canvas = canvas; this.guete = 1; this.dichte = 1; this.tex = {}; this.lagen = [[0, 88, 23, 2.3, 7, 1.7], [1, 48, 12.5, 1.9, 4, .7], [2, 20, 5.2, 4.5, 2, 0]]; // Stufe, Länge, Breite, Dichte, Teilung, Unschärfe
    this.halb = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    this.p = { voll: 0, nebel: this._prog(VOLL, NEBEL), motiv: this._prog(VOLL, MOTIV), unter: this._prog(VOLL, UNTER), grund: this._prog(GRUND_V, STRICH_F), hand: this._prog(HAND_V, STRICH_F), wisch: this._prog(WISCH_V, STRICH_F), licht: this._prog(VOLL, LICHT) };
    this.quad = this._vao([[0, 2, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])]]); this.band = {}; for (const n of [2, 4, 7]) { const v = []; for (let i = 0; i <= n; i++) v.push(i / n, -.5, i / n, .5); this.band[n] = { vao: this._vao([[0, 2, new Float32Array(v)]]), n: v.length / 2 }; }
    this.max = 5200; this.daten = new Float32Array(this.max * 12); this.anz = 0; const hv = gl.createVertexArray(); gl.bindVertexArray(hv); const v = []; for (let i = 0; i <= 5; i++) v.push(i / 5, -.5, i / 5, .5); const b0 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b0); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.puffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer); gl.bufferData(gl.ARRAY_BUFFER, this.daten.byteLength, gl.DYNAMIC_DRAW); for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 48, k * 16); gl.vertexAttribDivisor(1 + k, 1); } this.handVao = hv; gl.bindVertexArray(null);
    const P = pinselDaten(), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, P.W, P.H, P.V, 0, gl.RGBA, gl.UNSIGNED_BYTE, P.out); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); this._par(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE); this.pinsel = t;
    const G = gewebeDaten(); this.gewebe = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.gewebe); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, G.N, G.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.d); gl.generateMipmap(gl.TEXTURE_2D); this._par(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT); this.splats = [];
  }
  _prog(vs, fs) {
    const gl = this.gl, s = (t, q) => { const h = gl.createShader(t); gl.shaderSource(h, q); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, vs)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'ecke'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type }; } return { p, u };
  }
  _vao(l) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [i, n, d] of l) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); } gl.bindVertexArray(null); return v; }
  _par(z, min, wrap) { const gl = this.gl; gl.texParameteri(z, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(z, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(z, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(z, gl.TEXTURE_WRAP_T, wrap); }
  _ziel(n, w, h, formate, mip) {
    const gl = this.gl, alt = this[n]; if (alt && alt.w === w && alt.h === h) return alt; if (alt) { alt.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(alt.f); }
    const f = gl.createFramebuffer(), t = formate.map((fo, i) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, mip && mip[i] ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, fo, w, h); this._par(gl.TEXTURE_2D, mip && mip[i] ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.CLAMP_TO_EDGE); return x; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return (this[n] = { f, t, w, h });
  }
  _nutze(p, u) {
    const gl = this.gl; gl.useProgram(p.p); let e = 0; for (const [k, v] of Object.entries(u)) { const q = p.u[k]; if (!q) continue; const l = q.l; switch (q.t) {
      case gl.FLOAT: gl.uniform1f(l, v); break; case gl.INT: gl.uniform1i(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.INT_VEC2: gl.uniform2iv(l, v); break;
      default: { const a = q.t === gl.SAMPLER_2D_ARRAY; gl.activeTexture(gl.TEXTURE0 + e); gl.bindTexture(a ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v); gl.uniform1i(l, e++); } } }
  }

  groesse(w, h, dpr) { // w, h in CSS-Pixeln
    this.w = w; this.h = h; this.dpr = dpr; const gl = this.gl, sk = this.sk = Math.min(dpr, Math.sqrt((this.budget || 1.75e6) * this.guete / (w * h))); const W = this.canvas.width = Math.round(w * sk), H = this.canvas.height = Math.round(h * sk);
    this._ziel('bild', W, H, [gl.RGBA8, gl.RGBA8], [1, 0]); this._ziel('kopie', W >> 1, H >> 1, [gl.RGBA8], [1]); const mw = Math.round(Math.sqrt((this.mager ? 100000 : 230400) * w / h)), mh = Math.round(mw * h / w); this._ziel('motiv', mw, mh, [gl.RGBA8, gl.RGBA8], [1, 1]); const nw = Math.round(mw / 2.5), nh = Math.round(mh / 2.5), fo = this.halb ? gl.RGBA16F : gl.RGBA8; this._ziel('n0', nw, nh, [fo]); this._ziel('n1', nw, nh, [fo]);
  }
  // Vorlage aus Zeichenflächen: { farbe, art, maske }
  vorlage(name, flaechen) { const gl = this.gl; for (const [k, c] of Object.entries(flaechen)) { const n = name + k; if (!this.tex[n]) this.tex[n] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex[n]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); this._par(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE); } }

  // Ein Strich von (x,y) aus: Mitte, Winkel, Länge, Breite, Biegung, Same, Relief, Farbe, Deckung
  strich(x, y, w, l, b, bieg, same, relief, r, g, bl, a) { if (this.anz >= this.max || a < .02 || b < .15) return; const d = this.daten, i = this.anz++ * 12; d[i] = x; d[i + 1] = y; d[i + 2] = w; d[i + 3] = l; d[i + 4] = b; d[i + 5] = bieg; d[i + 6] = same; d[i + 7] = relief; d[i + 8] = r; d[i + 9] = g; d[i + 10] = bl; d[i + 11] = a; }
  farbfleck(x, y, r, staerke, f) { if (this.splats.length < 24) this.splats.push([x / this.w, 1 - y / this.h, r / this.h, staerke, f[0], f[1], f[2]]); }
  _handstriche() { if (!this.anz) return; const gl = this.gl; gl.bindVertexArray(this.handVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.daten, 0, this.anz * 12); this._nutze(this.p.hand, { uGr: [this.canvas.width, this.canvas.height], uSk: this.sk, uPinsel: this.pinsel }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, this.anz); this.anz = 0; }

  male(t, dt, z) { // z: Stimmung des Bildes
    const gl = this.gl, V = this.w / this.h; const voll = (ziel, p, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, ziel ? ziel.f : null); gl.viewport(0, 0, ziel ? ziel.w : this.canvas.width, ziel ? ziel.h : this.canvas.height); gl.disable(gl.BLEND); this._nutze(p, u); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const S = this.splats, us = new Float32Array(96), uf = new Float32Array(96); S.forEach((q, i) => { us.set(q.slice(0, 4), i * 4); uf.set(q.slice(4), i * 4); }); voll(this.n1, this.p.nebel, { uAlt: this.n0.t[0], uT: t, uDt: dt, uVerh: V, uZug: z.zug, uN: S.length, uS: us, uF: uf }); [this.n0, this.n1] = [this.n1, this.n0]; this.splats = [];
    const T = this.tex, A = z.a, B = z.b; voll(this.motiv, this.p.motiv, { uSaal: T.saalfarbe, uSaalR: T.saalart, uSaalM: T.saalmaske, uLA: T[A.id + 'farbe'], uLAR: T[A.id + 'art'], uLB: T[B.id + 'farbe'], uLBR: T[B.id + 'art'], uNeb: this.n0.t[0], uT: t, uVerh: V, uWechsel: z.wechsel, uOffen: z.offen, uBunt: z.bunt, uSaallicht: z.saallicht, uPuls: z.puls, uNebel: z.nebel, uHerd: z.herd, uSchA: A.schatten, uLicA: A.licht, uSchB: B.schatten, uLicB: B.licht, uTonA: A.ton, uTonB: B.ton, uQuelle: z.quelle, uGlut: z.gl, uWind: z.wi, uLicht: z.li, uDampf: z.da, uSehn: z.se });
    for (const x of this.motiv.t) { gl.bindTexture(gl.TEXTURE_2D, x); gl.generateMipmap(gl.TEXTURE_2D); }
    const W = this.canvas.width, H = this.canvas.height, sk = this.sk, k = Math.min(1.25, Math.max(.62, Math.sqrt(this.w * this.h) / 960)) * sk; voll(this.bild, this.p.unter, { uMotiv: this.motiv.t[0], uWerden: z.werden ?? 1 }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const lagen = this.lagen; for (const [s, l, b, d, n, lod] of lagen) { const L = l * k * (1 + z.kraft * .25), Bb = b * k, N0 = W * H / (l * b * k * k) * d * this.dichte, rx = Math.max(4, Math.round(Math.sqrt(N0 * V))), ry = Math.max(4, Math.round(N0 / rx)), N = rx * ry; let P = 7919; while (N % P === 0) P += 2; while (ggt(P, N) !== 1) P += 2; const G = this.band[n]; this._nutze(this.p.grund, { uGr: [W, H], uMass: [L, Bb], uT: t, uTrift: z.trift * k * (s ? 24 : 40), uLebhaft: z.lebhaft, uWirbel: .45 + 1.35 * z.se, uLod: lod, uWerden: z.werden ?? 1, uN: N, uPrim: P, uStufe: s, uRaster: [rx, ry], uMotiv: this.motiv.t[0], uRicht: this.motiv.t[1], uPinsel: this.pinsel }); gl.bindVertexArray(G.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, G.n, N); }
    if (z.mitte) z.mitte(); this._handstriche();
    if (z.wisch !== 0 && !this.mager) { // Figuren in die nasse Farbe einbetten
      const K = this.kopie; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.bild.f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, K.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, K.w, K.h, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, K.t[0]); gl.generateMipmap(gl.TEXTURE_2D);
      const l = 17 * k, b = 4.6 * k, N0 = W * H / (l * b) * (z.wisch ?? .8) * this.dichte, rx = Math.round(Math.sqrt(N0 * V)), ry = Math.round(N0 / rx), N = rx * ry; let P = 7919; while (ggt(P, N) !== 1) P += 2; gl.bindFramebuffer(gl.FRAMEBUFFER, this.bild.f); this._nutze(this.p.wisch, { uGr: [W, H], uMass: [l, b], uT: t, uN: N, uPrim: P, uRaster: [rx, ry], uKopie: K.t[0], uPinsel: this.pinsel }); gl.bindVertexArray(this.band[2].vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.band[2].n, N);
    }
    if (z.oben) { z.oben(); this._handstriche(); } gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, this.bild.t[0]); gl.generateMipmap(gl.TEXTURE_2D);
    voll(null, this.p.licht, { uBild: this.bild.t[0], uRelief: this.bild.t[1], uGewebe: this.gewebe, uGr: [W, H], uSk: sk, uRand: z.rand ?? 0, uDunkel: z.dunkel ?? 0, uT: t, uGlanz: z.glanz ?? .3, uSehn: z.sehn ?? .55 });
  }

  // ---- Einzelnes Blatt: die Striche bleiben stehen, das Bild wächst Strich für Strich
  blatt(w, h, dpr) { this.w = w; this.h = h; const gl = this.gl, sk = this.sk = dpr, W = this.canvas.width = Math.round(w * sk), H = this.canvas.height = Math.round(h * sk); this._ziel('bild', W, H, [gl.RGBA8, gl.RGBA8], [1, 0]); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bild.f); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.clearBufferfv(gl.COLOR, 0, [.70, .61, .48, 1]); gl.clearBufferfv(gl.COLOR, 1, [.12, .12, .12, 1]); }
  blattMale() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.bild.f); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this._handstriche(); gl.disable(gl.BLEND); }
  blattZeige(rand = 10) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.bild.t[0]); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); this._nutze(this.p.licht, { uBild: this.bild.t[0], uRelief: this.bild.t[1], uGewebe: this.gewebe, uGr: [this.canvas.width, this.canvas.height], uSk: this.sk, uRand: rand, uDunkel: 0, uT: 0, uGlanz: .22, uSehn: .55 }); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
}
const ggt = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
