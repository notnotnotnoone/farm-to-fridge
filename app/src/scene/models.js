/* Farm to Fridge: 150 generic, recolourable low-detail models. No brands, no DOM, deterministic.
   build(id, {main, accent, label}) returns a THREE.Group that sits on y=0, is centred on x/z,
   has a largest dimension of 1, faces +z and holds one mesh per colour. */
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const BLUE='#4f58f8',DEEP='#2433c9',NAVY='#111a72',ORANGE='#ff6b1a',YELLOW='#ffd23f',SKY='#8fdcff',PINK='#ffa3cb',PURPLE='#b9a3ff',WHITE='#ffffff',BROWN='#4a1d05';
const RED='#e5262f',GREEN='#3fae49',DGREEN='#1f7a3a',LGREEN='#a8d94a',CREAM='#fff1cc',TAN='#e0a458',CRUST='#c4732a',GOLD='#f2ac30',MEAT='#d4434e',ROSE='#ff9aa8',GREY='#c6cbe8',SOIL='#8a4418';
const {PI,sin,cos,sqrt,abs,min,max,pow,atan2}=Math,TAU=PI*2,H=PI/2;

/* ---------- geometry kit ---------- */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const shade=(c,k)=>'#'+new T.Color(c).multiplyScalar(k).getHexString();
const tint=(c,k)=>'#'+new T.Color(c).lerp(new T.Color(WHITE),k).getHexString();
const rnd=i=>{const x=sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};

function geoFrom(tris,normals){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(tris,3));if(normals)g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));return g}
/* smooth normals across faces that meet at less than ~55 degrees */
function smooth(g,limit=.56){const p=g.attributes.position,n=p.count,faces=[],map=new Map(),a=V(),b=V(),c=V(),keys=[];
  for(let i=0;i<n;i+=3){a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);const f=V().subVectors(c,b).cross(V().subVectors(a,b));faces.push({f,u:f.clone().normalize()})}
  for(let i=0;i<n;i++){const k=`${Math.round(p.getX(i)*2e3)},${Math.round(p.getY(i)*2e3)},${Math.round(p.getZ(i)*2e3)}`;keys.push(k);let l=map.get(k);if(!l)map.set(k,l=[]);l.push(faces[i/3|0])}
  const out=new Float32Array(n*3),s=V();for(let i=0;i<n;i++){const own=faces[i/3|0];s.set(0,0,0);for(const o of map.get(keys[i]))if(o.u.dot(own.u)>limit)s.add(o.f);if(s.lengthSq()<1e-16)s.set(0,1,0);s.normalize().toArray(out,i*3)}
  g.setAttribute('normal',new T.BufferAttribute(out,3));return g}

/* box with one flat chamfer per edge: 44 triangles, smooth normals make it read as rounded */
function chamfer(w,h,d,r){const half=[w/2,h/2,d/2],P=[],N=[];
  const vert=(a,s)=>({p:s.map((q,i)=>q*(half[i]-(i===a?0:r))),n:[0,1,2].map(i=>i===a?s[i]:0)});
  const tri=(x,y,z)=>{const c=V(...x.p).add(V(...y.p)).add(V(...z.p)),nn=V(...y.p).sub(V(...x.p)).cross(V(...z.p).sub(V(...x.p)));if(nn.dot(c)<0)[y,z]=[z,y];for(const q of[x,y,z]){P.push(...q.p);N.push(...q.n)}};
  const quad=(a,b,c,e)=>{tri(a,b,c);tri(a,c,e)};
  for(let a=0;a<3;a++){const b=(a+1)%3,c=(a+2)%3,sg=(x,y,z)=>{const v=[0,0,0];v[a]=x;v[b]=y;v[c]=z;return v};
    for(const x of[-1,1])quad(vert(a,sg(x,-1,-1)),vert(a,sg(x,1,-1)),vert(a,sg(x,1,1)),vert(a,sg(x,-1,1)));
    for(const x of[-1,1])for(const y of[-1,1])quad(vert(a,sg(x,y,-1)),vert(a,sg(x,y,1)),vert(b,sg(x,y,1)),vert(b,sg(x,y,-1)))}
  for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])tri(vert(0,[x,y,z]),vert(1,[x,y,z]),vert(2,[x,y,z]));
  return geoFrom(P,N)}

function kit(q=1){
  /* scale a segment count, never below lo and never above what was asked */
  const Q=(n,lo)=>min(n,max(lo,Math.round(n*q)));
  const bins=new Map(),stack=[new T.Matrix4()];
  const matrix=(o={})=>{const s=o.s??1,q=o.q??new T.Quaternion().setFromEuler(new T.Euler(...(o.r??[0,0,0])));return new T.Matrix4().compose(V(...(o.p??[0,0,0])),q,typeof s==='number'?V(s,s,s):V(...s))};
  const k={
    put(geo,color,o){const g=geo.index?geo.toNonIndexed():geo;g.applyMatrix4(stack.at(-1).clone().multiply(matrix(o)));let l=bins.get(color);if(!l)bins.set(color,l=[]);l.push(g)},
    at(o,fn){stack.push(stack.at(-1).clone().multiply(matrix(o)));fn();stack.pop()},
    box(w,h,d,r,color,o,seg=1){const rr=min(r,w/2.05,h/2.05,d/2.05);k.put(r<=.008?new T.BoxGeometry(w,h,d):max(w,h,d)<.34||q<.8?chamfer(w,h,d,rr):new RoundedBoxGeometry(w,h,d,q<1?1:seg,rr),color,o)},
    ball(r,color,o,detail=1){const[w,h,lw,lh]=[[6,4,5,3],[9,6,6,4],[13,9,8,6]][detail];k.put(new T.SphereGeometry(r,Q(w,lw),Q(h,lh)),color,o)},
    sph(r,w,h,color,o){k.put(new T.SphereGeometry(r,Q(w,8),Q(h,6)),color,o)},
    /* 8 and 20 triangle pebbles for seeds, grains and other tiny bits */
    gem(r,color,o){const g=new T.OctahedronGeometry(r,0),p=g.attributes.position,n=g.attributes.normal,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();n.setXYZ(i,v.x,v.y,v.z)}k.put(g,color,o)},
    rock(r,color,o){k.put(new T.IcosahedronGeometry(r,0),color,o)},
    chip(w,h,d,r,color,o){k.put(chamfer(w,h,d,r),color,o)},
    torus(r,t,rs,ts,color,o,arc){k.put(new T.TorusGeometry(r,t,Q(rs,3),Q(ts,8),arc),color,o)},
    /* profile is [radius, height] from the bottom centre, out, up and back in */
    lathe(prof,color,o,seg=18){seg=Q(seg,seg<8?seg:8);const P=[],N=[],segN=[];for(let i=0;i<prof.length-1;i++){const dr=prof[i+1][0]-prof[i][0],dy=prof[i+1][1]-prof[i][1],L=Math.hypot(dr,dy)||1;segN.push([dy/L,-dr/L])}
      const at=(i,j)=>{const own=segN[i],other=segN[j];if(!other||own[0]*other[0]+own[1]*other[1]<.6)return own;const x=own[0]+other[0],y=own[1]+other[1],L=Math.hypot(x,y)||1;return[x/L,y/L]};
      const push=(r,y,n,a)=>{P.push(r*sin(a),y,r*cos(a));N.push(n[0]*sin(a),n[1],n[0]*cos(a))};
      for(let i=0;i<segN.length;i++){const[r0,y0]=prof[i],[r1,y1]=prof[i+1],n0=at(i,i-1),n1=at(i,i+1);for(let j=0;j<seg;j++){const a=TAU*j/seg,b=TAU*(j+1)/seg;
        if(r0>1e-6){push(r0,y0,n0,a);push(r0,y0,n0,b);push(r1,y1,n1,b)}if(r1>1e-6){push(r0,y0,n0,a);push(r1,y1,n1,b);push(r1,y1,n1,a)}}}
      k.put(geoFrom(P,N),color,o)},
    cyl(rt,rb,h,color,o,seg=14,bevel=0){const b=min(bevel,rt*.6,rb*.6,h*.4);k.lathe(b?[[0,-h/2],[rb-b,-h/2],[rb,-h/2+b],[rt,h/2-b],[rt-b,h/2],[0,h/2]]:[[0,-h/2],[rb,-h/2],[rt,h/2],[0,h/2]],color,o,seg)},
    /* a thin round spot facing dir */
    disc(r,t,color,p,dir=[0,1,0],seg=10,sc){k.cyl(r,r,t,color,{p,q:new T.Quaternion().setFromUnitVectors(V(0,1,0),V(...dir).normalize()),s:sc},seg)},
    rod(a,b,r,color,seg=8,r2=r){const A=V(...a),B=V(...b),d=B.clone().sub(A),L=d.length();k.cyl(r2,r,L,color,{p:A.add(B).multiplyScalar(.5).toArray(),q:new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())},seg)},
    tube(pts,radius,color,o,{n=8,rad=8,cap=.8}={}){n=Q(n,min(n,3));rad=Q(rad,min(rad,4));const c=new T.CatmullRomCurve3(pts.map(p=>V(...p)),false,'centripetal'),F=c.computeFrenetFrames(n,false),rf=typeof radius==='function'?radius:()=>radius,rings=[],P=[],N=[];
      for(let i=0;i<=n;i++){const u=i/n,p=c.getPointAt(u),r=rf(u),ring=[];for(let j=0;j<rad;j++){const t=TAU*j/rad,d=F.normals[i].clone().multiplyScalar(cos(t)).addScaledVector(F.binormals[i],sin(t));ring.push({p:p.clone().addScaledVector(d,r),n:d})}rings.push(ring)}
      const push=(...v)=>v.forEach(q=>{P.push(q.p.x,q.p.y,q.p.z);N.push(q.n.x,q.n.y,q.n.z)});
      for(let i=0;i<n;i++)for(let j=0;j<rad;j++){const a=rings[i][j],b=rings[i][(j+1)%rad],d=rings[i+1][j],e=rings[i+1][(j+1)%rad];push(a,b,e);push(a,e,d)}
      for(const[i,s]of[[0,-1],[n,1]]){const t=F.tangents[i].clone().multiplyScalar(s),tip={p:c.getPointAt(i/n).addScaledVector(t,rf(i/n)*cap),n:t};for(let j=0;j<rad;j++){const a=rings[i][j],b=rings[i][(j+1)%rad];if(s<0)push(tip,b,a);else push(tip,a,b)}}
      k.put(geoFrom(P,N),color,o)},
    surf(fn,nu,nv,color,o,{flip=false,both=false}={}){nu=Q(nu,min(nu,3));nv=Q(nv,min(nv,2));const P=[],g=[];for(let i=0;i<=nu;i++){g.push([]);for(let j=0;j<=nv;j++)g[i].push(V(...fn(i/nu,j/nv)))}
      const tri=(a,b,c)=>{if(V().subVectors(b,a).cross(V().subVectors(c,a)).lengthSq()<1e-14)return;if(flip)[b,c]=[c,b];P.push(...a.toArray(),...b.toArray(),...c.toArray());if(both)P.push(...a.toArray(),...c.toArray(),...b.toArray())};
      for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){tri(g[i][j],g[i+1][j],g[i+1][j+1]);tri(g[i][j],g[i+1][j+1],g[i][j+1])}
      k.put(smooth(geoFrom(P),both?.2:.4),color,o)},
    /* outline in the x/y plane, extruded along z and centred on z */
    ext(pts,depth,color,o,bevel=.03,bs=1){const s=new T.Shape(pts.map(p=>new T.Vector2(...p))),b=min(bevel,depth*.45);const g=new T.ExtrudeGeometry(s,{depth:depth-2*b,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:bs,steps:1});g.translate(0,0,-(depth-2*b)/2);k.put(smooth(g),color,o)},
    /* outline in the x/z plane, standing from y0 to y0+h */
    slab(pts,y0,h,color,o,bevel=.03,bs=1){k.at(o,()=>k.ext(pts.map(([x,z])=>[x,-z]),h,color,{p:[0,y0+h/2,0],r:[-H,0,0]},bevel,bs))},
    done(){const all=[...bins.values()].flat(),box=new T.Box3();for(const g of all){g.computeBoundingBox();box.union(g.boundingBox)}
      const size=box.getSize(V()),c=box.getCenter(V()),s=1/max(size.x,size.y,size.z),group=new T.Group();
      for(const[color,list]of bins){let len=0;for(const g of list)len+=g.attributes.position.count*3;const P=new Float32Array(len),N=new Float32Array(len);let at=0;
        for(const g of list){P.set(g.attributes.position.array,at);N.set(g.attributes.normal.array,at);at+=g.attributes.position.count*3}
        const g=geoFrom(P,N);g.translate(-c.x,-box.min.y,-c.z);g.scale(s,s,s);g.computeBoundingBox();g.computeBoundingSphere();
        const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.55,metalness:0,envMapIntensity:.34}));m.castShadow=m.receiveShadow=true;group.add(m)}
      return group}
  };
  return k;
}

/* ---------- shared parts ---------- */
const oval=(rx,rz,n,cx=0,cz=0,wob=0,seed=1)=>Array.from({length:n},(_,i)=>{const a=TAU*i/n,w=1+wob*(rnd(i+seed)-.5);return[cx+cos(a)*rx*w,cz+sin(a)*rz*w]});
const rrect=(w,d,r,n=3)=>{const out=[];[[1,1,0],[-1,1,H],[-1,-1,PI],[1,-1,3*H]].forEach(([sx,sz,a0])=>{for(let i=0;i<=n;i++){const a=a0+H*i/n;out.push([sx*(w/2-r)+cos(a)*r,sz*(d/2-r)+sin(a)*r])}});return out};
/* round label band with a badge on the front */
const band=(k,r,y0,y1,label,accent,seg=20,badge=true)=>{k.lathe([[r,y0],[r+.012,y0+.012],[r+.012,y1-.012],[r,y1]],label,{},seg);if(badge)k.disc(min(r*.34,(y1-y0)*.36),.03,accent,[0,(y0+y1)/2,r+.006],[0,0,1],12)};
/* flat front panel with a badge */
const panel=(k,w,h,z,y,label,accent,x=0)=>{k.box(w,h,.03,.012,label,{p:[x,y,z]});if(accent)k.disc(min(w,h)*.28,.025,accent,[x,y,z+.018],[0,0,1],12)};
const leaf=(k,color,len,wid,o,{cup=.1,bend=0,ruffle=0,nu=4,nv=6,seed=0}={})=>k.surf((u,v)=>{const w=wid*pow(max(0,sin(PI*(v*.88+.07))),.7),e=u*2-1;return[e*w/2+ruffle*sin(v*17+seed)*e*.5,v*len,cup*e*e+bend*v*v+ruffle*sin(u*10+v*14+seed)*abs(e)]},nu,nv,color,o,{both:true});
const stem=(k,a,b,r=.025,color=BROWN)=>k.tube([a,[(a[0]+b[0])/2+.02,(a[1]+b[1])/2,(a[2]+b[2])/2],b],r,color,{}, {n:3,rad:5});
const flatLeaf=(k,p,ry,len=.3,color=GREEN)=>k.at({p,r:[0,ry,0]},()=>leaf(k,color,len,len*.55,{r:[-1.15,0,0]},{cup:.03,nu:2,nv:4}));
/* puffy sealed packet: front and back surfaces meeting at the edges */
const pillow=(k,w,h,d,color,o,{nu=7,nv=9,pinch=.06,crimp=true,crimpColor}={})=>{k.at(o,()=>{
  const f=s=>(u,v)=>{const b=pow(max(0,sin(PI*u)),.45)*pow(max(0,sin(PI*v)),.5);return[(u-.5)*w*(1-pinch*sin(PI*v)),v*h,s*(d/2*b+.004)]};
  k.surf(f(1),nu,nv,color);k.surf(f(-1),nu,nv,color,{}, {flip:true});
  if(crimp)for(const y of[0,h]){const n=9,pts=[];for(let i=0;i<=n;i++)pts.push([-w/2+w*i/n,(y?.075:-.075)+(i%2?0:(y?-.025:.025))]);pts.push([w/2,0],[-w/2,0]);k.ext(y?pts.reverse():pts,.022,crimpColor||color,{p:[0,y,0]},0)}})};
const bowl=(k,color,rim=.55,h=.34,seg=20)=>{k.lathe([[0,0],[rim*.52,0],[rim*.58,.03],[rim*.86,h*.45],[rim,h],[rim-.025,h+.025],[rim-.06,h],[rim*.82,h*.55],[0,h*.5]],color,{},seg)};
const heap=(k,color,r,y,hh,seg=18)=>k.lathe([[r,y],[r*.86,y+hh*.5],[r*.55,y+hh*.86],[0,y+hh]],color,{},seg);
const spoon=(k,a,b,color=GREY)=>{k.rod(a,b,.028,color,7);k.ball(.075,color,{p:b,s:[1,.35,1.3],r:[0,.4,0]})};
const eye=(k,p,r=.035)=>k.ball(r,NAVY,{p},1);

/* ---------- the registry ---------- */
export const MODELS={};
let group='';
const def=(id,slots,draw,name)=>{MODELS[id]={name:name||id.replace(/-/g,' '),group,slots,q:Q[id]??1,make(s){const k=kit(this.q);draw(k,{...slots,...s});const g=k.done();g.name=id;return g}}};
const pk=(main,accent,label)=>({main,accent,label});
export function build(id,colors={}){const m=MODELS[id];if(!Object.hasOwn(MODELS,id))throw new Error(`Unknown model id "${id}". Known ids are the keys of MODELS.`);return m.make({...m.slots,...colors})}

/* detail factor for the busy models, tuned to hold the triangle limits */
const Q={'box-tall':.92,'tray-film':.76,'egg-carton':.76,multipack:.76,banana:.92,orange:.72,grapes:.72,berries:.92,cherry:.88,peach:.84,plum:.96,watermelon:.64,melon:.68,kiwi:.84,cucumber:.84,carrot:.84,onion:.88,pepper:.76,cauliflower:.68,cabbage:.64,lettuce:.84,'leafy-bunch':.72,celery:.84,corn:.8,peas:.84,'beans-green':.92,pumpkin:.72,asparagus:.84,roast:.84,ribs:.88,sausage:.88,ham:.88,'chicken-breast':.88,'whole-bird':.68,fish:.8,shrimp:.48,eggs:.84,'ice-cream':.52,bun:.84,bagel:.64,tortilla:.68,flatbread:.72,waffle:.76,pancake:.52,pasta:.92,noodles:.92,'oats-bowl':.8,burger:.64,'soup-bowl':.8,'salad-bowl':.6,sushi:.68,fries:.76,cookie:.88,donut:.84,candy:.92,cow:.76,pig:.88,hen:.8,sheep:.72,'fish-pen':.8,beehive:.76,'field-root':.76,'tree-round':.92,'tree-pods':.72,'tree-nut':.64,palm:.72,truck:.96,train:.64};

/* a tapering arc lying flat, pinched between n segments of alternating colour */
const curl=(k,R,t0,t1,rad,colors,n,pinch,lift=.85)=>{for(let i=0;i<n;i++)k.surf((u,v)=>{const w=(i+u)/n,t=t0+(t1-t0)*w,r=max(.012,rad(w))*(1-pinch+pinch*pow(sin(PI*(.04+u*.92)),.5)),a=v*TAU,out=R+cos(a)*r;return[sin(t)*out,rad(w)*lift+sin(a)*r,cos(t)*out]},3,11,colors[i%colors.length],{},{flip:true})};

/* ================= packaging ================= */
group='packaging';
def('jar',pk('#a65a1c',ORANGE,CREAM),(k,c)=>{k.lathe([[0,0],[.36,0],[.43,.07],[.43,.66],[.39,.74],[.32,.8],[.32,.86],[0,.86]],c.main,{},22);
  k.lathe([[0,.84],[.36,.84],[.37,.86],[.37,.99],[.34,1.02],[0,1.02]],c.accent,{},22);band(k,.432,.17,.57,c.label,c.accent,22)});
