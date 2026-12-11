// Game patch (balance, in-game settings/music/skins, energy ad, safer records). Injected into the game page by src/index.js.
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
spawn=function(t){_spawn(t);var e=E[E.length-1];if(e&&e.boss){e.hp*=CFG.bossHp;e.max=e.hp;e.atk*=CFG.bossAtk}};
S=function(){var l=G.lv,w=wildOn();return{max:CFG.dog.hp+l.hp*CFG.perLvl.hp+(G.xhp||0),def:CFG.dog.def+l.def*CFG.perLvl.def,atk:(CFG.dog.atk+l.atk*CFG.perLvl.atk)*(w?1.35:1),aspd:(CFG.dog.aspd+l.spd*CFG.perLvl.spd)*(w?1.5:1)}};
var _beginAttack=beginAttack;
beginAttack=function(){_beginAttack();
 if(G.a===9){pq=[];PUK.slice().sort(function(){return Math.random()-.5}).slice(0,3).forEach(function(k,i){pq.push({t:1.5+i*2.4,k:k})});pq.sort(function(a,b){return a.t-b.t});pq.t=0}
 G.t0=G.tot};

/* ---------- 2) Settings, music and skins inside the game (pause menu) ---------- */
function showPauseMenu(){$("ov").innerHTML="<h1>⏸ توقف</h1><p>مرحله "+fa(G.s)+" · حمله "+fa(G.a)+" · ⭐ "+fa(G.pts)+"</p><button class='btn' id='resume'>ادامه ▶</button><div class='row' style='justify-content:center'><button class='mb' id='sett'>⚙️ تنظیمات</button><button class='mb' id='music'>🎵 موسیقی</button><button class='mb' id='skins'>🎨 اسکین</button></div><button class='btn dg' id='quit'>خروج از بازی</button>";$("ov").classList.add("on")}
var _pauseGame=pauseGame;
pauseGame=function(q){if(q)return _pauseGame(q);if(state!=="play")return;joy=null;state="pause";showPauseMenu()};
var _startScreen=startScreen;
startScreen=function(m){if(state==="pause"){showPauseMenu();return}_startScreen(m)};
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
`;