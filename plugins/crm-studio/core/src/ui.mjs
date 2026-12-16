// CRM Studio standalone UI, served by the daemon. Rail: Dashboard,
// Database, Campaign, Chat, Setting at the bottom. Data comes from the
// gated runtime routes; empty states stay empty, no dummy rows. Menu lock
// state comes from /v1/entitlement and the daemon enforces it again.

const style = `
:root{color-scheme:light dark}
*{box-sizing:border-box}
body{font-family:system-ui,-apple-system,sans-serif;font-size:15px;margin:0;display:flex;min-height:100vh}
nav{width:210px;padding:16px;border-right:1px solid #8884;display:flex;flex-direction:column;gap:6px;position:sticky;top:0;height:100vh}
nav .brand{font-weight:800;font-size:17px;padding:6px 12px 14px}
nav button{text-align:left;padding:12px;border-radius:10px;border:1px solid transparent;background:none;font-size:15px;cursor:pointer;color:inherit;min-height:44px}
nav button.active{border-color:#8886;font-weight:700}
nav button.locked{opacity:.45}
nav .spacer{flex:1}
main{flex:1;padding:24px;max-width:1100px}
h1{font-size:32px;margin:0 0 8px}
h2{font-size:20px;margin:0 0 10px}
label{display:block;margin:14px 0 6px;font-weight:600}
input,select,textarea{width:100%;padding:12px;font-size:15px;border-radius:10px;border:1px solid #8888;background:transparent;color:inherit}
textarea{min-height:90px}
button.primary{margin-top:14px;padding:14px 22px;font-size:15px;font-weight:700;border-radius:10px;border:0;background:#2563eb;color:#fff;cursor:pointer;min-height:44px}
button.plain{padding:10px 16px;font-size:14px;border-radius:10px;border:1px solid #8888;background:none;color:inherit;cursor:pointer;min-height:44px;margin:4px 4px 4px 0}
button.danger{border-color:#c0392b;color:#c0392b}
.card{border:1px solid #8884;border-radius:14px;padding:18px;margin:16px 0}
.muted{opacity:.75}.err{color:#c0392b}.ok{color:#1e8449}
table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #8883;text-align:left;font-size:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.stat{border:1px solid #8884;border-radius:14px;padding:16px}
.stat b{font-size:28px;display:block}
.bar{height:22px;border-radius:6px;margin:6px 0}
.row{display:flex;gap:12px;flex-wrap:wrap}.row>*{flex:1;min-width:180px}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.tabs button{padding:10px 14px;border-radius:10px;border:1px solid #8886;background:none;color:inherit;cursor:pointer;min-height:44px}
.tabs button.active{font-weight:700;border-color:#2563eb}
`;

