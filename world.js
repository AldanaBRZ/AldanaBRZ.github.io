// A curve and a moving frame in three dimensions. Each line is a separate
// closed path on the same ruled surface. The five families of paths become
// the five chapters of the index.
const Threads = (() => {
  const { cos, sin, hypot, PI } = Math;
  const tau = 2 * PI;
  const samples = 300;
  const count = 22;
  const curves = [
    // The full knot
    t => [sin(t) + 2*sin(2*t), cos(t) - 2*cos(2*t), -1.12*sin(3*t)],
    // Writing
    t => [2.78*cos(t), 1.48*sin(2*t), -1.2*sin(t)],
    // Projects
    t => [(2.1 + .21*cos(4*t))*cos(t), (2.1 + .21*cos(4*t))*sin(t), 1.33*sin(2*t+.45)],
    // Now
    t => [1.87*cos(t), 1.87*sin(t), .2*sin(2*t-.38)],
    // About
    t => [(2+.49*cos(3*t))*cos(t), (2+.49*cos(3*t))*sin(t), 1.05*cos(3*t+1.25)],
    // Mistakes
    t => [2.1*cos(2*t+.45)+.72*sin(3*t), 2.23*sin(3*t)-.63*cos(t), 1.35*cos(t-.65)]
  ];
  // Horizontal radius, depth radius, number of half twists and twist offset.
  const parameters = [[.935,.51,2,.36],[.9,.45,2,1.1],[.62,.39,0,.4],[1.01,1.22,0,0],[.85,.63,0,.46],[.6,.37,4,.2]];
  const shapes = curves.map((curve,index) => {
    const [w,d,turn,offset] = parameters[index];
    const lineCount = index === 0 ? count * 5 : count;
    const lines = Array.from({length:lineCount},()=>new Float32Array(samples*3));
    for(let i=0;i<samples;i++) {
      const t = tau*i/samples;
      const [x,y,z] = curve(t);
      const ahead = curve(t+.0001);
      const dx=ahead[0]-x, dy=ahead[1]-y, dz=ahead[2]-z;
      const h=hypot(dx,dy), l=hypot(h,dz);
      const nx=-dy/h, ny=dx/h;
      const bx=-dz*ny/l, by=dz*nx/l, bz=h/l;
      const phi = .5*turn*t + offset + .65*sin(3*t+.23);
      const s=sin(phi), c=cos(phi);
      const swell=index === 2 ? 1 : 1+.22*sin(t*3-1.42);
      for(let j=0;j<lineCount;j++){
        const angle=tau*j/lineCount;
        if(index === 3) {
          const lon = j * PI/lineCount + .7*sin(t+.35);
          const line=lines[j];
          line[3*i]=2.86*cos(t)*cos(lon);
          line[3*i+1]=2.86*cos(t)*sin(lon);
          line[3*i+2]=2.86*sin(t);
          continue;
        }
        const u=w*cos(angle)*swell;
        const v=d*sin(angle);
        const a=u*c-v*s, b=u*s+v*c;
        const line=lines[j];
        line[i*3]=x+nx*a+bx*b;
        line[i*3+1]=y+ny*a+by*b;
        line[i*3+2]=z+bz*b;
      }
    }
    return lines;
  });
  function project(pitch,yaw,roll) {
    const c=cos(pitch),s=sin(pitch),d=cos(yaw),e=sin(yaw),a=cos(roll),b=sin(roll);
    return [a*d-b*s*e,-b*c,a*e+b*s*d,b*d+a*s*e,a*c,b*e-a*s*d,-c*e,s,d*c];
  }
  return {shapes,project,samples,count};
})();