def('jar-tall',pk(RED,YELLOW,WHITE),(k,c)=>{k.lathe([[0,0],[.25,0],[.3,.06],[.3,.9],[.27,.98],[.21,1.04],[.21,1.1],[0,1.1]],c.main,{},20);
  k.lathe([[0,1.08],[.25,1.08],[.25,1.23],[.22,1.26],[0,1.26]],c.accent,{},20);band(k,.302,.25,.75,c.label,c.accent)});
def('bottle-glass',pk('#2c6b34',RED,CREAM),(k,c)=>{k.lathe([[0,0],[.22,0],[.26,.05],[.26,.72],[.22,.86],[.1,1.02],[.085,1.3],[.11,1.32],[.11,1.36],[0,1.36]],c.main,{},20);
  k.lathe([[0,1.33],[.115,1.33],[.115,1.46],[.09,1.48],[0,1.48]],c.accent,{},14);band(k,.262,.2,.62,c.label,c.accent)});
def('bottle-squeeze',pk(RED,WHITE,YELLOW),(k,c)=>{k.at({s:[1,1,.68]},()=>{k.lathe([[0,0],[.25,0],[.31,.08],[.29,.45],[.34,.75],[.3,.94],[.17,1.04],[.15,1.08],[0,1.08]],c.main,{},22);k.lathe([[.301,.24],[.312,.26],[.323,.66],[.317,.68]],c.label,{},22)});
  k.lathe([[0,1.06],[.17,1.06],[.17,1.16],[.13,1.18],[.035,1.4],[0,1.41]],c.accent,{},16);k.disc(.1,.03,c.main,[0,.47,.213],[0,0,1],12)});
def('bottle-drink',pk(SKY,ORANGE,WHITE),(k,c)=>{k.lathe([[0,.02],[.14,0],[.21,.03],[.23,.1],[.23,.28],[.205,.32],[.23,.36],[.23,.8],[.21,.86],[.09,1.06],[.08,1.14],[0,1.14]],c.main,{},18);
  k.cyl(.11,.11,.02,c.accent,{p:[0,1.12,0]},14);k.cyl(.095,.095,.11,c.accent,{p:[0,1.18,0]},14,.02);band(k,.232,.44,.72,c.label,c.accent,18)});
def('jug',pk(WHITE,RED,SKY),(k,c)=>{k.box(.68,.82,.52,.16,c.main,{p:[0,.41,0]},2);k.lathe([[.32,0],[.16,.2],[0,.2]],c.main,{p:[0,.79,0],s:[1,1,.75]},16);
  k.cyl(.1,.11,.12,c.main,{p:[.12,1.03,0]},12);k.cyl(.12,.12,.11,c.accent,{p:[.12,1.12,0]},14,.02);
  k.tube([[-.12,.9,0],[-.3,1.08,0],[-.4,.92,0],[-.33,.76,0]],.055,c.main,{},{n:8,rad:7});panel(k,.5,.34,.262,.36,c.label,c.accent)});
def('carton-gable',pk(WHITE,BLUE,SKY),(k,c)=>{k.box(.5,.82,.5,.03,c.main,{p:[0,.41,0]});k.ext([[-.25,0],[.25,0],[.03,.24],[-.03,.24]],.5,c.main,{p:[0,.8,0]},.012);
  k.box(.07,.1,.5,.01,c.accent,{p:[0,1.07,0]});k.box(.515,.14,.515,.02,c.accent,{p:[0,.07,0]});panel(k,.38,.42,.255,.45,c.label,c.accent);
  k.cyl(.075,.075,.06,c.accent,{p:[.145,.925,0],r:[0,0,-.74]},12,.01)});
def('carton-brick',pk(ORANGE,WHITE,YELLOW),(k,c)=>{k.box(.56,1.04,.38,.04,c.main,{p:[0,.52,0]},2);k.box(.57,.05,.39,.015,tint(c.main,.45),{p:[0,.96,0]});
  k.cyl(.09,.09,.07,c.accent,{p:[.12,1.065,0]},14,.015);panel(k,.42,.5,.192,.5,c.label,c.accent)});
def('milk-bag',pk(WHITE,BLUE,SKY),(k,c)=>{k.at({r:[-.1,0,0]},()=>{const depth=v=>.62*pow(max(0,sin(PI*v)),.45)*(1-.55*v);
  const f=s=>(u,v)=>{const x=(u-.5)*(.86-.16*v-.04*sin(PI*v*2)),b=pow(max(0,sin(PI*u)),.4);return[x,v*.9,s*(depth(v)/2*b+.006)]};
  k.surf(f(1),9,11,c.main);k.surf(f(-1),9,11,c.main,{}, {flip:true});k.box(.9,.06,.03,.008,c.accent,{p:[0,0,0]});k.box(.72,.09,.03,.008,c.accent,{p:[0,.93,0]});
  const band=(u,v)=>{const p=f(1)(.14+u*.72,.24+v*.34);return[p[0],p[1],p[2]+.006]};k.surf(band,8,5,c.label);const p=f(1)(.5,.41);k.disc(.085,.02,c.accent,[0,p[1],p[2]+.014],[0,.2,1],12)})});
const can=(k,c,r,h,seg=22,badge=true)=>{k.lathe([[0,.03],[r*.9,0],[r,.025],[r*1.03,.05],[r,.075],[r,h-.075],[r*1.03,h-.05],[r,h-.012],[r*.93,h],[r*.87,h-.04],[0,h-.04]],GREY,{},seg);
  band(k,r+.004,.09,h-.09,c.main,c.accent,seg,false);const m=h-.18;k.lathe([[r+.018,.09+m*.22],[r+.018,.09+m*.78]],c.label,{},seg);if(badge)k.disc(min(r*.34,m*.3),.03,c.accent,[0,h/2,r+.02],[0,0,1],12)};
def('can-short',pk(DEEP,YELLOW,WHITE),(k,c)=>{can(k,c,.42,.5);k.box(.12,.025,.22,.01,GREY,{p:[0,.475,.13]});k.disc(.08,.022,c.accent,[0,.474,.25],[0,1,0],12)});
def('can-tall',pk(RED,YELLOW,WHITE),(k,c)=>{can(k,c,.31,.84)});
def('can-drink',pk(RED,WHITE,WHITE),(k,c)=>{k.lathe([[0,.05],[.18,0],[.26,.07],[.27,.12],[.27,.84],[.25,.9],[.2,.96],[.2,.99],[.18,.99],[.17,.96],[0,.96]],c.main,{},22);
  k.lathe([[0,.965],[.175,.965]],GREY,{},22);k.lathe([[.21,.96],[.205,.995],[.18,.985]],GREY,{},22);k.box(.08,.02,.15,.008,GREY,{p:[0,.978,.04]});
  k.lathe([[.272,.3],[.278,.42],[.278,.62],[.272,.66]],c.label,{},22);k.disc(.1,.02,c.accent,[0,.48,.276],[0,0,1],14);k.disc(.05,.02,c.main,[0,.48,.287],[0,0,1],10)});
def('tub',pk(WHITE,BLUE,SKY),(k,c)=>{k.lathe([[0,0],[.34,0],[.37,.03],[.46,.66],[.46,.68],[0,.68]],c.main,{},22);k.lathe([[0,.66],[.49,.66],[.5,.68],[.5,.75],[.47,.77],[.42,.77],[.4,.8],[0,.8]],c.accent,{},22);
  k.lathe([[.393,.17],[.437,.48]],c.label,{},22);k.disc(.1,.03,c.accent,[0,.33,.415],[0,-.13,1],12)});
def('tub-wide',pk(CREAM,ORANGE,YELLOW),(k,c)=>{k.slab(rrect(.92,.62,.2),0,.32,c.main,{},.05);k.slab(rrect(1.0,.7,.23),.3,.11,c.accent,{},.025);k.slab(rrect(.72,.44,.16),.4,.035,c.label,{},.01);
  k.disc(.13,.02,c.accent,[0,.44,0],[0,1,0],14);panel(k,.42,.18,.312,.15,c.label,null)});
def('cup',pk(WHITE,PINK,PURPLE),(k,c)=>{k.lathe([[0,0],[.24,0],[.27,.04],[.35,.66],[.39,.68],[.39,.72],[0,.72]],c.main,{},20);k.lathe([[0,.72],[.37,.72],[.37,.745],[0,.745]],c.accent,{},20);
  k.ext([[-.09,0],[.09,0],[.06,.14],[-.06,.14]],.025,c.accent,{p:[.3,.735,.18],r:[-1.3,1.03,0,'YXZ']},0);k.lathe([[.287,.14],[.337,.53]],c.label,{},20);k.disc(.1,.03,c.accent,[0,.34,.314],[0,-.13,1],12)});
def('box-tall',pk(ORANGE,YELLOW,WHITE),(k,c)=>{k.box(.74,1.08,.3,.03,c.main,{p:[0,.54,0]},2);k.box(.6,.24,.02,.008,c.label,{p:[0,.87,.151]});k.box(.34,.05,.02,.008,c.main,{p:[0,.87,.165]});
  k.at({p:[0,.3,.16],r:[H,0,0]},()=>{k.lathe([[0,0],[.14,0],[.25,.05],[.27,.09],[0,.09]],c.label,{s:[1,.5,1]},18)});
  k.disc(.21,.03,c.accent,[0,.38,.155],[0,0,1],16,[1,1,.55]);for(let i=0;i<7;i++)k.ball(.045,c.accent,{p:[-.15+i*.05,.42+.05*sin(i*2.6),.17],s:[1,1,.5]})});
def('box-flat',pk(RED,YELLOW,WHITE),(k,c)=>{k.box(1.0,.17,.9,.035,c.main,{p:[0,.085,0]},2);k.disc(.31,.022,c.accent,[0,.175,.07],[0,1,0],20);
  for(const[x,z]of[[-.13,0],[.12,-.02],[0,.2],[-.08,.14],[.1,.15]])k.disc(.055,.02,c.main,[x,.188,z],[0,1,0],10);k.box(.62,.02,.14,.008,c.label,{p:[0,.175,-.31]});k.box(.6,.07,.02,.008,c.label,{p:[0,.085,.451]})});
def('box-small',pk(PURPLE,DEEP,WHITE),(k,c)=>{k.at({r:[0,.12,0]},()=>{k.box(.98,.62,.42,.025,c.main,{p:[0,.31,0]},2);k.box(.99,.12,.43,.008,c.accent,{p:[0,.09,0]});panel(k,.5,.3,.212,.37,c.label,c.accent,.14);
  k.box(.07,.4,.012,.004,c.label,{p:[-.33,.38,.214]});k.box(.98,.012,.02,.004,shade(c.main,.7),{p:[0,.624,0]});k.box(.2,.012,.1,.004,shade(c.main,.7),{p:[0,.624,.16]})})});
def('bag-pillow',pk(YELLOW,RED,WHITE),(k,c)=>{pillow(k,.76,1.0,.4,c.main,{p:[0,.075,0]},{crimpColor:c.accent});k.disc(.19,.03,c.label,[0,.68,.19],[0,.12,1],18,[1.25,1,.8]);
  for(const[x,y,a]of[[-.14,.3,.5],[.11,.36,-.4],[.02,.22,.1]])k.disc(.13,.022,c.accent,[x,y+.05,.215+a*.008],[0,-.15,1],10,[1,1,.7])});
def('bag-paper',pk(TAN,ORANGE,WHITE),(k,c)=>{k.box(.68,.8,.44,.05,c.main,{p:[0,.4,0]},2);k.ext([[-.33,0],[.33,0],[.33,.16],[-.33,.16]],.2,c.main,{p:[0,.78,-.01]},.02);
  k.box(.7,.1,.26,.03,shade(c.main,.82),{p:[0,.94,0],r:[.12,0,0]});panel(k,.48,.42,.222,.4,c.label,c.accent)});
def('bag-sack',pk('#ecd9a8',RED,WHITE),(k,c)=>{k.lathe([[0,0],[.36,0],[.46,.08],[.48,.3],[.42,.62],[.22,.8],[.13,.86],[.19,.98],[.22,1.02],[.12,.99],[0,.98]],c.main,{s:[1,1,.66]},22);
  k.torus(.145,.035,6,18,c.accent,{p:[0,.855,0],r:[H,0,0],s:[1,.66,1]});k.disc(.2,.04,c.label,[0,.34,.305],[0,0,1],18);k.disc(.085,.035,c.accent,[0,.34,.33],[0,0,1],12)});
def('pouch',pk(DGREEN,YELLOW,CREAM),(k,c)=>{const f=s=>(u,v)=>{const b=pow(max(0,sin(PI*u)),.5)*pow(max(0,1-v),.55);return[(u-.5)*.72*(1-.04*sin(PI*v)),v*.98,s*(.19*b+.008)]};
  k.surf(f(1),8,8,c.main);k.surf(f(-1),8,8,c.main,{}, {flip:true});k.slab(oval(.34,.18,14),0,.035,c.main,{},.012);
  k.box(.73,.11,.035,.01,c.main,{p:[0,1.0,0]});k.box(.7,.028,.06,.008,c.accent,{p:[0,.93,0]});
  k.at({p:[0,.41,.182],r:[-.17,0,0]},()=>{k.disc(.19,.022,c.label,[0,0,0],[0,0,1],18);k.disc(.085,.02,c.accent,[0,0,.014],[0,0,1],12)})});
def('tray-film',pk('#e9ecff',MEAT,YELLOW),(k,c)=>{k.slab(rrect(1.0,.72,.13),0,.1,c.main,{},.035);
  for(const s of[-1,1]){k.box(.07,.09,.7,.025,c.main,{p:[s*.47,.13,0]});k.box(.95,.09,.07,.025,c.main,{p:[0,.13,s*.33]})}
  for(const[x,z,a]of[[-.24,-.04,.25],[.03,.01,-.1],[.27,-.03,.3]]){k.ball(.14,c.accent,{p:[x,.14,z],s:[1,.72,1.85],r:[0,a,0]},2);k.tube([[x-.04,.235,z-.14],[x+.02,.245,z+.02],[x,.23,z+.15]],.012,tint(c.accent,.55),{}, {n:5,rad:4})}
  k.box(.3,.025,.22,.008,c.label,{p:[.25,.245,.2],r:[0,-.12,0]});for(let i=0;i<3;i++)k.box(.18,.012,.02,.004,NAVY,{p:[.25,.262,.15+i*.05],r:[0,-.12,0]})});
def('egg-carton',pk('#9aa0d8',CREAM,YELLOW),(k,c)=>{k.box(1.02,.18,.68,.07,c.main,{p:[0,.09,0]},2);for(const x of[-.32,0,.32])for(const z of[-.16,.17]){k.ball(.13,c.accent,{p:[x,.23,z],s:[1,1.22,1]},2)}
  k.box(1.02,.06,.66,.02,c.main,{p:[0,.47,-.55],r:[1.25,0,0]});k.box(.6,.3,.02,.008,c.label,{p:[0,.48,-.512],r:[-.32,0,0]});k.box(.3,.09,.02,.006,c.label,{p:[0,.09,.343]})});
def('wrapper-bar',pk(DEEP,ORANGE,YELLOW),(k,c)=>{k.at({p:[0,.14,0],r:[.14,.4,0]},()=>{
  const skin=(u0,u1,g=1)=>(u,v)=>{const x=u0+(u1-u0)*u,a=v*TAU,e=pow(max(0,sin(PI*(.04+x*.92))),.3),sy=sin(a),cz=cos(a);return[(x-.5)*.9,Math.sign(sy)*pow(abs(sy),.6)*(.018+.135*e)*g,Math.sign(cz)*pow(abs(cz),.6)*.22*g]};
  k.surf(skin(0,1),12,16,c.main,{}, {flip:true});k.surf(skin(.14,.26,1.015),3,16,c.accent,{}, {flip:true});
  for(const s of[-1,1]){const pts=[[0,-.222],[.14,-.23],[.11,-.153],[.14,-.077],[.11,0],[.14,.077],[.11,.153],[.14,.23],[0,.222]].map(([x,z])=>[s*(x+.44),z]);k.slab(s>0?pts:pts.reverse(),-.02,.04,c.accent,{},0)}
  k.box(.42,.02,.24,.008,c.label,{p:[.07,.152,0]});k.box(.36,.09,.02,.008,c.label,{p:[.07,0,.218]})})});
def('chocolate-bar',pk('#6a3212',RED,WHITE),(k,c)=>{k.at({r:[0,.45,0]},()=>{k.box(.62,.09,1.0,.015,c.main,{p:[0,.045,0]});for(const x of[-.155,.155])for(let i=0;i<4;i++)k.box(.27,.06,.21,.025,c.main,{p:[x,.105,-.37+i*.243]});
  k.box(.66,.17,.52,.02,c.accent,{p:[0,.075,.26]});k.box(.67,.175,.07,.008,GREY,{p:[0,.076,-.02]});k.box(.46,.016,.24,.005,c.label,{p:[0,.163,.28]})})});
def('tin',pk(SKY,RED,CREAM),(k,c)=>{k.slab(rrect(1.0,.66,.3,4),0,.2,GREY,{},.035);k.slab(rrect(1.02,.68,.31,4),.03,.13,c.main,{},0);k.slab(rrect(.8,.48,.22,4),.195,.03,c.label,{},.008);
  k.at({p:[-.02,.235,.02]},()=>{k.ball(.13,c.accent,{s:[1.6,.16,.75]},2);k.slab([[.16,0],[.3,-.09],[.3,.09]],-.012,.025,c.accent,{},0);k.disc(.022,.02,c.label,[-.12,.016,-.02])});
  k.torus(.085,.022,6,16,GREY,{p:[.4,.245,0],r:[H,0,0]})});
def('shaker',pk('#c25a1e',RED,CREAM),(k,c)=>{k.lathe([[0,0],[.24,0],[.28,.04],[.28,.78],[.25,.82],[0,.82]],c.main,{},20);k.lathe([[0,.8],[.29,.8],[.29,.98],[.25,1.03],[0,1.05]],c.accent,{},20);
  for(const[x,z]of[[0,0],[.11,0],[-.11,0],[0,.11],[0,-.11],[.08,.08],[-.08,-.08],[.08,-.08],[-.08,.08]])k.disc(.027,.012,NAVY,[x,1.047-(x*x+z*z)*.45,z],[x,.9,z],7);band(k,.282,.2,.62,c.label,c.accent)});
def('tube',pk(RED,WHITE,YELLOW),(k,c)=>{k.at({p:[0,.22,0],r:[0,.6,0]},()=>{const f=(u,v)=>{const a=u*TAU,s=min(1,v*1.5),ry=.02+.17*s,rz=.29-.1*s;return[-.5+v*.92,sin(a)*ry,cos(a)*rz]};
  k.surf(f,18,8,c.main,{}, {flip:true});k.box(.07,.05,.6,.012,c.main,{p:[-.52,0,0]});k.cyl(.19,.19,.03,c.main,{p:[.43,0,0],r:[0,0,H]},18);
  k.cyl(.075,.075,.09,GREY,{p:[.48,0,0],r:[0,0,H]},12);k.cyl(.105,.105,.14,c.accent,{p:[.58,0,0],r:[0,0,H]},12,.02);
  k.surf((u,v)=>{const a=.25+u*2.64,x=.34+v*.34;const g=f(a/TAU,x);return[g[0],g[1]*1.035,g[2]*1.035]},10,5,c.label,{}, {flip:true})})});
def('multipack',pk(RED,WHITE,YELLOW),(k,c)=>{k.at({r:[0,.12,0]},()=>{for(const x of[-.33,0,.33])for(const z of[-.17,.17]){k.lathe([[0,0],[.13,0],[.155,.03],[.155,.52],[.115,.59],[.115,.61],[0,.6]],c.main,{p:[x,0,z]},12);k.lathe([[0,.605],[.1,.605]],GREY,{p:[x,0,z]},10);k.box(.05,.015,.08,.005,GREY,{p:[x,.615,z+.02]})}
  k.box(1.02,.28,.7,.03,c.label,{p:[0,.24,0]});for(const x of[-.3,0,.3])k.disc(.085,.022,c.accent===WHITE?c.main:c.accent,[x,.24,.355],[0,0,1],12)})});

