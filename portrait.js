// A three-dimensional contour portrait. The eyes are the vertical origin.
// Only the dimensions of the stylized model live here.
const Portrait=(()=>{
  const { PI,cos,sin,exp,abs,pow,min,max }=Math;
  const tau=2*PI;
  const clamp=v=>min(1,max(0,v));
  const mix=(a,b,f)=>a+(b-a)*f;
  const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
  const g=(v,r)=>exp(-v*v/(2*r*r));

  // Smooth, monotone cubic tangents keep the nose, lips and throat
  // within the outline of each pair of control points.
  function loft(table){
    const slopes=table.map((row,i)=>row.slice(1).map((_,k)=>{
      const lo=table[max(i-1,0)],hi=table[min(i+1,table.length-1)];
      const l=(row[k+1]-lo[k+1])/(row[0]-lo[0]||1);
      const r=(hi[k+1]-row[k+1])/(hi[0]-row[0]||1);
      if(!i)return r;
      if(i===table.length-1)return l;
      return l*r>0 ? 2*l*r/(l+r) : 0;
    }));
    return (v,k=0)=>{
      let j=0;
      while(j<table.length-2 && table[j+1][0]<v)j++;
      const a=table[j],b=table[j+1],len=b[0]-a[0],t=clamp((v-a[0])/len);
      return mix(a[k+1],b[k+1],t*t*(3-2*t))+len*t*(1-t)*((1-t)*slopes[j][k]-t*slopes[j+1][k]);
    };
  }
  // Breadth, centre, front plane, back, jaw and nape at each height.
  const body=loft([
    [-112.35,.2,-.3,0,-.6,-112.35,-112.35],[-110.2,17,-1,22,-20,-110.2,-110.2],
    [-106,30,-2,37,-35,-106,-106],[-100,41,-3,51,-49,-100,-100],
    [-91,53,-5,64,-61,-91,-91],[-80,61,-6,71.2,-71,-80,-80],
    [-68,66,-7,75.2,-78,-68,-68],[-55,70,-8,79.3,-83,-55,-55],
    [-41,71.8,-8,82.8,-86,-41,-41],[-29,72,-8,84.6,-87.5,-29,-29],
    [-19,71,-7,84.6,-87,-19,-19],[-13,70.3,-7,81.6,-87,-13,-13],
    [-6,69,-6,75.4,-87,-6,-6],[2,68.6,-6,70.1,-86.5,2,2],
    [13,69.2,-5.7,71.3,-85,13,13],[25,68,-5,71.4,-82,25,24],
    [35,66.2,-6.5,71.8,-78,34,32],[44,64,-7,74,-74,42,38],
    [53,62,-7,75.7,-69,50,45],[57,60.9,-8,74.9,-67,53,48],
    [64,59.2,-9,73.2,-63,57,51],[71,56.3,-10,70.2,-60,60,54],
    [79,51.2,-11,71.7,-57.7,64,58],[85,46.2,-12,70.1,-56,67,61],
    [90,43,-13,66,-55,70,64],[94,39.7,-14,56.6,-54,73,67],
    [99,36.8,-15,43,-54,77,71],[105,35.6,-16,32,-54.4,83,77],
    [115,35.2,-18,22.2,-55.2,97,90],[128,37,-20,15.2,-57,113,105],
    [140,41,-21,14.4,-63,130,123],[155,51,-19,20,-72,149,148]
  ]);
  // Individual sagittal curves for brow, bridge, tip, philtrum, lips and chin.
  const silhouette=loft([
    [-112.35,0],[-108.9,28.1],[-102,47.3],[-94.5,59.3],[-84.6,68.78],[-74.7,74.55],
    [-65.8,76.4],[-55.5,79.1],[-43.5,82.2],[-31.5,84.3],[-23,85.3],[-17,85.3],
    [-12.7,84.6],[-7.5,81.85],[-2.7,80.24],[1,80.3],[4.5,81.5],[11.3,84.6],
    [17.5,88.36],[22.6,92.8],[26,95.2],[27.7,95.4],[30.1,94.9],[32.5,93.15],
    [35.3,89.4],[37,85.6],[39.4,84.42],[43.8,83.9],[47.3,84.4],[51,85.4],
    [52.7,84.93],[54.8,82.88],[56.85,78.25],[59.25,80],[62,81.16],
    [64,80.34],[65.75,76.71],[67.8,73.97],[70.6,72.95],[75,73.8],[78.8,73.9],
    [83.2,72.95],[86.3,71.23],[89.4,68.15],[91.44,63.01],[92.5,57.8]
  ]);
  // Run below the chin and then down the neck.
  const frontHeight=loft([[86,86],[89.4,89.4],[91.5,91.4],[94,92.5],
    [99,91.6],[105,93.6],[115,104.7],[128,119.7],[140,133.7],[155,149]]);
  const sampling=loft([[0,-112.32],[.04,-109],[.15,-80],[.34,-19],[.425,3],[.54,34],
    [.63,53],[.692,65],[.78,87],[.854,102],[1,149]]);
  const cols=288, rows=160;
  const vertices=new Float32Array(cols*rows*3);
  const stroke=new Float32Array(cols*rows);
  const ts=[];
  for(let i=0;i<rows;i++){
    const v=sampling(i/(rows-1));
    ts.push(v);
    const w=body(v),m=body(v,1),f=body(v,2),b=body(v,3),ys=body(v,4),yb=body(v,5);
    const yf=v<86?v:frontHeight(v);
    for(let j=0;j<cols;j++){
      const a=tau*j/cols,c=cos(a), s=sin(a), front=max(0,c), rear=max(0,-c);
      const x=w*s;
      let y=ys+(yf-ys)*pow(front,1.56)+(yb-ys)*rear*rear;
      let z=m+(f-m)*front*(1+(.145*g(v-8,43)+.175*g(v-73,15))*(1-front*front))+(b-m)*rear;
      let weight=1;
      if(c>0 && v<95){
        const u=abs(x), socket=u-32.25;
        const lid=v-.55+.011*socket*socket+.062*socket;
        const corner=g(socket,11.1);
        // Slightly rising, closed eyelids, a defined upper orbital rim,
        // and a long cheek plane falling away from the outer corner.
        y+=corner*(2.24*g(lid+1.6,5.6)-1.12*g(lid+11,5));
        y-=1.65*g(u-40,15)*g(v-20,10);
        y-=(2.84*g(v-28,8.5)+.6*g(v-16,16))*g(x,7.8);
        y+=.81*g(v-35,6.1)*g(u-12,4);
        y-=1.12*g(v-53.6,4.1)*g(u-7,5);
        y+=.55*g(u,3.2)*g(v-52.4,4.5)+1.08*g(u,12.5)*g(v-61.2,3.8);
        y+=1.17*g(v-57,4.3)*g(u-21,6.5);
        // Keep the side profile independent of the width of each feature.
        const width=mix(mix(22,7.98,smooth(-21,2,v)),mix(15.7,22,smooth(63,80,v)),smooth(34.5,44.5,v));
        const shape=1-smooth(90,95,v);
        const radial=g(u,width+1.27*g(v-27,6));
        z+=(silhouette(y)-f)*radial*shape;
        const side=1-g(u,5.5);
        const brow=v+15.2+2.35*g(socket-4,10.5)-.072*socket;
        z+=side*(1.91*g(brow,5.2)*g(socket,17)-6.64*g(v+2,9.6)*g(socket,16.3));
        z+=5.76*g(lid+3,3.6)*g(socket,10.4)+1.58*g(lid-3.1,2.1)*corner;
        z-=1.18*g(lid,1.25)*corner+1.5*g(v+5,9)*g(u-14,4.2);
        // Nose wings and the curve beneath the tip.
        z+=6.35*g(v-33.8,4.2)*g(u-12.5,3.55)-1.9*g(v-35.9,1.44)*g(u-9,3.3);
        z+=.47*g(v-45,4.6)*g(u-3.2,1.35);
        z+=4.97*g(u-37,15.5)*g(v-18.5,12)-1.85*g(u-38,10.4)*g(v-44,14.5);
        z-=2.49*g(u-22,4.7)*g(v-57,2.78);
        z-=2.1*g(u-42,18)*g(v+13,13);
        const crease=v-56.2-.84*g(u,3)-.003*u*u;
        weight+=1.91*g(crease,1.16)*g(u,17.1)+2.8*g(lid,1.25)*corner;
        weight+=1.54*g(v-35.4,1.19)*g(u-9.4,3.5)+1.33*g(brow,1.76)*g(socket,14.1);
        weight+=.59*g(u-8.5,2.9)*g(v-20,10.6)+.36*g(u,14.6)*g(v-62,3.4);
      }
      const idx=i*cols+j;
      vertices.set([x,y,z],idx*3);
      // Keep the closely spaced strands under the jaw legible.
      stroke[idx]=weight*(1-.14*smooth(25,57,y)*smooth(102,68,y)*smooth(90,62,z));
    }
  }
  const source=vertices.slice(), pigment=stroke.slice();
  for(let i=0;i<rows;i++){
    const v=ts[i];
    for(let j=0;j<cols;j++){
      const a=j*tau/cols,c=cos(a);
      const idx=i*cols+j;
      const back=smooth(.94,-.63,c);
      const flow=-18*sin(2*a+.21)*g(v+9,66)+16*sin(a*3+.56+v*.01)*g(v+6,62);
      // Keep adjacent parallels in order even at the crest of the wave.
      const newRow=min(rows-1,max(0,i+.525*flow*back*smooth(-112,-13,v)*smooth(149,46,v)));
      const l=Math.floor(newRow), h=Math.min(l+1,rows-1), f=newRow-l;
      for(let k=0;k<3;k++)vertices[idx*3+k]=mix(source[(l*cols+j)*3+k],source[(h*cols+j)*3+k],f);
      stroke[idx]=mix(pigment[l*cols+j],pigment[h*cols+j],f);
    }
  }
  return {vertices,stroke,rows,cols,ts};
})();

