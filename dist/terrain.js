import * as T from './three.module.js';
export const W=641,H=513,D=14.51,ORIGIN=[-111.6430664,40.5749783],BASE=2200;
const MW=2334,MH=1834,OX=3100,OZ=2400,TILE=384;
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
async function inflate(data){return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()}
export class Terrain {
 constructor(data){if(data.length!==W*H)throw Error('Invalid elevation grid');this.data=data;this.fine=new Map();this.packs=new Map();this.tiles=new Map();this.scene=null;this.mobile=false;this.lowQuality=false;this.lastFocus=null;this.queue=[];}
 async detail(){try{let [a,b,c]=await Promise.all([fetch('mesh.bin'),fetch('cover.bin'),fetch('crags/manifest.json')]);if(!a.ok||!b.ok||!c.ok)throw Error('detail unavailable');let z=new Int16Array(await inflate(await a.arrayBuffer()));if(z.length!==MW*MH)throw Error('invalid 3DEP');for(let j=0;j<MH;j++)for(let i=1;i<MW;i++)z[j*MW+i]+=z[j*MW+i-1];for(let i=MW;i<z.length;i++)z[i]+=z[i-MW];this.high=Float32Array.from(z,n=>n/4);this.cover=new Uint8Array(await b.arrayBuffer());if(this.cover.length!==2*W*H)this.cover=null;this.manifest=await c.json();return true}catch(e){console.warn('High-resolution terrain unavailable',e);return false}}
 geo(lon,lat){return [(lon-ORIGIN[0])*5825*D,(ORIGIN[1]-lat)*7665*D]}
 inverse(x,z){return [ORIGIN[0]+x/(5825*D),ORIGIN[1]-z/(7665*D)]}
 sample(data,w,h,u,v){u=clamp(u,0,w-1.0001);v=clamp(v,0,h-1.0001);let i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*w+i;return mix(mix(data[k],data[k+1],f),mix(data[k+w],data[k+w+1],f),g)}
 coarse(x,z){return this.sample(this.data,W,H,x/D+320,z/D+256)}
 rawHigh(x,z){let a=(x+OX-.5)/3,b=(z+OZ-.5)/3;if(!this.high||a<0||b<0||a>=MW-1||b>=MH-1)return this.coarse(x,z);return this.sample(this.high,MW,MH,a,b)}
 baseHeight(x,z){let a=(x+OX-.5)/3,b=(z+OZ-.5)/3;if(!this.high||a<0||b<0||a>=MW-1||b>=MH-1)return this.coarse(x,z);let edge=Math.min(a,b,MW-1-a,MH-1-b);return mix(this.coarse(x,z),this.rawHigh(x,z),smooth(0,10,edge))}
 key(x,z){return Math.floor((x+OX-.5)/TILE)+','+Math.floor((z+OZ-.5)/TILE)}
 resolution(x,z){let t=this.fine.get(this.key(x,z));if(t?.data)return 1;let a=(x+OX-.5)/3,b=(z+OZ-.5)/3;return this.high&&a>=0&&a<MW-1&&b>=0&&b<MH-1?3:14.51}
 elevation(x,z){let t=this.fine.get(this.key(x,z));if(t?.data){let a=x-t.x,b=z-t.z;if(a>=0&&b>=0&&a<=384&&b<=384)return this.sample(t.data,385,385,a,b)}return this.baseHeight(x,z)}
 y(x,z){return this.elevation(x,z)-BASE}
 slope(x,z){let d=this.resolution(x,z)===1?2:4.5;return new T.Vector2((this.y(x+d,z)-this.y(x-d,z))/(2*d),(this.y(x,z+d)-this.y(x,z-d))/(2*d))}
 coverAt(x,z){let i=clamp(Math.round(x/D+320),0,W-1),j=clamp(Math.round(z/D+256),0,H-1),k=j*W+i;return this.cover?[this.cover[k]/255,this.cover[k+W*H]/255]:[0,0]}
 point(lon,lat,offset=0){let [x,z]=this.geo(lon,lat);return new T.Vector3(x,this.y(x,z)+offset,z)}
 async loadTile(key){if(!this.manifest?.[key])return;if(this.fine.has(key))return this.fine.get(key)?.promise;let record={};this.fine.set(key,record);record.promise=(async()=>{try{let [p,start,len]=this.manifest[key];if(!this.packs.has(p))this.packs.set(p,fetch('crags/crag'+p+'.bin').then(r=>{if(!r.ok)throw Error('tile failed');return r.arrayBuffer()}));let arr=await this.packs.get(p),res=new Int16Array(await inflate(arr.slice(start,start+len)));if(res.length!==385*385)throw Error('bad tile');let [x,z]=key.split(',').map(Number);x=x*TILE-OX+.5;z=z*TILE-OZ+.5;let data=new Float32Array(res.length);
 for(let b=0;b<385;b++)for(let a=0;a<385;a++){let k=b*385+a,wx=x+a,wz=z+b,base=this.rawHigh(wx,wz);if(!a||a===384||!b||b===384)base=this.baseHeight(wx,wz);else base+=res[k]/8;data[k]=base;}
 Object.assign(record,{x,z,data});let tile=this.tiles.get(key);if(tile){tile.dirty=true;this.queue.push(tile)}return record;
 }catch(e){this.fine.delete(key);console.warn('Detail tile unavailable',key);return null}})();return record.promise}
 async prefetch(x,z,radius=1){let [a,b]=this.key(x,z).split(',').map(Number);let requests=[];for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++)requests.push(this.loadTile((a+i)+','+(b+j)));await Promise.all(requests)}
 mesh(scene,mobile=false){this.scene=scene;this.mobile=mobile;let photo=new T.TextureLoader().load('naip.jpg');photo.colorSpace=T.SRGBColorSpace;photo.anisotropy=4;let m=new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
 m.onBeforeCompile=s=>{s.uniforms.terrainPhoto={value:photo};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wSnow;').replace('#include <begin_vertex>','#include <begin_vertex>\nwSnow=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wSnow;\nuniform sampler2D terrainPhoto;\nfloat snowHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat snowNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(snowHash(i),snowHash(i+vec2(1,0)),f.x),mix(snowHash(i+vec2(0,1)),snowHash(i+1.),f.x),f.y);}')
 .replace('#include <color_fragment>','#include <color_fragment>\nfloat granular=snowNoise(wSnow.xz*2.5);float drift=snowNoise(wSnow.xz*.21);float ripple=snowNoise(wSnow.xz*vec2(.07,.32));vec2 photoUV=vec2(wSnow.x/9286.4+.5,.5-wSnow.z/7429.12);vec3 photoColor=texture2D(terrainPhoto,clamp(photoUV,0.,1.)).rgb;float photoLight=dot(photoColor,vec3(.28,.6,.12));float mixAmt=mix(.12,.50,smoothstep(35.,650.,length(vViewPosition)));diffuseColor.rgb*=mix(1.,.38+.72*photoLight,mixAmt);diffuseColor.rgb *= .90+.12*drift+.045*ripple+.035*granular;');};this.material=m;
 // Use the original grid bounds, with 384 m cells aligned to the 1 m USGS packs.
 const west=-320*D,east=320*D,north=-256*D,south=256*D;
 let i0=Math.floor((west+OX-.5)/TILE),i1=Math.ceil((east+OX-.5)/TILE),j0=Math.floor((north+OZ-.5)/TILE),j1=Math.ceil((south+OZ-.5)/TILE);
 for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){let x=i*TILE-OX+.5,z=j*TILE-OZ+.5,k=i+','+j;let tile={k,x,z,x0:Math.max(west,x),z0:Math.max(north,z),x1:Math.min(east,x+TILE),z1:Math.min(south,z+TILE),level:0,dirty:false};this.tiles.set(k,tile);this.rebuild(tile,48)}
 }
 rebuild(tile,step){if(tile.mesh){this.scene.remove(tile.mesh);tile.mesh.geometry.dispose()}let {x0,z0,x1,z1}=tile,nx=Math.max(1,Math.ceil((x1-x0)/step)),nz=Math.max(1,Math.ceil((z1-z0)/step)),verts=[],colors=[],normals=[],indices=[];
 const snow=new T.Color('#eef5fc'),blue=new T.Color('#b2c8d7'),rock=new T.Color('#676c70'),rockBright=new T.Color('#a9a9a6');let stride=nx+1;
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){let x=mix(x0,x1,i/nx),z=mix(z0,z1,j/nz),y=this.y(x,z),grad=this.slope(x,z),s=grad.length(),cov=this.coverAt(x,z),noise=(Math.sin(x*.13)*Math.cos(z*.15)+1)*.5,c=snow.clone().lerp(blue,clamp(s*.13+cov[0]*.07,0,.27));let exposed=clamp(smooth(.7,1.45,s)*(.25+.48*cov[1]+.27*noise)+cov[1]*.22,0,.91);c.lerp(rock.clone().lerp(rockBright,noise*.55),exposed);verts.push(x,y,z);colors.push(c.r,c.g,c.b);let nn=Math.hypot(grad.x,1,grad.y);normals.push(-grad.x/nn,1/nn,-grad.y/nn)}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let a=j*stride+i,b=a+stride;indices.push(a,b,a+1,a+1,b,b+1)}
 // Vertical skirts seal small cracks where neighboring levels meet.
 function skirt(edge){let begin=verts.length/3;for(let vi of edge){let k=vi*3;verts.push(verts[k],verts[k+1]-Math.max(4,step*.7),verts[k+2]);colors.push(colors[k],colors[k+1],colors[k+2]);normals.push(normals[k],normals[k+1],normals[k+2])}for(let j=0;j<edge.length-1;j++){let a=edge[j],b=edge[j+1],c=begin+j,d=c+1;indices.push(a,c,b,b,c,d)}}
 skirt(Array.from({length:stride},(_,i)=>i));skirt(Array.from({length:nz+1},(_,i)=>i*stride+nx));skirt(Array.from({length:stride},(_,i)=>nz*stride+nx-i));skirt(Array.from({length:nz+1},(_,i)=>(nz-i)*stride));
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setIndex(indices);tile.mesh=new T.Mesh(g,this.material);this.scene.add(tile.mesh);tile.level=step;tile.dirty=false;}
 desired(tile,x,z){let dx=Math.max(tile.x0-x,0,x-tile.x1),dz=Math.max(tile.z0-z,0,z-tile.z1),d=Math.hypot(dx,dz),fine=this.fine.get(tile.k)?.data;
 if(this.lowQuality){if(d<30)return 3;if(d<200)return 6;if(d<700)return 12;if(d<1500)return 24;return 48}if(d<30&&fine)return this.mobile?3:2;if(d<180)return 3;if(d<550)return 6;if(d<1150)return 12;if(d<2200)return 24;return 48}
 refresh(x,z,immediate=false){if(!this.scene)return;let key=this.key(x,z);if(key!==this.lastFocus){this.lastFocus=key;this.prefetch(x,z,1);this.queue=[];for(let t of this.tiles.values()){let d=this.desired(t,x,z);if(t.level!==d||t.dirty)this.queue.push(t)}this.queue.sort((a,b)=>Math.hypot(a.x+192-x,a.z+192-z)-Math.hypot(b.x+192-x,b.z+192-z))}
 if(!this.queue.length)return;let count=immediate?this.queue.length:2;for(let i=0;i<count&&this.queue.length;i++){let t=this.queue.shift(),step=this.desired(t,x,z);if(t.level!==step||t.dirty)this.rebuild(t,step)}
 }
}