/* ================= fruit ================= */
group='fruit';
const main=m=>({main:m});
def('apple',{main:RED,accent:GREEN},(k,c)=>{k.lathe([[0,.07],[.14,0],[.3,.04],[.43,.2],[.48,.45],[.45,.64],[.34,.77],[.18,.8],[.07,.76],[0,.73]],c.main,{},22);stem(k,[0,.72,0],[.05,.98,0],.03);flatLeaf(k,[.05,.86,0],1.9,.32,c.accent)});
def('pear',{main:'#c9cf3a',accent:GREEN},(k,c)=>{k.lathe([[0,.03],[.16,0],[.31,.06],[.4,.24],[.38,.43],[.27,.6],[.19,.75],[.17,.9],[.11,.99],[0,1.01]],c.main,{},22);stem(k,[0,.98,0],[.09,1.2,0],.028);flatLeaf(k,[.07,1.1,0],1.8,.3,c.accent)});
const bananaTube=(k,c,o)=>k.at(o,()=>{const pts=[[-.46,.3,0],[-.3,.12,0],[0,.04,0],[.3,.12,0],[.45,.34,0]];k.tube(pts,u=>.035+.082*pow(sin(PI*min(.93,max(.07,u))),.6),c.main,{}, {n:10,rad:8,cap:.5});k.ball(.045,BROWN,{p:[-.475,.318,0]});k.rod([.44,.33,0],[.5,.43,0],.04,shade(c.main,.72),7,.03)});
def('banana',{main:YELLOW},(k,c)=>{bananaTube(k,c,{p:[0,.14,.2],r:[-.3,.12,0]});bananaTube(k,c,{p:[0,.12,0],r:[0,0,0]});bananaTube(k,c,{p:[0,.14,-.2],r:[.3,-.12,0]});k.ball(.085,shade(c.main,.68),{p:[.5,.43,0],s:[1,1,1.5]})});
const dimples=(k,color,r,cy,n=14)=>{for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,a=i*2.39996,q=sqrt(1-y*y),d=[cos(a)*q,y*.9,sin(a)*q];k.disc(.018,.012,color,[d[0]*r,cy+y*r*.94,d[2]*r],d,5)}};
def('orange',{main:'#ff8c14',accent:DGREEN},(k,c)=>{k.sph(.45,22,16,c.main,{p:[0,.43,0],s:[1,.95,1]});dimples(k,shade(c.main,.82),.45,.43,12);for(let i=0;i<5;i++){const a=i*TAU/5;k.ball(.045,c.accent,{p:[cos(a)*.05,.862,sin(a)*.05],s:[1.4,.5,.7],r:[0,-a,0]})}flatLeaf(k,[.03,.86,0],1.6,.34,GREEN)});
def('lemon',{main:'#ffe02b',accent:GREEN},(k,c)=>{k.at({p:[0,.33,0],r:[0,.45,0]},()=>{k.lathe([[0,-.53],[.07,-.5],[.11,-.43],[.25,-.33],[.33,-.12],[.33,.12],[.25,.33],[.11,.43],[.07,.5],[0,.53]],c.main,{r:[0,0,H]},20)});flatLeaf(k,[-.3,.55,-.2],-1.1,.34,c.accent)});
def('grapes',{main:'#7b3fc4',accent:GREEN},(k,c)=>{const rows=[[0,.13,1],[-.09,.3,0],[.1,.29,0],[-.18,.47,0],[.02,.47,0],[.2,.46,0],[-.27,.64,0],[-.08,.65,0],[.11,.65,0],[.28,.63,0],[-.19,.79,0],[0,.8,0],[.19,.78,0]];
  rows.forEach(([x,y],i)=>k.ball(.12,i%3?c.main:tint(c.main,.16),{p:[x,y,(i%2?.04:-.02)+(y>.4?.05:0)]},1));for(const[x,y]of[[-.1,.5],[.12,.62],[0,.34]])k.ball(.115,c.main,{p:[x,y,.15]},1);
  stem(k,[0,.82,0],[.04,1.05,-.02],.035);flatLeaf(k,[.03,.93,0],1.7,.38,c.accent);flatLeaf(k,[0,.93,0],-1.8,.3,c.accent)});
def('strawberry',{main:RED,accent:GREEN},(k,c)=>{const prof=[[0,0],[.13,.05],[.29,.25],[.4,.48],[.42,.65],[.34,.79],[.18,.84],[0,.82]];k.lathe(prof,c.main,{},22);
  const rAt=y=>{for(let i=1;i<prof.length;i++)if(y<=prof[i][1]){const[a,b]=[prof[i-1],prof[i]];return a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])}return .2};
  [[.2,5,.3],[.34,7,0],[.48,8,.4],[.63,9,0],[.75,8,.4]].forEach(([y,n,o])=>{for(let i=0;i<n;i++){const a=TAU*(i+o)/n,r=rAt(y)+.002;k.gem(.028,YELLOW,{p:[sin(a)*r,y,cos(a)*r],s:[1,1.4,1]})}});
  for(let i=0;i<7;i++){k.at({p:[0,.83,0],r:[0,i*TAU/7,0]},()=>leaf(k,c.accent,.3,.15,{r:[1.38,0,0]},{cup:-.02,bend:-.07,nu:2,nv:3}))}stem(k,[0,.82,0],[.05,.99,0],.035,c.accent)});
def('berries',{main:'#3f4fb8',accent:GREEN},(k,c)=>{const at=[[-.25,.17,.1],[.11,.17,.22],[.31,.17,-.08],[-.04,.17,-.19],[-.1,.41,.05],[.16,.4,.0],[.01,.6,.03],[-.37,.15,-.2]];
  at.forEach(([x,y,z],i)=>{k.ball(.175,i%3===1?tint(c.main,.15):c.main,{p:[x,y,z]},1);const d=V(x*.6+(rnd(i)-.5)*.3,.75,z*.6+.55).normalize(),p=V(x,y,z).addScaledVector(d,.17);k.disc(.05,.02,shade(c.main,.5),p.toArray(),d.toArray(),5)});flatLeaf(k,[-.12,.55,-.1],-1.2,.36,c.accent)});
def('cherry',{main:'#d81b3c',accent:GREEN},(k,c)=>{k.sph(.25,18,12,c.main,{p:[-.27,.25,.08],s:[1,.95,1]});k.sph(.25,18,12,c.main,{p:[.28,.25,-.05],s:[1,.95,1]});
  for(const[x,z]of[[-.27,.08],[.28,-.05]])k.disc(.035,.014,shade(c.main,.55),[x,.486,z]);k.tube([[-.27,.47,.08],[-.18,.75,.04],[.03,.98,0]],.024,DGREEN,{}, {n:6,rad:5});k.tube([[.28,.47,-.05],[.21,.76,-.02],[.03,.98,0]],.024,DGREEN,{}, {n:6,rad:5});flatLeaf(k,[.03,.97,0],1.7,.36,c.accent)});
def('peach',{main:'#ffa55e',accent:'#f4685a'},(k,c)=>{for(const s of[-1,1])k.sph(.4,18,14,c.main,{p:[s*.095,.41,0],s:[.96,1,1.02]});
  k.surf((u,v)=>{const t=.02+v*1.3,a=.66+(u-.5)*1.5*sin(PI*(.06+v*.9));return[.095+sin(a)*cos(t)*.388,.41+sin(t)*.404,cos(a)*cos(t)*.412]},9,9,c.accent,{});
  k.tube([[0,.78,.06],[0,.66,.29],[0,.4,.38],[0,.14,.27]],u=>.014*sin(PI*(.1+u*.8)),shade(c.main,.8),{}, {n:6,rad:4});stem(k,[0,.74,0],[.03,.92,0],.03);flatLeaf(k,[.02,.83,0],1.5,.36,GREEN)});
def('plum',{main:'#6b2d8f',accent:GREEN},(k,c)=>{for(const s of[-1,1])k.sph(.34,18,14,c.main,{p:[s*.055,.46,0],s:[.95,1.28,1]});stem(k,[0,.86,0],[.08,1.08,0],.028);flatLeaf(k,[.06,.99,0],1.8,.32,c.accent)});
def('mango',{main:'#ffb01f',accent:'#ef4438'},(k,c)=>{k.at({p:[0,.37,0],r:[0,.2,-.38]},()=>{const shape=(u,v)=>{const a=u*TAU,t=(v-.5)*PI,q=cos(t),y=sin(t);return[(sin(a)*q)*.5+.07*y*y-.035,y*.37+.055*sin(a)*q,cos(a)*q*.32]};
  k.surf(shape,22,6,c.main);k.surf((u,v)=>shape(u,.6+v*.4),22,6,c.accent,{s:1.012});stem(k,[-.44,.06,0],[-.53,.2,0],.028)});flatLeaf(k,[-.34,.7,0],-1.5,.34,GREEN)});
def('pineapple',{main:'#f4a81d',accent:'#2f8f3a'},(k,c)=>{k.lathe([[0,0],[.21,0],[.3,.09],[.33,.34],[.3,.6],[.21,.73],[0,.75]],c.main,{},18);
  for(let j=0;j<4;j++){const y=.14+j*.155,r=[.313,.333,.32,.288][j];for(let i=0;i<10;i++){const a=TAU*(i+(j%2)*.5)/10;k.gem(.062,shade(c.main,.72),{p:[sin(a)*r,y,cos(a)*r],s:[1,1,.45],r:[0,a,0]})}}
  for(let i=0;i<12;i++){const inner=i>7,a=i*(inner?1.55:TAU/8)+.3;k.at({p:[0,.72,0],r:[0,a,0]},()=>leaf(k,c.accent,inner?.52:.38,.13,{r:[inner?.2:.72,0,0]},{cup:-.02,bend:.06,nu:2,nv:3}))}});
/* half-moon slice standing on its rind */
const slice=(k,rind,flesh,pale,seeds)=>{const arc=(r,y)=>{const pts=[];for(let i=0;i<=16;i++){const a=PI+PI*i/16;pts.push([cos(a)*r,y+sin(a)*r])}return pts};
  k.ext(arc(.56,.56),.26,rind,{},.02);k.ext(arc(.505,.565),.27,pale,{},0);k.ext(arc(.45,.57),.285,flesh,{},.012);if(seeds)for(const[x,y]of[[-.25,.43],[-.06,.34],[.14,.3],[.27,.44],[-.13,.22],[.08,.17]])k.ball(.028,seeds,{p:[x,y,.146],s:[1,1.5,.5],r:[0,0,x]},0)};
def('watermelon',{main:'#f2364a',accent:DGREEN},(k,c)=>{k.sph(.42,22,14,c.accent,{p:[-.3,.38,-.34],s:[1.18,.92,.92]});for(let i=0;i<3;i++)k.torus(.393,.02,4,18,LGREEN,{p:[-.48+i*.19,.38,-.34],r:[0,H,0],s:[1,[.93,1.01,.99][i],1]});
  k.at({p:[.14,0,.16],r:[0,.25,0]},()=>slice(k,c.accent,c.main,'#e9f7b0',NAVY))});
def('melon',{main:'#d9c98a',accent:'#ff9a3c'},(k,c)=>{k.at({p:[-.2,.4,-.25]},()=>{k.sph(.4,20,12,c.main);for(const r of[[0,0,0],[H,0,0],[0,H,0],[.8,.8,0]])k.torus(.398,.012,3,16,CREAM,{r})});
  k.at({p:[.14,0,.18],r:[0,.25,0],s:.84},()=>{slice(k,c.main,c.accent,CREAM,null);for(let i=0;i<5;i++)k.ball(.032,CREAM,{p:[-.14+i*.07,.5-.02*(i%2),.14],s:[1,1.5,.6]},0)})});
def('kiwi',{main:'#8ec63f',accent:'#8a5a2b'},(k,c)=>{k.sph(.3,18,12,c.accent,{p:[-.27,.31,-.22],s:[.95,1.05,.95]});
  k.at({p:[.18,.33,.12],r:[-.3,.2,0]},()=>{k.lathe([[0,-.2],[.19,-.16],[.3,-.05],[.33,.06],[0,.06]],c.accent,{r:[H,0,0]},20);k.disc(.3,.025,c.main,[0,0,.068],[0,0,1],20);k.disc(.1,.02,CREAM,[0,0,.082],[0,0,1],12,[1,1,1.25]);
    for(let i=0;i<12;i++){const a=TAU*i/12;k.ball(.022,NAVY,{p:[cos(a)*.16,sin(a)*.16,.083],s:[1,1,.5]},0)}})});
def('avocado',{main:'#2e5c22',accent:'#d5e26a'},(k,c)=>{const out=(s,y)=>[[0,-.5],[.2,-.47],[.33,-.33],[.36,-.14],[.28,.07],[.19,.27],[.15,.42],[.07,.5],[-.07,.5],[-.15,.42],[-.19,.27],[-.28,.07],[-.36,-.14],[-.33,-.33],[-.2,-.47]].map(([x,v])=>[x*s,v*s+y]);
  k.at({p:[0,.5,0],r:[-.28,0,0]},()=>{k.ext(out(1,0),.3,c.main,{},.11,2);k.ext(out(.86,0),.04,c.accent,{p:[0,0,.147]},0);k.ball(.17,'#8a4a1d',{p:[0,-.18,.15],s:[1,1.08,.75]},2)})});
def('coconut',{main:'#7a4520',accent:WHITE},(k,c)=>{k.sph(.38,18,12,c.main,{p:[-.3,.37,-.24]});for(const[x,y,z]of[[-.38,.62,.02],[-.21,.63,0],[-.3,.5,.1]])k.disc(.04,.02,shade(c.main,.45),[x,y,z],[x+.3,y-.37,z+.24],7);
  k.at({p:[.2,.3,.16],r:[.5,0,-.12]},()=>{k.lathe([[0,-.3],[.2,-.26],[.34,-.14],[.39,0],[.37,.02],[.34,0]],c.main,{},22);k.lathe([[.34,0],[.34,.025],[.27,.025],[.25,0],[.19,-.13],[0,-.19]],c.accent,{},22)})});

/* ================= vegetables ================= */
group='vegetables';
const calyx=(k,color,y,len=.2,n=5,droop=1.45)=>{for(let i=0;i<n;i++)k.at({p:[0,y,0],r:[0,i*TAU/n+.3,0]},()=>leaf(k,color,len,len*.42,{r:[droop,0,0]},{cup:-.01,bend:-.02,nu:2,nv:3}))};
def('tomato',{main:'#ee2f24',accent:DGREEN},(k,c)=>{k.sph(.46,22,16,c.main,{p:[0,.37,0],s:[1,.82,1]});calyx(k,c.accent,.755,.27,6,1.5);stem(k,[0,.73,0],[.04,.9,0],.035,c.accent)});
def('cucumber',{main:'#2f8f3a',accent:'#cdec9a'},(k,c)=>{k.at({r:[0,.4,0]},()=>{const pts=[[-.55,.17,-.06],[-.2,.17,0],[.15,.17,0],[.42,.17,-.04]];k.tube(pts,u=>.165*(u<.08?.82+u*2.25:1),c.main,{}, {n:8,rad:14,cap:.55});
  for(let i=0;i<9;i++)k.ball(.022,LGREEN,{p:[-.45+i*.1,.3+.02*(i%2),.1-.04*(i%3)],s:[1.6,.7,1]},0);
  for(const[x,z,t]of[[.62,.14,.3],[.5,.36,0]])k.at({p:[x,.05+t*.3,z],r:[t,0,t*.4]},()=>{k.cyl(.165,.165,.07,c.main,{},16);k.cyl(.14,.14,.075,c.accent,{},16);for(let i=0;i<6;i++){const a=i*TAU/6;k.disc(.018,.012,'#eaf7c4',[cos(a)*.065,.039,sin(a)*.065],[0,1,0],5)}})})});
const carrot=(k,c,o)=>k.at(o,()=>{k.tube([[-.5,.02,0],[-.2,.03,0],[.1,.04,0],[.34,.04,0]],u=>.022+.115*pow(u,.75),c.main,{}, {n:8,rad:10,cap:.5});
  for(let i=0;i<3;i++){const x=-.25+i*.2;k.put(new T.TorusGeometry(.022+.115*pow((x+.5)/.84,.75),.008,3,10,2.2),shade(c.main,.78),{p:[x,.035,0],r:[-.2,H,.1]})}
  for(const[a,b]of[[-.35,0],[.2,.25],[.0,-.3]])k.at({p:[.38,.06,0],r:[a,b*.4,-H+.35+b]},()=>{k.rod([0,0,0],[0,.14,0],.018,DGREEN,5);leaf(k,c.accent,.3,.13,{p:[0,.1,0]},{cup:.02,ruffle:.02,nu:2,nv:4})})});
def('carrot',{main:'#ff7a14',accent:'#35a043'},(k,c)=>{carrot(k,c,{p:[0,.13,.13],r:[0,.35,.04]});carrot(k,c,{p:[-.05,.13,-.14],r:[0,.56,.04]})});
const lump=(k,color,o,sx,sy,sz,seed,wob=.1)=>{const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const m=1+wob*(sin(v.x*3.1+seed)*sin(v.y*2.7+seed*2)+sin(v.z*3.7+seed*3)*.6);v.multiplyScalar(m);p.setXYZ(i,v.x*sx,v.y*sy,v.z*sz)}k.put(smooth(g),color,o)};
def('potato',{main:'#d3a45c'},(k,c)=>{lump(k,c.main,{p:[-.14,.25,0],r:[0,.3,.08]},.42,.25,.28,1.3);lump(k,c.main,{p:[.3,.2,.22],r:[0,-.7,0]},.27,.2,.21,4.2);
  for(const[x,y,z]of[[-.3,.4,.2],[.02,.46,.13],[-.05,.3,.29],[-.4,.28,.22],[.35,.36,.31],[.25,.24,.43]])k.ball(.022,shade(c.main,.6),{p:[x,y,z],s:[1.6,.7,.7]},0)});
def('sweet-potato',{main:'#b4472c'},(k,c)=>{const t=(o,r)=>k.at(o,()=>{const pts=[[-.55,.0,0],[-.22,.02,.02],[.12,0,-.02],[.45,.04,.02]];k.tube(pts,u=>r*(.12+.88*pow(sin(PI*(.04+u*.92)),.7)),c.main,{}, {n:9,rad:11,cap:.9});for(let i=0;i<4;i++)k.box(.012,.012,.08,.003,shade(c.main,.65),{p:[-.25+i*.15,r*.92,(i%2?.04:-.03)],r:[0,.3,0]})});
  t({p:[-.05,.2,-.14],r:[0,.45,0]},.21);t({p:[.1,.16,.2],r:[0,.15,0]},.16)});
def('onion',{main:'#d99a3d',accent:'#f4d79a'},(k,c)=>{k.lathe([[0,0],[.18,.01],[.37,.12],[.45,.31],[.42,.5],[.27,.66],[.11,.75],[.06,.86],[.035,.96],[0,.97]],c.main,{},22);
  for(let i=0;i<8;i++){const a=i*TAU/8+.2,pt=(r,y)=>[sin(a)*r,y,cos(a)*r];k.tube([pt(.2,.03),pt(.452,.31),pt(.275,.66),pt(.06,.84)],.008,c.accent,{}, {n:7,rad:4})}
  for(let i=0;i<6;i++){const a=i*TAU/6;k.rod([sin(a)*.07,.02,cos(a)*.07],[sin(a)*.17,-.06,cos(a)*.17],.012,CREAM,4)}stem(k,[0,.93,0],[.08,1.04,0],.022,'#a8742c')});
def('garlic',{main:'#fbf3e2',accent:'#c9a0c8'},(k,c)=>{const prof=[[0,0],[.22,.02],[.34,.12],[.37,.27],[.3,.44],[.16,.55],[.075,.66],[.05,.86],[0,.87]];
  k.surf((u,v)=>{const a=u*TAU,i=min(prof.length-2,Math.floor(v*(prof.length-1))),f=v*(prof.length-1)-i,lobe=1+.2*(sqrt(abs(sin(a*3.5)))-.62)*sin(PI*min(1,v*1.25)),r=(prof[i][0]+(prof[i+1][0]-prof[i][0])*f)*lobe;return[sin(a)*r,prof[i][1]+(prof[i+1][1]-prof[i][1])*f,cos(a)*r]},28,8,c.main,{});
  for(let i=0;i<7;i++){const a=i*TAU/7,pt=(r,y)=>[sin(a)*r,y,cos(a)*r];k.tube([pt(.2,.04),pt(.335,.27),pt(.165,.53),pt(.066,.68)],.009,c.accent,{}, {n:5,rad:3})}
  for(let i=0;i<5;i++){const a=i*TAU/5;k.rod([sin(a)*.06,.04,cos(a)*.06],[sin(a)*.15,-.03,cos(a)*.15],.011,'#c9a46a',4)}});