// The camera and the paths share a single reference frame. We move
// the eye forward, through the near side of the head, along an axis
// that starts just above the eye line.
function makePortrait(){
  const {vertices,stroke,rows,cols}=Portrait;
  const {max,min,sin,cos,abs,sqrt,PI}=Math;
  const project=Threads.project;
  const lerp=(a,b,t)=>a+(b-a)*t;
  function smooth(a,b,t){
    const v=max(0,min(1,(t-a)/(b-a)));
    return v*v*(3-2*v);
  }
  // A small depth field fades occluded outlines. Otherwise the far
  // cheek and the neck can cut through a nearer eyelid or jaw.
  const grid=180;
  const depthField=new Float32Array(grid*grid);
  const splats=new Int32Array(vertices.length/3);
  const lowerEdge=new Float32Array(512), edgeDepth=new Float32Array(512);
  const points=new Float32Array(vertices.length);
  const projected=new Float32Array(vertices.length);
  const radii=new Float32Array(vertices.length/3);
  const steps=[[0,740],[.09,683],[.20,474],[.30,237],[.40,119],[.50,46],[.60,-41],[.69,-120],[.735,-141],[.76,-142]];
  function distance(t) {
    let i=0;
    while(i<steps.length-2 && t>steps[i+1][0])i++;
    const a=steps[max(0,i-1)], b=steps[i], c=steps[i+1], d=steps[min(steps.length-1,i+2)];
    const L=c[0]-b[0], k=min(1,(t-b[0])/L);
    const l=i===0?0:(c[1]-a[1])/(c[0]-a[0]);
    const r=(d[1]-b[1])/(d[0]-b[0]);
    return lerp(b[1],c[1],k*k*(3-2*k))+L*k*(1-k)*((1-k)*l-k*r);
  }
  function camera(box,pose,w,h,t){
    const size=box.size, aim=smooth(0,.334,t);
    const matrix=project(pose[0]+aim*.085,pose[1]-aim*.215,pose[2]+aim*.045);
    const dx=-matrix[1]*46, dy=-matrix[4]*46, dz=-matrix[7]*46;
    const eye=distance(t), lens=size*740/264;
    const pan=smooth(0,.307,t);
    const cx=lerp(box.x,w*.5,pan),cy=lerp(box.y,h*.506,pan);
    const wall=eye-dz*(1-aim);
    return {
      t,w,h,size,matrix,eye,lens,wall,dx,dy,dz,cx,cy,aim,
      centerX:cx+(1-aim)*dx*lens/wall,
      centerY:cy+(1-aim)*dy*lens/wall,
      open:smooth(.145,.394,t)
    };
  }
  function extendEdge(i,j){
    const l=1940/(1940-points[i+2]), r=1940/(1940-points[j+2]);
    const a=256+points[i]*l*2,b=256+points[j]*r*2;
    const hi=max(a,b);
    for(let idx=Math.ceil(min(a,b));idx<=hi;idx++){
      const t=(idx-a)/(b-a||1),bottom=lerp(points[i+1]*l,points[j+1]*r,t);
      if(bottom>lowerEdge[idx]){
        lowerEdge[idx]=bottom;
        edgeDepth[idx]=lerp(points[i+2],points[j+2],t);
      }
    }
  }
  // Project the head. As the viewer approaches, the strands part around
  // a point on the temple. The far side stays at its original depth.
  function portrait(ctx,cam,opacity=1){
    const {size,matrix:m,t,lens,eye,dx,dy,dz,aim,cx,cy,open,w,h}=cam;
    const alpha=opacity*(1-smooth(.344,.437,t));
    if(alpha<.005)return;
    const hole=36*open, hole2=hole*hole;
    const perspective=.38+.62*smooth(.01,.22,t);
    const pivot=eye/perspective+dz*aim;
    const base= max(.51,.00165*size)*(1+.5*smooth(.12,.38,t));
    const reverse=(.075+.39*(1-smooth(.31,.89,abs(m[8]))))*(1-smooth(.146,.33,t));
    const shadeDepth=1-smooth(.05,.20,t);
    const chin=shadeDepth*smooth(.25,.68,m[8]);
    if(chin>0)lowerEdge.fill(-400);
    if(shadeDepth>0)depthField.fill(-400);
    for(let i=0,k=0;i<vertices.length;i+=3,k++){
      const x=vertices[i],y=vertices[i+1]-17,z=vertices[i+2]-3.4;
      let rx=m[0]*x+m[1]*y+m[2]*z, ry=m[3]*x+m[4]*y+m[5]*z, rz=m[6]*x+m[7]*y+m[8]*z;
      points[i]=rx;
      points[i+1]=ry;
      points[i+2]=rz;
      if(open>0 && rz>dz+8){
        const u=rx-dx, v=ry-dy;
        const r2=u*u+v*v*1.24;
        const strength=smooth(8,51,rz-dz);
        const ratio=sqrt(1+hole2*strength/(r2+.001));
        const turn=.72*open*strength/(1+r2*.00094);
        const a=cos(turn),b=sin(turn);
        rx=dx+(a*u-b*v)*ratio;
        ry=dy+(b*u+a*v)*ratio;
        rz+=open*strength*14/(1+r2*.00062);
        radii[k]=r2;
      }else radii[k]=1e6;
      const depth=pivot-rz;
      const s=(lens/perspective)/max(4,depth);
      projected[i]=cx+(rx-dx*aim)*s;
      projected[i+1]=cy+(ry-dy*aim)*s;
      projected[i+2]=depth;
      if(shadeDepth>0){
        const q=1940/(1940-rz);
        // Track the lower contour at higher resolution. A depth tile
        // alone can break a strand into dots where the jaw hides the neck.
        if(chin>0 && y>19 && z>24){
          const column=k%cols;
          if(column!==0)extendEdge(i-3,i);
          if(column===cols-1)extendEdge(i,i-3*column);
        }
        const j=(90+rx*q*.52)|0, h=(90+ry*q*.52)|0;
        const ix=h*grid+j;
        splats[k]=ix;
        if(depthField[ix]<rz)depthField[ix]=rz;
        if(depthField[ix+1]<rz)depthField[ix+1]=rz;
        if(depthField[ix+grid]<rz)depthField[ix+grid]=rz;
        if(depthField[ix+grid+1]<rz)depthField[ix+grid+1]=rz;
      }
    }
    ctx.lineJoin='round';ctx.lineCap='round';
    const stride=cols*3;
    for(let i=0; i<rows;i++){
      let weight=-1, pen=false;
      const start=i*stride,end=start+stride;
      for(let j=0;j<=cols;j++){
        const k=j===cols?start:start+j*3;
        const x=projected[k], y=projected[k+1];
        if((x<-w*.2 || y<-h*.2 || x>w*1.2 || y>h*1.2 || projected[k+2]<4.1 || (open>.08 && radii[k/3]<1.9))){
          if(pen)ctx.stroke();
          weight=-1;pen=false;continue;
        }
        const l=k===start?end-3:k-3,r=k===end-3?start:k+3;
        const top=i>0?k-stride:k, bottom=i<rows-1?k+stride:k;
        const du=points[r]-points[l],dv=points[r+1]-points[l+1],dw=points[r+2]-points[l+2];
        const ex=points[bottom]-points[top],ey=points[bottom+1]-points[top+1],ez=points[bottom+2]-points[top+2];
        const nx=dv*ez-dw*ey,ny=dw*ex-du*ez,nz=du*ey-dv*ex;
        const front=nz*(pivot-points[k+2])>nx*(points[k]-dx*aim)+ny*(points[k+1]-dy*aim);
        if(open>.01 && pen && (x-projected[l])**2+(y-projected[l+1])**2>size*size*.03){
          ctx.stroke();pen=false;weight=-1;
        }
        let value;
        if(front){
          const norm=1/(sqrt(nx*nx+ny*ny+nz*nz)||1);
          const light=max(0,(nx*.52+ny*.8)*norm);
          const shade=.99+light*.45+.23*(1-abs(nz)*norm)**2;
          const pigment=stroke[k/3];
          let fade=1;
          if(shadeDepth>0){
            const ix=splats[k/3];
            const nearer=min(depthField[ix],depthField[ix+1],depthField[ix+grid],depthField[ix+grid+1]);
            fade-=shadeDepth*smooth(8,28,nearer-points[k+2]);
            if(chin>0 && vertices[k+1]>78 && vertices[k+2]<28){
              const d=points[k+2],q=1940/(1940-d),xx=256+points[k]*q*2,ii=xx|0;
              const edge=lerp(lowerEdge[ii],lowerEdge[ii+1],xx-ii);
              if(edge>0){
                const depth=lerp(edgeDepth[ii],edgeDepth[ii+1],xx-ii);
                const hide=smooth(4,17,depth-d)*(1-smooth(-.1,1.3,points[k+1]*q-edge));
                fade=lerp(fade,1-hide,chin);
              }
            }
          }
          value=Math.round(min(3.25,pigment*shade)*4*fade);
        }else value=reverse>.009 ? -4:0;
        if(value!==weight){
          if(pen){ctx.lineTo(x,y);ctx.stroke();pen=false;}
          weight=value;
          if(value!==0){
            ctx.beginPath();
            ctx.globalAlpha=alpha*.96*(weight===-4?reverse:1);
            ctx.lineWidth=base*abs(weight)*.25;
            ctx.moveTo(x,y);pen=true;
          }
        }else if(pen)ctx.lineTo(x,y);
      }
      if(pen)ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  // Cross sections of a twisting, open tube in the space beyond the
  // portrait. Each loop has a fixed depth. Nearer loops pass out of view
  // as the eye moves beyond them, revealing the centre of the knot.
  const rings=104, resolution=174;
  const tunnel=Array.from({length:rings},(_,j)=>{
    const u=j/(rings-1), angle=u*PI*2;
    const coords=new Float32Array(resolution*3);
    const radius=24+4.2*cos(2*angle+.3)+1.2*cos(3*angle);
    const z=53-169*u;
    for(let i=0;i<resolution;i++){
      const a=i*PI*2/resolution;
      const wave=1+.168*sin(3*a+angle*1.12)+.115*cos(2*a-angle*1.47)+.043*sin(5*a+angle*.62);
      const r=radius*wave;
      coords[3*i]=r*cos(a)*1.13+sin(2.03*angle)*5.8;
      coords[3*i+1]=r*sin(a)*.95+cos(1.34*angle)*4.4;
      coords[3*i+2]=z+1.6*sin(a*2+angle);
    }
    return {u,coords,z};
  });
  function passage(ctx,cam){
    const {t,wall,centerX,centerY,open,lens}=cam;
    if(t<.18||t>.71)return;
    const twist=smooth(.18,.714,t)*.99;
    const a=cos(twist), b=sin(twist);
    const travel=smooth(.25,.68,t);
    const flow=sin(PI*travel);
    const side=3.7*flow*sin(2*PI*travel),lift=3.5*flow*cos(2*PI*travel);
    ctx.lineJoin='round';
    for(let i=rings-1;i>=0;i--){
      const {coords,u,z}=tunnel[i], depth=wall-z;
      if(depth<7)continue;
      const gate=smooth(.27+.35*(1-u),.45+.50*(1-u),open);
      if(gate<.002)continue;
      const factor=lens/depth;
      ctx.globalAlpha=gate*min(.94,.28+factor*.052);
      ctx.lineWidth=min(2.5,max(.48,.25+.069*factor));
      ctx.beginPath();
      for(let j=0;j<coords.length;j+=3){
        const x=coords[j]-side,y=coords[j+1]-lift;
        const s=lens/(wall-coords[j+2]);
        const px=centerX+(a*x-b*y)*s,py=centerY+(b*x+a*y)*s;
        if(j===0)ctx.moveTo(px,py);
        else ctx.lineTo(px,py);
      }
      ctx.closePath();ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  return {camera,portrait,passage};
}
