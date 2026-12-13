(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = 960, H = 540, TILE = 48;
  const $ = (id) => document.getElementById(id);
  const screens = ["mainMenu","levelsScreen","howScreen","pauseScreen","gameOverScreen","completeScreen"];
  const keys = new Set();
  let state = "menu", selectedLevel = 0, levelIndex = 0, world, player, camera = 0;
  let score = 0, coins = 0, lives = 3, timeLeft = 300, elapsed = 0, lastTime = 0;
  let particles = [], popups = [], soundOn = true, audioCtx = null, shake = 0;
  let fireballs = [], invincibleTimer = 0, fireTimer = 0;

  const levelConfigs = [
    {name:"GREEN MEADOW",world:"1-1",length:3900,sky:"#78dafa",ground:"#8bd65d",hill:"#50b96b",difficulty:1},
    {name:"BRICK VALLEY",world:"1-2",length:4500,sky:"#87c9ef",ground:"#c58b53",hill:"#639a75",difficulty:1.35},
    {name:"SKY HIGH",world:"1-3",length:5100,sky:"#8dc8f8",ground:"#9bdc72",hill:"#7a9cce",difficulty:1.7}
  ];

  function audio(freq=440,duration=.09,type="square",volume=.035){
    if(!soundOn)return;
    try{
      audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
      if(audioCtx.state==="suspended")audioCtx.resume();
      const o=audioCtx.createOscillator(),g=audioCtx.createGain();
      o.type=type;o.frequency.setValueAtTime(freq,audioCtx.currentTime);
      g.gain.setValueAtTime(volume,audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);
      o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);
    }catch(e){}
  }
  function sound(kind){
    if(kind==="coin"){audio(880,.07);setTimeout(()=>audio(1320,.1),55)}
    if(kind==="jump")audio(260,.12,"square",.025);
    if(kind==="stomp"){audio(170,.1,"triangle",.05)}
    if(kind==="hurt"){audio(120,.25,"sawtooth",.04)}
    if(kind==="power"){audio(440,.1);setTimeout(()=>audio(660,.1),90);setTimeout(()=>audio(880,.16),180)}
    if(kind==="win"){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>audio(f,.18),i*120))}
    if(kind==="fire")audio(310,.1,"sawtooth",.025);
  }

  function showScreen(id){
    screens.forEach(s=>$(s).classList.toggle("active",s===id));
    $("hud").classList.toggle("visible",id==="__game__");
  }
  function hideScreens(){screens.forEach(s=>$(s).classList.remove("active"));$("hud").classList.add("visible")}
  function menu(){state="menu";showScreen("mainMenu");$("hud").classList.remove("visible")}
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
  function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  function text(str,x,y,size,color="#fff",align="left"){ctx.fillStyle=color;ctx.font="bold "+size+"px monospace";ctx.textAlign=align;ctx.fillText(str,x,y)}
  function overlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
  function platform(x,y,w,h=TILE,type="ground"){world.platforms.push({x,y,w,h,type})}
  function coin(x,y){world.coins.push({x,y,r:11,phase:Math.random()*6,alive:true})}
  function enemy(x,y){world.enemies.push({x,y,w:34,h:34,vx:-42*levelConfigs[levelIndex].difficulty,alive:true,baseY:y})}
  function power(x,y,type){world.powerups.push({x,y,w:30,h:30,type,vy:0,alive:true})}
  function block(x,y,type="brick",used=false){world.blocks.push({x,y,w:TILE,h:TILE,type,used,bump:0})}

  function buildLevel(index){
    levelIndex=index;const cfg=levelConfigs[index];
    world={...cfg,platforms:[],coins:[],enemies:[],blocks:[],powerups:[],finish:cfg.length-145,decor:[],totalCoins:0};
    platform(0,468,800);platform(850,468,600);platform(1530,468,650);platform(2260,468,620);platform(3000,468,900);platform(3970,468,600);
    if(index===0){
      [[370,370,190],[690,320,150],[1030,390,190],[1260,330,145],[1690,365,200],[1970,305,150],[2390,370,160],[2640,315,190],[3210,370,170],[3490,315,170],[3750,365,150]].forEach(p=>platform(...p,28,"ledge"));
    }else if(index===1){
      [[300,370,150],[560,300,160],[880,360,190],[1180,290,180],[1580,360,180],[1850,300,180],[2200,350,170],[2520,280,180],[2860,360,180],[3200,290,200],[3580,350,190],[3910,290,170]].forEach(p=>platform(...p,28,"ledge"));
    }else{
      [[280,390,150],[520,320,150],[790,250,150],[1100,340,150],[1370,270,150],[1650,205,170],[1980,330,160],[2250,260,160],[2550,190,180],[2870,320,160],[3160,245,180],[3490,180,170],[3810,300,180],[4140,230,150]].forEach(p=>platform(...p,28,"ledge"));
    }
    const coinRows=index===0?[[250,400,5],[400,330,4],[720,275,4],[1070,345,4],[1300,285,4],[1740,320,4],[2010,260,4],[2440,325,4],[2700,270,4],[3270,325,4],[3540,270,4]]:[[260,330,4],[580,260,4],[920,320,4],[1220,250,4],[1620,320,4],[1890,260,4],[2240,310,4],[2560,240,4],[2900,320,4],[3240,250,4],[3620,310,4],[3940,250,4]];
    coinRows.forEach(([x,y,n])=>{for(let i=0;i<n;i++)coin(x+i*27,y)});
    for(let x=500;x<world.length-300;x+=index===2?480:560)enemy(x,434);
    for(let x=1050;x<world.length-400;x+=950)enemy(x,434);
    const blockXs=[520,565,610,1110,1155,1740,1785,2430,2475,3300,3345];
    blockXs.forEach((x,i)=>block(x,i%2?270:315,i%3===0?"bonus":"brick"));
    [930,2060,3010].forEach((x,i)=>block(x,390,"bonus"));
    for(let x=180;x<world.length;x+=360)world.decor.push({x,y:468,type:"grass"});
    world.totalCoins=world.coins.length;
    player={x:70,y:350,w:31,h:43,vx:0,vy:0,onGround:false,facing:1,big:false,fire:false,anim:0,invuln:0,dead:false};
    camera=0;particles=[];popups=[];fireballs=[];invincibleTimer=0;fireTimer=0;elapsed=0;timeLeft=300;
    updateHud();
  }

  function start(index){
    selectedLevel=index;score=0;coins=0;lives=3;buildLevel(index);
    state="playing";hideScreens();lastTime=performance.now();audio(660,.08);
  }
  function restart(){buildLevel(levelIndex);state="playing";hideScreens();lastTime=performance.now()}
  function updateHud(){
    $("scoreValue").textContent=String(score).padStart(6,"0");
    $("coinValue").textContent=String(coins).padStart(2,"0");
    $("livesValue").textContent="♥ ".repeat(Math.max(0,lives)).trim()||"—";
    $("worldValue").textContent=levelConfigs[levelIndex].world;
    $("timerValue").textContent=Math.max(0,Math.ceil(timeLeft));
  }
  function addScore(n,x,y){score+=n;popups.push({x,y,text:"+"+n,life:.8});updateHud()}
  function burst(x,y,color,count=8){
    for(let i=0;i<count;i++)particles.push({x,y,vx:(Math.random()-.5)*190,vy:(Math.random()-.8)*180,life:.5+Math.random()*.35,color,size:3+Math.random()*4});
  }
  function damage(){
    if(player.invuln>0||invincibleTimer>0)return;
    if(player.big||player.fire){player.big=false;player.fire=false;player.invuln=1.5;sound("hurt");shake=9;return}
    lives--;player.invuln=1.7;sound("hurt");shake=12;updateHud();
    if(lives<=0){state="gameover";$("finalScore").textContent="SCORE: "+score;$("hud").classList.remove("visible");$("gameOverScreen").classList.add("active")}
    else{player.x=Math.max(35,player.x-100);player.y=300;player.vy=-220}
  }
  function bumpBlock(b){
    if(b.bump>0)return;b.bump=.18;
    if(b.type==="bonus"&&!b.used){
      b.used=true;coin(b.x+24,b.y-30);world.coins[world.coins.length-1].alive=false;
      coins++;addScore(200,b.x,b.y-20);burst(b.x+24,b.y-10,"#ffd84d",8);sound("coin");
      if(Math.random()<.42)power(b.x+9,b.y-35,player.big?"fire":"mushroom");
    }else{burst(b.x+24,b.y,"#b97943",5);sound("stomp")}
  }

  function update(dt){
    if(state!=="playing")return;
    elapsed+=dt;timeLeft-=dt;if(timeLeft<=0){timeLeft=0;damage();if(state!=="playing")return}
    if(player.invuln>0)player.invuln-=dt;if(invincibleTimer>0)invincibleTimer-=dt;if(fireTimer>0)fireTimer-=dt;
    player.anim+=dt*10;
    const left=keys.has("ArrowLeft")||keys.has("a")||keys.has("A"),right=keys.has("ArrowRight")||keys.has("d")||keys.has("D");
    const jump=keys.has(" ")||keys.has("ArrowUp")||keys.has("w")||keys.has("W");
    const speed=player.big?245:270;
    player.vx=(right?1:0)-(left?1:0);if(player.vx)player.facing=Math.sign(player.vx);
    player.vx*=speed;player.x+=player.vx*dt;
    if(jump&&player.onGround){player.vy=-590;sound("jump");player.onGround=false}
    player.vy=Math.min(player.vy+1550*dt,850);player.y+=player.vy*dt;player.onGround=false;
    const pr={x:player.x,y:player.y,w:player.w,h:player.h};
    for(const p of world.platforms){
      if(!overlap(pr,p))continue;
      const prevY=player.y-player.vy*dt;
      if(player.vy>=0&&prevY+player.h<=p.y+12){player.y=p.y-player.h;player.vy=0;player.onGround=true}
      else if(player.vy<0&&prevY>=p.y+p.h-8){player.y=p.y+p.h;player.vy=0;for(const b of world.blocks)if(overlap({x:player.x,y:player.y-3,w:player.w,h:5},b))bumpBlock(b)}
      else if(player.x+player.w/2<p.x+p.w/2)player.x=p.x-player.w;
      else player.x=p.x+p.w;
    }
    for(const b of world.blocks){
      if(b.bump>0)b.bump=Math.max(0,b.bump-dt);
      const box={x:b.x,y:b.y-b.bump*35,w:b.w,h:b.h};
      if(overlap(pr,box)){
        const prevY=player.y-player.vy*dt;
        if(player.vy<0&&prevY>=b.y+b.h-7){player.y=b.y+b.h;player.vy=0;bumpBlock(b)}
        else if(player.vy>=0&&prevY+player.h<=b.y+8){player.y=b.y-player.h;player.vy=0;player.onGround=true}
        else if(player.x+player.w/2<b.x+b.w/2)player.x=b.x-player.w;else player.x=b.x+b.w;
      }
    }
    player.x=Math.max(0,player.x);
    if(player.y>H+120){damage();if(state!=="playing")return;player.y=250;player.vy=0}
    for(const c of world.coins)if(c.alive){
      c.phase+=dt*5;
      if(overlap(pr,{x:c.x-10,y:c.y-10,w:20,h:20})){c.alive=false;coins++;addScore(100,c.x,c.y);burst(c.x,c.y,"#ffda50",7);sound("coin")}
    }
    for(const e of world.enemies)if(e.alive){
      e.x+=e.vx*dt;
      const ground=world.platforms.find(p=>e.x+e.w>p.x&&e.x<p.x+p.w&&Math.abs(e.y+e.h-p.y)<3);
      if(!ground||e.x<0||e.x+e.w>world.length)e.vx*=-1;
      if(overlap(pr,e)){
        if(player.vy>90&&player.y+player.h-e.y<22){e.alive=false;player.vy=-370;addScore(250,e.x,e.y);burst(e.x+17,e.y+15,"#a86d45",9);sound("stomp")}
        else if(invincibleTimer>0){e.alive=false;addScore(250,e.x,e.y);burst(e.x,e.y,"#fff17b",10)}
        else damage();
      }
    }
    for(const p of world.powerups)if(p.alive){
      p.vy=Math.min(p.vy+900*dt,500);p.y+=p.vy*dt;p.x+=p.type==="mushroom"?45*dt:0;
      for(const pl of world.platforms)if(overlap(p,pl)&&p.y+p.h-p.vy*dt<=pl.y+10){p.y=pl.y-p.h;p.vy=0}
      if(overlap(pr,p)){p.alive=false;if(p.type==="mushroom"){player.big=true;addScore(1000,p.x,p.y)}else if(p.type==="fire"){player.fire=true;addScore(1000,p.x,p.y)}else{invincibleTimer=8;addScore(1000,p.x,p.y)}sound("power");burst(p.x,p.y,"#fff",15)}
    }
    for(const f of fireballs){
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=450*dt;f.life-=dt;
      for(const e of world.enemies)if(e.alive&&overlap(f,e)){e.alive=false;f.life=0;addScore(250,e.x,e.y);burst(e.x,e.y,"#ff9d48",8)}
      for(const p of world.platforms)if(overlap(f,p)){f.vy=-260;f.bounces=(f.bounces||0)+1;if(f.bounces>3)f.life=0}
    }
    fireballs=fireballs.filter(f=>f.life>0&&f.x>camera-100&&f.x<camera+W+100);
    if(player.x>world.finish){state="complete";$("completeScore").textContent="SCORE: "+score;$("hud").classList.remove("visible");$("completeScreen").classList.add("active");sound("win")}
    camera=Math.max(0,Math.min(world.length-W,player.x-W*.38));
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=500*dt;p.life-=dt}
    particles=particles.filter(p=>p.life>0);
    for(const p of popups){p.y-=30*dt;p.life-=dt}popups=popups.filter(p=>p.life>0);
    if(Math.floor(elapsed*2)%2===0)updateHud();
  }

  function drawCloud(x,y,s=1){
    ctx.fillStyle="#ffffffd9";ctx.beginPath();ctx.arc(x,y,20*s,0,Math.PI*2);ctx.arc(x+22*s,y-10*s,27*s,0,Math.PI*2);ctx.arc(x+49*s,y,19*s,0,Math.PI*2);ctx.fill();
  }
  function drawBackground(){
    const cfg=world||levelConfigs[0];rect(0,0,W,H,cfg.sky);
    const offset=camera*.22;
    for(let i=0;i<8;i++){let x=((i*190-offset)%(W+230)+W+230)%(W+230)-80;drawCloud(x,75+(i%3)*52,.75+(i%2)*.25)}
    for(let i=0;i<7;i++){let x=((i*250-camera*.35)%(W+300)+W+300)%(W+300)-100;ctx.fillStyle=cfg.hill;ctx.beginPath();ctx.arc(x,480,105+(i%3)*22,Math.PI,0);ctx.fill();ctx.fillStyle="#ffffff20";ctx.beginPath();ctx.arc(x-25,460,25,Math.PI,0);ctx.fill()}
    for(let i=0;i<5;i++){const x=((i*310-camera*.55)%(W+350)+W+350)%(W+350)-100;drawCloud(x,390+(i%2)*45,.55)}
  }
  function drawPlatform(p){
    const x=Math.floor(p.x-camera);if(x+p.w<0||x>W)return;
    if(p.type==="ground"){
      rect(x,p.y,p.w,p.h,"#9b623e");rect(x,p.y,p.w,12,world.ground);rect(x,p.y+12,p.w,5,"#5d9c45");
      for(let xx=0;xx<p.w;xx+=48){rect(x+xx,p.y+25,2,2,"#70452f");rect(x+xx+20,p.y+43,3,3,"#70452f")}
    }else{
      rect(x,p.y,p.w,p.h,"#b96f3d");rect(x,p.y,p.w,8,"#e8a75e");rect(x,p.y+8,p.w,3,"#8d4d32");
      for(let xx=0;xx<p.w;xx+=48){rect(x+xx,p.y+11,3,p.h-11,"#8d4d32");rect(x+xx+23,p.y+23,3,p.h-23,"#8d4d32")}
    }
  }
  function drawPipe(x,y,h=85){
    x=Math.floor(x-camera);if(x<-70||x>W+70)return;
    rect(x+7,y+15,45,h-15,"#168e48");rect(x,y,59,23,"#35c765");rect(x+5,y+4,49,5,"#8af18c");rect(x+8,y+23,6,h-23,"#0b743d");rect(x+51,y+23,5,h-23,"#0b743d");
  }
  function drawWorld(){
    for(const p of world.platforms)drawPlatform(p);
    for(let x=740;x<world.length-300;x+=980)drawPipe(x,383,85+(x%2)*25);
    for(const b of world.blocks){
      const x=Math.floor(b.x-camera),y=b.y-b.bump*35;if(x<-60||x>W+60)continue;
      if(b.type==="bonus"&&!b.used){rounded(x,y,48,48,5,"#f5b83f");rect(x+4,y+4,40,40,"#ffd85b");rect(x+9,y+9,30,30,"#e69a32");text("?",x+24,y+33,25,"#fff3a4","center")}
      else{rect(x,y,48,48,"#a95c3b");rect(x+3,y+3,42,42,"#d7824d");rect(x+4,y+21,40,4,"#8e482f");rect(x+21,y+4,4,17,"#8e482f");rect(x+9,y+8,4,5,"#f2ae70")}
    }
    for(const c of world.coins)if(c.alive){
      const x=c.x-camera;if(x<-20||x>W+20)continue;const width=Math.max(4,Math.abs(Math.cos(c.phase))*17);
      ctx.fillStyle="#f8b82f";ctx.beginPath();ctx.ellipse(x,c.y,width,14,0,0,Math.PI*2);ctx.fill();rect(x-2,c.y-8,4,16,"#fff19a");
    }
    for(const e of world.enemies)if(e.alive){
      const x=e.x-camera;rounded(x,e.y+7,34,27,9,"#a95b3d");rounded(x+4,e.y,26,20,8,"#c67a4d");rect(x+8,e.y+12,5,6,"#fff");rect(x+21,e.y+12,5,6,"#fff");rect(x+10,e.y+14,2,4,"#28394c");rect(x+23,e.y+14,2,4,"#28394c");rect(x+5,e.y+30,10,4,"#56382e");rect(x+21,e.y+30,10,4,"#56382e");
    }
    for(const p of world.powerups)if(p.alive){
      const x=p.x-camera;const color=p.type==="mushroom"?"#ef5c50":p.type==="fire"?"#ff9a36":"#ffe45b";
      rounded(x,p.y+7,30,23,10,color);rounded(x+3,p.y,24,15,8,p.type==="star"?"#ffe45b":"#fff0d0");rect(x+7,p.y+18,4,5,"#fff");rect(x+19,p.y+18,4,5,"#fff");
    }
    const fx=world.finish-camera;rect(fx,230,8,238,"#e9f3f2");rounded(fx-4,218,17,17,4,"#ffcf4e");rect(fx+8,235,65,42,"#4cc66b");rect(fx+8,235,55,5,"#9af18a");rect(fx+8,272,14,7,"#278e54");
    for(let x=0;x<world.length;x+=350){if(x-camera<-20||x-camera>W+20)continue;rect(x-camera,452,4,16,"#438c42");rect(x-camera-6,447,7,5,"#5cbd55");rect(x-camera+4,444,6,8,"#5cbd55")}
  }
  function drawPlayer(){
    if(!player)return;if(player.invuln>0&&Math.floor(elapsed*13)%2===0)return;
    const x=Math.floor(player.x-camera),y=Math.floor(player.y),w=player.w,h=player.h;
    ctx.save();if(player.facing<0){ctx.translate(x+w,0);ctx.scale(-1,1);ctx.translate(-x,0)}
    const coat=invincibleTimer>0?(Math.floor(elapsed*12)%2?"#fff17c":"#ff7ad4"):player.fire?"#e65a42":"#ed6849";
    rect(x+5,y+15,w-10,h-20,coat);rect(x+2,y+12,w-4,9,"#f7bd82");rect(x+3,y+5,w-6,12,"#ffcb59");rect(x,y+9,w,6,"#dc8a35");rect(x+8,y+23,5,7,"#fff");rect(x+19,y+23,5,7,"#fff");rect(x+10,y+25,2,4,"#253a54");rect(x+21,y+25,2,4,"#253a54");rect(x+8,y+h-6,9,6,"#64412f");rect(x+20,y+h-6,9,6,"#64412f");
    if(player.big){rect(x+3,y-5,w-6,7,"#f4bd53");rect(x+8,y-12,w-16,8,"#e9a23b")}
    ctx.restore();
    if(invincibleTimer>0){ctx.strokeStyle="#fff49a";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+w/2,y+h/2,32+Math.sin(elapsed*12)*3,0,Math.PI*2);ctx.stroke()}
  }
  function drawEffects(){
    for(const f of fireballs){ctx.fillStyle="#ff7a32";ctx.beginPath();ctx.arc(f.x-camera,f.y,9,0,Math.PI*2);ctx.fill();ctx.fillStyle="#ffe78a";ctx.beginPath();ctx.arc(f.x-camera-2,f.y-2,4,0,Math.PI*2);ctx.fill()}
    for(const p of particles){ctx.globalAlpha=Math.max(0,p.life*1.5);rect(p.x-camera,p.y,p.size,p.size,p.color)}ctx.globalAlpha=1;
    for(const p of popups){ctx.globalAlpha=Math.min(1,p.life*2);text(p.text,p.x-camera,p.y,14,"#fff7a0","center")}ctx.globalAlpha=1;
  }
  function draw(){
    ctx.save();if(shake>0){ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake=Math.max(0,shake-.7)}
    drawBackground();if(world){drawWorld();drawEffects();drawPlayer()}
    if(state==="menu"||state==="levels"||state==="how")drawDemo();
    ctx.restore();
  }
  function drawDemo(){
    const t=performance.now()/1000;const x=150+(t*38%700);rounded(x,410+Math.sin(t*3)*7,30,43,7,"#ed6849");rect(x+2,405+Math.sin(t*3)*7,27,10,"#ffca57");rect(x+18,425+Math.sin(t*3)*7,4,6,"#fff");
    for(let i=0;i<5;i++){const cx=(i*205-t*45)%(W+60);ctx.fillStyle="#f8bf3d";ctx.beginPath();ctx.ellipse(cx<0?cx+W+60:cx,370+Math.sin(t*2+i)*10,7,12,0,0,Math.PI*2);ctx.fill()}
  }
  function loop(now){
    const dt=Math.min((now-lastTime)/1000||0,.033);lastTime=now;
    if(state==="playing")update(dt);
    draw();requestAnimationFrame(loop);
  }

  function fire(){
    if(state!=="playing"||!player.fire||fireTimer>0)return;
    fireballs.push({x:player.x+(player.facing>0?player.w:0),y:player.y+player.h*.55,vx:player.facing*440,vy:-170,life:2});
    fireTimer=.32;sound("fire");
  }
  function pause(){if(state==="playing"){state="paused";$("pauseScreen").classList.add("active");$("hud").classList.remove("visible")}}
  function resume(){if(state==="paused"){$("pauseScreen").classList.remove("active");state="playing";$("hud").classList.add("visible");lastTime=performance.now()}}
  function backToMenu(){world=null;state="menu";menu()}

  document.addEventListener("keydown",e=>{
    if(["ArrowLeft","ArrowRight","ArrowUp"," ","Escape"].includes(e.key))e.preventDefault();
    keys.add(e.key);
    if(e.repeat)return;
    if(e.key==="Escape"){if(state==="playing")pause();else if(state==="paused")resume()}
    if((e.key==="r"||e.key==="R")&&["playing","paused","gameover"].includes(state))restart();
    if(e.key==="f"||e.key==="F")fire();
    if((e.key===" "||e.key==="ArrowUp"||e.key==="w"||e.key==="W")&&state==="playing"&&player?.onGround){player.vy=-590;player.onGround=false;sound("jump")}
  });
  document.addEventListener("keyup",e=>keys.delete(e.key));
  window.addEventListener("blur",()=>keys.clear());

  $("playButton").addEventListener("click",()=>start(0));
  $("levelsButton").addEventListener("click",()=>{$("levelsScreen").classList.add("active")});
  $("howButton").addEventListener("click",()=>{$("howScreen").classList.add("active")});
  document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).classList.remove("active")));
  document.querySelectorAll(".level-card").forEach(b=>b.addEventListener("click",()=>{
    selectedLevel=Number(b.dataset.level);document.querySelectorAll(".level-card").forEach(c=>c.classList.toggle("selected",c===b));
  }));
  $("startSelected").addEventListener("click",()=>start(selectedLevel));
  $("pauseButton").addEventListener("click",pause);$("resumeButton").addEventListener("click",resume);
  $("pauseRestart").addEventListener("click",restart);$("retryButton").addEventListener("click",restart);
  $("pauseMenu").addEventListener("click",backToMenu);$("gameOverMenu").addEventListener("click",backToMenu);$("completeMenu").addEventListener("click",backToMenu);
  $("nextButton").addEventListener("click",()=>start((levelIndex+1)%levelConfigs.length));
  $("soundToggle").addEventListener("click",()=>{soundOn=!soundOn;$("soundToggle").classList.toggle("muted",!soundOn);$("soundToggle").textContent=soundOn?"♫":"♩"});
  $("pauseScreen").addEventListener("click",e=>{if(e.target===$("pauseScreen"))resume()});
  const touchButtons=[...document.querySelectorAll(".mobile-hint span")];
  touchButtons.forEach((b,i)=>{
    const key=i===0?"ArrowLeft":i===1?"ArrowRight":" ";
    b.addEventListener("pointerdown",e=>{e.preventDefault();keys.add(key);if(key===" "&&player?.onGround){player.vy=-590;player.onGround=false;sound("jump")}});
    ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>keys.delete(key)));
  });
  document.addEventListener("keydown",e=>{if(e.key===" "&&state==="playing"&&player?.fire)fire()});

  menu();buildLevel(0);state="menu";requestAnimationFrame(loop);
})();