def('pepper',{main:'#e9262c',accent:'#2f8f3a'},(k,c)=>{for(let i=0;i<4;i++){const a=i*H+.35;k.sph(.29,14,12,i%2?c.main:shade(c.main,.93),{p:[sin(a)*.15,.43,cos(a)*.15],s:[.95,1.42,.95]})}
  k.cyl(.11,.15,.07,c.accent,{p:[0,.82,0]},10,.02);k.tube([[0,.83,0],[.02,.95,0],[.11,1.03,0]],.05,c.accent,{}, {n:4,rad:7})});
def('chili',{main:'#e01f26',accent:'#2f8f3a'},(k,c)=>{const one=o=>k.at(o,()=>{k.tube([[-.52,.02,.14],[-.28,0,-.02],[.04,.02,-.05],[.34,.05,.02]],u=>.012+.108*pow(u,.55),c.main,{}, {n:12,rad:9,cap:.6});k.ball(.115,c.accent,{p:[.38,.055,.028],s:[.62,1,1]},1);k.tube([[.4,.06,.03],[.5,.11,.04],[.53,.22,.02]],.03,c.accent,{}, {n:5,rad:6})});
  one({p:[0,.13,.12],r:[0,.3,0]});one({p:[.04,.13,-.2],r:[0,.62,0],s:.86})});
const floret=(k,color,p,r)=>{k.rock(r*1.04,color,{p});for(let i=0;i<4;i++){const a=i*H+p[0]*9;k.rock(r*.6,color,{p:[p[0]+cos(a)*r*.68,p[1]+r*.45,p[2]+sin(a)*r*.68],r:[a,a,0]})}k.rock(r*.65,color,{p:[p[0],p[1]+r*.76,p[2]]})};
def('broccoli',{main:'#2d8a34',accent:'#a9d46a'},(k,c)=>{k.lathe([[0,0],[.15,0],[.16,.1],[.13,.34],[.19,.52],[0,.55]],c.accent,{},12);for(const s of[-1,1])k.rod([0,.24,0],[s*.24,.58,0],.075,c.accent,8,.055);k.rod([0,.24,0],[0,.55,.2],.07,c.accent,8,.05);
  for(const p of[[0,.83,0],[-.31,.65,.03],[.31,.65,.0],[0,.63,.28],[-.02,.65,-.27]])floret(k,c.main,p,.2)});
def('cauliflower',{main:'#fff4d6',accent:'#4aa03c'},(k,c)=>{for(const p of[[0,.52,0],[-.24,.41,.08],[.24,.41,.06],[0,.4,.26],[.02,.41,-.24]])floret(k,c.main,p,.2);k.ball(.2,c.accent,{p:[0,.17,0],s:[1.2,.8,1.2]});
  for(let i=0;i<7;i++)k.at({p:[0,.07,0],r:[0,i*TAU/7,0]},()=>leaf(k,i%2?c.accent:tint(c.accent,.14),.66,.42,{r:[.82,0,0]},{cup:-.12,bend:-.26,ruffle:.02,nu:3,nv:5}))});
/* leaf wrapped around a sphere */
const wrap=(k,color,cy,r,a0,span,t0,t1,nu=7,nv=6)=>k.surf((u,v)=>{const t=t0+(t1-t0)*v,w=span*sqrt(max(0,1-pow(v*.92,3))),a=a0+(u-.5)*w,rr=r*(1+.015*sin(u*14+v*9));return[sin(a)*cos(t)*rr,cy+sin(t)*rr,cos(a)*cos(t)*rr]},nu,nv,color,{}, {both:true});
def('cabbage',{main:'#8cc653',accent:'#d2ec9e'},(k,c)=>{k.sph(.39,18,13,c.accent,{p:[0,.43,0]});for(let i=0;i<4;i++)wrap(k,i%2?c.main:tint(c.main,.16),.43,.42+i*.007,i*TAU/4+.45,1.75,-1.4,.5+(i%2)*.22,7,6);
  for(let i=0;i<4;i++){const a=i*TAU/4+.45,pt=(t,da=0)=>[sin(a+da)*cos(t)*.455,.43+sin(t)*.455,cos(a+da)*cos(t)*.455];k.tube([pt(-1.1),pt(-.5),pt(0),pt(.42)],u=>.024*(1-u*.8),'#eef7d0',{}, {n:6,rad:4});for(const d of[-.4,.4])k.tube([pt(-.55),pt(-.2,d*.6),pt(.15,d)],u=>.012*(1-u*.8),'#eef7d0',{}, {n:4,rad:3})}
  for(let i=0;i<3;i++)k.at({p:[0,.06,0],r:[0,i*TAU/3+1.0,0]},()=>leaf(k,shade(c.main,.82),.56,.56,{r:[1.05,0,0]},{cup:-.1,bend:-.34,ruffle:.035,nu:5,nv:5}))});
def('lettuce',{main:'#7cc636',accent:'#c8ea7e'},(k,c)=>{const ring=(n,len,wid,tilt,y,color,off,ruf)=>{for(let i=0;i<n;i++)k.at({p:[0,y,0],r:[0,i*TAU/n+off,0]},()=>leaf(k,color,len,wid,{r:[tilt,0,0]},{cup:-.11,bend:-.12,ruffle:ruf,nu:4,nv:6,seed:i}))};
  ring(5,.56,.55,1.0,.08,c.main,0,.05);ring(4,.52,.46,.55,.1,tint(c.main,.2),.7,.045);ring(3,.44,.32,.18,.14,c.accent,.2,.035);k.ball(.17,c.accent,{p:[0,.2,0],s:[1,.9,1]})});
def('leafy-bunch',{main:'#1f7a34',accent:'#b7e27a'},(k,c)=>{const set=[[-.6,0,.62],[0,0,.72],[.6,0,.62],[-.3,.22,.7],[.32,.22,.68],[0,-.2,.74],[-.82,-.1,.5],[.82,-.1,.5]];
  set.forEach(([rz,rx,len],i)=>k.at({p:[rz*.08,.22,rx*.2],r:[rx,0,-rz]},()=>{k.tube([[0,-.2,0],[0,.02,0],[0,.22,0]],.022,c.accent,{}, {n:2,rad:4});leaf(k,i%2?c.main:tint(c.main,.14),len*.82,.3,{p:[0,.16,0]},{cup:.05,ruffle:.028,nu:4,nv:6,seed:i});k.tube([[0,.14,.02],[0,.4,.014],[0,.16+len*.6,.014]],.011,c.accent,{}, {n:2,rad:4})}));
  k.cyl(.13,.13,.09,WHITE,{p:[0,.14,0],s:[1.2,1,1]},14,.02)});
def('celery',{main:'#a9d65c',accent:'#3f9a3a'},(k,c)=>{const set=[[-.2,.05,-.14],[0,0,-.18],[.2,-.05,-.12],[-.12,.05,.08],[.12,-.05,.1]];set.forEach(([x,rz,z],i)=>{const top=.66+(i%3)*.05;
  k.tube([[x*.5,.06,z*.5],[x*.9,.34,z*.9],[x*1.35,top,z*1.25]],u=>.088-.04*u,i%2?c.main:tint(c.main,.18),{}, {n:5,rad:8,cap:.3});
  for(const[dx,len,w]of[[0,.3,.22],[-.07,.2,.16],[.07,.2,.16]])k.at({p:[x*1.35,top-.03,z*1.25],r:[z*1.2,0,-x*1.2-dx*7]},()=>leaf(k,c.accent,len,w,{},{cup:.03,ruffle:.035,nu:3,nv:4,seed:i}))})});
def('corn',{main:'#ffd21f',accent:'#6cb33a'},(k,c)=>{k.at({p:[0,.5,0],r:[0,0,-.3]},()=>{k.lathe([[0,-.45],[.14,-.42],[.21,-.24],[.215,.06],[.18,.3],[.11,.46],[0,.5]],shade(c.main,.82),{},14);
  for(let j=0;j<8;j++){const y=-.28+j*.1,r=y<-.1?.208:y<.1?.214:y<.3?.19:y<.4?.15:.11;for(let i=0;i<9;i++){const a=TAU*(i+(j%2)*.5)/9;k.gem(.076,c.main,{p:[sin(a)*r,y,cos(a)*r],s:[1,.9,.75],r:[0,a,0]})}}
  for(const[a,len]of[[-.95,.78],[1.15,.7],[PI,.82]])k.at({p:[0,-.47,0],r:[0,a,0]},()=>leaf(k,a>0&&a<2?tint(c.accent,.2):c.accent,len,.36,{r:[.34,0,0]},{cup:-.09,bend:-.04,nu:3,nv:6}));
  k.rod([0,-.45,0],[0,-.56,0],.06,c.accent,8)})});
def('peas',{main:'#6fbf2e',accent:'#3f9a2a'},(k,c)=>{k.at({p:[0,.2,0],r:[0,.35,0]},()=>{const L=.56,half=(s,th0,th1)=>k.surf((u,v)=>{const x=(u-.5)*2*L,w=.21*pow(max(0,1-pow(x/L,2)),.55),a=th0+(th1-th0)*v;return[x,-cos(a)*w*.9+.05*pow(x/L,2),sin(a)*w]},10,5,c.accent,{}, {both:true});
  half(1,-1.5,1.3);k.surf((u,v)=>{const x=(u-.5)*2*L,w=.21*pow(max(0,1-pow(x/L,2)),.55),a=-1.5-v*1.0;return[x,-cos(a)*w*.9+.05*pow(x/L,2),sin(a)*w]},10,3,c.accent,{}, {both:true});
  for(let i=0;i<5;i++)k.sph(.11-.006*abs(i-2),10,8,c.main,{p:[-.34+i*.17,-.04,0]});k.tube([[L,.05,0],[L+.07,.12,0],[L+.04,.2,0]],.022,c.accent,{}, {n:4,rad:5})});for(const[x,z]of[[.28,.3],[.02,.4]])k.sph(.1,10,8,c.main,{p:[x,.1,z]})});
def('beans-green',{main:'#4aa62c',accent:'#2f7a20'},(k,c)=>{k.at({r:[0,.45,0]},()=>{const set=[[0,.05,-.2,.03],[.03,.05,-.07,-.02],[-.02,.05,.07,.02],[.02,.05,.2,-.03],[0,.13,-.13,.04],[-.03,.13,.01,-.04],[.04,.13,.14,.02],[0,.21,-.06,-.02],[.02,.21,.08,.03]];
  set.forEach(([x,y,z,b],i)=>{const col=i%2?c.main:tint(c.main,.14);k.tube([[x-.5,y,z-b],[x-.15,y,z+b],[x+.2,y,z+b],[x+.45,y+.04,z-b]],.043,col,{}, {n:7,rad:6,cap:1.5});k.rod([x+.47,y+.05,z-b*1.1],[x+.54,y+.1,z-b*1.4],.012,c.accent,4)})})});
def('mushroom',{main:'#b8793f',accent:CREAM},(k,c)=>{const one=(x,z,s,tz)=>k.at({p:[x,0,z],r:[0,0,tz],s},()=>{k.lathe([[0,0],[.15,.01],[.17,.1],[.12,.3],[.13,.5],[0,.5]],c.accent,{},14);k.lathe([[0,.47],[.33,.45],[.4,.5],[.38,.6],[.28,.73],[.14,.81],[0,.83]],c.main,{},18);k.lathe([[.13,.455],[.33,.448]],shade(c.accent,.82),{},18)});
  one(-.16,-.08,1.1,.06);one(.34,.2,.7,-.22)});
def('eggplant',{main:'#4b1e75',accent:'#4f9a3a'},(k,c)=>{k.at({p:[0,.4,0],r:[0,.2,-.75]},()=>{k.lathe([[0,-.52],[.17,-.49],[.28,-.36],[.3,-.19],[.23,.04],[.16,.24],[.13,.36],[.08,.43],[0,.45]],c.main,{},18);k.lathe([[.175,.21],[.15,.33],[.1,.43],[0,.47]],c.accent,{},14);
  for(let i=0;i<5;i++){const a=i*TAU/5+.4;k.tube([[sin(a)*.14,.34,cos(a)*.14],[sin(a)*.19,.21,cos(a)*.19],[sin(a)*.235,.07,cos(a)*.235]],u=>.05*(1-u*.9),c.accent,{}, {n:3,rad:5})}k.tube([[0,.44,0],[.01,.54,0],[.08,.6,0]],.038,c.accent,{}, {n:3,rad:6})})});
def('squash',{main:'#eab468',accent:'#7a8a2a'},(k,c)=>{k.at({p:[0,.33,0],r:[0,.25,-1.05]},()=>{k.lathe([[0,-.5],[.2,-.47],[.31,-.33],[.3,-.17],[.18,.02],[.155,.2],[.17,.36],[.14,.47],[0,.5]],c.main,{},20);k.cyl(.04,.06,.14,c.accent,{p:[0,.55,0]},8,.01);k.disc(.035,.02,shade(c.main,.6),[0,-.502,0],[0,1,0],8)})});
def('pumpkin',{main:'#ff7d14',accent:'#4f7a2a'},(k,c)=>{for(let i=0;i<8;i++){const a=i*TAU/8;k.sph(.25,10,10,i%2?c.main:shade(c.main,.9),{p:[sin(a)*.22,.35,cos(a)*.22],s:[.92,1.38,1.12],r:[0,a,0]})}
  k.tube([[0,.62,0],[.01,.78,0],[.1,.88,0]],u=>.075-.025*u,c.accent,{}, {n:4,rad:7,cap:.3});flatLeaf(k,[.0,.7,0],-1.4,.36,GREEN)});
def('beet',{main:'#8e1a4c',accent:'#2f8f3a'},(k,c)=>{k.lathe([[0,0],[.14,.04],[.31,.18],[.36,.36],[.29,.52],[.15,.6],[0,.62]],c.main,{p:[0,.12,0]},20);k.tube([[0,.15,0],[.07,.07,.03],[.19,.03,.09],[.3,.03,.08]],u=>.045*(1-u*.85),c.main,{}, {n:6,rad:6});
  for(const[rz,rx,i]of[[-.45,0,0],[.05,-.2,1],[.48,.1,2]])k.at({p:[0,.7,0],r:[rx,0,rz]},()=>{k.tube([[0,0,0],[0,.14,0],[0,.3,0]],.025,'#d0315f',{}, {n:2,rad:5});leaf(k,c.accent,.42,.27,{p:[0,.24,0]},{cup:.04,ruffle:.022,nu:3,nv:5,seed:i});k.tube([[0,.24,.02],[0,.4,.012],[0,.55,.012]],.009,'#d0315f',{}, {n:2,rad:4})})});
def('asparagus',{main:'#6aa83a',accent:'#7b4a8f'},(k,c)=>{const set=[[-.17,-.05,.06,.0],[0,-.08,0,.06],[.17,-.05,-.06,-.02],[-.09,.08,.04,.09],[.09,.08,-.04,.03]];
  set.forEach(([x,z,tz,h],i)=>k.at({p:[x*.75,0,z],r:[0,0,tz-x*.35]},()=>{const top=.82+h;k.cyl(.052,.058,top,i%2?c.main:tint(c.main,.12),{p:[0,top/2,0]},8);k.lathe([[.052,0],[.076,.06],[.055,.14],[0,.21]],c.accent,{p:[0,top,0]},8);
    for(const[y,a]of[[top-.05,0],[top-.2,2.2],[top-.36,4.1]])k.ball(.038,c.accent,{p:[sin(a)*.045,y,cos(a)*.045],s:[1,1.7,.55],r:[0,a,0]},0)}));
  k.cyl(.205,.205,.11,DEEP,{p:[0,.3,0],s:[1,1,.75]},16,.02)});

/* ================= meat, fish and eggs ================= */
group='meat-fish-eggs';
def('steak',{main:'#c92f3e',accent:'#ffe6d0'},(k,c)=>{const o=[[-.5,-.06],[-.45,-.27],[-.24,-.36],[.02,-.3],[.24,-.37],[.45,-.26],[.52,-.02],[.43,.22],[.2,.33],[-.04,.27],[-.25,.34],[-.45,.19]];
  k.at({p:[0,.02,0],r:[.22,.2,0]},()=>{k.slab(o.map(([x,z])=>[x*1.06,z<0?z*1.3:z*1.05]),0,.15,c.accent,{},.05);k.slab(o,.02,.16,c.main,{},.04);
    /* T bone */
    k.tube([[-.04,.186,-.27],[-.02,.19,-.04],[.02,.186,.22]],u=>.036-.014*u,'#fff3da',{}, {n:6,rad:6});k.tube([[-.02,.188,-.19],[.12,.188,-.2],[.25,.184,-.16]],u=>.03-.018*u,'#fff3da',{}, {n:5,rad:5});
    for(const p of[[[-.4,-.02],[-.3,.02],[-.24,-.07],[-.14,-.06]],[[-.33,.2],[-.24,.13],[-.18,.17]],[[.15,.1],[.24,.16],[.3,.11],[.4,.13]],[[.28,-.05],[.36,-.09],[.42,-.04]],[[-.22,-.22],[-.16,-.17],[-.17,-.12]]])
      k.tube(p.map(([x,z])=>[x,.181,z]),u=>.014*sin(PI*(.1+u*.8)),c.accent,{}, {n:6,rad:4})})});
def('ground-meat',{main:'#cf4a55',accent:'#e9ecff'},(k,c)=>{k.slab(rrect(1.0,.76,.13,2),0,.09,c.accent,{},.03);
  k.lathe([[.36,.085],[.31,.2],[.18,.28],[0,.31]],shade(c.main,.82),{s:[1.14,1,.84]},14);
  for(let i=0;i<21;i++){const a=i*2.39996,f=sqrt((i+.5)/21),x=cos(a)*.34*f,z=sin(a)*.25*f,y=.12+.21*(1-f*f),b=a+H+(rnd(i)-.5);
    k.tube([[x-cos(b)*.095,y,z-sin(b)*.095],[x+(rnd(i+9)-.5)*.07,y+.05,z+(rnd(i+5)-.5)*.07],[x+cos(b)*.095,y,z+sin(b)*.095]],.042,[c.main,tint(c.main,.3),c.main][i%3],{}, {n:3,rad:4})}});
def('roast',{main:'#8d3f1c',accent:'#f08a86'},(k,c)=>{k.at({r:[0,.5,0]},()=>{const body=[[0,-.36],[.22,-.35],[.3,-.26],[.31,-.08],[.29,.08],[.31,.24],[.27,.33],[.18,.36],[0,.36]];
  k.lathe(body,c.main,{p:[-.1,.31,0],r:[0,0,-H],s:[1,1,1.08]},18);k.cyl(.262,.262,.012,c.accent,{p:[.267,.31,0],r:[0,0,H],s:[1,1,1.08]},18);
  for(const x of[-.34,-.16,.02])k.torus(.31,.014,4,20,CREAM,{p:[x,.31,0],r:[0,H,0],s:[1.08,1,1]});
  k.at({p:[.53,.07,.08],r:[0,0,.2]},()=>{k.cyl(.27,.27,.09,c.main,{},18,.02);k.cyl(.225,.225,.095,c.accent,{},18);k.disc(.06,.01,tint(c.accent,.6),[.05,.049,-.03],[0,1,0],10,[1.8,1,.6])})})});
def('ribs',{main:'#a5381b',accent:'#fff3da'},(k,c)=>{k.at({p:[0,.12,0],r:[.4,.25,0]},()=>{for(let i=0;i<5;i++){const x=-.4+i*.2;k.tube([[x,.02,-.3],[x,.09,0],[x,.02,.3]],.088,c.main,{}, {n:4,rad:8,cap:.6});k.rod([x,.03,.28],[x,.0,.46],.033,c.accent,6);k.ball(.046,c.accent,{p:[x,0,.47]},0);
    k.tube([[x-.04,.16,-.17],[x,.185,0],[x+.04,.15,.17]],.012,shade(c.main,.62),{}, {n:3,rad:4})}
  k.box(.94,.09,.56,.04,shade(c.main,.8),{p:[0,0,-.02]})})});
