(() => {
  const canvas=document.getElementById('aboutMesh');
  const scene=canvas.closest('.mesh-scene');
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const caption=scene.querySelector('.scene-caption');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const count=3600,points=[];
  const golden=Math.PI*(3-Math.sqrt(5));
  const names=['STRUCTURE','RIPPLES','CONSTELLATION'];
  let w=0,h=0,ratio=1,scale=1,frame=0,visible=true;
  let shape=0,morphStart=0,morphing=false,clock=0,last=0;
  let pointerX=0,pointerY=0,tx=0,ty=0,force=0,forceTarget=0;
  const enabled=()=>!reduced.matches&&!document.body.classList.contains('motion-off');
  for(let i=0;i<count;i++){
    const u=(i%60)/59*2-1,v=Math.floor(i/60)/59*2-1;
    const ray=i%72,radial=(Math.floor(i/72)+1)/50;
    const sy=1-2*(i+.5)/count,sr=Math.sqrt(1-sy*sy),sa=i*golden;
    points.push({u,v,angle:ray/72*Math.PI*2,r:radial,
      sx:Math.cos(sa)*sr,sy,sz:Math.sin(sa)*sr,
      x:0,y:0,fromX:0,fromY:0,light:((i*16807)%101)/101});
  }
  function position(p,type,t){
    if(type===0){
      const z=.11*Math.sin(p.u*3.1+p.v*2.2+t*.48)+.05*Math.cos(p.v*4-t*.33);
      const x=p.u*.83+.025*Math.sin(p.v*4+t*.38);
      const y=p.v*.81+.052*Math.sin(p.u*4+t*.58)+.022*Math.sin(p.v*5+p.u*2-t*.4);
      const depth=1-z*.22;
      return [x/depth,y/depth,.48+z];
    }
    if(type===1){
      const a=p.angle+(1-p.r)*1.65+t*.035;
      const r=.12+p.r*.80;
      return [Math.cos(a)*r,Math.sin(a)*r,.40+(1-p.r)*.22];
    }
    const a=t*.09,ca=Math.cos(a),sa=Math.sin(a);
    const x=p.sx*ca+p.sz*sa,z=-p.sx*sa+p.sz*ca;
    const perspective=1-z*.10;
    return [x*.87/perspective,p.sy*.87/perspective,.45+z*.28];
  }
  function resize(){
    w=scene.clientWidth;h=scene.clientHeight;
    if(!w||!h)return;
    ratio=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    scale=Math.min(w*.90,h*.92)/2;
    schedule();
  }
  function draw(time){
    frame=0;
    if(!visible||!w||!h)return;
    const dt=last?Math.min(50,time-last):16;last=time;
    if(enabled())clock+=dt*.001;
    force+=(forceTarget-force)*(1-Math.exp(-dt/(forceTarget?95:260)));
    if(Math.abs(force-forceTarget)<.002)force=forceTarget;
    pointerX+=(tx-pointerX)*.08;pointerY+=(ty-pointerY)*.08;
    const progress=morphing?Math.min(1,(time-morphStart)/950):1;
    const ease=progress*progress*(3-2*progress);
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const cx=w/2,cy=h/2;
    const paths=Array.from({length:8},()=>new Path2D());
    for(const p of points){
      const [x,y,depth]=position(p,shape,clock);
      p.x=morphing?p.fromX+(x-p.fromX)*ease:x;
      p.y=morphing?p.fromY+(y-p.fromY)*ease:y;
      let xx=cx+p.x*scale,yy=cy+p.y*scale;
      if(force>.001){
        const dx=xx-pointerX,dy=yy-pointerY;
        const sigma=scale*.40;
        const influence=Math.exp(-(dx*dx+dy*dy)/(2*sigma*sigma))*force;
        // Straight outward displacement, with a stable variation per point.
        const jitterX=Math.sin(p.u*53+p.v*29);
        const jitterY=Math.cos(p.u*37-p.v*61);
        xx+=(dx*.18+jitterX*scale*.012)*influence;
        yy+=(dy*.18+jitterY*scale*.012)*influence;
      }
      const shade=Math.max(0,Math.min(7,Math.floor((depth*.72+p.light*.28)*8)));
      const r=Math.max(.45,Math.min(1.05,scale/265))*(.75+p.light*.30);
      paths[shade].moveTo(xx+r,yy);paths[shade].arc(xx,yy,r,0,Math.PI*2);
    }
    if(progress===1)morphing=false;
    for(let i=0;i<8;i++){
      const b=105+i*19;
      ctx.fillStyle=i<5?'rgba('+b+','+Math.round(b*.91)+','+Math.round(b*.80)+',.82)':
        'rgba('+b+','+Math.round(b*.71)+','+Math.round(b*.43)+',.88)';
      ctx.fill(paths[i]);
    }
    scene.classList.add('mesh-ready');
    if(enabled()||morphing||force!==forceTarget)schedule();
  }
  function schedule(){if(!frame&&visible)frame=requestAnimationFrame(draw);}
  function select(next){
    if(next===shape)return;
    for(const p of points){p.fromX=p.x;p.fromY=p.y;}
    shape=next;caption.textContent=names[shape];
    scene.setAttribute('aria-label',names[shape]+' particle mesh');
    morphing=enabled();morphStart=performance.now();schedule();
  }
  document.querySelectorAll('[data-discipline]').forEach(button=>{
    button.addEventListener('click',()=>select(Number(button.dataset.discipline)));
  });
  scene.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||!enabled())return;
    const r=scene.getBoundingClientRect();
    tx=e.clientX-r.left;ty=e.clientY-r.top;
    if(!forceTarget){pointerX=tx;pointerY=ty;}
    forceTarget=1;schedule();
  },{passive:true});
  function release(){forceTarget=0;schedule();}
  scene.addEventListener('pointerleave',release);
  document.addEventListener('portfolio:motion',()=>{
    forceTarget=0;force=0;morphing=false;last=0;schedule();
  });
  reduced.addEventListener('change',()=>{forceTarget=0;force=0;morphing=false;last=0;schedule();});
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(scene);
  else window.addEventListener('resize',resize);
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;last=0;
    if(visible)schedule();
    else{if(frame)cancelAnimationFrame(frame);frame=0;force=forceTarget=0;}
  },{rootMargin:'80px'}).observe(scene);
  resize();
})();
