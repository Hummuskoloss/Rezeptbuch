// Leinwand: malt jedes Einzelbild aus tausenden Pinselstrichen (WebGL 2).
// Ablauf: Motiv mischen (Saal, Aussicht, dazu Dunst, Dampf, Regen und Feuer aus den fünf Gefühlen) -> Striche auftragen (Farbe + Relief) -> Bild beleuchten.

const RAUSCH = `
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 zufall(uvec3 v){ return vec3(pcg(v)>>8u)/16777216.; }
uniform sampler2D uRausch;
float rausch(vec2 p){ vec2 i=floor(p),f=p-i; return textureLod(uRausch,(i+f*f*(3.-2.*f)+.5)/256.,0.).r; }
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
precision highp float; in vec2 uv; layout(location=0) out vec4 oF; layout(location=1) out vec4 oH; uniform sampler2D uMotiv; uniform float uWerden,uMehr; ${RAUSCH}
void main(){ vec3 c=textureLod(uMotiv,uv,2.4+uMehr).rgb; float n=rausch(uv*vec2(420.,260.)),w=smoothstep(0.,.2,uWerden*1.25-rausch(uv*vec2(26.,17.))*.7-rausch(uv*7.)*.35); c=mix(vec3(.62,.54,.43)*(.8+.3*dot(c,vec3(.6))),c,w); oF=vec4(c*(.86+.2*n),1.); oH=vec4(vec3(.26+.10*n),1.); }`;