// The portrait and its interior share a canvas with the section drawings.
// Each line of the knot belongs to one of the five destinations.
function makeIllustration(canvas) {
  const {shapes,project,count,samples}=Threads;
  const portrait=makePortrait();
  const passage=createPassages(Threads);
  const ctx=canvas.getContext('2d',{alpha:true});
  const base=[[.13,.14,.42],[.32,.28,-.45],[-.33,.16,.68],[-.93,-.3,-.38],[.1,.25,.5],[-.4,-.23,-.32]];
  const hero=document.querySelector('.sculpture');
  const places=[...document.querySelectorAll('.collection i')];
  const emblem=document.querySelector('.little-knot');
  const offsets=base.map(()=>({x:0,y:0,z:0,phase:0}));
  const n=shapes[0].length;
  function setOfPaths(){
    return Array.from({length:n},()=>({xy:new Float32Array(samples*2),width:0,alpha:0}));
  }
  const last=setOfPaths(), target=setOfPaths(), start=setOfPaths();
  let active=0, motion=true, hover=0, pauseTime=0;
  let down=null, didDrag=false, t=0, request=0, dirty=true;
  let changed=0, length=0, previous=0, initialized=false;
  let width=0, height=0, ink,paper, boxes=[], screenReady=false;
  let flight=null, homeBox=null, homeFrame=null;
  const root=document.documentElement;
  const landing=.736;
  const duration=2590;
  let pending=null;
  const smooth=(a,b,t)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
  };
  const stage=canvas.parentElement;
  const ease=f=>f*f*f*(f*(f*6-15)+10);

  function measure(){
    const area=canvas.getBoundingClientRect();
    const res=Math.min(flight ? 1.65:2.2,Math.max(1.35,window.devicePixelRatio || 1),3950/Math.max(1,area.width,area.height));
    width=area.width;
    height=area.height;
    const px=Math.ceil(width*res), py=Math.ceil(height*res);
    if(canvas.width!==px || canvas.height!==py) {
      canvas.width=px;
      canvas.height=py;
    }
    ctx.setTransform(res,0,0,res,0,0);
    ctx.lineJoin='round';
    ink=getComputedStyle(stage).color;
    paper=getComputedStyle(root).getPropertyValue('--paper').trim();
    boxes=[hero,...places,emblem].map(el=>{
      const r=el.getBoundingClientRect();
      return {x:r.left-area.left+r.width/2,y:r.top-area.top+r.height/2,size:Math.min(r.width,r.height)};
    });
    if(active===0 && boxes[0].size>0) {
      homeBox={ x:boxes[0].x+area.left, y:boxes[0].y+area.top, size:boxes[0].size };
      homeFrame={x:boxes[0].x,y:boxes[0].y,size:boxes[0].size};
    }
    screenReady=width>1 && height>1;
    dirty=true;
  }

  function pose(){
    const a=offsets[0];
    return [-.055+.045*Math.sin(t*.23)+a.x,-1.397+.137*Math.sin(t*.205)+a.y,.011+.022*Math.sin(t*.17)];
  }
  function position(id,box,rotation){
    const paths=shapes[id], offset=offsets[id];
    const [rx,ry,rz]=rotation || base[id];
    const m=rotation ? project(rx,ry,rz) : project(rx+offset.x,ry+offset.y,rz+offset.z);
    const first=id?(id-1)*count:0;
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(let i=0;i<paths.length;i++){
      const line=paths[i], out=target[first+i].xy;
      for(let j=0,k=0;j<line.length;j+=3,k+=2){
        const x=line[j],y=line[j+1],z=line[j+2];
        const perspective=1/(1-(m[6]*x+m[7]*y+m[8]*z)/24);
        const u=(m[0]*x+m[1]*y+m[2]*z)*perspective;
        const v=(m[3]*x+m[4]*y+m[5]*z)*perspective;
        out[k]=u;
        out[k+1]=v;
        if(u<left)left=u;
        if(u>right)right=u;
        if(v<top)top=v;
        if(v>bottom)bottom=v;
      }
    }
    const scale=box.size*(id===0 ? .955 : .89)/Math.max(right-left,bottom-top);
    const cx=box.x-(left+right)*scale/2, cy=box.y-(top+bottom)*scale/2;
    const weight=id===0 ? Math.min(.95,Math.max(.51,box.size*.00152)) : Math.min(.96,Math.max(.47,box.size*.0047));
    for(let i=0;i<paths.length;i++){
      const record=target[first+i], out=record.xy;
      record.alpha=(id===0 ? .87 : .93);
      record.width=weight;
      for(let k=0;k<out.length;k+=2){
        out[k]=cx+out[k]*scale;
        out[k+1]=cy+out[k+1]*scale;
      }
    }
  }

  function compose(){
    for(const strand of target)strand.alpha=0;
    if(active===0)return;
    if(active===-1) for(let id=1; id<6; id++)position(id,boxes[id]);
    else position(active,boxes[6]);
    dirty=false;
  }

  function draw(f) {
    ctx.strokeStyle=ink;
    const mix=ease(f);
    for(let i=0;i<n;i++) {
      const out=last[i], from=start[i], to=target[i];
      if(f>=1) {
        out.alpha=to.alpha;
        if(out.alpha===0)continue;
        out.width=to.width;
        out.xy.set(to.xy);
      } else {
        const a=from.alpha, b=to.alpha;
        if(!a && !b){out.alpha=0;continue;}
        if(!a || !b){
          // Non-selected strands lift off the page, leaving the chosen form.
          const src=b?to:from;
          out.alpha=b ? b*ease(Math.max(0,(f-.2)/.8)) : a*(1-ease(Math.min(1,f*2.7)));
          out.width=src.width;
          out.xy.set(src.xy);
        } else {
          const family=Math.floor(i/count);
          const step=ease(Math.max(0,Math.min(1,(f-Math.abs(2-family)*.031)/.938)));
          const arc=active===-1 ? Math.sin(step*Math.PI)*Math.min(39,height*.065)*(family%2?1:-1) : 0;
          out.width=from.width*(1-mix)+to.width*mix;
          out.alpha=(a*(1-mix)+b*mix)*(1-.32*Math.sin(step*Math.PI));
          for(let k=0;k<out.xy.length;k+=2){
            out.xy[k]=from.xy[k]*(1-step)+to.xy[k]*step;
            out.xy[k+1]=from.xy[k+1]*(1-step)+to.xy[k+1]*step+arc;
          }
        }
      }
      if(out.alpha<.009)continue;
      ctx.globalAlpha=out.alpha;
      ctx.lineWidth=out.width;
      if(out.width<=.001)continue;
      const coords=out.xy;
      ctx.beginPath();
      ctx.moveTo(coords[0],coords[1]);
      for(let k=2;k<coords.length;k+=2)ctx.lineTo(coords[k],coords[k+1]);
      ctx.closePath();
      ctx.stroke();
    }
  }

  function snapshot(){
    for(let i=0;i<n;i++){
      const s=start[i], r=last[i];
      s.alpha=r.alpha;
      s.width=r.width;
      s.xy.set(r.xy);
    }
  }

  // At the end of the camera move the knot is still a real 3D object.
  // Its individual paths then unfold into the five shapes of the index.
  function inside(cam,f) {
    const wide=Math.min(height*.46,width*.716);
    const depth=90/(cam.wall+232);
    const diameter=wide*depth;
    const turn=landing-f;
    position(0,{x:cam.centerX,y:cam.centerY,size:diameter},
      [.13+.52*turn,.14+2.35*turn,.42-1.6*turn]);
    const visible=smooth(.304,.464,f);
    for(let i=0;i<n;i++){
      // Fine strands resolve as the viewer approaches the knot.
      const detail=i%5===0 ? 1 : (i%2===0 ? smooth(.433,.61,f):smooth(.555,.708,f));
      target[i].alpha*=visible*detail;
      target[i].width=Math.max(.48,Math.min(.94,diameter*.00169));
    }
  }
  // Capture the geometry as the visitor saw it, before the router hides
  // the index. Header links have a shorter entrance from the clicked word.
  function prepare(id,link){
    pending=null;
    if(!motion || id<=0 || !link || !initialized || id===active)return;
    const fromMap=active===-1 && !!link.closest('.collection');
    const r=(fromMap?places[id-1]:link).getBoundingClientRect();
    const area=canvas.getBoundingClientRect();
    if(!r.width || !r.height)return;
    const size=fromMap?Math.min(r.width,r.height):Math.min(160,innerWidth*.19,innerHeight*.21);
    const box={x:r.left+r.width*.5,y:r.top+r.height*.5,size};
    const o=offsets[id],angles=base[id];
    pending=passage.prepare(id,box,[angles[0]+o.x,angles[1]+o.y,angles[2]+o.z],fromMap);
    pending.left=area.left;
    pending.top=area.top;
  }
  function sectionTravel(b,f){
    // Leave the other four forms in place until the selected one lifts.
    const arrival=smooth(.708,.914,f);
    ctx.globalAlpha=1-arrival;
    ctx.fillStyle=paper;
    ctx.fillRect(0,0,width,height);
    if(b.fromMap && f<.166){
      const quiet=1-smooth(0,.166,f);
      ctx.save();
      ctx.translate(b.left,b.top);
      for(let i=0;i<n;i++){
        const s=start[i];
        if(Math.floor(i/count)+1===b.id || s.alpha<=0)continue;
        ctx.globalAlpha=quiet*s.alpha;
        ctx.lineWidth=s.width;
        ctx.beginPath();ctx.moveTo(s.xy[0],s.xy[1]);
        for(let k=2;k<s.xy.length;k+=2)ctx.lineTo(s.xy[k],s.xy[k+1]);
        ctx.closePath();ctx.stroke();
      }
      ctx.restore();
    }
    passage.draw(ctx,b,width,height,f);
    if(f>.718){
      if(dirty)compose();
      const fade=smooth(.718,.939,f);
      const first=(b.id-1)*count;
      for(let i=first;i<first+count;i++)target[i].alpha=.93*fade;
      draw(1);
    }
    ctx.globalAlpha=1;
  }
  function travel(f){
    const b=flight;
    if(f>(b.id ? .82 : .9) && !b.landed){canvas.classList.add('arriving');b.landed=true;}
    if(b.id){sectionTravel(b,f);return;}
    ctx.globalAlpha=1-smooth(.685,.857,f);
    ctx.fillStyle=paper;
    ctx.fillRect(0,0,width,height);
    ctx.globalAlpha=1;
    const cam=portrait.camera(b.box,b.pose,width,height,Math.min(landing,f));
    if(f<landing){
      portrait.portrait(ctx,cam);
      portrait.passage(ctx,cam);
      if(f>.304){inside(cam,f);draw(1);}
    }else{
      if(!b.ready || dirty){
        inside(cam,landing);
        for(let i=0;i<n;i++){
          start[i].alpha=target[i].alpha;
          start[i].width=target[i].width;
          start[i].xy.set(target[i].xy);
        }
        compose();
        b.ready=true;
      }
      draw((f-landing)/(1-landing));
    }
  }
  function stopTravel(){
    if(!flight)return;
    flight=null;
    root.classList.remove('travelling');
    canvas.classList.remove('arriving');
    document.querySelector('.departing')?.remove();
    measure();
  }
  function skip(){
    if(!flight)return false;
    length=0;
    stopTravel();
    for(const element of document.querySelectorAll('.view:not([hidden]) .text')){
      element.getAnimations().forEach(anim=>anim.cancel());
    }
    render(1);return true;
  }
  function render(f){
    if(flight && f>=1)stopTravel();
    ctx.clearRect(0,0,width,height);
    ctx.strokeStyle=ink;
    ctx.globalAlpha=1;
    if(flight){
      travel(f);
    }else if(active===0){
      const cam=portrait.camera(homeFrame,pose(),width,height,0);
      portrait.portrait(ctx,cam,smooth(0,.92,f));
      dirty=false;
    }else{
      if(dirty)compose();
      draw(f);
    }
  }

  function next(){
    if(!request && !document.hidden)request=requestAnimationFrame(frame);
  }
  function frame(now){
    request=0;
    if(!screenReady)return;
    const elapsed=now-previous;
    if(!dirty && !flight && elapsed<31){next();return;}
    const dt=Math.max(0,Math.min(.055,elapsed/1000));
    previous=now;
    const progress=length===0?1:Math.max(0,Math.min(1,(now-changed)/length));
    let live=progress<1;
    if(motion && active===0 && !down && now>pauseTime){
      t+=dt;
      dirty=true;
      live=true;
    }
    if(motion && active===-1 && hover && progress>=1) {
      const o=offsets[hover];
      o.phase+=dt*1.07;
      o.y=.425*Math.sin(o.phase);
      o.x=.18*Math.sin(o.phase*.81);
      dirty=true;
      live=true;
    }
    render(progress);
    if(live || (active===0 && motion && !down))next();
  }
  function show(id,enabled){
    const leaving=active;
    const entering=initialized && enabled && leaving===0 && id===-1 && !!homeBox;
    motion=enabled;
    const section=enabled && pending && pending.id===id ? pending : null;
    pending=null;
    length=(initialized && enabled && id!==active) ? (entering?duration:(id===0||leaving===0 ? 465:625)) : 0;
    if(section)length=section.fromMap ? 1820 : 1510;
    if(flight)stopTravel();
    if(length && leaving!==0)snapshot();
    else for(const s of start)s.alpha=0;
    if(entering || section){
      flight=section || {box:homeBox,pose:pose(),ready:false};
      root.classList.add('travelling');
    }
    down=null;
    hover=0;
    didDrag=false;
    active=id;
    initialized=true;
    measure();
    if(screenReady)render(length?0:1);
    changed=performance.now();
    next();
    return {duration:length,travel:!!flight,section:!!section};
  }
  canvas.addEventListener('click',skip);
  hero.addEventListener('dragstart',e=>e.preventDefault());
  hero.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    didDrag=false;
    down={x:e.clientX,y:e.clientY,a:offsets[0].x,b:offsets[0].y,id:e.pointerId};
    hero.setPointerCapture(e.pointerId);
  });
  hero.addEventListener('pointermove',e=>{
    if(!down || down.id!==e.pointerId)return;
    const x=e.clientX-down.x,y=e.clientY-down.y;
    if(!didDrag && Math.hypot(x,y)<5)return;
    didDrag=true;
    const factor=3.55/Math.max(100,boxes[0].size);
    offsets[0].x=Math.max(-.315,Math.min(.36,down.a-y*factor*.60));
    offsets[0].y=down.b+x*factor;
    length=0;
    dirty=true;
    next();
  });
  function drop(e){
    if(down && e.pointerId===down.id){
      down=null;
      pauseTime=performance.now()+1450;
      next();
    }
  }
  hero.addEventListener('pointerup',drop);
  hero.addEventListener('lostpointercapture',drop);
  hero.addEventListener('pointercancel',drop);
  hero.addEventListener('click',e=>{
    if(didDrag && e.detail>0)e.preventDefault();
    didDrag=false;
  });
  hero.addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='ArrowRight')offsets[0].y+=.19;
    if(e.key==='ArrowLeft')offsets[0].y-=.19;
    if(e.key==='ArrowDown')offsets[0].x-=.19;
    if(e.key==='ArrowUp')offsets[0].x+=.19;
    offsets[0].x=Math.max(-.315,Math.min(.36,offsets[0].x));
    pauseTime=performance.now()+2050;
    dirty=true;
    next();
  });
  places.forEach((place,i)=>{
    const a=place.parentElement;
    a.addEventListener('pointerenter',e=>{
      if(e.pointerType==='touch')return;
      hover=i+1;next();
    });
    a.addEventListener('pointerleave',()=>{if(hover===i+1)hover=0;});
  });
  function resize(){
    if(!initialized)return;
    measure();next();
  }
  new ResizeObserver(resize).observe(stage);
  document.fonts.ready.then(resize);
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)next();});
  return { show,resize,skip,prepare,play(enabled){
    motion=enabled;
    if(!enabled)skip();
    length=0;dirty=true;next();
  } };
}
