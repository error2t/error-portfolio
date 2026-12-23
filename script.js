(() => {
  document.getElementById('year').textContent=new Date().getFullYear();
  const disciplines=[
    ['Make every frame count.','Creative edits, smooth transitions, and visual effects that keep content engaging.'],
    ['Give communities structure.','Thoughtful channels, roles, moderation, and setup help Discord communities stay organized.'],
    ['Put bots to work.','Bot configuration, customization, and automation help keep server tasks running smoothly.']
  ];
  document.querySelectorAll('[data-discipline]').forEach(button=>{
    button.addEventListener('click',()=>{
      document.querySelectorAll('[data-discipline]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      const [title,copy]=disciplines[Number(button.dataset.discipline)];
      document.getElementById('disciplineTitle').textContent=title;
      document.getElementById('disciplineText').textContent=copy;
    });
  });
  const motion=document.getElementById('motion');
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const layers=[...document.querySelectorAll('.parallax')];
  let enabled=!preference.matches, pending=false, mouseX=0, mouseY=0, started=false;
  function draw(){
    pending=false;
    for(const el of layers){
      if(!enabled){
        for(const key of ['--shift','--rx','--ry','--spin','--mx'])el.style.removeProperty(key);
        continue;
      }
      const rect=el.parentElement.getBoundingClientRect();
      const progress=Math.max(-240,Math.min(240,window.innerHeight/2-(rect.top+rect.height/2)));
      const depth=Number(el.dataset.depth||0.1), tilt=Number(el.dataset.tilt||4);
      const hero=!!el.closest('.hero');
      el.style.setProperty('--shift',progress*depth+'px');
      el.style.setProperty('--rx',(progress/240*tilt+(hero?mouseY*3:0))+'deg');
      el.style.setProperty('--ry',(hero?mouseX*8:progress/240*tilt)+'deg');
      el.style.setProperty('--mx',(hero?mouseX*8:0)+'px');
      el.style.setProperty('--spin',(el.closest('.vinyl-scene')?progress*0.24:0)+'deg');
    }
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(draw);}}
  function sync(){
    document.body.classList.toggle('motion-off',!enabled);
    document.dispatchEvent(new CustomEvent('portfolio:motion',{detail:enabled}));
    motion.setAttribute('aria-pressed',String(enabled));
    motion.innerHTML='<span>'+(enabled?'Ⅱ':'▷')+'</span> MOTION '+(enabled?'ON':'OFF');
    schedule();
  }
  motion.addEventListener('click',()=>{enabled=!enabled;sync();});
  preference.addEventListener('change',e=>{enabled=!e.matches;sync();});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  const hero=document.querySelector('.hero');
  hero.addEventListener('pointermove',e=>{
    if(!enabled||e.pointerType==='touch')return;
    const r=hero.getBoundingClientRect();
    mouseX=(e.clientX-r.left)/r.width*2-1;
    mouseY=(e.clientY-r.top)/r.height*2-1;
    schedule();
  });
  hero.addEventListener('pointerleave',()=>{mouseX=0;mouseY=0;schedule();});
  sync();
})();

