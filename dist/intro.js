// Opening flyover: golden-hour cinematic over Snowbird and Alta, peak labels, snowfall,
// a gradient sky dome and a procedural backdrop ring that hides the edge of the DEM.
import {W,H,D,BASE,clamp} from './terrain.js';

// Summits located as local highs in the DEM; heights are published summit elevations.
const PEAKS=[
 {name:'Hidden Peak',ft:'11,000',x:-174,z:1567,resort:'Snowbird'},
 {name:'American Fork Twin Peaks',ft:'11,489',x:-1161,z:2568,resort:''},
 {name:'Mount Baldy',ft:'11,068',x:406,z:769,resort:'Alta'},
 {name:'Sugarloaf',ft:'11,051',x:1538,z:1001,resort:'Alta'},
 {name:"Devil's Castle",ft:'10,920',x:2394,z:1045,resort:'Alta'}
];
// Camera keyframes: [camX, camY, camZ, lookX, lookY, lookZ, caption]. Y is game height (elevation - BASE).
const KEYS=[
 [-3300,1250,-2500, -600,900,700,  ['SNOWBIRD','Little Cottonwood Canyon']],
 [-1900,900,-1000, -174,1100,1567, ['SNOWBIRD','The Cirque and Hidden Peak']],
 [-900,1250,300,   -174,1150,1567, ['HIDDEN PEAK','11,000 ft']],
 [-950,1550,1350,  -1161,1250,2568,['AMERICAN FORK TWIN PEAKS','11,489 ft']],
 [200,1560,1450,   2394,1100,1045, ['THE RIDGE TO ALTA','Mount Baldy and Sugarloaf']],
 [1350,1150,-350,  1538,1150,1001, ['ALTA','Albion Basin and Sugarloaf']],
 [2500,1250,-1300, 2394,1050,1045, ['ALTA',"Devil's Castle · 10,920 ft"]],
 [2900,1500,-2300, -300,900,500,   ['SNOWBIRD & ALTA','Two resorts · one canyon']],
 [0,1750,-3300,    -200,800,600,   ['WASATCH FREERIDE','Real terrain · USGS 3DEP']]
];
const LOOP=96; // seconds for one full flyover

const SKY_V=`varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`;
const SKY_F=`uniform vec3 sunDir;uniform float warm;varying vec3 vDir;
void main(){vec3 d=normalize(vDir);float h=clamp(d.y,-.2,1.);
 vec3 zenith=mix(vec3(.20,.42,.72),vec3(.13,.30,.62),warm);
 vec3 horizon=mix(vec3(.70,.82,.92),vec3(.98,.84,.72),warm);
 float s=max(dot(d,normalize(sunDir)),0.);
 vec3 glowCol=mix(vec3(1.,.96,.88),vec3(1.,.72,.45),warm);
 vec3 c=mix(horizon,zenith,pow(max(h,0.),.55));
 c=mix(c,glowCol,pow(s,4.)*(.25+.55*warm)*(1.-h*.6));
 c+=glowCol*pow(s,600.)*1.6;
 c=mix(c,horizon*.95,smoothstep(.05,-.2,h));
 gl_FragColor=vec4(c,1.);}`;

function hash(x,z){let s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)}
function vnoise(x,z){let i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j;f=f*f*(3-2*f);g=g*g*(3-2*g);let a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return a+(b-a)*f+(c-a)*g+(a-b-c+d)*f*g}
function ridged(x,z){let v=0,a=1,f=1/2200,n=0;for(let o=0;o<5;o++){v+=a*(1-Math.abs(vnoise(x*f,z*f)*2-1));n+=a;a*=.5;f*=2.1}return v/n}

