// The camera passes through an opening in the *selected* sculpture.
// Coordinates of the opening are in the aligned model's image plane,
// before roll. The starting matrix and field of view match the index.
function createPassages({shapes,project}){
  const {min,max,sin,cos,sqrt,PI,atan2,pow}=Math;
  const tau=PI*2;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=(a,b,t)=>{
    const x=max(0,min(1,(t-a)/(b-a)));
    return x*x*(3-2*x);
  };
  const arc=(from,to,t)=>from+t*atan2(sin(to-from),cos(to-from));
  // Pitch, yaw, roll, entrance centre x/y, inner radius.
  const views=[null,
    [.75,-.10,-.52,1.42,-.01,.84],
    [-.075,.045,.73,0,0,1.22],
    [-.26,-.12,-.75,0,0,1.67],
    [.09,.015,.42,0,0,.91],
    [.45,.65,-.48,1.16,-.4,.61]
  ];
  // Sections cut through the five volumes. The writing loop is a tilted
  // oval, Projects winds through a square, Now follows the meridians,
  // About encloses three lobes, and Mistakes weaves back over itself.
  function profile(id,u,a){
    const t=tau*u, s=sin(a), c=cos(a);
    let r=1,x,y,d,tilt;
    switch(id){
      case 1:
        r=1+.155*cos(3*a-.28*t);
        x=1.38*r*c+.38*s*s+.32*sin(t);
        y=.95*r*s+.29*sin(2*t);
        tilt=-.7+.66*sin(.9*t)-.38*t;
        d=.19*sin(2*a+.41*t);
        break;
      case 2:
        r=1.11/pow(c**6+s**6,1/6);
        x=r*c; y=r*s;
        tilt=.74+.25*t+.15*sin(t*1.72);
        d=.32*sin(2*a+.18*t);
        break;
      case 3:
        r=1.18+.23*sin(t+.2)+.052*sin(2*a+t);
        x=r*c; y=r*s;
        tilt=t*.32;
        d=.37*cos(a+t*.75);
        break;
      case 4:
        r=1.37+.37*cos(3*a)+.14*sin(3*a+1.6*t);
        x=r*c; y=r*s;
        tilt=.42+.54*sin(t*.8)-.25*t;
        d=.48*cos(3*a+1.25);
        break;
      default:
        r=1.45+.19*cos(a*3+1.4*t);
        x=1.28*r*c+.36*cos(2*a)+.35*sin(t);
        y=.9*r*s+.22*cos(t*1.5);
        tilt=-.48+.65*t+.3*sin(t);
        d=.39*sin(2*a+.6*t);
    }
    const ct=cos(tilt), st=sin(tilt);
    return [x*ct-y*st,x*st+y*ct,d];
  }
  const walls=new Map();
  function build(id){
    if(walls.has(id))return walls.get(id);
    const lines=[],radius=views[id][5];
    const count=id===3 ? 32 : id===5 ? 63:72;
    const steps=168;
    for(let i=0;i<count;i++){
      const u=i/(count-1);
      const points=new Float32Array((steps+1)*3);
      for(let j=0;j<=steps;j++){
        const [x,y,z]=profile(id,u,tau*j/steps);
        points.set([x*radius,y*radius,-.74-u*11+z],3*j);
      }
      lines.push({points,u,rib:true});
    }
    if(id===3){
      // These follow the same half-turn spacing as the globe. Each
      // longitude passes the eye at its own depth, inside the sphere.
      for(let i=0;i<44;i++){
        const points=new Float32Array(3*117);
        for(let j=0;j<=116;j++){
          const u=j/116, angle=i*tau/44+1.87*u+.5*sin(u*tau);
          const [x,y,z]=profile(id,u,angle);
          points.set([x*radius,y*radius,-.74-u*11+z],j*3);
        }
        lines.push({points,u:.4,rib:false,thread:true});
      }
    }
    walls.set(id,lines);
    return lines;
  }
  function prepare(id,box,pose,fromMap){
    const m=project(...pose),lines=shapes[id];
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const line of lines){
      for(let i=0;i<line.length;i+=3){
        const x=line[i],y=line[i+1],z=line[i+2];
        const p=24/(24-(m[6]*x+m[7]*y+m[8]*z));
        const u=(m[0]*x+m[1]*y+m[2]*z)*p,v=(m[3]*x+m[4]*y+m[5]*z)*p;
        left=min(left,u);right=max(right,u);top=min(top,v);bottom=max(bottom,v);
      }
    }
    const scale=box.size*.89/max(right-left,bottom-top);
    return {id,pose,lines,corridor:build(id),box,fromMap,scale,
      x:box.x-(left+right)*.5*scale,y:box.y-(top+bottom)*.5*scale};
  }
  // The lens moves quickly toward the chosen opening, then travels at
  // a nearly constant speed once inside. Match velocities at the join.
  function distance(t) {
    if(t<.42){
      const u=t/.42;
      return 24+(3.36-24)*u*u*(3-2*u)+.42*33.6*u*u*(1-u);
    }
    return 3.36-33.6*(t-.42);
  }
  function draw(ctx,b,w,h,f){
    const {id,pose,scale,box}=b;
    if(f>.945)return;
    const [pitch,yaw,roll,fx,fy,radius]=views[id];
    const start=ease(0,.31,f);
    const align=ease(.01,.426,f);
    const drift=ease(.29,.94,f);
    const twist=(id===1?-.3:id===2 ? .35:id===3?-.63:id===4 ? .31:.57)*drift;
    const rot=arc(pose[2],roll,align)+twist;
    const m=project(arc(pose[0],pitch,align),arc(pose[1],yaw,align),rot);
    const factor=ease(.14,.418,f);
    const tx=(fx*cos(rot)-fy*sin(rot))*factor;
    const ty=(fx*sin(rot)+fy*cos(rot))*factor;
    const cx=mix(b.x,w*.5,start),cy=mix(b.y,h*.49,start);
    const eye=distance(f);
    const lens=mix(scale*24,min(1290,sqrt(w*h)*(.94+(1-radius)*.22)),ease(.015,.36,f));
    const sw=min(1.25,max(.6,sqrt(w*h)*.00096));
    const phase=ease(.24,.45,f);
    const cutoff=1-ease(.792,.939,f);
    const cs=cos(twist),sn=sin(twist);
    ctx.lineJoin='round';
    ctx.lineCap='round';
    if(phase>.001 && cutoff>0){
      const bend=sin(PI*ease(.41,.90,f));
      const dx=radius*bend*.16*sin(4*PI*f),dy=radius*bend*.15*cos(3*PI*f);
      for(const row of b.corridor){
        const centerDepth=eye+.74+11*row.u;
        if(!row.thread && centerDepth<-.56)continue;
        const alpha=phase*cutoff*ease(.231,.43,f+row.u*.054);
        ctx.globalAlpha=alpha*(row.thread ? .93:.88)*(id===3 && row.rib ? .65:1);
        ctx.lineWidth=sw*(row.thread?1:min(2.4,.65+2.65/max(1.1,centerDepth)));
        const line=row.points;
        ctx.beginPath();
        let startPath=true;
        for(let j=0;j<line.length;j+=3){
          const z=eye-line[j+2];
          if(z<.13){startPath=true;continue;}
          const a=line[j]-dx, b=line[j+1]-dy;
          const u=cx+(a*cs-b*sn)*lens/z,v=cy+(b*cs+a*sn)*lens/z;
          if(startPath){ctx.moveTo(u,v);startPath=false;}else ctx.lineTo(u,v);
        }
        ctx.stroke();
      }
    }
    // Project the unmodified strands from the index. Clip, rather than
    // drawing a chord, when a strand crosses the camera's near plane.
    const fade=(1-ease(.515,.65,f))*(b.fromMap?1:ease(.005,.135,f));
    if(fade>0){
      ctx.globalAlpha=.93*fade;
      ctx.lineWidth=mix(min(.96,max(.47,box.size*.0047)),1.54*sw,ease(.06,.48,f));
      const aperture=id===3 ? 1.7*ease(.20,.546,f):0;
      for(const line of b.lines){
        ctx.beginPath();
        let needStart=true;
        for(let j=0;j<=line.length;j+=3){
          const i=j===line.length ? 0:j;
          const x=line[i],y=line[i+1],z=line[i+2];
          let a=m[0]*x+m[1]*y+m[2]*z-tx;
          let b=m[3]*x+m[4]*y+m[5]*z-ty;
          const d=eye-(m[6]*x+m[7]*y+m[8]*z);
          if(d<.15){needStart=true;continue;}
          if(aperture>0){
            const r2=a*a+b*b;
            if(r2<.003){needStart=true;continue;}
            const move=sqrt(1+aperture*aperture/r2);
            a*=move;b*=move;
          }
          const u=cx+lens*a/d, v=cy+lens*b/d;
          if(needStart){ctx.moveTo(u,v);needStart=false;}else ctx.lineTo(u,v);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  }
  return {prepare,draw};
}