(() => {
  const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer=window.matchMedia('(hover: hover) and (pointer: fine)');
  const progress=document.createElement('div');
  progress.className='scroll-progress';
  progress.setAttribute('aria-hidden','true');
  document.body.appendChild(progress);
  const targets=[...document.querySelectorAll(
    '.metrics, .editorial .section-label, .about-grid, .section-intro, .services-layout, .contact .section-label, .contact-kicker, .contact h2, .contact > p, .contact-signature'
  )];
  let enabled=!preference.matches&&!document.body.classList.contains('motion-off');
  let observer=null;
  function setupReveals(){
    if(observer){observer.disconnect();observer=null;}
    if(!enabled||!('IntersectionObserver' in window)){
      targets.forEach(el=>el.classList.remove('reveal-ready','scroll-reveal'));
      return;
    }
    observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.isIntersecting){
          entry.target.classList.remove('reveal-ready');
          observer.unobserve(entry.target);
        }
      }
    },{threshold:0.06,rootMargin:'0px 0px -4% 0px'});
    for(const el of targets){
      el.classList.add('scroll-reveal');
      if(el.getBoundingClientRect().top>window.innerHeight*0.96){
        el.classList.add('reveal-ready');
        observer.observe(el);
      }else el.classList.remove('reveal-ready');
    }
  }
  let indicatorFrame=0;
  function updateProgress(){
    indicatorFrame=0;
    const max=document.documentElement.scrollHeight-window.innerHeight;
    progress.style.transform='scaleX('+(max>0?Math.max(0,Math.min(1,window.scrollY/max)):0)+')';
  }
  function requestProgress(){if(!indicatorFrame)indicatorFrame=requestAnimationFrame(updateProgress);}

  let frame=0, current=0, target=0, previousTime=0;
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;previousTime=0;
    document.documentElement.classList.remove('wheel-smoothing');
  }
  function maxScroll(){return Math.max(0,document.documentElement.scrollHeight-window.innerHeight);}
  function animate(time){
    const dt=previousTime?Math.min(50,time-previousTime):16;
    previousTime=time;
    target=Math.max(0,Math.min(maxScroll(),target));
    current+=(target-current)*(1-Math.exp(-dt/75));
    if(Math.abs(target-current)<0.6){
      window.scrollTo({top:target,behavior:'instant'});
      stop();
      return;
    }
    window.scrollTo({top:current,behavior:'instant'});
    frame=requestAnimationFrame(animate);
  }
  function nestedScroller(event){
    for(const el of event.composedPath()){
      if(!(el instanceof Element)||el===document.body||el===document.documentElement)continue;
      if(el.matches('video, input, textarea, select, [contenteditable]'))return true;
      const style=getComputedStyle(el);
      if(/auto|scroll/.test(style.overflowY)&&el.scrollHeight>el.clientHeight+1){
        if(event.deltaY<0&&el.scrollTop>0)return true;
        if(event.deltaY>0&&el.scrollTop+el.clientHeight<el.scrollHeight-1)return true;
      }
    }
    return false;
  }
  window.addEventListener('wheel',event=>{
    if(!enabled||preference.matches||!finePointer.matches||event.ctrlKey||event.metaKey||
       event.shiftKey||!event.cancelable||Math.abs(event.deltaX)>Math.abs(event.deltaY)||
       !event.deltaY||nestedScroller(event))return;
    const unit=event.deltaMode===1?16:event.deltaMode===2?window.innerHeight:1;
    const delta=event.deltaY*unit;
    if(!frame){current=window.scrollY;target=current;}
    const next=Math.max(0,Math.min(maxScroll(),target+delta));
    if(next===target&&!frame)return;
    event.preventDefault();
    target=next;
    if(!frame){
      document.documentElement.classList.add('wheel-smoothing');
      frame=requestAnimationFrame(animate);
    }
  },{passive:false});
  // Let direct navigation, touch and scrollbar dragging take over immediately.
  window.addEventListener('pointerdown',stop,{passive:true});
  window.addEventListener('touchstart',stop,{passive:true});
  window.addEventListener('keydown',stop);
  document.addEventListener('click',event=>{if(event.target.closest('a[href^="#"]'))stop();});
  window.addEventListener('scroll',requestProgress,{passive:true});
  window.addEventListener('resize',()=>{stop();requestProgress();});
  document.addEventListener('portfolio:motion',event=>{
    enabled=event.detail&&!preference.matches;
    stop();setupReveals();requestProgress();
  });
  preference.addEventListener('change',()=>{
    enabled=!preference.matches&&!document.body.classList.contains('motion-off');
    stop();setupReveals();
  });
  setupReveals();
  updateProgress();
})();

(() => {
  const flower=document.getElementById('movingFlower');
  const hero=document.querySelector('.hero');
  if(!flower||!hero)return;
  let moved=false;
  function place(){
    const w=hero.clientWidth,h=hero.clientHeight;
    const fw=flower.offsetWidth,fh=flower.offsetHeight;
    const oldX=flower.offsetLeft,oldY=flower.offsetTop;
    const heroRect=hero.getBoundingClientRect();
    const copy=hero.querySelector('.hero-content').getBoundingClientRect();
    const minX=12,maxX=Math.max(minX,w-fw-12);
    const minY=60,maxY=Math.max(minY,h-fh-55);
    const overlaps=(x,y,r)=>x+fw>r.left&&x<r.right&&y+fh>r.top&&y<r.bottom;
    const copyBox={left:copy.left-heroRect.left-10,right:copy.right-heroRect.left+10,
      top:copy.top-heroRect.top-10,bottom:copy.bottom-heroRect.top+10};
    const candidates=[];
    for(const x of [minX,maxX]){
      for(const fraction of [0.12,0.36,0.61,0.82]){
        const y=minY+(maxY-minY)*fraction;
        if(!overlaps(x,y,copyBox)&&Math.hypot(x-oldX,y-oldY)>Math.max(45,fw*.7))
          candidates.push([x,y]);
      }
    }
    if(!candidates.length){
      candidates.push([oldX<w/2?maxX:minX,minY]);
    }
    const [x,y]=candidates[Math.floor(Math.random()*candidates.length)];
    flower.style.left=x+'px';flower.style.top=y+'px';moved=true;
  }
  flower.addEventListener('click',place);
  window.addEventListener('resize',()=>{
    if(!moved)return;
    flower.style.left=Math.max(12,Math.min(hero.clientWidth-flower.offsetWidth-12,flower.offsetLeft))+'px';
    flower.style.top=Math.max(60,Math.min(hero.clientHeight-flower.offsetHeight-55,flower.offsetTop))+'px';
  });
})();

