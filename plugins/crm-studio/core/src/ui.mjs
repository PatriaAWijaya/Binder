// CRM Studio core UI: registration, order, proof, locked menus, admin.
// Served by the daemon so the standalone shell and the BINDER plugin show
// the same gate. Menu lock state comes from /v1/entitlement; the daemon
// enforces it again on every gated route.

const style = `
:root{color-scheme:light dark}
body{font-family:system-ui,-apple-system,sans-serif;font-size:15px;margin:0;display:flex;min-height:100vh}
nav{width:200px;padding:16px;border-right:1px solid #8884;display:flex;flex-direction:column;gap:6px}
nav button{text-align:left;padding:12px;border-radius:10px;border:1px solid transparent;background:none;font-size:15px;cursor:pointer;color:inherit}
nav button.locked{opacity:.45}
nav .spacer{flex:1}
main{flex:1;padding:24px;max-width:760px}
h1{font-size:32px;margin:0 0 8px}
label{display:block;margin:14px 0 6px;font-weight:600}
input,select{width:100%;padding:12px;font-size:15px;border-radius:10px;border:1px solid #8888;box-sizing:border-box;background:transparent;color:inherit}
button.primary{margin-top:16px;padding:14px 22px;font-size:15px;font-weight:700;border-radius:10px;border:0;background:#2563eb;color:#fff;cursor:pointer;min-height:44px}
.card{border:1px solid #8884;border-radius:14px;padding:18px;margin:16px 0}
.muted{opacity:.75}.err{color:#c0392b}.ok{color:#1e8449}
table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #8883;text-align:left}
`;