export function appHtml() {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>CRM Studio</title><style>${style}</style></head><body>
<nav id="rail" aria-label="Menu CRM Studio"><div class="brand">CRM Studio</div><button data-menu="dashboard">Dashboard</button><button data-menu="database">Database</button><button data-menu="campaign">Campaign</button><button data-menu="chat">Chat</button><div class="spacer"></div><button data-menu="setting">Setting</button></nav>
<main>
<h1>CRM Studio</h1>
<p class="muted" id="status">Memuat status…</p>
<div id="page"></div>
</main>
<script>
// Boot watchdog in its own script block: if the main script below fails
// to parse or the status load never settles, the user still gets a plain
// message and a retry button instead of a silent "Memuat status…" hang.
// The static rail above is replaced by renderRail() as soon as the main
// script runs, before any async status load.
window.__crmReady=false;
window.__crmBootTimer=setTimeout(function(){
  if(window.__crmReady)return;
  var s=document.getElementById("status"),p=document.getElementById("page");
  if(s)s.textContent="CRM Studio belum bisa memuat status.";
  if(p){
    p.innerHTML='<section class="card"><h2>Belum bisa memuat</h2><p>CRM Studio belum bisa terhubung ke layanan lokal di perangkat ini. Pastikan aplikasi CRM Studio tetap terbuka, lalu coba lagi.</p><button class="primary" id="retryBoot" type="button">Coba lagi</button></section>';
    var b=document.getElementById("retryBoot");
    if(b)b.onclick=function(){location.reload()};
  }
},12000);
</script>
<script>
var menus=[["dashboard","Dashboard"],["database","Database"],["campaign","Campaign"],["chat","Chat"],["setting","Setting"]];
var stageLabels={cold:"Cold",warm:"Warm",hot:"Hot",tunda:"Tunda",blokir:"Blokir",tidak_valid:"Tidak valid"};
var stageColors={cold:"#8fb8e8",warm:"#f2c48d",hot:"#e8a0a0",tunda:"#c9b8e8",blokir:"#9a9a9a",tidak_valid:"#d8d8d8"};
var token=localStorage.getItem("crmToken")||"",orderId=null,ent=null,page="dashboard",settingTab="whatsapp";
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function plainError(code){
  var map={
    daemon_unreachable:"layanan lokal CRM Studio tidak terjangkau",
    timeout:"layanan lokal CRM Studio tidak menjawab",
    not_signed_in:"sesi tidak berlaku",
    email_not_verified:"email belum terverifikasi",
    bad_response:"jawaban layanan lokal tidak terbaca",
    owner_only_use_registration:"jalur ini khusus owner, gunakan registrasi",
    owner_login_unavailable:"kode masuk owner belum bisa dikirim"
  };
  return map[code]||("terjadi kesalahan ("+code+")");
}
function markReady(){
  window.__crmReady=true;
  if(window.__crmBootTimer)clearTimeout(window.__crmBootTimer);
}
function showRetry(message){
  $("status").textContent=message;
  $("page").innerHTML='<section class="card"><h2>Belum bisa memuat</h2><p>'+esc(message)+'</p><button class="primary" id="retryLoad" type="button">Coba lagi</button></section>';
  $("retryLoad").onclick=function(){$("status").textContent="Memuat status…";refresh()};
  markReady();
}
function expireSession(){
  token="";localStorage.removeItem("crmToken");ent=null;renderRail();
  $("status").textContent="Sesi tidak berlaku, masuk lagi.";
  renderAuth();markReady();
}
// Every call settles: an 8s AbortController timeout plus a catch that
// turns a dead daemon into an error body, so no caller can hang or die
// on an unhandled rejection. _status 0 means unreachable/timeout,
// 401 means the session is gone.
async function api(path,opts){
  opts=opts||{};
  var ctrl=typeof AbortController!=="undefined"?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort()},8000):null;
  try{
    var r=await fetch(path,{method:opts.method||"GET",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:opts.body?JSON.stringify(opts.body):undefined,signal:ctrl?ctrl.signal:undefined});
    var body=await r.json().catch(function(){return {error:"bad_response"}});
    body._status=r.status;return body;
  }catch(e){
    return {error:(e&&e.name==="AbortError")?"timeout":"daemon_unreachable",_status:0};
  }finally{
    if(timer)clearTimeout(timer);
  }
}
function renderRail(){
  var html='<div class="brand">CRM Studio</div>';
  menus.forEach(function(m,i){
    var open=ent&&ent.menus[m[0]];
    if(i===4)html+='<div class="spacer"></div>';
    html+='<button data-menu="'+m[0]+'" class="'+(page===m[0]?"active":"")+(open?"":" locked")+'">'+m[1]+(open?"":" (terkunci)")+"</button>";
  });
  $("rail").innerHTML=html;
  document.querySelectorAll("#rail button").forEach(function(b){b.onclick=function(){page=b.dataset.menu;renderRail();renderPage()}});
}
async function refresh(){
  renderRail();
  try{
    if(!token){ent=null;renderRail();$("status").textContent="Belum masuk. Registrasi dulu.";renderAuth();return}
    var r=await api("/v1/entitlement");
    if(r._status===401){expireSession();return}
    if(r.error){
      ent=null;renderRail();
      showRetry(r._status===0
        ?"CRM Studio belum bisa terhubung ke layanan lokal di perangkat ini. Pastikan aplikasi CRM Studio tetap terbuka, lalu coba lagi."
        :"Status lisensi belum bisa dimuat: "+plainError(r.error)+". Coba lagi.");
      return;
    }
    ent=r.entitlement;renderRail();
    $("status").textContent="Masuk sebagai "+r.email+". Status lisensi: "+ent.state+". Runtime: "+r.runtime+".";
    if(ent.state==="owner"||ent.menus.dashboard)renderPage();else renderOrder();
  }catch(e){
    showRetry("CRM Studio belum bisa memuat status. Coba lagi.");
  }finally{
    markReady();
  }
}
function renderAuth(){
  $("page").innerHTML='<section class="card"><h2>Registrasi</h2>'+
  '<label for="email">Email</label><input id="email" type="email" autocomplete="email" placeholder="nama@email.com">'+
  '<button class="primary" id="sendCode">Kirim kode verifikasi</button>'+
  '<label for="code">Kode verifikasi (6 digit, dari email)</label><input id="code" inputmode="numeric" autocomplete="one-time-code">'+
  '<button class="primary" id="verify">Verifikasi dan masuk</button><p id="authMsg"></p></section>'+
  '<p class="muted">Menu Dashboard, Database, Campaign, Chat, dan Setting terbuka sesudah registrasi email terverifikasi dan pembayaran transfer terverifikasi admin. Runtime WhatsApp, worker, dan tools agen tidak menyala sebelum lisensi aktif.</p>'+
  '<section class="card"><h2>Masuk sebagai owner</h2><p class="muted">Khusus akun owner: akses penuh tanpa registrasi, pembayaran, atau kode lisensi. Kode masuk dikirim layanan akun ke email owner. Bila BINDER sudah masuk sebagai owner, CRM Studio aktif otomatis tanpa langkah ini.</p>'+
  '<label for="ownerEmail">Email owner</label><input id="ownerEmail" type="email" autocomplete="email" placeholder="email owner">'+
  '<button class="primary" id="ownerSend">Kirim kode masuk owner</button>'+
  '<label for="ownerCode">Kode masuk (dari email)</label><input id="ownerCode" inputmode="numeric" autocomplete="one-time-code">'+
  '<button class="primary" id="ownerVerify">Masuk sebagai owner</button><p id="ownerMsg"></p></section>';
  var ownerChallenge=null;
  $("ownerSend").onclick=async function(){
    var r=await api("/v1/auth/owner-login/start",{method:"POST",body:{email:$("ownerEmail").value}});
    ownerChallenge=r.challengeId||null;
    $("ownerMsg").textContent=r.error?("Gagal: "+plainError(r.error)):"Kode masuk terkirim ke email owner.";
    $("ownerMsg").className=r.error?"err":"ok";
  };
  $("ownerVerify").onclick=async function(){
    if(!ownerChallenge){$("ownerMsg").textContent="Kirim kode masuk dulu.";$("ownerMsg").className="err";return}
    var r=await api("/v1/auth/owner-login/verify",{method:"POST",body:{challengeId:ownerChallenge,code:$("ownerCode").value}});
    if(r.error||!r.token){$("ownerMsg").textContent="Gagal: "+(r.error?plainError(r.error):"sesi tidak dibuat");$("ownerMsg").className="err";return}
    token=r.token;localStorage.setItem("crmToken",token);refresh();
  };
  $("sendCode").onclick=async function(){
    var r=await api("/v1/auth/register",{method:"POST",body:{email:$("email").value}});
    $("authMsg").textContent=r.error?("Gagal: "+plainError(r.error)):(r.delivered?"Kode terkirim ke email.":"Kode dibuat. Pengiriman email belum dikonfigurasi di perangkat ini, hubungi admin.");
    $("authMsg").className=r.error?"err":"ok";
  };
  $("verify").onclick=async function(){
    var r=await api("/v1/auth/verify",{method:"POST",body:{email:$("email").value,code:$("code").value}});
    if(r.error){$("authMsg").textContent="Gagal: "+plainError(r.error);$("authMsg").className="err";return}
    token=r.token;localStorage.setItem("crmToken",token);refresh();
  };
}
function renderOrder(){
  $("page").innerHTML='<section class="card"><h2>Pilih paket lisensi tahunan per channel</h2>'+
  '<p class="muted">Basic Rp600.000 (1 akun) · Business Rp1.000.000 (5 akun) · Premium Rp1.500.000 (10 akun). PPN belum divonis: harga belum diputuskan termasuk pajak atau belum.</p>'+
  '<label for="tier">Paket</label><select id="tier"><option value="basic">Basic — Rp600.000/tahun</option><option value="business">Business — Rp1.000.000/tahun</option><option value="premium">Premium — Rp1.500.000/tahun</option></select>'+
  '<label for="channel">Channel</label><select id="channel"><option>whatsapp</option><option>telegram</option><option>messenger</option></select>'+
  '<button class="primary" id="createOrder">Buat order transfer bank</button><div id="orderView"></div>'+
  '<label for="proof">Bukti transfer (gambar atau PDF)</label><input id="proof" type="file" accept="image/*,.pdf">'+
  '<button class="primary" id="sendProof">Kirim bukti transfer</button> <button class="primary" id="activate">Aktivasi lisensi</button><p id="orderMsg"></p></section>';
  $("createOrder").onclick=async function(){
    var r=await api("/v1/orders",{method:"POST",body:{tier:$("tier").value,channel:$("channel").value,idempotencyKey:crypto.randomUUID()}});
    if(r.error){$("orderMsg").textContent="Gagal: "+plainError(r.error);$("orderMsg").className="err";return}
    orderId=r.order.id;var p=r.order.payment;
    $("orderView").innerHTML="<p>Order <b>"+esc(orderId.slice(0,8))+"</b> berlaku 24 jam. Transfer ke <b>"+esc(p.bank)+"</b>"+
      (p.accountNumber?(" nomor <b>"+esc(p.accountNumber)+"</b> a.n. "+esc(p.accountName||"")):" (rekening belum dikonfigurasi admin)")+
      " sebesar <b>Rp"+p.totalIdr.toLocaleString("id-ID")+"</b> (nominal unik, transfer tepat sejumlah ini).</p><p class=muted>"+esc(r.order.taxNote)+"</p>";
  };
  $("sendProof").onclick=async function(){
    var f=$("proof").files[0];
    if(!orderId||!f){$("orderMsg").textContent="Buat order dan pilih berkas bukti dulu.";return}
    var buf=await f.arrayBuffer();
    var digest=await crypto.subtle.digest("SHA-256",buf);
    var sha=Array.from(new Uint8Array(digest)).map(function(b){return b.toString(16).padStart(2,"0")}).join("");
    var r=await api("/v1/orders/"+orderId+"/proof",{method:"POST",body:{fileName:f.name,sha256:sha,sizeBytes:f.size}});
    $("orderMsg").textContent=r.error?("Gagal: "+plainError(r.error)):"Bukti terkirim. Admin memverifikasi mutasi, lalu aktivasi bisa jalan.";
    $("orderMsg").className=r.error?"err":"ok";
  };
  $("activate").onclick=async function(){
    if(!orderId){$("orderMsg").textContent="Belum ada order.";return}
    var r=await api("/v1/entitlement/activate",{method:"POST",body:{orderId:orderId}});
    $("orderMsg").textContent=r.error?("Aktivasi belum bisa: "+plainError(r.error)):"Lisensi aktif. Semua menu terbuka.";
    $("orderMsg").className=r.error?"err":"ok";refresh();
  };
}
function lockedNote(menu,r){return '<section class="card"><h2>'+esc(menu)+'</h2><p class="err">Terkunci: '+esc(plainError(r.error||""))+(r.state?" ("+esc(r.state)+")":"")+"</p></section>"}
// A page load failure is never a silent hang: an expired session goes
// back to sign-in, a dead daemon gets a retry, anything else keeps the
// locked note the daemon asked for.
function pageError(menu,r){
  if(r._status===401){expireSession();return true}
  if(r._status===0){showRetry("CRM Studio belum bisa terhubung ke layanan lokal di perangkat ini. Pastikan aplikasi CRM Studio tetap terbuka, lalu coba lagi.");return true}
  $("page").innerHTML=lockedNote(menu,r);return true;
}
async function renderPage(){
  try{
    if(!ent||!ent.menus[page]){if(ent&&ent.database!=="none"&&page==="database"){}else{renderOrder();return}}
    if(page==="dashboard")await renderDashboard();
    else if(page==="database")await renderDatabase();
    else if(page==="campaign")await renderCampaign();
    else if(page==="chat")await renderChat();
    else if(page==="setting")await renderSetting();
  }catch(e){
    showRetry("Halaman belum bisa dimuat. Coba lagi.");
  }
}
async function renderDashboard(){
  var r=await api("/v1/dashboard");
  if(r.error){pageError("Dashboard",r);return}
  var max=Math.max(1,...Object.values(r.funnel));
  var bars=Object.keys(stageLabels).map(function(s){
    return '<div>'+stageLabels[s]+": <b>"+r.funnel[s]+'</b><div class="bar" style="background:'+stageColors[s]+";width:"+Math.round(r.funnel[s]/max*100)+'%"></div></div>';
  }).join("");
  var stats=[["Lead",r.totals.leads],["Segmen",r.totals.segments],["Campaign",r.totals.campaigns],["Draf menunggu approval",r.totals.draftsPending],["Antrean kirim",r.totals.outboxQueued],["Percakapan",r.totals.threads]].map(function(x){
    return '<div class="stat"><b>'+x[1]+"</b>"+x[0]+"</div>"}).join("");
  var channels=Object.keys(r.channels).map(function(c){return "<tr><td>"+c+"</td><td>"+esc(r.channels[c].state)+"</td><td>"+esc(r.channels[c].reason||"")+"</td></tr>"}).join("");
  $("page").innerHTML='<section class="card"><h2>Funnel lead</h2>'+(r.totals.leads?bars:'<p class="muted">Belum ada lead. Impor CSV di Database.</p>')+"</section>"+
  '<div class="grid">'+stats+"</div>"+
  '<section class="card"><h2>Guardrail dan channel</h2><p>Kill switch: <b>'+(r.killSwitch?"AKTIF":"mati")+"</b> · Jam tenang 21:00-08:00 WIB: <b>"+(r.quietHours?"sekarang jam tenang":"di luar jam tenang")+"</b></p>"+
  "<table><tr><th>Channel</th><th>Status</th><th>Keterangan</th></tr>"+channels+"</table></section>";
}
async function renderDatabase(){
  var stage=$("fStage")?$("fStage").value:"",camp=$("fCampaign")?$("fCampaign").value:"",search=$("fSearch")?$("fSearch").value:"";
  var q="?"+(stage?"stage="+encodeURIComponent(stage)+"&":"")+(camp?"campaignId="+encodeURIComponent(camp)+"&":"")+(search?"search="+encodeURIComponent(search):"");
  var r=await api("/v1/database"+q);
  if(r.error){pageError("Database",r);return}
  var stageOpts='<option value="">Semua tahapan</option>'+Object.keys(stageLabels).map(function(s){return '<option value="'+s+'"'+(s===stage?" selected":"")+">"+stageLabels[s]+"</option>"}).join("");
  var campOpts='<option value="">Semua campaign</option>'+r.campaigns.map(function(c){return '<option value="'+c.id+'"'+(c.id===camp?" selected":"")+">"+esc(c.name)+"</option>"}).join("");
  var rows=r.leads.map(function(l){
    var handling=r.campaigns.find(function(c){return c.id===l.campaignId});
    return "<tr><td>"+esc(l.name)+"</td><td>"+esc(l.phone)+"</td><td>"+esc(l.email)+"</td><td>"+esc(l.city)+"</td><td>"+esc(l.category)+"</td><td>"+esc(stageLabels[l.stage]||l.stage)+"</td><td>"+esc(handling?handling.name:"-")+"</td><td>"+esc(l.source)+"</td><td>"+l.score+"</td></tr>";
  }).join("");
  var jobs=r.jobs.map(function(j){return "<tr><td>"+esc(j.kind)+"</td><td>"+esc(j.query)+"</td><td>"+esc(j.city)+"</td><td>"+esc(j.state)+"</td><td>"+esc(j.reason||"")+"</td></tr>"}).join("");
  $("page").innerHTML=
  '<section class="card"><h2>Scrape dan impor</h2><div class="row"><div><label for="scrapeQuery">Kata kunci Maps/sosial</label><input id="scrapeQuery"></div><div><label for="scrapeCity">Kota</label><input id="scrapeCity"></div></div>'+
  '<button class="plain" id="scrapeMaps">Mulai scrape Maps</button><button class="plain" id="scrapeSocial">Mulai scrape sosial</button><p id="scrapeMsg" class="muted">Tanpa provider terkonfigurasi job berhenti jujur: provider_not_configured.</p>'+
  (jobs?"<table><tr><th>Jenis</th><th>Kata kunci</th><th>Kota</th><th>Status</th><th>Keterangan</th></tr>"+jobs+"</table>":'<p class="muted">Belum ada job scrape.</p>')+
  '<label for="csvText">Impor CSV (name,phone,email,city,category,address,website)</label><textarea id="csvText" placeholder="name,phone,city,category"></textarea>'+
  '<button class="primary" id="importCsv">Impor CSV</button> <a href="/v1/database/export"><button class="plain" type="button">Ekspor CSV</button></a><p id="importMsg"></p></section>'+
  '<section class="card"><h2>Database lead ('+r.total+' tampil maks 500)</h2><div class="row">'+
  '<div><label for="fStage">Tahapan</label><select id="fStage">'+stageOpts+"</select></div>"+
  '<div><label for="fCampaign">Campaign penangan</label><select id="fCampaign">'+campOpts+"</select></div>"+
  '<div><label for="fSearch">Cari</label><input id="fSearch" value="'+esc(search)+'"></div></div>'+
  '<button class="plain" id="applyFilter">Terapkan filter</button>'+
  (rows?"<table><tr><th>Nama</th><th>Telepon</th><th>Email</th><th>Kota</th><th>Kategori</th><th>Tahapan</th><th>Campaign</th><th>Sumber</th><th>Skor</th></tr>"+rows+"</table>":'<p class="muted">Tidak ada lead pada filter ini.</p>')+"</section>";
  $("applyFilter").onclick=renderDatabase;
  async function scrape(kind){
    var res=await api("/v1/database/scrape",{method:"POST",body:{kind:kind,query:$("scrapeQuery").value,city:$("scrapeCity").value}});
    $("scrapeMsg").textContent=res.error?("Gagal: "+plainError(res.error)):("Job "+res.job.state+(res.job.reason?": "+res.job.reason:""));
    setTimeout(renderDatabase,800);
  }
  $("scrapeMaps").onclick=function(){scrape("maps")};
  $("scrapeSocial").onclick=function(){scrape("social")};
  $("importCsv").onclick=async function(){
    var res=await api("/v1/database/import",{method:"POST",body:{csv:$("csvText").value}});
    $("importMsg").textContent=res.error?("Gagal: "+plainError(res.error)):("Impor: "+res.added+" masuk, "+res.duplicates+" duplikat, "+res.invalid+" tidak valid.");
    setTimeout(renderDatabase,800);
  };
}
async function renderCampaign(){
  var r=await api("/v1/campaign");
  if(r.error){pageError("Campaign",r);return}
  var segOpts=r.segments.map(function(s){return '<option value="'+s.id+'">'+esc(s.name)+" ("+s.leadIds.length+" lead)</option>"}).join("");
  var rows=r.campaigns.map(function(c){
    return '<div class="card"><h2>'+esc(c.name)+"</h2><p>Status <b>"+esc(c.state)+"</b> · channel "+esc(c.channel)+" · penerima "+c.stats.recipients+
    " · draf menunggu "+c.stats.draftsPending+" · antre "+c.stats.queued+" · terkirim "+c.stats.sent+" · gagal "+c.stats.failed+" · tertahan "+c.stats.held+
    " · batch pertama "+(c.firstBatchApproved?"sudah disetujui":"BELUM disetujui")+"</p>"+
    '<button class="plain" data-act="run" data-id="'+c.id+'">Run</button>'+
    (c.firstBatchApproved?"":'<button class="plain" data-act="approve-first-batch" data-id="'+c.id+'">Setujui batch pertama</button>')+
    '<button class="plain" data-act="pause" data-id="'+c.id+'">Pause</button>'+
    '<button class="plain danger" data-act="stop" data-id="'+c.id+'">Stop</button></div>';
  }).join("");
  $("page").innerHTML='<section class="card"><h2>Guardrail</h2><p>Approval batch pertama wajib manusia · kill switch · jam tenang 21:00-08:00 WIB ('+(r.quietHours?"sekarang jam tenang":"di luar jam tenang")+') · opt-out otomatis blokir.</p>'+
  '<p>Kill switch: <b>'+(r.killSwitch?"AKTIF":"mati")+'</b></p><button class="plain danger" id="killOn">Aktifkan kill switch</button><button class="plain" id="killOff">Matikan kill switch</button><p id="campMsg"></p></section>'+
  '<section class="card"><h2>Campaign baru</h2><label for="campName">Nama</label><input id="campName">'+
  '<label for="campSegment">Segmen</label><select id="campSegment">'+(segOpts||'<option value="">Belum ada segmen</option>')+"</select>"+
  '<label for="campChannel">Channel</label><select id="campChannel"><option>whatsapp</option><option>telegram</option><option>messenger</option></select>'+
  '<label for="campTemplate">Template pesan ({name}, {city}, {category})</label><textarea id="campTemplate"></textarea>'+
  '<button class="primary" id="createCampaign">Buat campaign</button></section>'+
  (rows||'<section class="card"><p class="muted">Belum ada campaign.</p></section>');
  $("createCampaign").onclick=async function(){
    var res=await api("/v1/campaign",{method:"POST",body:{name:$("campName").value,segmentId:$("campSegment").value||null,channel:$("campChannel").value,template:$("campTemplate").value}});
    $("campMsg").textContent=res.error?("Gagal: "+plainError(res.error)):"Campaign dibuat.";setTimeout(renderCampaign,600);
  };
  $("killOn").onclick=async function(){await api("/v1/campaign/kill-switch",{method:"POST",body:{on:true}});renderCampaign()};
  $("killOff").onclick=async function(){await api("/v1/campaign/kill-switch",{method:"POST",body:{on:false}});renderCampaign()};
  document.querySelectorAll("button[data-act]").forEach(function(b){b.onclick=async function(){
    var res=await api("/v1/campaign/"+b.dataset.id+"/"+b.dataset.act,{method:"POST",body:{}});
    $("campMsg").textContent=res.error?("Gagal: "+plainError(res.error)):"Berhasil.";setTimeout(renderCampaign,600);
  }});
}
async function renderChat(){
  var r=await api("/v1/chat");
  if(r.error){pageError("Chat",r);return}
  var funnel=Object.keys(stageLabels).map(function(s){return stageLabels[s]+": <b>"+r.funnel[s]+"</b>"}).join(" · ");
  var threads=r.threads.map(function(t){
    var msgs=t.messages.map(function(m){return "<p>"+(m.direction==="in"?"Masuk":"Keluar")+": "+esc(m.text)+"</p>"}).join("");
    return '<div class="card"><h2>'+esc(t.lead?t.lead.name:t.leadId)+" ("+esc(t.channel)+")</h2>"+msgs+"</div>";
  }).join("");
  var drafts=r.draftsPending.map(function(d){
    return '<div class="card"><p>'+esc(d.text)+'</p><button class="plain" data-draft="'+d.id+'" data-decide="approve">Setujui dan antrekan</button><button class="plain danger" data-draft="'+d.id+'" data-decide="discard">Buang</button></div>';
  }).join("");
  $("page").innerHTML='<section class="card"><h2>Inbox</h2><p>'+funnel+"</p></section>"+
  '<section class="card"><h2>Draf menunggu approval</h2>'+(drafts||'<p class="muted">Tidak ada draf menunggu.</p>')+"</section>"+
  (threads||'<section class="card"><p class="muted">Belum ada percakapan.</p></section>');
  document.querySelectorAll("button[data-draft]").forEach(function(b){b.onclick=async function(){
    await api("/v1/chat/drafts/"+b.dataset.draft+"/"+b.dataset.decide,{method:"POST",body:{}});renderChat();
  }});
}
async function renderSetting(){
  var r=await api("/v1/setting");
  if(r.error){pageError("Setting",r);return}
  var tabs=[["whatsapp","WhatsApp"],["data","Data"],["scrape","Scrape"],["queue","Queue/campaigns"],["scheduled","Scheduled posting"],["licence","Licence/payment"],["mcp","MCP plugins"],["migration","Old migration"]];
  var tabHtml=tabs.map(function(t){return '<button data-tab="'+t[0]+'" class="'+(settingTab===t[0]?"active":"")+'">'+t[1]+"</button>"}).join("");
  var body="";
  if(settingTab==="whatsapp"){
    body='<p>WhatsApp: <b>'+esc(r.channels.whatsapp.state)+"</b> "+esc(r.channels.whatsapp.reason||"")+'</p><p>Telegram: <b>'+esc(r.channels.telegram.state)+"</b> "+esc(r.channels.telegram.reason||"")+'</p><p>Messenger: <b>'+esc(r.channels.messenger.state)+"</b> "+esc(r.channels.messenger.reason||"")+"</p>"+
    '<label for="wahaUrl">URL WAHA</label><input id="wahaUrl" value="'+esc(r.settings.whatsapp.wahaBaseUrl||"")+'">'+
    '<label for="wahaSession">Sesi WAHA</label><input id="wahaSession" value="'+esc(r.settings.whatsapp.wahaSession||"default")+'">'+
    '<p class="muted">Scan QR nomor uji hanya oleh Patria di WAHA. Token channel disimpan di berkas rahasia perangkat, bukan di database.</p>'+
    '<button class="primary" id="saveSetting">Simpan</button>';
  }else if(settingTab==="data"){
    body='<p>Data tersimpan lokal di folder data CRM Studio, satu daemon pemilik. Ekspor lead dari Database.</p><a href="/v1/database/export"><button class="plain" type="button">Ekspor CSV</button></a>';
  }else if(settingTab==="scrape"){
    body='<label for="mapsProvider">Provider Maps</label><input id="mapsProvider" value="'+esc(r.settings.scrape.mapsProvider||"")+'">'+
    '<label for="socialProvider">Provider sosial</label><input id="socialProvider" value="'+esc(r.settings.scrape.socialProvider||"")+'">'+
    '<p class="muted">Kosong berarti job scrape berhenti provider_not_configured, tanpa hasil palsu.</p><button class="primary" id="saveSetting">Simpan</button>';
  }else if(settingTab==="queue"){
    body='<label for="batchSize">Ukuran batch pertama</label><input id="batchSize" type="number" value="'+esc(r.settings.queue.batchSize)+'">'+
    '<label for="dailyCap">Batas harian per channel</label><input id="dailyCap" type="number" value="'+esc(r.settings.queue.dailyCapPerChannel)+'">'+
    '<button class="primary" id="saveSetting">Simpan</button>';
  }else if(settingTab==="scheduled"){
    body='<p class="muted">'+esc(r.note)+"</p>"+(r.scheduledPosts.length?r.scheduledPosts.map(function(p){return "<p>"+esc(p.platform)+": "+esc(p.text)+" ("+esc(p.state)+")</p>"}).join(""):'<p class="muted">Belum ada posting terjadwal.</p>')+
    '<label for="postPlatform">Platform</label><input id="postPlatform"><label for="postText">Teks</label><textarea id="postText"></textarea><button class="primary" id="addPost">Antrekan posting</button>';
  }else if(settingTab==="licence"){
    body="<p>Email: <b>"+esc(r.email)+"</b> · status <b>"+esc(r.entitlement.state)+"</b> · paket "+esc(r.entitlement.tier||"-")+"</p>"+
    '<p class="muted">Basic Rp600.000 · Business Rp1.000.000 · Premium Rp1.500.000 per tahun per channel. PPN belum divonis.</p>';
  }else if(settingTab==="mcp"){
    body="<table><tr><th>Plugin MCP</th><th>Tools</th></tr>"+r.mcpPlugins.map(function(id){return "<tr><td>"+id+"</td><td>"+r.mcpToolCounts[id]+"</td></tr>"}).join("")+"</table>"+
    '<p class="muted">Daemon standalone melayani enam plugin ini untuk agen BINDER saat lisensi aktif. BINDER hanya koneksi, UI CRM Studio tetap di aplikasi ini.</p>';
  }else if(settingTab==="migration"){
    body='<p>Impor ekspor lama (CSV) lewat jalur impor yang sama. Format dump Postgres lama belum diverifikasi.</p>'+
    '<label for="migCsv">CSV ekspor lama</label><textarea id="migCsv"></textarea><button class="primary" id="migImport">Impor migrasi</button><p id="migMsg"></p>';
  }
  $("page").innerHTML='<div class="tabs">'+tabHtml+'</div><section class="card">'+body+'<p id="setMsg"></p></section>';
  document.querySelectorAll("button[data-tab]").forEach(function(b){b.onclick=function(){settingTab=b.dataset.tab;renderSetting()}});
  var save=$("saveSetting");
  if(save)save.onclick=async function(){
    var values={};
    if(settingTab==="whatsapp")values={wahaBaseUrl:$("wahaUrl").value,wahaSession:$("wahaSession").value};
    if(settingTab==="scrape")values={mapsProvider:$("mapsProvider").value,socialProvider:$("socialProvider").value};
    if(settingTab==="queue")values={batchSize:Number($("batchSize").value),dailyCapPerChannel:Number($("dailyCap").value)};
    var res=await api("/v1/setting",{method:"PUT",body:{tab:settingTab,values:values}});
    $("setMsg").textContent=res.error?("Gagal: "+plainError(res.error)):"Tersimpan.";
  };
  var addPost=$("addPost");
  if(addPost)addPost.onclick=async function(){
    await api("/v1/setting/scheduled",{method:"POST",body:{platform:$("postPlatform").value,text:$("postText").value,at:Date.now()}});renderSetting();
  };
  var mig=$("migImport");
  if(mig)mig.onclick=async function(){
    var res=await api("/v1/setting/migration-import",{method:"POST",body:{csv:$("migCsv").value}});
    $("migMsg").textContent=res.error?("Gagal: "+plainError(res.error)):("Impor: "+res.added+" masuk, "+res.duplicates+" duplikat, "+res.invalid+" tidak valid.");
  };
}
// Rail first, synchronously, before any async status load.
renderRail();
refresh();
</script></body></html>`;
}

export function adminHtml() {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>CRM Studio — Admin</title><style>${style}</style></head><body>
<main style="max-width:960px">
<h1>Admin CRM Studio</h1>
<p class="muted">Verifikasi mutasi transfer bank, lalu order bisa diaktivasi pembeli.
PPN belum divonis: harga belum diputuskan termasuk pajak atau belum.</p>
<label for="adminToken">Token admin (dari berkas admin-token di folder data) atau masuk sebagai owner</label>
<input id="adminToken" type="password">
<button class="primary" id="load">Muat order</button>
<p id="msg"></p>
<table><thead><tr><th>Order</th><th>Email</th><th>Paket</th><th>Nominal unik</th><th>Status</th><th>Bukti</th><th>Aksi</th></tr></thead>
<tbody id="rows"></tbody></table>
</main>
<script>
const $=id=>document.getElementById(id);
async function api(path,opts={}){
  const token=localStorage.getItem("crmToken")||"";
  const r=await fetch(path,{...opts,headers:{"content-type":"application/json",
    "x-admin-token":$("adminToken").value,
    ...(token?{authorization:"Bearer "+token}:{})}});
  return r.json().catch(()=>({error:"bad_response"}));
}
async function load(){
  const r=await api("/v1/admin/orders");
  if(r.error){$("msg").textContent="Gagal: "+r.error;$("msg").className="err";return;}
  $("msg").textContent=r.orders.length+" order. Kunci otoritas penerbit token: "+
    (r.authorityKeyPresent?"ada":"BELUM ada di perangkat ini")+". Pajak: "+r.taxMode+".";
  $("rows").innerHTML=r.orders.map(o=>"<tr><td>"+o.id.slice(0,8)+"</td><td>"+o.email+"</td><td>"+
    o.tier+"/"+o.channel+"</td><td>Rp"+o.totalIdr.toLocaleString("id-ID")+"</td><td>"+o.state+"</td><td>"+
    (o.proof?(o.proof.fileName+(o.proof.duplicateHashFlag?" (hash duplikat, periksa)":"")):"-")+"</td>"+
    "<td>"+["verify","reject","reopen","refund"].map(a=>
      '<button data-id="'+o.id+'" data-a="'+a+'">'+a+"</button>").join(" ")+"</td></tr>").join("");
  document.querySelectorAll("button[data-a]").forEach(b=>b.onclick=async()=>{
    const r=await api("/v1/admin/orders/"+b.dataset.id+"/"+b.dataset.a,{method:"POST",body:"{}"});
    $("msg").textContent=r.error?("Gagal: "+r.error):("Order "+b.dataset.id.slice(0,8)+" sekarang "+r.order.state+".");
    load();
  });
}
$("load").onclick=load;
</script></body></html>`;
}
