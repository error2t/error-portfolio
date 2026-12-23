(() => {
  let canvas=document.getElementById('portraitDots');
  const layer=canvas.parentElement;
  const image=layer.querySelector('img');
  const hero=document.querySelector('.hero');
  const stage=hero.querySelector('.hero-art');
  stage.classList.add('portrait-stage');
  document.body.appendChild(stage);
  const bytes=Uint8Array.from(atob(portraitDotData),c=>c.charCodeAt(0));
  const source=new DataView(bytes.buffer);
  const count=bytes.length/7;
  const points=new Float32Array(count*6);
  const random=n=>{const v=Math.sin(n*12.9898+78.233)*43758.5453;return v-Math.floor(v);};
  for(let i=0;i<count;i++){
    const p=i*7,k=i*6;
    const x=source.getUint16(p,true),y=source.getUint16(p+2,true);
    points.set([x/1024,y/1024,bytes[p+4]/255,bytes[p+5]/255,bytes[p+6]/255,random(i+1)],k);
  }
  let gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true});
  let program=null,ctx=null;
  function compile(type,text){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,text);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('Shader unavailable');
    return sh;
  }
  try{
    if(!gl)throw Error('WebGL unavailable');
    const vertex=compile(gl.VERTEX_SHADER,`
      precision highp float;
      attribute vec2 aPosition;
      attribute vec3 aColor;
      attribute float aSeed;
      uniform vec2 uViewport;
      uniform vec2 uOrigin;
      uniform float uSize;
      uniform float uScatter;
      uniform float uRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main(){
        float second=fract(aSeed*71.31);
        vec2 p=uOrigin+aPosition*uSize;
        p.x+=((aPosition.x-0.5)*1.05+(aSeed-0.5)*0.35)*uSize*uScatter;
        p.y+=(second-0.5)*uSize*0.24*uScatter;
        gl_Position=vec4(p.x/uViewport.x*2.0-1.0,1.0-p.y/uViewport.y*2.0,0.0,1.0);
        float lum=dot(aColor,vec3(0.299,0.587,0.114));
        gl_PointSize=max(0.75,uSize/512.0*(0.88+0.24*lum))*uRatio;
        vColor=min(aColor*1.12+vec3(0.015),vec3(1.0));
        float edge=min(min(p.x,uViewport.x-p.x),min(p.y,uViewport.y-p.y));
        vAlpha=(0.93-0.32*uScatter)*smoothstep(0.0,24.0,edge);
      }`);
    const fragment=compile(gl.FRAGMENT_SHADER,`
      precision mediump float;
      varying vec3 vColor;
      varying float vAlpha;
      void main(){
        float d=length(gl_PointCoord-vec2(0.5));
        float a=1.0-smoothstep(0.35,0.5,d);
        if(a<0.05)discard;
        gl_FragColor=vec4(vColor,a*vAlpha);
      }`);
    program=gl.createProgram();
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Program unavailable');
    gl.useProgram(program);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
    for(const [name,n,offset] of [['aPosition',2,0],['aColor',3,8],['aSeed',1,20]]){
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,24,offset);
    }
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);
  }catch(error){
    if(gl){const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;}
    gl=null;ctx=canvas.getContext('2d');
  }
  let width=0,height=0,size=0,ox=0,oy=0,ratio=1;
  let scatter=0,target=0,frame=0,last=0;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function resize(){
    const heroHeight=hero.offsetHeight;
    const mobile=window.innerWidth<=760;
    const documentTop=hero.getBoundingClientRect().top+window.scrollY;
    stage.style.setProperty('--stage-top',(documentTop+(mobile?heroHeight*.02:0))+'px');
    stage.style.setProperty('--stage-height',(heroHeight*(mobile?.54:.67))+'px');
    width=canvas.clientWidth;height=canvas.clientHeight;
    ratio=Math.min(Math.max(window.devicePixelRatio||1,1.5),2);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    size=Math.min(layer.clientWidth,layer.clientHeight);
    ox=(width-size)/2;
    oy=(height-layer.clientHeight)/2;
    request();
  }
  function smoothstep(a,b,x){
    const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
  }
  function render(time){
    frame=0;
    if(!width||!height)return;
    const dt=last?Math.min(50,time-last):16;
    last=time;
    scatter+=(target-scatter)*(1-Math.exp(-dt/85));
    if(Math.abs(target-scatter)<0.001)scatter=target;
    // The stage stays fixed in the viewport while the page scrolls behind it.
    const scrollProgress=window.scrollY/Math.max(1,hero.offsetHeight);
    const stageOpacity=reduced.matches||document.body.classList.contains('motion-off')?1:1-smoothstep(.10,1.02,scrollProgress);
    stage.style.opacity=String(stageOpacity);
    stage.style.visibility=stageOpacity===0?'hidden':'visible';
    if(stageOpacity===0){scatter=target;return;}
    // The assembled image fills the gaps between points. It fades as the dots disperse.
    image.style.opacity=String(1-smoothstep(0.06,0.50,scatter));
    canvas.style.opacity=String(0.32+0.68*smoothstep(0.015,0.38,scatter));
    if(gl){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(gl.getUniformLocation(program,'uViewport'),width,height);
      gl.uniform2f(gl.getUniformLocation(program,'uOrigin'),ox,oy);
      gl.uniform1f(gl.getUniformLocation(program,'uSize'),size);
      gl.uniform1f(gl.getUniformLocation(program,'uScatter'),scatter);
      gl.uniform1f(gl.getUniformLocation(program,'uRatio'),ratio);
      gl.drawArrays(gl.POINTS,0,count);
    }else if(ctx){
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
      ctx.globalAlpha=0.93-0.32*scatter;
      for(let i=0;i<count;i++){
        const k=i*6,x=points[k],y=points[k+1],seed=points[k+5];
        if((Math.round(x*1024)-1)%4!==0||(Math.round(y*1024)-1)%4!==0)continue;
        const px=ox+x*size+((x-0.5)*1.05+(seed-0.5)*0.35)*size*scatter;
        const py=oy+y*size+(seed*71.31%1-0.5)*size*0.24*scatter;
        const r=points[k+2],g=points[k+3],b=points[k+4];
        const radius=Math.max(0.5,size/512*(0.77+0.30*(r*.299+g*.587+b*.114)));
        ctx.fillStyle='rgb('+Math.round(r*255)+','+Math.round(g*255)+','+Math.round(b*255)+')';
        ctx.beginPath();ctx.arc(px,py,radius,0,Math.PI*2);ctx.fill();
      }
    }
    if(layer.classList.contains('particles-active')===false&&(gl||ctx))layer.classList.add('particles-active');
    if(scatter!==target)request();
  }
  function request(){if(!frame)frame=requestAnimationFrame(render);}
  function onScroll(){
    const off=reduced.matches||document.body.classList.contains('motion-off');
    if(off){stage.style.opacity='1';stage.style.visibility='visible';}
    target=off?0:Math.max(0,Math.min(1,window.scrollY/(hero.offsetHeight*0.68)));
    request();
  }
  window.addEventListener('resize',resize);
  window.addEventListener('scroll',onScroll,{passive:true});
  document.addEventListener('portfolio:motion',onScroll);
  reduced.addEventListener('change',onScroll);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(layer);
  resize();onScroll();
})();