export function appHtml() {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>CRM Studio</title><style>${style}</style></head><body>
<nav id="rail" aria-label="Menu CRM Studio"></nav>
<main>
<h1>CRM Studio</h1>
<p class="muted" id="status">Memuat status…</p>
<section class="card" id="authCard">
<h2>Registrasi</h2>
<label for="email">Email</label>
<input id="email" type="email" autocomplete="email" placeholder="nama@email.com">
<button class="primary" id="sendCode">Kirim kode verifikasi</button>
<label for="code">Kode verifikasi (6 digit, dari email)</label>
<input id="code" inputmode="numeric" autocomplete="one-time-code">
<button class="primary" id="verify">Verifikasi dan masuk</button>
<p id="authMsg"></p>
</section>
<section class="card" id="orderCard" hidden>
<h2>Pilih paket lisensi tahunan per channel</h2>
<p class="muted">Basic Rp600.000 (1 akun) · Business Rp1.000.000 (5 akun) · Premium Rp1.500.000 (10 akun).
PPN belum divonis: harga belum diputuskan termasuk pajak atau belum.</p>
<label for="tier">Paket</label>
<select id="tier"><option value="basic">Basic — Rp600.000/tahun</option>
<option value="business">Business — Rp1.000.000/tahun</option>
<option value="premium">Premium — Rp1.500.000/tahun</option></select>
<label for="channel">Channel</label>
<select id="channel"><option>whatsapp</option><option>telegram</option><option>messenger</option></select>
<button class="primary" id="createOrder">Buat order transfer bank</button>
<div id="orderView"></div>
<label for="proof">Bukti transfer (gambar atau PDF)</label>
<input id="proof" type="file" accept="image/*,.pdf">
<button class="primary" id="sendProof">Kirim bukti transfer</button>
<button class="primary" id="activate">Aktivasi lisensi</button>
<p id="orderMsg"></p>
</section>
<p class="muted">Menu Dashboard, Database, Campaign, Chat, dan Setting terbuka sesudah registrasi
email terverifikasi dan pembayaran transfer terverifikasi admin. Runtime WhatsApp, worker, dan
tools agen tidak menyala sebelum lisensi aktif.</p>
</main>
<script>
const menus=[["dashboard","Dashboard"],["database","Database"],["campaign","Campaign"],["chat","Chat"],["setting","Setting"]];
let token=localStorage.getItem("crmToken")||"",orderId=null;
const $=id=>document.getElementById(id);
function renderRail(ent){
  $("rail").innerHTML=menus.map(([id,label],i)=>{
    const open=ent&&ent.menus[id];
    return (i===4?'<div class="spacer"></div>':'')+
      '<button class="'+(open?"":"locked")+'" data-menu="'+id+'">'+label+(open?"":" 🔒")+"</button>";
  }).join("");
  document.querySelectorAll("#rail button").forEach(b=>b.onclick=async()=>{
    const r=await api("/v1/"+b.dataset.menu);
    $("status").textContent=r.error?("Menu "+b.dataset.menu+" terkunci: "+r.error+" ("+(r.state||"")+")")
      :("Menu "+b.dataset.menu+" terbuka. Status lisensi: "+r.state+".");
  });
}
async function api(path,opts={}){
  const r=await fetch(path,{...opts,headers:{"content-type":"application/json",
    ...(token?{authorization:"Bearer "+token}:{}),...(opts.headers||{})}});
  return r.json().catch(()=>({error:"bad_response"}));
}
async function refresh(){
  if(!token){renderRail(null);$("status").textContent="Belum masuk. Registrasi dulu.";return;}
  const r=await api("/v1/entitlement");
  if(r.error){renderRail(null);$("status").textContent="Sesi tidak berlaku, masuk lagi.";return;}
  renderRail(r.entitlement);
  $("status").textContent="Masuk sebagai "+r.email+". Status lisensi: "+r.entitlement.state+
    ". Runtime: "+r.runtime+".";
  $("authCard").hidden=true;$("orderCard").hidden=r.entitlement.state==="owner";
}
$("sendCode").onclick=async()=>{
  const r=await api("/v1/auth/register",{method:"POST",body:JSON.stringify({email:$("email").value})});
  $("authMsg").textContent=r.error?("Gagal: "+r.error):(r.delivered?"Kode terkirim ke email.":"Kode dibuat. Pengiriman email belum dikonfigurasi di perangkat ini, hubungi admin.");
  $("authMsg").className=r.error?"err":"ok";
};
$("verify").onclick=async()=>{
  const r=await api("/v1/auth/verify",{method:"POST",body:JSON.stringify({email:$("email").value,code:$("code").value})});
  if(r.error){$("authMsg").textContent="Gagal: "+r.error;$("authMsg").className="err";return;}
  token=r.token;localStorage.setItem("crmToken",token);refresh();
};
$("createOrder").onclick=async()=>{
  const r=await api("/v1/orders",{method:"POST",body:JSON.stringify({tier:$("tier").value,channel:$("channel").value,idempotencyKey:crypto.randomUUID()})});
  if(r.error){$("orderMsg").textContent="Gagal: "+r.error;$("orderMsg").className="err";return;}
  orderId=r.order.id;const p=r.order.payment;
  $("orderView").innerHTML="<p>Order <b>"+orderId.slice(0,8)+"</b> berlaku 24 jam. Transfer ke <b>"+
    p.bank+"</b>"+(p.accountNumber?(" nomor <b>"+p.accountNumber+"</b> a.n. "+(p.accountName||"")):" (rekening belum dikonfigurasi admin)")+
    " sebesar <b>Rp"+p.totalIdr.toLocaleString("id-ID")+"</b> (nominal unik, transfer tepat sejumlah ini).</p>"+
    "<p class=muted>"+r.order.taxNote+"</p>";
};
$("sendProof").onclick=async()=>{
  const f=$("proof").files[0];
  if(!orderId||!f){$("orderMsg").textContent="Buat order dan pilih berkas bukti dulu.";return;}
  const buf=await f.arrayBuffer();
  const digest=await crypto.subtle.digest("SHA-256",buf);
  const sha=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  const r=await api("/v1/orders/"+orderId+"/proof",{method:"POST",
    body:JSON.stringify({fileName:f.name,sha256:sha,sizeBytes:f.size})});
  $("orderMsg").textContent=r.error?("Gagal: "+r.error):"Bukti terkirim. Admin memverifikasi mutasi, lalu aktivasi bisa jalan.";
  $("orderMsg").className=r.error?"err":"ok";
};
$("activate").onclick=async()=>{
  if(!orderId){$("orderMsg").textContent="Belum ada order.";return;}
  const r=await api("/v1/entitlement/activate",{method:"POST",body:JSON.stringify({orderId})});
  $("orderMsg").textContent=r.error?("Aktivasi belum bisa: "+r.error):"Lisensi aktif. Semua menu terbuka.";
  $("orderMsg").className=r.error?"err":"ok";refresh();
};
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