const STRICH_F = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec2 vUv; flat in vec4 vA; flat in vec3 vB; flat in vec4 vP; layout(location=0) out vec4 oF; layout(location=1) out vec4 oH; uniform sampler2DArray uPinsel;
void main(){ if(vUv.x>vP.y) discard; vec4 t=texture(uPinsel,vec3(vUv,vP.x)); float w=clamp(fwidth(t.r)*.75,.09,.46),a=smoothstep(.5-w,.5+w,t.r)*vA.a; if(a<.02) discard;
 vec3 c=mix(vA.rgb,vB,smoothstep(.35,.75,t.b)); c*=.9+.2*t.g; oF=vec4(c*a,a); oH=vec4(vec3((.22+.78*t.g)*vP.z)*a,a); }`;

// Hintergrund: jeder Strich hat seinen Platz, wird gemalt, treibt mit der Strömung und wird übermalt
const GRUND_V = `#version 300 es
precision highp float; layout(location=0) in vec2 ecke; out vec2 vUv; flat out vec4 vA; flat out vec3 vB; flat out vec4 vP;
uniform vec2 uGr,uMass; uniform float uT,uTrift,uLebhaft,uLod,uMehr,uWerden,uWirbel; uniform int uN,uPrim,uStufe; uniform ivec2 uRaster; uniform sampler2D uMotiv,uRicht; ${RAUSCH}
void main(){ uint i=uint(gl_InstanceID),z=(i*uint(uPrim))%uint(uN); ivec2 c=ivec2(int(z)%uRaster.x,int(z)/uRaster.x); vec3 h=zufall(uvec3(z,uint(uStufe),11u)); float T=mix(2.4,6.5,h.x)/uLebhaft,l=uT/T+h.y,ge=floor(l),ph=fract(l);
 vec3 a=zufall(uvec3(z,uint(uStufe)+5u,uint(ge))),b=zufall(uvec3(uint(ge),z,uint(uStufe)+31u)); vec2 uv=(vec2(c)+.5+(a.xy-.5)*1.5)/vec2(uRaster); vec4 m=textureLod(uMotiv,uv,uLod); float fein=m.a;
 bool da=uStufe==0?fein<=.75:uStufe==1?fein+b.x*.75>=.1:uStufe==2?fein+b.x*.2>=.36:fein+b.x*.25>=.5; if(!da||any(lessThan(uv,vec2(-.03)))||any(greaterThan(uv,vec2(1.03)))){ gl_Position=vec4(9,9,9,1); return; }
 vec2 q=textureLod(uRicht,uv,1.+uMehr).rg*2.-1.; float wo=.5*atan(q.y,q.x+1e-5);
 float frei=1.-smoothstep(.0,.55,fein); vec2 asp=vec2(uGr.x/uGr.y,1.); wo+=(rausch(uv*asp*4.+uT*.07)-.5)*1.5*uWirbel*frei+(a.z-.5)*mix(.5,.18,fein); vec2 d=vec2(cos(wo),sin(wo)); if(h.z>.5) d=-d;
 float L=uMass.x*mix(1.15,.5,fein)*(.65+.7*b.y),B=uMass.y*mix(1.1,.62,fein)*(.7+.6*b.z); vec2 e=d*L*.42/uGr; vec4 m1=textureLod(uMotiv,uv-e,uLod),m2=textureLod(uMotiv,uv+e,uLod); float un=max(distance(m1.rgb,m.rgb),distance(m2.rgb,m.rgb)); L*=1.-.5*smoothstep(.12,.45,un); B=min(B,L/2.5);
 vec2 r2=textureLod(uRicht,uv+e*1.2,1.+uMehr).rg*2.-1.; float w2_=.5*atan(r2.y,r2.x+1e-5),bi=mod(w2_-.5*atan(q.y,q.x+1e-5)+1.5708,3.14159)-1.5708; bi=clamp(bi,-.9,.9)+(b.x-.5)*.35*frei;
 vec2 pos=uv*uGr+d*(ph-.5)*uTrift*frei*(.4+a.x)+vec2(sin(uT*.8+a.y*6.3),cos(uT*.66+a.x*6.3))*uTrift*.05; float x=(ecke.x-.5),be=bi*x; float dick=B*smoothstep(1.,.86,ph); vec2 s=vec2(d.x*cos(be)-d.y*sin(be),d.y*cos(be)+d.x*sin(be)); vec2 P=pos+s*x*L+vec2(-s.y,s.x)*ecke.y*dick;
 vec3 co=m.rgb; float g=dot(co,vec3(.3,.59,.11)); vec3 k=(b-.5); co*=1.+(a.z-.5)*.24; co+=k*vec3(.09,.05,.1)*(.35+g); co*=mix(vec3(1.07,1.,.88),vec3(.91,.98,1.15),smoothstep(.25,.75,a.y)); if(b.x>.82) co=mix(co,co.brg*vec3(1.,.95,1.1),.12*(1.-fein*.5)); if(b.y>.9) co+=vec3(.10,.07,.02)*g; if(b.z>.9) co=mix(co,vec3(.22,.20,.24),.16*(1.-g));
 vA=vec4(clamp(co,0.,1.),.96); vB=clamp(mix(m1.rgb,m2.rgb,step(.5,a.x))*(1.+(b.z-.5)*.3)+k.zxy*.05,0.,1.); vP=vec4(floor(b.y*7.99),smoothstep(0.,.07,ph)*1.02*step(a.x*.9,uWerden*1.05),mix(1.,.55,fein)*(.55+.7*b.x),0.);
 vUv=vec2(ecke.x,ecke.y+.5); gl_Position=vec4(P/uGr*2.-1.,0,1); }`;

// Gesetzte Striche: Musiker, Dirigent, Klangspuren. Koordinaten in Pixeln, y nach unten
const HAND_V = `#version 300 es
precision highp float; layout(location=0) in vec2 ecke; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; out vec2 vUv; flat out vec4 vA; flat out vec3 vB; flat out vec4 vP; uniform vec2 uGr; uniform float uSk; ${RAUSCH}
void main(){ float x=ecke.x-.5,be=i1.y*x,w=i0.z; vec2 s=vec2(cos(w+be),sin(w+be)); vec2 P=(i0.xy+s*x*i0.w+vec2(-s.y,s.x)*ecke.y*i1.x)*uSk; vec3 z=zufall(uvec3(uint(i1.z*4096.),uint(gl_InstanceID)&7u,3u));
 vA=i2; vB=clamp(i2.rgb*(1.+(z.x-.5)*.5)+(z-.5)*.09,0.,1.); vP=vec4(floor(z.y*7.99),1.1,i1.w,0.); vUv=vec2(ecke.x,ecke.y+.5); gl_Position=vec4(P.x/uGr.x*2.-1.,1.-P.y/uGr.y*2.,0,1); }`;

const WISCH_V = `#version 300 es
precision highp float; layout(location=0) in vec2 ecke; out vec2 vUv; flat out vec4 vA; flat out vec3 vB; flat out vec4 vP; uniform vec2 uGr,uMass; uniform float uT,uSk; uniform int uN,uPrim; uniform ivec2 uRaster; uniform sampler2D uKopie; ${RAUSCH}
float hl(vec2 p){ return dot(textureLod(uKopie,p,2.).rgb,vec3(.3,.59,.11)); }
void main(){ uint i=uint(gl_InstanceID),z=(i*uint(uPrim))%uint(uN); ivec2 c=ivec2(int(z)%uRaster.x,int(z)/uRaster.x); vec3 h=zufall(uvec3(z,77u,5u)); float l=uT/mix(.5,1.5,h.x)+h.y,ge=floor(l); vec3 a=zufall(uvec3(z,uint(ge),9u)),b=zufall(uvec3(uint(ge),z,21u)); vec2 uv=(vec2(c)+a.xy*1.4-.2)/vec2(uRaster),e=5.*uSk/uGr;
 vec2 g=vec2(hl(uv+vec2(e.x,0))-hl(uv-vec2(e.x,0)),hl(uv+vec2(0,e.y))-hl(uv-vec2(0,e.y))); float k=length(g); if(k<.02+.05*b.x*b.x&&b.z<.93){ gl_Position=vec4(9,9,9,1); return; } float wo=k>.012?atan(g.x,-g.y):(a.z-.5)*3.; wo+=(b.x-.5)*.5; vec2 d=vec2(cos(wo),sin(wo)); vec3 co=textureLod(uKopie,uv,1.).rgb,c2=textureLod(uKopie,uv+d*uMass.x*.5/uGr,1.).rgb; co*=1.+(b.y-.5)*.22; co+=(b-.5)*vec3(.07,.05,.09);
 float L=uMass.x*(.6+.8*b.z)*(1.-.3*smoothstep(.1,.4,k)),B=uMass.y*(.7+.6*a.z); vec2 P=uv*uGr+d*(ecke.x-.5)*L+vec2(-d.y,d.x)*ecke.y*B; vA=vec4(clamp(co,0.,1.),.86); vB=clamp(c2*(1.+(a.x-.5)*.2),0.,1.); vP=vec4(floor(b.y*7.99),1.1,.55,0.); vUv=vec2(ecke.x,ecke.y+.5); gl_Position=vec4(P/uGr*2.-1.,0,1); }`;

const LICHT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uBild,uRelief,uGewebe,uSchein; uniform vec2 uGr; uniform float uSk,uRand,uDunkel,uT,uGlanz,uSehn; ${RAUSCH}
float hoch(vec2 p){ return texture(uRelief,p).r; }
vec3 weich(float l){ vec2 e=exp2(l)*.5/vec2(textureSize(uSchein,0)); return (textureLod(uSchein,uv+e,l).rgb+textureLod(uSchein,uv-e,l).rgb+textureLod(uSchein,uv+vec2(e.x,-e.y),l).rgb+textureLod(uSchein,uv+vec2(-e.x,e.y),l).rgb)*.25; }
void main(){ vec2 e=1./uGr,w=e*max(1.,uSk*1.6); vec4 f=texture(uBild,uv); vec3 c=f.rgb; vec2 g=texture(uGewebe,uv*uGr/uSk/256.).rg; float h0=hoch(uv);
 // Das Relief hat zwei Maßstäbe: Borstenspuren von Bildpunkt zu Bildpunkt und die Wülste ganzer Striche
 vec2 nah=vec2(hoch(uv+vec2(e.x,0))-hoch(uv-vec2(e.x,0)),hoch(uv+vec2(0,e.y))-hoch(uv-vec2(0,e.y)))*clamp(uSk,1.,1.6),weit=vec2(hoch(uv+vec2(w.x,0))-hoch(uv-vec2(w.x,0)),hoch(uv+vec2(0,w.y))-hoch(uv-vec2(0,w.y))),d=nah*.72+weit*.34; d+=(g-.5)*.10*(1.-smoothstep(.15,.6,h0));
 vec2 zumLicht=vec2(-.63,.78)*uSk/uGr; float sch=max(max(hoch(uv+zumLicht*1.4)-h0-.05,hoch(uv+zumLicht*2.8)-h0-.12),0.);
 vec3 n=normalize(vec3(-d*1.05,1.)),L=normalize(vec3(-.5,.62,.75)); float di=dot(n,L)/.7,sp=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),46.);
 vec3 bl=weich(2.)*.55+weich(4.)*.45; c+=max(bl-.42,0.)*uGlanz; c*=mix(1.,di,.62)*(1.-.42*smoothstep(0.,.55,sch)); c+=sp*.13*smoothstep(.2,.8,h0)*(.3+dot(c,vec3(.33)));
 // Sehnsucht: streng ist das Bild blass und flach wie eine Kreidezeichnung, schwärmend werden die Schatten tief, die Farben satt, und das Licht läuft über
 float se=uSehn-.55,auf=max(se,0.)/.45,ab=max(-se,0.)/.55,lu=dot(c,vec3(.3,.59,.11)); c=mix(vec3(lu),c,1.+.42*auf-.46*ab); c=max(c,0.); vec3 kk=min(c,1.); c=mix(c,kk*kk*(3.-2.*kk),.72*auf); c=mix(c,vec3(.13,.13,.14)+c*.74,.75*ab); lu=clamp(lu,0.,1.); c+=auf*(vec3(.050,-.006,.030)*(1.-lu)*(1.-lu)+vec3(.075,.020,-.035)*lu*lu)+auf*max(bl-.30,0.)*vec3(.42,.26,.16);
 vec2 q=uv*(1.-uv); float vi=pow(clamp(q.x*q.y*16.,0.,1.),.22); c*=mix(.62-.20*auf,1.03,vi); 
 vec2 k=min(uv,1.-uv)*uGr/uSk; float ka=min(k.x,k.y)+(rausch(uv*uGr/uSk*.045)-.5)*uRand*1.5+(rausch(uv*uGr/uSk*vec2(.35,.35))-.5)*uRand*.5; vec3 lein=vec3(.70,.62,.50)*(.86+.28*(g.r*.5+g.g*.5))*(.9+.1*rausch(uv*90.)); float rd=uRand>.5?smoothstep(uRand*.35,uRand*.5,ka):1.; c=mix(lein*.62,c,rd);
 c=mix(c,c*c*.35,uDunkel); c+=(texelFetch(uRausch,ivec2(uv*uGr+fract(uT)*vec2(911.,577.))&255,0).r-.5)*.012; o=vec4(c,1.); }`;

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