def('bacon',{main:'#c73a40',accent:'#ffd9c4'},(k,c)=>{k.at({r:[0,.42,0]},()=>{[-.29,0,.29].forEach((z,n)=>{const y=(u)=>.1+.05*sin(u*11.5+n*.5)+n*.004;
  [[0,.26,c.main],[.26,.46,c.accent],[.46,.74,c.main],[.74,.9,c.accent],[.9,1,c.main]].forEach(([a,b,col])=>{for(const[dy,flip]of[[.018,true],[-.018,false]])k.surf((u,v)=>{const w=a+(b-a)*v;return[(u-.5)*1.05,y(u)+dy,z+(w-.5)*.22+.01*sin(u*15+n)]},14,1,col,{}, {flip})})})})});
def('sausage',{main:'#b6552c'},(k,c)=>{k.at({r:[0,.45,0]},()=>{[-.26,0,.26].forEach((z,i)=>{const y=.11,pts=[[-.4,y,z-.07],[-.14,y,z+.04],[.14,y,z+.04],[.4,y,z-.07]];k.tube(pts,u=>.115*min(1,.45+pow(sin(PI*u),.35)*.6),i===1?c.main:tint(c.main,.1),{}, {n:10,rad:11,cap:.9});
  for(const s of[-1,1])k.ball(.028,shade(c.main,.6),{p:[s*.47,y,z-.105],s:[1.6,.9,.9],r:[0,s*.55,0]},0);for(const x of[-.14,.04,.2])k.box(.022,.014,.13,.005,shade(c.main,.6),{p:[x,y+.11,z+.038],r:[0,.5,0]})})})});
def('ham',{main:'#f4707c',accent:'#9b4a1e'},(k,c)=>{k.at({p:[0,.4,0],r:[0,-.36,0]},()=>{k.lathe([[0,-.3],[.3,-.3],[.4,-.16],[.39,.04],[.27,.27],[.13,.38],[0,.39]],c.accent,{r:[0,0,H]},20);
  k.disc(.3,.03,c.main,[.305,0,0],[1,0,0],20);k.disc(.21,.012,tint(c.main,.25),[.324,-.02,.02],[1,0,0],16);k.disc(.07,.014,CREAM,[.334,.05,0],[1,0,0],12);
  k.rod([-.34,.05,0],[-.6,.3,0],.075,'#fff3da',10,.06);for(const z of[-.065,.065])k.ball(.09,'#fff3da',{p:[-.63,.33,z]},1);
  const skin=[[-.38,.13],[-.27,.27],[-.04,.39],[.16,.4],[.3,.3]],rAt=x=>{for(let i=1;i<skin.length;i++)if(x<=skin[i][0]){const[a,b]=[skin[i-1],skin[i]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}return .3};
  for(const s of[-1,1])for(const x0 of[-.14,.02,.16]){const pt=t=>{const x=x0+s*t*.1,r=rAt(x)*1.004;return[x,cos(t)*r,sin(t)*r]};k.tube([pt(-1),pt(-.35),pt(.35),pt(1)],.01,'#f3b25c',{}, {n:8,rad:4})}})});
def('drumstick',{main:'#c9701f',accent:'#fff3da'},(k,c)=>{k.at({p:[0,.45,0],r:[0,.1,-.68]},()=>{k.lathe([[0,-.14],[.09,-.1],[.14,0],[.24,.13],[.35,.33],[.33,.5],[.21,.62],[0,.65]],c.main,{},20);k.rod([0,-.38,0],[0,-.08,0],.065,c.accent,10);
  for(const x of[-.065,.065])k.ball(.09,c.accent,{p:[x,-.41,0]},1);k.ball(.09,tint(c.main,.25),{p:[-.11,.47,.24],s:[.8,1.5,.45]},1)})});
def('chicken-breast',{main:'#ffab9d',accent:'#ffd8c9'},(k,c)=>{const one=o=>k.at(o,()=>{const half=(u,v,s)=>{const x=-.5+u,w=.27*pow(max(0,sin(PI*pow(u,.72)*.94+.06)),.7),a=v*TAU;return[x,max(0,sin(a))*w*.55*s+max(0,-sin(-a))*0,cos(a)*w+.07*sin(u*PI)]};
  k.surf((u,v)=>{const x=-.5+u,w=.27*pow(max(0,sin(PI*pow(u,.7))),.6),a=v*TAU,h=sin(a);return[x,(h>0?pow(h,.8)*w*.84:h*w*.14),cos(a)*w+.09*sin(u*PI)]},16,14,c.main,{}, {flip:true});
  k.tube([[-.33,.18,.1],[-.08,.228,.13],[.16,.2,.08],[.34,.11,.04]],u=>.022*(1-u*.6),c.accent,{}, {n:8,rad:5});k.tube([[-.2,.2,-.02],[.02,.224,-.02],[.2,.168,-.03]],.008,c.accent,{}, {n:5,rad:4})});
  one({p:[-.02,.05,-.2],r:[0,.3,0]});one({p:[.06,.05,.26],r:[0,.62,0],s:.92})});
def('whole-bird',{main:'#d98a2b',accent:'#fff3da'},(k,c)=>{k.lathe([[0,0],[.56,0],[.66,.05],[.64,.075],[.54,.045],[0,.045]],'#e9ecff',{s:[1.08,1,.82]},22);
  k.at({p:[0,.04,0],r:[0,-.42,0]},()=>{k.sph(.29,18,14,c.main,{p:[-.08,.27,0],s:[1.38,.98,1.1]});
    for(const s of[-1,1]){k.ball(.155,shade(c.main,.9),{p:[.2,.3,s*.25],s:[1.45,.92,.92],r:[0,s*.3,.6]},2);k.tube([[.27,.38,s*.25],[.38,.5,s*.17],[.46,.57,s*.09]],u=>.09-.055*u,shade(c.main,.9),{}, {n:4,rad:8,cap:.3});
      k.rod([.45,.56,s*.095],[.54,.66,s*.075],.03,c.accent,7);for(const z of[-.028,.028])k.ball(.038,c.accent,{p:[.55,.675,s*.075+z]},1);
      k.tube([[-.02,.36,s*.3],[-.27,.3,s*.34],[-.2,.15,s*.33],[-.02,.17,s*.34]],u=>.07-.035*u,shade(c.main,.82),{}, {n:7,rad:6})}})});
const fishBody=(k,c,o)=>k.at(o,()=>{const hh=u=>{const x=u;return .025+.26*pow(max(0,sin(PI*pow(x,.82))),.8)*(1-.12*x)};
  const f=(u,v,t0=0,t1=1)=>{const a=(t0+(t1-t0)*v)*TAU,h=hh(u),x=-.42+u*.95;return[x,cos(a)*h,sin(a)*h*.52]};
  k.surf((u,v)=>f(u,v),14,14,c.main,{}, {flip:false});k.surf((u,v)=>{const p=f(u,v,.34,.66);return[p[0],p[1]*1.012,p[2]*1.02]},14,4,c.accent);
  k.ext([[-.36,0],[-.62,.24],[-.57,0],[-.62,-.24]],.05,shade(c.main,.8),{},.012);k.ext([[-.12,.2],[.02,.38],[.18,.22]],.035,shade(c.main,.8),{},.008);k.ext([[-.08,-.18],[-.02,-.33],[.12,-.2]],.035,shade(c.main,.8),{},.008);
  for(const s of[-1,1]){k.ball(.055,WHITE,{p:[.36,.05,s*.105],s:[1,1,.6]},1);k.ball(.03,NAVY,{p:[.37,.05,s*.137]},1);k.torus(.13,.01,3,10,shade(c.main,.72),{p:[.17,0,s*.132],r:[0,0,-1]},2.0);k.ball(.08,shade(c.main,.82),{p:[.13,-.07,s*.14],s:[1.5,.7,.25],r:[0,0,-.4]},1)}
  k.tube([[.525,-.02,-.02],[.5,-.05,.0],[.525,-.02,.02]],.01,NAVY,{}, {n:4,rad:4})});
def('fish',{main:'#93adc4',accent:'#f4f7ff'},(k,c)=>{fishBody(k,c,{p:[0,.34,0],r:[0,.45,.05]})});
def('fish-fillet',{main:'#ff7a45',accent:'#ffd6bd'},(k,c)=>{k.at({p:[0,.02,0],r:[.12,.45,0]},()=>{const o=[[-.56,-.04],[-.45,-.17],[-.2,-.26],[.2,-.28],[.47,-.2],[.52,.06],[.42,.25],[.12,.27],[-.22,.18],[-.46,.08]];
  k.slab(o.map(([x,z])=>[x*1.02,z*1.04]),0,.07,'#9aa3bd',{},.02);k.slab(o,.04,.16,c.main,{},.06,2);
  for(let i=0;i<5;i++){const x=-.3+i*.17,d=[.15,.2,.215,.21,.18][i];k.tube([[x-.04,.198,-d],[x+.055,.205,-d*.45],[x+.08,.207,0],[x+.055,.205,d*.45],[x-.02,.198,d*.9]],.016,c.accent,{}, {n:8,rad:4})}})});
def('shrimp',{main:'#ff8a5c',accent:'#ffb491'},(k,c)=>{const one=o=>k.at(o,()=>{const R=.25,t0=1.1,t1=5.4,at=t=>[sin(t)*R,0,cos(t)*R],rad=w=>.135-.09*w;
  curl(k,R,t0,t1,rad,[c.main,c.accent],7,.16,0);for(const[t,r]of[[t0,.135],[t1,.045]])k.ball(r*.93,c.main,{p:at(t)},1);
  k.at({p:at(t1),r:[0,t1+H,0]},()=>{for(const a of[-.6,0,.6])k.slab([[0,-.02],[-.09,.17],[0,.22],[.09,.17]],-.018,.036,shade(c.main,.84),{r:[0,a,0]},0)});
  const h=at(t0),f=[-cos(t0),0,sin(t0)],ahead=(d,y,side=0)=>[h[0]+f[0]*d+side,y,h[2]+f[2]*d];
  k.gem(.042,NAVY,{p:[h[0]*1.3,.1,h[2]*1.3]});for(const q of[-.05,.05])k.tube([ahead(.06,.05),ahead(.22,.1+q,q),ahead(.34,.14,q*3)],.01,c.main,{}, {n:4,rad:3});
  for(let i=0;i<3;i++){const p=at(t0+.6+i*.55);k.rod([p[0]*.7,-.04,p[2]*.7],[p[0]*.25,-.08,p[2]*.25],.015,shade(c.main,.85),3)}});
  one({p:[-.24,.14,-.18],r:[0,.2,0]});one({p:[.24,.13,.2],r:[0,.9,0],s:.92})});
const egg=(k,color,o,seg=18)=>{const p=[];for(let i=0;i<=12;i++){const t=PI*i/12;p.push([.25*sin(t)*(1+.12*cos(t)),.33-.33*cos(t)])}p[0][0]=0;p[12][0]=0;k.lathe(p,color,o,seg)};
def('eggs',{main:'#fff6e8',accent:'#e8b07a'},(k,c)=>{egg(k,c.main,{p:[-.3,0,-.02]},16);egg(k,c.accent,{p:[.24,0,-.14]},16);egg(k,c.main,{p:[.1,.24,.3],r:[0,.3,-H]},16)});

/* ================= dairy ================= */
group='dairy';
def('cheese-wedge',{main:'#ffc928',accent:'#e89a12'},(k,c)=>{const tri=[[-.58,.06],[.5,-.42],[.5,.36]];k.at({r:[0,.22,0]},()=>{k.slab(tri,0,.46,c.main,{},.035);k.slab([[.47,-.44],[.57,-.45],[.57,.39],[.47,.38]],0,.47,c.accent,{},.025);
  const n=V(-.3,0,1.08).normalize();for(const[u,y,r]of[[.3,.26,.07],[.62,.12,.055],[.8,.32,.08],[.55,.35,.035]]){const x=-.58+1.08*u,z=.06+.3*u;k.disc(r,.012,c.accent,[x+n.x*.004,y,z+n.z*.004],n.toArray(),12)}
  for(const[x,z,r]of[[.24,-.06,.085],[-.08,.03,.055],[.32,-.24,.05],[.34,.16,.045]])k.disc(r,.012,c.accent,[x,.462,z],[0,1,0],12)})});
def('cheese-block',{main:'#ff9d1f',accent:'#ffc267',label:WHITE},(k,c)=>{k.at({r:[0,.3,0]},()=>{k.box(.66,.42,.48,.05,c.main,{p:[-.13,.21,0]},2);k.box(.24,.43,.49,.02,c.label,{p:[-.27,.215,0]});k.disc(.075,.02,c.accent,[-.27,.22,.25],[0,0,1],12);
  k.box(.09,.4,.47,.03,c.main,{p:[.33,.2,.02],r:[0,0,-.14]});k.box(.09,.4,.47,.03,c.accent,{p:[.52,.16,.05],r:[0,.12,-.6]});for(const[x,z]of[[.04,.02],[.11,-.12]])k.disc(.035,.008,c.accent,[x,.422,z])})});
def('cheese-round',{main:'#ffe27a',accent:'#d8302f'},(k,c)=>{const sector=(a0,a1,r,n)=>{const p=[[0,0]];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;p.push([cos(a)*r,sin(a)*r])}return p};
  const gap0=.35,gap1=1.35,wheel=(a0,a1,o)=>k.at(o,()=>{k.slab(sector(a0,a1,.45,Math.ceil((a1-a0)*4)),0,.36,c.main,{},.012);
    k.surf((u,v)=>{const a=a0+(a1-a0)*u,r=.455+.014*sin(PI*v);return[cos(a)*r,-.004+v*.372,sin(a)*r]},Math.ceil((a1-a0)*4),3,c.accent,{}, {both:true});k.slab(sector(a0,a1,.458,Math.ceil((a1-a0)*4)),.362,.012,c.accent,{},0)});
  wheel(gap1,gap0+TAU,{});wheel(gap0,gap1,{p:[.19,0,.22],r:[0,-.12,0]})});
def('butter',{main:'#ffe066',accent:'#ffb31f',label:'#d8dcf5'},(k,c)=>{k.at({r:[0,.4,0]},()=>{k.box(.95,.03,.62,.01,c.label,{p:[.04,.015,0]});k.box(.6,.32,.38,.045,c.main,{p:[-.14,.19,0]},2);k.box(.11,.32,.38,.03,c.main,{p:[.34,.15,.02],r:[0,0,-.42]});
  k.box(.3,.34,.395,.02,c.label,{p:[-.3,.19,0]});k.box(.31,.08,.4,.012,c.accent,{p:[-.3,.2,0]});k.box(.3,.02,.04,.006,c.accent,{p:[.01,.352,0]})})});
def('cheese-slices',{main:'#ffb81f',accent:'#ffd257'},(k,c)=>{for(let i=0;i<5;i++)k.box(.7,.05,.7,.012,i%2?c.accent:c.main,{p:[(i-2)*.035,.025+i*.055,(i%2?.03:-.02)],r:[0,.2+i*.11,0]});
  k.at({p:[.08,.3,.02],r:[0,.75,0]},()=>{for(const[x,z,r]of[[-.16,-.1,.06],[.12,.12,.08],[.18,-.18,.04]])k.disc(r,.008,shade(c.main,.86),[x,.028,z],[0,1,0],12);k.box(.7,.04,.7,.012,c.main)})});
def('ice-cream',{main:PINK,accent:'#fff1cc',label:TAN},(k,c)=>{k.lathe([[0,0],[.04,.02],[.24,.6],[.27,.6],[.27,.66],[0,.66]],c.label,{},18);for(const s of[-1,1])for(let i=0;i<5;i++){const pts=[];for(let j=0;j<=3;j++){const t=j/3,a=i*TAU/5+s*t*1.6,y=.08+t*.5,r=.04+(y-.02)*.345+.004;pts.push([sin(a)*r,y,cos(a)*r])}k.tube(pts,.01,shade(c.label,.72),{}, {n:3,rad:3})}
  const scoop=(col,y,x)=>{k.sph(.27,14,9,col,{p:[x,y,0],s:[1,.92,1]});for(let i=0;i<9;i++){const a=i*TAU/9;k.rock(.09,col,{p:[x+sin(a)*.22,y-.13,cos(a)*.22],r:[a,a,0]})}};
  scoop(c.main,.8,0);scoop(c.accent,1.14,.04);k.ball(.085,RED,{p:[.05,1.43,0]},1);stem(k,[.05,1.5,0],[.13,1.62,0],.014)});

/* ================= bakery and grains ================= */
group='bakery-grains';
const loafShape=(w,h)=>{const p=[[-w/2,0],[w/2,0],[w/2,h*.62]];for(let i=0;i<=10;i++){const a=i*PI/10;p.push([cos(a)*w*.56,h*.64+sin(a)*h*.36])}p.push([-w/2,h*.62]);return p};
def('loaf',{main:'#c97a28',accent:'#ffe8b8'},(k,c)=>{k.at({r:[0,.82,0]},()=>{k.ext(loafShape(.52,.52),.84,c.main,{p:[0,0,-.12]},.07,2);k.ext(loafShape(.42,.43),.02,c.accent,{p:[0,.045,.3]},0);
  for(const z of[-.36,-.14,.08])k.ball(.08,c.accent,{p:[0,.515,z],s:[2.1,.32,.55],r:[0,.5,0]},1);
  k.at({p:[.03,.0,.46],r:[-.2,.0,0]},()=>{k.ext(loafShape(.52,.52),.085,c.main,{},.018);k.ext(loafShape(.42,.43),.095,c.accent,{p:[0,.045,0]},.004)})})});
def('baguette',{main:'#d4892f',accent:'#ffe0a3'},(k,c)=>{k.at({p:[0,.19,0],r:[0,.72,.2]},()=>{const r=u=>.185*pow(max(0,sin(PI*(.06+u*.88))),.35);k.tube([[-.68,0,0],[-.23,0,.02],[.23,0,.02],[.68,0,-.02]],r,c.main,{}, {n:14,rad:12,cap:.8});
  for(let i=0;i<4;i++){const x=-.4+i*.26;k.ball(.066,c.accent,{p:[x,.17,.03],s:[2.2,.45,.75],r:[0,-.7,0]},1)}})});
def('bun',{main:'#d9902f',accent:'#fff3cf'},(k,c)=>{k.lathe([[0,0],[.4,0],[.47,.06],[.46,.13],[0,.13]],shade(c.main,1.0),{},22);k.lathe([[0,.13],[.45,.14],[.5,.2],[.48,.32],[.38,.45],[.22,.53],[0,.56]],c.main,{},22);k.lathe([[.466,.115],[.47,.15]],c.accent,{},22);
  for(let i=0;i<22;i++){const a=i*2.39996,r=.05+.36*sqrt((i+.5)/22),y=r<.22?.56-r*r*.62:.53-(r-.22)*.55-(r>.38?(r-.38)*.9:0);k.ball(.025,c.accent,{p:[cos(a)*r,y,sin(a)*r],s:[1.5,.6,.9],r:[0,i,0]},0)}});
def('bagel',{main:'#d18a30',accent:'#fff0c4'},(k,c)=>{k.at({p:[0,.19,0],r:[.12,0,0]},()=>{k.torus(.33,.175,12,28,c.main,{r:[H,0,0],s:[1,1,.95]});for(let i=0;i<30;i++){const a=i*2.39996,b=(rnd(i)-.5)*2.0,R=.33+sin(b)*.17;k.ball(.022,c.accent,{p:[cos(a)*R,cos(b)*.17,sin(a)*R],s:[1.6,.6,.9],r:[0,i*1.7,0]},0)}})});
def('croissant',{main:'#e0952e',accent:'#c4761f'},(k,c)=>{k.at({p:[0,.06,0],r:[.28,.1,0]},()=>{const rad=w=>.21*pow(max(0,sin(PI*(.05+w*.9))),1.05);
  curl(k,.4,-2.15,2.15,rad,[c.main,tint(c.main,.24),c.main,c.accent,c.main,tint(c.main,.24),c.main],7,.3)})});
