// Game patch (balance, in-game settings/music/skins, energy ad, safer records, checkpoints, boss perks, combo). Injected into the game page by src/index.js.
export const PATCH1 = String.raw`/* patch1.js — loaded AFTER the main game script. Overrides/extends game functions. */

/* ---------- 1) Balance (harder game). Old published configs are overridden unless economy.balanceVersion >= 2 ---------- */
var BAL={costGrow:1.40,cardBase:130,cardGrow:2.0,killPtsPerStage:.08,puChance:.25,hpGrow:1.28,atkGrow:1.18,lateFromStage:11,
 attackClear:8,stageClear:45,bonusWave:12,clearGrow:1.1,bossHp:2,bossAtk:1.3};
function balApply(){CFG.costGrow=BAL.costGrow;CFG.cardBase=BAL.cardBase;CFG.cardGrow=BAL.cardGrow;CFG.killPtsPerStage=BAL.killPtsPerStage;CFG.puChance=BAL.puChance;
 CFG.enemy.hpGrow=BAL.hpGrow;CFG.enemy.atkGrow=BAL.atkGrow;CFG.lateFromStage=BAL.lateFromStage;CFG.attackClear=BAL.attackClear;CFG.stageClear=BAL.stageClear;
 CFG.bonusWave=BAL.bonusWave;CFG.clearGrow=BAL.clearGrow;CFG.bossHp=BAL.bossHp;CFG.bossAtk=BAL.bossAtk}
balApply();
var _applyServer=applyServer;
applyServer=function(j){_applyServer(j);var e=(j&&j.config&&j.config.economy)||{};if(!(e.balanceVersion>=2))balApply();else{CFG.bossHp=num(e.bossHp,BAL.bossHp);CFG.bossAtk=num(e.bossAtk,BAL.bossAtk)}};
var _spawn=spawn;
var BOSSFA={lion:"شیر",tiger:"ببر",leopard:"پلنگ",croc:"تمساح",dragon:"اژدها"};
spawn=function(t){_spawn(t);var e=E[E.length-1];if(e&&e.boss){e.hp*=CFG.bossHp;e.max=e.hp;e.atk*=CFG.bossAtk;shake=.7;flashFx();vib([60,40,120]);banner("👑 "+(BOSSFA[t]||"غول")+" وارد شد!")}};
S=function(){var l=G.lv,w=wildOn(),p=G.pk||{};return{max:CFG.dog.hp+l.hp*CFG.perLvl.hp+(G.xhp||0),def:CFG.dog.def+l.def*CFG.perLvl.def+(p.def||0),atk:(CFG.dog.atk+l.atk*CFG.perLvl.atk)*(w?1.35:1)*(1+(p.atk||0)),aspd:(CFG.dog.aspd+l.spd*CFG.perLvl.spd)*(w?1.5:1)*(1+(p.aspd||0))}};
var _beginAttack=beginAttack;
beginAttack=function(){_beginAttack();
 if(G.a===9){pq=[];PUK.slice().sort(function(){return Math.random()-.5}).slice(0,3).forEach(function(k,i){pq.push({t:1.5+i*2.4,k:k})});pq.sort(function(a,b){return a.t-b.t});pq.t=0}
 G.t0=G.tot};

/* ---------- 2) Settings, music and skins inside the game (pause menu) ---------- */
function showPauseMenu(){$("ov").innerHTML="<h1>⏸ توقف</h1><p>مرحله "+fa(G.s)+" · حمله "+fa(G.a)+" · ⭐ "+fa(G.pts)+"</p><button class='btn' id='resume'>ادامه ▶</button><div class='row' style='justify-content:center'><button class='mb' id='sett'>⚙️ تنظیمات</button><button class='mb' id='music'>🎵 موسیقی</button><button class='mb' id='skins'>🎨 اسکین</button></div><button class='btn dg' id='quit'>خروج از بازی</button>";$("ov").classList.add("on")}
var _pauseGame=pauseGame;
pauseGame=function(q){if(q)return _pauseGame(q);if(state!=="play")return;joy=null;state="pause";showPauseMenu()};
var _startScreen=startScreen;
startScreen=function(m){if(state==="pause"){showPauseMenu();return}_startScreen(m);var b=$("start"),c=cpOf(SEL);if(b&&c>1)b.insertAdjacentHTML("beforebegin","<button class='btn' id='cp' style='width:100%;background:linear-gradient(#9be3ff,#4aa3e0);box-shadow:0 5px 0 #26709e;color:#06243a'>💾 ادامه از مرحله "+fa(c)+"</button>")};
unlockTrack=function(id){var prev=state;showAd(function(){state=prev;var fin=function(){lsSet("shep_track",id);lsSet("shep_trk_note_"+id,0);musStop();musStart();showMusic("✔ آهنگ باز شد و پخش می‌شود")};
 if(US)api("/api/ads/music",{track:id}).then(function(j){lsSet("shep_music_until",j.music||{});fin()}).catch(function(e){showMusic(e&&e.error==="ads_disabled"?"تبلیغ هنوز فعال نیست":"اتصال به سرور برقرار نشد")});
 else{var u=musUntil();u[id]=Date.now()+CFG.musicHours*36e5;lsSet("shep_music_until",u);fin()}})};

/* ---------- 3) Ad: card energy never runs out for 10 minutes ---------- */
CFG.enAdMin=10;
function enOn(){return Date.now()<lsGet("shep_enuntil",0)}
function enLeft(){return Math.max(0,Math.ceil((lsGet("shep_enuntil",0)-Date.now())/60000))}
var _update=update;
update=function(dt){if(enOn())dog.en=100;_update(dt);if(enOn())dog.en=100};
(function(){var b=document.createElement("button");b.id="ex";b.title="انرژی ۱۰ دقیقه‌ای";b.textContent="🔋";$("ctl").appendChild(b);
 b.onclick=function(){if(state!=="play")return;joy=null;if(enOn()){banner("🔋 فعال است: "+fa(enLeft())+" دقیقه");return}
  state="pause";$("ov").innerHTML="<h1>🔋 انرژی "+fa(CFG.enAdMin)+" دقیقه‌ای</h1><p>با دیدن یک تبلیغ، "+fa(CFG.enAdMin)+" دقیقه انرژی کارت‌ها تمام نمی‌شود و حتی بدون حرکت دادن سگ، کارت‌ها کار می‌کنند.</p><button class='btn' id='adex'>📺 دیدن تبلیغ</button><button class='btn dg' id='resume'>بعداً</button>";$("ov").classList.add("on")};
 $("ov").addEventListener("click",function(ev){var t=ev.target.closest("button");if(t&&t.id==="adex")showAd(function(){lsSet("shep_enuntil",Date.now()+CFG.enAdMin*60000);state="play";$("ov").classList.remove("on")})});
 setInterval(function(){b.textContent=enOn()?"🔋"+fa(enLeft()):"🔋";b.className=enOn()?"on":""},1000)})();

/* ---------- 4) Record reporting: visible errors, no silent loss ---------- */
reportAttack=function(){if(!US||!RUN||!G)return;
 api("/api/run/attack",{runId:RUN,diff:G.d||1,stage:G.s,attack:G.a,kills:G.ak||0,fodder:G.af||0,points:G.tot}).then(function(j){
  if(j&&typeof j.diamonds==="number")lsSet("shep_dia",j.diamonds);
  if(j&&j.gain){var el=$("dgm");if(el)el.textContent="💎 +"+fa(j.gain)+" الماس جایزه‌ی ۱۰ مرحله!";sfx("win")}
  if(j&&j.cp){var cc=lsGet("shep_cp",{});cc[j.cp.diff]=j.cp.stage;lsSet("shep_cp",cc);var e2=$("dgm");if(e2)e2.textContent=(e2.textContent?e2.textContent+" · ":"")+"💾 ذخیره‌گاه مرحله "+fa(j.cp.stage)+" ثبت شد"}
 }).catch(function(e){var c=e&&e.error;if(c==="unauthorized"){logout();return}if(c==="offline")return;
  RUN=null;var m="⚠️ ثبت رکورد این بازی متوقف شد ("+c+(e&&e.gain!=null?" "+e.gain+">"+e.max:"")+")";banner(m);var el=$("dgm");if(el)el.textContent=m})};

/* ---------- 5) Leaderboard with your own exact rank ---------- */
showBoard=function(){$("ov").innerHTML="<h1>🏆 رکوردها</h1><p>در حال دریافت…</p>";$("ov").classList.add("on");
 api("/api/leaderboard").then(function(j){var me=US&&US.name,mine=j.me,tag=function(r){return(r.diff>1?"سطح "+fa(r.diff)+" · ":"")+"مرحله "+fa(r.stage)+" · حمله "+fa(r.attack)+" · ⭐ "+fa(r.points)};
  $("ov").innerHTML="<h1>🏆 رکوردهای جهانی</h1>"+(mine?"<div class='st' style='border:2px solid var(--gold)'><div style='min-width:34px;font-weight:800'>#"+fa(mine.rank)+"</div><div class='n'>رکورد تو<small>"+tag(mine)+"</small></div></div>":(US?"<p>هنوز رکوردی ثبت نکرده‌ای</p>":"<p>برای ثبت رکورد وارد حساب شو</p>"))+
  (j.records.length?j.records.map(function(r,i){var d=new Date(String(r.at).replace(" ","T")+"Z");return"<div class='st' style='"+(r.username===me?"border:2px solid var(--gold)":"")+"'><div style='min-width:28px;font-weight:800'>"+fa(i+1)+"</div><div class='n'>"+esc(r.username)+"<small>"+tag(r)+"</small></div><small style='opacity:.7'>"+d.toLocaleDateString("fa-IR")+"</small></div>"}).join(""):"<p>هنوز رکوردی ثبت نشده</p>")+"<button class='btn' id='back'>بازگشت</button>"})
 .catch(function(){$("ov").innerHTML="<h1>🏆 رکوردها</h1><p>اتصال به سرور برقرار نشد.</p><button class='btn' id='back'>بازگشت</button>"})};

/* ---------- 6) Exact scoring breakdown after every attack ---------- */
var _renderBetween=renderBetween;
renderBetween=function(){_renderBetween();var el=$("dgm");if(el&&G.t0!=null){var tot=G.tot-G.t0,cb=clearBonus(G.s,G.a);
 el.insertAdjacentHTML("afterend","<div style='font-size:12px;opacity:.85;line-height:1.8'>این حمله: ⭐ +"+fa(tot)+" = شکار و علوفه +"+fa(Math.max(0,tot-cb))+" · جایزه‌ی عبور +"+fa(cb)+(G.intr?" · سود پس‌انداز +"+fa(G.intr):"")+"</div>")}};


/* ---------- 7) Checkpoints: continue from the last saved stage (every 10 stages) ---------- */
function cpOf(d){var c=lsGet("shep_cp",{});return US&&c[d]?Number(c[d]):1}
var _applyMe=applyMe;
applyMe=function(j){_applyMe(j);lsSet("shep_cp",j.checkpoints||{})};
function resumeKit(from){var n=Math.round(14*(1-Math.exp(-(from-1)/18)));["hp","def","atk","spd"].forEach(function(k){G.lv[k]=n});
 var c=Math.min(CFG.cardMax,1+Math.floor((from-1)/20));["fire","wool"].forEach(function(k){G.cd[k]=Math.max(G.cd[k],c)});
 if(from>=21)G.cd.shield=Math.max(G.cd.shield,Math.min(CFG.cardMax,Math.floor(from/20)));
 if(from>=31)G.cd.bolt=Math.max(G.cd.bolt,Math.min(CFG.cardMax,1+Math.floor((from-31)/20)));
 if(from>=41)G.cd.pack=Math.max(G.cd.pack,Math.min(CFG.cardMax,1+Math.floor((from-41)/20)));
 G.pts+=Math.round(40*(from-1)*dm());G.s=from-1;G.a=CFG.attacksPerStage;dog.hp=S().max}
function startRunFrom(from){RUN=null;var d=Math.max(1,Math.min(SEL,maxDiff()));$("ov").innerHTML="<h1>⏳</h1><p>در حال آماده‌سازی…</p>";
 api("/api/run/start",{diff:d,from:from}).then(function(j){RUN=j.runId;lsSet("shep_own_srv",j.owned||[]);newGame();G.d=d;applyBonus(j.bonus);resumeKit(from);beginAttack()})
 .catch(function(e){var c=e&&e.error;if(c==="unauthorized"){logout();showAuth("نشست منقضی شد؛ دوباره وارد شو");return}startScreen(c==="no_checkpoint"?"ذخیره‌گاه معتبر نیست":"اتصال به سرور برقرار نشد")})}

/* ---------- 8) Boss reward: choose 1 of 3 perks (kept for the rest of the run) ---------- */
function perkGold(){return Math.round(120*(1+.1*(G.s-1))*dm())}
function hasUpCard(){return Object.keys(G.cd).some(function(k){return G.cd[k]>0&&G.cd[k]<CFG.cardMax})}
var PERKS=[
 {id:"fang",t:"🦷 نیش تیز",d:"آسیب سگ +۲۰٪",f:function(){G.pk.atk=(G.pk.atk||0)+.2}},
 {id:"haste",t:"💨 چابکی",d:"سرعت حمله +۱۵٪",f:function(){G.pk.aspd=(G.pk.aspd||0)+.15}},
 {id:"fur",t:"🛡️ پوست ضخیم",d:"دفاع +۲",f:function(){G.pk.def=(G.pk.def||0)+2}},
 {id:"heart",t:"❤️ قلب بزرگ",d:"جان +۲ و ترمیم کامل",f:function(){G.xhp=(G.xhp||0)+2;dog.hp=S().max}},
 {id:"gold",t:"💰 گنج",d:"",f:function(){G.pts+=perkGold()}},
 {id:"hunter",t:"🎯 شکارچی",d:"امتیاز شکار +۱۵٪",f:function(){G.pk.kp=(G.pk.kp||0)+.15}},
 {id:"card",t:"🃏 ارتقای کارت",d:"یکی از کارت‌هایت +۱ سطح",ok:hasUpCard,f:function(){var o=Object.keys(G.cd).filter(function(k){return G.cd[k]>0&&G.cd[k]<CFG.cardMax});if(o.length)G.cd[o[Math.floor(Math.random()*o.length)]]++;else G.pts+=perkGold()}},
 {id:"time",t:"⏳ وقت بیشتر",d:"۳ ثانیه بیشتر بین حمله‌ها",f:function(){G.pk.brk=(G.pk.brk||0)+3}}];
function showPerk(){var pool=PERKS.filter(function(p){return!p.ok||p.ok()}).sort(function(){return Math.random()-.5}).slice(0,3);G.perkOffer=pool;
 $("ov").innerHTML="<h1>👑 غول شکست خورد!</h1><p>یک جایزه برای ادامه‌ی بازی انتخاب کن</p><div class='row'>"+pool.map(function(p,i){return"<button class='cd' data-pk2='"+i+"'><div class='ic'>"+p.t.split(" ")[0]+"</div><b>"+p.t.slice(p.t.indexOf(" ")+1)+"</b><span>"+(p.id==="gold"?"+"+fa(perkGold())+" امتیاز":p.d)+"</span></button>"}).join("")+"</div><button class='btn' id='rrk'>"+(passOn()?"✨":"📺")+" انتخاب دوباره</button>";$("ov").classList.add("on")}
var _betweenAttacks=betweenAttacks;
betweenAttacks=function(){if(G.a===CFG.attacksPerStage&&!G.perkPicked&&G.s<CFG.stagesPerLevel){state="perk";showPerk();return}
 G.perkPicked=false;_betweenAttacks();if(G.pk&&G.pk.brk&&state==="between")G.bt+=G.pk.brk};
$("ov").addEventListener("click",function(ev){var t=ev.target.closest("button");if(!t)return;
 if(t.dataset.pk2!==undefined&&state==="perk"){var p=G.perkOffer[Number(t.dataset.pk2)];if(p){p.f();sfx("pick");G.perkPicked=true;betweenAttacks()}}
 else if(t.id==="rrk"&&state==="perk"){needAd(function(){state="perk";showPerk()})}
 else if(t.id==="cp"&&state==="start"){startRunFrom(cpOf(SEL))}});

/* ---------- 9) Combo and game feel ---------- */
var CMB_T=2.5,_lastCmb="";
var _newGame=newGame;
newGame=function(){_newGame();G.pk={};G.combo=0;G.cT=-99;G.clock=0;G.cmax=0};
var _killPts=killPts;
killPts=function(e){var base=_killPts(e);if(G.clock-G.cT>CMB_T)G.combo=0;G.combo++;G.cT=G.clock;if(G.combo>G.cmax)G.cmax=G.combo;
 var cm=1+.1*Math.min(10,G.combo-1);if(e.boss){shake=.9;vib([40,30,90])}
 if(G.combo>=3){fl(dog.x,dog.y-34,"🔥 ×"+fa(G.combo),"#ffb347");if(AUD.ctx&&AUD.set.s)tone(420+Math.min(G.combo,12)*38,.09,"square",.09)}
 return Math.max(1,Math.round(base*cm*(1+((G.pk&&G.pk.kp)||0))))};
var _updateC=update;
update=function(dt){var hp0=dog.hp;G.clock=(G.clock||0)+dt;_updateC(dt);if(dog.hp<hp0-.001)G.combo=0;if(G.combo>0&&G.clock-G.cT>CMB_T)G.combo=0;cmbShow()};
function cmbShow(){var c=$("cmb");if(!c)return;var h="";
 if(G&&G.combo>1&&state==="play"){var left=Math.max(0,CMB_T-(G.clock-G.cT));h="🔥 کمبو ×"+fa(G.combo)+" · +"+fa(Math.min(10,G.combo-1)*10)+"٪ امتیاز<i style='display:block;height:3px;margin-top:3px;background:#ffd34d;width:"+Math.round(left/CMB_T*100)+"%'></i>"}
 if(h!==_lastCmb){_lastCmb=h;c.innerHTML=h;c.style.opacity=h?1:0}}
function flashFx(){var f=$("flash");if(f){f.classList.remove("on");void f.offsetWidth;f.classList.add("on")}}
(function(){if(!document.body||!document.head)return;var st=document.createElement("style");
 st.textContent="#cmb{position:fixed;top:calc(96px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);background:rgba(20,10,0,.62);color:#ffd34d;font-weight:800;font-size:14px;padding:6px 14px;border-radius:14px;pointer-events:none;opacity:0;transition:opacity .2s;z-index:3;text-align:center;min-width:150px}#flash{position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle,transparent 38%,rgba(255,40,20,.6));opacity:0;z-index:4}#flash.on{animation:flx .9s ease-out}@keyframes flx{0%{opacity:1}100%{opacity:0}}";
 document.head.appendChild(st);["cmb","flash"].forEach(function(id){var d=document.createElement("div");d.id=id;document.body.appendChild(d)})})();
`;