// Zufallstafel fürs Rauschen: Die Grafikkarte überblendet selbst, ein Zugriff statt vier Streufunktionen
function rauschDaten() { const d = new Uint8Array(65536); let s = 987654321; for (let i = 0; i < 65536; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = s >>> 24; } return d; }

export class Leinwand {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl2'); this.canvas = canvas; this.punkte = 5.2e6; this.dichte = 1; this.feinst = true; this.mager = false; this.tex = {}; this.lagen = [[0, 88, 23, 2.3, 7, 1.7], [1, 48, 12.5, 1.9, 4, .7], [2, 20, 5.2, 4.5, 2, 0], [3, 12.5, 3.1, 4.6, 2, 0]]; // Stufe, Länge, Breite, Dichte, Teilung, Unschärfe
    this.halb = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
    this.p = { nebel: this._prog(VOLL, NEBEL), motiv: this._prog(VOLL, MOTIV), unter: this._prog(VOLL, UNTER), grund: this._prog(GRUND_V, STRICH_F), hand: this._prog(HAND_V, STRICH_F), wisch: this._prog(WISCH_V, STRICH_F), licht: this._prog(VOLL, LICHT) };
    const band = n => { const v = []; for (let i = 0; i <= n; i++) v.push(i / n, -.5, i / n, .5); return new Float32Array(v); }; this.quad = this._vao(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); this.band = Object.fromEntries([2, 4, 7].map(n => [n, { vao: this._vao(band(n)), n: 2 * n + 2 }]));
    // Gesetzte Striche: mehrere Puffer reihum, damit die Karte nie auf einen wartet, aus dem sie gerade noch malt
    this.max = 9000; this.daten = new Float32Array(this.max * 12); this.anz = 0; this.reihe = 0; this.puffer = Array.from({ length: 6 }, () => { const vao = this._vao(band(5)), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, this.daten.byteLength, gl.DYNAMIC_DRAW); for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 48, k * 16); gl.vertexAttribDivisor(1 + k, 1); } gl.bindVertexArray(null); return { vao, b }; });
    const tafel = (art, fuelle, min, wrap, scharf) => { const t = gl.createTexture(); gl.bindTexture(art, t); fuelle(); if (min !== gl.LINEAR) gl.generateMipmap(art); this._par(art, min, wrap); const E = scharf && gl.getExtension('EXT_texture_filter_anisotropic'); if (E) gl.texParameterf(art, E.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(E.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t; }, P = pinselDaten(), G = gewebeDaten();
    this.pinsel = tafel(gl.TEXTURE_2D_ARRAY, () => gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, P.W, P.H, P.V, 0, gl.RGBA, gl.UNSIGNED_BYTE, P.out), gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE, true);
    this.gewebe = tafel(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, G.N, G.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, G.d), gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    this.rausch = tafel(gl.TEXTURE_2D, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, rauschDaten()), gl.LINEAR, gl.REPEAT); this.us = new Float32Array(96); this.uf = new Float32Array(96); this.flecken = 0;
  }
  _prog(vs, fs) {
    const gl = this.gl, s = (t, q) => { const h = gl.createShader(t); gl.shaderSource(h, q); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); return h; }, p = gl.createProgram(); gl.attachShader(p, s(gl.VERTEX_SHADER, vs)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'ecke'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type }; } return { p, u };
  }
  _vao(d) { const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return v; }
  _par(z, min, wrap) { const gl = this.gl; gl.texParameteri(z, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(z, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(z, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(z, gl.TEXTURE_WRAP_T, wrap); }
  _ziel(n, w, h, formate, mip = []) { // mip: wie viele Stufen jede Lage braucht
    const gl = this.gl, alt = this[n]; if (alt && alt.w === w && alt.h === h) return alt; if (alt) { alt.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(alt.f); }
    const f = gl.createFramebuffer(), t = formate.map((fo, i) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); const m = Math.min(mip[i] || 1, Math.floor(Math.log2(Math.max(w, h))) + 1); gl.texStorage2D(gl.TEXTURE_2D, m, fo, w, h); this._par(gl.TEXTURE_2D, m > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.CLAMP_TO_EDGE); return x; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return (this[n] = { f, t, w, h });
  }
  _nutze(p, u) { // nur schicken, was sich geändert hat
    const gl = this.gl; gl.useProgram(p.p); let e = 0; if (p.u.uRausch) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.rausch); if (p.u.uRausch.v !== 0) gl.uniform1i(p.u.uRausch.l, p.u.uRausch.v = 0); e = 1; }
    for (const k in u) { const q = p.u[k]; if (!q) continue; const l = q.l, v = u[k]; switch (q.t) {
      case gl.FLOAT: if (q.v !== v) gl.uniform1f(l, q.v = v); break; case gl.INT: if (q.v !== v) gl.uniform1i(l, q.v = v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.INT_VEC2: gl.uniform2iv(l, v); break;
      default: gl.activeTexture(gl.TEXTURE0 + e); gl.bindTexture(q.t === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v); if (q.v !== e) gl.uniform1i(l, q.v = e); e++; } }
  }

  // w, h in den Maßen der Bühne, dpr: Bildpunkte je Maß. Gemalt wird bis zum Anderthalbfachen des Schirms, das glättet jede Kante
  groesse(w, h, dpr) {
    const gl = this.gl, sk = this.sk = Math.min(Math.max(1.5, dpr), 2.4, Math.sqrt(this.punkte / (w * h))); this.w = w; this.h = h; const W = this.canvas.width = Math.round(w * sk), H = this.canvas.height = Math.round(h * sk), fein = Math.min(1, this.punkte / 2.4e6);
    this._ziel('bild', W, H, [gl.RGBA8, gl.R8]); this._ziel('kopie', W >> 1, H >> 1, [gl.RGBA8], [4]); this._ziel('schein', W >> 2, H >> 2, [gl.RGBA8], [7]);
    const mw = Math.round(Math.sqrt((this.mager ? 1e5 : 230400 + 409600 * fein) * w / h)), mh = Math.round(mw * h / w); this.mehr = Math.log2(mw / Math.sqrt(230400 * w / h)); this._ziel('motiv', mw, mh, [gl.RGBA8, gl.RGBA8], [6, 4]); const nw = Math.round(Math.sqrt(36864 * w / h)), nh = Math.round(nw * h / w), fo = this.halb ? gl.RGBA16F : gl.RGBA8; this._ziel('n0', nw, nh, [fo]); this._ziel('n1', nw, nh, [fo]); this.raster = {};
  }
  // Vorlage aus Zeichenflächen: { farbe, art, maske }
  vorlage(name, flaechen) { const gl = this.gl; for (const [k, c] of Object.entries(flaechen)) { const n = name + k; if (!this.tex[n]) this.tex[n] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex[n]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); this._par(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE); } }

  // Ein Strich von (x,y) aus: Mitte, Winkel, Länge, Breite, Biegung, Same, Relief, Farbe, Deckung
  strich(x, y, w, l, b, bieg, same, relief, r, g, bl, a) { if (this.anz >= this.max || a < .02 || b < .15) return; const d = this.daten, i = this.anz++ * 12; d[i] = x; d[i + 1] = y; d[i + 2] = w; d[i + 3] = l; d[i + 4] = b; d[i + 5] = bieg; d[i + 6] = same; d[i + 7] = relief; d[i + 8] = r; d[i + 9] = g; d[i + 10] = bl; d[i + 11] = a; }
  farbfleck(x, y, r, staerke, f) { const i = this.flecken * 4; if (i >= 96) return; this.flecken++; const a = this.us, b = this.uf; a[i] = x / this.w; a[i + 1] = 1 - y / this.h; a[i + 2] = r / this.h; a[i + 3] = staerke; b[i] = f[0]; b[i + 1] = f[1]; b[i + 2] = f[2]; b[i + 3] = 0; }
  _handstriche() { if (!this.anz) return; const gl = this.gl, P = this.puffer[this.reihe = (this.reihe + 1) % this.puffer.length]; gl.bindVertexArray(P.vao); gl.bindBuffer(gl.ARRAY_BUFFER, P.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.daten, 0, this.anz * 12); this._nutze(this.p.hand, { uGr: [this.canvas.width, this.canvas.height], uSk: this.sk, uPinsel: this.pinsel }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 12, this.anz); this.anz = 0; }
  _voll(ziel, p, u) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, ziel ? ziel.f : null); gl.viewport(0, 0, ziel ? ziel.w : this.canvas.width, ziel ? ziel.h : this.canvas.height); gl.disable(gl.BLEND); this._nutze(p, u); gl.bindVertexArray(this.quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  _kleiner(ziel) { const gl = this.gl, B = this.bild; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, B.f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ziel.f); gl.blitFramebuffer(0, 0, B.w, B.h, 0, 0, ziel.w, ziel.h, gl.COLOR_BUFFER_BIT, gl.LINEAR); this._stufen(ziel.t[0]); }
  _stufen(t) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }
  // Wie viele Striche eine Lage hat und in welcher Reihenfolge sie übereinander liegen, ändert sich nur mit der Größe
  _raster(s, l, b, d) { const n = this.raster[s]; if (n && n.d === d * this.dichte) return n; const V = this.w / this.h, N0 = this.w * this.h / (l * b) * d * this.dichte, rx = Math.max(4, Math.round(Math.sqrt(N0 * V))), ry = Math.max(4, Math.round(N0 / rx)), N = rx * ry; let P = 7919; while (ggt(P, N) !== 1) P += 2; return (this.raster[s] = { d: d * this.dichte, N, P, r: [rx, ry] }); }
  _streiche(p, vao, R, u) { const gl = this.gl, b = this.band[vao]; this._nutze(p, { ...u, uGr: [this.canvas.width, this.canvas.height], uN: R.N, uPrim: R.P, uRaster: R.r, uPinsel: this.pinsel }); gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, b.n, R.N); }

  male(t, dt, z) { // z: Stimmung des Bildes
    const gl = this.gl, V = this.w / this.h, M = this.motiv.t; this._voll(this.n1, this.p.nebel, { uAlt: this.n0.t[0], uT: t, uDt: dt, uVerh: V, uZug: z.zug, uN: this.flecken, uS: this.us, uF: this.uf }); [this.n0, this.n1] = [this.n1, this.n0]; this.flecken = 0;
    const T = this.tex, A = z.a, B = z.b; this._voll(this.motiv, this.p.motiv, { uSaal: T.saalfarbe, uSaalR: T.saalart, uSaalM: T.saalmaske, uLA: T[A.id + 'farbe'], uLAR: T[A.id + 'art'], uLB: T[B.id + 'farbe'], uLBR: T[B.id + 'art'], uNeb: this.n0.t[0], uT: t, uVerh: V, uWechsel: z.wechsel, uOffen: z.offen, uBunt: z.bunt, uSaallicht: z.saallicht, uPuls: z.puls, uNebel: z.nebel, uHerd: z.herd, uSchA: A.schatten, uLicA: A.licht, uSchB: B.schatten, uLicB: B.licht, uTonA: A.ton, uTonB: B.ton, uQuelle: z.quelle, uGlut: z.gl, uWind: z.wi, uLicht: z.li, uDampf: z.da, uSehn: z.se });
    M.forEach(x => this._stufen(x)); const k = Math.min(1.25, Math.max(.62, Math.sqrt(this.w * this.h) / 960)), K = k * this.sk, W = z.werden ?? 1; this._voll(this.bild, this.p.unter, { uMotiv: M[0], uWerden: W, uMehr: this.mehr }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [s, l, b, d, n, lod] of this.lagen) if (s < 3 || this.feinst) this._streiche(this.p.grund, n, this._raster(s, l * k, b * k, d), { uMass: [l * K * (1 + z.kraft * .25), b * K], uT: t, uTrift: z.trift * K * [40, 24, 24, 14][s], uLebhaft: z.lebhaft, uWirbel: .45 + 1.35 * z.se, uLod: lod ? lod + this.mehr : 0, uMehr: this.mehr, uWerden: W, uStufe: s, uMotiv: M[0], uRicht: M[1] });
    if (z.mitte) z.mitte(); this._handstriche();
    if (!this.mager) { this._kleiner(this.kopie); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bild.f); this._streiche(this.p.wisch, 2, this._raster('w', 14.5 * k, 3.9 * k, .62), { uMass: [14.5 * K, 3.9 * K], uT: t, uSk: this.sk, uKopie: this.kopie.t[0] }); } // Figuren in die nasse Farbe einbetten
    if (z.oben) { z.oben(); this._handstriche(); } this._zeige({ uRand: z.rand ?? 0, uDunkel: z.dunkel ?? 0, uT: t, uGlanz: z.glanz ?? .3, uSehn: z.sehn ?? .55 });
  }
  _zeige(u) { this._kleiner(this.schein); this._voll(null, this.p.licht, { ...u, uBild: this.bild.t[0], uRelief: this.bild.t[1], uSchein: this.schein.t[0], uGewebe: this.gewebe, uGr: [this.canvas.width, this.canvas.height], uSk: this.sk }); }

  // ---- Einzelnes Blatt: die Striche bleiben stehen, das Bild wächst Strich für Strich
  blatt(w, h, dpr) { this.w = w; this.h = h; const gl = this.gl, W = this.canvas.width = Math.round(w * dpr), H = this.canvas.height = Math.round(h * dpr); this.sk = dpr; this._ziel('bild', W, H, [gl.RGBA8, gl.R8]); this._ziel('schein', W >> 2, H >> 2, [gl.RGBA8], [7]); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bild.f); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.clearBufferfv(gl.COLOR, 0, [.70, .61, .48, 1]); gl.clearBufferfv(gl.COLOR, 1, [.12, .12, .12, 1]); }
  blattMale() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.bild.f); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this._handstriche(); gl.disable(gl.BLEND); }
  blattZeige(rand = 10) { this._zeige({ uRand: rand, uDunkel: 0, uT: 0, uGlanz: .22, uSehn: .55 }); }
}
const ggt = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