const toasted=(k,color,y,pts)=>{for(const[x,z,r]of pts)k.disc(r,.008,color,[x,y,z],[0,1,0],9,[1.3,1,.9])};
def('tortilla',{main:'#f4d594',accent:'#b9782c'},(k,c)=>{for(let i=0;i<4;i++)k.slab(oval(.5,.5,14,(i%2?.02:-.015),(i-2)*.012),i*.052,.045,i%2?shade(c.main,.92):c.main,{},.015);
  toasted(k,c.accent,.205,[[-.22,-.12,.05],[.16,-.22,.035],[.24,.08,.06],[-.06,.2,.045],[-.28,.14,.025],[.02,-.05,.03],[.1,.28,.022],[-.12,-.3,.022]]);
  k.at({p:[.05,.3,.05],r:[0,-.5,0]},()=>{const f=(t)=>(u,v)=>{const a=v*PI,x=(u-.5)*.86,w=sqrt(max(0,1-pow(x/.43,2)))*.34;return[x,sin(a)*.13*w/.34+t,cos(a)*w]};k.surf(f(0),10,5,c.main,{}, {both:true});for(const[u,v,r]of[[.3,.35,.04],[.62,.5,.05],[.5,.72,.03],[.76,.3,.026]]){const p=f(.004)(u,v);k.disc(r,.008,c.accent,p,[0,sin(v*PI),cos(v*PI)*.5],8)}})});
def('flatbread',{main:'#eebd6c',accent:'#a85f1f'},(k,c)=>{const tear=[[-.58,.02],[-.46,-.2],[-.22,-.34],[.08,-.4],[.36,-.33],[.51,-.12],[.52,.12],[.38,.32],[.1,.38],[-.2,.29],[-.45,.18]];
  k.at({p:[0,0,0],r:[0,.35,0]},()=>{k.slab(tear,0,.09,shade(c.main,.93),{},.035);k.at({p:[.07,.13,-.02],r:[0,-.2,.08]},()=>{k.slab(tear,0,.1,c.main,{},.045,2);
    for(const[x,z,r]of[[-.2,-.14,.085],[.14,-.2,.055],[.24,.08,.095],[-.06,.14,.065],[-.33,.06,.04],[.04,-.02,.035]]){k.ball(r,tint(c.main,.3),{p:[x,.1,z],s:[1.2,.35,1]},1);k.ball(r*.62,c.accent,{p:[x+.01,.1+r*.3,z],s:[1.2,.22,1]},1)}
    for(const[x,z]of[[-.1,-.28],[.34,-.08],[.12,.26],[-.24,.2],[-.02,-.12]])k.box(.05,.012,.02,.004,DGREEN,{p:[x,.103,z],r:[0,x*9,0]})})})});
const waffleDisc=(k,c,y)=>{k.slab(oval(.5,.5,24),y,.09,c,{},.02);for(let i=-2;i<=2;i++){const x=i*.175,l=2*sqrt(max(0,.235-x*x));k.box(.055,.075,l,.018,c,{p:[x,y+.11,0]});k.box(l,.075,.055,.018,c,{p:[0,y+.11,x]})}
  k.torus(.478,.042,6,28,c,{p:[0,y+.1,0],r:[H,0,0]})};
def('waffle',{main:'#e8a13a',accent:'#ffe36b'},(k,c)=>{k.at({p:[0,.12,0],r:[.4,.55,0]},()=>{waffleDisc(k,c.main,-.05);k.box(.21,.09,.19,.025,c.accent,{p:[.04,.14,.02],r:[0,.5,0]})})});
def('pancake',{main:'#e3a14a',accent:'#9c4310'},(k,c)=>{for(let i=0;i<4;i++){k.lathe([[0,0],[.42,0],[.47,.035],[.45,.085],[.38,.1],[0,.1]],c.main,{p:[(i%2?.025:-.02),i*.102,(i%3-1)*.02]},22);k.lathe([[.44,.026],[.472,.038],[.458,.07]],'#f7d38c',{p:[(i%2?.025:-.02),i*.102,(i%3-1)*.02]},22)}
  k.slab(oval(.3,.3,16,0,0,.45,4),.404,.022,c.accent,{},.008);for(const[a,len]of[[.3,.2],[1.3,.12],[2.4,.25],[4.3,.15]]){const x=sin(a),z=cos(a);k.tube([[x*.25,.425,z*.25],[x*.44,.415,z*.44],[x*.485,.37,z*.485],[x*.49,.4-len,z*.49]],.028,c.accent,{}, {n:7,rad:6})}k.box(.17,.08,.16,.025,'#ffe36b',{p:[0,.465,0],r:[0,.6,0]})});
def('muffin',{main:'#d28a35',accent:'#3a2a78',label:PINK},(k,c)=>{const seg=28,P=[];for(const[r,y]of[[.27,0],[.36,.46]])for(let i=0;i<=seg;i++){const a=TAU*i/seg,rr=r*(i%2?.93:1);P.push([sin(a)*rr,y,cos(a)*rr])}
  k.surf((u,v)=>{const i=Math.round(u*seg),p=P[v*(seg+1)+i];return p},seg,1,c.label,{}, {});k.disc(.27,.01,c.label,[0,.01,0],[0,-1,0],14);
  k.lathe([[.34,.43],[.46,.48],[.47,.55],[.4,.69],[.25,.79],[0,.83]],c.main,{},22);for(let i=0;i<15;i++){const a=i*2.39996,r=.06+.36*sqrt((i+.5)/15),y=r<.25?.825-r*r*.7:.78-(r-.25)*1.15;k.ball(.047,c.accent,{p:[cos(a)*r,y,sin(a)*r]},0)}});
def('pasta',{main:'#ffc83a'},(k,c)=>{const penne=(p,ry,rz,col)=>k.at({p,r:[0,ry,rz]},()=>{const L=.3,R=.062,ri=.036,skew=x=>x*.7;const ring=(r,s)=>a=>[s*L/2+skew(sin(a)*r),sin(a)*r,cos(a)*r];
  const band=(f,g,flip)=>k.surf((u,v)=>(v?g:f)(u*TAU),9,1,col,{}, {flip});band(ring(R,-1),ring(R,1),false);band(ring(ri,-1),ring(ri,1),true);band(ring(R,1),ring(ri,1),false);band(ring(ri,-1),ring(R,-1),false)});
  const set=[[-.3,.06,.2,.3,0],[.02,.06,.28,-.4,0],[.31,.06,.14,1.2,0],[-.22,.06,-.14,-.9,0],[.14,.06,-.2,.5,0],[.36,.06,-.16,-.5,0],[-.4,.06,.0,1.5,0],[-.08,.16,.08,1.0,.12],[.16,.16,.02,-.2,-.1],[-.18,.16,.02,-.1,.1],[.02,.17,-.12,1.4,0],[0,.27,.02,.55,.15],[.08,.06,.04,0,0]];
  set.forEach(([x,y,z,ry,rz],i)=>penne([x,y,z],ry,rz,i%2?c.main:tint(c.main,.2)))});
def('noodles',{main:'#ffd873',accent:'#e8a832'},(k,c)=>{k.at({r:[0,.42,0]},()=>{k.slab(rrect(.9,.72,.2,2),0,.19,c.accent,{},.06);
  for(let i=0;i<6;i++){const z=-.265+i*.106,pts=[];for(let j=0;j<=8;j++){const x=-.38+j*.095;pts.push([x,.205+(j%2)*.012+.014*(1-pow(z/.36,2)),z+(j%2?.036:-.036)])}k.tube(pts,.035,c.main,{}, {n:16,rad:3,cap:.6})}
  for(let i=0;i<3;i++){const y=.055+i*.056,pts=[];for(let j=0;j<=6;j++)pts.push([-.34+j*.113,y+(j%2)*.022,.36]);k.tube(pts,.022,c.main,{}, {n:12,rad:3})}})});
const filledBowl=(k,color)=>bowl(k,color,.52,.36);
def('rice-bowl',{main:'#ffffff',accent:'#2433c9',label:ORANGE},(k,c)=>{filledBowl(k,c.accent);k.lathe([[.452,.205],[.492,.29]],c.label,{},20);heap(k,c.main,.47,.34,.24,20);
  for(let i=0;i<46;i++){const a=i*2.39996,r=.43*sqrt((i+.5)/46),y=.36+.23*(1-pow(r/.47,2));k.gem(.036,c.main,{p:[cos(a)*r,y,sin(a)*r],s:[1.8,.9,1],r:[0,i*2.1,0]})}
  for(const z of[-.02,.09])k.rod([-.62,.55,z-.22],[.58,.63,z+.12],.022,'#b5651d',6,.015)});
def('oats-bowl',{main:'#e9c583',accent:'#2433c9',label:WHITE},(k,c)=>{filledBowl(k,c.label);k.lathe([[.452,.205],[.492,.29]],c.accent,{},20);heap(k,shade(c.main,.9),.47,.34,.11,20);
  for(let i=0;i<34;i++){const a=i*2.39996,r=.42*sqrt((i+.5)/34),y=.37+.09*(1-pow(r/.47,2));k.gem(.08,i%3?c.main:tint(c.main,.3),{p:[cos(a)*r,y,sin(a)*r],s:[1.2,.34,.9],r:[rnd(i)-.5,i,rnd(i+3)-.5]})}
  for(const[x,z]of[[.02,.02],[-.19,.14],[.12,.2]])k.ball(.07,'#3f4fb8',{p:[x,.48,z]},1);spoon(k,[.62,.74,-.3],[.2,.46,-.08])});

/* ================= prepared and sweets ================= */
group='prepared-sweets';
def('pizza',{main:'#ffc93a',accent:'#cf2b22',label:'#d98a2b'},(k,c)=>{const sector=(a0,a1,r,n)=>{const p=[[0,0]];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;p.push([sin(a)*r,cos(a)*r])}return p};
  const part=(a0,a1,o,dots)=>k.at(o,()=>{const n=max(3,Math.round((a1-a0)*2.6));k.slab(sector(a0,a1,.54,n),0,.07,c.label,{},.02);k.slab(sector(a0,a1,.46,n),.06,.03,c.main,{},.006);
    k.tube(Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return[sin(a)*.5,.075,cos(a)*.5]}),.048,c.label,{}, {n:n,rad:5,cap:.4});for(const[a,r]of dots)k.cyl(.072,.072,.018,c.accent,{p:[sin(a)*r,.097,cos(a)*r]},8)});
  part(.55,TAU-.25,{},[[1.0,.3],[1.9,.22],[2.5,.34],[3.3,.2],[3.9,.33],[4.8,.28],[5.5,.3],[1.6,.36]]);part(-.2,.5,{p:[.05,.04,.17]},[[.14,.32],[.2,.14]]);
  for(const[a,r]of[[1.4,.12],[2.9,.33],[4.4,.14],[5.2,.14]])k.box(.06,.012,.035,.008,DGREEN,{p:[sin(a)*r,.096,cos(a)*r],r:[0,a,0]})});
def('burger',{main:'#d9902f',accent:'#6a2e10',label:'#6cbf3a'},(k,c)=>{k.lathe([[0,0],[.4,0],[.46,.05],[.45,.14],[0,.14]],c.main,{},20);k.lathe([[0,.14],[.45,.14],[.49,.19],[.48,.25],[.44,.28],[0,.28]],c.accent,{},20);
  k.slab(rrect(.78,.78,.06,2),.28,.035,'#ffc21f',{r:[0,.5,0]},.008);k.slab(oval(.49,.49,20,0,0,.14,7),.315,.04,c.label,{},.012);k.lathe([[0,.355],[.45,.355],[.45,.42],[0,.42]],'#e53527',{},18);
  k.lathe([[0,.42],[.45,.42],[.48,.48],[.45,.58],[.35,.69],[.2,.75],[0,.77]],c.main,{},22);for(let i=0;i<14;i++){const a=i*2.39996,r=.05+.3*sqrt((i+.5)/14),y=r<.2?.77-r*r*.5:.75-(r-.2)*.55-max(0,r-.3)*.3;k.ball(.026,CREAM,{p:[cos(a)*r,y,sin(a)*r],s:[1.5,.6,.9],r:[0,i,0]},0)}});
def('sandwich',{main:'#ffe9bd',accent:'#c4732a',label:'#6cbf3a'},(k,c)=>{const tri=s=>[[-.5*s,.3*s],[.5*s,.3*s],[-.5*s,-.62*s]];
  const half=o=>k.at(o,()=>{[[0,.1,c.main,1],[.1,.045,c.label,1.04],[.145,.05,'#e5433a',.98],[.195,.045,'#ffc21f',1.01],[.24,.1,c.main,1]].forEach(([y,h,col,s],i)=>k.slab(tri(s),y,h,col,{},i===0||i===4?.025:.008));
    for(const y of[.05,.29])k.tube([[-.5,y,.29],[-.5,y,-.62],[.5,y,.3]],.012,c.accent,{}, {n:12,rad:4});k.slab(tri(.93),.338,.012,c.accent,{},0);k.slab(tri(.8),.345,.012,c.main,{},0)});
  half({p:[.02,.0,.06],r:[0,.1,0]});half({p:[-.1,.0,-.1],r:[0,PI+.1,0],s:.96})});
def('soup-bowl',{main:'#ff8a1f',accent:'#2433c9',label:WHITE},(k,c)=>{bowl(k,c.label,.52,.34,24);k.lathe([[.448,.19],[.49,.275]],c.accent,{},24);k.lathe([[.475,.318],[0,.318]],c.main,{},24);
  for(const[x,z,col]of[[-.18,.08,'#ffd23f'],[.14,.18,'#ffd23f'],[.05,-.12,'#e53527'],[-.04,.24,'#3fae49'],[.24,-.02,'#3fae49'],[-.22,-.16,'#e53527']])k.box(.1,.05,.09,.02,col,{p:[x,.325,z],r:[0,x*9,0]});
  k.tube([[-.2,.322,0],[-.05,.322,-.05],[.08,.322,.04],[.0,.322,.11],[-.08,.322,.06]],.016,CREAM,{}, {n:12,rad:4});spoon(k,[.64,.7,-.24],[.2,.33,-.1]);
  for(const[x,z]of[[-.12,-.1],[.14,-.2]])k.tube([[x,.46,z],[x+.06,.57,z],[x-.04,.68,z],[x+.03,.78,z]],u=>.022*(1-u*.6),WHITE,{}, {n:8,rad:5})});
def('salad-bowl',{main:'#6cbf34',accent:'#e5352b',label:'#ffd9a0'},(k,c)=>{bowl(k,c.label,.53,.33,22);heap(k,shade(c.main,.8),.48,.3,.1,16);
  for(let i=0;i<10;i++){const a=i*TAU/10;k.at({p:[sin(a)*.18,.32,cos(a)*.18],r:[0,a,0]},()=>leaf(k,i%2?c.main:tint(c.main,.28),.42,.3,{r:[.95+(i%3)*.12,0,0]},{cup:-.05,ruffle:.035,nu:3,nv:4,seed:i}))}
  for(const[x,y,z]of[[-.2,.51,.12],[.18,.52,-.08],[.04,.49,.26]])k.ball(.095,c.accent,{p:[x,y,z]},1);
  for(const[x,y,z,rx]of[[.22,.48,.17,.5],[-.14,.52,-.12,-.4],[-.02,.58,.04,.15]]){k.disc(.095,.035,DGREEN,[x,y,z],[rx*.6,1,.4],12);k.disc(.075,.04,'#dff2ae',[x,y,z],[rx*.6,1,.4],12)}
  for(const[x,z]of[[-.03,-.2],[.12,.08]])k.tube([[x-.08,.55,z],[x,.6,z+.04],[x+.09,.55,z]],.02,'#ff8a14',{}, {n:4,rad:4})});
def('sushi',{main:WHITE,accent:'#ff7a45',label:'#16324a'},(k,c)=>{k.box(1.18,.08,.66,.025,'#d99a4e',{p:[0,.04,0]});for(const[x,z]of[[-.4,-.1],[-.16,.12]])k.at({p:[x,.08,z]},()=>{k.cyl(.155,.155,.24,c.label,{p:[0,.12,0]},16,.02);k.cyl(.128,.128,.02,c.main,{p:[0,.243,0]},16);
    k.box(.09,.02,.08,.008,c.accent,{p:[-.02,.256,0],r:[0,.4,0]});k.box(.05,.02,.05,.006,'#6cbf34',{p:[.05,.256,.035]});for(let i=0;i<7;i++){const a=i*.9;k.ball(.02,c.main,{p:[cos(a)*.092,.255,sin(a)*.092]},0)}});
  for(const[x,z,col]of[[.19,-.02,c.accent],[.44,.02,'#e8344a']])k.at({p:[x,.08,z],r:[0,.12,0]},()=>{k.box(.19,.12,.36,.06,c.main,{p:[0,.06,0]},2);k.box(.215,.07,.46,.032,col,{p:[0,.14,0]},2);for(const q of[-.12,0,.12])k.box(.2,.012,.02,.004,tint(col,.6),{p:[0,.178,q],r:[0,.5,0]})})});
def('fries',{main:'#ffd23f',accent:'#e5262f',label:WHITE},(k,c)=>{const set=[[-.24,-.06,.92,.2],[-.13,-.1,1.03,.06],[0,-.09,.96,-.03],[.13,-.1,1.05,-.09],[.24,-.06,.9,-.2],[-.18,.05,.84,.12],[-.05,.04,.99,.04],[.08,.06,.88,-.07],[.19,.05,.98,-.14],[-.11,.13,.78,.1],[.03,.13,.83,-.02],[.15,.13,.76,-.13]];
  set.forEach(([x,z,h,t],i)=>k.box(.085,.6,.085,.025,i%3?c.main:shade(c.main,.93),{p:[x-t*.1,h-.3,z],r:[z*.6,i*.2,t]}));
  k.surf((u,v)=>{const a=u*TAU,sx=sin(a),cz=cos(a),m=pow(abs(sx)**4+abs(cz)**4,-.25),w=.27+.1*v,d=.17+.07*v,top=.58-.13*max(0,cz)**2+.05*max(0,-cz);return[sx*m*w,v*top,cz*m*d]},24,3,c.accent,{}, {both:true});
  k.slab(rrect(.52,.32,.07,2),0,.03,c.accent,{},0);k.disc(.11,.025,c.label,[0,.22,.208],[0,-.1,1],14)});
def('cookie',{main:'#e0a04a',accent:'#4a1d05'},(k,c)=>{const one=(o,seed)=>k.at(o,()=>{k.slab(oval(.4,.4,18,0,0,.1,seed),0,.14,c.main,{},.06,2);for(const[x,z]of[[-.18,-.14],[.14,-.2],[.22,.08],[-.02,.05],[-.22,.12],[.05,.24],[-.02,-.27]])k.ball(.058,c.accent,{p:[x,.135,z],s:[1,.6,1],r:[0,x*11,0]},0)});
  one({p:[-.14,0,-.1]},2);one({p:[.18,.15,.16],r:[.16,.8,.1]},9)});
def('donut',{main:'#d9912f',accent:PINK},(k,c)=>{k.at({p:[0,.2,0],r:[.22,0,0]},()=>{k.torus(.33,.18,10,24,c.main,{r:[H,0,0]});
  k.surf((u,v)=>{const a=u*TAU,edge=.25*sin(a*5+1)+.15*sin(a*9),b=-1.35+(2.7)*v+(v<.5?-edge*(1-2*v):edge*(2*v-1)),r=.19;return[cos(a)*(.33+sin(b)*r),cos(b)*r+.006,sin(a)*(.33+sin(b)*r)]},28,4,c.accent,{}, {flip:false,both:true});
  const cols=[YELLOW,WHITE,SKY,PURPLE];for(let i=0;i<20;i++){const a=i*2.39996,b=(rnd(i)-.5)*1.6,R=.33+sin(b)*.198;k.box(.075,.022,.022,.008,cols[i%4],{p:[cos(a)*R,cos(b)*.198+.008,sin(a)*R],r:[0,i*1.9,0]})}})});