export class Intro{
 constructor({T,scene,camera,terrain,nature,renderer,sun,hemi}){
  Object.assign(this,{T,scene,camera,terrain,nature,renderer,sun,hemi});
  this.on=true;this.t=8;this.natureT=0;this.lastCap=-1;
  this.save={hemiCol:hemi.color.clone(),sunPos:sun.position.clone(),sunCol:sun.color.clone(),sunI:sun.intensity,hemiI:hemi.intensity,fog:scene.fog.density,fogCol:scene.fog.color.clone(),exp:renderer.toneMappingExposure};
  this.sky();this.backdrop();this.snow();this.curves();this.labels();this.setLook(true);
 }
 sky(){const T=this.T;this.skyMat=new T.ShaderMaterial({vertexShader:SKY_V,fragmentShader:SKY_F,uniforms:{sunDir:{value:new T.Vector3()},warm:{value:1}},side:T.BackSide,depthWrite:false,fog:false});
  this.skyMesh=new T.Mesh(new T.SphereGeometry(13000,32,16),this.skyMat);this.skyMesh.renderOrder=-1;this.skyMesh.frustumCulled=false;this.scene.add(this.skyMesh);this.scene.background=null}
 // Procedural ring of distant ranges, starting at the DEM border height so the terrain edge never shows.
 backdrop(){const T=this.T,t=this.terrain,hx=320*D-2,hz=256*D-2,N=96,ring=[0,60,250,700,1600,3200,6000,10000],pos=[],col=[],idx=[];
  let border=[];for(let i=0;i<N;i++)border.push([-hx+2*hx*i/N,-hz]);for(let i=0;i<N;i++)border.push([hx,-hz+2*hz*i/N]);for(let i=0;i<N;i++)border.push([hx-2*hx*i/N,hz]);for(let i=0;i<N;i++)border.push([-hx,hz-2*hz*i/N]);
  const snow=new T.Color('#eef4fa'),shade=new T.Color('#9fb6c9'),rock=new T.Color('#6f7f8c'),c=new T.Color();
  for(const [bx,bz] of border){let len=Math.hypot(bx,bz),dx=bx/len,dz=bz/len,edge=t.y(bx,bz)-1.5;
   for(const r of ring){let x=bx+dx*r,z=bz+dz*r,m=ridged(x,z),far=2250+m*m*1500-BASE,k=clamp(r/1400,0,1);k=k*k*(3-2*k);let y=edge+(far-edge)*k-(r>0?Math.min(r*.02,40):0);pos.push(x,y,z);
    let steep=clamp((m-.55)*2.2,0,1);c.copy(snow).lerp(shade,clamp(.25+hash(x*.01,z*.01)*.35,0,1)).lerp(rock,steep*.55*k);col.push(c.r,c.g,c.b)}}
  const R=ring.length,B=border.length;for(let i=0;i<B;i++){let a=i*R,b=((i+1)%B)*R;for(let j=0;j<R-1;j++)idx.push(a+j,b+j,a+j+1,b+j,b+j+1,a+j+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  this.ring=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide}));this.scene.add(this.ring)}
 snow(){const T=this.T,n=1800,p=new Float32Array(n*3);for(let i=0;i<n*3;i++)p[i]=(Math.random()-.5)*160;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));
  const cv=document.createElement('canvas');cv.width=cv.height=32;const x=cv.getContext('2d'),gr=x.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.4,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,32,32);
  this.flakes=new T.Points(g,new T.PointsMaterial({size:.55,map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,opacity:.9,fog:false}));this.flakes.frustumCulled=false;this.flakeData=p;this.scene.add(this.flakes)}
 curves(){const T=this.T,P=KEYS.map(k=>new T.Vector3(k[0],k[1],k[2])),L=KEYS.map(k=>new T.Vector3(k[3],k[4],k[5]));
  this.camCurve=new T.CatmullRomCurve3(P,true,'centripetal');this.lookCurve=new T.CatmullRomCurve3(L,true,'centripetal');this.look=new T.Vector3()}
 labels(){this.el=document.getElementById('peakLabels');this.peaks=PEAKS.map(p=>{let d=document.createElement('div');d.className='peak';d.innerHTML=`<b></b><span></span>`;d.querySelector('b').textContent=p.name;d.querySelector('span').textContent=p.ft+' FT';this.el.append(d);
  return {...p,el:d,v:new this.T.Vector3(p.x,this.terrain.y(p.x,p.z)+30,p.z)}})}
 setLook(intro){const s=this.save,sun=this.sun,T=this.T;
  if(intro){sun.position.set(-3200,1900,1500);sun.color.set('#ffcf98');sun.intensity=3.6;this.hemi.intensity=.82;this.hemi.color.set('#b9d3f5');this.scene.fog.density=.000115;this.scene.fog.color.set('#e2d6cf');this.renderer.toneMappingExposure=1.02;this.skyMat.uniforms.warm.value=1}
  else{sun.position.copy(s.sunPos);sun.color.copy(s.sunCol);sun.intensity=s.sunI;this.hemi.intensity=s.hemiI;this.hemi.color.copy(s.hemiCol);this.scene.fog.density=s.fog;this.scene.fog.color.copy(s.fogCol);this.renderer.toneMappingExposure=s.exp;this.skyMat.uniforms.warm.value=0}
  this.skyMat.uniforms.sunDir.value.copy(sun.position).normalize();this.flakes.visible=intro;this.el.hidden=!intro}
 start(){this.on=true;this.setLook(true);document.body.classList.add('intro');this.lastCap=-1}
 stop(){this.on=false;this.setLook(false);document.body.classList.remove('intro')}
 update(dt){const T=this.T,t=this.terrain,cam=this.camera;this.t+=dt;let u=(this.t/LOOP)%1;
  let p=this.camCurve.getPoint(u),q=this.lookCurve.getPoint(u);
  // Keep clearance above terrain at the camera and a little ahead of it.
  let ahead=this.camCurve.getPoint((u+.006)%1),clear=Math.max(t.y(p.x,p.z),t.y(ahead.x,ahead.z),t.y((p.x+q.x)/2,(p.z+q.z)/2)-40)+130;p.y=Math.max(p.y,clear);
  if(!this.ready){cam.position.copy(p);this.look.copy(q);this.ready=true}
  cam.position.lerp(p,1-Math.exp(-dt*3));this.look.lerp(q,1-Math.exp(-dt*2.2));cam.lookAt(this.look);
  cam.fov+=(58-cam.fov)*Math.min(1,dt*2);cam.updateProjectionMatrix();
  this.skyMesh.position.copy(cam.position);
  // Stream terrain detail toward the point the camera looks at.
  let fx=clamp(this.look.x,-4500,4500),fz=clamp(this.look.z,-3600,3600);t.refresh(fx,fz);this.natureT+=dt;if(this.natureT>1.2){this.nature.refresh(fx,fz);this.natureT=0}
  // Snowfall around the camera.
  const f=this.flakeData;for(let i=0;i<f.length;i+=3){f[i+1]-=dt*(3+(i%7));f[i]+=Math.sin(this.t*.6+i)*dt*.8;if(f[i+1]<-80)f[i+1]+=160}this.flakes.position.copy(cam.position);this.flakes.geometry.attributes.position.needsUpdate=true;
  // Captions follow the keyframe the camera is passing.
  let k=Math.round(u*KEYS.length)%KEYS.length;if(k!==this.lastCap){this.lastCap=k;let [a,b]=KEYS[k][6],c=document.getElementById('introCaption');c.classList.remove('show');void c.offsetWidth;c.querySelector('b').textContent=a;c.querySelector('span').textContent=b;c.classList.add('show')}
  // Project peak labels.
  const used=[];for(const pk of this.peaks){let d=pk.v.distanceTo(cam.position),v=pk.v.clone().project(cam),x=(v.x*.5+.5)*innerWidth,y=(.5-v.y*.5)*innerHeight;
   let ok=v.z<1&&v.z>-1&&d<7500&&x>60&&x<innerWidth-60&&y>80&&y<innerHeight-60&&!used.some(q=>Math.abs(q[0]-x)<150&&Math.abs(q[1]-y)<40);
   // Hide a label when a ridge blocks the line of sight.
   if(ok){for(let s=.15;s<.95;s+=.1){let px=cam.position.x+(pk.v.x-cam.position.x)*s,pz=cam.position.z+(pk.v.z-cam.position.z)*s,py=cam.position.y+(pk.v.y-cam.position.y)*s;if(t.y(px,pz)>py+8){ok=false;break}}}
   pk.el.classList.toggle('show',ok);if(ok){used.push([x,y]);pk.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`}}
 }
 // Keep the sky centered on the camera in normal play too.
 follow(){this.skyMesh.position.copy(this.camera.position)}
}