(() => {
  const links=[...document.querySelectorAll('.top-nav a,.nav-cta')];
  const sections=links.map(link=>document.querySelector(link.getAttribute('href')));
  let pending=false,preferred=null;
  function mark(active){
    for(const link of links){
      if(link===active)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    }
  }
  function update(){
    pending=false;
    const header=document.querySelector('.topbar');
    const line=header.getBoundingClientRect().bottom+40;
    const y=window.scrollY;
    if(y<80){mark(null);return;}
    const visible=sections.map((section,i)=>({section,link:links[i]}))
      .filter(item=>item.section&&item.section.getBoundingClientRect().top<=line)
      .sort((a,b)=>a.section.getBoundingClientRect().top-b.section.getBoundingClientRect().top);
    const max=document.documentElement.scrollHeight-window.innerHeight;
    if(max-y<3){mark(links[links.length-1]);return;}
    mark(visible.length?visible[visible.length-1].link:null);
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(update);}}
  for(let i=0;i<links.length;i++){
    links[i].addEventListener('click',()=>{
      if(sections[i]&&sections[i].tagName==='DETAILS')sections[i].open=true;
      mark(links[i]);schedule();
    });
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('hashchange',schedule);
  update();
})();
(() => {
  const chars='0123456789#$%*!@&';
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const running=new Map();
  const links=[...document.querySelectorAll('.top-nav a,.nav-cta')];
  function finish(label){
    const id=running.get(label);
    if(id)cancelAnimationFrame(id);
    running.delete(label);
    label.classList.remove('is-scrambling');
    label.querySelector('.scramble-output').textContent='';
  }
  function scramble(label){
    finish(label);
    if(reduced.matches||document.body.classList.contains('motion-off'))return;
    const original=label.querySelector('.scramble-original').textContent;
    const output=label.querySelector('.scramble-output');
    const start=performance.now();
    let lastChange=-1,frameText='';
    label.classList.add('is-scrambling');
    function tick(time){
      const progress=Math.min(1,(time-start)/520);
      if(progress>=1){finish(label);return;}
      const step=Math.floor((time-start)/42);
      if(step!==lastChange){
        lastChange=step;
        const reveal=Math.floor(progress*original.length);
        frameText=[...original].map((c,i)=>i<reveal||c===' '?c:chars[Math.floor(Math.random()*chars.length)]).join('');
        output.textContent=frameText;
      }
      running.set(label,requestAnimationFrame(tick));
    }
    running.set(label,requestAnimationFrame(tick));
  }
  for(const link of links){
    const textNode=[...link.childNodes].find(node=>node.nodeType===Node.TEXT_NODE&&node.textContent.trim());
    if(!textNode)continue;
    const label=document.createElement('span');
    label.className='scramble-label';
    const original=document.createElement('span');
    original.className='scramble-original';
    original.textContent=textNode.textContent.trim();
    const output=document.createElement('span');
    output.className='scramble-output';
    output.setAttribute('aria-hidden','true');
    label.append(original,output);
    textNode.replaceWith(label);
    link.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')scramble(label);});
    link.addEventListener('focus',()=>{if(link.matches(':focus-visible'))scramble(label);});
    link.addEventListener('click',()=>scramble(label));
  }
  document.addEventListener('portfolio:motion',e=>{
    if(!e.detail)for(const label of [...running.keys()])finish(label);
  });
  reduced.addEventListener('change',()=>{for(const label of [...running.keys()])finish(label);});
})();

(() => {
  const bar=document.querySelector('.topbar');
  if(!bar)return;
  let last=Math.max(0,window.scrollY),direction=0,travel=0,pending=false;
  function update(){
    pending=false;
    const y=Math.max(0,window.scrollY);
    const delta=y-last;
    last=y;
    if(y<100){
      bar.classList.remove('nav-hidden');direction=0;travel=0;return;
    }
    if(Math.abs(delta)<0.5)return;
    const next=delta>0?1:-1;
    if(next!==direction){direction=next;travel=0;}
    travel+=Math.abs(delta);
    if(direction<0&&travel>8)bar.classList.remove('nav-hidden');
    if(direction>0&&travel>22&&!bar.querySelector(':focus-visible')){
      bar.classList.add('nav-hidden');
    }
  }
  window.addEventListener('scroll',()=>{
    if(!pending){pending=true;requestAnimationFrame(update);}
  },{passive:true});
  bar.addEventListener('focusin',e=>{
    if(e.target.matches(':focus-visible'))bar.classList.remove('nav-hidden');
  });
  update();
})();