def('cake-slice',{main:'#ffe3a1',accent:PINK,label:'#e5262f'},(k,c)=>{k.at({r:[0,.3,0]},()=>{const tri=[[-.36,-.42],[.36,-.42],[0,.52]];k.slab(tri,0,.18,c.main,{},.015);k.slab(tri,.18,.07,c.accent,{},.006);k.slab(tri,.25,.18,c.main,{},.01);k.slab(tri,.43,.12,c.accent,{},.035);
  k.box(.76,.55,.07,.025,c.accent,{p:[0,.275,-.43]});for(const[x,z]of[[-.2,-.34],[0,-.34],[.2,-.34]])k.ball(.075,c.accent,{p:[x,.56,z],s:[1,.7,1]},1);k.ball(.105,c.label,{p:[0,.65,-.16]},2);stem(k,[0,.73,-.16],[.09,.9,-.16],.014);
  for(const[x,z]of[[0,.2],[-.08,0],[.1,.02]])k.box(.05,.015,.018,.006,c.label,{p:[x,.552,z],r:[0,x*20,0]})})});
def('candy',{main:RED,accent:YELLOW,label:SKY},(k,c)=>{const one=(o,col,str)=>k.at(o,()=>{k.sph(.2,12,8,col,{s:[1.3,.92,1]});for(const x of[-.09,.09])k.torus(.19,.02,3,10,str,{p:[x,0,0],r:[0,H,0],s:[1,.93,1]});
    for(const s of[-1,1]){const pts=[[.22,-.035],[.43,-.15],[.39,-.07],[.45,0],[.39,.07],[.43,.15],[.22,.035]].map(([x,y])=>[s*x,y]);k.ext(s>0?pts:pts.reverse(),.06,col,{r:[-.45,0,0]},0)}});
  one({p:[-.1,.18,-.2],r:[0,.4,0]},c.main,WHITE);one({p:[.24,.18,.22],r:[0,-.5,0]},c.accent,ORANGE);one({p:[-.38,.18,.28],r:[0,.9,0],s:.85},c.label,WHITE)});
def('nuts',{main:'#d9a05a',accent:'#a5561f'},(k,c)=>{const peanut=o=>k.at(o,()=>{k.lathe([[0,-.25],[.09,-.22],[.135,-.13],[.11,-.035],[.085,0],[.11,.045],[.125,.14],[.085,.22],[0,.25]],c.main,{r:[0,0,H]},11);for(let i=0;i<4;i++)k.gem(.018,shade(c.main,.68),{p:[-.17+i*.11,i===2?.09:.125,.02*(i%2)]})});
  const almond=o=>k.at(o,()=>{k.lathe([[0,-.19],[.08,-.15],[.125,-.02],[.09,.12],[0,.2]],c.accent,{r:[0,0,H]},9)});
  peanut({p:[-.24,.14,-.1],r:[0,.5,0]});peanut({p:[.2,.14,-.2],r:[0,-.4,0]});peanut({p:[-.05,.33,-.1],r:[0,-.2,.18]});almond({p:[-.2,.07,.24],r:[.2,.3,0]});almond({p:[.17,.07,.17],r:[0,-.7,0]});almond({p:[.4,.07,.02],r:[0,1.2,0]});almond({p:[.04,.25,.12],r:[.3,.9,.2]})});
/* ================= farm ================= */
group='farm';
const HEADING=-.72; /* animals look to the front right */
def('cow',{main:WHITE,accent:BROWN,label:PINK},(k,c)=>{k.at({r:[0,HEADING,0]},()=>{k.box(.95,.52,.5,.17,c.main,{p:[0,.58,0]},2);
  k.box(.34,.3,.515,.11,c.accent,{p:[-.14,.67,0]});k.box(.22,.25,.512,.09,c.accent,{p:[.22,.49,0]});k.box(.2,.05,.3,.02,c.accent,{p:[-.3,.825,-.03]});
  for(const x of[-.33,.33])for(const z of[-.15,.15]){k.cyl(.075,.065,.36,c.main,{p:[x,.2,z]},8,.015);k.cyl(.072,.075,.09,c.accent,{p:[x,.045,z]},8,.015)}
  k.at({p:[.6,.83,0]},()=>{k.box(.34,.36,.36,.11,c.main,{},2);k.box(.18,.2,.34,.08,c.label,{p:[.17,-.09,0]});for(const z of[-.07,.07]){k.ball(.022,shade(c.label,.5),{p:[.262,-.07,z]},0);eye(k,[.175,.06,z*1.6],.033)}
    for(const s of[-1,1]){k.ball(.085,c.accent,{p:[-.03,.11,s*.24],s:[.6,.55,1.3],r:[s*.3,0,0]});k.lathe([[.035,0],[.025,.07],[0,.13]],'#ffe2a0',{p:[-.02,.16,s*.11],r:[s*.4,0,0]},7)}});
  k.sph(.13,10,7,c.label,{p:[-.12,.32,0],s:[1.1,.75,1]});for(const z of[-.06,.06])k.rod([-.12,.26,z],[-.12,.19,z],.022,c.label,5);
  k.tube([[-.46,.72,0],[-.56,.6,0],[-.55,.36,0]],.022,c.main,{}, {n:5,rad:5});k.ball(.06,c.accent,{p:[-.55,.31,0],s:[1,1.4,1]})})});
def('pig',{main:'#ff9dbb',accent:'#e8628e'},(k,c)=>{k.at({r:[0,HEADING,0]},()=>{k.sph(.34,20,14,c.main,{p:[-.06,.46,0],s:[1.32,1,1.02]});
  for(const x of[-.3,.19])for(const z of[-.17,.17]){k.cyl(.085,.075,.24,c.main,{p:[x,.12,z]},9);k.cyl(.077,.08,.05,c.accent,{p:[x,.025,z]},9)}
  k.at({p:[.4,.57,0]},()=>{k.sph(.24,16,12,c.main,{});k.cyl(.125,.13,.14,c.accent,{p:[.23,-.04,0],r:[0,0,H],s:[.85,1,1.05]},14,.035);for(const z of[-.047,.047])k.ball(.028,'#8d2a55',{p:[.3,-.04,z],s:[.6,1.3,1]},0);
    for(const s of[-1,1]){eye(k,[.19,.08,s*.125],.033);k.lathe([[0,0],[.095,0],[.06,.09],[0,.19]],c.accent,{p:[-.02,.15,s*.14],r:[s*.55,0,-.35],s:[.55,1,1]},8)}});
  const curl=[];for(let i=0;i<=14;i++){const a=i*.75;curl.push([-.52-i*.008,.56+sin(a)*.07,cos(a)*.07])}k.tube(curl,.022,c.accent,{}, {n:20,rad:4})})});
def('hen',{main:WHITE,accent:RED,label:YELLOW},(k,c)=>{k.at({r:[0,HEADING,0]},()=>{k.sph(.29,18,13,c.main,{p:[-.04,.47,0],s:[1.2,1,.95]});k.sph(.19,14,10,c.main,{p:[.24,.73,0]});k.cyl(.13,.19,.24,c.main,{p:[.18,.6,0],r:[0,0,-.5]},12);
  for(const[y,z,rz]of[[.64,0,.75],[.57,.09,1.1],[.57,-.09,1.1]])k.ball(.09,c.main,{p:[-.39,y,z],s:[.8,1.65,.5],r:[z*2,0,rz]},1);
  for(const s of[-1,1]){k.ball(.16,shade(c.main,.9),{p:[-.08,.49,s*.25],s:[1.3,.85,.35],r:[0,0,-.18]},2);eye(k,[.34,.78,s*.13],.03);k.ball(.038,c.accent,{p:[.36,.62,s*.035],s:[.7,1.5,.7]},1);
    k.cyl(.028,.028,.24,c.label,{p:[0,.12,s*.11]},6);for(const a of[-.5,0,.5])k.rod([0,.02,s*.11],[cos(a)*.14,.015,s*.11+sin(a)*.14],.018,c.label,5)}
  k.lathe([[.065,0],[.035,.07],[0,.14]],c.label,{p:[.4,.72,0],r:[0,0,-H]},8);for(const[x,y,r]of[[.18,.93,.055],[.26,.945,.065],[.34,.905,.048]])k.ball(r,c.accent,{p:[x,y,0],s:[1,1.1,.6]},1)})});
def('sheep',{main:'#fffaf0',accent:'#2b2350'},(k,c)=>{k.at({r:[0,HEADING,0]},()=>{k.sph(.3,14,10,c.main,{p:[-.05,.53,0],s:[1.3,1,1]});
  for(let i=0;i<18;i++){const y=1-2*(i+.5)/18,a=i*2.39996,q=sqrt(1-y*y);k.ball(.135,c.main,{p:[-.05+cos(a)*q*.34,.53+y*.24,sin(a)*q*.26]},1)}
  for(const x of[-.27,.17])for(const z of[-.14,.14])k.cyl(.05,.045,.32,c.accent,{p:[x,.16,z]},7,.012);
  k.at({p:[.44,.69,0]},()=>{k.box(.27,.3,.25,.11,c.accent,{r:[0,0,-.25]},2);for(const s of[-1,1]){k.ball(.038,WHITE,{p:[.13,.04,s*.075]},1);eye(k,[.162,.04,s*.078],.02);k.ball(.075,c.accent,{p:[-.05,.04,s*.18],s:[.6,.45,1.4],r:[s*.35,0,0]})}for(const z of[-.05,.05])k.ball(.07,c.main,{p:[-.04,.17,z]},1)});
  k.ball(.09,c.main,{p:[-.52,.56,0]},1)})});
def('fish-pen',{main:'#4fb2ff',accent:'#ff7a45',label:WHITE},(k,c)=>{k.box(1.3,.14,1.3,.05,c.main,{p:[0,.07,0]},2);for(const y of[.16,.4])k.torus(.48,.032,6,28,y<.3?NAVY:c.label,{p:[0,y,0],r:[H,0,0]});
  for(let i=0;i<9;i++){const a=i*TAU/9;k.rod([cos(a)*.48,.12,sin(a)*.48],[cos(a)*.48,.42,sin(a)*.48],.018,c.label,5)}
  const fish=(o)=>k.at(o,()=>{k.ball(.13,c.accent,{s:[1.6,.85,.55]},2);k.ext([[-.18,0],[-.32,.1],[-.29,0],[-.32,-.1]],.035,c.accent,{},.008);k.ext([[-.05,.09],[.03,.17],[.08,.09]],.025,c.accent,{},0);eye(k,[.13,.02,.062],.022)});
  fish({p:[.02,.47,.08],r:[0,-.2,.55]});fish({p:[-.24,.17,-.18],r:[0,2.4,0],s:.85});fish({p:[.22,.17,-.16],r:[0,.8,0],s:.75});
  k.torus(.14,.012,4,16,c.label,{p:[.03,.145,.08],r:[H,0,0]})});
def('beehive',{main:YELLOW,accent:'#2b2350',label:WHITE},(k,c)=>{for(const x of[-.28,.28])for(const z of[-.2,.2])k.box(.1,.14,.1,.02,BROWN,{p:[x,.07,z]});
  for(let i=0;i<3;i++){k.box(.74,.21,.58,.03,i%2?c.label:c.main,{p:[0,.245+i*.22,0]});k.box(.16,.035,.03,.012,shade(c.main,.6),{p:[0,.26+i*.22,.295]})}
  k.box(.86,.08,.7,.03,c.label,{p:[0,.86,0]});k.box(.62,.08,.5,.03,c.main,{p:[0,.93,0]});k.box(.36,.05,.04,.015,c.accent,{p:[0,.175,.3]});k.box(.44,.03,.13,.01,BROWN,{p:[0,.14,.34]});
  const bee=(p,ry)=>k.at({p,r:[0,ry,0]},()=>{k.ball(.075,YELLOW,{s:[1.4,1,1]},1);k.cyl(.078,.078,.035,c.accent,{p:[-.02,0,0],r:[0,0,H]},10);k.ball(.05,c.accent,{p:[.11,.005,0]},1);for(const z of[-.06,.06])k.ball(.065,SKY,{p:[-.01,.08,z],s:[.8,.18,1],r:[z*6,0,0]},1)});
  bee([.55,.72,.18],.3);bee([-.5,.95,.2],2.6);bee([.28,1.13,0],-.4)});
const plot=(k,color,edge,w=1.3,d=1.3)=>{k.chip(w,.16,d,.045,edge,{p:[0,.08,0]});k.chip(w-.07,.05,d-.07,.018,color,{p:[0,.165,0]})};
def('field-wheat',{main:'#ffcb30',accent:'#ffe27a',label:'#d9801c'},(k,c)=>{plot(k,c.label,'#a85a14');
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){const x=-.45+i*.3,z=-.42+j*.42,h=.27+rnd(i+j*7)*.07;
    for(const[dx,dz]of[[0,.02],[.1,-.03],[-.1,-.02]]){const top=[x+dx,.18+h,z+dz*3];k.rod([x+dx*.3,.18,z],top,.02,shade(c.main,.86),3);k.lathe([[0,0],[.062,.08],[0,.24]],(i+j)%2?c.accent:c.main,{p:[top[0],top[1]-.03,top[2]],r:[dz*2,0,-dx*1.6]},4)}}});
def('field-corn',{main:NAVY,accent:YELLOW,label:'#d9801c'},(k,c)=>{plot(k,c.label,'#a85a14');
  [[-.38,-.32],[.02,-.36],[.42,-.3],[-.36,.3],[.05,.32],[.43,.28]].forEach(([x,z],i)=>{k.rod([x,.18,z],[x,.72,z],.042,c.main,4);for(const d of[-.06,0,.06])k.rod([x,.7,z],[x+d,.86-abs(d),z],.014,shade(c.accent,.85),3,.008);
    [[.5,.24],[3.6,.42]].forEach(([a,y],n)=>k.at({p:[x,y,z],r:[0,a+i,0]},()=>leaf(k,n?c.main:DEEP,.46,.26,{r:[.95,0,0]},{cup:.02,bend:.22,nu:2,nv:3})));
    k.lathe([[0,0],[.09,.05],[.075,.2],[0,.3]],c.accent,{p:[x+.05,.32,z+.05],r:[.32,0,-.32]},5)})});
def('field-low',{main:NAVY,accent:'#ffd23f',label:'#d9801c'},(k,c)=>{plot(k,c.label,'#a85a14');
  for(const x of[-.4,0,.4]){k.box(.24,.07,1.16,.005,'#8a4418',{p:[x,.2,0]});for(let j=0;j<4;j++){const z=-.43+j*.29;k.put(new T.SphereGeometry(.13,6,4),c.main,{p:[x,.3,z],s:[1,.82,1]});
    for(const[dx,dz]of[[.08,.08],[-.085,.05]])k.gem(.04,c.accent,{p:[x+dx,.36,z+dz]})}}});
def('field-leafy',{main:NAVY,accent:'#4f63e0',label:'#d9801c'},(k,c)=>{plot(k,c.label,'#a85a14');
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){const x=-.4+i*.4,z=-.4+j*.4;k.at({p:[x,.19,z],r:[0,i*1.3+j,0]},()=>{for(let n=0;n<5;n++)k.at({r:[0,n*TAU/5,0]},()=>leaf(k,n%2?c.main:tint(c.main,.12),.26,.24,{r:[.85,0,0]},{cup:-.05,bend:-.03,nu:2,nv:2}));k.gem(.11,c.accent,{p:[0,.09,0]})})}});
def('field-root',{main:'#ff7a14',accent:NAVY,label:'#8a4418'},(k,c)=>{plot(k,c.label,'#5a2a0c');
  for(const x of[-.42,0,.42]){k.box(.27,.1,1.14,.045,shade(c.label,1.3),{p:[x,.2,0]});for(let j=0;j<4;j++){const z=-.4+j*.27;k.lathe([[0,0],[.08,.05],[.082,.085],[0,.11]],c.main,{p:[x,.22,z]},8);
    for(const[rz,rx]of[[-.55,0],[.1,-.35],[.55,.25]])k.at({p:[x,.31,z],r:[rx,0,rz]},()=>leaf(k,c.accent,.22,.085,{},{cup:.015,nu:1,nv:3}))}}});
def('paddy',{main:'#8fdcff',accent:NAVY,label:'#d9801c'},(k,c)=>{k.chip(1.3,.14,1.3,.045,c.label,{p:[0,.07,0]});k.box(1.14,.04,1.14,.005,c.main,{p:[0,.145,0]});
  for(const s of[-1,1]){k.chip(.09,.1,1.3,.03,c.label,{p:[s*.605,.17,0]});k.chip(1.14,.1,.09,.03,c.label,{p:[0,.17,s*.605]})}
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const x=-.39+i*.26,z=-.39+j*.26;for(const[rz,rx]of[[-.4,-.1],[.4,-.1],[0,.35]])k.rod([x,.16,z],[x+rz*.22,.38,z+rx*.22],.019,c.accent,3,.004);
    if((i+j)%2)k.gem(.034,YELLOW,{p:[x,.36,z],s:[1,1.8,1]})}});
const trunk=(k,h,r=.09)=>k.lathe([[0,0],[r*1.35,0],[r,.14],[r*.8,h],[0,h]],BROWN,{},9);
const crown=(k,color,blobs,detail=2)=>{for(const[x,y,z,r]of blobs)k.ball(r,color,{p:[x,y,z]},detail)};
def('tree-round',{main:NAVY,accent:ORANGE},(k,c)=>{trunk(k,.6);crown(k,c.main,[[0,.93,0,.36],[.27,.73,.08,.24],[-.27,.76,-.05,.25],[.02,.72,.24,.22]]);
  for(const[x,y,z]of[[.13,1.08,.33],[-.23,.88,.21],[.39,.79,.23],[.04,.71,.45],[-.11,1.22,.16]])k.ball(.062,c.accent,{p:[x,y,z]},0)});
def('tree-pods',{main:NAVY,accent:YELLOW},(k,c)=>{trunk(k,.82,.085);crown(k,c.main,[[0,1.13,0,.33],[.27,.96,0,.22],[-.27,.99,-.04,.23],[0,.98,.22,.21]]);
  for(const[x,y,z,t]of[[.14,.55,.08,.3],[-.14,.42,.08,-.3],[.04,.7,.14,0],[.15,.28,.05,.4],[-.3,.74,.14,-.2],[.34,.73,.1,.2]]){k.rod([x*.4,y+.16,z*.4],[x,y+.1,z],.014,BROWN,4);k.ball(.08,c.accent,{p:[x,y,z],s:[.85,1.7,.85],r:[0,0,t]},1);k.box(.012,.2,.012,.003,shade(c.accent,.72),{p:[x,y,z+.068],r:[0,0,t]})}});
def('tree-nut',{main:NAVY,accent:'#f0b255'},(k,c)=>{trunk(k,.5,.11);for(const s of[-1,1])k.rod([0,.36,0],[s*.32,.68,0],.045,BROWN,6,.03);crown(k,c.main,[[0,.86,0,.3],[-.36,.78,0,.27],[.36,.78,0,.27],[-.15,.95,.08,.24],[.18,.93,-.05,.25]]);
  for(const[x,y,z]of[[-.45,.72,.24],[-.21,.73,.29],[.02,.87,.31],[.23,.73,.27],[.46,.8,.23],[-.11,1.07,.25],[.25,1.04,.14],[-.45,.95,.14]])k.ball(.065,c.accent,{p:[x,y,z],s:[.85,1.15,.85]},1);
  for(const[x,z]of[[.3,.22],[-.22,.3],[.16,.38]])k.ball(.058,c.accent,{p:[x,.045,z],s:[1.1,.8,.9]},1)});
def('palm',{main:NAVY,accent:YELLOW},(k,c)=>{const t=[[0,0,0],[.04,.36,0],[.12,.72,0],[.14,1.05,0]];k.tube(t,u=>.085-.028*u,BROWN,{}, {n:8,rad:9,cap:.2});for(let i=1;i<6;i++){const u=i/6;k.torus(.083-.028*u,.014,4,10,shade(BROWN,1.5),{p:[.14*u*u+.01,1.05*u,0],r:[H,0,0]})}
  for(let i=0;i<7;i++){const a=i*TAU/7+.3;k.at({p:[.14,1.07,0],r:[0,a,0]},()=>leaf(k,c.main,.72,.26,{r:[1.0,0,0]},{cup:-.07,bend:.34,ruffle:.015,nu:3,nv:7,seed:i}))}
  for(const[x,z]of[[.06,.08],[.24,.05],[.14,-.09]])k.ball(.085,c.accent,{p:[x,.98,z],s:[1,1.15,1]},1)});
