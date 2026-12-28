(() => {
  const root=document.documentElement;
  const $=s=>document.querySelector(s);
  const links=[...document.querySelectorAll('.links a')];
  const names=links.map(link=>link.hash.slice(1));
  const figure=makeIllustration($('#threads'));
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  const themeButton=$('.theme'), motionButton=$('.motion');
  let animate=!preference.matches, current='', changeDone;
  function set(key,value){
    try{localStorage.setItem(key,value);}catch{}
  }
  function updateButton(control,label,id){
    control.setAttribute('aria-label',label);
    control.title=label;
    control.querySelector('use').setAttribute('href','#'+id);
  }
  function theme(){
    const dark=root.dataset.theme==='dark';
    updateButton(themeButton, dark?'Light mode':'Dark mode', dark?'day':'night');
    $('meta[name="theme-color"]').content=getComputedStyle(root).getPropertyValue('--paper').trim();
    figure.resize();
  }
  themeButton.onclick=()=>{
    root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';
    set('ink-theme',root.dataset.theme);
    theme();
  };
  theme();
  try{if(localStorage.getItem('ink-still')==='true') animate=false;}catch{}
  function play(value){
    animate=value;
    updateButton(motionButton,animate?'Pause motion':'Play motion',animate?'pause':'play');
    figure.play(animate);
  }
  motionButton.onclick=()=>{
    play(!animate);
    set('ink-still',String(!animate));
  };
  preference.addEventListener('change',e=>play(!e.matches));
  play(animate);

  const localClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit'});
  function tick(){
    const now=new Date();
    $('time').dateTime=now.toISOString();
    $('time').textContent=localClock.format(now);
    setTimeout(tick,(60-now.getSeconds())*1000);
  }
  tick();
  function addCopy(){
    const copy=$('.copy');
    if(!copy)return;
    const link=$('.contact a');
    if(!navigator.clipboard){copy.hidden=true;return;}
    copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(link.textContent.trim());
        copy.querySelector('span').textContent='Copied';
      }catch{
        const selected=window.getSelection();
        const range=document.createRange();
        range.selectNodeContents(link);
        selected.removeAllRanges();
        selected.addRange(range);
        copy.querySelector('span').textContent='Email selected';
      }
      setTimeout(()=>copy.querySelector('span').textContent='',2400);
    };
  }
  // History and directly opened URLs always remain accessible without
  // playing a trip. A primary click (or a keyboard activation) opts in.
  let trigger=null;
  document.addEventListener('click',event=>{
    trigger=null;
    if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    const link=event.target.closest('.collection a, .links a');
    if(link && link.hash!==location.hash)trigger=link;
  });
  function navigate(){
    const raw=location.hash.slice(1).toLowerCase();
    const jump=raw==='changelog'||raw==='paper';
    let page=raw==='changelog'?'mistakes':raw==='paper'?'projects':raw;
    if(!names.includes(page) && page!=='map') page='home';
    const id=page==='map'?-1:names.indexOf(page)+1;
    const mode=id>0?'section':page;
    const label=id>0?links[id-1].textContent:id===-1?'Index':'Home';
    const before=current;
    const source=trigger && trigger.hash===location.hash ? trigger:null;
    trigger=null;
    figure.prepare(id,source);
    document.querySelector('.departing')?.remove();
    if(before==='home' && id===-1 && animate){
      // Leave the words in place for the first moments of the camera move.
      const copy=$('.intro');
      const box=copy.getBoundingClientRect();
      const words=copy.cloneNode(true);
      words.classList.add('departing');
      words.inert=true;
      words.setAttribute('aria-hidden','true');
      Object.assign(words.style,{top:box.top+'px',left:box.left+'px',width:box.width+'px'});
      const holder=document.createElement('div');
      holder.className='home';
      holder.style.display='contents';
      holder.append(words);
      document.body.append(holder);
      words.addEventListener('animationend',()=>holder.remove(),{once:true});
      setTimeout(()=>holder.remove(),360);
    }
    current=page;
    root.dataset.page=mode;
    $('.view.home').hidden=id!==0;
    $('.view.map').hidden=id!==-1;
    $('.view.chapter').hidden=id<=0;
    const title=$('.view:not([hidden]) h1');
    window.clearTimeout(changeDone);
    for(const a of links){
      if(a.hash==='#'+page)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    if(id>0){
      title.textContent=label;
      const body=$('.body-text');
      body.replaceChildren($('#'+page+'-content').content.cloneNode(true));
      $('.little-knot').setAttribute('aria-label',label+' line sculpture');
      if(jump)$('#'+raw).open=true;
      addCopy();
    }else{
      $('.body-text').replaceChildren();
    }
    document.title=id===0?'Aldana Rodriguez':label+' · Aldana Rodriguez';
    window.scrollTo({top:0,left:0,behavior:'instant'});
    const {duration,travel,section}=figure.show(id,animate);
    if(before){
      title.focus({preventScroll:true});
      const texts=document.querySelectorAll('.view:not([hidden]) .text');
      texts.forEach((element,i)=>{
        element.getAnimations().forEach(a=>a.cancel());
        if(duration)element.animate([{opacity:0},{opacity:1}],{
          duration:section?315:(travel?275:335),delay: Math.max(100,duration*(section ? .704 : travel ? .83 : .49))+i*22,easing:'ease-out',fill:'backwards'
        });
      });
    }
    if(jump)changeDone=setTimeout(()=>$('#'+raw)?.scrollIntoView({block:'nearest'}),duration);
  }
  window.addEventListener('hashchange',navigate);
  document.addEventListener('keydown',e=>{
    if(document.documentElement.classList.contains('travelling')){
      if(['Escape','Enter',' ','Tab'].includes(e.key)){
        if(e.key!=='Tab')e.preventDefault();
        figure.skip();
        return;
      }
    }
    if(e.key==='Escape' && current!=='home')location.hash=current==='map'?'home':'map';
  });
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  navigate();
})();
