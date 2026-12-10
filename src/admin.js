export const ADMIN_HTML = `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>پنل ادمین سگ گله‌بان</title>
<style>
body{font-family:Tahoma,Arial,sans-serif;background:#14210f;color:#f4f1e6;margin:0 auto;padding:14px;max-width:860px}
h2,h3{margin:8px 0}
.box{background:#1f3318;border:1px solid #3b5a2c;border-radius:12px;padding:12px;margin:10px 0}
input,textarea{width:100%;background:#0e170a;color:#f4f1e6;border:1px solid #3b5a2c;border-radius:8px;padding:8px;font-size:14px;box-sizing:border-box;margin:4px 0}
textarea{height:340px;direction:ltr;font-family:monospace;font-size:12px}
button{background:#ffd34d;color:#3a2300;border:0;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer;margin:4px 4px 4px 0}
.row{display:flex;flex-wrap:wrap}
.it{display:flex;gap:6px;align-items:center;justify-content:space-between;border-bottom:1px solid #3b5a2c;padding:6px 0;font-size:13px}
#msg{min-height:20px;margin-top:6px;font-size:13px;word-break:break-word}
.day{border:1px solid #3b5a2c;border-radius:10px;padding:8px;margin:8px 0}
.qr{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;align-items:center}
.qr select,.qr input{width:auto;min-width:90px;flex:1 1 90px;margin:0}
.qr input[type=number]{max-width:110px}
</style></head><body>
<h2>🐕 پنل ادمین</h2>
<div class="box"><input id="key" type="password" placeholder="ADMIN_KEY"><button onclick="login()">ورود</button></div>
<div class="box">
<div class="row"><button onclick="loadDefault()">بارگذاری پیش‌فرض</button><button onclick="loadPublished()">بارگذاری نسخه منتشرشده</button></div>
<textarea id="cfg" spellcheck="false" placeholder="JSON کانفیگ بازی"></textarea>
<input id="note" placeholder="توضیح این نسخه">
<button onclick="saveDraft()">ذخیره به‌عنوان پیش‌نویس</button>
<div id="msg"></div></div>
<div class="box"><h3>📅 اهداف روزانه (فرم)</h3>
<p style="font-size:12px;opacity:.8">اول «بارگذاری از JSON» را بزن، اهداف هر روز را ویرایش کن، بعد «اعمال روی JSON» و در آخر «ذخیره به‌عنوان پیش‌نویس» و «انتشار».</p>
<div class="row"><button onclick="qFromJson()">بارگذاری از JSON</button><button onclick="qApply()">اعمال روی JSON</button></div><div id="qbox"></div></div>
<div class="box"><h3>نسخه‌ها</h3><div id="list"></div></div>
<script>
var $=function(i){return document.getElementById(i)};
$("key").value=sessionStorage.getItem("k")||"";
function api(p,o){o=o||{};o.headers={"authorization":"Bearer "+$("key").value,"x-auth":$("key").value,"content-type":"application/json"};
 return fetch(p,o).then(function(r){return r.json().then(function(j){if(!r.ok)throw j;return j})})}
function msg(t,bad){var m=$("msg");m.textContent=t;m.style.color=bad?"#ff8a7a":"#9be37a"}
function err(e){msg(e&&e.errors?e.errors.join(" | "):((e&&e.error)||"خطا در اتصال"),1)}
function show(c){$("cfg").value=JSON.stringify(c,null,2)}
function login(){sessionStorage.setItem("k",$("key").value);list()}
function list(){api("/api/admin/configs").then(function(j){var L=$("list");L.textContent="";
 j.configs.forEach(function(c){var d=document.createElement("div");d.className="it";
  var s=document.createElement("span");s.textContent="v"+c.version+(c.published?" ✅ منتشرشده":"")+" · "+c.created_at+(c.note?" · "+c.note:"");d.appendChild(s);
  var w=document.createElement("span");
  var b1=document.createElement("button");b1.textContent="باز کردن";b1.onclick=function(){openV(c.version)};
  var b2=document.createElement("button");b2.textContent="انتشار";b2.onclick=function(){publish(c.version)};
  w.appendChild(b1);w.appendChild(b2);d.appendChild(w);L.appendChild(d)});
 msg("وارد شدی ✔")}).catch(err)}
function loadDefault(){api("/api/admin/default").then(function(j){show(j.config);msg("پیش‌فرض بارگذاری شد")}).catch(err)}
function loadPublished(){fetch("/api/config").then(function(r){return r.json()}).then(function(j){show(j.config);msg("نسخه منتشرشده v"+j.version)}).catch(err)}
function openV(v){api("/api/admin/configs/"+v).then(function(j){show(j.config);msg("نسخه v"+v+" باز شد")}).catch(err)}
function saveDraft(){api("/api/admin/configs",{method:"POST",body:JSON.stringify({config:$("cfg").value,note:$("note").value})})
 .then(function(j){msg("ذخیره شد: نسخه v"+j.version+" (هنوز منتشر نشده)");list()}).catch(err)}
function publish(v){if(!confirm("نسخه v"+v+" برای همه بازیکن‌ها منتشر شود؟"))return;
 api("/api/admin/configs/"+v+"/publish",{method:"POST"}).then(function(){msg("نسخه v"+v+" منتشر شد ✔");list()}).catch(err)}
var DAYS=[["sat","شنبه"],["sun","یکشنبه"],["mon","دوشنبه"],["tue","سه‌شنبه"],["wed","چهارشنبه"],["thu","پنجشنبه"],["fri","جمعه"]];
var QF=null;
function qFromJson(){try{QF=JSON.parse($("cfg").value).quests||{}}catch(e){msg("اول کانفیگ را بارگذاری کن (JSON معتبر نیست)",1);return}qRender()}
function mkSel(opts,val,fn){var s=document.createElement("select");opts.forEach(function(o){var op=document.createElement("option");op.value=o[0];op.textContent=o[1];if(o[0]===val)op.selected=true;s.appendChild(op)});s.onchange=function(){fn(s.value)};return s}
function mkNum(val,fn,ph){var n=document.createElement("input");n.type="number";n.value=val;n.placeholder=ph||"";n.oninput=function(){fn(Number(n.value))};return n}
function qRow(day,q,i){var r=document.createElement("div");r.className="qr";
 r.appendChild(mkSel([["kills","شکار"],["fodder_delivered","علوفه به گله"],["reach_stage","رسیدن به مرحله"]],q.type,function(v){q.type=v}));
 r.appendChild(mkNum(q.target,function(v){q.target=v},"مقدار"));
 var rw=q.reward||(q.reward={type:"points",amount:50});
 r.appendChild(mkSel([["points","جایزه: امتیاز"],["card_level","جایزه: سطح کارت"]],rw.type,function(v){rw.type=v;if(v==="card_level"){delete rw.amount;rw.card=rw.card||"fire"}else{delete rw.card;rw.amount=rw.amount||50}qRender()}));
 if(rw.type==="points")r.appendChild(mkNum(rw.amount,function(v){rw.amount=v},"امتیاز"));
 else r.appendChild(mkSel([["pack","🐕 سگ‌ها"],["shield","🛡️ سپر"],["fire","🔥 آتش"],["bolt","⚡ رعد"],["wool","🧶 پشم"]],rw.card,function(v){rw.card=v}));
 var x=document.createElement("button");x.textContent="✖";x.onclick=function(){QF[day].splice(i,1);qRender()};r.appendChild(x);return r}
function qRender(){var box=$("qbox");box.textContent="";DAYS.forEach(function(d){var w=document.createElement("div");w.className="day";var h=document.createElement("b");h.textContent=d[1];w.appendChild(h);
 (QF[d[0]]||[]).forEach(function(q,i){w.appendChild(qRow(d[0],q,i))});
 var add=document.createElement("button");add.textContent="+ هدف";add.onclick=function(){QF[d[0]]=QF[d[0]]||[];QF[d[0]].push({id:"",type:"kills",target:10,reward:{type:"points",amount:50}});qRender()};w.appendChild(add);box.appendChild(w)})}
function qApply(){if(!QF){msg("اول «بارگذاری از JSON» را بزن",1);return}try{var c=JSON.parse($("cfg").value);
 DAYS.forEach(function(d){(QF[d[0]]||[]).forEach(function(q,i){q.id=d[0]+"-"+q.type+"-"+(i+1)})});c.quests=QF;$("cfg").value=JSON.stringify(c,null,2);msg("اهداف روی JSON اعمال شد؛ حالا «ذخیره به‌عنوان پیش‌نویس» را بزن")}catch(e){msg("JSON معتبر نیست",1)}}
if($("key").value)list();
</script></body></html>`;