def('vine',{main:NAVY,accent:'#a45cf0',label:'#ffd9a0'},(k,c)=>{k.chip(1.34,.1,.5,.035,'#d9801c',{p:[0,.05,0]});for(const x of[-.58,0,.58])k.box(.07,.82,.07,.005,c.label,{p:[x,.5,-.02]});for(const y of[.58,.85])k.box(1.24,.025,.025,.005,c.label,{p:[0,y,-.02]});
  for(const x of[-.3,.3])k.tube([[x,.08,0],[x+.05,.3,.03],[x-.04,.5,0],[x,.72,0]],.035,BROWN,{}, {n:5,rad:4});
  for(let i=0;i<9;i++)k.put(new T.SphereGeometry(.15,7,5),c.main,{p:[-.54+i*.135,.79+.08*sin(i*2.3),(i%2?.05:-.05)],s:[1,.8,.8]});
  for(const x of[-.42,-.08,.28,.52])[[0,0],[-.055,.005],[.055,.005],[-.028,-.075],[.028,-.075],[0,-.15]].forEach(([dx,dy],i)=>k.gem(.058,c.accent,{p:[x+dx,.64+dy,.12+(i>2?0:.015)],r:[0,.78,0]}))});
def('greenhouse',{main:'#bfeaff',accent:WHITE,label:NAVY},(k,c)=>{k.chip(1.34,.1,1.04,.03,'#d9801c',{p:[0,.05,0]});const h=.55,p=.34,w=.55,d=.4,rod=(a,b)=>k.rod(a,b,.028,c.accent,4);
  k.box(1.1,h,.05,.005,c.main,{p:[0,.1+h/2,-d]});k.box(.05,h,.8,.005,c.main,{p:[-w,.1+h/2,0]});
  for(const s of[-1,1])k.box(.68,.035,.84,.005,c.main,{p:[s*.277,.1+h+p/2,0],r:[0,0,-s*atan2(p,w)]});
  for(const z of[-d,0,d])for(const s of[-1,1]){rod([s*w,.1,z],[s*w,.1+h,z]);rod([s*w,.1+h,z],[0,.1+h+p+.02,z])}
  rod([0,.1+h+p+.02,-d],[0,.1+h+p+.02,d]);for(const s of[-1,1])rod([s*w,.1+h,-d],[s*w,.1+h,d]);rod([-w,.1+h,d],[w,.1+h,d]);
  for(const x of[-.3,.0,.3]){k.box(.18,.09,.62,.005,'#d9801c',{p:[x,.14,0]});for(const z of[-.2,.02,.24]){k.put(new T.SphereGeometry(.11,6,4),c.label,{p:[x,.26,z],s:[1,1.1,1]});k.gem(.042,RED,{p:[x+.06,.29,z+.08]})}}});
/* ================= places and transport ================= */
group='places-transport';
/* gable roof prism: width x rise, running along z */
const roof=(k,color,w,rise,d,y,o={})=>k.ext([[-w/2,0],[w/2,0],[0,rise]],d,color,{...o,p:[o.p?.[0]??0,y,o.p?.[2]??0]},.02);
const win=(k,x,y,z,color=YELLOW,w=.16,h=.18)=>{k.box(w,h,.03,.008,color,{p:[x,y,z]})};
def('barn',{main:'#ff4a1a',accent:WHITE,label:NAVY},(k,c)=>{k.at({r:[0,.18,0]},()=>{const prof=[[-.5,0],[.5,0],[.5,.56],[.38,.82],[0,.99],[-.38,.82],[-.5,.56]];k.ext(prof,.82,c.main,{},.02);
  for(const[a,b]of[[[-.53,.55],[-.39,.845]],[[-.39,.845],[0,1.02]],[[0,1.02],[.39,.845]],[[.39,.845],[.53,.55]]]){const L=Math.hypot(b[0]-a[0],b[1]-a[1]);k.box(L+.03,.055,.92,.015,c.label,{p:[(a[0]+b[0])/2,(a[1]+b[1])/2,0],r:[0,0,atan2(b[1]-a[1],b[0]-a[0])]})}
  k.box(.44,.46,.03,.008,c.accent,{p:[0,.23,.415]});k.box(.37,.4,.035,.008,c.main,{p:[0,.215,.42]});for(const s of[-1,1])k.box(.54,.045,.02,.006,c.accent,{p:[0,.215,.442],r:[0,0,s*.82]});
  k.box(.21,.18,.03,.008,c.accent,{p:[0,.68,.415]});win(k,0,.68,.428,c.label,.14,.11);for(const z of[-.2,.16]){k.box(.03,.2,.18,.008,c.accent,{p:[.505,.3,z]});k.box(.035,.13,.11,.006,c.label,{p:[.51,.3,z]})}})});
def('silo',{main:'#dfe3ff',accent:ORANGE,label:NAVY},(k,c)=>{const one=(x,z,r,h)=>k.at({p:[x,0,z]},()=>{k.cyl(r,r,h,c.main,{p:[0,h/2,0]},20,.02);for(let i=0;i<4;i++)k.lathe([[r+.012,0],[r+.012,.035]],c.label,{p:[0,.12+i*(h-.2)/3.2,0]},20);
    k.lathe([[r*1.06,0],[r*.95,r*.38],[r*.6,r*.68],[0,r*.82]],c.accent,{p:[0,h,0]},20);k.cyl(.03,.03,.08,c.label,{p:[0,h+r*.82+.02,0]},6)});
  one(-.12,0,.3,1.15);one(.34,.14,.19,.72);for(const s of[-1,1])k.rod([-.12+s*.06,.05,.31],[-.12+s*.06,1.1,.31],.012,c.label,4);for(let i=0;i<8;i++)k.box(.12,.016,.016,.004,c.label,{p:[-.12,.14+i*.125,.315]});k.box(.1,.16,.03,.008,c.label,{p:[.34,.09,.33]})});
def('factory',{main:NAVY,accent:YELLOW,label:WHITE},(k,c)=>{k.box(1.1,.5,.66,.04,c.main,{p:[0,.25,0]},2);for(let i=0;i<3;i++)k.ext([[-.18,0],[.18,0],[.18,.2]],.66,i%2?c.main:shade(c.main,1.5),{p:[-.365+i*.365,.49,0]},.012);
  for(const x of[-.34,-.08]){k.cyl(.075,.1,.66,c.main,{p:[x,.94,-.16]},12);k.cyl(.085,.085,.07,ORANGE,{p:[x,1.22,-.16]},12)}
  for(const[x,y,z,r]of[[-.3,1.38,-.16,.085],[-.17,1.5,-.18,.11],[.02,1.57,-.2,.13]])k.ball(r,c.label,{p:[x,y,z]},1);
  for(let i=0;i<3;i++)win(k,-.34+i*.25,.29,.338,c.accent,.14,.17);win(k,.4,.14,.338,c.accent,.17,.28);for(const z of[-.14,.14])k.box(.03,.17,.15,.008,c.accent,{p:[.558,.29,z]})});
def('mill',{main:'#fff1cc',accent:ORANGE,label:NAVY},(k,c)=>{k.lathe([[0,0],[.37,0],[.25,.92],[0,.92]],c.main,{},16);k.lathe([[.3,.9],[.27,1.02],[.16,1.15],[0,1.2]],c.accent,{},16);
  k.box(.17,.26,.05,.015,c.label,{p:[0,.13,.345],r:[-.14,0,0]});win(k,0,.52,.308,c.label,.1,.12);
  k.at({p:[0,.94,.36],r:[0,0,.4]},()=>{k.cyl(.07,.07,.14,c.label,{r:[H,0,0]},10);for(let i=0;i<4;i++)k.at({r:[0,0,i*H]},()=>{k.box(.035,.66,.03,.008,c.label,{p:[0,.33,.02]});k.box(.17,.48,.025,.008,WHITE,{p:[.095,.42,.03]});for(let n=0;n<3;n++)k.box(.17,.018,.01,.003,c.label,{p:[.095,.3+n*.12,.046]})})})});
def('dairy-plant',{main:WHITE,accent:BLUE,label:NAVY},(k,c)=>{k.box(.72,.46,.6,.03,c.main,{p:[-.3,.23,0]},1);k.box(.77,.07,.65,.02,c.accent,{p:[-.3,.49,0]});for(let i=0;i<2;i++)win(k,-.48+i*.22,.26,.31,c.accent,.13,.15);win(k,-.07,.14,.31,c.label,.14,.28);
  for(const x of[.22,.56]){k.cyl(.155,.155,.68,GREY,{p:[x,.44,-.06]},16,.03);k.lathe([[.155,0],[.1,.07],[0,.1]],c.accent,{p:[x,.78,-.06]},16);k.lathe([[.162,0],[.162,.07]],c.accent,{p:[x,.4,-.06]},16);for(const s of[-1,1])k.rod([x+s*.1,0,.04],[x+s*.1,.12,.02],.022,c.label,5)}
  k.at({p:[-.34,.52,.02]},()=>{k.lathe([[0,0],[.13,0],[.15,.04],[.15,.27],[.08,.38],[.075,.45],[0,.45]],c.main,{},14);k.cyl(.092,.092,.07,c.accent,{p:[0,.47,0]},14,.015);k.lathe([[.155,.08],[.155,.22]],c.accent,{},14)})});
def('warehouse',{main:'#ffd23f',accent:DEEP,label:WHITE},(k,c)=>{const prof=[[-.65,0],[.65,0],[.65,.36]];for(let i=1;i<=9;i++){const a=i*PI/10;prof.push([cos(a)*.65,.36+sin(a)*.22])}prof.push([-.65,.36]);
  k.ext(prof,.66,c.main,{},.02);k.surf((u,v)=>{const a=u*PI;return[cos(a)*.675,.37+sin(a)*.232,(v-.5)*.72]},14,1,c.accent,{}, {both:true});
  for(let i=0;i<3;i++){const x=-.4+i*.4;k.box(.27,.3,.03,.008,c.label,{p:[x,.17,.335]});for(let n=0;n<3;n++)k.box(.25,.015,.01,.003,c.accent,{p:[x,.09+n*.08,.354]})}k.box(1.3,.05,.14,.015,c.accent,{p:[0,.025,.4]});
  for(const[x,y]of[[.42,.09],[.53,.09],[.47,.19]])k.box(.1,.1,.1,.012,'#d9801c',{p:[x,y,.45]})});
const wheel=(k,x,y,z,r,w=.11)=>{k.cyl(r,r,w,'#0c1256',{p:[x,y,z],r:[H,0,0]},14,.025);k.cyl(r*.42,r*.42,w+.02,GREY,{p:[x,y,z],r:[H,0,0]},8)};
def('truck',{main:WHITE,accent:NAVY,label:ORANGE},(k,c)=>{k.at({r:[0,-.42,0]},()=>{k.box(.86,.58,.54,.05,c.main,{p:[-.2,.5,0]},2);k.box(.6,.16,.555,.02,c.label,{p:[-.2,.46,0]});k.box(1.34,.09,.42,.025,c.accent,{p:[.02,.19,0]});
  k.box(.38,.46,.53,.11,c.label,{p:[.49,.43,0]},2);k.box(.08,.2,.42,.025,SKY,{p:[.66,.5,0]});for(const z of[-.268,.268])k.box(.19,.18,.02,.006,SKY,{p:[.49,.5,z]});for(const z of[-.17,.17])k.ball(.038,YELLOW,{p:[.685,.29,z]},0);
  for(const x of[-.45,-.13,.48])for(const z of[-.25,.25])wheel(k,x,.15,z,.15)})});
def('ship',{main:DEEP,accent:ORANGE,label:WHITE},(k,c)=>{k.at({r:[0,-.3,0]},()=>{const hull=[[-.72,-.24],[.42,-.24],[.66,-.13],[.76,0],[.66,.13],[.42,.24],[-.72,.24]];
  k.slab(hull.map(([x,z])=>[x*.95,z*.86]),0,.1,'#d8302f',{},.02);k.slab(hull,.09,.19,c.main,{},.02);k.slab(hull.map(([x,z])=>[x*.98,z*.95]),.27,.04,c.label,{},.008);
  const cols=[c.accent,YELLOW,SKY,PINK,c.label];let n=0;for(let i=0;i<3;i++)for(const z of[-.11,.11]){const stack=1+((i+(z>0))%2);for(let j=0;j<stack;j++)k.box(.24,.13,.19,.012,cols[(n++)%4],{p:[-.14+i*.26,.375+j*.135,z]})}
  k.box(.22,.34,.4,.03,c.label,{p:[-.54,.48,0]});for(const y of[.58]){k.box(.02,.07,.34,.006,c.main,{p:[-.428,y,0]});k.box(.18,.07,.02,.006,c.main,{p:[-.54,y,.205]})}k.cyl(.055,.065,.2,c.accent,{p:[-.58,.74,0]},10,.015)})});
def('plane',{main:WHITE,accent:ORANGE,label:DEEP},(k,c)=>{k.at({p:[0,.3,0],r:[.0,-.62,.1]},()=>{k.lathe([[0,-.64],[.05,-.6],[.11,-.36],[.135,-.05],[.135,.36],[.11,.52],[.06,.6],[0,.63]],c.main,{r:[0,0,-H]},16);
  for(const s of[-1,1]){k.slab([[.18,0],[-.16,s*.66],[-.29,s*.66],[-.2,0]].map(p=>[p[0],p[1]]).sort(()=>0),-.045,.045,c.accent,{},.012);
    k.slab([[-.4,0],[-.57,s*.27],[-.65,s*.27],[-.58,0]],.0,.03,c.accent,{},.008);k.cyl(.065,.06,.2,c.label,{p:[.02,-.11,s*.27],r:[0,0,H]},12,.015)}
  k.ext([[-.42,.08],[-.58,.42],[-.69,.42],[-.6,.06]],.035,c.accent,{},.008);
  for(let i=0;i<6;i++)for(const s of[-1,1])k.disc(.022,.012,c.label,[.3-i*.1,.035,s*.133],[0,.26,s],7);k.ball(.085,c.label,{p:[.46,.07,0],s:[1,.55,1.02]},1)})});
def('train',{main:'#ff4a1a',accent:NAVY,label:YELLOW},(k,c)=>{k.at({r:[0,-.45,0]},()=>{k.box(1.5,.05,.3,.01,c.accent,{p:[0,.025,0]});
  k.box(.66,.12,.4,.03,c.accent,{p:[.38,.21,0]});k.cyl(.19,.19,.4,c.main,{p:[.48,.44,0],r:[0,0,H]},16,.03);k.cyl(.2,.2,.06,c.label,{p:[.7,.44,0],r:[0,0,H]},16,.01);k.cyl(.06,.05,.2,c.accent,{p:[.56,.68,0]},10);k.cyl(.085,.085,.05,c.label,{p:[.56,.79,0]},10);
  k.box(.3,.5,.44,.04,c.main,{p:[.14,.52,0]});k.box(.37,.07,.5,.02,c.label,{p:[.14,.8,0]});for(const z of[-.222,.222])k.box(.17,.16,.02,.006,SKY,{p:[.14,.6,z]});
  k.lathe([[.0,0],[.14,0],[0,.2]],c.accent,{p:[.73,.16,0],r:[0,0,-H],s:[.7,1,1.3]},10);
  k.box(.6,.34,.4,.04,c.label,{p:[-.38,.44,0]},1);k.box(.62,.06,.42,.02,c.accent,{p:[-.38,.63,0]});k.box(.64,.1,.36,.02,c.accent,{p:[-.38,.21,0]});for(const x of[-.54,-.38,-.22])k.box(.1,.14,.02,.006,SKY,{p:[x,.47,.202]});k.box(.14,.04,.06,.01,c.accent,{p:[-.02,.2,0]});
  for(const x of[-.57,-.2,.2,.55])for(const z of[-.19,.19])wheel(k,x,.15,z,.11,.07)})});
def('shop',{main:WHITE,accent:'#ff4a1a',label:SKY},(k,c)=>{k.at({r:[0,.12,0]},()=>{k.box(1.16,.82,.66,.04,c.main,{p:[0,.41,0]},2);k.box(1.22,.14,.72,.03,c.accent,{p:[0,.89,0]});k.box(.62,.1,.05,.012,YELLOW,{p:[0,.89,.365]});
  for(let i=0;i<7;i++)k.box(.166,.045,.3,.015,i%2?c.main:c.accent,{p:[-.498+i*.166,.62,.45],r:[.5,0,0]});
  k.box(.6,.34,.03,.01,c.label,{p:[-.2,.28,.335]});for(const x of[-.34,-.06])k.box(.025,.34,.02,.006,c.main,{p:[x,.28,.352]});k.box(.26,.45,.03,.01,NAVY,{p:[.36,.225,.335]});k.disc(.022,.02,YELLOW,[.29,.23,.355],[0,0,1],8);
  for(const[x,col]of[[-.36,ORANGE],[-.25,YELLOW],[-.14,'#e5262f'],[-.02,ORANGE]])k.ball(.052,col,{p:[x,.17,.36]},0)})});
def('house',{main:'#fff1cc',accent:'#ff4a1a',label:NAVY},(k,c)=>{k.at({r:[0,.15,0]},()=>{k.box(.82,.54,.66,.03,c.main,{p:[0,.27,0]},2);roof(k,c.main,.82,.36,.66,.53);
  const a=atan2(.38,.45);for(const s of[-1,1])k.box(.63,.065,.78,.018,c.accent,{p:[s*.232,.74,0],r:[0,0,-s*a]});
  k.box(.12,.26,.12,.02,c.accent,{p:[.22,.88,-.14]});k.box(.19,.32,.03,.01,c.label,{p:[0,.16,.335]});k.disc(.018,.02,YELLOW,[.055,.16,.353],[0,0,1],8);
  for(const x of[-.26,.26]){k.box(.18,.18,.03,.008,WHITE,{p:[x,.31,.334]});win(k,x,.31,.343,SKY,.14,.14)}win(k,0,.66,.335,SKY,.13,.12);for(const z of[-.14,.16])k.box(.03,.16,.16,.008,SKY,{p:[.412,.3,z]})})});
def('fridge',{main:ORANGE,accent:WHITE,label:'#a83c00'},(k,c)=>{k.at({r:[0,.12,0]},()=>{k.box(.66,1.22,.56,.11,c.main,{p:[0,.66,0]},2);k.box(.668,.025,.568,.008,c.label,{p:[0,.86,0]});for(const[y,h]of[[1.04,.22],[.6,.34]])k.box(.055,h,.07,.022,c.accent,{p:[-.21,y,.305]});
  for(const x of[-.23,.23])k.box(.09,.06,.4,.02,NAVY,{p:[x,.03,0]});k.box(.15,.12,.02,.006,YELLOW,{p:[.1,1.08,.283],r:[0,0,.1]});k.disc(.045,.02,SKY,[.14,.64,.284],[0,0,1],10);k.disc(.04,.02,PINK,[.03,.54,.284],[0,0,1],10)})});
def('office-tower',{main:DEEP,accent:YELLOW,label:WHITE},(k,c)=>{k.box(.56,1.38,.56,.04,c.main,{p:[0,.69,0]},2);for(let j=0;j<6;j++)for(let i=0;i<3;i++){const o=-.16+i*.16,y=.34+j*.17,lit=(i*3+j*5)%7?c.accent:SKY;k.box(.09,.11,.02,.003,lit,{p:[o,y,.283]},1);if(j%1===0&&i!==1)k.box(.02,.11,.09,.003,lit,{p:[.283,y,o*.9]},1)}
  k.box(.64,.07,.64,.02,c.label,{p:[0,1.41,0]});k.box(.28,.12,.28,.02,c.main,{p:[0,1.5,0]});k.rod([0,1.55,0],[0,1.78,0],.014,c.label,6);k.box(.22,.17,.03,.006,SKY,{p:[0,.09,.285]});k.box(.3,.035,.13,.01,c.label,{p:[0,.21,.33]})});
