// CRM Studio standalone UI, served by the daemon. Layout follows Patria
// sketches CRM_1..CRM_4: narrow rail, header CRM Studio, left panel about
// one third, right area about two thirds. Orange sketch writing is real
// data arrays, never UI colour or labels. No dummy rows: empty stays
// empty. Status text is plain Indonesian, never raw backend codes.
const style = `
:root{color-scheme:dark;--canvas:#101010;--card:#2b2b2b;--pane:#1c1c1c;--line:#5f5f5f;--field-line:#767676;--input:#171717;--rail:#0d0d0d;--out:#33506e;--on-out:#ffffff;--primary:#7fb8e8;--primary-text:#101010;--save:#f2b8c6;--save-hover:#f6c9d4;--save-disabled:#4a3a40;--save-disabled-text:#e8d5da;--save-text:#3d0a14;--text:#f5f5f7;--muted:#b4b4ba;--accent:#a5d8ff;--cold:#8fb8e8;--warm:#f2c48d;--hot:#e8a0a0;--tunda:#c9b8e8;--blokir:#9a9a9a;--invalid:#d8d8d8;--ok:#a8e6cf;--err:#ffb3c1;--surface-2:#353535;--surface-3:#3b3b3b;--surface-soft:#262626;--surface-blue:#262d36;--surface-green:#22382a;--surface-warn:#3a3324;--warn-text:#ffe1ae;--green-line:#4d6b4d;--scroll-track:#171717;--scroll-thumb:#8a8a92;--scroll-thumb-hover:#b4b4ba;--danger-bg:#5a232b;--danger-line:#e8a0a0;--danger-text:#ffd7de;--success-bg:#1f4632;--success-line:#8fd0a8;--success-text:#c9f2d8;--inverse-bg:#f5f5f7;--inverse-text:#101010;--plan-top:#22344a;--plan-top-text:#c7d8ee;--shadow:rgba(0,0,0,.45);--stage-text:#101010}
html[data-theme="light"]{color-scheme:light;--canvas:#f2f2f7;--card:#f7f7fa;--pane:#ffffff;--line:#c7c7cc;--field-line:#8e8e93;--input:#ffffff;--rail:#ececf1;--out:#dbeafe;--on-out:#102a43;--primary:#005fb8;--primary-text:#ffffff;--save:#f7c8d3;--save-hover:#f3b3c4;--save-disabled:#e5e5ea;--save-disabled-text:#636366;--save-text:#5c1020;--text:#1c1c1e;--muted:#5f5f66;--accent:#005fb8;--cold:#005fb8;--warm:#9a5b00;--hot:#b42318;--tunda:#6941c6;--blokir:#5f5f66;--invalid:#3a3a3c;--ok:#137547;--err:#b42318;--surface-2:#ececf1;--surface-3:#e2e2e8;--surface-soft:#f2f2f7;--surface-blue:#e8f1fc;--surface-green:#e6f4ea;--surface-warn:#fff4d6;--warn-text:#7a4a00;--green-line:#8fbc94;--scroll-track:#ececf1;--scroll-thumb:#8e8e93;--scroll-thumb-hover:#636366;--danger-bg:#fde8e8;--danger-line:#d92d20;--danger-text:#8f1d14;--success-bg:#e6f4ea;--success-line:#2e7d4f;--success-text:#14532d;--inverse-bg:#1c1c1e;--inverse-text:#ffffff;--plan-top:#e8f1fc;--plan-top-text:#334155;--shadow:rgba(0,0,0,.18);--stage-text:#101010}
*{box-sizing:border-box}
html,body{height:100%;overflow:hidden;overscroll-behavior:none}
body{font-family:system-ui,-apple-system,sans-serif;font-size:15px;margin:0;background:var(--canvas);color:var(--text);display:grid;grid-template-columns:64px minmax(0,1fr);grid-template-rows:72px minmax(0,1fr);grid-template-areas:"rail head" "rail main";height:100vh;height:100dvh}
header{grid-area:head;display:flex;align-items:center;gap:16px;padding:8px 24px;border-bottom:1px solid var(--line)}
header h1{font-size:32px;margin:0;font-weight:700}
#status{color:var(--muted);margin:0}
#logoutBtn{margin-left:auto}
nav{grid-area:rail;border-right:1px solid var(--line);display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 8px;background:var(--rail);position:relative;z-index:20}
nav button{position:relative;width:48px;height:48px;min-width:48px;min-height:48px;border-radius:12px;border:1px solid transparent;background:none;color:var(--muted);cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center}
nav button svg{width:24px;height:24px;flex:none}
nav button:hover{background:var(--pane);color:var(--text)}
nav button:focus-visible{outline:2px solid var(--accent);outline-offset:2px;color:var(--text)}
nav button.active{background:var(--card);border-color:var(--line);color:var(--accent)}
nav button.active::before{content:"";position:absolute;left:-9px;top:12px;width:3px;height:24px;border-radius:2px;background:var(--accent)}
nav button.locked{opacity:.45}
nav .lock{position:absolute;right:2px;bottom:2px;width:14px;height:14px;border-radius:50%;background:var(--rail);display:flex;align-items:center;justify-content:center}
nav .lock svg{width:10px;height:10px}
nav .tip{position:absolute;left:calc(100% + 12px);top:50%;z-index:30;transform:translateY(-50%) translateX(-4px);background:var(--card);border:1px solid var(--line);color:var(--text);font-size:13px;font-weight:600;line-height:1;padding:8px 12px;border-radius:8px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .15s ease,transform .15s ease;box-shadow:0 8px 24px var(--shadow)}
nav button:hover .tip,nav button:focus-visible .tip{opacity:1;transform:translateY(-50%) translateX(0)}
nav .spacer{flex:1}
main{grid-area:main;overflow:hidden;padding:clamp(16px,2vw,32px);min-height:0}
#page{height:100%;min-height:0;display:flex;flex-direction:column}
#page>.split,#page>.dash{flex:1;min-height:0}
#page>.verdict{flex:none}
.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:16px;height:100%;min-height:0;align-items:stretch}
.pane{background:var(--pane);border:1px solid var(--line);border-radius:16px;padding:24px;overflow:visible;min-height:0;height:auto;display:flex;flex-direction:column}
.split>.pane{overflow-y:auto;overflow-x:hidden;min-height:0;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:var(--scroll-thumb) var(--scroll-track)}
.split>.pane>*{flex:none}
.split>.pane:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.split>.pane::-webkit-scrollbar,.dash::-webkit-scrollbar,.auth::-webkit-scrollbar,.acct-list::-webkit-scrollbar,.acct-entries::-webkit-scrollbar,.lead-scroll::-webkit-scrollbar,.model-catalog::-webkit-scrollbar{width:12px;height:12px}
.split>.pane::-webkit-scrollbar-track,.dash::-webkit-scrollbar-track,.auth::-webkit-scrollbar-track,.acct-list::-webkit-scrollbar-track,.acct-entries::-webkit-scrollbar-track,.lead-scroll::-webkit-scrollbar-track,.model-catalog::-webkit-scrollbar-track{background:var(--scroll-track);border-radius:999px}
.split>.pane::-webkit-scrollbar-thumb,.dash::-webkit-scrollbar-thumb,.auth::-webkit-scrollbar-thumb,.acct-list::-webkit-scrollbar-thumb,.acct-entries::-webkit-scrollbar-thumb,.lead-scroll::-webkit-scrollbar-thumb,.model-catalog::-webkit-scrollbar-thumb{background:var(--scroll-thumb);border:3px solid var(--scroll-track);border-radius:999px}
.split>.pane::-webkit-scrollbar-thumb:hover,.dash::-webkit-scrollbar-thumb:hover,.auth::-webkit-scrollbar-thumb:hover{background:var(--scroll-thumb-hover)}
.pane h2{font-size:20px;margin:0 0 14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin-bottom:16px}
.card h3{font-size:16px;margin:0 0 10px}
label{display:block;margin:20px 0 8px;font-weight:600;font-size:14px;line-height:1.35}
input,select,textarea{width:100%;padding:12px;font-size:15px;border-radius:12px;border:1px solid var(--field-line);background:var(--input);color:var(--text);min-height:44px}
select{appearance:none;-webkit-appearance:none;cursor:pointer;padding-right:44px;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);background-position:calc(100% - 22px) 50%,calc(100% - 16px) 50%;background-repeat:no-repeat;background-size:6px 6px,6px 6px}
textarea{min-height:96px;resize:vertical}
.dropzone{border:2px dashed var(--line);border-radius:16px;padding:20px;text-align:center;margin:12px 0}.dropzone.over{border-color:var(--accent)}
button.primary{margin-top:auto;padding:14px 22px;font-size:15px;font-weight:700;border-radius:12px;border:0;background:var(--primary);color:var(--primary-text);cursor:pointer;min-height:48px;width:100%}
button.primary:disabled{opacity:.45;cursor:not-allowed}
button.plain{padding:10px 16px;font-size:14px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer;min-height:44px;margin:4px 4px 4px 0}
button.plain:disabled{opacity:.55;cursor:not-allowed}
.pane>button.primary,.pane>button.plain,.pane select+button,.pane input+button,.pane textarea+button{margin-top:24px}
button.danger{border-color:var(--danger-line);color:var(--err)}
.send-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-top:24px}.send-controls button.plain{width:100%;min-width:0;min-height:48px;margin:0;padding:10px 12px;font-weight:700;line-height:1.25;white-space:normal;overflow-wrap:anywhere}.send-controls button.pause-send{background:var(--danger-bg);border-color:var(--danger-line);color:var(--danger-text)}.send-controls button.resume-send{background:var(--success-bg);border-color:var(--success-line);color:var(--success-text)}.send-controls button.plain:hover:not(:disabled){filter:brightness(1.14)}.send-controls button.plain:focus-visible{outline:3px solid var(--accent);outline-offset:2px}.send-controls button.plain:disabled{opacity:.42;filter:grayscale(.35);cursor:not-allowed}
button.save-pastel{padding:12px 20px;font-size:15px;font-weight:700;border-radius:12px;border:1px solid var(--save);background:var(--save);color:var(--save-text);cursor:pointer;min-height:48px;margin:4px 4px 4px 0}
button.save-pastel:hover:not(:disabled){background:var(--save-hover)}
button.save-pastel:focus-visible{outline:3px solid #ffd7e0;outline-offset:2px}
button.save-pastel:disabled{background:var(--save-disabled);border-color:var(--save-disabled);color:var(--save-disabled-text);cursor:not-allowed}
.db-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}
.db-tabs button{min-height:48px;padding:12px 18px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--muted);font-size:15px;font-weight:700;cursor:pointer}
.db-tabs button.active{background:var(--card);color:var(--text);border-color:var(--accent)}
.db-tabs button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.bulkbar{display:flex;gap:16px;flex-wrap:wrap;align-items:center;justify-content:space-between;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 16px;margin:16px 0}
.bulk-left,.bulk-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.bulk-actions{margin-left:auto;justify-content:flex-end}
.bulk-select{display:inline-flex;align-items:center;gap:8px;margin:0;min-height:44px;cursor:pointer}
.bulkbar label{margin:0}
.bulkbar .count{font-weight:700;white-space:nowrap}
.bulkbar button{margin:0;min-height:48px;padding:12px 16px;display:inline-flex;align-items:center;justify-content:center}
.bulkbar select{width:auto;min-height:48px;padding:12px 44px 12px 16px}
input[type=checkbox].row-check{width:22px;height:22px;min-height:auto;accent-color:var(--accent)}
.pill{display:inline-block;background:#f5f5f7;color:var(--primary-text);border-radius:999px;padding:8px 18px;font-weight:700;margin:18px 0 4px}
.muted{color:var(--muted)}.err{color:var(--err)}.ok{color:var(--ok)}
table{width:100%;border-collapse:collapse}td,th{padding:9px 8px;border-bottom:1px solid var(--line);text-align:left;font-size:14px;vertical-align:top}
th{color:var(--muted);font-weight:600}
.num{text-align:right}
.dash{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);grid-template-rows:none;grid-auto-rows:max-content;gap:16px;height:100%;min-height:0;align-items:start;align-content:start;padding-bottom:8px;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:var(--scroll-thumb) var(--scroll-track)}
.dash .wide{grid-column:1/3}
.dash>.pane{overflow:visible;height:auto;min-height:max-content;align-self:start}.dash>.pane>*{flex:none}
.ringwrap{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}
.ring{width:160px;height:160px;aspect-ratio:1/1;flex:none;display:block}
.legend{flex:1;min-width:0}
.legend .acct{color:var(--muted);font-size:13px;margin-top:4px}.legend .accts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:2px 14px}
.legend div{margin:6px 0}
.dot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px}
.stack{display:flex;height:26px;border-radius:8px;overflow:hidden;background:var(--scroll-track);margin:6px 0 14px}
.stack div{min-width:0;flex:none}
.bar-row{display:grid;grid-template-columns:170px minmax(0,1fr) 48px;gap:12px;align-items:center;margin:10px 0}
.bar-track{height:22px;background:var(--scroll-track);border-radius:8px;overflow:hidden}
.bar-fill{height:100%;border-radius:8px}
.filters{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:12px;align-items:end;margin:20px 0}
.fu-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0 16px}.fu-grid label{margin-top:16px}.paid-box{border:1px solid var(--success-line);background:var(--success-bg);color:var(--success-text);border-radius:14px;padding:14px;margin:12px 0}.paid-box label{color:var(--success-text)}
.tabs{display:flex;flex-direction:column;gap:6px}
.tabs button{min-height:48px;text-align:left;padding:12px 16px;border-radius:12px;border:1px solid transparent;background:none;color:var(--text);font-size:15px;cursor:pointer}
.tabs button.active{background:var(--card);border-color:var(--line);font-weight:700}
.chan-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}
.chan-tabs button{min-height:44px;padding:10px 16px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--muted);font-size:14px;font-weight:600;cursor:pointer}
.chan-tabs button.active{background:var(--card);color:var(--text);border-color:var(--accent)}
.acct-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
.acct-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.acct-card h3{margin:0 0 8px;font-size:16px}
.acct-card .status{font-weight:700}
.add-row{display:flex;justify-content:flex-start;margin-top:16px}
.funnel-row{display:flex;justify-content:space-between;padding:12px 4px;border-bottom:1px solid var(--line);font-size:16px}
.msg{max-width:78%;padding:12px 16px;border-radius:16px;margin:8px 0;background:var(--card)}
.msg.out{margin-left:auto;background:var(--out)}
.qr{width:260px;height:260px;background:#fff;border-radius:16px;padding:12px}
.empty{border:1px dashed var(--line);border-radius:16px;padding:22px;color:var(--muted)}
.guard{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.chip{border:1px solid var(--line);border-radius:999px;padding:8px 14px;background:var(--card);font-size:14px}
fieldset{border:0;padding:0;margin:20px 0 0}fieldset legend{font-weight:700;margin-bottom:8px;padding:0}.mode-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 20px}.mode-card{display:flex;gap:10px;align-items:center;min-height:56px;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--card);cursor:pointer;font-weight:700}.mode-card:has(input:checked){border-color:var(--accent);background:var(--out)}.mode-card input{width:auto;min-height:auto;margin:0}.variant-card{border:1px solid var(--line);border-radius:14px;padding:12px;margin:20px 0 0;background:var(--card)}.variant-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.variant-head label{margin:0;flex:1}.variant-head input{width:auto;min-height:auto}.preview-card{border:1px solid var(--accent);border-radius:16px;padding:16px;margin-bottom:16px;background:var(--card)}.preview-msg{white-space:pre-wrap;background:var(--out);border-radius:14px;padding:14px;margin:10px 0}.preview-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.preview-meta div{background:var(--pane);border:1px solid var(--line);border-radius:12px;padding:10px}
.auth{height:100%;overflow-y:auto;overflow-x:hidden;padding-right:4px}
.auth-head{width:min(100%,1680px);margin:0 auto 20px}
.auth-head h2{font-size:32px;margin:0 0 8px}
.auth-head p{color:var(--muted);margin:0;font-size:16px}
.plan-grid{display:grid;grid-template-columns:repeat(3,minmax(260px,1fr));gap:clamp(14px,1.6vw,24px);width:min(100%,1680px);margin:0 auto;padding:10px 0;align-items:stretch}
.plan-card{background:var(--pane);border:1px solid var(--line);border-radius:20px;overflow:hidden;display:flex;flex-direction:column;min-height:500px;min-width:0;position:relative;z-index:0;transform:scale(1);transition:transform .22s ease,box-shadow .22s ease,border-color .22s ease;will-change:transform}
.plan-card:hover,.plan-card:focus-within{transform:scale(1.03) translateY(-4px);box-shadow:0 24px 60px var(--shadow);border-color:var(--primary);z-index:2}
@media(prefers-reduced-motion:reduce){.plan-card{transition:none}.plan-card:hover,.plan-card:focus-within{transform:none}}
.plan-card.featured{border-color:var(--primary)}
.plan-top{background:var(--plan-top);padding:22px 24px;border-bottom:1px solid var(--line)}
.plan-top h3{font-size:22px;margin:0 0 6px}
.plan-top p{color:var(--plan-top-text);margin:0;font-size:14px}
.plan-body{padding:22px 24px;display:flex;flex-direction:column;flex:1}
.plan-price{font-size:36px;font-weight:800;letter-spacing:-.02em;overflow-wrap:anywhere}
.plan-price span{font-size:14px;font-weight:600;color:var(--muted)}
.plan-features{list-style:none;padding:0;margin:14px 0;text-align:left;line-height:1.55}.plan-features li{margin:6px 0}.plan-accounts{font-size:17px;font-weight:700;margin:14px 0 4px}
.plan-card ul{list-style:none;padding:0;margin:14px 0 22px;color:var(--muted);line-height:1.45}
.plan-card li{padding:5px 0 5px 24px;position:relative}
.plan-card li::before{content:"✓";position:absolute;left:0;color:var(--ok);font-weight:800}
.plan-card button.primary{margin-top:auto}
.existing-card{width:min(100%,1680px);margin:16px auto 0;background:var(--pane);border:1px solid var(--line);border-radius:16px;padding:16px 22px}
.existing-card h3{font-size:17px;margin:0 0 4px}
.existing-row{display:grid;grid-template-columns:minmax(0,1.4fr) auto minmax(0,.8fr) auto;gap:12px;align-items:end}
.existing-row label{margin:0 0 8px}
.existing-row button{margin:0;white-space:nowrap}
.existing-row button.primary{width:auto;margin-top:0}
@media(max-width:980px){.plan-grid{grid-template-columns:minmax(0,1fr)}.plan-card{min-height:0}.existing-row{grid-template-columns:minmax(0,1fr)}.existing-row button{width:100%}}
.model-catalog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:20px 0 8px}.model-catalog-head label{margin:0}.model-catalog-count{color:var(--muted);font-size:13px}.model-catalog{height:min(46vh,440px);min-height:220px;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--line);border-radius:12px;background:var(--scroll-track);padding:6px;scrollbar-gutter:stable}.model-catalog.expanded{height:min(68vh,680px)}.model-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;min-height:48px;padding:10px 12px;border:1px solid transparent;border-radius:10px;background:none;color:var(--text);text-align:left;cursor:pointer;font-size:14px}.model-row:hover{background:var(--card)}.model-row:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}.model-row[aria-selected="true"]{background:var(--out);border-color:var(--accent)}.model-name{min-width:0;overflow-wrap:anywhere;line-height:1.35}.model-id{display:block;color:var(--muted);font-size:13px;overflow-wrap:anywhere}.model-badge{border:1px solid var(--line);border-radius:999px;padding:4px 8px;color:var(--muted);font-size:13px;white-space:nowrap}.model-badge.installed{color:var(--ok)}.model-badge.pullable{color:var(--warm)}.model-badge.deprecated{color:var(--err)}.model-empty{padding:18px;color:var(--muted)}

/* 18 Dec 2026 all phases: plain verdict first, busy, dialog, read mode, 960. */
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button{font-family:inherit}
button[aria-busy="true"]{cursor:progress;opacity:.75}
button[aria-busy="true"]::before{content:"";display:inline-block;width:14px;height:14px;margin-right:8px;vertical-align:-2px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:crm-spin .8s linear infinite}
@keyframes crm-spin{to{transform:rotate(360deg)}}
.verdict{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:16px;padding:16px 20px;margin-bottom:16px}
.verdict h2,.verdict h3{margin:0 0 6px;font-size:20px}
.verdict p{margin:4px 0;color:var(--muted)}
.verdict .next{color:var(--text);font-weight:700}
.verdict.warn{border-left-color:var(--warm)}
.verdict.bad{border-left-color:var(--err)}
.verdict.good{border-left-color:var(--ok)}
.split.read-mode{grid-template-columns:minmax(0,1fr)}
.split.read-mode>.pane:first-child{display:none}
.tablewrap{overflow:auto;border:1px solid var(--line);border-radius:14px}
.tablewrap table{min-width:0}
thead th{position:sticky;top:0;background:var(--pane);z-index:2}
td.name{font-weight:700;min-width:180px}
tr.detail td{background:var(--pane);color:var(--muted);font-size:14px}
.stage-pill{display:inline-block;border-radius:999px;padding:4px 12px;font-weight:700;color:var(--stage-text);white-space:nowrap}
.score-word{color:var(--muted);font-size:13px;display:block}
dialog.crm-dialog{background:var(--pane);color:var(--text);border:1px solid var(--line);border-radius:20px;padding:24px;max-width:480px;width:calc(100% - 32px)}
dialog.crm-dialog::backdrop{background:rgba(0,0,0,.65)}
dialog.crm-dialog h2{font-size:20px;margin:0 0 10px}
dialog.crm-dialog .row{display:flex;gap:10px;justify-content:flex-end;margin-top:20px;flex-wrap:wrap}
dialog.crm-dialog button{min-height:44px}
#liveRegion{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.sticky-actions{position:sticky;bottom:0;background:var(--pane);padding:12px 0 4px;display:flex;gap:8px;flex-wrap:wrap;border-top:1px solid var(--line);margin-top:16px}
.inbox-list{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.lead-scroll{max-height:52vh;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--line);border-radius:12px;padding:6px;scrollbar-gutter:stable}
.lead-item{border:1px solid transparent;border-radius:10px;padding:4px 8px}
.lead-item[open]{background:var(--card);border-color:var(--line)}
.lead-item summary{cursor:pointer;min-height:48px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-weight:700;list-style:none;position:relative;padding-right:56px}.lead-item summary::-webkit-details-marker{display:none}.lead-item summary::after{content:'⌄';position:absolute;right:4px;top:50%;transform:translateY(-50%);width:44px;height:44px;display:flex;align-items:center;justify-content:center;font-size:28px;line-height:1;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;color:var(--text)}.lead-item[open] summary::after{content:'⌃'}details>summary{min-height:44px;cursor:pointer}details>summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.lead-item summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.lead-detail{color:var(--muted);font-size:14px;padding:4px 2px 10px}
.unreplied-list{display:flex;flex-direction:column;gap:8px;margin:8px 0 16px;max-height:40vh;overflow-y:auto}
.unreplied-item{text-align:left;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;color:var(--text);cursor:pointer;min-height:56px;width:100%}
.unreplied-item.attention{border-color:var(--danger-line)}
.inbox-list button{min-height:48px;text-align:left;padding:10px 14px;border-radius:12px;border:1px solid transparent;background:none;color:var(--text);font-size:15px;cursor:pointer}
.inbox-list button.active{background:var(--card);border-color:var(--accent);font-weight:700}
.empty button{margin-top:10px}
.progress{height:14px;background:var(--input);border-radius:8px;overflow:hidden;margin:8px 0}
.progress div{height:100%;background:var(--accent)}
@media(max-width:1100px){.split{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr)}.split.read-mode{grid-template-rows:minmax(0,1fr)}.split>.pane:first-child{max-height:none}.dash{grid-template-columns:minmax(0,1fr);grid-template-rows:none;grid-auto-rows:max-content;overflow-y:auto}.dash .wide{grid-column:auto}.filters{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.bar-row{grid-template-columns:120px minmax(0,1fr) 44px}main{padding:16px}}
@media(max-width:700px){.filters{grid-template-columns:minmax(0,1fr)}.bulkbar{flex-direction:column;align-items:stretch}.bulk-actions{margin-left:0;justify-content:flex-start}}
.acct-panel{margin-bottom:20px}.acct-panel h2{font-size:20px;margin:0 0 6px}.acct-list{display:flex;flex-direction:column;gap:10px;max-height:46vh;overflow-y:auto;overscroll-behavior:contain;padding-right:4px;scrollbar-gutter:stable}.acct-row{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px}.acct-row .top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.acct-row .name{font-weight:700}.acct-row .sub{color:var(--muted);font-size:13px;margin-top:2px;overflow-wrap:anywhere}.acct-status{font-weight:700;white-space:nowrap}.acct-status.on{color:var(--ok)}.acct-status.off{color:var(--err)}.acct-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.acct-actions button{min-height:44px;margin:0}.acct-detail{margin-top:14px;border-top:1px solid var(--line);padding-top:14px}.acct-kind-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.acct-kind-tabs button{min-height:44px;padding:10px 14px;border-radius:999px;border:1px solid var(--line);background:none;color:var(--muted);font-weight:700;cursor:pointer}.acct-kind-tabs button.active{background:var(--card);color:var(--text);border-color:var(--accent)}.acct-entries{max-height:38vh;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--line);border-radius:12px;padding:6px;scrollbar-gutter:stable}.acct-entry{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:1px solid transparent;border-radius:10px;color:var(--text);padding:10px;min-height:52px;cursor:pointer;font-size:14px}.acct-entry:hover{background:var(--card)}.acct-entry .grow{flex:1;min-width:0}.acct-entry .nm{font-weight:700;overflow-wrap:anywhere}.acct-entry .mt{color:var(--muted);font-size:13px;overflow-wrap:anywhere}.acct-entry .chev{font-size:24px;color:var(--muted)}.acct-row.off{padding:0}.acct-head{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:10px 12px;background:none;border:0;color:var(--text);cursor:pointer;font:inherit;text-align:left;border-radius:14px}.acct-head .name{font-weight:700;flex:1;min-width:0;overflow-wrap:anywhere}.acct-head:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.acct-chev{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;min-width:44px;font-size:26px;line-height:1;color:var(--muted);transition:transform .15s ease}.acct-head[aria-expanded="true"] .acct-chev{transform:rotate(90deg)}.acct-body{padding:0 12px 12px}.acct-body .sub{color:var(--muted);font-size:13px;margin:2px 0 8px;overflow-wrap:anywhere}
.collapse-card{padding:0;overflow:hidden}.collapse-head{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;padding:8px 12px;background:none;border:0;color:var(--text);cursor:pointer;font:inherit;text-align:left}.collapse-head:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}.collapse-title{font-size:17px;font-weight:700;flex:1;min-width:0}.collapse-count{color:var(--muted);font-size:14px;white-space:nowrap}.collapse-chev{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;min-width:44px;font-size:26px;line-height:1;color:var(--muted);transition:transform .15s ease}.collapse-head[aria-expanded="true"] .collapse-chev{transform:rotate(90deg)}.collapse-body{padding:0 16px 16px;border-top:1px solid var(--line)}
.acct-list{max-height:none;overflow:visible}
.acct-entries,.lead-scroll,.model-catalog,.unreplied-list{overscroll-behavior:auto;scrollbar-width:thin;scrollbar-color:var(--scroll-thumb) var(--scroll-track)}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
@media(max-width:700px){header{padding:8px 14px;gap:10px}header h1{font-size:24px;white-space:nowrap}#status{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.auth-head h2{font-size:26px}}
/* Project menu 19 Dec 2026: tujuan, skenario, tinjau, jalankan. */
#page>.proj-wrap{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:var(--scroll-thumb) var(--scroll-track);padding-right:4px}
.proj-wrap::-webkit-scrollbar{width:12px}.proj-wrap::-webkit-scrollbar-track{background:var(--scroll-track);border-radius:999px}.proj-wrap::-webkit-scrollbar-thumb{background:var(--scroll-thumb);border:3px solid var(--scroll-track);border-radius:999px}
.proj-head{display:flex;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:16px}
.proj-title{font-size:32px;margin:0;letter-spacing:-.02em}
.proj-head p{margin:4px 0 0}
.proj-status{margin-left:auto;text-align:right}.proj-status b{display:block;font-size:16px}.proj-status span{color:var(--muted);font-size:14px}
.proj-selector{display:flex;gap:12px;align-items:end;flex-wrap:wrap;margin-bottom:20px}
.proj-selector label{margin:0}.proj-selector select{width:auto;min-width:min(420px,100%);flex:1;max-width:560px}.proj-selector button{min-height:48px;margin:0}
.proj-steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:0 0 16px}
.proj-stepbtn{background:var(--card);border:1px solid var(--line);color:var(--text);border-radius:14px;min-height:64px;padding:10px 12px;text-align:left;font-weight:700;cursor:pointer;font-size:15px}
.proj-stepbtn small{display:block;color:var(--muted);font-weight:550;font-size:13px;margin-top:2px}
.proj-stepbtn.active{border-color:var(--accent);background:var(--out);color:var(--on-out)}
.proj-stepbtn:disabled{opacity:.45;cursor:not-allowed}
.proj-warn{background:var(--surface-warn);border:1px solid var(--warm);color:var(--warn-text);border-radius:14px;padding:14px 16px;margin-bottom:16px}
.proj-warn button{margin:0 0 0 10px}
#projMsg{min-height:24px;margin:0 0 12px;font-weight:650}
.proj-card{padding:22px}
.proj-card h2{font-size:24px;margin:0 0 4px}
.proj-card h3{font-size:19px;margin:18px 0 8px}
.proj-templates{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin-top:12px}
.proj-tpl{display:flex;align-items:center;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:10px 14px;text-align:left;color:inherit;min-height:60px;cursor:pointer;font:inherit}
.proj-tpl:hover{background:var(--surface-3)}.proj-tpl.active{border-color:var(--accent);background:var(--out);box-shadow:inset 0 0 0 1px var(--accent)}
.proj-tpl b{display:block;font-size:16px;line-height:1.25;margin:0}.proj-tpl span{color:var(--muted);font-size:14px}
.proj-grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 16px}
.proj-brief{min-height:230px;line-height:1.6}
.proj-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}
.proj-chip{background:var(--surface-2);border:1px solid var(--line);color:var(--text);border-radius:999px;min-height:44px;padding:9px 14px;font-size:14px;font-weight:650;cursor:pointer}
.proj-chip:hover{border-color:var(--accent)}
.proj-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px;align-items:center}
.proj-actions button.plain{margin:0;min-height:48px}
.proj-actions button.primary{width:auto;margin:0;min-height:50px}
.proj-support{border:1px dashed var(--line);border-radius:14px;padding:16px;margin-top:0;background:var(--surface-soft)}
.proj-support.drag{border-color:var(--accent);background:var(--out)}
.proj-support .proj-actions{margin-top:12px}
.proj-attach{display:flex;gap:12px;align-items:center;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:11px 14px;margin-top:9px}
.proj-attach p{margin:0;flex:1;min-width:0;overflow-wrap:anywhere}
.proj-attach small{display:block;color:var(--muted)}
.proj-attach button{min-height:44px;margin:0;flex:none}
.proj-kind{flex:none;background:var(--out);border:1px solid var(--accent);color:var(--accent);border-radius:9px;padding:4px 9px;font-size:13px;font-weight:800}
.proj-linkrow{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}.proj-linkrow input{flex:1;min-width:220px}.proj-linkrow button{margin:0;min-height:48px}
.proj-agree{display:flex;gap:12px;align-items:flex-start;margin-top:20px;cursor:pointer;font-weight:600}
.proj-agree input{width:24px;height:24px;min-height:auto;accent-color:var(--accent);flex:none;margin-top:1px}
.proj-privacy{display:flex;gap:10px;background:var(--surface-green);border:1px solid var(--green-line);border-radius:14px;padding:14px 16px;margin-top:16px}
.proj-understood{background:var(--surface-blue);border:1px solid var(--accent);border-radius:14px;padding:16px;margin-top:20px}
.proj-understood h3{margin:0 0 4px}
.proj-understood textarea{min-height:62px}
.proj-quick{margin-top:20px;background:var(--surface-green);border:1px solid var(--green-line);border-radius:14px;padding:16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.proj-quick p{margin:0;flex:1;min-width:240px}.proj-quick button{margin:0;min-height:50px}
.proj-priority-note{background:var(--surface-blue);border:1px solid var(--accent);border-radius:14px;padding:14px 16px;margin:14px 0 18px}
.proj-scenario{background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin-bottom:8px;display:grid;grid-template-columns:44px 36px minmax(0,1fr) auto;gap:6px 10px;align-items:center;min-height:112px;transition:opacity .15s,border-color .15s}
.proj-scenario-main{min-width:0}.proj-scenario-main p{margin:0;font-size:14px;line-height:1.35;overflow-wrap:anywhere}
.proj-tag{display:block;color:var(--accent);font-size:13px;font-weight:800;margin-bottom:1px}
.proj-scenario details{display:inline-block;margin-top:2px}.proj-scenario summary{cursor:pointer;color:var(--muted);font-size:13px;min-height:44px;display:flex;align-items:center}
.proj-scenario.inactive{opacity:.48;filter:grayscale(.55)}
.proj-scenario.dragging{opacity:.45;border-color:var(--accent)}
.proj-scenario.drag-before{box-shadow:0 -4px 0 var(--accent)}
.proj-scenario.drag-after{box-shadow:0 4px 0 var(--accent)}
.proj-drag{width:44px;min-width:44px;min-height:44px;border:1px solid var(--line);border-radius:12px;background:var(--surface-soft);color:var(--text);font-size:22px;line-height:1;cursor:grab;touch-action:none}
.proj-drag:active{cursor:grabbing}
.proj-priority{width:36px;height:36px;border-radius:50%;background:var(--out);border:2px solid var(--accent);color:var(--on-out);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900;line-height:1}
.proj-scenario.inactive .proj-priority{background:var(--surface-soft);border-color:var(--line);color:var(--muted)}
.proj-scenario-actions{grid-column:4;display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;max-width:380px}
.proj-scenario-actions button{min-height:44px;margin:0;padding:6px 12px;font-size:14px;white-space:nowrap}
.proj-scenario-actions button:disabled{opacity:.4;cursor:not-allowed}
.proj-scenario-actions .proj-arrow{min-width:44px;min-height:44px;padding:0;font-size:19px;line-height:1}
.proj-create{width:100%;margin-top:12px;background:var(--surface-blue);border:1px dashed var(--accent);color:var(--text);border-radius:12px;padding:10px 16px;text-align:left;min-height:60px;cursor:pointer;font:inherit}
.proj-create b{display:block;font-size:16px;color:var(--accent);margin:0}
.proj-create:disabled{opacity:.45;cursor:not-allowed}
.proj-editor{border:1px solid var(--accent);background:var(--surface-blue);border-radius:14px;padding:18px;margin:20px 0}
.proj-editor h3{margin:0 0 4px;font-size:21px}
.proj-sentence{background:var(--surface-2);border:1px solid var(--accent);border-radius:14px;padding:16px 18px;font-size:19px;font-weight:650;margin:0;color:var(--accent)}
.proj-guardrail{background:var(--surface-green);border:1px solid var(--green-line);border-radius:12px;padding:12px 14px;margin-top:16px}
.proj-summary{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-top:14px}
.proj-block{background:var(--surface-2);border:1px solid var(--line);border-radius:14px;padding:16px;min-width:0}
.proj-block b{display:block;color:var(--accent);margin-bottom:4px}
.proj-block p{margin:0;overflow-wrap:anywhere}
.proj-diff{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-top:14px}
.proj-diff>div{background:var(--pane);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0}
.proj-diff b{color:var(--warm)}
.proj-counts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:18px 0}
.proj-count{background:var(--surface-2);border:1px solid var(--line);border-radius:14px;padding:14px;text-align:center;min-height:118px}
.proj-count .n{font-size:32px;font-weight:850;display:block}
.proj-count .t{font-weight:750;display:block}
.proj-count .d{color:var(--muted);font-size:13px;display:block;margin-top:3px}
.proj-target-note{background:var(--surface-blue);border:1px solid var(--accent);border-radius:12px;padding:12px 14px;margin:12px 0}.proj-target-note p{margin:0}.proj-target-group{margin:18px 0}.proj-target-group>h3{margin:0 0 8px}.proj-target{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:6px 0;background:var(--surface-2)}.proj-target p{margin:6px 0}.proj-target label{margin:0}.proj-target-row{display:grid;grid-template-columns:32px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:52px}.proj-target-row .proj-agree{margin:0;align-items:center}.proj-target-main{min-width:0}.proj-target-title{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.proj-target-title b{font-size:16px}.proj-target-meta{color:var(--muted);font-size:14px;margin-top:2px;overflow-wrap:anywhere}.proj-chip{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:999px;padding:2px 8px;font-size:13px;font-weight:750;color:var(--text);background:var(--card)}.proj-chip.rec{border-color:var(--accent);color:var(--accent)}.proj-target-detail{border-top:1px solid var(--line);margin-top:8px;padding:8px 0 4px 42px}.proj-target-detail[hidden]{display:none}.proj-target .plain{min-height:44px}.proj-account{margin:10px 0}.proj-account-list{display:flex;flex-direction:column;gap:6px;margin:8px 0}.proj-account-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.proj-groups{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:10px 0;background:var(--card)}.proj-groups>summary{font-weight:700;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;cursor:pointer}.proj-groups .acct-entries{margin-top:10px}.proj-group-search{margin-top:10px}.proj-target-bar{position:sticky;bottom:0;z-index:5;display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-top:16px;box-shadow:0 -6px 18px var(--shadow)}.proj-target-bar .grow{flex:1;min-width:220px}.proj-target-bar button{margin:0;min-height:48px;width:auto;flex:none}.proj-target-draft{white-space:nowrap;font-weight:750}.proj-target-draft.ok{color:var(--ok)}.proj-target-draft.err{color:var(--err)}@media(max-width:700px){.proj-target-detail{padding-left:0}.proj-target-bar button{flex:1}.proj-target-bar .grow{flex-basis:100%}}
.proj-batch,.proj-recip{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:10px 0;background:var(--surface-2)}.proj-batch>summary,.proj-recip>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.proj-recip{background:var(--surface)}.proj-hist{border-left:3px solid var(--line);padding:4px 0 4px 12px;margin:8px 0}.proj-hist p{margin:2px 0;overflow-wrap:anywhere}.proj-updates{margin:8px 0;padding-left:20px;line-height:1.7}
@media(max-width:1100px){.proj-templates{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.proj-scenario{grid-template-columns:44px 36px minmax(0,1fr)}.proj-scenario-actions{grid-column:3;justify-content:flex-start;max-width:none}.proj-steps{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.proj-grid2,.proj-summary,.proj-diff{grid-template-columns:minmax(0,1fr)}.proj-status{margin-left:0;text-align:left}.proj-title{font-size:26px}.proj-card{padding:16px}}
@media(max-width:700px){.proj-steps{grid-template-columns:minmax(0,1fr)}.proj-scenario{grid-template-columns:44px 36px minmax(0,1fr)}.proj-scenario-actions{grid-column:1/4}.proj-actions button.primary{width:100%}}


.theme-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:20px}.theme-card{display:flex;align-items:center;gap:10px;min-height:60px;margin:0;padding:12px 14px;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;cursor:pointer;font-size:16px}.theme-card:has(input:checked){background:var(--out);border-color:var(--accent);color:var(--on-out)}.theme-card input{width:22px;height:22px;min-height:auto;margin:0;accent-color:var(--accent)}@media(max-width:1100px){.theme-options{grid-template-columns:minmax(0,1fr)}}
`;
export function appHtml() {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>CRM Studio</title><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" href="/icon-192x192.png" sizes="192x192"><link rel="apple-touch-icon" href="/icon-192x192.png"><script>(function(){var p="system";try{p=localStorage.getItem("crmTheme")||"system"}catch(e){}if(["system","dark","light"].indexOf(p)<0)p="system";var dark=p==="dark"||(p==="system"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=dark?"dark":"light";document.documentElement.dataset.themePreference=p;})();</script><style>${style}</style></head><body>
<nav id="rail" aria-label="Menu CRM Studio"><button data-menu="dashboard" aria-label="Dashboard"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="7" height="9" rx="2"/><rect x="13.5" y="3.5" width="7" height="5" rx="2"/><rect x="13.5" y="11.5" width="7" height="9" rx="2"/><rect x="3.5" y="15.5" width="7" height="5" rx="2"/></svg><span class="tip" aria-hidden="true">Dashboard</span></button><button data-menu="project" aria-label="Project"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg><span class="tip" aria-hidden="true">Project</span></button><button data-menu="database" aria-label="Database"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v13c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-13"/><path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/></svg><span class="tip" aria-hidden="true">Database</span></button><button data-menu="campaign" aria-label="Campaign"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 10.5v3h3l10.5 4.5v-12L7 10.5H4z"/><path d="M7 13.5V18a2 2 0 0 0 4 0v-2.6"/><path d="M20.5 9.5a4 4 0 0 1 0 5"/></svg><span class="tip" aria-hidden="true">Campaign</span></button><button data-menu="chat" aria-label="Chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 11.5a8 8 0 0 1-8 8c-1.2 0-2.4-.3-3.4-.7L4 20l1.3-3.4A8 8 0 1 1 20 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg><span class="tip" aria-hidden="true">Chat</span></button><div class="spacer"></div><button data-menu="setting" aria-label="Setting"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg><span class="tip" aria-hidden="true">Setting</span></button></nav>
<header><h1>CRM Studio</h1><p id="status" aria-live="polite">Memuat status…</p><div id="liveRegion" role="status" aria-live="polite"></div><button class="plain" id="logoutBtn" type="button" hidden>Log out</button></header>
<main><div id="page"></div></main>
<script>
window.__crmReady=false;
window.__crmBootTimer=setTimeout(function(){
  if(window.__crmReady)return;
  var s=document.getElementById("status"),p=document.getElementById("page");
  if(s)s.textContent="CRM Studio belum bisa memuat status.";
  if(p){p.innerHTML='<section class="card"><h2>Belum bisa memuat</h2><p>CRM Studio belum terhubung. Coba lagi.</p><button class="plain" id="retryBoot" type="button">Coba lagi</button></section>';
  var b=document.getElementById("retryBoot");if(b)b.onclick=function(){location.reload()};}
},12000);
</script>
<script>
var railIcons={project:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>',dashboard:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="7" height="9" rx="2"/><rect x="13.5" y="3.5" width="7" height="5" rx="2"/><rect x="13.5" y="11.5" width="7" height="9" rx="2"/><rect x="3.5" y="15.5" width="7" height="5" rx="2"/></svg>',database:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><ellipse cx="12" cy="5.5" rx="7.5" ry="3"/><path d="M4.5 5.5v13c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-13"/><path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/></svg>',campaign:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 10.5v3h3l10.5 4.5v-12L7 10.5H4z"/><path d="M7 13.5V18a2 2 0 0 0 4 0v-2.6"/><path d="M20.5 9.5a4 4 0 0 1 0 5"/></svg>',chat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 11.5a8 8 0 0 1-8 8c-1.2 0-2.4-.3-3.4-.7L4 20l1.3-3.4A8 8 0 1 1 20 11.5z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>',setting:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>'};
var lockBadge='<span class="lock" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>';
var menus=[["dashboard","Dashboard"],["project","Project"],["database","Database"],["campaign","Campaign"],["chat","Chat"],["setting","Setting"]];
var themePreference=document.documentElement.dataset.themePreference||"system";
var themeMedia=window.matchMedia?window.matchMedia("(prefers-color-scheme: dark)"):null;
function effectiveTheme(){return themePreference==="dark"||themePreference==="light"?themePreference:(themeMedia&&themeMedia.matches?"dark":"light")}
function applyTheme(){document.documentElement.dataset.theme=effectiveTheme();document.documentElement.dataset.themePreference=themePreference;var st=document.getElementById("themeStatus");if(st)st.textContent="Tema sekarang: "+(effectiveTheme()==="dark"?"Gelap":"Terang")+"." }
function setThemePreference(value){themePreference=["system","dark","light"].indexOf(value)>=0?value:"system";try{localStorage.setItem("crmTheme",themePreference)}catch(e){}applyTheme()}
applyTheme();
if(themeMedia){var onThemeMedia=function(){if(themePreference==="system")applyTheme()};if(themeMedia.addEventListener)themeMedia.addEventListener("change",onThemeMedia);else if(themeMedia.addListener)themeMedia.addListener(onThemeMedia)}
var projGroupLists={};var projTargetOpen={};var projectState=null,projectLock=true,projectPlan=null,projectStep=1,projectVisited=false,projectDirty=false,projectEditor=null,projectAgree=false,projectMsg="",projectMsgClass="muted",projectLockedNotice="",projectLoadError="",projectDragIndex=-1,projectScrollTop=false,projectAutosaveTimer=null;
var stageLabels={cold:"Cold",warm:"Warm",hot:"Hot",tunda:"Tunda",blokir:"Blokir",tidak_valid:"Tidak valid"};
var stageColors={cold:"#8fb8e8",warm:"#f2c48d",hot:"#e8a0a0",tunda:"#c9b8e8",blokir:"#9a9a9a",tidak_valid:"#d8d8d8"};
var databaseTab=null,databaseMsg="";
var campaignFormState={name:"",segmentId:"",channel:"",mode:"manual",manualText:"",brief:"",variantCount:5,variants:[],selectedVariantIds:[],link:"",mediaName:"",preview:null,previewStale:false,message:"",messageClass:"muted",postAccount:"",postText:"",postAt:"",postApproved:false,postMediaName:"",postMessage:"",postMessageClass:"muted"};
try{var savedCampaignForm=JSON.parse(localStorage.getItem("crmCampaignForm")||"null");if(savedCampaignForm){campaignFormState=Object.assign(campaignFormState,savedCampaignForm,{preview:null,previewStale:false});delete campaignFormState.waitDays;delete campaignFormState.task;delete campaignFormState.step2;delete campaignFormState.autoSend;campaignFormState.variantCount=Math.max(1,Math.min(5,Math.floor(Number(campaignFormState.variantCount)||5)));campaignFormState.variants=(campaignFormState.variants||[]).slice(0,campaignFormState.variantCount);campaignFormState.selectedVariantIds=(campaignFormState.selectedVariantIds||[]).filter(function(id){return campaignFormState.variants.some(function(v){return v.id===id})})}}catch(e){}
function campaignFormSave(){try{var copy=Object.assign({},campaignFormState);delete copy.preview;delete copy.waitDays;delete copy.task;delete copy.step2;delete copy.autoSend;copy.variantCount=Math.max(1,Math.min(5,Math.floor(Number(copy.variantCount)||5)));copy.variants=(copy.variants||[]).slice(0,copy.variantCount);localStorage.setItem("crmCampaignForm",JSON.stringify(copy))}catch(e){}}
var scheduledMediaFile=null;
function campaignPreviewInvalidate(){if(campaignFormState.preview)campaignFormState.previewStale=true;campaignFormSave()}
var scrapeFormState={sourceChannel:"maps",groupChannel:"",city:"",description:"",force:false,risk:false,message:"",messageClass:"muted",accountId:"",groupId:"",groupIds:[],contactIds:[],contactScope:""};
  var discFormState={keyword:"",location:"",niche:"",url:"",volume:"100",mode:"official",sources:null};
var scrapePicker={loadedFor:"",entries:[],total:0,query:"",selected:{},allFiltered:false,msg:"",loading:false};
var pickerSearchTimer=null,accountSearchTimer=null,pickerLoadSeq=0,accountLoadSeq=0;
var candidateGateState=null;
try{candidateGateState=JSON.parse(localStorage.getItem("crmCandidateGate")||"null")}catch(e){candidateGateState=null}
function candidateGateSave(g){candidateGateState=g;try{localStorage.setItem("crmCandidateGate",JSON.stringify(g))}catch(e){}}
function candidateSignature(){var ids=Object.keys(scrapePicker.selected).filter(function(k){return scrapePicker.selected[k]}).sort();return scrapeFormState.sourceChannel+":"+(scrapePicker.allFiltered?"all:"+scrapePicker.query:ids.join(","))}
function candidatePending(sig){candidateGateSave({state:"pending",signature:sig||candidateSignature()})}
function candidateDone(jobId,kind){candidateGateSave({state:"done",signature:candidateSignature(),jobId:jobId||"",kind:kind||"scrape"})}
function candidateGatePending(){return !!(candidateGateState&&candidateGateState.state==="pending")}
function candidateJobVisible(job){if(!candidateGateState)return true;if(candidateGateState.state!=="done")return false;return candidateGateState.kind==="scrape"&&!!job&&candidateGateState.jobId===job.id}
function discoveryJobVisible(job){if(!candidateGateState)return true;if(candidateGateState.state!=="done")return false;return candidateGateState.kind==="discovery"&&!!job&&candidateGateState.jobId===job.id}
function pickerKind(src){return src==="whatsapp_group"||src==="telegram"?"groups":src==="whatsapp_contacts"||src==="telegram_contacts"||src==="google_contacts"?"contacts":""}
function pickerChannel(src){var chans=["whatsapp","telegram","google","instagram","facebook","threads","linkedin","tiktok"];for(var i=0;i<chans.length;i++){if(src.indexOf(chans[i])===0)return chans[i]}return ""}
var accountSel={channel:"",accountId:"",kind:"contacts",query:"",detail:null,msg:"",msgClass:"muted",selectedContacts:{}};
/* Re-render must not throw the user back to the top or steal the caret:
   capture pane scroll, list scroll, focus and caret, restore after render. */
function captureDatabaseView(){
  var panes=Array.from(document.querySelectorAll("#page .split>.pane")).map(function(p){return p.scrollTop});
  var lists=Array.from(document.querySelectorAll("#page .acct-entries")).map(function(p){return p.scrollTop});
  var a=document.activeElement,focus=null;
  if(a&&a.id&&document.getElementById("page").contains(a)){
    focus={id:a.id,start:null,end:null};
    try{focus.start=a.selectionStart;focus.end=a.selectionEnd}catch(e){}
  }
  return {panes:panes,lists:lists,focus:focus,winY:window.scrollY};
}
function restoreDatabaseView(v){
  if(!v)return;
  document.querySelectorAll("#page .split>.pane").forEach(function(p,i){if(v.panes[i]!=null)p.scrollTop=v.panes[i]});
  document.querySelectorAll("#page .acct-entries").forEach(function(p,i){if(v.lists[i]!=null)p.scrollTop=v.lists[i]});
  if(v.winY)window.scrollTo(0,v.winY);
  if(v.focus){
    var el=document.getElementById(v.focus.id);
    if(el&&document.activeElement!==el){
      el.focus({preventScroll:true});
      if(v.focus.start!=null&&el.setSelectionRange){try{el.setSelectionRange(v.focus.start,v.focus.end)}catch(e){}}
    }
  }
}
var token=localStorage.getItem("crmToken")||"",orderId=null,ent=null,selectedTier="business",page="dashboard",settingTab="channel",channelTab="whatsapp",chatLeadId=null,qrTimer=null;
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function maskPhoneUi(phone){var d=String(phone||"").replace(/\\D/g,"");return d.length>7?"+"+d.slice(0,3)+"•••"+d.slice(-4):d}
function plainError(code){
  var map={busy:"tombol sedang bekerja, tunggu hasilnya",daemon_unreachable:"CRM Studio belum terhubung",timeout:"CRM Studio tidak menjawab",not_signed_in:"sesi tidak berlaku",email_not_verified:"email belum terverifikasi",bad_response:"jawaban CRM Studio tidak terbaca",login_unavailable:"kode masuk belum bisa dikirim, coba lagi",invalid_email:"alamat email tidak valid",resend_cooldown:"tunggu sebentar sebelum meminta kode lagi",code_expired:"kode sudah kedaluwarsa, minta kode baru",code_mismatch:"kode tidak cocok",too_many_attempts:"terlalu banyak percobaan, minta kode baru",entitlement_locked:"menu terkunci sampai lisensi aktif",channel_account_limit:"batas akun per tab untuk paket ini tercapai",channel_account_last:"akun terakhir tidak bisa dihapus",channel_account_connected:"putuskan tautan dulu sebelum menghapus akun",unknown_channel:"channel tidak dikenal",kill_switch_active:"Jeda semua pengiriman sedang aktif, matikan dulu di Campaign",campaign_not_found:"campaign tidak ditemukan",lead_not_found:"lead tidak ditemukan",draft_not_found:"draf tidak ditemukan",draft_approval_ui_only:"persetujuan draf hanya dari aplikasi ini",kill_switch_off_ui_only:"Jeda semua pengiriman hanya bisa dimatikan dari aplikasi ini",file_empty:"file kosong, tidak ada baris data",wrong_columns:"kolom tidak dikenal, pakai name phone email city category address website",file_too_large:"file terlalu besar, maksimum 5 MB",file_invalid:"file tidak terbaca, pilih CSV atau XLSX yang benar",xlsx_invalid:"file XLSX tidak terbaca",segment_not_found:"database tidak ditemukan",bulk_ids_missing:"pilih minimal satu baris dulu",bulk_too_many:"pilihan terlalu banyak, maksimal 500 baris",lead_name_missing:"isi nama lead dulu",lead_opted_out:"lead sudah minta berhenti, status tidak diubah",scrape_job_not_found:"hasil scrape tidak ditemukan, jalankan scrape lagi",soft_delete_first:"hapus dulu sebelum permanen",confirm_name_mismatch:"nama konfirmasi tidak sama",google_client_id_missing:"isi Client ID Google dulu",google_client_secret_missing:"isi Client Secret Google dulu",google_credentials_missing:"simpan Client ID dan Secret Google dulu",google_oauth_failed:"Google menolak kredensial, periksa Client ID Secret dan redirect URI",google_needs_reauth:"sesi Google berakhir, tautkan ulang",google_needs_consent:"izin layanan Google belum disetujui, centang layanan lalu tautkan ulang",google_not_connected:"Google belum ditautkan pada kartu ini",google_param_missing:"isi kolom fungsi Google yang dibutuhkan",google_scrape_key_missing:"isi kunci API Google Scrape dulu",google_scrape_failed:"Google Places menolak, periksa kunci API Places API New dan billing",google_unreachable:"Google belum bisa dihubungi, periksa internet",discovery_source_missing:"pilih minimal satu sumber discovery",discovery_risk_ack_required:"setujui peringatan risiko dulu",discovery_quota_exceeded:"kredit discovery tidak cukup, turunkan volume",discovery_no_candidates:"belum ada kandidat terpilih",social_credentials_missing:"simpan App ID dan Secret dulu",social_not_connected:"akun belum ditautkan resmi",social_needs_review:"menunggu review atau izin platform",social_unsupported:"fungsi ini tidak tersedia resmi di platform itu",social_risk_ack_required:"baca dan setujui layar risiko sesi dulu",social_session_expired:"persetujuan sesi kedaluwarsa, setujui ulang",social_halted:"otomasi berhenti karena captcha atau checkpoint",social_rate_limited:"batas laju sesi tercapai",social_quiet_hours:"jam tenang sekarang",outside_work_hours:"di luar jam kerja",interval_wait:"menunggu interval antar pesan",queue_time_invalid:"jam harus format 24 jam",queue_interval_invalid:"interval harus 0 sampai 86400 detik",queue_interval_min_gt_max:"interval minimum tidak boleh lebih besar dari maksimum",social_kill_switch:"Jeda semua pengiriman aktif",provider_model_missing:"pilih model dulu",provider_key_missing:"isi API key provider dulu",provider_base_url_missing:"isi Base URL provider dulu",provider_key_rejected:"API key provider ditolak",provider_model_not_found:"model tidak ditemukan di provider",provider_rate_limited:"provider membatasi laju, coba lagi nanti",provider_budget_exceeded:"batas biaya provider bulan ini tercapai",provider_empty_response:"provider tidak memberi jawaban",provider_unreachable:"provider belum bisa dihubungi",provider_binder_not_synced:"BINDER belum terhubung. Buka BINDER lalu pilih agen CRM Studio",provider_binder_agent_missing:"agen BINDER belum dipilih untuk CRM Studio",provider_binder_unreachable:"BINDER belum terhubung. Buka BINDER lalu coba lagi",provider_binder_busy:"agen BINDER sedang dipakai, coba lagi sebentar",provider_binder_rejected:"agen BINDER menolak permintaan, periksa provider dan model agen",provider_binder_provider_unavailable:"provider agen BINDER belum siap di BINDER. Unduh dan masuk ke provider agen itu di menu Provider BINDER, atau ganti provider dan model agen terpilih di BINDER",provider_binder_model_unavailable:"model agen BINDER tidak tersedia, pilih model lain di BINDER",provider_binder_usage_limit:"batas pemakaian akun agen BINDER tercapai, coba lagi nanti",provider_binder_generation_failed:"agen BINDER gagal menjawab, coba lagi atau periksa provider agen",local_runtime_not_installed:"model lokal belum terpasang, tekan Pasang",local_model_missing:"model lokal belum diunduh, tekan Tarik model",local_download_failed:"unduhan model lokal gagal",local_verify_failed:"verifikasi unduhan model lokal gagal",local_install_failed:"pemasangan model lokal gagal",local_opencode_tools_blocked:"OpenCode berhenti karena alat tidak boleh jalan",local_opencode_free_limit:"batas gratis OpenCode tercapai. Model gratis belum bisa dipakai sekarang. Pilih model lain, atau langganan OpenCode Go",local_opencode_auth:"kata sandi server OpenCode tidak cocok. Tekan Jalankan OpenCode, lalu coba lagi",provider_timeout:"provider tidak menjawab tepat waktu, coba lagi",sequence_steps_too_many:"langkah sequence maksimal 7",sequence_message_empty:"isi teks pesan sequence dulu",sequence_wait_empty:"isi lama tunggu sequence dulu",workflow_trigger_invalid:"pilih pemicu workflow yang benar",workflow_action_invalid:"pilih aksi workflow yang benar",workflow_approval_required:"centang persetujuan aturan dulu untuk memasukkan lead otomatis",task_not_found:"tugas tidak ditemukan",capability_unknown:"pekerjaan tidak dikenal",capability_items_empty:"isi website, CSV, atau pilih lead dulu",capability_quota_exceeded:"kredit bulan ini tidak cukup, kurangi daftar",capability_job_not_found:"pekerjaan tidak ditemukan",database_name_missing:"isi nama database dulu",program_name_missing:"isi nama program terkait dulu",campaign_brief_missing:"isi brief untuk AI dulu",campaign_variants_invalid:"AI belum memberi varian yang valid, tidak ada varian yang dibuat, coba lagi atau lanjut Tulis Pesan Manual",campaign_preview_invalid:"preview campaign belum valid",campaign_preview_required:"lihat preview terbaru lalu setujui",campaign_lint_blocked:"pesan belum lolos pemeriksaan pra kirim, perbaiki isi pesan dulu",draft_lint_blocked:"draf belum lolos pemeriksaan pra kirim, perbaiki isi draf dulu",mcp_human_only:"aksi ini harus dilakukan manusia dari aplikasi",project_not_found:"project tidak ditemukan, pilih project lain atau buat baru",project_plan_invalid:"rencana project belum valid, periksa isian Tujuan dan Skenario",project_goal_missing:"pilih tujuan project dulu",project_name_missing:"isi nama project dulu",project_target_missing:"isi target hasil dulu",project_who_missing:"isi siapa yang dicari dulu",project_area_missing:"isi wilayah atau kelompok dulu",project_scenarios_min:"minimal 3 skenario harus aktif",project_scenario_min_active:"minimal 3 skenario harus aktif",project_scenarios_max:"maksimal 20 kartu skenario",project_scenarios_new_max:"maksimal 10 skenario baru buatan Anda",project_scenario_max:"maksimal 20 kartu skenario",project_scenario_invalid:"ada kartu skenario yang belum valid, periksa langkah Skenario",project_scenario_unsafe:"ada aturan skenario yang ditolak pengaman, ubah kartu itu dulu",project_not_approved:"kirim massal terkunci, rencana project belum disetujui, setujui di menu Project dulu",project_locked:"kirim massal Campaign terkunci sampai rencana project disetujui di menu Project. Database dan Chat tetap terbuka",project_agree_required:"centang persetujuan rencana dulu",project_attachment_too_large:"berkas pendukung terlalu besar, pilih berkas yang lebih kecil",project_attachment_invalid:"berkas pendukung tidak terbaca, pilih berkas lain",project_attachment_not_found:"berkas pendukung tidak ditemukan",project_link_invalid:"link belum benar, tempel alamat lengkap yang diawali https://",project_revision_conflict:"rencana berubah di tempat lain, muat ulang Project lalu periksa lagi",followup_invalid:"pengaturan Follow Up belum benar, periksa isian yang ditandai",payment_amount_invalid:"nominal pembayaran harus angka lebih dari 0",payment_date_invalid:"tanggal bayar belum benar, pilih hari ini atau sebelumnya",already_paid:"lead sudah bayar, follow-up penjualan berhenti"};
  if(map[code])return map[code];
  if(String(code).indexOf("channel_disconnected")===0)return "channel belum terhubung";
  if(String(code).indexOf("quiet_hours")===0)return "jam tenang sekarang, pengiriman ditahan";
  if(String(code).indexOf("first_batch")===0)return "batch pertama belum disetujui";
  if(String(code).indexOf("opt_out")===0)return "lead sudah minta berhenti dihubungi";
  if(String(code).indexOf("stage_")===0)return "tahapan lead tidak boleh dikirimi";
  if(String(code).indexOf("project_")===0)return "rencana project belum bisa diproses, periksa isian Project lalu coba lagi";
  return "terjadi kesalahan, coba lagi";
}


var repairTimer=null;
function repairPanelHtml(accountId,repair,prefix,open){
  var id=prefix+"-"+accountId;
  var state=repair?repair.state:"";
  var statusLine=repair&&repair.verdict?'<span class="muted">'+esc(repair.verdict)+'</span>':"";
  var actions="";
  if(state==="ready_to_switch"||state==="switched")actions='<span class="muted">Nama kontak sudah diperiksa otomatis.</span>';
  else if(["no_improvement","identity_mismatch","cleanup_pending","rolled_back"].includes(state))
    actions='<button class="plain" type="button" data-repair-status="'+accountId+'" data-repair-prefix="'+prefix+'">Muat QR lagi</button><button class="plain danger" type="button" data-repair-cancel="'+accountId+'" data-repair-prefix="'+prefix+'">Hapus sesi baru</button>';
  else if(["waiting_qr","syncing","preparing"].includes(state))
    actions='<button class="plain" type="button" data-repair-status="'+accountId+'" data-repair-prefix="'+prefix+'">Muat QR lagi</button><button class="plain danger" type="button" data-repair-cancel="'+accountId+'" data-repair-prefix="'+prefix+'">Batalkan tautan</button>';
  else actions='<button class="plain" type="button" data-repair-start="'+accountId+'" data-repair-prefix="'+prefix+'">Tampilkan QR</button>';
  return '<div id="'+id+'" aria-live="polite"><button class="plain" type="button" data-repair-toggle="'+accountId+'" data-repair-prefix="'+prefix+'" aria-expanded="'+(open?"true":"false")+'" style="width:100%;display:flex;justify-content:space-between;align-items:center;min-height:48px"><span>Tautkan WhatsApp</span><span aria-hidden="true" data-repair-chev>'+(open?"⌄":"›")+'</span></button>'+
    '<div data-repair-body'+(open?"":" hidden")+'>'+statusLine+
    (state==="waiting_qr"?'<div data-repair-qr="'+accountId+'"><p class="muted">Memuat QR…</p></div>':"")+
    actions+'</div></div>';
}
function wireRepairPanel(prefix,accountId,rerender){
  var box=$(prefix+"-"+accountId);if(!box)return;
  var show=function(res){
    if(!document.contains(box))return;
    if(res.error){box.innerHTML='<p class="err">Gagal: '+esc(res.message||plainError(res.error))+'</p>';return}
    var wasOpen=box.querySelector("[data-repair-body]")&&!box.querySelector("[data-repair-body]").hidden;
    var keepOpen=res.repair&&["waiting_qr","syncing","preparing","ready_to_switch"].includes(res.repair.state)?true:wasOpen&&res.repair&&res.repair.state!=="cancelled";
    box.outerHTML=repairPanelHtml(accountId,res.repair,prefix,keepOpen);
    box=$(prefix+"-"+accountId);
    if(res.qr){var q=box.querySelector("[data-repair-qr]");if(q)q.innerHTML='<img class="qr" alt="Kode QR WhatsApp" src="'+res.qr+'">'}
    wireRepairButtons(prefix,accountId,rerender);
    if(res.repair&&["waiting_qr","syncing","preparing"].includes(res.repair.state)){
      if(repairTimer)clearInterval(repairTimer);
      var repairPolling=false;
      repairTimer=setInterval(async function(){
        if(repairPolling)return;repairPolling=true;
        try{
        if(!document.contains(box)){clearInterval(repairTimer);repairTimer=null;return}
        var st=await api("/v1/setting/whatsapp/repair/status",{method:"POST",body:{accountId:accountId},timeout:180000});
        if(st.repair&&!["waiting_qr","syncing","preparing"].includes(st.repair.state)){clearInterval(repairTimer);repairTimer=null;show(st);return}
        if(st.qr){var q2=box.querySelector("[data-repair-qr]");if(q2)q2.innerHTML='<img class="qr" alt="Kode QR WhatsApp" src="'+st.qr+'">'}
        }finally{repairPolling=false}
      },5000);
    }
  };
  var wireRepairButtons=function(){
    document.querySelectorAll('button[data-repair-toggle="'+accountId+'"][data-repair-prefix="'+prefix+'"]').forEach(function(b){b.onclick=async function(){
      var el=$(prefix+"-"+accountId);var body=el&&el.querySelector("[data-repair-body]");if(!body)return;
      var opening=body.hidden;body.hidden=!opening;b.setAttribute("aria-expanded",opening?"true":"false");
      var chev=b.querySelector("[data-repair-chev]");if(chev)chev.textContent=opening?"⌄":"›";
      if(opening&&body.querySelector("[data-repair-qr]")&&!body.querySelector("img.qr")){
        show(await api("/v1/setting/whatsapp/repair/status",{method:"POST",body:{accountId:accountId},timeout:180000}));
      }
    }});
    document.querySelectorAll('button[data-repair-start="'+accountId+'"][data-repair-prefix="'+prefix+'"]').forEach(function(b){b.onclick=function(){startRepair(prefix,accountId,rerender)}});
    document.querySelectorAll('button[data-repair-switch="'+accountId+'"][data-repair-prefix="'+prefix+'"]').forEach(function(b){b.onclick=async function(){
      var res=await api("/v1/setting/whatsapp/repair/switch",{method:"POST",body:{accountId:accountId},timeout:180000});
      show(res);if(!res.error&&rerender)setTimeout(rerender,800);
    }});
    document.querySelectorAll('button[data-repair-status="'+accountId+'"][data-repair-prefix="'+prefix+'"]').forEach(function(b){b.onclick=async function(){
      show(await api("/v1/setting/whatsapp/repair/status",{method:"POST",body:{accountId:accountId},timeout:180000}));
    }});
    document.querySelectorAll('button[data-repair-cancel="'+accountId+'"][data-repair-prefix="'+prefix+'"]').forEach(function(b){b.onclick=async function(){
      if(repairTimer){clearInterval(repairTimer);repairTimer=null}
      var res=await api("/v1/setting/whatsapp/repair/cancel",{method:"POST",body:{accountId:accountId},timeout:120000});
      show(res);if(!res.error&&rerender)setTimeout(rerender,800);
    }});
  };
  wireRepairButtons();
  return show;
}
async function startRepair(prefix,accountId,rerender){
  var show=wireRepairPanel(prefix,accountId,rerender);
  var box=$(prefix+"-"+accountId);if(box){var body=box.querySelector("[data-repair-body]");if(body){body.hidden=false;body.innerHTML='<p class="muted">Menyiapkan QR…</p>'}}
  var res=await api("/v1/setting/whatsapp/repair/start",{method:"POST",body:{accountId:accountId},timeout:180000});
  if(show)show(res);
}
function say(message){var el=$("liveRegion");if(el)el.textContent=message}
function scoreUi(v){var n=Number(v);if(!isFinite(n))return 1;if(n>10)n=n/10;return Math.max(1,Math.min(10,Math.round(n)))}
function scoreWord(score){score=scoreUi(score);return score>=7?"siap dihubungi":score>=4?"cukup baik":"perlu dilengkapi"}
function verdictHtml(title,state,why,next,tone){
  return '<section class="verdict '+(tone||"")+'"><h2>'+esc(title)+'</h2><p><b>'+esc(state)+'</b></p>'+(why?'<p>'+esc(why)+'</p>':"")+(next?'<p class="next">'+esc(next)+'</p>':"")+'</section>';
}
function emptyHtml(text,buttonId,buttonLabel){
  return '<div class="empty"><p>'+esc(text)+'</p>'+(buttonId?'<button class="plain" type="button" id="'+buttonId+'">'+esc(buttonLabel)+'</button>':"")+'</div>';
}
/* Own dialog for risky actions. Focus starts on Batal, returns to the trigger. */
function askDialog(title,body,yesLabel){
  return new Promise(function(resolve){
    var trigger=document.activeElement;
    var d=document.createElement("dialog");d.className="crm-dialog";
    d.innerHTML='<h2>'+esc(title)+'</h2><p>'+esc(body)+'</p><div class="row"><button class="plain" type="button" data-v="0">Batal</button><button class="plain danger" type="button" data-v="1">'+esc(yesLabel)+'</button></div>';
    document.body.appendChild(d);
    var done=function(v){d.close();d.remove();if(trigger&&trigger.focus)trigger.focus();resolve(v)};
    d.querySelectorAll("button").forEach(function(b){b.onclick=function(){done(b.dataset.v==="1")}});
    d.addEventListener("cancel",function(e){e.preventDefault();done(false)});
    d.showModal();d.querySelector('[data-v="0"]').focus();
  });
}
function rupiahUi(v){var n=Number(v);return isFinite(n)?"Rp"+Math.round(n).toLocaleString("id-ID"):""}
function paidLabelUi(l){return l&&l.paidAt?("Menang, sudah bayar "+new Date(l.paidAt).toLocaleDateString("id-ID")+(l.paidAmount?" sebesar "+rupiahUi(l.paidAmount):"")):""}
function paidFormHtml(l,prefix){
  if(!l)return "";
  var today=new Date();var iso=today.getFullYear()+"-"+String(today.getMonth()+1).padStart(2,"0")+"-"+String(today.getDate()).padStart(2,"0");
  return '<div class="paid-box"><b>'+esc(l.paidAt?paidLabelUi(l):"Sudah bayar?")+'</b>'+
  (l.paidAt?'<p style="margin:6px 0">Follow-up penjualan berhenti. Pengingat sesudah bayar sudah terjadwal sebagai tugas.</p>':'<p style="margin:6px 0">Catat pembayaran, status menjadi Menang, follow-up penjualan berhenti, draf terima kasih siap Anda setujui.</p>')+
  '<button class="plain" type="button" data-paid-open="'+prefix+"-"+l.id+'" aria-expanded="false" style="min-height:48px">'+(l.paidAt?"Catat pembayaran berikutnya":"Sudah bayar")+'</button>'+
  '<div id="paidForm-'+prefix+"-"+l.id+'" hidden>'+
  '<label for="paidDate-'+prefix+"-"+l.id+'">Tanggal bayar</label><input id="paidDate-'+prefix+"-"+l.id+'" type="date" value="'+iso+'">'+
  '<label for="paidAmount-'+prefix+"-"+l.id+'">Nominal bayar (rupiah)</label><input id="paidAmount-'+prefix+"-"+l.id+'" type="number" min="1" inputmode="numeric" placeholder="Contoh: 600000">'+
  '<p id="paidMsg-'+prefix+"-"+l.id+'" aria-live="polite"></p>'+
  '<button class="primary" type="button" data-paid-save="'+l.id+'" data-paid-prefix="'+prefix+'" style="min-height:48px;width:auto">Simpan pembayaran</button></div></div>';
}
var chatPatternLabels={cold:"Cold, belum membalas",warm:"Warm, sudah membalas",hot:"Hot, berminat",tunda:"Tunda, minta nanti",blokir:"Blokir, minta berhenti",menang:"Menang, sudah closing",kalah:"Kalah, tidak berminat",tanya_harga:"Prospek bertanya harga",tanya_pembayaran:"Prospek bertanya pembayaran",pembayaran_diterima:"Pembayaran diterima"};
function chatPatternFieldsHtml(prefix,patterns,override){
  patterns=patterns||{};
  return Object.keys(chatPatternLabels).map(function(key){
    var row=patterns[key]||{};
    return '<details style="border-top:1px solid var(--line);padding:8px 0"><summary style="min-height:44px;display:flex;align-items:center;font-weight:700;cursor:pointer">'+esc(chatPatternLabels[key])+'</summary>'+
    (key==="blokir"?'<p class="muted">Lead blokir tidak dikirimi lagi. Pola ini hanya catatan, tidak pernah menjadi draf kirim.</p>':"")+
    '<label for="'+prefix+"-"+key+'-text">Pola chat '+esc(chatPatternLabels[key])+'</label>'+
    '<textarea id="'+prefix+"-"+key+'-text" data-pattern-prefix="'+prefix+'" data-pattern-key="'+key+'" placeholder="'+(override?"Ikut umum":"Tulis pola chat")+'">'+esc(row.text||"")+'</textarea>'+
    '<label for="'+prefix+"-"+key+'-link">Tautan link bila dibutuhkan</label>'+
    '<input id="'+prefix+"-"+key+'-link" data-pattern-prefix="'+prefix+'" data-pattern-key="'+key+'" value="'+esc(row.link||"")+'" placeholder="'+(override?"Ikut umum, https://":"https://, boleh kosong")+'">'+
    '<p class="muted" style="margin:12px 0 4px"><b>Pratinjau</b></p><p id="'+prefix+"-"+key+'-preview" aria-live="polite" style="white-space:pre-wrap"></p></details>';
  }).join("");
}
function chatPatternPreviewText(prefix,key,price,method){
  var textEl=$(prefix+"-"+key+"-text"),linkEl=$(prefix+"-"+key+"-link");
  if(!textEl)return "";
  var link=linkEl?linkEl.value.trim():"";
  var values={name:"Resto Contoh",city:"Surabaya",category:"restoran",price:price||"Rp600.000",method:method||"transfer bank atau QRIS",link:link};
  var text=textEl.value.replace(/{(name|city|category|price|method|link)}/g,function(_,n){return values[n]}).replace(/ +([,.!?])/g,"$1").trim();
  if(link&&textEl.value.indexOf("{link}")<0&&text.indexOf(link)<0)text=text?text+"\\n"+link:link;
  return text||"(kosong, ikut umum atau tidak dibuat draf)";
}
function wireChatPatternPreview(prefix,priceId,methodId){
  var update=function(){
    Object.keys(chatPatternLabels).forEach(function(key){
      var prev=$(prefix+"-"+key+"-preview");
      if(prev)prev.textContent=chatPatternPreviewText(prefix,key,priceId&&$(priceId)?$(priceId).value.trim():"",methodId&&$(methodId)?$(methodId).value.trim():"");
    });
  };
  document.querySelectorAll('[data-pattern-prefix="'+prefix+'"]').forEach(function(el){el.oninput=update});
  if(priceId&&$(priceId))$(priceId).oninput=update;
  if(methodId&&$(methodId))$(methodId).oninput=update;
  update();
}
function collectChatPatterns(prefix){
  var out={};
  Object.keys(chatPatternLabels).forEach(function(key){
    var text=$(prefix+"-"+key+"-text"),link=$(prefix+"-"+key+"-link");
    if(!text)return;
    var row={};
    if(text.value.trim())row.text=text.value.trim();
    if(link&&link.value.trim())row.link=link.value.trim();
    if(Object.keys(row).length)out[key]=row;
  });
  return out;
}
function wirePaidForms(rerender){
  document.querySelectorAll("button[data-paid-open]").forEach(function(b){b.onclick=function(){
    var box=$("paidForm-"+b.dataset.paidOpen);if(!box)return;
    box.hidden=!box.hidden;b.setAttribute("aria-expanded",String(!box.hidden));
    if(!box.hidden){var amt=box.querySelector('input[type="number"]');if(amt)amt.focus()}
  }});
  document.querySelectorAll("button[data-paid-save]").forEach(function(b){b.onclick=async function(){
    var key=b.dataset.paidPrefix+"-"+b.dataset.paidSave;
    var msg=$("paidMsg-"+key);
    var amount=Number($("paidAmount-"+key).value);
    var dateVal=$("paidDate-"+key).value;
    if(!amount||amount<=0){msg.textContent="Isi nominal bayar dulu, angka lebih dari 0.";msg.className="err";return}
    if(!dateVal){msg.textContent="Pilih tanggal bayar dulu.";msg.className="err";return}
    var res=await api("/v1/chat/paid",{method:"POST",body:{leadId:b.dataset.paidSave,amount:amount,paidAt:dateVal}});
    if(res.error){msg.textContent="Gagal: "+(res.message||plainError(res.error));msg.className="err";return}
    say("Pembayaran tercatat. Status Menang, follow-up penjualan berhenti, draf terima kasih menunggu persetujuan.");
    if(rerender)setTimeout(rerender,400);
  }});
}
var lastClickedButton=null,lastClickAt=0;
if(document.addEventListener)document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("button"):null;
  if(b){lastClickedButton=b;lastClickAt=Date.now();b.dataset.wasBusy=b.getAttribute("aria-busy")==="true"?"1":""}
},true);
function markReady(){window.__crmReady=true;if(window.__crmBootTimer)clearTimeout(window.__crmBootTimer)}
function showRetry(message){
  $("status").textContent=message;
  $("page").innerHTML='<section class="card"><h2>Belum bisa memuat</h2><p>'+esc(message)+'</p><button class="plain" id="retryLoad" type="button">Coba lagi</button></section>';
  $("retryLoad").onclick=function(){$("status").textContent="Memuat status…";refresh()};
  markReady();
}
function expireSession(){token="";page="dashboard";localStorage.removeItem("crmToken");$("logoutBtn").hidden=true;$("status").textContent="Sesi tidak berlaku, masuk lagi.";renderAuth();markReady()}
async function logout(){
  if(!await askDialog("Log out dari CRM Studio?","Data lokal tetap tersimpan di perangkat ini.","Log out"))return;
  var r=await api("/v1/auth/logout",{method:"POST",body:{}});
  if(r.error){$("status").textContent="Log out gagal: "+plainError(r.error)+". Coba lagi.";say($("status").textContent);return}
  token="";ent=null;localStorage.removeItem("crmToken");$("logoutBtn").hidden=true;
  if(qrTimer){clearInterval(qrTimer);qrTimer=null}
  page="dashboard";projectState=null;projectLock=true;projectPlan=null;projectStep=1;projectVisited=false;projectDirty=false;projectEditor=null;projectLockedNotice="";renderRail();$("status").textContent="Pilih paket, atau masuk dengan akun yang sudah ada.";renderAuth();markReady();
}
async function api(path,opts){
  opts=opts||{};
  var busyBtn=(lastClickedButton&&Date.now()-lastClickAt<1500&&document.contains(lastClickedButton))?lastClickedButton:null;
  if(busyBtn&&busyBtn.dataset.wasBusy==="1")return {error:"busy",_status:0};
  var busyWasDisabled=false;
  if(busyBtn){busyWasDisabled=busyBtn.disabled;busyBtn.disabled=true;busyBtn.setAttribute("aria-busy","true");lastClickedButton=null}
  var ctrl=typeof AbortController!=="undefined"?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort()},opts.timeout||8000):null;
  try{
    var r=await fetch(path,{method:opts.method||"GET",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:opts.body?JSON.stringify(opts.body):undefined,signal:ctrl?ctrl.signal:undefined});
    var body=await r.json().catch(function(){return {error:"bad_response"}});
    body._status=r.status;
    if(r.status===401&&!(opts&&opts._retried)){
      var fresh=null;try{fresh=localStorage.getItem("crmToken")}catch(e){}
      if(fresh&&fresh!==token){token=fresh;return api(path,Object.assign({},opts,{_retried:true}))}
    }
    return body;
  }catch(e){return {error:(e&&e.name==="AbortError")?"timeout":"daemon_unreachable",_status:0}}
  finally{if(timer)clearTimeout(timer);if(busyBtn&&document.contains(busyBtn)){busyBtn.removeAttribute("aria-busy");if(!busyWasDisabled)busyBtn.disabled=false}}
}
function renderRail(){
  var html="";
  menus.forEach(function(m){
    var entitled=ent&&(ent.menus[m[0]]||(m[0]==="project"&&ent.menus.dashboard));
    var projLocked=projectLock&&m[0]==="campaign";
    var open=entitled&&!projLocked;
    var reason=projLocked&&entitled?", terkunci, setujui rencana Project dulu":open?"":", terkunci";
    if(m[0]==="setting")html+='<div class="spacer"></div>';
    html+='<button data-menu="'+m[0]+'" class="'+(page===m[0]?"active":"")+(open?"":" locked")+'" aria-label="'+m[1]+reason+'" aria-current="'+(page===m[0]?"page":"false")+'">'+railIcons[m[0]]+(open?"":lockBadge)+'<span class="tip" aria-hidden="true">'+m[1]+(projLocked&&entitled?" · terkunci, setujui rencana Project dulu":open?"":" · terkunci")+"</span></button>";
  });
  $("rail").innerHTML=html;
  document.querySelectorAll("#rail button").forEach(function(b){b.onclick=function(){
    var menu=b.dataset.menu;
    var entitled=ent&&(ent.menus[menu]||(menu==="project"&&ent.menus.dashboard));
    if(projectLock&&entitled&&menu==="campaign"){
      projectLockedNotice="Kirim massal Campaign terkunci. Setujui rencana di menu Project dulu, sesudah itu Campaign terbuka. Database dan Chat tetap terbuka untuk lihat data dan balas manual.";
      page="project";projectVisited=true;
      if(qrTimer){clearInterval(qrTimer);qrTimer=null}
      renderRail();renderPage();say(projectLockedNotice);
      return;
    }
    page=menu;if(qrTimer){clearInterval(qrTimer);qrTimer=null}renderRail();renderPage()
  }});
}
async function refresh(){
  renderRail();
  try{
    if(!token){ent=null;$("logoutBtn").hidden=true;renderRail();$("status").textContent="Pilih paket, atau masuk dengan akun yang sudah ada.";renderAuth();return}
    var r=await api("/v1/entitlement");
    if(r._status===401){expireSession();return}
    if(r.error){ent=null;renderRail();showRetry(r._status===0?"CRM Studio belum terhubung. Coba lagi.":"Status lisensi belum bisa dimuat: "+plainError(r.error)+". Coba lagi.");return}
    ent=r.entitlement;$("logoutBtn").hidden=false;await fetchProjectState(false);renderRail();
    var stateLabel=ent.state==="owner"?"":ent.state==="active"?"Lisensi aktif":ent.state==="grace"?"Masa tenggang lisensi":ent.state==="expired"?"Lisensi berakhir, Database bisa dibaca dan diekspor":ent.state==="suspended"?"Akun ditangguhkan admin, hubungi admin":"Lisensi belum aktif";
    $("status").textContent="Masuk sebagai "+r.email+"."+(stateLabel?" "+stateLabel+".":"");
    if(ent.menus.dashboard)renderPage();else renderOrder();
  }catch(e){showRetry("CRM Studio belum bisa memuat status. Coba lagi.")}
  finally{markReady()}
}
var planFeatures=["Dashboard, Project, Database, Campaign, Chat, Setting","Channel WhatsApp, Telegram, Google, Instagram, Facebook, Threads, LinkedIn, TikTok","Scrape dan pencarian leads, Simpan Leads, Hapus Batch","Skor lead transparan, segmen dinamis, sequence, klasifikasi balasan, analitik","Pekerjaan lengkapi data, validasi kontak 30 hari, sinyal toko dan teknologi","Plugin MCP untuk agen BINDER","Approval batch pertama, Jeda semua pengiriman, jam tenang, opt-out"];
var plans=[
  {id:"basic",name:"Basic",price:"Rp600.000",accounts:"1 akun per tab channel",quota:"Kuota pencarian leads 1.000 kredit per bulan"},
  {id:"business",name:"Business",price:"Rp1.000.000",accounts:"5 akun per tab channel",quota:"Kuota pencarian leads 5.000 kredit per bulan",featured:true},
  {id:"premium",name:"Premium",price:"Rp1.500.000",accounts:"10 akun per tab channel",quota:"Kuota pencarian leads 10.000 kredit per bulan"}
];
function authHandlers(prefix){
  $(prefix+"Send").onclick=async function(){
    var r=await api("/v1/auth/start",{method:"POST",body:{email:$(prefix+"Email").value}});
    $(prefix+"Msg").textContent=r.error?("Gagal: "+plainError(r.error)+"."):(r.delivered?"Kode masuk terkirim ke email.":"Kode dibuat. Pengiriman email belum dikonfigurasi di perangkat ini, hubungi admin.");
    $(prefix+"Msg").className=r.error?"err":"ok";
  };
  $(prefix+"Verify").onclick=async function(){
    var r=await api("/v1/auth/verify",{method:"POST",body:{email:$(prefix+"Email").value,code:$(prefix+"Code").value}});
    if(r.error||!r.token){$(prefix+"Msg").textContent="Gagal: "+plainError(r.error||"")+".";$(prefix+"Msg").className="err";return}
    token=r.token;localStorage.setItem("crmToken",token);page="dashboard";refresh();
  };
}
function renderAuth(){
  var cards=plans.map(function(plan){
    return '<article class="plan-card'+(plan.featured?" featured":"")+'"><div class="plan-top"><h3>'+plan.name+(plan.featured?' <span class="stage-pill" style="background:var(--accent)">Paling dipilih</span>':"")+'</h3></div>'+
    '<div class="plan-body"><div class="plan-price">'+plan.price+' <span>/ tahun</span></div>'+
    '<p class="plan-accounts">'+plan.accounts+'<br>'+plan.quota+'</p><ul class="plan-features">'+planFeatures.map(function(f){return '<li>'+f+'</li>'}).join("")+'</ul>'+
    '<button class="primary" data-plan="'+plan.id+'" type="button">Pilih '+plan.name+'</button></div></article>';
  }).join("");
  $("page").innerHTML='<div class="auth"><div class="auth-head"><h2>Pilih paket CRM Studio</h2></div>'+
  '<div class="plan-grid">'+cards+'</div>'+
  '<section class="existing-card"><h3>Sudah punya akun</h3>'+
  '<div class="existing-row"><div><label for="loginEmail">Email</label><input id="loginEmail" type="email" autocomplete="email" placeholder="nama@email.com"></div>'+
  '<button class="plain" id="loginSend" type="button">Kirim kode</button>'+
  '<div><label for="loginCode">Kode verifikasi</label><input id="loginCode" inputmode="numeric" autocomplete="one-time-code"></div>'+
  '<button class="primary" id="loginVerify" type="button">Masuk</button></div><p id="loginMsg" style="margin:8px 0 0"></p></section></div>';
  document.querySelectorAll("[data-plan]").forEach(function(b){b.onclick=function(){selectedTier=b.dataset.plan;renderRegister()}});
  authHandlers("login");
}
function renderRegister(){
  var plan=plans.filter(function(p){return p.id===selectedTier})[0]||plans[1];
  $("status").textContent="Paket "+plan.name+" dipilih. Verifikasi email untuk lanjut ke pembayaran.";
  $("page").innerHTML='<div class="split"><section class="pane" tabindex="0" aria-label="Kolom kiri"><h2>Registrasi paket '+plan.name+'</h2>'+
  '<label for="regEmail">Email</label><input id="regEmail" type="email" autocomplete="email" placeholder="nama@email.com">'+
  '<button class="plain" id="regSend" type="button">Kirim kode verifikasi</button>'+
  '<label for="regCode">Kode verifikasi dari email</label><input id="regCode" inputmode="numeric" autocomplete="one-time-code">'+
  '<button class="primary" id="regVerify" type="button">Verifikasi dan lanjut pembayaran</button><p id="regMsg"></p></section>'+
  '<section class="pane" tabindex="0" aria-label="Kolom kanan"><h2>Benefit '+plan.name+'</h2><ul>'+[plan.accounts,plan.quota].concat(planFeatures).map(function(b){return "<li>✓ "+b+"</li>"}).join("")+'</ul>'+
  '<button class="plain" id="backPlans" type="button">Kembali ke pilihan paket</button></section></div>';
  $("backPlans").onclick=function(){$("status").textContent="Pilih paket, atau masuk dengan akun yang sudah ada.";renderAuth()};
  authHandlers("reg");
}
function renderOrder(){
  $("page").innerHTML='<div class="split"><section class="pane" tabindex="0" aria-label="Kolom kiri"><h2>Pilih paket lisensi</h2>'+
  '<label for="tier">Paket</label><select id="tier"><option value="basic">Basic — Rp600.000/tahun</option><option value="business">Business — Rp1.000.000/tahun</option><option value="premium">Premium — Rp1.500.000/tahun</option></select>'+
  '<label for="channel">Channel</label><select id="channel"><option value="whatsapp">WhatsApp</option><option value="telegram">Telegram</option><option value="messenger">Messenger</option></select>'+
  '<button class="primary" id="createOrder">Buat order transfer bank</button></section>'+
  '<section class="pane" tabindex="0" aria-label="Kolom kanan"><h2>Pembayaran</h2><div id="orderView"><p class="muted">Belum ada order.</p></div>'+
  '<label for="proof">Bukti transfer (gambar atau PDF)</label><input id="proof" type="file" accept="image/*,.pdf">'+
  '<button class="plain" id="sendProof" disabled>Kirim bukti transfer</button> <button class="plain" id="activate" disabled>Aktivasi lisensi</button><p id="orderMsg" aria-live="polite">Buat order dulu, lalu kirim bukti transfer. Aktivasi sesudah admin memverifikasi.</p></section></div>';
  $("tier").value=selectedTier;
  api("/v1/orders").then(function(r){
    if(r.error||!r.orders||!r.orders.length)return;
    var latest=r.orders[r.orders.length-1];orderId=latest.id;$("tier").value=latest.tier;
    if($("sendProof"))$("sendProof").disabled=false;
    if($("activate"))$("activate").disabled=latest.state!=="verified";
    if($("orderMsg")&&latest.state==="verified")$("orderMsg").textContent="Pembayaran terverifikasi. Tekan Aktivasi lisensi.";
    var labels={pending_payment:"menunggu transfer",proof_submitted:"bukti terkirim, menunggu verifikasi admin",verified:"pembayaran terverifikasi, siap aktivasi",activated:"aktif",expired:"order kedaluwarsa, buat order baru",cancelled:"order dibatalkan",rejected:"pembayaran ditolak admin",refund_pending:"refund menunggu proses",refunded:"sudah direfund"};
    $("orderView").innerHTML="<p>Status pembayaran terakhir: <b>"+esc(labels[latest.state]||"belum aktif")+"</b>. Paket "+esc(latest.tier)+", channel "+esc(latest.channel)+".</p>";
  });
  $("createOrder").onclick=async function(){
    var r=await api("/v1/orders",{method:"POST",body:{tier:$("tier").value,channel:$("channel").value,idempotencyKey:crypto.randomUUID()}});
    if(r.error){$("orderMsg").textContent="Gagal: "+plainError(r.error);$("orderMsg").className="err";return}
    orderId=r.order.id;var p=r.order.payment;
    $("sendProof").disabled=false;$("orderMsg").textContent="Order dibuat. Transfer tepat sejumlah ini, lalu kirim bukti transfer.";
    $("orderView").innerHTML="<p>Order berlaku 24 jam. Transfer ke <b>"+esc(p.bank)+"</b>"+
      (p.accountNumber?(" nomor <b>"+esc(p.accountNumber)+"</b> atas nama "+esc(p.accountName||"")):" (rekening belum dikonfigurasi admin)")+
      " sebesar <b>Rp"+p.totalIdr.toLocaleString("id-ID")+"</b>. Transfer tepat sejumlah ini.</p>";
  };
  $("sendProof").onclick=async function(){
    var f=$("proof").files[0];
    if(!orderId||!f){$("orderMsg").textContent="Buat order dan pilih berkas bukti dulu.";return}
    var buf=await f.arrayBuffer();
    var digest=await crypto.subtle.digest("SHA-256",buf);
    var sha=Array.from(new Uint8Array(digest)).map(function(b){return b.toString(16).padStart(2,"0")}).join("");
    var r=await api("/v1/orders/"+orderId+"/proof",{method:"POST",body:{fileName:f.name,sha256:sha,sizeBytes:f.size}});
    $("orderMsg").textContent=r.error?("Gagal: "+plainError(r.error)):"Bukti terkirim. Admin memverifikasi mutasi, lalu aktivasi bisa jalan.";say($("orderMsg").textContent);
    $("orderMsg").className=r.error?"err":"ok";
  };
  $("activate").onclick=async function(){
    if(!orderId){$("orderMsg").textContent="Belum ada order.";return}
    var r=await api("/v1/entitlement/activate",{method:"POST",body:{orderId:orderId}});
    $("orderMsg").textContent=r.error?("Aktivasi belum bisa: "+plainError(r.error)):"Lisensi aktif. Semua menu terbuka.";
    $("orderMsg").className=r.error?"err":"ok";if(!r.error)page="dashboard";refresh();
  };
}
function pageError(menu,r){
  if(r._status===401){expireSession();return true}
  if(r._status===0){showRetry("CRM Studio belum terhubung. Coba lagi.");return true}
  $("page").innerHTML='<section class="card"><h2>'+esc(menu)+' belum bisa dimuat</h2><p class="err">'+esc(plainError(r.error||""))+'. Data tidak berubah.</p><button class="plain" type="button" id="pageRetry">Coba lagi</button></section>';
  $("pageRetry").onclick=function(){$("status").textContent="Memuat lagi…";renderPage()};return true;
}
async function renderPage(){
  try{
    if(!ent||!ent.menus[page]){
      var projectFallback=ent&&page==="project"&&ent.menus.dashboard;
      var databaseRead=ent&&ent.database!=="none"&&page==="database";
      if(!projectFallback&&!databaseRead){renderOrder();return}
    }
    await fetchProjectState(false);
    renderRail();
    if(projectLock&&page==="campaign"){
      projectLockedNotice="Kirim massal Campaign terkunci. Setujui rencana di menu Project dulu, sesudah itu Campaign terbuka. Database dan Chat tetap terbuka untuk lihat data dan balas manual.";
      page="project";projectVisited=true;renderRail();
      await renderProject(true);
      say(projectLockedNotice);
      return;
    }
    if(page==="project")await renderProject(true);
    else if(page==="dashboard")await renderDashboard();
    else if(page==="database")await renderDatabase();
    else if(page==="campaign")await renderCampaign();
    else if(page==="chat")await renderChat();
    else if(page==="setting")await renderSetting();
  }catch(e){if(window.console&&console.error)console.error("CRM render gagal",page,e);var labels={project:"Project",dashboard:"Dashboard",database:"Database",campaign:"Campaign",chat:"Chat",setting:"Setting"};showRetry((labels[page]||"Halaman")+" belum bisa ditampilkan karena tampilan gagal membaca data. Data tidak berubah. Tekan Coba lagi.")}
}

/* Project menu: tujuan, skenario Jika maka, tinjau, jalankan.
   Database dan Chat terbuka, kirim massal Campaign terkunci sampai rencana disetujui.
   State modul dipertahankan saat pindah menu. */
var projGoals={
  pelanggan:{label:"Cari Leads Baru",name:"Cari Leads Baru Surabaya",target:"100 leads baru yang cocok",who:"Pemilik usaha kecil dan menengah",area:"Surabaya dan sekitarnya"},
  donatur:{label:"Kumpulkan Prospek",name:"Kumpulkan Prospek Surabaya",target:"50 prospek berkualitas",who:"Pemilik usaha dan pengambil keputusan yang punya kebutuhan nyata",area:"Jawa Timur"},
  peserta:{label:"Follow Up Prospek",name:"Follow Up Prospek",target:"80 prospek membalas atau lanjut ke langkah berikutnya",who:"Prospek yang sudah masuk tetapi belum mengambil langkah berikutnya",area:"Semua prospek yang sudah tersimpan"},
  konversi:{label:"Konversi Prospek Untuk Action",name:"Konversi Prospek Untuk Action",target:"30 prospek melakukan action",who:"Prospek yang sudah tertarik tetapi belum melakukan action",area:"Semua prospek aktif yang sudah tersimpan"},
  sendiri:{label:"Buat Skenario Baru",name:"",target:"",who:"",area:""}
};
var projBriefExamples={
  pelanggan:{brief:"Latar belakang: Usaha kami membantu pemilik usaha kecil menaikkan penjualan lewat brand yang lebih dipercaya.\\nProduk atau program: Konsultasi brand 15 menit, gratis, tanpa kewajiban membeli.\\nKeunggulan: Pengalaman lebih dari 20 tahun di brand dan komunitas, bahasa sederhana, contoh nyata dari usaha lokal.\\nSiapa sasaran dan masalah mereka: Pemilik usaha kecil dan menengah di Surabaya yang penjualannya datar dan promosinya tidak konsisten.\\nPenawaran: Konsultasi gratis 15 menit, sesudah itu penawaran paket pendampingan bila cocok.\\nBatasan yang tidak boleh dilanggar: Jangan menjanjikan penjualan pasti naik. Jangan menekan. Berhenti bila menolak.\\nNada bicara: Hangat, singkat, seperti ngobrol, tanpa istilah teknis.\\nClosing dianggap berhasil bila: Lead setuju jadwal konsultasi dan hadir.",
    sum:{goal:"Mendapatkan 100 leads baru yang cocok dan siap ditindaklanjuti.",audience:"Pemilik usaha kecil dan menengah di Surabaya, penjualan datar, promosi tidak konsisten.",offer:"Konsultasi brand gratis 15 menit, tanpa kewajiban membeli.",limits:"Tanpa janji penjualan pasti. Tanpa tekanan. Berhenti bila menolak."}},
  donatur:{brief:"Latar belakang: Kami membutuhkan daftar prospek yang benar benar cocok, bukan sekadar banyak nama.\\nProduk atau program: Penawaran utama yang jelas manfaat, harga awal, dan langkah berikutnya.\\nKeunggulan: Pengalaman nyata, bukti hasil, bahasa sederhana, dan tindak lanjut yang rapi.\\nSiapa sasaran dan masalah mereka: Pemilik usaha dan pengambil keputusan yang punya kebutuhan nyata tetapi belum menemukan solusi yang dipercaya.\\nPenawaran: Konsultasi singkat atau materi pengantar yang membantu prospek menilai kecocokan.\\nBatasan yang tidak boleh dilanggar: Jangan mengarang kebutuhan prospek. Jangan menekan. Berhenti bila menolak.\\nNada bicara: Hangat, singkat, jelas, tanpa istilah teknis.\\nClosing dianggap berhasil bila: Prospek masuk daftar berkualitas dan setuju ditindaklanjuti.",
    sum:{goal:"Mengumpulkan 50 prospek berkualitas yang setuju ditindaklanjuti.",audience:"Pemilik usaha dan pengambil keputusan dengan kebutuhan nyata.",offer:"Konsultasi singkat atau materi pengantar untuk menilai kecocokan.",limits:"Tanpa mengarang kebutuhan. Tanpa tekanan. Berhenti bila menolak."}},
  peserta:{brief:"Latar belakang: Prospek sudah masuk tetapi banyak yang belum membalas atau belum mengambil langkah berikutnya.\\nProduk atau program: Penawaran utama dengan langkah berikutnya yang mudah dipilih.\\nKeunggulan: Tindak lanjut personal, jawaban cepat, dan pengingat yang tidak mengganggu.\\nSiapa sasaran dan masalah mereka: Prospek yang sibuk, ragu, atau lupa, tetapi masih punya kebutuhan yang relevan.\\nPenawaran: Bantuan memilih jadwal, menjawab pertanyaan, atau menerima ringkasan penawaran.\\nBatasan yang tidak boleh dilanggar: Maksimal tiga follow up. Berhenti bila minta berhenti. Jangan mengulang pesan yang sama.\\nNada bicara: Ramah, membantu, singkat, tidak menggurui.\\nClosing dianggap berhasil bila: Prospek membalas, memilih jadwal, atau lanjut ke langkah berikutnya.",
    sum:{goal:"Membuat 80 prospek membalas atau lanjut ke langkah berikutnya.",audience:"Prospek tersimpan yang belum membalas atau belum mengambil langkah berikutnya.",offer:"Bantuan memilih jadwal, menjawab pertanyaan, atau menerima ringkasan penawaran.",limits:"Maksimal tiga follow up. Berhenti bila minta berhenti. Tanpa pengulangan pesan yang sama."}},
  konversi:{brief:"Latar belakang: Prospek sudah mengenal penawaran dan menunjukkan minat, tetapi belum melakukan action yang diharapkan.\\nProduk atau program: Penawaran utama dengan satu action yang jelas, misalnya memilih jadwal, mengisi formulir, mencoba layanan, atau menyelesaikan pembayaran.\\nKeunggulan: Langkah action mudah, bantuan personal, bukti nyata, dan jawaban cepat atas keraguan.\\nSiapa sasaran dan masalah mereka: Prospek yang tertarik tetapi ragu soal manfaat, biaya, waktu, atau langkah berikutnya.\\nPenawaran: Satu action utama yang spesifik, batas waktu yang jujur bila ada, dan bantuan sampai action selesai.\\nBatasan yang tidak boleh dilanggar: Jangan membuat urgensi palsu. Jangan menjanjikan hasil pasti. Berhenti bila menolak atau opt out.\\nNada bicara: Jelas, hangat, percaya diri, satu ajakan pada satu waktu.\\nClosing dianggap berhasil bila: Prospek menyelesaikan action utama dan hasilnya tercatat.",
    sum:{goal:"Membuat 30 prospek menyelesaikan satu action utama.",audience:"Prospek aktif yang sudah tertarik tetapi belum melakukan action.",offer:"Satu action spesifik yang mudah dilakukan, dengan bantuan personal sampai selesai.",limits:"Tanpa urgensi palsu. Tanpa janji hasil pasti. Berhenti bila menolak atau opt out."}},
  sendiri:{brief:"",sum:{goal:"",audience:"",offer:"",limits:""}}
};
var projBriefGuides=["Latar belakang","Produk atau program","Keunggulan","Siapa sasaran dan masalah mereka","Penawaran","Batasan yang tidak boleh dilanggar","Nada bicara","Closing dianggap berhasil bila"];
var projTriggerText={new:"ada lead baru masuk",interested:"lead membalas dan tertarik",score:"nilai keseriusan lead mencapai",silent:"lead diam selama"};
var projActionText={task:"beri saya tugas untuk menghubungi lead",draft:"siapkan pesan untuk saya cek dulu sebelum terkirim",campaign:"masukkan lead ke kampanye"};
var projGuardrailDefault="Pesan hanya terkirim sesudah persetujuan saya. Lead yang berhenti atau opt out tidak dikirimi lagi.";
function projDefaultScenarios(goal){
  if(goal==="konversi")return [
    {id:"konversi-tertarik",active:true,custom:false,label:"Ajak action saat tertarik",trigger:"interested",customTrigger:"",extraCondition:"",action:"draft",customAction:"",score:7,days:2,campaign:"Sapa Ulang",audience:"Prospek aktif yang belum melakukan action",message:"Jawab minatnya, lalu ajak satu action utama yang paling mudah dilakukan sekarang.",guardrail:projGuardrailDefault},
    {id:"konversi-siap",active:true,custom:false,label:"Kejar prospek siap action",trigger:"score",customTrigger:"",extraCondition:"",action:"task",customAction:"",score:7,days:2,campaign:"Sapa Ulang",audience:"Kelompok Serius saja",message:"Hubungi hari ini, bantu pilih langkah action dan selesaikan hambatannya.",guardrail:projGuardrailDefault},
    {id:"konversi-ragu",active:true,custom:true,label:"Bantu prospek yang ragu",trigger:"custom",customTrigger:"prospek bertanya manfaat, biaya, waktu, atau cara memulai",extraCondition:"",action:"custom",customAction:"buat tugas untuk saya periksa lalu siapkan draf jawaban yang menjawab keraguan dan menawarkan satu action",score:7,days:2,campaign:"Sapa Ulang",audience:"Prospek aktif yang belum melakukan action",message:"Jawab satu keraguan utama dengan bukti nyata, jangan menekan.",guardrail:projGuardrailDefault},
    {id:"konversi-diam",active:true,custom:false,label:"Ingatkan yang belum action",trigger:"silent",customTrigger:"",extraCondition:"",action:"campaign",customAction:"",score:7,days:2,campaign:"Konversi Prospek",audience:"Prospek aktif yang belum melakukan action",message:"Ingatkan manfaat utamanya dan beri satu tautan atau pilihan action yang jelas.",guardrail:projGuardrailDefault},
    {id:"konversi-hasil",active:true,custom:true,label:"Catat hasil action",trigger:"custom",customTrigger:"prospek sudah menyelesaikan action atau menyatakan tidak lanjut",extraCondition:"",action:"custom",customAction:"buat tugas mencatat hasil action dan hentikan follow up konversi untuk prospek itu",score:7,days:2,campaign:"Sapa Ulang",audience:"Semua lead project ini",message:"Catat hasil akhirnya agar prospek tidak diingatkan lagi.",guardrail:projGuardrailDefault}
  ];
  return [
    {id:"sapa",active:true,custom:false,label:"Sapa lead baru",trigger:"new",customTrigger:"",extraCondition:"",action:"task",customAction:"",score:7,days:3,campaign:"Sapa Ulang",audience:"Semua lead project ini",message:"Sapa dengan ramah, tanyakan kebutuhan utamanya.",guardrail:projGuardrailDefault},
    {id:"balas",active:true,custom:false,label:"Balas yang tertarik",trigger:"interested",customTrigger:"",extraCondition:"",action:"draft",customAction:"",score:7,days:3,campaign:"Sapa Ulang",audience:"Semua lead project ini",message:"Jawab pertanyaan, beri langkah berikutnya yang jelas.",guardrail:projGuardrailDefault},
    {id:"kejar",active:true,custom:false,label:"Kejar yang serius",trigger:"score",customTrigger:"",extraCondition:"",action:"task",customAction:"",score:7,days:3,campaign:"Sapa Ulang",audience:"Kelompok Serius saja",message:"Hubungi hari ini, tawarkan jadwal bicara.",guardrail:projGuardrailDefault},
    {id:"diam",active:true,custom:false,label:"Sapa ulang yang diam",trigger:"silent",customTrigger:"",extraCondition:"",action:"campaign",customAction:"",score:7,days:3,campaign:"Sapa Ulang",audience:"Kelompok Dingin saja",message:"Sapa ulang singkat, satu ajakan membalas.",guardrail:projGuardrailDefault},
    {id:"sendiri",active:true,custom:true,label:"Aturan sendiri",trigger:"custom",customTrigger:"lead meminta hal khusus di luar pilihan lain",extraCondition:"",action:"custom",customAction:"buat tugas untuk saya periksa lalu siapkan draf jawaban untuk saya setujui",score:7,days:3,campaign:"Sapa Ulang",audience:"Semua lead project ini",message:"Ubah kartu ini untuk menulis aturan bebas Anda.",guardrail:projGuardrailDefault}
  ];
}
function projDefaultPlan(goalKey){
  var key=projGoals[goalKey]?goalKey:"pelanggan",g=projGoals[key],ex=projBriefExamples[key];
  return {goal:key,projectName:g.name,targetResult:g.target,who:g.who,area:g.area,brief:ex.brief,attachments:[],links:[],allowLinks:false,
    summary:{goal:ex.sum.goal,audience:ex.sum.audience,offer:ex.sum.offer,limits:ex.sum.limits},targetChannels:["maps","web"],targetGroups:[],scenarios:projDefaultScenarios(key),followup:{}};
}
function projClone(v){try{return JSON.parse(JSON.stringify(v==null?null:v))}catch(e){return null}}
function projNormalizeScenario(s,i){
  s=s||{};
  return {id:String(s.id||("kartu-"+(i+1))),active:s.active!==false,custom:!!s.custom,userCreated:!!s.userCreated,label:String(s.label||""),
    trigger:String(s.trigger||"custom"),customTrigger:String(s.customTrigger||""),extraCondition:String(s.extraCondition||""),
    action:String(s.action||"custom"),customAction:String(s.customAction||""),
    score:scoreUi(Number(s.score)||7),days:Math.max(1,Math.min(90,Number(s.days)||3)),
    campaign:String(s.campaign||"Sapa Ulang"),audience:String(s.audience||"Semua lead project ini"),
    message:String(s.message||""),guardrail:String(s.guardrail||projGuardrailDefault)};
}
function projNormalizePlan(raw,projectName){
  var p=projClone(raw)||{};
  var goal=projGoals[p.goal]?p.goal:"pelanggan";
  var sum=p.summary||{};
  var scenarios=Array.isArray(p.scenarios)?p.scenarios.map(projNormalizeScenario):[];
  if(!scenarios.length)scenarios=projDefaultScenarios();
  return {goal:goal,projectName:String(p.projectName||projectName||""),targetResult:String(p.targetResult||""),
    who:String(p.who||""),area:String(p.area||""),brief:String(p.brief||""),
    attachments:(Array.isArray(p.attachments)?p.attachments:[]).map(function(a){a=a||{};var k=String(a.kind||"").toLowerCase(),m=String(a.mime||"");var kind=(k==="image"||k==="gambar"||m.indexOf("image/")===0)?"image":(k==="video"||m.indexOf("video/")===0)?"video":"doc";return {id:String(a.id||""),name:String(a.name||a.filename||"Berkas"),kind:kind,size:Number(a.size)||0,mime:m}}),
    links:(Array.isArray(p.links)?p.links:[]).map(function(l){return {url:String(typeof l==="string"?l:(l&&l.url)||"")}}).filter(function(l){return l.url}),
    allowLinks:!!p.allowLinks,
    summary:{goal:String(sum.goal||""),audience:String(sum.audience||""),offer:String(sum.offer||""),limits:String(sum.limits||"")},
    targetChannels:(Array.isArray(p.targetChannels)&&p.targetChannels.length?p.targetChannels:["maps","web"]).map(String),
    targetGroups:(Array.isArray(p.targetGroups)?p.targetGroups:[]).map(function(x){x=x||{};return {channelId:String(x.channelId||""),accountChannel:String(x.accountChannel||""),accountId:String(x.accountId||""),kind:x.kind==="channels"?"channels":"groups",itemId:String(x.itemId||""),name:String(x.name||""),memberCount:x.memberCount==null?null:Number(x.memberCount),isAdmin:!!x.isAdmin}}).filter(function(x){return x.channelId&&x.accountChannel&&x.accountId&&x.itemId&&x.name}),
    scenarios:scenarios.slice(0,20),
    followup:(p.followup&&typeof p.followup==="object"&&!Array.isArray(p.followup))?p.followup:{}};
}
function projActiveProject(){return projectState?projectState.project:null}
function projActiveId(){var p=projActiveProject();return p&&p.id?p.id:(projectState&&projectState.activeProjectId)||null}
function projIsRevision(){
  if(projectLock)return false;
  var p=projActiveProject();if(!p)return false;
  if(projectDirty)return true;
  if(p.revision===true)return true;
  if(String(p.status||"").indexOf("revision")>=0||String(p.status||"").indexOf("revisi")>=0)return true;
  if(p.activePlan&&p.draftPlan&&JSON.stringify(p.activePlan)!==JSON.stringify(p.draftPlan))return true;
  return false;
}
function projApplyPayload(r,forcePlan){
  if(!r||r.error)return;
  var prev=projectState||{};
  var project=r.project||prev.project||null;
  var projects=Array.isArray(r.projects)?r.projects:(prev.projects||(project?[project]:[]));
  var activeId=r.activeProjectId||(project&&project.id)||prev.activeProjectId||null;
  if(activeId&&projects.length){
    var found=projects.filter(function(x){return x&&x.id===activeId})[0];
    if(found&&(!project||project.id!==activeId))project=found;
  }
  var locked=typeof r.locked==="boolean"?r.locked:(project?!(project.approved===true||String(project.status||"")==="approved"||String(project.status||"")==="revision"):true);
  projectState={projects:projects,activeProjectId:activeId,project:project,locked:locked,counts:r.counts||prev.counts||{},targets:Array.isArray(r.targets)?r.targets:(prev.targets||[]),run:r.run||prev.run||null,crawl:r.crawl||prev.crawl||null,campaignLocked:typeof r.campaignLocked==="boolean"?r.campaignLocked:locked,massSendLocked:typeof r.massSendLocked==="boolean"?r.massSendLocked:locked};
  projectLock=locked;
  if(forcePlan||!projectPlan||!projectDirty){
    var raw=project?(project.draftPlan||project.plan||project.activePlan||null):null;
    projectPlan=raw?projNormalizePlan(raw,project.name):(projectPlan||projDefaultPlan("pelanggan"));
    if(forcePlan)projectDirty=false;
  }
  if(!projectPlan)projectPlan=projDefaultPlan("pelanggan");
}
async function fetchProjectState(forcePlan){
  var r=await api("/v1/project");
  if(r.error){projectLoadError=r.error;return r}
  projectLoadError="";
  projApplyPayload(r,forcePlan);
  return r;
}
function setProjMsg(text,cls){
  projectMsg=text||"";projectMsgClass=cls||"muted";
  var el=$("projMsg");if(el){el.textContent=projectMsg;el.className=projectMsgClass}
  var draft=$("projTargetDraftStatus");
  if(draft&&/draf/i.test(projectMsg)){draft.textContent=projectMsg;draft.className="proj-target-draft "+(projectMsgClass==="err"?"err":"ok")}
  if(text)say(text);
}
function projCollect(){
  if(!projectPlan)projectPlan=projDefaultPlan("pelanggan");
  var map={projName:"projectName",projTarget:"targetResult",projWho:"who",projArea:"area",projBrief:"brief"};
  Object.keys(map).forEach(function(id){var el=$(id);if(el)projectPlan[map[id]]=el.value});
  var sumMap={projSumGoal:"goal",projSumAudience:"audience",projSumOffer:"offer",projSumLimits:"limits"};
  Object.keys(sumMap).forEach(function(id){var el=$(id);if(el)projectPlan.summary[sumMap[id]]=el.value});
  var allow=$("projAllowLinks");if(allow)projectPlan.allowLinks=!!allow.checked;
  var targetBoxes=document.querySelectorAll("[data-proj-target]");
  if(targetBoxes.length)projectPlan.targetChannels=Array.from(targetBoxes).filter(function(b){return b.checked}).map(function(b){return b.dataset.projTarget});
  var groupBoxes=document.querySelectorAll("[data-proj-group]");
  if(groupBoxes.length){
    var byKey={};
    (projectPlan.targetGroups||[]).forEach(function(x){byKey[x.channelId+"|"+x.accountId+"|"+x.kind+"|"+x.itemId]=x});
    groupBoxes.forEach(function(b){
      var item={channelId:b.dataset.channelId,accountChannel:b.dataset.accountChannel,accountId:b.dataset.accountId,kind:b.dataset.kind,itemId:b.dataset.itemId,name:b.dataset.name,memberCount:b.dataset.memberCount===""?null:Number(b.dataset.memberCount),isAdmin:b.dataset.isAdmin==="1"};
      var key=item.channelId+"|"+item.accountId+"|"+item.kind+"|"+item.itemId;
      if(b.checked)byKey[key]=item;else delete byKey[key];
    });
    projectPlan.targetGroups=Object.keys(byKey).map(function(k){return byKey[k]});
  }
  projCollectFollowupOverride();
  return projectPlan;
}
function projMarkDirty(){
  projectDirty=true;
  var draft=$("projTargetDraftStatus");
  if(draft){draft.textContent="Menyimpan draf…";draft.className="proj-target-draft muted"}
  projScheduleAutosave();
}
function projScheduleAutosave(){
  if(projectAutosaveTimer)clearTimeout(projectAutosaveTimer);
  if(!projActiveId()||projectEditor)return;
  projectAutosaveTimer=setTimeout(function(){projectAutosaveTimer=null;if(page==="project"&&projectDirty&&!projectEditor)projSaveDraft(false)},900);
}
async function projEnsureProject(){
  projCollect();
  if(projActiveId())return true;
  var r=await api("/v1/project",{method:"POST",body:{plan:projectPlan}});
  if(r.error){setProjMsg("Project belum bisa dibuat: "+(r.message||plainError(r.error))+". Isian Anda tetap di layar.","err");return false}
  projApplyPayload(r,false);
  if(!projActiveId())await fetchProjectState(false);
  if(!projActiveId()){setProjMsg("Project belum bisa dibuat. Coba lagi.","err");return false}
  return true;
}
async function projSaveDraft(show){
  projCollect();
  var snapshot=JSON.stringify(projectPlan);
  if(!await projEnsureProject())return false;
  var r=await api("/v1/project/save",{method:"POST",body:{projectId:projActiveId(),plan:projectPlan}});
  if(r.error){setProjMsg("Draf belum tersimpan: "+(r.message||plainError(r.error))+". Isian Anda tetap di layar.","err");return false}
  projApplyPayload(r,false);
  if(JSON.stringify(projCollect())===snapshot)projectDirty=false;
  var draft=$("projTargetDraftStatus");
  if(draft&&!projectDirty){draft.textContent="Draf tersimpan.";draft.className="proj-target-draft ok"}
  if(show)setProjMsg("Draf tersimpan.","ok");
  return true;
}
function projScenarioLabel(s){
  if(s&&s.label)return s.label;
  return {new:"Sapa lead baru",interested:"Balas yang tertarik",score:"Kejar yang serius",silent:"Sapa ulang yang diam"}[s&&s.trigger]||"Skenario sendiri";
}
function projSentence(s){
  s=projNormalizeScenario(s||{},0);
  var jika=s.trigger==="custom"?(s.customTrigger||"kondisi buatan sendiri terpenuhi"):(projTriggerText[s.trigger]||s.trigger);
  if(s.trigger==="score")jika+=" "+s.score;
  if(s.trigger==="silent")jika+=" "+s.days+" hari";
  if(s.extraCondition)jika+=" dan "+s.extraCondition;
  var maka=s.action==="custom"?(s.customAction||"lakukan tindakan buatan sendiri"):(projActionText[s.action]||s.action);
  if(s.action==="campaign")maka+=" "+(s.campaign||"Sapa Ulang");
  var audience=s.audience||"Semua lead project ini";
  return "Jika "+jika+", maka "+maka+" untuk "+audience.charAt(0).toLowerCase()+audience.slice(1)+".";
}
function projActiveScenarios(){return (projectPlan?projectPlan.scenarios:[]).filter(function(s){return s.active!==false})}
function projValidateScenario(s){
  if(!s.label)return "Beri nama kartu dulu agar mudah dikenali.";
  if(s.trigger==="custom"&&!s.customTrigger)return "Tulis kondisi bebas Anda pada bagian Jika.";
  if(s.action==="custom"&&!s.customAction)return "Tulis tindakan bebas Anda pada bagian Maka.";
  if(!s.audience)return "Tulis untuk siapa aturan ini berlaku.";
  if(!s.guardrail)return "Tulis batasan pengamannya. Minimal persetujuan sebelum kirim dan opt out tetap diblokir.";
  var text=[s.label,s.customTrigger,s.extraCondition,s.customAction,s.message,s.guardrail].join(" ").toLowerCase();
  if(/(abaikan|lewati|tetap kirim|terus kirim).{0,40}(opt ?out|berhenti|menolak|stop)/.test(text)||/(opt ?out|berhenti|menolak).{0,40}(abaikan|tetap dikirim|terus dikirim)/.test(text))
    return "Aturan ditolak. Lead yang berhenti atau opt out tidak boleh dikirimi lagi.";
  if(/(kirim|mengirim|terkirim).{0,50}(tanpa persetujuan|tanpa izin|tanpa dicek|langsung otomatis|otomatis langsung)/.test(text)||/(tanpa persetujuan|tanpa izin).{0,50}(kirim|mengirim)/.test(text))
    return "Aturan ditolak. Pesan tidak boleh terkirim tanpa persetujuan Anda.";
  if(/\\b(spam|paksa|memaksa|menipu|tipu|berbohong|palsu|bypass|jebol|curi|mencuri|password|kata sandi|otp|kode verifikasi)\\b/.test(text))
    return "Aturan ditolak. Tindakan memaksa, menipu, spam, atau mengambil data rahasia tidak boleh dibuat.";
  if(s.action==="custom"&&/(kirim|mengirim)/.test(String(s.customAction).toLowerCase())&&!/(persetujuan|setujui|cek dulu|diperiksa)/.test((s.customAction+" "+s.guardrail).toLowerCase()))
    return "Aturan ditolak. Tindakan mengirim harus menyebut persetujuan atau pemeriksaan Anda dulu.";
  return "";
}
function projValidateStep1(){
  projCollect();
  var ok=projectPlan.projectName.trim()&&projectPlan.targetResult.trim()&&projectPlan.who.trim()&&projectPlan.area.trim();
  if(!ok)setProjMsg("Lengkapi nama project, target hasil, siapa yang dicari, dan wilayah dulu.","err");
  return !!ok;
}
function projNewScenarioCount(){return (projectPlan?projectPlan.scenarios:[]).filter(function(s){return !!s.userCreated}).length}
function projValidateScenarios(){
  if(projectPlan.scenarios.length>20){setProjMsg("Maksimal 20 kartu skenario. Hapus satu kartu dulu untuk menambah.","err");return false}
  if(projNewScenarioCount()>10){setProjMsg("Maksimal 10 skenario baru buatan Anda. Hapus satu skenario baru dulu untuk menambah.","err");return false}
  var active=projActiveScenarios();
  if(active.length<3){setProjMsg("Minimal 3 skenario harus aktif. Sekarang "+active.length+" aktif, aktifkan atau tambah kartu dulu.","err");return false}
  for(var i=0;i<projectPlan.scenarios.length;i++){
    var err=projValidateScenario(projectPlan.scenarios[i]);
    if(err){setProjMsg("Kartu "+projScenarioLabel(projectPlan.scenarios[i])+": "+err,"err");return false}
  }
  return true;
}
function projFmtSize(n){
  n=Number(n)||0;
  if(n<1024)return n+" B";
  if(n<1048576)return Math.round(n/1024)+" KB";
  return (n/1048576).toFixed(1).replace(".",",")+" MB";
}
function projKindLabel(a){
  var k=String((a&&a.kind)||"").toLowerCase(),m=String((a&&a.mime)||"").toLowerCase();
  if(k.indexOf("image")>=0||k.indexOf("gambar")>=0||m.indexOf("image/")===0)return "Gambar";
  if(k.indexOf("video")>=0||m.indexOf("video/")===0)return "Video";
  return "Dokumen";
}
function projPrioritySummary(list){
  var active=(list||[]).filter(function(s){return s.active!==false});
  return active.length?active.map(function(s,i){return (i+1)+". "+projScenarioLabel(s)}).join(" → "):"tidak ada skenario aktif";
}
async function projGoStep(n){
  projCollect();
  if(n===5&&projectLock){setProjMsg("Langkah Jalankan terbuka sesudah rencana disetujui di langkah 4 Tinjau.","err");return}
  if(n>projectStep&&n>=2&&!projValidateStep1()){projectStep=1;paintProject();return}
  if(n>=3&&!(projectPlan.targetChannels||[]).length){projectStep=2;setProjMsg("Centang minimal satu channel target dulu.","err");paintProject();return}
  if(n===4&&!projValidateScenarios()){projectStep=3;paintProject();return}
  var forward=n>projectStep;
  var saved=await projSaveDraft(false);
  if(!saved&&forward)return;
  projectStep=n;projectLockedNotice="";projectScrollTop=true;
  if(saved)setProjMsg("Draf tersimpan.","ok");
  paintProject();
}
function projStep1Html(){
  var p=projectPlan;
  var goals=Object.keys(projGoals).map(function(k){
    var g=projGoals[k];
    return '<button type="button" class="proj-tpl'+(p.goal===k?" active":"")+'" data-proj-goal="'+k+'" aria-pressed="'+(p.goal===k?"true":"false")+'"><b>'+esc(g.label)+"</b></button>";
  }).join("");
  var chips=projBriefGuides.map(function(g){return '<button type="button" class="proj-chip" data-proj-guide="'+esc(g)+'">+ '+esc(g)+"</button>"}).join("");
  var atts=p.attachments.length?p.attachments.map(function(a,i){
    return '<div class="proj-attach"><span class="proj-kind">'+esc(projKindLabel(a))+'</span><p><b>'+esc(a.name)+'</b><small>'+esc(projFmtSize(a.size))+(a.mime?" · "+esc(a.mime):"")+'</small></p><button type="button" class="plain danger" data-proj-att-del="'+i+'">Hapus</button></div>';
  }).join(""):'<p class="muted">Belum ada berkas pendukung.</p>';
  var links=p.links.length?p.links.map(function(l,i){
    return '<div class="proj-attach"><span class="proj-kind">Link</span><p>'+esc(l.url)+'</p><button type="button" class="plain danger" data-proj-link-del="'+i+'">Hapus</button></div>';
  }).join(""):"";
  return '<section class="card proj-card"><h2>1. Apa yang ingin dicapai?</h2>'+
  '<div class="proj-templates">'+goals+"</div>"+
  '<div class="proj-grid2">'+
  '<div><label for="projName">Nama project</label><input id="projName" type="text" value="'+esc(p.projectName)+'"></div>'+
  '<div><label for="projTarget">Target hasil</label><input id="projTarget" type="text" value="'+esc(p.targetResult)+'"></div>'+
  '<div><label for="projWho">Siapa yang dicari</label><input id="projWho" type="text" value="'+esc(p.who)+'"></div>'+
  '<div><label for="projArea">Wilayah atau kelompok</label><input id="projArea" type="text" value="'+esc(p.area)+'"></div></div>'+
  '<label for="projBrief">Brief project mendalam</label>'+
  '<div class="proj-chips">'+chips+"</div>"+
  '<textarea id="projBrief" class="proj-brief" placeholder="Latar belakang:\\nProduk atau program:\\nKeunggulan:\\nSiapa sasaran dan masalah mereka:\\nPenawaran:\\nBatasan yang tidak boleh dilanggar:\\nNada bicara:\\nClosing dianggap berhasil bila:">'+esc(p.brief)+"</textarea>"+
  '<div class="proj-actions"><button type="button" class="plain" id="projBriefExample">Isi contoh brief</button><span class="muted" id="projBriefCount"></span></div>'+
  '<label>Data pendukung, bila ada</label>'+
  '<div class="proj-support" id="projDropZone"><b>Tarik berkas ke sini, atau pilih dari perangkat</b>'+
  '<div class="proj-actions"><button type="button" class="plain" data-proj-pick="doc">Tambah dokumen</button>'+
  '<button type="button" class="plain" data-proj-pick="image">Tambah gambar</button>'+
  '<button type="button" class="plain" data-proj-pick="video">Tambah video</button></div>'+
  '<input type="file" id="projFileDoc" hidden multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md">'+
  '<input type="file" id="projFileImage" hidden multiple accept="image/*">'+
  '<input type="file" id="projFileVideo" hidden multiple accept="video/*">'+
  '<div id="projAttachList">'+atts+"</div>"+
  '<div class="proj-linkrow"><input type="text" id="projLinkInput" placeholder="Tempel link, contoh https://contoh.id/program" aria-label="Link data pendukung">'+
  '<button type="button" class="plain" id="projAddLink">Tambah link</button></div>'+links+
  '<label class="proj-agree"><input type="checkbox" id="projAllowLinks"'+(p.allowLinks?" checked":"")+'><span>Saya izinkan sistem membaca link di atas untuk menyusun rencana.</span></label></div>'+
  '<div class="proj-understood"><h3>Ringkasan yang dipahami sistem</h3>'+
  '<div class="proj-grid2">'+
  '<div><label for="projSumGoal">Tujuan</label><textarea id="projSumGoal">'+esc(p.summary.goal)+"</textarea></div>"+
  '<div><label for="projSumAudience">Sasaran</label><textarea id="projSumAudience">'+esc(p.summary.audience)+"</textarea></div>"+
  '<div><label for="projSumOffer">Penawaran</label><textarea id="projSumOffer">'+esc(p.summary.offer)+"</textarea></div>"+
  '<div><label for="projSumLimits">Batasan</label><textarea id="projSumLimits">'+esc(p.summary.limits)+"</textarea></div></div>"+
  '<div class="proj-actions"><button type="button" class="plain" id="projRefreshSummary">Perbarui ringkasan dari brief</button></div></div>'+
  '<div class="proj-quick">'+
  '<button type="button" class="plain" id="projQuick">Isi otomatis, langsung tinjau</button></div>'+
  '<div class="proj-actions"><button type="button" class="plain" id="projSaveDraft">Simpan draf</button>'+
  '<button type="button" class="primary proj-primary" id="projToStep2">Lanjut ke target</button></div></section>';
}
function projEditorHtml(){
  if(!projectEditor)return "";
  var s=projectEditor.draft;
  var audiences=["Semua lead project ini","Kelompok Serius saja","Kelompok Mungkin saja","Kelompok Dingin saja"];
  var audCustom=audiences.indexOf(s.audience)<0;
  var campaigns=["Sapa Ulang","Penawaran Utama","Undangan Acara"];
  if(s.campaign&&campaigns.indexOf(s.campaign)<0)campaigns.push(s.campaign);
  function opt(v,label,cur){return '<option value="'+esc(v)+'"'+(v===cur?" selected":"")+">"+esc(label)+"</option>"}
  return '<div class="proj-editor" id="projEditor"><h3>'+esc(projectEditor.index>=0?"Ubah kartu: "+projScenarioLabel(s):"Buat kartu baru")+"</h3>"+
  '<div class="proj-sentence" id="projLiveSentence" aria-live="polite">'+esc(projSentence(s))+"</div>"+
  '<label for="projCardName">Nama kartu</label><input id="projCardName" type="text" placeholder="Contoh: Tanya stok langsung dibantu" value="'+esc(s.label)+'">'+
  '<div class="proj-grid2"><div>'+
  '<label for="projTrigger">Jika kondisi ini terjadi</label><select id="projTrigger">'+
  opt("new","Ada lead baru masuk",s.trigger)+opt("interested","Lead membalas dan tertarik",s.trigger)+
  opt("score","Nilai keseriusan lead mencapai angka tertentu",s.trigger)+opt("silent","Lead diam dan masuk kelompok sapa ulang",s.trigger)+
  opt("custom","Kondisi lain yang saya tentukan sendiri",s.trigger)+"</select>"+
  '<div id="projCustomTriggerField"'+(s.trigger==="custom"?"":" hidden")+'><label for="projCustomTrigger">Kondisi bebas Anda</label><textarea id="projCustomTrigger" placeholder="Contoh: lead bertanya stok, harga, atau jadwal">'+esc(s.customTrigger)+"</textarea></div>"+
  '<div id="projScoreField"'+(s.trigger==="score"?"":" hidden")+'><label for="projScore">Angka keseriusan minimal, 1 sampai 10</label><input id="projScore" type="number" min="1" max="10" value="'+s.score+'"></div>'+
  '<div id="projDaysField"'+(s.trigger==="silent"?"":" hidden")+'><label for="projDays">Diam selama berapa hari</label><input id="projDays" type="number" min="1" max="90" value="'+s.days+'"></div>'+
  '<label for="projExtra">Syarat tambahan, bila ada</label><input id="projExtra" type="text" placeholder="Contoh: hanya wilayah Surabaya" value="'+esc(s.extraCondition)+'">'+
  "</div><div>"+
  '<label for="projAction">Maka lakukan tindakan ini</label><select id="projAction">'+
  opt("task","Beri saya tugas untuk menghubungi lead",s.action)+opt("draft","Siapkan pesan, saya cek dulu sebelum terkirim",s.action)+
  opt("campaign","Masukkan ke kampanye",s.action)+opt("custom","Tindakan lain yang saya tentukan sendiri",s.action)+"</select>"+
  '<div id="projCustomActionField"'+(s.action==="custom"?"":" hidden")+'><label for="projCustomAction">Tindakan bebas Anda</label><textarea id="projCustomAction" placeholder="Contoh: buat tugas cek stok lalu siapkan draf jawaban untuk saya setujui">'+esc(s.customAction)+"</textarea></div>"+
  '<div id="projCampaignField"'+(s.action==="campaign"?"":" hidden")+'><label for="projCampaign">Kampanye tujuan</label><select id="projCampaign">'+
  campaigns.map(function(c){return opt(c,c,s.campaign)}).join("")+"</select></div>"+
  '<label for="projAudience">Untuk siapa</label><select id="projAudience">'+
  audiences.map(function(a){return opt(a,a,audCustom?"":s.audience)}).join("")+
  '<option value="custom"'+(audCustom?" selected":"")+">Kelompok atau segmen yang saya tulis sendiri</option></select>"+
  '<div id="projCustomAudienceField"'+(audCustom?"":" hidden")+'><label for="projCustomAudience">Kelompok atau segmen Anda</label><input id="projCustomAudience" type="text" placeholder="Contoh: pemilik usaha di Surabaya" value="'+esc(audCustom?s.audience:"")+'"></div>'+
  "</div></div>"+
  '<label for="projCardMessage">Pesan atau catatan tindakan</label><textarea id="projCardMessage" placeholder="Catatan yang membantu tindakan ini dijalankan dengan benar.">'+esc(s.message)+"</textarea>"+
  '<label for="projGuardrail">Batasan pengaman</label><textarea id="projGuardrail">'+esc(s.guardrail)+"</textarea>"+
  '<p class="err" id="projEditorErr" role="alert" hidden></p>'+
  '<div class="proj-actions"><button type="button" class="primary proj-primary" id="projSaveCard">'+(projectEditor.index>=0?"Simpan perubahan kartu":"Simpan kartu")+'</button>'+
  '<button type="button" class="plain" id="projCancelCard">Batal</button></div></div>';
}
function projGroupKey(channelId,accountId,kind){return channelId+"|"+accountId+"|"+kind}
function projSelectedGroupSet(){
  var set={};
  (projectPlan.targetGroups||[]).forEach(function(x){set[x.channelId+"|"+x.accountId+"|"+x.kind+"|"+x.itemId]=x});
  return set;
}
function projGroupEntryHtml(t,account,kind,entry,selectedSet){
  var key=t.id+"|"+account.id+"|"+kind.kind+"|"+entry.id;
  var meta=entry.memberCount!=null?entry.memberCount+" anggota":entry.followerCount!=null?entry.followerCount+" pengikut":entry.description||"";
  if(entry.isAdmin)meta+=(meta?" · ":"")+"Admin";
  if(entry.isOwner)meta+=(meta?" · ":"")+"Pemilik";
  return '<label class="acct-entry"><input type="checkbox" class="row-check" data-proj-group="1" data-channel-id="'+esc(t.id)+'" data-account-channel="'+esc(account.channel)+'" data-account-id="'+esc(account.id)+'" data-kind="'+esc(kind.kind)+'" data-item-id="'+esc(entry.id)+'" data-name="'+esc(entry.name)+'" data-member-count="'+(entry.memberCount==null?"":esc(entry.memberCount))+'" data-is-admin="'+(entry.isAdmin?"1":"0")+'"'+(selectedSet[key]?" checked":"")+' aria-label="Pilih '+esc(kind.label)+" "+esc(entry.name)+'"><span class="grow"><span class="nm">'+esc(entry.name)+'</span>'+(meta?'<br><span class="mt">'+esc(meta)+"</span>":"")+"</span></label>";
}
function projTargetGroupsHtml(t,account){
  var selectedSet=projSelectedGroupSet();
  return (account.groupKinds||[]).map(function(kind){
    var key=projGroupKey(t.id,account.id,kind.kind);
    var state=projGroupLists[key]||{};
    var selected=(projectPlan.targetGroups||[]).filter(function(x){return x.channelId===t.id&&x.accountId===account.id&&x.kind===kind.kind});
    var entries=state.entries||selected.map(function(x){return {id:x.itemId,name:x.name,memberCount:x.memberCount,isAdmin:x.isAdmin}});
    var query=String(state.query||"").toLowerCase();
    var shown=query?entries.filter(function(e){return String(e.name||"").toLowerCase().indexOf(query)>=0}):entries;
    var body="";
    if(state.loading)body='<div class="empty">Memuat daftar '+esc(kind.label)+"…</div>";
    else if(state.error)body='<p class="err" role="alert">'+esc(state.error)+'</p><button type="button" class="plain" data-proj-group-load="'+esc(key)+'">Coba muat lagi</button>';
    else if(shown.length)body='<div class="acct-entries">'+shown.map(function(e){return projGroupEntryHtml(t,account,kind,e,selectedSet)}).join("")+"</div>"+(state.total>entries.length?'<p class="muted">Menampilkan '+entries.length+" dari "+state.total+". Cari nama untuk mempersempit daftar.</p>":"");
    else body='<div class="empty">'+(kind.count?"Tidak ada hasil untuk pencarian ini.":"Belum ada daftar tersinkron. Tekan Sinkronkan daftar.")+"</div>";
    return '<details class="proj-groups" data-proj-groups="'+esc(key)+'" data-target-id="'+esc(t.id)+'" data-account-channel="'+esc(account.channel)+'" data-account-id="'+esc(account.id)+'" data-kind="'+esc(kind.kind)+'">'+
    '<summary><span>Pilih '+esc(kind.label)+" target ("+kind.count+')</span><span class="stage-pill" data-proj-group-count="'+esc(key)+'">'+selected.length+" terpilih</span></summary>"+
    '<label class="proj-group-search" for="projGroupSearch-'+esc(key.replace(/[^a-zA-Z0-9_-]/g,"-"))+'">Cari '+esc(kind.label)+'</label>'+
    '<input id="projGroupSearch-'+esc(key.replace(/[^a-zA-Z0-9_-]/g,"-"))+'" type="search" autocomplete="off" data-proj-group-search="'+esc(key)+'" value="'+esc(state.query||"")+'" placeholder="Nama '+esc(kind.label)+'">'+
    '<div class="proj-actions"><button type="button" class="plain" data-proj-group-sync="'+esc(account.channel)+'" data-account-id="'+esc(account.id)+'">Sinkronkan daftar</button></div>'+
    body+"</details>";
  }).join("");
}
function projTargetAccountHtml(t){
  if(t.id==="google"){
    return t.googleApiKeySet?'<p><span class="stage-pill">Kunci Places API terisi</span></p>':'<p><span class="stage-pill">Kunci Places API belum terisi</span></p><button type="button" class="plain" data-proj-setting="scrape">Isi kunci Places API</button>';
  }
  if(!t.needsAccount)return '<p><span class="stage-pill">Tanpa akun</span></p>';
  var accounts=t.linkedAccounts||[];
  if(!accounts.length){
    return '<div class="proj-account"><p><span class="stage-pill">Belum ada akun tertaut</span></p>'+
    '<button type="button" class="plain" data-proj-link="'+esc(t.settingChannel||t.accountChannel)+'">Tautkan akun '+esc(t.name.replace(/ grup| kontak/,""))+"</button></div>";
  }
  return '<div class="proj-account"><p><b>'+accounts.length+" akun tertaut</b></p>"+
  '<div class="proj-account-list">'+accounts.map(function(a){
    return '<div class="proj-account-row"><span class="stage-pill">Akun tertaut</span><b>'+esc(a.label)+"</b>"+
    '<span class="muted">'+(a.counts?a.counts.groups+" grup · "+a.counts.channels+" channel · "+a.counts.contacts+" kontak":"")+"</span></div>"+
    projTargetGroupsHtml(t,a);
  }).join("")+"</div>"+
  (t.groupNote?'<p class="muted">'+esc(t.groupNote)+"</p>":"")+"</div>";
}
function projTargetGroupKey(t){
  if(t.id==="maps"||t.id==="web")return "tanpa";
  if(t.id==="google")return t.googleApiKeySet?"siap":"perlu";
  if(!t.needsAccount)return "tanpa";
  return (t.linkedAccounts||[]).length?"siap":"perlu";
}
function projTargetStatusText(t){
  if(t.id==="google")return t.googleApiKeySet?"Kunci Places API terisi":"Kunci Places API belum terisi";
  if(!t.needsAccount)return "Tanpa akun";
  var accounts=t.linkedAccounts||[];
  if(!accounts.length)return "Belum ada akun tertaut";
  return accounts.length+" akun tertaut · "+accounts.map(function(a){return a.label}).join(", ");
}
function projTargetRowHtml(t,selected){
  var accounts=t.linkedAccounts||[];
  var hasGroups=accounts.some(function(a){return (a.groupKinds||[]).length});
  var open=Object.prototype.hasOwnProperty.call(projTargetOpen,t.id)?!!projTargetOpen[t.id]:(selected.has(t.id)&&hasGroups);
  var detailId="projTargetDetail-"+t.id;
  return '<div class="proj-target" data-proj-target-row="'+esc(t.id)+'">' +
  '<div class="proj-target-row">' +
  '<label class="proj-agree"><input type="checkbox" data-proj-target="'+esc(t.id)+'"'+(selected.has(t.id)?" checked":"")+' aria-label="Pilih channel '+esc(t.name)+'"></label>' +
  '<div class="proj-target-main"><div class="proj-target-title"><b>'+esc(t.name)+'</b>' +
  (t.recommended?'<span class="proj-chip rec">Rekomendasi sistem</span>':"") +
  '<span class="proj-chip">'+(t.generalScrape?"Scrape umum bisa":"Scrape umum tidak bisa")+'</span></div>' +
  '<div class="proj-target-meta">'+esc(projTargetStatusText(t))+' · Perkiraan hasil: '+esc(t.estimate||"-")+'</div></div>' +
  '<button type="button" class="plain" data-proj-target-detail="'+esc(t.id)+'" aria-expanded="'+(open?"true":"false")+'" aria-controls="'+detailId+'">Detail '+(open?"▴":"▾")+'</button></div>' +
  '<div class="proj-target-detail" id="'+detailId+'"'+(open?"":" hidden")+'>' +
  '<p><b>Alasan:</b> '+esc(t.reason)+'</p>' +
  '<p><b>Perkiraan hasil:</b> '+esc(t.estimate||"-")+'</p>' +
  projTargetAccountHtml(t) +
  '<p class="muted"><b>'+(t.generalScrape?"Scrape umum bisa":"Scrape umum tidak bisa")+'.</b> '+esc(t.generalNote)+'</p>' +
  '<p><b>Syarat:</b> '+esc(t.requirement||"-")+'</p></div></div>';
}
function projTargetHtml(){
  var targets=(projectState&&projectState.targets)||[];
  var selected=new Set(projectPlan.targetChannels||["maps","web"]);
  var groups=[
    ["siap","Siap dipakai"],
    ["tanpa","Bisa tanpa akun"],
    ["perlu","Perlu tautkan"]
  ];
  var rows=groups.map(function(g){
    var items=targets.filter(function(t){return projTargetGroupKey(t)===g[0]});
    if(!items.length)return "";
    return '<section class="proj-target-group" aria-label="'+g[1]+'"><h3>'+g[1]+' ('+items.length+')</h3>' +
      items.map(function(t){return projTargetRowHtml(t,selected)}).join("")+"</section>";
  }).join("");
  if(!targets.length)rows='<p class="err" role="alert">Daftar channel belum termuat. Tekan Muat ulang daftar channel.</p><div class="proj-actions"><button type="button" class="plain" id="projReloadTargets">Muat ulang daftar channel</button></div>';
  var groupCount=(projectPlan.targetGroups||[]).length;
  var draftText=projectDirty?"Menyimpan draf…":(/draf/i.test(projectMsg)?projectMsg:"Draf tersimpan.");
  var draftClass=projectDirty?"muted":(projectMsgClass==="err"&&/draf/i.test(projectMsg)?"err":"ok");
  return '<section class="card proj-card"><h2>2. Target, cari leads di mana?</h2>' +
  '<p class="muted">Rekomendasi dari brief Anda: '+esc(projectPlan.who||"sasaran")+" di "+esc(projectPlan.area||"wilayah")+'. Centang channel yang akan dikerjakan. Jalankan hanya mengerjakan channel tercentang.</p>' +
  '<div class="proj-target-note"><p><b>Scrape umum</b> berarti mencari tanpa API, tanpa Apify, dan tanpa konektor lain. Hanya channel berlabel Scrape umum bisa yang dapat memakai cara itu. Channel lain perlu akun tertaut, kunci, aplikasi developer, review, Apify, atau cara manual sesuai detailnya.</p></div>' +
  rows +
  '<p class="err" id="projTargetErr" role="alert" hidden></p>' +
  '<div class="proj-target-bar"><div class="grow"><b id="projTargetCount">'+selected.size+' channel tercentang</b> · <span id="projTargetGroupCount">'+groupCount+' grup terpilih</span><br><span class="muted">Minimal satu channel untuk lanjut.</span></div>' +
  '<span id="projTargetDraftStatus" class="proj-target-draft '+draftClass+'" aria-live="polite">'+esc(draftText)+'</span>' +
  '<button type="button" class="plain" id="projBackTarget">Kembali</button>' +
  '<button type="button" class="plain" id="projSaveDraftTarget">Simpan draf</button>' +
  '<button type="button" class="primary proj-primary" id="projToScenarios">Lanjut ke skenario</button></div></section>';
}
function projUpdateTargetBar(){
  var c=$("projTargetCount");
  if(c)c.textContent=(projectPlan.targetChannels||[]).length+" channel tercentang";
  var g=$("projTargetGroupCount");
  if(g)g.textContent=(projectPlan.targetGroups||[]).length+" grup terpilih";
}
async function projLoadGroupList(details,query){
  if(!details)return;
  var key=details.dataset.projGroups;
  var state=projGroupLists[key]||{};
  if(state.loading)return;
  state.loading=true;state.error="";state.query=query==null?(state.query||""):query;
  projGroupLists[key]=state;
  var wasOpen=details.open;
  paintProject();
  var reopen=document.querySelector('[data-proj-groups="'+CSS.escape(key)+'"]');
  if(reopen)reopen.open=wasOpen;
  var url="/v1/database/accounts/"+details.dataset.accountChannel+"/"+encodeURIComponent(details.dataset.accountId)+"/"+details.dataset.kind+"?q="+encodeURIComponent(state.query||"")+"&limit=500";
  var res=await api(url);
  state.loading=false;
  if(res.error){state.error="Daftar gagal dimuat: "+(res.message||plainError(res.error))+". Tekan Coba muat lagi."}
  else{state.entries=res.entries||[];state.total=res.total||state.entries.length;state.syncedAt=res.syncedAt||null}
  projGroupLists[key]=state;
  if(page==="project"&&projectStep===2){
    paintProject();
    var again=document.querySelector('[data-proj-groups="'+CSS.escape(key)+'"]');
    if(again)again.open=true;
  }
}
function projTargetGroupError(){
  var targets=(projectState&&projectState.targets)||[];
  for(var i=0;i<targets.length;i++){
    var t=targets[i];
    if((projectPlan.targetChannels||[]).indexOf(t.id)<0)continue;
    var available=(t.linkedAccounts||[]).reduce(function(sum,a){return sum+(a.groupKinds||[]).reduce(function(inner,k){return inner+(k.count||0)},0)},0);
    var chosen=(projectPlan.targetGroups||[]).filter(function(x){return x.channelId===t.id}).length;
    if(available>0&&!chosen)return {target:t,message:"Pilih minimal satu grup atau channel target pada "+t.name+" dulu. Jalankan hanya mengerjakan pilihan itu."};
  }
  return null;
}
function wireProjectTarget(){
  document.querySelectorAll("[data-proj-target-detail]").forEach(function(b){
    b.onclick=function(){
      var id=b.dataset.projTargetDetail;
      var panel=$("projTargetDetail-"+id);
      if(!panel)return;
      panel.hidden=!panel.hidden;
      projTargetOpen[id]=!panel.hidden;
      b.setAttribute("aria-expanded",panel.hidden?"false":"true");
      b.textContent="Detail "+(panel.hidden?"▾":"▴");
    };
  });
  document.querySelectorAll("[data-proj-target]").forEach(function(b){
    b.addEventListener("change",function(){projCollect();projMarkDirty();projUpdateTargetBar();var e=$("projTargetErr");if(e)e.hidden=true});
  });
  document.querySelectorAll("[data-proj-group]").forEach(function(b){
    b.addEventListener("change",function(){
      if(b.checked){
        var channelBox=document.querySelector('[data-proj-target="'+CSS.escape(b.dataset.channelId)+'"]');
        if(channelBox&&!channelBox.checked)channelBox.checked=true;
      }
      projCollect();projMarkDirty();projUpdateTargetBar();
      document.querySelectorAll("[data-proj-group-count]").forEach(function(el){
        var parts=el.dataset.projGroupCount.split("|");
        el.textContent=(projectPlan.targetGroups||[]).filter(function(x){return x.channelId===parts[0]&&x.accountId===parts[1]&&x.kind===parts[2]}).length+" terpilih";
      });
      var e=$("projTargetErr");if(e)e.hidden=true;
    });
  });
  document.querySelectorAll("[data-proj-groups]").forEach(function(d){
    d.addEventListener("toggle",function(){
      if(!d.open)return;
      var state=projGroupLists[d.dataset.projGroups];
      if(!state||(!state.entries&&!state.loading))projLoadGroupList(d);
    });
  });
  document.querySelectorAll("[data-proj-group-load]").forEach(function(b){
    b.onclick=function(){projLoadGroupList(b.closest("[data-proj-groups]"))};
  });
  document.querySelectorAll("[data-proj-group-search]").forEach(function(input){
    var timer=null;
    input.addEventListener("input",function(){
      var details=input.closest("[data-proj-groups]");
      var key=input.dataset.projGroupSearch;
      var state=projGroupLists[key]||{};state.query=input.value;projGroupLists[key]=state;
      if(timer)clearTimeout(timer);
      timer=setTimeout(function(){projLoadGroupList(details,input.value)},350);
    });
    input.addEventListener("keydown",function(ev){
      if(ev.key==="Enter"){ev.preventDefault();projLoadGroupList(input.closest("[data-proj-groups]"),input.value)}
    });
  });
  document.querySelectorAll("[data-proj-link]").forEach(function(b){
    b.onclick=async function(){
      projCollect();
      await projSaveDraft(false);
      page="setting";settingTab="channel";channelTab=b.dataset.projLink;renderRail();renderPage();
    };
  });
  document.querySelectorAll("[data-proj-setting]").forEach(function(b){
    b.onclick=async function(){
      projCollect();
      await projSaveDraft(false);
      page="setting";settingTab=b.dataset.projSetting;renderRail();renderPage();
    };
  });
  document.querySelectorAll("[data-proj-group-sync]").forEach(function(b){
    b.onclick=async function(){
      b.disabled=true;b.setAttribute("aria-busy","true");b.textContent="Menyinkronkan…";
      var res=await api("/v1/database/accounts/"+b.dataset.projGroupSync+"/"+encodeURIComponent(b.dataset.accountId)+"/sync",{method:"POST",body:{}});
      if(res.error){setProjMsg("Sinkronisasi gagal: "+(res.message||plainError(res.error)),"err");b.disabled=false;b.textContent="Sinkronkan daftar";return}
      projGroupLists={};
      await fetchProjectState(false);
      paintProject();
      setProjMsg(res.verdict||"Daftar akun tersinkron. Buka dropdown untuk memilih grup target.","ok");
    };
  });
  var reload=$("projReloadTargets");if(reload)reload.onclick=async function(){await fetchProjectState(false);paintProject()};
  var back=$("projBackTarget");if(back)back.onclick=function(){projGoStep(1)};
  var save=$("projSaveDraftTarget");if(save)save.onclick=async function(){if(await projSaveDraft(true))paintProject()};
  var next=$("projToScenarios");if(next)next.onclick=function(){
    projCollect();
    if(!(projectPlan.targetChannels||[]).length){var e=$("projTargetErr");if(e){e.textContent="Centang minimal satu channel target dulu.";e.hidden=false}setProjMsg("Centang minimal satu channel target dulu.","err");return}
    var groupError=projTargetGroupError();
    if(groupError){
      var err=$("projTargetErr");if(err){err.textContent=groupError.message;err.hidden=false}
      setProjMsg(groupError.message,"err");
      projTargetOpen[groupError.target.id]=true;
      var panel=$("projTargetDetail-"+groupError.target.id);
      if(panel)panel.hidden=false;
      var detailBtn=document.querySelector('[data-proj-target-detail="'+CSS.escape(groupError.target.id)+'"]');
      if(detailBtn){detailBtn.setAttribute("aria-expanded","true");detailBtn.textContent="Detail ▴"}
      var details=document.querySelector('[data-proj-groups][data-target-id="'+CSS.escape(groupError.target.id)+'"]');
      if(details){details.open=true;details.scrollIntoView({block:"center"})}
      return;
    }
    projGoStep(3);
  };
}
function projFollowupOverrideHtml(p){
  var fu=p.followup||{},due=fu.taskDueHours||{},pay=fu.payment||{},after=fu.afterPay||{};
  function num(id,label,val,max){return '<div><label for="'+id+'">'+label+'</label><input id="'+id+'" data-fu-override type="number" min="0" max="'+max+'" value="'+esc(val==null?"":val)+'" placeholder="Ikut umum"></div>'}
  function txt(id,label,val,ph){return '<div><label for="'+id+'">'+label+'</label><input id="'+id+'" data-fu-override value="'+esc(val||"")+'" placeholder="'+esc(ph||"Ikut umum")+'"></div>'}
  return '<div class="card" style="margin-top:16px"><h3>Follow Up project ini</h3>'+
  '<p class="muted">Kosong berarti ikut pengaturan umum di Setting Follow Up. Isi hanya yang berbeda untuk project ini.</p>'+
  '<div class="fu-grid">'+
  txt("fuOvDays","Hari sapa ulang yang diam",Array.isArray(fu.silenceDays)?fu.silenceDays.join(", "):"","Ikut umum, contoh 3, 7, 14")+
  num("fuOvMax","Maksimal sapa ulang (kali)",fu.silenceMax,5)+
  num("fuOvDueMinat","Tenggat berminat (jam)",due.minat,720)+
  num("fuOvDueHarga","Tenggat tanya harga (jam)",due.tanya_harga,720)+
  num("fuOvDueJadwal","Tenggat minta jadwal (jam)",due.jadwal,720)+
  num("fuOvDueTidakJelas","Tenggat belum jelas (jam)",due.tidak_jelas,720)+
  num("fuOvDueTunda","Tenggat minta tunda (jam)",due.tunda,720)+
  txt("fuOvPrice","Harga project ini",pay.price)+
  txt("fuOvMethods","Metode pembayaran",pay.methods)+
  txt("fuOvAccount","Rekening",pay.account)+
  txt("fuOvQris","QRIS, teks atau link resmi",pay.qris)+
  num("fuOvThanks","Terima kasih sesudah bayar (hari ke)",after.thanksDays,30)+
  num("fuOvUsage","Cek pemakaian (hari ke)",after.usageDays,90)+
  num("fuOvRenew","Ingatkan perpanjangan (hari sebelum jatuh tempo)",after.renewBeforeDays,60)+
  num("fuOvCycle","Hari siklus",after.cycleDays,730)+
  '</div><h4 style="margin:20px 0 4px">Pola chat project ini</h4>'+
  '<p class="muted">Kosong ikut pola umum. Variabel: {name}, {city}, {category}, {price}, {method}, {link}.</p>'+
  chatPatternFieldsHtml("fuOvPat",fu.patterns,true)+
  '<p id="fuOvMsg" aria-live="polite"></p></div>';
}
function projCollectFollowupOverride(){
  if(!$("fuOvDays"))return;
  function val(id){var el=$(id);return el?el.value.trim():""}
  function numOrNull(id){var v=val(id);return v===""?null:Number(v)}
  var fu={},due={},pay={},after={};
  if(val("fuOvDays"))fu.silenceDays=val("fuOvDays");
  if(numOrNull("fuOvMax")!=null)fu.silenceMax=numOrNull("fuOvMax");
  [["fuOvDueMinat","minat"],["fuOvDueHarga","tanya_harga"],["fuOvDueJadwal","jadwal"],["fuOvDueTidakJelas","tidak_jelas"],["fuOvDueTunda","tunda"]].forEach(function(pair){var v=numOrNull(pair[0]);if(v!=null)due[pair[1]]=v});
  if(Object.keys(due).length)fu.taskDueHours=due;
  [["fuOvPrice","price"],["fuOvMethods","methods"],["fuOvAccount","account"],["fuOvQris","qris"]].forEach(function(pair){if(val(pair[0]))pay[pair[1]]=val(pair[0])});
  if(Object.keys(pay).length)fu.payment=pay;
  [["fuOvThanks","thanksDays"],["fuOvUsage","usageDays"],["fuOvRenew","renewBeforeDays"],["fuOvCycle","cycleDays"]].forEach(function(pair){var v=numOrNull(pair[0]);if(v!=null)after[pair[1]]=v});
  if(Object.keys(after).length)fu.afterPay=after;
  var patterns=collectChatPatterns("fuOvPat");
  if(Object.keys(patterns).length)fu.patterns=patterns;
  projectPlan.followup=fu;
}
function projStep2Html(){
  var p=projectPlan,active=projActiveScenarios().length,priority=0;
  var cards=p.scenarios.map(function(s,i){
    var isActive=s.active!==false;if(isActive)priority++;
    return '<div class="proj-scenario'+(isActive?"":" inactive")+'" data-proj-card="'+i+'">'+
    '<button type="button" class="proj-drag" data-proj-drag="'+i+'" draggable="true" title="Seret untuk mengubah urutan" aria-label="Seret kartu '+esc(projScenarioLabel(s))+' untuk mengubah urutan">⠿</button>'+
    '<span class="proj-priority" aria-label="'+(isActive?"Prioritas "+priority:"Nonaktif")+'">'+(isActive?priority:"–")+"</span>"+
    '<div class="proj-scenario-main"><span class="proj-tag">'+esc(projScenarioLabel(s))+(s.custom?" · buatan sendiri":"")+(isActive?"":" · nonaktif")+"</span>"+
    "<p>"+esc(projSentence(s))+"</p>"+
    "<details><summary>Detail</summary><p class=\\"muted\\">Untuk: "+esc(s.audience)+"<br>Pesan atau catatan: "+esc(s.message||"-")+"<br>Pengaman: "+esc(s.guardrail)+"</p></details></div>"+
    '<div class="proj-scenario-actions">'+
    '<button type="button" class="plain proj-arrow" data-proj-up="'+i+'" title="Naik" aria-label="Naik, kartu '+esc(projScenarioLabel(s))+'"'+(i===0?" disabled":"")+">↑</button>"+
    '<button type="button" class="plain proj-arrow" data-proj-down="'+i+'" title="Turun" aria-label="Turun, kartu '+esc(projScenarioLabel(s))+'"'+(i===p.scenarios.length-1?" disabled":"")+">↓</button>"+
    '<button type="button" class="plain" data-proj-toggle="'+i+'">'+(isActive?"Nonaktifkan":"Aktifkan")+"</button>"+
    '<button type="button" class="plain" data-proj-edit="'+i+'">Ubah</button>'+
    '<button type="button" class="plain danger" data-proj-del="'+i+'">Hapus</button></div></div>';
  }).join("");
  var full=p.scenarios.length>=20,newFull=projNewScenarioCount()>=10,createFull=full||newFull;
  return '<section class="card proj-card"><h2>3. Bagaimana perilaku sistem?</h2>'+
  '<p class="muted"><b>'+active+" aktif dari "+p.scenarios.length+" kartu. "+projNewScenarioCount()+" dari 10 skenario baru.</b></p>"+
  '<div aria-label="Kartu skenario menurut urutan prioritas">'+cards+"</div>"+
  projEditorHtml()+
  '<button type="button" class="proj-create" id="projCreateCard"'+(createFull?" disabled":"")+'><b>＋ Buat Skenario Baru</b><span>'+(full?"Maksimal 20 kartu.":newFull?"Maksimal 10 skenario baru.":"")+"</span></button>"+
  projFollowupOverrideHtml(p)+
  '<div class="proj-actions"><button type="button" class="plain" id="projBack1">Kembali</button>'+
  '<button type="button" class="plain" id="projSaveDraft2">Simpan draf</button>'+
  '<button type="button" class="primary proj-primary" id="projToStep3">Lanjut ke tinjauan</button></div></section>';
}
function projSummaryBlocksHtml(plan){
  var p=plan||projectPlan,g=projGoals[p.goal]||projGoals.pelanggan;
  var active=p.scenarios.filter(function(s){return s.active!==false});
  var inactive=p.scenarios.filter(function(s){return s.active===false});
  var support=(p.attachments.length||p.links.length)?
    esc(p.attachments.map(function(a){return projKindLabel(a)+" "+a.name}).concat(p.links.map(function(l){return "Link "+l.url})).join(". "))+
    ". Link "+(p.allowLinks?"boleh dibaca sistem.":"hanya catatan, tidak dibaca."):
    "Tidak ada data pendukung.";
  var priority=active.length?active.map(function(s,i){
      return "<b>Prioritas "+(i+1)+", "+esc(projScenarioLabel(s))+(s.custom?" (buatan sendiri)":"")+".</b> "+esc(projSentence(s))+" Pengaman: "+esc(s.guardrail);
    }).join("<br>")+"<br>Urutan 1 dicoba lebih dulu. Bila syarat tidak terpenuhi atau tindakan tidak bisa jalan, sistem fallback ke urutan berikutnya."+
    (inactive.length?"<br>Nonaktif dan tidak ikut urutan: "+inactive.map(function(s){return esc(projScenarioLabel(s))}).join(", ")+".":""):
    "Belum ada skenario aktif.";
  var blocks=[
    ["Tujuan",esc(g.label)+". "+esc(p.projectName||"Project")+" mengejar "+esc(p.targetResult||"target")+"."],
    ["Brief project",p.brief.trim()?esc(p.brief.trim().slice(0,420))+(p.brief.trim().length>420?"…":""):"Brief belum diisi."],
    ["Data pendukung",support],
    ["Yang dipahami sistem",esc("Tujuan: "+p.summary.goal+" Sasaran: "+p.summary.audience+" Penawaran: "+p.summary.offer+" Batasan: "+p.summary.limits)],
    ["Siapa yang dicari",esc(p.who)+" di "+esc(p.area)+". Kriteria ini menjadi dasar scrape dan memilah kandidat."],
    ["Channel target",esc(((p.targetChannels||["maps","web"]).map(function(id){var t=((projectState&&projectState.targets)||[]).filter(function(x){return x.id===id})[0];var groups=(p.targetGroups||[]).filter(function(x){return x.channelId===id});return (t?t.name:id)+(groups.length?" ("+groups.map(function(x){return x.name}).join(", ")+")":"")}).join(", "))+". Jalankan hanya mengerjakan channel dan grup terpilih.")],
    ["Nilai keseriusan","Serius 7 ke atas dikejar hari ini. Mungkin 4 sampai 6 disapa. Dingin di bawah 4 dipantau, tidak dikejar."],
    ["Kelompok kandidat","Kandidat dipilah menjadi Serius, Mungkin, dan Dingin. Yang dobel, tidak cocok, atau tanpa nomor dibuang."],
    ["Urutan prioritas skenario",priority],
    ["Pesan","Pesan pertama tampil di preview Campaign. Batch pertama menunggu persetujuan Anda sebelum terkirim."],
    ["Follow up dan berhenti","Yang tertarik ditindaklanjuti. Yang diam disapa ulang sesuai skenario. Yang menolak atau berhenti tidak dikirimi lagi."],
    ["Closing","Lead yang setuju masuk closing dan berhenti dari follow up. Hasil dihitung terhadap target project."]
  ];
  return '<div class="proj-summary">'+blocks.map(function(b){return '<div class="proj-block"><b>'+esc(b[0])+"</b><p>"+b[1]+"</p></div>"}).join("")+"</div>";
}
function projStep3Html(){
  var revision=projIsRevision(),p=projActiveProject(),diff="";
  if(revision&&p&&p.activePlan){
    var old=projNormalizePlan(p.activePlan,p.name),now=projectPlan;
    function side(title,plan){
      return "<div><b>"+esc(title)+"</b><p>"+esc(plan.projectName)+", target "+esc(plan.targetResult)+". Siapa: "+esc(plan.who)+" di "+esc(plan.area)+
      ". Prioritas aktif: "+esc(projPrioritySummary(plan.scenarios))+". "+
      plan.scenarios.filter(function(s){return s.active===false}).length+" kartu nonaktif. Brief "+plan.brief.length+
      " karakter, "+plan.attachments.length+" berkas, "+plan.links.length+" link.</p></div>";
    }
    diff='<div class="proj-diff">'+side("Sebelum",old)+side("Sesudah",now)+"</div>";
  }
  return '<section class="card proj-card"><h2>4. Periksa rencana Anda</h2>'+
  projSummaryBlocksHtml(projectPlan)+diff+
  '<label class="proj-agree"><input type="checkbox" id="projAgree"'+(projectAgree?" checked":"")+'><span>Saya paham rencana ini menjadi aturan project.</span></label>'+
  '<div class="proj-actions"><button type="button" class="plain" id="projBack2">Kembali mengubah</button>'+
  '<button type="button" class="plain" id="projSaveDraft3">Simpan draf</button>'+
  '<button type="button" class="primary proj-primary" id="projApprove">'+(revision?"Setujui revisi rencana":"Setujui rencana")+"</button></div></section>";
}

function crawlBlockHtml(crawl,prefix){
  var job=crawl&&crawl.jobs&&crawl.jobs[0];
  var signals=(crawl&&crawl.signals)||[];
  var html='<h3>Sinyal niat web</h3><p class="muted">Brief menjadi query terstruktur, sumber publik dipratinjau dulu, halaman hanya dibaca sesudah Anda setujui. Sinyal bukan kontak. Lead hanya dibuat bila halaman menerbitkan telepon atau email. Quora terkunci sampai ada izin atau jalur resmi.</p>';
  if(job){
    html+='<p aria-live="polite"><b>Keadaan crawler: '+esc(job.state)+'</b> · '+job.items.length+' sumber · estimasi '+job.estimate.credits+' kredit · sinyal '+job.signals+' · lead baru '+job.leads+'</p>';
    if(job.queries&&job.queries.length)html+='<p class="muted">Query dari brief: '+job.queries.map(function(q){return esc(q.q)}).join(' · ')+'</p>';
    if(job.state==="preview"){
      html+='<div class="tablewrap"><table><thead><tr><th scope="col">Pilih</th><th scope="col">Sumber publik</th><th scope="col">Asal</th><th scope="col">Keadaan</th></tr></thead><tbody>'+
      job.items.map(function(i){return '<tr><td><input type="checkbox" class="row-check '+prefix+'-crawl-url" value="'+esc(i.url)+'"'+(i.blocked?" disabled":" checked")+' aria-label="Pilih sumber '+esc(i.host)+'"></td><td>'+esc(i.url)+'</td><td>'+esc(i.source)+'</td><td>'+(i.blocked?"Terkunci, perlu izin":i.cached?"Cache, tanpa kredit":"Siap dibaca, 1 kredit")+'</td></tr>'}).join("")+
      '</tbody></table></div><p class="muted">'+esc(job.estimate.note)+' Sisa kredit '+job.estimate.creditsRemaining+' dari '+job.estimate.creditLimit+'.</p>'+
      '<label><input type="checkbox" id="'+prefix+'CrawlForce" style="width:auto;min-height:auto"> Force melewati robots, risiko saya tanggung</label>'+
      '<div class="proj-actions"><button type="button" class="primary" style="min-height:44px" data-crawl-approve="'+job.id+'" data-crawl-prefix="'+prefix+'">Setujui dan baca sumber terpilih</button>'+
      '<button type="button" class="plain" style="min-height:44px" data-crawl-cancel="'+job.id+'">Batalkan pratinjau</button></div>';
    }
    if(job.state==="partial"||job.state==="failed"||job.state==="cancelled")
      html+='<div class="proj-actions"><button type="button" class="plain" style="min-height:44px" data-crawl-resume="'+job.id+'">Lanjutkan crawler</button></div>';
    var errs=job.items.filter(function(i){return i.status==="error"});
    if(errs.length)html+=errs.map(function(i){return '<p class="err">'+esc(i.host)+': '+esc(i.reason||"tidak terbaca")+'</p>'}).join("");
  }
  if(signals.length){
    html+='<div class="tablewrap"><table><thead><tr><th scope="col">Sinyal</th><th scope="col" class="num">Skor niat</th><th scope="col" class="num">Keyakinan</th><th scope="col">Alasan dan bukti</th></tr></thead><tbody>'+
    signals.slice(0,20).map(function(x){return '<tr><td><b>'+esc(x.title)+'</b><br><span class="muted">'+esc(x.quote||"")+'</span></td><td class="num">'+scoreUi(x.intentScore)+'/10</td><td class="num">'+Math.round((x.confidence||0)*100)+'%</td><td>'+esc((x.intentReasons||[]).join(", "))+'<br><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.url)+'</a><br><span class="muted">Diambil '+esc(x.fetchedAt?new Date(x.fetchedAt).toLocaleString("id-ID"):"")+(x.hasContact?" · kontak diterbitkan, masuk lead":" · tanpa kontak, sinyal saja")+'</span></td></tr>'}).join("")+
    '</tbody></table></div>';
  } else html+='<p class="muted">Belum ada sinyal niat tersimpan.</p>';
  return html;
}
function wireCrawl(refresh){
  document.querySelectorAll("[data-crawl-approve]").forEach(function(b){b.onclick=async function(){
    var prefix=b.dataset.crawlPrefix;
    var urls=Array.from(document.querySelectorAll("."+prefix+"-crawl-url:checked")).map(function(x){return x.value});
    var forceEl=document.getElementById(prefix+"CrawlForce");
    b.disabled=true;b.setAttribute("aria-busy","true");b.textContent="Membaca sumber terpilih…";
    var res=await api("/v1/database/crawl/"+b.dataset.crawlApprove+"/approve",{method:"POST",body:{urls:urls,force:!!(forceEl&&forceEl.checked),riskAck:!!(forceEl&&forceEl.checked)},timeout:180000});
    if(res.error){b.disabled=false;b.removeAttribute("aria-busy");b.textContent="Gagal: "+(res.message||plainError(res.error));return}
    refresh();
  }});
  document.querySelectorAll("[data-crawl-cancel]").forEach(function(b){b.onclick=async function(){await api("/v1/database/crawl/"+b.dataset.crawlCancel+"/cancel",{method:"POST",body:{}});refresh()}});
  document.querySelectorAll("[data-crawl-resume]").forEach(function(b){b.onclick=async function(){b.disabled=true;b.textContent="Melanjutkan…";await api("/v1/database/crawl/"+b.dataset.crawlResume+"/resume",{method:"POST",body:{},timeout:180000});refresh()}});
}
function projStep4Html(){
  if(projectLock){
    return '<section class="card proj-card"><h2>5. Jalankan</h2><p>Database dan Chat terbuka untuk lihat data, scrape, simpan leads, dan balas manual. Kirim massal Campaign terkunci sampai rencana disetujui.</p>'+
    '<div class="proj-actions"><button type="button" class="plain" data-proj-open="database">Buka Database</button>'+
    '<button type="button" class="plain" data-proj-open="chat">Buka Chat</button>'+
    '<button type="button" class="primary proj-primary" id="projGoReview">Ke langkah Tinjau</button></div></section>';
  }
  var c=(projectState&&projectState.counts)||{};
  function count(keys){for(var i=0;i<keys.length;i++){if(c[keys[i]]!=null)return Number(c[keys[i]])||0}return 0}
  var run=(projectState&&projectState.run)||{batches:[],updates:[]};
  var stages=[
    [count(["leads","leadCount","leadsCount"]),"Leads tersimpan","Lead yang sudah masuk Database"],
    [count(["databases","databaseCount","segments"]),"Database","Kelompok penerima yang tersimpan"],
    [count(["campaigns","campaignCount"]),"Campaign","Campaign yang sudah dibuat"],
    [count(["candidates","candidateCount"]),"Kandidat hasil scrape","Kandidat yang menunggu dipilah"],
    [count(["drafts","draftCount","draftsPending"]),"Draf menunggu persetujuan","Draf pesan yang menunggu Anda"]
  ];
  var runState=run.killSwitch?"Jeda semua pengiriman aktif":run.campaignState==="running"?"Berjalan":run.campaignState==="awaiting_approval"?"Menunggu persetujuan batch pertama":run.campaignState==="paused"?"Jeda":run.campaignState==="done"?"Selesai":"Belum dimulai";
  var batchesHtml=(run.batches||[]).length?run.batches.map(function(b){
    var recips=b.recipients.map(function(r){
      var hist=r.history.length?r.history.map(function(h){
        return '<div class="proj-hist"><span class="muted">'+esc(h.at?new Date(h.at).toLocaleString("id-ID"):"")+'</span> <b>'+esc(h.kind)+'</b><p>'+esc(h.text)+"</p></div>";
      }).join(""):'<p class="muted">Belum ada percakapan.</p>';
      return '<details class="proj-recip"><summary><b>'+esc(r.name)+'</b> <span class="muted">'+esc(r.contactMasked)+" · "+esc(r.channel)+(r.city?" · "+esc(r.city):"")+'</span> <span class="stage-pill">'+esc(r.stageLabel)+'</span> <b>'+scoreUi(r.score)+'/10</b> <span>'+esc(r.result)+"</span></summary>"+
      hist+'<div class="proj-actions"><button type="button" class="plain" data-proj-chat="'+esc(r.leadId)+'">Buka Chat</button></div></details>';
    }).join("");
    return '<details class="proj-batch" open><summary><b>Batch '+b.number+" · "+esc(b.campaignName)+"</b> <span class='muted'>"+b.recipients.length+" penerima · "+esc(b.channel)+" · "+esc(b.state)+"</span></summary>"+recips+"</details>";
  }).join(""):'<p class="muted">Belum ada batch. Tekan Mulai Jalankan, sistem scrape sesuai brief atau menjalankan campaign yang sudah ada. Batch pertama tetap menunggu persetujuan Anda.</p>';
  var updatesHtml=(run.updates||[]).length?'<ul class="proj-updates">'+run.updates.map(function(u){
    return "<li><span class='muted'>"+esc(u.at?new Date(u.at).toLocaleString("id-ID"):"")+"</span> "+esc(u.label)+(u.leadName?" · <b>"+esc(u.leadName)+"</b>":"")+"</li>";
  }).join("")+"</ul>":'<p class="muted">Belum ada update otomatis tercatat.</p>';
  return '<section class="card proj-card"><h2>5. Jalankan</h2>'+
  '<p><b>Keadaan: '+esc(runState)+"</b>"+(run.scrape?' <span class="muted">Scrape terakhir '+esc(run.scrape.state)+", "+run.scrape.found+" ditemukan, "+run.scrape.added+" masuk Database.</span>":"")+"</p>"+
  '<div class="proj-actions"><button type="button" class="primary proj-primary" data-proj-run="start">Mulai Jalankan</button>'+
  '<button type="button" class="plain" data-proj-run="pause">Jeda</button>'+
  '<button type="button" class="plain" data-proj-run="resume">Lanjutkan</button>'+
  '<button type="button" class="plain danger" data-proj-run="stop">Berhenti</button></div>'+
  '<div class="proj-counts">'+stages.map(function(s){return '<div class="proj-count"><span class="n">'+s[0]+'</span><span class="t">'+esc(s[1])+'</span><span class="d">'+esc(s[2])+"</span></div>"}).join("")+"</div>"+
  '<div class="proj-actions"><button type="button" class="plain" data-proj-open="database">Buka Database</button>'+
  '<button type="button" class="plain" data-proj-open="campaign">Buka Campaign</button>'+
  '<button type="button" class="plain" data-proj-open="chat">Buka Chat</button>'+
  '<button type="button" class="plain" id="projRefreshCounts">Muat ulang</button></div>'+
  crawlBlockHtml(projectState&&projectState.crawl,"proj")+
  "<h3>Detail percakapan per batch</h3>"+batchesHtml+
  "<h3>Update Database otomatis</h3>"+updatesHtml+
  '<div class="proj-actions"><button type="button" class="plain" id="projRevise">Ubah rencana</button></div></section>';
}
function paintProject(){
  if(page!=="project")return;
  if(!projectPlan)projectPlan=projDefaultPlan("pelanggan");
  var oldWrap=document.querySelector(".proj-wrap");
  var scroll=oldWrap?oldWrap.scrollTop:0;
  var p=projActiveProject(),revision=projIsRevision();
  var statusText=projectLock?(p?"Rencana belum disetujui":"Belum ada project"):revision?"":"Rencana disetujui";
  var statusSub=projectLock?"Database dan Chat terbuka, kirim massal Campaign terkunci":revision?"":"Database, Campaign, Chat terbuka";
  var projects=(projectState&&projectState.projects)||[];
  var selector=projects.length?
    '<select id="projSelector" aria-label="Pilih project">'+projects.map(function(x){
      var name=x.name||(x.draftPlan&&x.draftPlan.projectName)||(x.plan&&x.plan.projectName)||"Project tanpa nama";
      var st=x.approved?"disetujui":"draf";
      return '<option value="'+esc(x.id)+'"'+(x.id===projActiveId()?" selected":"")+">"+esc(name)+" · "+st+"</option>";
    }).join("")+"</select>":
    '<select id="projSelector" aria-label="Pilih project" disabled><option>Belum ada project</option></select>';
  var labels=["Tujuan","Target","Skenario","Tinjau","Jalankan"];
  var steps=labels.map(function(l,i){
    var n=i+1;
    return '<button type="button" class="proj-stepbtn'+(projectStep===n?" active":"")+'" data-proj-step="'+n+'"'+
    ' aria-current="'+(projectStep===n?"step":"false")+'">'+n+". "+l+"</button>";
  }).join("");
  var body=projectStep===1?projStep1Html():projectStep===2?projTargetHtml():projectStep===3?projStep2Html():projectStep===4?projStep3Html():projStep4Html();
  $("page").innerHTML='<div class="proj-wrap"><div class="proj-head"><div><h2 class="proj-title">Project</h2>'+
  '</div>'+
  (statusText?'<div class="proj-status"><b>'+esc(statusText)+"</b><span>"+esc(statusSub)+"</span></div>":"")+"</div>"+
  '<div class="proj-selector"><label for="projSelector">Project aktif</label>'+selector+
  '<button type="button" class="plain" id="projNew">Buat Project baru</button></div>'+
  '<div class="proj-steps">'+steps+"</div>"+
  (projectLockedNotice?'<div class="proj-warn" role="alert"><b>'+esc(projectLockedNotice)+'</b> <button type="button" class="plain" id="projLockedGo">Lanjutkan ke Project</button></div>':"")+
  (projectLoadError?'<div class="proj-warn"><b>Data Project belum bisa dimuat: '+esc(plainError(projectLoadError))+'.</b> Isian di layar tetap bisa diperiksa. <button type="button" class="plain" id="projRetryLoad">Coba lagi</button></div>':"")+
  '<p id="projMsg" class="'+esc(projectMsgClass)+'" aria-live="polite">'+esc(projectMsg)+"</p>"+body+"</div>";
  wireProject();
  var lockedGo=$("projLockedGo");
  if(lockedGo)lockedGo.onclick=function(){var p=projectPlan;projectStep=!p||!p.projectName||!p.targetResult||!p.who||!p.area?1:(!(p.targetChannels||[]).length?2:(p.scenarios.filter(function(x){return x.active!==false}).length<3?3:4));projectLockedNotice="";projectScrollTop=true;paintProject()};
  var wrap=document.querySelector(".proj-wrap");
  if(wrap)wrap.scrollTop=projectScrollTop?0:scroll;
  projectScrollTop=false;
}
function projCollectEditor(){
  if(!projectEditor)return null;
  var old=projectEditor.draft;
  var audEl=$("projAudience");
  var audience=audEl?(audEl.value==="custom"?$("projCustomAudience").value.trim():audEl.value):old.audience;
  var s={id:old.id||"",active:old.active!==false,
    custom:!!old.custom||($("projTrigger")&&$("projTrigger").value==="custom")||($("projAction")&&$("projAction").value==="custom"),userCreated:!!old.userCreated,
    label:$("projCardName")?$("projCardName").value.trim():old.label,
    trigger:$("projTrigger")?$("projTrigger").value:old.trigger,
    customTrigger:$("projCustomTrigger")?$("projCustomTrigger").value.trim():old.customTrigger,
    extraCondition:$("projExtra")?$("projExtra").value.trim():old.extraCondition,
    action:$("projAction")?$("projAction").value:old.action,
    customAction:$("projCustomAction")?$("projCustomAction").value.trim():old.customAction,
    score:$("projScore")?scoreUi(Number($("projScore").value)||7):old.score,
    days:$("projDays")?Number($("projDays").value)||3:old.days,
    campaign:$("projCampaign")?$("projCampaign").value:old.campaign,
    audience:audience,
    message:$("projCardMessage")?$("projCardMessage").value.trim():old.message,
    guardrail:$("projGuardrail")?$("projGuardrail").value.trim():old.guardrail};
  projectEditor.draft=s;
  return s;
}
function projSyncEditor(){
  var s=projCollectEditor();if(!s)return;
  var show=function(id,on){var el=$(id);if(el)el.hidden=!on};
  show("projCustomTriggerField",s.trigger==="custom");
  show("projScoreField",s.trigger==="score");
  show("projDaysField",s.trigger==="silent");
  show("projCustomActionField",s.action==="custom");
  show("projCampaignField",s.action==="campaign");
  var aud=$("projAudience");show("projCustomAudienceField",!!aud&&aud.value==="custom");
  var live=$("projLiveSentence");if(live)live.textContent=projSentence(s);
}
function projReadFileBase64(file){
  return new Promise(function(resolve,reject){
    var reader=new FileReader();
    reader.onload=function(){
      var text=String(reader.result||"");
      resolve(text.indexOf(",")>=0?text.slice(text.indexOf(",")+1):text);
    };
    reader.onerror=function(){reject(new Error("file tidak terbaca"))};
    reader.readAsDataURL(file);
  });
}
async function projUploadFiles(files){
  var list=Array.prototype.slice.call(files||[]);
  if(!list.length)return;
  projCollect();
  setProjMsg("Mengunggah "+list.length+" berkas ke project ini…","muted");
  if(!await projEnsureProject())return;
  for(var i=0;i<list.length;i++){
    var file=list[i],base64;
    if(file.size>25*1024*1024){setProjMsg("Berkas "+file.name+" terlalu besar. Maksimal 25 MB, pilih berkas yang lebih kecil.","err");paintProject();return}
    try{base64=await projReadFileBase64(file)}catch(e){setProjMsg("Berkas "+file.name+" tidak terbaca. Pilih berkas lain.","err");return}
    var r=await api("/v1/project/attachment",{method:"POST",timeout:180000,body:{projectId:projActiveId(),filename:file.name,mime:file.type||"",contentBase64:base64}});
    if(r.error){setProjMsg("Berkas "+file.name+" belum terunggah: "+(r.message||plainError(r.error))+".","err");paintProject();return}
    var att=r.attachment||{id:"",name:file.name,kind:"",size:file.size,mime:file.type||""};
    att={id:String(att.id||""),name:String(att.name||att.filename||file.name),kind:["doc","image","video"].indexOf(att.kind)>=0?att.kind:((file.type||"").indexOf("image/")===0?"image":(file.type||"").indexOf("video/")===0?"video":"doc"),size:Number(att.size)||file.size,mime:String(att.mime||file.type||"")};
    var existing=-1;
    projectPlan.attachments.forEach(function(a,j){if(att.id&&a.id===att.id)existing=j});
    if(existing>=0)projectPlan.attachments[existing]=att;else projectPlan.attachments.push(att);
    projectDirty=true;
  }
  await projSaveDraft(false);
  setProjMsg(list.length+" berkas ditambahkan ke data pendukung.","ok");
  paintProject();
}
function wireProject(){wireCrawl(function(){renderProject(false)});
  var sel=$("projSelector");
  if(sel)sel.onchange=async function(){
    var id=sel.value;if(!id||id===projActiveId())return;
    if(projectDirty&&projActiveId())await projSaveDraft(false);
    var r=await api("/v1/project/select",{method:"POST",body:{projectId:id}});
    if(r.error){setProjMsg("Project belum bisa dipilih: "+(r.message||plainError(r.error))+".","err");paintProject();return}
    projApplyPayload(r,true);
    if(projActiveId()!==id)await fetchProjectState(true);
    projectEditor=null;projectAgree=false;projectLockedNotice="";
      renderRail();
    setProjMsg("Project aktif diganti.","ok");
    paintProject();
  };
  var newBtn=$("projNew");
  if(newBtn)newBtn.onclick=async function(){
    projCollect();
    if(projectDirty&&projActiveId())await projSaveDraft(false);
    var fresh=projDefaultPlan("pelanggan");
    var r=await api("/v1/project",{method:"POST",body:{plan:fresh}});
    if(r.error){setProjMsg("Project baru belum bisa dibuat: "+(r.message||plainError(r.error))+".","err");return}
    projectPlan=fresh;projectDirty=false;projectEditor=null;projectAgree=false;projectStep=1;projectLockedNotice="";projectScrollTop=true;
    projApplyPayload(r,true);
    if(!projActiveId())await fetchProjectState(true);
    renderRail();
    setProjMsg("Project baru dibuat sebagai draf. Database, Campaign, dan Chat terbuka sesudah rencana disetujui.","ok");
    paintProject();
  };
  var retry=$("projRetryLoad");
  if(retry)retry.onclick=function(){renderProject(false)};
  document.querySelectorAll("[data-proj-step]").forEach(function(b){
    b.onclick=function(){projGoStep(Number(b.dataset.projStep))};
  });
  ["projSaveDraft","projSaveDraft2","projSaveDraft3"].forEach(function(id){
    var b=$(id);if(b)b.onclick=async function(){if(await projSaveDraft(true))paintProject()};
  });
  if(projectStep===1)wireProjectStep1();
  else if(projectStep===2)wireProjectTarget();
  else if(projectStep===3)wireProjectStep2();
  else if(projectStep===4)wireProjectStep3();
  else wireProjectStep4();
}
function wireProjectStep1(){
  var updateCount=function(){
    var el=$("projBriefCount"),brief=$("projBrief");
    if(el&&brief){var n=brief.value.trim().length;el.textContent=n?n+" karakter brief":"Brief masih kosong, boleh diisi atau pakai contoh."}
  };
  updateCount();
  ["projName","projTarget","projWho","projArea","projBrief","projSumGoal","projSumAudience","projSumOffer","projSumLimits"].forEach(function(id){
    var el=$(id);if(!el)return;
    el.addEventListener("input",function(){projCollect();projMarkDirty();updateCount()});
  });
  var allow=$("projAllowLinks");
  if(allow)allow.addEventListener("change",function(){projCollect();projMarkDirty();setProjMsg(allow.checked?"Link boleh dibaca sistem untuk menyusun rencana.":"Link hanya catatan dan tidak dibaca.","muted")});
  document.querySelectorAll("[data-proj-goal]").forEach(function(b){
    b.onclick=function(){
      projCollect();
      var key=b.dataset.projGoal,g=projGoals[key],ex=projBriefExamples[key];
      projectPlan.goal=key;projectPlan.projectName=g.name;projectPlan.targetResult=g.target;
      projectPlan.who=g.who;projectPlan.area=g.area;projectPlan.brief=ex.brief;
      projectPlan.summary={goal:ex.sum.goal,audience:ex.sum.audience,offer:ex.sum.offer,limits:ex.sum.limits};
      projectPlan.scenarios=projDefaultScenarios(key);
      projMarkDirty();
      setProjMsg("Template "+g.label+" terisi. Ubah sesuai project Anda, data pendukung tetap utuh.","ok");
      paintProject();
    };
  });
  document.querySelectorAll("[data-proj-guide]").forEach(function(b){
    b.onclick=function(){
      var ta=$("projBrief");if(!ta)return;
      var line=b.dataset.projGuide+": ";
      var start=ta.selectionStart==null?ta.value.length:ta.selectionStart;
      var before=ta.value.slice(0,start),after=ta.value.slice(start);
      var prefix=before&&before.charAt(before.length-1)!=="\\n"?"\\n":"";
      ta.value=before+prefix+line+after;
      var pos=(before+prefix+line).length;
      ta.focus();try{ta.setSelectionRange(pos,pos)}catch(e){}
      projCollect();projMarkDirty();updateCount();
    };
  });
  var example=$("projBriefExample");
  if(example)example.onclick=function(){
    projCollect();
    var key=projectPlan.goal==="sendiri"?"pelanggan":projectPlan.goal,ex=projBriefExamples[key];
    projectPlan.brief=ex.brief;
    projectPlan.summary={goal:ex.sum.goal,audience:ex.sum.audience,offer:ex.sum.offer,limits:ex.sum.limits};
    projMarkDirty();paintProject();
    setProjMsg("Contoh brief terisi. Ubah sesuai project Anda.","ok");
  };
  document.querySelectorAll("[data-proj-pick]").forEach(function(b){
    b.onclick=function(){
      var id={doc:"projFileDoc",image:"projFileImage",video:"projFileVideo"}[b.dataset.projPick];
      var input=$(id);if(input)input.click();
    };
  });
  ["projFileDoc","projFileImage","projFileVideo"].forEach(function(id){
    var input=$(id);if(!input)return;
    input.addEventListener("change",function(){var files=input.files;input.value="";projUploadFiles(files)});
  });
  var dz=$("projDropZone");
  if(dz){
    ["dragover","dragenter"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add("drag")})});
    ["dragleave","drop"].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove("drag")})});
    dz.addEventListener("drop",function(e){projUploadFiles(e.dataTransfer&&e.dataTransfer.files)});
  }
  document.querySelectorAll("[data-proj-att-del]").forEach(function(b){
    b.onclick=async function(){
      projCollect();
      var i=Number(b.dataset.projAttDel),att=projectPlan.attachments[i];if(!att)return;
      if(att.id&&projActiveId()){
        var r=await api("/v1/project/attachment/delete",{method:"POST",body:{projectId:projActiveId(),attachmentId:att.id}});
        if(r.error){setProjMsg("Berkas belum bisa dihapus: "+(r.message||plainError(r.error))+".","err");return}
      }
      projectPlan.attachments.splice(i,1);projectDirty=true;
      await projSaveDraft(false);
      setProjMsg("Berkas "+att.name+" dihapus dari data pendukung.","ok");
      paintProject();
    };
  });
  var addLink=$("projAddLink"),linkInput=$("projLinkInput");
  var doAddLink=function(){
    projCollect();
    var v=linkInput?linkInput.value.trim():"",ok=false;
    try{var u=new URL(v);ok=u.protocol==="https:"}catch(e){ok=false}
    if(!ok){setProjMsg("Link belum benar. Tempel alamat lengkap yang diawali https://","err");if(linkInput)linkInput.focus();return}
    projectPlan.links.push({url:v});projMarkDirty();
    setProjMsg("Link ditambahkan.","ok");
    paintProject();
  };
  if(addLink)addLink.onclick=doAddLink;
  if(linkInput)linkInput.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();doAddLink()}});
  document.querySelectorAll("[data-proj-link-del]").forEach(function(b){
    b.onclick=function(){
      projCollect();
      projectPlan.links.splice(Number(b.dataset.projLinkDel),1);projMarkDirty();
      setProjMsg("Link dihapus.","ok");paintProject();
    };
  });
  var refreshSummary=$("projRefreshSummary");
  if(refreshSummary)refreshSummary.onclick=function(){
    projCollect();
    var ex=projBriefExamples[projectPlan.goal]||projBriefExamples.pelanggan;
    var brief=projectPlan.brief;
    var pick=function(label,fallback){
      var lines=brief.split("\\n");
      for(var i=0;i<lines.length;i++){
        if(lines[i].indexOf(label+":")===0){
          var value=lines[i].slice(label.length+1).trim();
          for(var j=i+1;j<lines.length;j++){
            var isGuide=projBriefGuides.some(function(g){return lines[j].indexOf(g+":")===0});
            if(isGuide)break;
            if(lines[j].trim())value+=(value?" ":"")+lines[j].trim();
          }
          return value||fallback;
        }
      }
      return fallback;
    };
    projectPlan.summary.goal=pick("Closing dianggap berhasil bila",ex.sum.goal);
    projectPlan.summary.audience=pick("Siapa sasaran dan masalah mereka",ex.sum.audience);
    projectPlan.summary.offer=pick("Penawaran",ex.sum.offer);
    projectPlan.summary.limits=pick("Batasan yang tidak boleh dilanggar",ex.sum.limits);
    projMarkDirty();paintProject();
    setProjMsg("Ringkasan diperbarui dari brief. Periksa dan ubah bila keliru.","ok");
  };
  var quick=$("projQuick");
  if(quick)quick.onclick=async function(){
    projCollect();
    var key=projectPlan.goal==="sendiri"?"pelanggan":projectPlan.goal;
    var attachments=projectPlan.attachments,links=projectPlan.links,allowLinks=projectPlan.allowLinks;
    projectPlan=projDefaultPlan(key);
    projectPlan.attachments=attachments;projectPlan.links=links;projectPlan.allowLinks=allowLinks;
    projectDirty=true;projectEditor=null;
    if(!await projSaveDraft(false))return;
    projectStep=4;projectScrollTop=true;
    setProjMsg("Tujuan, target, dan skenario standar terisi. Periksa lalu setujui rencana.","ok");
    paintProject();
  };
  var to2=$("projToStep2");
  if(to2)to2.onclick=function(){projGoStep(2)};
}
function wireProjectStep2(){
  document.querySelectorAll("[data-fu-override]").forEach(function(input){input.onchange=function(){projCollectFollowupOverride();projMarkDirty();var m=$("fuOvMsg");if(m)m.textContent="Follow Up project diperbarui. Kosong ikut umum."}});
  document.querySelectorAll('[data-pattern-prefix="fuOvPat"]').forEach(function(input){input.onchange=function(){projCollectFollowupOverride();projMarkDirty();var m=$("fuOvMsg");if(m)m.textContent="Pola chat project diperbarui. Kosong ikut umum."}});
  wireChatPatternPreview("fuOvPat","fuOvPrice","fuOvMethods");
  var move=function(from,to){
    if(to<0||to>=projectPlan.scenarios.length||from===to)return;
    var card=projectPlan.scenarios.splice(from,1)[0];
    projectPlan.scenarios.splice(to,0,card);
    projMarkDirty();
    setProjMsg("Urutan prioritas diperbarui. "+projPrioritySummary(projectPlan.scenarios)+".","ok");
    paintProject();
  };
  document.querySelectorAll("[data-proj-up]").forEach(function(b){b.onclick=function(){var i=Number(b.dataset.projUp);move(i,i-1)}});
  document.querySelectorAll("[data-proj-down]").forEach(function(b){b.onclick=function(){var i=Number(b.dataset.projDown);move(i,i+1)}});
  document.querySelectorAll("[data-proj-toggle]").forEach(function(b){
    b.onclick=function(){
      var i=Number(b.dataset.projToggle),s=projectPlan.scenarios[i];if(!s)return;
      if(s.active!==false&&projActiveScenarios().length<=3){
        setProjMsg("Minimal 3 skenario harus aktif. Kartu ini tidak dinonaktifkan, aktifkan kartu lain dulu.","err");return;
      }
      s.active=s.active===false?true:false;projMarkDirty();
      setProjMsg("Kartu "+projScenarioLabel(s)+(s.active?" aktif lagi.":" nonaktif dan dilewati dari urutan prioritas."),"ok");
      paintProject();
    };
  });
  document.querySelectorAll("[data-proj-del]").forEach(function(b){
    b.onclick=function(){
      var i=Number(b.dataset.projDel),s=projectPlan.scenarios[i];if(!s)return;
      if(s.active!==false&&projActiveScenarios().length<=3){
        setProjMsg("Minimal 3 skenario harus aktif. Kartu aktif ini tidak dihapus, aktifkan kartu lain dulu.","err");return;
      }
      projectPlan.scenarios.splice(i,1);
      if(projectEditor&&projectEditor.index===i)projectEditor=null;
      projMarkDirty();
      setProjMsg("Kartu "+projScenarioLabel(s)+" dihapus dari draf rencana.","ok");
      paintProject();
    };
  });
  document.querySelectorAll("[data-proj-edit]").forEach(function(b){
    b.onclick=function(){
      var i=Number(b.dataset.projEdit);
      projectEditor={index:i,draft:projNormalizeScenario(projClone(projectPlan.scenarios[i]),i)};
      paintProject();
      var ed=$("projEditor");if(ed&&ed.scrollIntoView)ed.scrollIntoView({block:"center"});
    };
  });
  document.querySelectorAll("[data-proj-drag]").forEach(function(handle){
    handle.addEventListener("dragstart",function(e){
      projectDragIndex=Number(handle.dataset.projDrag);
      if(e.dataTransfer){e.dataTransfer.effectAllowed="move";try{e.dataTransfer.setData("text/plain",String(projectDragIndex))}catch(err){}}
      var card=handle.closest(".proj-scenario");if(card)card.classList.add("dragging");
    });
    handle.addEventListener("dragend",function(){
      projectDragIndex=-1;
      document.querySelectorAll(".proj-scenario").forEach(function(c){c.classList.remove("dragging","drag-before","drag-after")});
    });
  });
  document.querySelectorAll("[data-proj-card]").forEach(function(card){
    card.addEventListener("dragover",function(e){
      if(projectDragIndex<0)return;
      e.preventDefault();
      var rect=card.getBoundingClientRect(),after=e.clientY>rect.top+rect.height/2;
      card.classList.toggle("drag-after",after);card.classList.toggle("drag-before",!after);
    });
    card.addEventListener("dragleave",function(){card.classList.remove("drag-before","drag-after")});
    card.addEventListener("drop",function(e){
      e.preventDefault();
      var target=Number(card.dataset.projCard),rect=card.getBoundingClientRect(),after=e.clientY>rect.top+rect.height/2;
      var to=target+(after?1:0);if(projectDragIndex<to)to--;
      var from=projectDragIndex;projectDragIndex=-1;
      move(from,to);
    });
  });
  if(projectEditor){
    ["projCardName","projTrigger","projCustomTrigger","projExtra","projAction","projCustomAction","projScore","projDays","projCampaign","projAudience","projCustomAudience","projCardMessage","projGuardrail"].forEach(function(id){
      var el=$(id);if(!el)return;
      el.addEventListener("input",projSyncEditor);
      el.addEventListener("change",projSyncEditor);
    });
    var saveCard=$("projSaveCard");
    if(saveCard)saveCard.onclick=function(){
      var s=projCollectEditor();
      var err=projValidateScenario(s);
      var errEl=$("projEditorErr");
      if(err){if(errEl){errEl.textContent=err;errEl.hidden=false}setProjMsg(err,"err");return}
      if(projectEditor.index<0&&projectPlan.scenarios.length>=20){setProjMsg("Maksimal 20 kartu skenario. Hapus satu kartu dulu untuk menambah.","err");return}
      if(projectEditor.index<0&&projNewScenarioCount()>=10){setProjMsg("Maksimal 10 skenario baru buatan Anda. Hapus satu skenario baru dulu untuk menambah.","err");return}
      if(!s.id)s.id="kartu-"+Date.now()+"-"+Math.floor(Math.random()*100000);
      if(projectEditor.index>=0)projectPlan.scenarios[projectEditor.index]=s;
      else projectPlan.scenarios.push(s);
      projectEditor=null;projMarkDirty();
      setProjMsg("Kartu "+s.label+" tersimpan di draf rencana.","ok");
      paintProject();
    };
    var cancel=$("projCancelCard");
    if(cancel)cancel.onclick=function(){projectEditor=null;setProjMsg("Perubahan kartu dibatalkan.","muted");paintProject()};
  }
  var create=$("projCreateCard");
  if(create)create.onclick=function(){
    if(projectPlan.scenarios.length>=20){setProjMsg("Maksimal 20 kartu skenario. Hapus satu kartu dulu untuk membuat aturan baru.","err");return}
    if(projNewScenarioCount()>=10){setProjMsg("Maksimal 10 skenario baru buatan Anda. Hapus satu skenario baru dulu untuk menambah.","err");return}
    projectEditor={index:-1,draft:{id:"",active:true,custom:true,userCreated:true,label:"",trigger:"custom",customTrigger:"",extraCondition:"",action:"custom",customAction:"",score:7,days:3,campaign:"Sapa Ulang",audience:"Semua lead project ini",message:"",guardrail:projGuardrailDefault}};
    paintProject();
    var ed=$("projEditor");if(ed&&ed.scrollIntoView)ed.scrollIntoView({block:"center"});
    var name=$("projCardName");if(name)name.focus();
  };
  var back=$("projBack1");if(back)back.onclick=function(){projGoStep(2)};
  var to3=$("projToStep3");if(to3)to3.onclick=function(){projGoStep(4)};
}
function wireProjectStep3(){
  var agree=$("projAgree");
  if(agree)agree.addEventListener("change",function(){projectAgree=!!agree.checked});
  var back=$("projBack2");if(back)back.onclick=function(){projGoStep(3)};
  var approve=$("projApprove");
  if(approve)approve.onclick=async function(){
    projCollect();
    if(agree)projectAgree=!!agree.checked;
    if(!projValidateStep1()){projectStep=1;paintProject();return}
    if(!projValidateScenarios()){projectStep=3;paintProject();return}
    if(!projectAgree){setProjMsg("Centang persetujuan dulu, lalu tekan Setujui rencana.","err");if(agree)agree.focus();return}
    approve.disabled=true;
    var wasRevision=projIsRevision();
    if(!await projSaveDraft(false)){approve.disabled=false;return}
    var r=await api("/v1/project/approve",{method:"POST",body:{projectId:projActiveId(),agree:true,plan:projectPlan}});
    if(r.error){approve.disabled=false;setProjMsg("Rencana belum bisa disetujui: "+(r.message||plainError(r.error))+". Draf Anda tetap tersimpan.","err");return}
    projApplyPayload(r,false);
    await fetchProjectState(true);
    projectDirty=false;projectAgree=false;projectLockedNotice="";projectStep=5;projectScrollTop=true;
    renderRail();
    setProjMsg(wasRevision?"Revisi rencana disetujui dan mulai berlaku. Database, Campaign, dan Chat tetap terbuka.":"Rencana disetujui. Database, Campaign, dan Chat sekarang terbuka. Belum ada pesan terkirim dari persetujuan ini.","ok");
    paintProject();
  };
}
function wireProjectStep4(){
  document.querySelectorAll("[data-proj-open]").forEach(function(b){
    b.onclick=function(){page=b.dataset.projOpen;renderRail();renderPage()};
  });
  var refreshCounts=$("projRefreshCounts");
  if(refreshCounts)refreshCounts.onclick=function(){renderProject(false)};
  var revise=$("projRevise");
  if(revise)revise.onclick=function(){
    projectStep=1;projectScrollTop=true;
    setProjMsg("Ubah tujuan atau skenario. Rencana lama tetap jalan sampai revisi disetujui.","muted");
    paintProject();
  };
  document.querySelectorAll("[data-proj-run]").forEach(function(b){
    b.onclick=async function(){
      if(b.dataset.projRun==="stop"&&!await askDialog("Berhenti menjalankan project?","Campaign berhenti dan antrean ditahan. Data, leads, dan riwayat percakapan tetap aman di Database dan Chat.","Berhenti"))return;
      b.disabled=true;
      var r=await api("/v1/project/run",{method:"POST",body:{action:b.dataset.projRun}});
      if(r.error){b.disabled=false;setProjMsg("Belum bisa dijalankan: "+(r.message||plainError(r.error)),"err");paintProject();return}
      await fetchProjectState(true);renderRail();
      setProjMsg(r.note||(b.dataset.projRun==="pause"?"Dijeda. Posisi tersimpan, Lanjutkan meneruskan dari sini.":b.dataset.projRun==="stop"?"Berhenti. Data dan riwayat tetap aman.":"Berjalan. Batch pertama menunggu persetujuan Anda sebelum terkirim."),"ok");
      paintProject();
    };
  });
  document.querySelectorAll("[data-proj-chat]").forEach(function(b){
    b.onclick=function(){chatLeadId=b.dataset.projChat;page="chat";renderRail();renderPage()};
  });
  var goReview=$("projGoReview");
  if(goReview)goReview.onclick=function(){projectStep=4;projectScrollTop=true;paintProject()};
}
async function renderProject(skipFetch){
  if(!skipFetch)await fetchProjectState(false);
  if(!projectPlan)projectPlan=projDefaultPlan("pelanggan");
  if(!projectVisited){
    projectVisited=true;
    projectStep=projectLock?1:5;
  }
  renderRail();
  paintProject();
}

async function downloadExport(){
  var q=new URLSearchParams();var cp=$("fCampaign"),sr=$("fSearch");if(cp&&cp.value)q.set("campaignId",cp.value);if(sr&&sr.value)q.set("search",sr.value);
  var res=await fetch("/v1/database/export?"+q.toString(),{headers:token?{authorization:"Bearer "+token}:{}});
  if(!res.ok){databaseMsg="Ekspor gagal. Masuk lagi lalu coba.";say(databaseMsg);renderDatabase();return}
  var blob=await res.blob();var url=URL.createObjectURL(blob);
  var a=document.createElement("a");a.href=url;a.download="crm-studio-database.csv";a.click();
  setTimeout(function(){URL.revokeObjectURL(url)},1000);
}
function wireExport(){var b=$("exportCsv");if(b)b.onclick=downloadExport}
function identityPanel(identity,tabLabel,extra){return extra;}
function ringChart(accounts){
  var connected=accounts.filter(function(a){return a.connected}).length;
  var waiting=accounts.filter(function(a){return !a.connected&&a.state!=="unavailable"}).length;
  var unavailable=accounts.length-connected-waiting;
  var total=Math.max(1,accounts.length);
  var R=64,C=2*Math.PI*R,offset=0;
  var segs=[[connected,"#a8e6cf"],[waiting,"#f2c48d"],[unavailable,"#9a9a9a"]];
  var circles='<circle cx="80" cy="80" r="'+R+'" fill="none" style="stroke:var(--surface-2)" stroke-width="18"/>';
  segs.forEach(function(seg){
    if(!seg[0])return;
    var len=seg[0]/total*C;
    var draw=Math.max(0,len-2);
    circles+='<circle cx="80" cy="80" r="'+R+'" fill="none" stroke="'+seg[1]+'" stroke-width="18" stroke-dasharray="'+draw.toFixed(2)+" "+(C-draw).toFixed(2)+'" stroke-dashoffset="'+(-offset).toFixed(2)+'" transform="rotate(-90 80 80)"/>';
    offset+=len;
  });
  var svg='<svg class="ring" viewBox="0 0 160 160" width="160" height="160" role="img" aria-label="Akun terhubung '+connected+" dari "+accounts.length+'">'+circles+
  '<text x="80" y="80" text-anchor="middle" dominant-baseline="central" style="fill:var(--text)" font-size="28" font-weight="700">'+connected+"/"+accounts.length+"</text></svg>";
  return '<div class="ringwrap">'+svg+
  '<div class="legend"><div><span class="dot" style="background:var(--ok)"></span>Terhubung: <b>'+connected+'</b></div><div><span class="dot" style="background:var(--warm)"></span>Perlu ditautkan: <b>'+waiting+'</b></div><div><span class="dot" style="background:var(--blokir)"></span>Belum tersedia: <b>'+unavailable+"</b></div>"+
  '<div class="accts">'+accounts.map(function(a){return '<div class="acct">'+esc(a.name)+": "+esc(a.label)+"</div>"}).join("")+"</div></div></div>";
}
async function renderDashboard(){
  var r=await api("/v1/dashboard");
  if(r.error){pageError("Dashboard",r);return}
  var projects=r.projects.length?r.projects.map(function(p){
    var total=Math.max(1,p.stages.cold+p.stages.warm+p.stages.hot);
    return '<div><b>'+esc(p.name)+'</b> <span class="muted">'+esc(p.channel)+" · "+p.total+' penerima</span><div class="stack">'+
    ["cold","warm","hot"].map(function(s){return '<div title="'+stageLabels[s]+" "+p.stages[s]+'" style="background:'+stageColors[s]+";width:"+(p.stages[s]/total*100)+'%"></div>'}).join("")+"</div>"+
    '<span class="muted">Cold '+p.stages.cold+" · Warm "+p.stages.warm+" · Hot "+p.stages.hot+"</span></div>";
  }).join(""):(projectLock?emptyHtml("Rencana Project belum disetujui.","goProjectEmpty","Buka Project"):emptyHtml("Belum ada project. Project muncul sesudah campaign pertama dibuat.","goDatabaseEmpty","Buka Database"));
  var maxDb=Math.max(1,...r.databasesByProject.map(function(d){return d.leadCount}));
  var databases=r.databasesByProject.length?r.databasesByProject.map(function(d){
    return '<div class="bar-row"><span>'+esc(d.name)+(d.projects.length?'<br><span class="muted">'+esc(d.projects.join(", "))+"</span>":"")+'</span><div class="bar-track"><div class="bar-fill" style="background:var(--accent);width:'+(d.leadCount/maxDb*100)+'%"></div></div><b class="num">'+d.leadCount+"</b></div>";
  }).join(""):emptyHtml("Belum ada database. Scrape atau impor file untuk membuat database pertama.","goDatabaseEmpty","Buka Database");
  var maxInbox=Math.max(1,...Object.values(r.inboxByFunnel));
  var inboxBars=Object.keys(stageLabels).map(function(s){
    return '<div class="bar-row"><span>'+stageLabels[s]+'</span><div class="bar-track"><div class="bar-fill" style="background:'+stageColors[s]+";width:"+(r.inboxByFunnel[s]/maxInbox*100)+'%"></div></div><b class="num">'+r.inboxByFunnel[s]+"</b></div>";
  }).join("");
  var inboxList=r.inboxRecent.length?r.inboxRecent.map(function(d){
    return '<div class="funnel-row"><span>'+esc(d.lead?d.lead.name:"Lead")+'</span><span class="muted">draf menunggu persetujuan</span></div>';
  }).join(""):'<div class="empty">Tidak ada draf menunggu. Draf baru muncul di Chat untuk kamu setujui.</div>';
   $("page").innerHTML='<div class="dash">'+
  '<section class="pane"><h2>Akun terhubung</h2>'+ringChart(r.accounts)+
  '<button class="plain" id="goSetting">Tautkan akun di Setting</button></section>'+
  '<section class="pane"><h2>Project</h2>'+projects+"</section>"+
  '<section class="pane wide"><h2>Database per project</h2>'+databases+"</section>"+
  '<section class="pane"><h2>Funnel lead</h2>'+inboxBars+"</section>"+
  '<section class="pane"><h2>Prioritas dihubungi</h2>'+((r.priorityQueue||[]).length?r.priorityQueue.map(function(q){return '<div class="funnel-row"><span><b>'+esc(q.name)+'</b><br><span class="muted">'+esc(q.verdict)+'</span></span><b class="num">'+scoreUi(q.score)+'</b></div>'}).join(""):'<div class="empty">Belum ada lead yang bisa dihubungi. Lengkapi kontak lead di Database.</div>')+
  '<p class="muted">'+esc(r.workflowAnalytics?r.workflowAnalytics.verdict:"")+' Tugas tindak lanjut menunggu: '+(r.tasksPending||0)+'.</p></section>'+
  '<section class="pane"><h2>Draf menunggu persetujuanmu</h2>'+inboxList+
  '<p class="muted">Jeda semua pengiriman '+(r.killSwitch?"aktif":"mati")+" · "+(r.queueStatus?r.queueStatus.label:"")+"</p></section></div>";
  $("goSetting").onclick=function(){page="setting";settingTab="channel",channelTab="whatsapp";renderRail();renderPage()};
  var goDb=$("goDatabaseEmpty");if(goDb)goDb.onclick=function(){page="database";renderRail();renderPage()};
  var goProj=$("goProjectEmpty");if(goProj)goProj.onclick=function(){page="project";renderRail();renderPage()};
}
async function renderDatabase(){
  var viewState=null;
  var camp=$("fCampaign")?$("fCampaign").value:"",search=$("fSearch")?$("fSearch").value:"";
  var q="?" +(camp?"campaignId="+encodeURIComponent(camp)+"&":"")+(search?"search="+encodeURIComponent(search):"");
  var r=await api("/v1/database"+q);
  if(r.error){pageError("Database",r);return}  var campOpts='<option value="">Semua campaign</option>'+r.campaigns.map(function(c){return '<option value="'+c.id+'"'+(c.id===camp?" selected":"")+">"+esc(c.name)+"</option>"}).join("");
  var rows=r.leads.map(function(l){
    var handling=r.campaigns.find(function(c){return c.id===l.campaignId});
    var contact=l.phone||l.email||"Belum ada kontak";
    var detail=[["Telepon",l.phone],["Email",l.email],["Alamat",l.address],["Kategori",l.category],["Campaign",handling?handling.name:""],["Sumber",l.source],["Dasar kontak",l.consent?l.consent.basis:""],["Bukti fakta",(l.observations||[]).length?(l.observations.length+" fakta tercatat, keyakinan "+Math.round(Math.max.apply(null,l.observations.map(function(o){return o.confidence||0}))*10)+" dari 10"):""],["Hasil percakapan",l.paidAt?paidLabelUi(l):l.closingAt?"Menang, closing tercatat":l.lastReplyClass?l.lastReplyClass:""]].filter(function(x){return x[1]}).map(function(x){return x[0]+": "+esc(x[1])}).join(" · ")||"Tidak ada detail tambahan.";
    var sd=l.scoreDetail||{},rs=Array.isArray(sd.reasons)?sd.reasons:[],ms=Array.isArray(sd.missing)?sd.missing:[],iv=Array.isArray(l.invalidReasons)?l.invalidReasons:[];
    return '<tr><td><input type="checkbox" class="row-check lead-check" value="'+l.id+'" aria-label="Pilih lead '+esc(l.name)+'"></td><td class="name">'+esc(l.name)+'</td><td>'+esc(contact)+"</td><td>"+esc(l.city||"-")+'</td><td><span class="stage-pill" style="background:'+(stageColors[l.stage]||"#d8d8d8")+'">'+esc(l.paidAt?"Menang":stageLabels[l.stage]||l.stage)+'</span></td><td class="num"><b>'+scoreUi(l.score)+'</b><span class="score-word">'+scoreWord(l.score)+'</span></td><td><button class="plain" type="button" data-lead-detail="'+l.id+'" aria-expanded="false">Detail</button></td></tr>'+
    '<tr class="detail" id="leadDetail-'+l.id+'" hidden><td></td><td colspan="6">'+detail+' Skor '+scoreUi(l.score)+' dari 10, '+scoreWord(l.score)+". "+esc(sd.verdict||"")+(rs.length?" Alasan: "+esc(rs.join(" · "))+".":"")+(iv.length?" <b>Kenapa tidak valid:</b> "+esc(iv.join("; "))+".":"")+(ms.length?" Belum ada: "+esc(ms.join(", "))+".":"")+paidFormHtml(l,"db")+'</td></tr>';
  }).join("");
  var latestPreviewJob=r.jobs.slice().reverse().find(function(j){return j.candidates&&j.candidates.length});
  var previewJob=candidateJobVisible(latestPreviewJob)?latestPreviewJob:null;
  var previewHtml="";
  if(previewJob){
    var unsaved=previewJob.candidates.filter(function(c){return !c.saved});
    var previewRows=previewJob.candidates.map(function(c){
      var contact=c.phone?maskPhoneUi(c.phone):c.email||c.website||"-";
      var place=c.address||c.city||"-";
      return '<tr><td><input type="checkbox" class="row-check scrapeCandidate" value="'+c.id+'" data-saved="'+(c.saved?"1":"0")+'"'+(c.saved?"":" checked")+' aria-label="Pilih '+esc(c.name||contact)+'"></td><td>'+esc(c.name||"-")+"</td><td>"+esc(place)+"</td><td>"+esc(contact)+'</td><td class="num">'+scoreUi(c.score)+"</td><td>"+(c.saved?"Sudah tersimpan":"Belum disimpan")+"</td></tr>";
    }).join("");
    var noContact=previewJob.candidates.filter(function(c){return !c.phone&&!c.email&&!c.website}).length;
    previewHtml='<div id="candidateResults">'+verdictHtml("Hasil scrape",
      previewJob.found+" ditemukan, "+unsaved.length+" belum disimpan, "+(previewJob.candidates.length-unsaved.length)+" sudah tersimpan, "+noContact+" tanpa kontak.",
      (previewJob.reason||"")+" Yang masuk ke Database hanya baris belum tersimpan yang kamu pilih. Duplikat tidak masuk dua kali.",
      unsaved.length?"Periksa barisnya, lalu tekan Simpan Leads.":"Semua kandidat sudah tersimpan. Scrape lagi untuk hasil baru.",
      unsaved.length?"":"good")+
    '<div class="card" id="candidatePanel" style="margin-bottom:18px"><h3>Kandidat</h3>'+
    '<p id="scrapeSaveMsg" class="muted" aria-live="polite">'+(unsaved.length?"":previewJob.added+" lead masuk, "+previewJob.duplicates+" duplikat.")+'</p>'+
    '<div class="bulkbar"><div class="bulk-left"><label class="bulk-select"><input type="checkbox" class="row-check" id="scrapeSelectAll"'+(unsaved.length===previewJob.candidates.length?" checked":"")+'> Pilih semua</label>'+
    '<span class="count" id="scrapeSelCount">'+unsaved.length+' terpilih</span></div><div class="bulk-actions">'+
    '<button class="save-pastel" id="scrapeSaveBtn" type="button" data-job="'+previewJob.id+'"'+(unsaved.length?"":" disabled")+'>'+(unsaved.length?"Simpan "+unsaved.length+" Leads":"Sudah tersimpan")+'</button>'+
    '<button class="plain danger" id="scrapeDeleteBatchBtn" type="button" data-job="'+previewJob.id+'"'+(unsaved.length?"":" disabled")+'>Hapus Batch ('+unsaved.length+')</button></div></div>'+
    '<div class="tablewrap"><table><thead><tr><th scope="col">Pilih</th><th scope="col">Nama</th><th scope="col">Alamat atau kota</th><th scope="col">Telepon atau email</th><th scope="col" class=num>Skor</th><th scope="col">Status</th></tr></thead><tbody>'+previewRows+"</tbody></table></div></div></div>";
  }
  var acctDataEarly=r.connectedAccounts||{accounts:[],limit:1};
  var pickKind=pickerKind(scrapeFormState.sourceChannel),pickChan=pickerChannel(scrapeFormState.sourceChannel);
  var pickAcct=pickChan?(acctDataEarly.accounts.filter(function(a){return a.channel===pickChan&&a.connected})[0]||acctDataEarly.accounts.filter(function(a){return a.channel===pickChan})[0]):null;
  var pickerHtml="";
  if(!pickKind&&["instagram","facebook","threads","linkedin","tiktok"].indexOf(scrapeFormState.sourceChannel)>=0){
    var socAcct=acctDataEarly.accounts.filter(function(a){return a.channel===scrapeFormState.sourceChannel})[0];
    var socCap=socAcct&&socAcct.capability?socAcct.capability:{};
    var socNote=(socCap.contacts&&socCap.contacts.note)||"Daftar kontak dan grup tidak disediakan API resmi channel ini.";
    pickerHtml='<div class="card" style="margin:14px 0"><h3>Daftar kontak dan grup</h3><p class="'+(socAcct&&socAcct.connected?"muted":"err")+'">'+(socAcct&&socAcct.connected?"Terhubung. ":"<b>Belum terhubung.</b> ")+esc(socNote)+' Jalur manual: Import Database dari file CSV atau XLSX.</p>'+(socAcct&&socAcct.connected?"":'<button class="plain" type="button" data-acct-link="'+scrapeFormState.sourceChannel+'">Tautkan di Setting</button>')+"</div>";
  }
  if(pickKind){
    var pickTitle=pickKind==="groups"?"Daftar grup":"Kontak di luar grup";
    if(!pickAcct||!pickAcct.connected){
      pickerHtml='<div class="card" style="margin:14px 0"><h3>'+pickTitle+'</h3><p class="err"><b>Belum terhubung.</b> Tautkan dulu, lalu daftar tampil di sini.</p><button class="plain" type="button" data-acct-link="'+pickChan+'">Tautkan di Setting</button></div>';
    }else{
      var selCount=Object.keys(scrapePicker.selected).filter(function(k){return scrapePicker.selected[k]}).length;
      var entryRows=scrapePicker.entries.map(function(e){
        var meta=pickKind==="groups"?((e.memberCount!=null?e.memberCount+" anggota":"")+(e.isAdmin?" · Admin":e.isOwner?" · Pemilik":"")):(e.contactMasked||"Belum ada nomor atau email");
        return '<label class="acct-entry"><input type="checkbox" class="row-check pick-check" value="'+esc(e.id)+'" data-pick-name="'+esc(e.name)+'"'+(scrapePicker.selected[e.id]?" checked":"")+' aria-label="Pilih '+esc(e.name)+'"><span class="grow"><span class="nm">'+esc(e.name)+'</span><br><span class="mt">'+esc(meta)+"</span></span></label>";
      }).join("");
      pickerHtml='<div class="card" style="margin:14px 0"><h3>'+pickTitle+" ("+scrapePicker.total+")</h3>"+
      '<label for="pickSearch">Cari '+(pickKind==="groups"?"grup":"kontak")+'</label><input id="pickSearch" type="search" autocomplete="off" value="'+esc(scrapePicker.query)+'" placeholder="Nama '+(pickKind==="groups"?"grup":"kontak")+'">'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button class="plain" type="button" id="pickSearchBtn">Cari</button><button class="plain" type="button" id="pickSyncBtn">Sinkronkan '+(pickKind==="groups"?"grup":"kontak")+'</button></div>'+
      '<label><input type="checkbox" id="pickAll" style="width:auto;min-height:auto"'+(scrapePicker.allFiltered?" checked":"")+'> Pilih semua hasil filter ('+scrapePicker.total+')</label>'+
      '<p class="muted" id="pickCount" aria-live="polite">'+(scrapePicker.allFiltered?scrapePicker.total+" terpilih, semua hasil filter":selCount+" terpilih")+"</p>"+
      (scrapePicker.msg?'<p class="muted" aria-live="polite">'+esc(scrapePicker.msg)+"</p>":"")+
      (entryRows?'<div class="acct-entries">'+entryRows+"</div>":'<div class="empty">'+(scrapePicker.loading?"Memuat daftar…":"Belum ada daftar tersinkron. Tekan Sinkronkan.")+"</div>")+
      "</div>";
    }
  }
  var left=identityPanel(r.identity,"Scrape Data",
    '<label for="sourceChannel">Sumber scrape</label><select id="sourceChannel"><option value="maps"'+(scrapeFormState.sourceChannel==="maps"?" selected":"")+'>Google Maps</option><option value="whatsapp_group"'+(scrapeFormState.sourceChannel==="whatsapp_group"?" selected":"")+'>WhatsApp grup</option><option value="whatsapp_contacts"'+(scrapeFormState.sourceChannel==="whatsapp_contacts"?" selected":"")+'>WhatsApp kontak</option><option value="telegram"'+(scrapeFormState.sourceChannel==="telegram"?" selected":"")+'>Telegram grup</option><option value="telegram_contacts"'+(scrapeFormState.sourceChannel==="telegram_contacts"?" selected":"")+'>Telegram kontak</option><option value="google"'+(scrapeFormState.sourceChannel==="google"?" selected":"")+'>Google</option><option value="google_contacts"'+(scrapeFormState.sourceChannel==="google_contacts"?" selected":"")+'>Google kontak</option><option value="instagram"'+(scrapeFormState.sourceChannel==="instagram"?" selected":"")+'>Instagram</option><option value="facebook"'+(scrapeFormState.sourceChannel==="facebook"?" selected":"")+'>Facebook</option><option value="threads"'+(scrapeFormState.sourceChannel==="threads"?" selected":"")+'>Threads</option><option value="linkedin"'+(scrapeFormState.sourceChannel==="linkedin"?" selected":"")+'>LinkedIn (manual bookmarklet)</option><option value="tiktok"'+(scrapeFormState.sourceChannel==="tiktok"?" selected":"")+'>TikTok</option></select>'+
    ((scrapeFormState.sourceChannel==="maps"||scrapeFormState.sourceChannel==="google")?'<label for="scrapeCity">Kota</label><input id="scrapeCity" value="'+esc(scrapeFormState.city||"")+'" placeholder="Nama kota, bila perlu">':"")+
    pickerHtml+
    '<label for="scrapeDesc">Perintah dan deskripsi yang akan discrape</label><textarea id="scrapeDesc" placeholder="Contoh: cafe daerah Ketintang Surabaya. Untuk WhatsApp grup atau kontak boleh kosong, cukup pilih lalu tekan Scrape.">'+esc(scrapeFormState.description)+'</textarea>'+
    '<label><input type="checkbox" id="scrapeForce" style="width:auto;min-height:auto"'+(scrapeFormState.force?" checked":"")+'> Force scrape langsung dari URL publik</label>'+
    '<label><input type="checkbox" id="scrapeRisk" style="width:auto;min-height:auto"'+(scrapeFormState.risk?" checked":"")+'> Risiko saya tanggung</label>'+
    '<p id="scrapeMsg" class="'+esc(scrapeFormState.messageClass)+'" aria-live="polite">'+esc(scrapeFormState.message)+'</p><button class="primary" id="scrapeBtn" type="button">Scrape</button>');

  var acctData=acctDataEarly;
  var kindLabels={contacts:"Kontak",groups:"Grup",channels:"Channel"};
  var acctRows=acctData.accounts.map(function(a){
    var counts=a.counts||{contacts:0,groups:0,channels:0};
    var buttons=["contacts","groups","channels"].map(function(kind){
      return '<button class="plain" type="button" data-acct-kind="'+kind+'" data-acct-channel="'+a.channel+'" data-acct-id="'+a.id+'">'+kindLabels[kind]+" ("+(counts[kind]||0)+")</button>";
    }).join("");
    if(!a.connected){
      return '<div class="acct-row off"><button class="acct-head" type="button" data-acct-toggle="'+a.channel+'" aria-expanded="false" aria-controls="acctBody-'+a.channel+'" aria-label="'+esc(a.channelName)+", "+esc(a.statusLabel)+'. Buka detail"><span class="name">'+esc(a.channelName)+'</span><span class="acct-status off">'+esc(a.statusLabel)+'</span><span class="acct-chev" aria-hidden="true">›</span></button>'+
      '<div class="acct-body" id="acctBody-'+a.channel+'" hidden><div class="sub">'+esc(a.accountLabel||a.label||"")+" · batas "+a.limit+' akun</div><button class="plain" type="button" data-acct-link="'+a.channel+'">Tautkan di Setting</button></div></div>';
    }
    return '<div class="acct-row"><div class="top"><div><div class="name">'+esc(a.channelName)+'</div><div class="sub">'+esc(a.accountLabel||a.label||"")+" · batas "+a.limit+" akun</div>"+
    (a.syncedAt?'<div class="sub">Sinkron terakhir '+new Date(a.syncedAt).toLocaleString("id-ID")+"</div>":"")+
    '</div><span class="acct-status on">'+esc(a.statusLabel)+"</span></div>"+
    '<div class="acct-actions">'+buttons+
    '<button class="plain" type="button" data-acct-sync="'+a.id+'" data-acct-channel="'+a.channel+'">Sinkronkan</button>'+
    (a.channel==="whatsapp"?'<button class="plain" type="button" data-acct-import="'+a.id+'" data-acct-channel="'+a.channel+'">Impor kontak ponsel</button>':"")+
    "</div></div>";
  }).join("");
  var acctDetailHtml="";
  if(accountSel.detail){
    var d=accountSel.detail;
    var cap=d.capability||{};
    var entryRows=(d.entries||[]).map(function(e){
      var meta=d.kind==="contacts"?(e.contactMasked||"Belum ada nomor atau email"):(e.memberCount!=null?e.memberCount+" anggota":e.followerCount!=null?e.followerCount+" pengikut":e.description||"");
      var check=d.kind==="contacts"?'<input type="checkbox" class="row-check acct-contact-check" value="'+esc(e.id)+'"'+(accountSel.selectedContacts[e.id]?" checked":"")+' aria-label="Pilih kontak '+esc(e.name)+'">':"";
      var choose=d.kind!=="contacts"?'<span class="chev" aria-hidden="true">›</span>':"";
      return '<div class="acct-entry" '+(d.kind!=="contacts"?'role="button" tabindex="0" data-acct-choose="'+esc(e.id)+'" data-acct-name="'+esc(e.name)+'"':"")+'>'+check+'<span class="grow"><span class="nm">'+esc(e.name)+'</span><br><span class="mt">'+esc(meta)+"</span></span>"+choose+"</div>";
    }).join("");
    acctDetailHtml='<div class="acct-detail"><h3>'+esc(d.channelName||d.channel)+" · "+kindLabels[d.kind]+" ("+d.total+")</h3>"+
    '<div class="acct-kind-tabs">'+["contacts","groups","channels"].map(function(kind){return '<button type="button" data-acct-kind="'+kind+'" data-acct-channel="'+d.channel+'" data-acct-id="'+d.accountId+'" class="'+(d.kind===kind?"active":"")+'">'+kindLabels[kind]+"</button>"}).join("")+"</div>"+
    '<label for="acctSearch">Cari</label><input id="acctSearch" type="search" autocomplete="off" value="'+esc(accountSel.query)+'" placeholder="Nama grup, channel, atau kontak">'+
    '<button class="plain" type="button" id="acctSearchBtn">Cari</button>'+
    (cap.note?'<p class="muted">'+esc(cap.note)+(cap.nextStep?" "+esc(cap.nextStep):"")+"</p>":"")+
    (d.error?'<p class="err">'+esc(d.error)+"</p>":"")+
    (entryRows?'<div class="acct-entries">'+entryRows+"</div>":'<div class="empty">Belum ada daftar di sini. '+(d.syncedAt?"Hasil sinkron terakhir kosong untuk bagian ini.":"Tekan Sinkronkan pada akun ini dulu.")+"</div>")+
    (d.kind==="contacts"&&entryRows?'<button class="save-pastel" type="button" id="acctCandidatesBtn">Jadikan kandidat</button>':"")+
    (d.kind!=="contacts"&&entryRows?'<p class="muted">Tekan satu baris untuk mengisi sumber scrape, lalu tekan Scrape.</p>':"")+
    "</div>";
  }
  var acctPanel='<section class="acct-panel" aria-label="Akun Terhubung"><h2>Akun Terhubung</h2>'+
  '<p id="acctMsg" class="'+esc(accountSel.msgClass)+'" aria-live="polite">'+esc(accountSel.msg)+"</p>"+
  '<input type="file" id="phoneContactsFile" accept=".vcf,.csv,text/vcard,text/csv" hidden aria-hidden="true" tabindex="-1">'+
  '<div class="acct-list">'+acctRows+"</div>"+acctDetailHtml+"</section>";
  left=acctPanel+left;
  var disc=r.discovery||{sources:[],candidates:[],jobs:[],usage:{creditsUsed:0}};
  var latestJob=disc.jobs&&disc.jobs[0];
  var discCandidates=latestJob&&discoveryJobVisible(latestJob)?disc.candidates.filter(function(c){return c.jobId===latestJob.id}):[];
  var discHtml='<div class="card" style="margin-bottom:18px"><h3>Pencarian leads</h3>'+
  '<p class="muted">Kredit pencarian bulan ini terpakai '+(disc.usage?disc.usage.creditsUsed:0)+(disc.usage&&disc.usage.creditLimit?" dari "+disc.usage.creditLimit:"")+'.</p>'+
  '<fieldset><legend>Sumber</legend>'+disc.sources.map(function(src){return '<label><input type="checkbox" class="discSrc" value="'+src.id+'" style="width:auto;min-height:auto"'+((discFormState.sources?discFormState.sources.indexOf(src.id)>=0:["instagram","x","google_maps","web_public"].indexOf(src.id)>=0)?" checked":"")+'> '+esc(src.name)+' <span class="muted">'+esc(src.label)+'</span></label>'}).join("")+'</fieldset>'+
  '<label for="discKeyword">Kata kunci atau niche</label><input id="discKeyword" placeholder="Contoh: restoran, klinik kecantikan, @username" value="'+esc(discFormState.keyword)+'">'+
  '<label for="discLocation">Lokasi</label><input id="discLocation" placeholder="Surabaya" value="'+esc(discFormState.location)+'">'+
  '<label for="discNiche">Niche atau kategori</label><input id="discNiche" placeholder="kuliner" value="'+esc(discFormState.niche)+'">'+
  '<label for="discUrl">URL publik untuk web publik atau force</label><input id="discUrl" type="url" placeholder="https://" value="'+esc(discFormState.url)+'">'+
  '<label for="discFollowersMin">Follower minimum</label><input id="discFollowersMin" type="number" min="0">'+
  '<label for="discFollowersMax">Follower maksimum</label><input id="discFollowersMax" type="number" min="0">'+
  '<label for="discEngagement">Interaksi minimum (persen)</label><input id="discEngagement" type="number" min="0" step="0.1">'+
  '<label for="discVolume">Target jumlah per sumber</label><input id="discVolume" type="number" value="'+esc(discFormState.volume)+'" min="1" max="5000">'+
  '<label for="discMode">Jalur</label><select id="discMode"><option value="official">Resmi, API atau akun tertaut</option><option value="apify">Apify dengan token saya</option><option value="force">URL publik langsung</option></select>'+

  '<label><input type="checkbox" id="discEnrich" style="width:auto;min-height:auto" checked> Lengkapi kontak dari website publik lead</label>'+
  '<label><input type="checkbox" id="discHasWebsite" style="width:auto;min-height:auto"> Hanya yang punya website</label>'+
  '<label><input type="checkbox" id="discHasPhone" style="width:auto;min-height:auto"> Hanya yang punya telepon</label>'+
  '<label><input type="checkbox" id="discHasEmail" style="width:auto;min-height:auto"> Hanya yang punya email</label>'+
  '<label><input type="checkbox" id="discRisk" style="width:auto;min-height:auto"> Saya paham risiko jalur Apify atau URL langsung</label>'+
  '<p id="discEstimate" class="muted"></p><button class="plain" id="discEstimateBtn">Perkirakan volume dan kredit</button> <button class="primary" id="discRun">Cari leads</button><p id="discMsg"></p>'+
  (latestJob?'<p class="muted">Job terakhir: '+esc(latestJob.state)+' · mentah '+latestJob.raw+' · kandidat '+latestJob.kept+' · duplikat '+latestJob.duplicates+' · opt-out disaring '+latestJob.suppressed+' · kredit '+latestJob.creditsUsed+'</p>'+(latestJob.reasons||[]).map(function(x){return '<p class="muted">'+esc(x.source)+': '+esc(x.reason)+'</p>'}).join(""):"")+
  (discCandidates.length?'<table><tr><th>Nama</th><th>Kontak</th><th>Sumber</th><th>Follower</th><th class=num>Skor</th><th>Status</th><th>Aksi</th></tr>'+discCandidates.map(function(c){return '<tr><td>'+esc(c.name||c.handle)+'</td><td>'+esc(c.phone||c.email||c.website)+'</td><td>'+esc(c.source)+'</td><td>'+esc(c.followers==null?"-":c.followers)+'</td><td class=num>'+scoreUi(c.score)+'</td><td>'+esc(c.state)+'</td><td><button class="plain" data-disc-keep="'+c.id+'">Simpan</button><button class="plain danger" data-disc-reject="'+c.id+'">Tolak</button></td></tr>'}).join("")+'</table>'+
  '<label for="discDest">Tujuan kandidat tersimpan</label><select id="discDest"><option value="database">Database</option><option value="segment">Database dan segmen</option><option value="campaign">Segmen dan campaign draf approval</option><option value="export">Ekspor CSV kandidat</option></select>'+
  '<label for="discSegmentName">Nama segmen atau campaign</label><input id="discSegmentName" placeholder="Discovery restoran Surabaya">'+
  '<button class="primary" id="discCommit">Masukkan kandidat</button>':"")+'</div>';
  var counts=r.counts||{scrapeCandidates:previewJob?previewJob.candidates.filter(function(c){return !c.saved}).length:0,leads:r.total||r.leads.length,databases:r.segments.length,deletedLeads:(r.deletedLeads||[]).length};
  var pickerSelectedEarly=Object.keys(scrapePicker.selected).filter(function(k){return scrapePicker.selected[k]}).length;
  if(candidateGatePending()||pickerSelectedEarly>0||scrapePicker.allFiltered)counts=Object.assign({},counts,{scrapeCandidates:0});
  if(!databaseTab)databaseTab=counts.scrapeCandidates?"scrape":"leads";
  var tabsHtml='<div class="db-tabs" role="tablist" aria-label="Menu Database">'+
  [["scrape","Hasil scrape",counts.scrapeCandidates],["leads","Leads",counts.leads],["database","Database",counts.databases]].map(function(t){
    return '<button type="button" role="tab" aria-selected="'+(databaseTab===t[0])+'" class="'+(databaseTab===t[0]?"active":"")+'" data-db-tab="'+t[0]+'">'+t[1]+" ("+t[2]+")</button>";
  }).join("")+"</div>"+(databaseMsg?'<p class="muted" aria-live="polite">'+esc(databaseMsg)+"</p>":"");
  var leadsBulkHtml='<div class="bulkbar"><div class="bulk-left"><label class="bulk-select"><input type="checkbox" class="row-check" id="leadSelectAll"> Pilih semua</label>'+
  '<span class="count" id="leadSelCount">0 terpilih</span><span class="muted">Pilihan hanya baris tampil.</span></div><div class="bulk-actions">'+
  '<label for="leadStageSel">Ubah status</label><select id="leadStageSel"><option value="cold">Cold</option><option value="warm">Warm</option><option value="hot">Hot</option><option value="tunda">Tunda</option><option value="blokir">Blokir</option></select>'+
  '<button class="plain" id="leadStageBtn" type="button" disabled>Ubah status terpilih</button>'+
  '<button class="plain danger" id="leadDeleteBatchBtn" type="button" disabled>Hapus Batch (0)</button></div></div>';
  var segmentBulkHtml='<div class="bulkbar"><div class="bulk-left"><label class="bulk-select"><input type="checkbox" class="row-check" id="segmentSelectAll"> Pilih semua</label>'+
  '<span class="count" id="segmentSelCount">0 terpilih</span></div><div class="bulk-actions">'+
  '<button class="plain danger" id="segmentDeleteBatchBtn" type="button" disabled>Hapus Batch (0)</button></div></div>';
  var pickerSelectedCount=Object.keys(scrapePicker.selected).filter(function(k){return scrapePicker.selected[k]}).length;
  var candidateGateIsPending=candidateGatePending()||pickerSelectedCount>0||scrapePicker.allFiltered;
  var candidateEmptyHtml='<div class="empty" id="candidateEmpty"'+(candidateGateIsPending?"":' hidden')+'>Kandidat kosong. Sumber atau target scrape aktif, tekan Scrape untuk memuat kandidat baru.</div>';
  var scrapeTabHtml=candidateEmptyHtml+(candidateGateIsPending?"":previewHtml||'<div class="empty">Belum ada hasil scrape. Jalankan scrape di panel kiri.</div>');
  var leadsTabHtml='<div class="filters">'+
  '<div><label for="fCampaign">Campaign penangan</label><select id="fCampaign">'+campOpts+'</select></div>'+
  '<div><label for="fSearch">Cari lead</label><input id="fSearch" value="'+esc(search)+'"></div>'+
  '<button class="plain" id="applyFilter">Terapkan filter</button><button class="plain" type="button" id="exportCsv">Ekspor Database</button></div>'+leadsBulkHtml+
  (rows?'<div class="tablewrap"><table><thead><tr><th scope="col">Pilih</th><th scope="col">Nama</th><th scope="col">Telepon atau email</th><th scope="col">Kota</th><th scope="col">Tahapan</th><th scope="col" class=num>Skor</th><th scope="col">Detail</th></tr></thead><tbody>'+rows+"</tbody></table></div>":
    emptyHtml("Belum ada lead pada filter ini. Ubah filter, atau scrape dan impor dari tab Hasil scrape.","clearLeadFilter","Hapus filter"))+
  '<div class="card" style="margin-top:18px"><h3>Database dari leads</h3>'+
  '<div class="dropzone" id="dropZone"><p>Tarik file CSV atau XLSX ke sini</p>'+
  '<input type="file" id="csvFile" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden aria-hidden="true" tabindex="-1">'+
  '<span id="selectedFile" class="muted" aria-live="polite">Belum ada file dipilih</span></div>'+
  '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:14px"><button class="primary" type="button" id="pickCsv" style="flex:1 1 220px;max-width:340px;min-height:48px">Import Database</button>'+
  '<button class="plain" type="button" id="saveLeadsDbBtn" style="flex:1 1 220px;max-width:340px;min-height:48px">Simpan ke Database</button></div>'+
  '<div id="saveDbDialog" hidden role="dialog" aria-label="Simpan ke Database" style="margin-top:16px;border:1px solid var(--line);border-radius:14px;padding:18px">'+
  '<h3>Simpan ke Database</h3><p id="saveDbScope" aria-live="polite"></p>'+
  '<label for="saveDbName">Nama database</label><input id="saveDbName" placeholder="Contoh: Restoran Surabaya">'+
  '<label for="saveDbProgram">Nama program terkait</label><input id="saveDbProgram" placeholder="Contoh: Promo kuliner Ramadan">'+
  '<p id="saveDbMsg" aria-live="polite"></p><div style="display:flex;gap:12px;flex-wrap:wrap"><button class="primary" type="button" id="saveDbConfirm" style="min-height:48px">Simpan</button><button class="plain" type="button" id="saveDbCancel" style="min-height:48px">Batal</button></div></div>'+
  '<div id="importPreview" class="muted" aria-live="polite"></div>'+
  '<p id="importMsg"></p></div>'+discHtml+'<div class="card" style="margin-top:18px">'+crawlBlockHtml(r.crawl,"db")+'<label for="crawlSeedUrls">URL publik tambahan, satu per baris</label><textarea id="crawlSeedUrls" placeholder="https://contoh-usaha.id/kontak"></textarea><div class="proj-actions"><button type="button" class="primary" style="min-height:44px" id="crawlPreviewBtn">Buat pratinjau sumber dari brief</button></div><p id="crawlMsg" aria-live="polite"></p></div>';

  var cap=r.capabilities||{capabilities:[],jobs:[]};
  var val=r.validation||{total:0,fresh:0,stale:0,invalid:0,unchecked:0};
  var capHtml='<div class="card" style="margin-top:18px"><h3>Pekerjaan dan lengkapi data</h3>'+
  '<p class="muted">Kontak segar '+val.fresh+' dari '+val.total+' lead. Perlu cek ulang '+val.stale+', belum dicek '+val.unchecked+', tidak valid '+val.invalid+'. Status kontak berlaku 30 hari.</p>'+
  '<button class="plain" id="revalidateBtn" type="button">Cek ulang kontak semua lead</button> <span id="revalidateMsg" aria-live="polite"></span>'+
  '<label for="capSelect">Pekerjaan</label><select id="capSelect">'+cap.capabilities.map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>'}).join("")+'</select>'+
  '<p class="muted" id="capPlain">'+esc(cap.capabilities[0]?cap.capabilities[0].plain:"")+'</p>'+
  '<label for="capUrls">Website usaha, satu per baris</label><textarea id="capUrls" placeholder="https://contoh-usaha.id"></textarea>'+
  '<label for="capCsv">Atau isi CSV untuk Lengkapi daftar CSV</label><textarea id="capCsv" placeholder="name,website"></textarea>'+
  '<p id="capEstimate" aria-live="polite"></p><button class="plain" id="capEstimateBtn" type="button">Perkirakan kredit</button> <button class="primary" id="capRunBtn" type="button">Jalankan pekerjaan</button><p id="capMsg" aria-live="polite"></p>'+
  (cap.jobs.length?cap.jobs.map(function(j){return '<div class="funnel-row"><span>'+esc(j.verdict)+'</span><span>'+(j.state==="running"||j.state==="queued"?'<button class="plain" data-cap-cancel="'+j.id+'">Berhenti</button>':"")+(j.state==="cancelled"||j.state==="partial"||j.state==="failed"?'<button class="plain" data-cap-resume="'+j.id+'">Lanjutkan</button>':"")+'<button class="plain" data-cap-csv="'+j.id+'">Unduh hasil CSV</button></span></div>'}).join(""):'<p class="muted">Belum ada pekerjaan. Pekerjaan bisa ditinggal, hasilnya tetap tersimpan.</p>')+'</div>';
  var databaseTabHtml='<div class="card"><h3>Database</h3>'+segmentBulkHtml+
  '<div class="card"><h3>Segmentasi AI</h3><label for="aiSegmentGoal">Tujuan segmen</label><input id="aiSegmentGoal" placeholder="Lead paling siap dihubungi"><button class="plain" id="aiSegmentBtn" type="button">Buat segmen AI</button><p id="aiSegmentMsg"></p></div>'+
  (r.segments.length?r.segments.map(function(seg){return '<div class="funnel-row"><span><label style="display:inline;margin:0"><input type="checkbox" class="row-check segment-check" value="'+seg.id+'" aria-label="Pilih database '+esc(seg.name)+'"> '+esc(seg.name)+'</label> · '+(seg.leadCount??seg.leadIds.length)+' lead</span><button class="plain danger" data-del-seg="'+seg.id+'" data-name="'+esc(seg.name)+'">Hapus database</button></div>'}).join(""):'<p class="muted">Belum ada database.</p>')+
  '<p id="segMsg"></p></div>';
  var readMode=false;
  viewState=captureDatabaseView();
  $("page").innerHTML='<div class="split'+(readMode?" read-mode":"")+'"><section class="pane" tabindex="0" aria-label="Kolom kiri">'+left+"</section>"+
  '<section class="pane" tabindex="0" aria-label="Kolom kanan">'+(readMode?identityPanel(r.identity,databaseTab==="leads"?"Leads":"Database",""):"")+tabsHtml+(databaseTab==="scrape"?scrapeTabHtml:databaseTab==="database"?databaseTabHtml+capHtml:leadsTabHtml)+"</section></div>";
  document.querySelectorAll("button[data-lead-detail]").forEach(function(b){b.onclick=function(){var row=$("leadDetail-"+b.dataset.leadDetail);var open=row.hidden;row.hidden=!open;b.setAttribute("aria-expanded",String(open));b.textContent=open?"Tutup detail":"Detail"}});
  wirePaidForms(renderDatabase);
  var clearF=$("clearLeadFilter");if(clearF)clearF.onclick=function(){databaseMsg="Filter dihapus.";renderDatabase()};
  document.querySelectorAll("button[data-db-tab]").forEach(function(b){b.onclick=function(){
    if($("discKeyword")){discFormState={keyword:$("discKeyword").value,location:$("discLocation").value,niche:$("discNiche").value,url:$("discUrl").value,volume:$("discVolume").value,mode:$("discMode").value,sources:Array.from(document.querySelectorAll(".discSrc:checked")).map(function(x){return x.value})};}
    databaseTab=b.dataset.dbTab;databaseMsg="";renderDatabase()}});
  if($("applyFilter"))$("applyFilter").onclick=function(){databaseMsg="Pilihan dibersihkan karena filter berubah.";renderDatabase()};
  wireExport();
  var aiSeg=$("aiSegmentBtn");if(aiSeg)aiSeg.onclick=async function(){aiSeg.disabled=true;$("aiSegmentMsg").textContent="Membuat segmen…";var res=await api("/v1/database/segment/ai",{method:"POST",body:{goal:$("aiSegmentGoal").value},timeout:90000});if(res.error){$("aiSegmentMsg").textContent="Gagal: "+plainError(res.error);$("aiSegmentMsg").className="err";aiSeg.disabled=false;return}renderDatabase()};
  document.querySelectorAll("button[data-del-seg]").forEach(function(b){b.onclick=async function(){
    if(!await askDialog("Hapus database "+b.dataset.name+"?","Lead tetap ada. Campaign yang memakai database ini tetap tercatat.","Hapus database"))return;
    var res=await api("/v1/database/segment/"+b.dataset.delSeg+"/delete",{method:"POST",body:{}});
    if(res.error){$("segMsg").textContent="Gagal: "+plainError(res.error);return}
    renderDatabase();
  }});
  async function loadScrapePicker(){
    var kind=pickerKind(scrapeFormState.sourceChannel),chan=pickerChannel(scrapeFormState.sourceChannel);
    if(!kind||!chan)return;
    var acct=(acctData.accounts||[]).filter(function(a){return a.channel===chan&&a.connected})[0];
    if(!acct)return;
    scrapePicker.loading=true;
    var seq=++pickerLoadSeq,queryAtStart=scrapePicker.query||"";
    var scope=kind==="contacts"?"&scope=outside_group":"";
    var res=await api("/v1/database/accounts/"+chan+"/"+encodeURIComponent(acct.id)+"/"+kind+"?q="+encodeURIComponent(queryAtStart)+"&limit=500"+scope);
    if(seq!==pickerLoadSeq)return;
    scrapePicker.loading=false;
    if(res.error){scrapePicker.msg="Gagal memuat daftar: "+(res.message||plainError(res.error));await renderDatabase();return}
    scrapePicker.entries=res.entries||[];scrapePicker.total=res.total||0;
    if(kind==="groups"&&scrapeFormState.groupId&&scrapePicker.entries.some(function(e){return e.id===scrapeFormState.groupId}))scrapePicker.selected[scrapeFormState.groupId]=true;
    scrapePicker.loadedFor=scrapeFormState.sourceChannel+":"+acct.id+":"+scrapePicker.query;
    scrapePicker.msg=res.total?res.total+(kind==="groups"?" grup":" kontak di luar grup")+" ditemukan. Pilih lalu tekan Scrape.":(res.error||"Daftar kosong. Tekan Sinkronkan.");
    await renderDatabase();
  }
  var sourceSel=$("sourceChannel");
  if(sourceSel)sourceSel.onchange=function(){
    if(pickerSearchTimer){clearTimeout(pickerSearchTimer);pickerSearchTimer=null}
    scrapeFormState.sourceChannel=sourceSel.value;
    scrapeFormState.city=$("scrapeCity")?$("scrapeCity").value:(scrapeFormState.city||"");
    scrapeFormState.description=$("scrapeDesc")?$("scrapeDesc").value:"";
    scrapePicker={loadedFor:"",entries:[],total:0,query:"",selected:{},allFiltered:false,msg:"",loading:false};
    scrapeFormState.groupId="";scrapeFormState.groupIds=[];scrapeFormState.contactIds=[];scrapeFormState.contactScope="";scrapeFormState.groupChannel="";
    candidatePending(scrapeFormState.sourceChannel+":");databaseTab="scrape";
    renderDatabase();
  };
  if(pickerKind(scrapeFormState.sourceChannel)&&scrapePicker.loadedFor.indexOf(scrapeFormState.sourceChannel+":")!==0&&!scrapePicker.loading){
    var pickAcctNow=(acctData.accounts||[]).filter(function(a){return a.channel===pickerChannel(scrapeFormState.sourceChannel)&&a.connected})[0];
    if(pickAcctNow)setTimeout(loadScrapePicker,0);
  }
  var pickSearchBtn=$("pickSearchBtn"),pickSearch=$("pickSearch");
  var runPickSearch=function(){
    if(pickerSearchTimer){clearTimeout(pickerSearchTimer);pickerSearchTimer=null}
    var q=pickSearch?pickSearch.value:"";
    if(q!==scrapePicker.query&&scrapePicker.allFiltered){
      /* "All filtered" belonged to the old keyword. Keep the explicit
         checks, drop the all-filtered flag so counts stay true. */
      scrapePicker.allFiltered=false;
    }
    scrapePicker.query=q;scrapePicker.loadedFor="";loadScrapePicker();
  };
  if(pickSearchBtn)pickSearchBtn.onclick=runPickSearch;
  if(pickSearch){
    pickSearch.oninput=function(){
      if(pickSearch.value!==scrapePicker.query&&scrapePicker.allFiltered)scrapePicker.allFiltered=false;
      scrapePicker.query=pickSearch.value;
      if(pickerSearchTimer)clearTimeout(pickerSearchTimer);
      pickerSearchTimer=setTimeout(runPickSearch,250);
    };
    pickSearch.onkeydown=function(ev){
      if(ev.key==="Enter"){ev.preventDefault();runPickSearch()}
    };
  }
  var pickSyncBtn=$("pickSyncBtn");
  if(pickSyncBtn)pickSyncBtn.onclick=async function(){
    var chan=pickerChannel(scrapeFormState.sourceChannel);
    var acct=(acctData.accounts||[]).filter(function(a){return a.channel===chan&&a.connected})[0];
    if(!acct)return;
    pickSyncBtn.disabled=true;pickSyncBtn.setAttribute("aria-busy","true");pickSyncBtn.textContent="Menyinkronkan…";
    var res=await api("/v1/database/accounts/"+chan+"/"+encodeURIComponent(acct.id)+"/sync",{method:"POST",body:{},timeout:180000});
    scrapePicker.msg=res.error?("Gagal: "+(res.message||plainError(res.error))):res.verdict;
    scrapePicker.loadedFor="";await loadScrapePicker();
  };
  var pickAll=$("pickAll");
  if(pickAll)pickAll.onchange=function(){
    scrapePicker.allFiltered=pickAll.checked;
    scrapePicker.entries.forEach(function(e){scrapePicker.selected[e.id]=pickAll.checked});
    var c=$("pickCount");if(c)c.textContent=pickAll.checked?scrapePicker.total+" terpilih, semua hasil filter":Object.keys(scrapePicker.selected).filter(function(k){return scrapePicker.selected[k]}).length+" terpilih";
    document.querySelectorAll(".pick-check").forEach(function(x){x.checked=pickAll.checked});
    candidatePending();
    if(databaseTab!=="scrape"){databaseTab="scrape";renderDatabase();return}
    var cp=$("candidateResults");if(cp)cp.hidden=true;
    var ce=$("candidateEmpty");if(ce)ce.hidden=false;
    var tb=document.querySelector('[data-db-tab="scrape"]');if(tb)tb.textContent="Hasil scrape (0)";
  };
  document.querySelectorAll(".pick-check").forEach(function(x){x.onchange=function(){
    scrapePicker.selected[x.value]=x.checked;
    if(!x.checked)scrapePicker.allFiltered=false;
    var pa=$("pickAll");if(pa)pa.checked=scrapePicker.allFiltered;
    var c=$("pickCount");if(c)c.textContent=Object.keys(scrapePicker.selected).filter(function(k){return scrapePicker.selected[k]}).length+" terpilih";
    candidatePending();
    if(databaseTab!=="scrape"){databaseTab="scrape";renderDatabase();return}
    var cp=$("candidateResults");if(cp)cp.hidden=true;
    var ce=$("candidateEmpty");if(ce)ce.hidden=false;
    var tb=document.querySelector('[data-db-tab="scrape"]');if(tb)tb.textContent="Hasil scrape (0)";
  }});
  $("scrapeBtn").onclick=async function(){
    var btn=$("scrapeBtn"),msg=$("scrapeMsg"),desc=$("scrapeDesc").value.trim();
    var pickIds=Object.keys(scrapePicker.selected).filter(function(k){return scrapePicker.selected[k]});
    var pickNames=scrapePicker.entries.filter(function(e){return scrapePicker.selected[e.id]}).map(function(e){return e.name});
    var isPicker=!!pickerKind($("sourceChannel").value);
    var pickAcct=(acctData.accounts||[]).filter(function(a){return a.channel===pickerChannel($("sourceChannel").value)&&a.connected})[0];
    scrapeFormState={sourceChannel:$("sourceChannel").value,groupChannel:pickNames.length?pickNames.join(", "):(isPicker?"":($("scrapeCity")?$("scrapeCity").value:(scrapeFormState.groupChannel||""))),city:$("scrapeCity")?$("scrapeCity").value:(scrapeFormState.city||""),description:$("scrapeDesc").value,force:pickerKind($("sourceChannel").value)?false:$("scrapeForce").checked,risk:$("scrapeRisk").checked,message:"",messageClass:"muted",accountId:pickAcct?pickAcct.id:(scrapeFormState.accountId||""),groupId:pickIds[0]||scrapeFormState.groupId||"",groupIds:pickerKind($("sourceChannel").value)==="groups"?pickIds:[],contactIds:pickerKind($("sourceChannel").value)==="contacts"?pickIds:[],contactScope:scrapePicker.allFiltered?(pickerKind($("sourceChannel").value)==="contacts"?"all_filtered":""):""};
    if(isPicker&&!pickIds.length&&!scrapePicker.allFiltered){msg.textContent=pickerKind(scrapeFormState.sourceChannel)==="groups"?"Pilih grup dari daftar dulu, lalu tekan Scrape.":"Pilih kontak dari daftar dulu, lalu tekan Scrape.";msg.className="err";scrapeFormState.message=msg.textContent;scrapeFormState.messageClass="err";return}
    if(!desc&&!isPicker){msg.textContent="Isi perintah dan deskripsi dulu, misalnya cafe daerah Ketintang Surabaya.";msg.className="err";scrapeFormState.message=msg.textContent;scrapeFormState.messageClass="err";return}
    if(!desc)desc=pickNames.join(", ")||scrapeFormState.sourceChannel;
    btn.disabled=true;btn.setAttribute("aria-busy","true");btn.textContent="Mencari…";
    msg.textContent=scrapeFormState.sourceChannel==="maps"||scrapeFormState.sourceChannel==="google"?"Mencari tempat…":"Menjalankan scrape…";msg.className="muted";
    var kind=scrapeFormState.sourceChannel==="maps"?"maps":"social";
    var res=await api("/v1/database/scrape",{method:"POST",timeout:180000,body:{kind:kind,sourceChannel:scrapeFormState.sourceChannel,groupChannel:scrapeFormState.groupChannel,description:desc,query:desc,city:scrapeFormState.city||"",force:scrapeFormState.force,riskAck:scrapeFormState.risk,url:desc,preview:true,accountId:scrapeFormState.accountId||"",groupId:scrapeFormState.groupId||"",groupIds:scrapeFormState.groupIds||[],contactIds:scrapeFormState.contactIds||[],contactScope:scrapeFormState.contactScope||"",contactQuery:scrapePicker.query||""}});
    btn.disabled=false;btn.removeAttribute("aria-busy");btn.textContent="Scrape";
    if(res.error||!res.job){msg.textContent="Gagal: "+plainError(res.error||"")+". Form tetap tersimpan, tekan Scrape untuk coba lagi.";msg.className="err";scrapeFormState.message=msg.textContent;scrapeFormState.messageClass="err";return}
    var job=res.job;
    msg.textContent=job.state==="preview"?("Selesai: "+job.found+" ditemukan, "+job.invalid+" tanpa kontak. Periksa Hasil scrape lalu tekan Simpan Leads. "+(job.reason||"")):job.state==="done"?("Selesai: "+job.found+" ditemukan, "+job.added+" lead masuk, "+job.duplicates+" duplikat, "+job.invalid+" tanpa kontak. "+(job.reason||"")):((job.reason||"Scrape berhenti.")+" Form tetap tersimpan.");
    msg.className=job.state==="failed"?"err":"muted";
    scrapeFormState.message=msg.textContent;scrapeFormState.messageClass=msg.className;databaseTab="scrape";
    if(job.state==="preview"||job.state==="done")candidateDone(job.id,"scrape");else candidatePending();
    scrapePicker.selected={};scrapePicker.allFiltered=false;
    await renderDatabase();
  };

  document.querySelectorAll("button[data-acct-toggle]").forEach(function(b){b.onclick=function(){
    var body=document.getElementById("acctBody-"+b.dataset.acctToggle);
    var open=b.getAttribute("aria-expanded")==="true";
    b.setAttribute("aria-expanded",open?"false":"true");
    if(body)body.hidden=open;
  }});
  document.querySelectorAll("button[data-acct-link]").forEach(function(b){b.onclick=function(){page="setting";settingTab="channel";channelTab=b.dataset.acctLink;renderRail();renderPage()}});
  document.querySelectorAll("button[data-acct-sync]").forEach(function(b){b.onclick=async function(){
    b.disabled=true;b.setAttribute("aria-busy","true");b.textContent="Menyinkronkan…";
    accountSel.msg="Menyinkronkan akun…";accountSel.msgClass="muted";var m=$("acctMsg");if(m)m.textContent=accountSel.msg;
    var res=await api("/v1/database/accounts/"+b.dataset.acctChannel+"/"+encodeURIComponent(b.dataset.acctSync)+"/sync",{method:"POST",body:{},timeout:180000});
    accountSel.msg=res.error?("Gagal: "+(res.message||plainError(res.error))):res.verdict;
    accountSel.msgClass=res.error||res.ok===false?"err":"muted";
    if(!res.error&&res.ok){accountSel.channel=b.dataset.acctChannel;accountSel.accountId=b.dataset.acctSync;await loadAccountDetail(accountSel.kind||"contacts",true);return}
    await renderDatabase();
  }});
  document.querySelectorAll("button[data-acct-import]").forEach(function(b){b.onclick=function(){
    var input=$("phoneContactsFile");if(!input)return;
    input.onchange=async function(){
      var file=input.files&&input.files[0];input.value="";if(!file)return;
      b.disabled=true;b.setAttribute("aria-busy","true");b.textContent="Mengimpor…";
      accountSel.msg="Membaca kontak ponsel dari file…";accountSel.msgClass="muted";var m=$("acctMsg");if(m)m.textContent=accountSel.msg;
      var content=await file.text();
      var res=await api("/v1/database/accounts/"+b.dataset.acctChannel+"/"+encodeURIComponent(b.dataset.acctImport)+"/import-contacts",{method:"POST",body:{filename:file.name,content:content},timeout:120000});
      accountSel.msg=res.error?("Gagal: "+(res.message||plainError(res.error))):res.verdict;
      accountSel.msgClass=res.error?"err":"muted";
      await renderDatabase();
    };
    input.click();
  }});
  async function loadAccountDetail(kind,skipRender){
    var seq=++accountLoadSeq;
    var res=await api("/v1/database/accounts/"+accountSel.channel+"/"+encodeURIComponent(accountSel.accountId)+"/"+kind+"?q="+encodeURIComponent(accountSel.query||"")+"&limit=500");
    if(seq!==accountLoadSeq)return;
    if(res.error){accountSel.msg="Gagal: "+(res.message||plainError(res.error));accountSel.msgClass="err";await renderDatabase();return}
    var acct=(acctData.accounts||[]).find(function(a){return a.id===accountSel.accountId});
    res.channelName=acct?acct.channelName:res.channel;
    accountSel.detail=res;accountSel.kind=kind;
    await renderDatabase();
  }
  document.querySelectorAll("button[data-acct-kind]").forEach(function(b){b.onclick=async function(){
    if(accountSel.channel!==b.dataset.acctChannel||accountSel.accountId!==b.dataset.acctId)accountSel.selectedContacts={};
    accountSel.channel=b.dataset.acctChannel;accountSel.accountId=b.dataset.acctId;accountSel.query="";
    b.disabled=true;b.setAttribute("aria-busy","true");
    await loadAccountDetail(b.dataset.acctKind);
  }});
  var acctSearchBtn=$("acctSearchBtn"),acctSearch=$("acctSearch");
  var runAcctSearch=function(){
    if(accountSearchTimer){clearTimeout(accountSearchTimer);accountSearchTimer=null}
    accountSel.query=acctSearch?acctSearch.value:"";
    loadAccountDetail(accountSel.kind);
  };
  if(acctSearchBtn)acctSearchBtn.onclick=runAcctSearch;
  if(acctSearch){
    acctSearch.oninput=function(){
      accountSel.query=acctSearch.value;
      if(accountSearchTimer)clearTimeout(accountSearchTimer);
      accountSearchTimer=setTimeout(runAcctSearch,250);
    };
    acctSearch.onkeydown=function(ev){
      if(ev.key==="Enter"){ev.preventDefault();runAcctSearch()}
    };
  }
  document.querySelectorAll(".acct-contact-check").forEach(function(x){x.onchange=function(){
    accountSel.selectedContacts[x.value]=x.checked;
    candidatePending(accountSel.channel+":contacts:"+Object.keys(accountSel.selectedContacts).filter(function(k){return accountSel.selectedContacts[k]}).sort().join(","));
  }});
  var acctCandidatesBtn=$("acctCandidatesBtn");
  if(acctCandidatesBtn)acctCandidatesBtn.onclick=async function(){
    var ids=Object.keys(accountSel.selectedContacts).filter(function(k){return accountSel.selectedContacts[k]});
    if(!ids.length){accountSel.msg="Pilih kontak dulu, lalu tekan Jadikan kandidat.";accountSel.msgClass="err";await renderDatabase();return}
    acctCandidatesBtn.disabled=true;acctCandidatesBtn.setAttribute("aria-busy","true");acctCandidatesBtn.textContent="Membuat kandidat…";
    var res=await api("/v1/database/accounts/contacts/candidates",{method:"POST",body:{channel:accountSel.channel,accountId:accountSel.accountId,contactIds:ids}});
    if(res.error){accountSel.msg="Gagal: "+(res.message||plainError(res.error));accountSel.msgClass="err";await renderDatabase();return}
    accountSel.msg=res.verdict;accountSel.msgClass="muted";databaseTab="scrape";candidateDone(res.job?res.job.id:"","scrape");
    await renderDatabase();
  };
  document.querySelectorAll("[data-acct-choose]").forEach(function(row){
    var choose=function(){
      var name=row.dataset.acctName,id=row.dataset.acctChoose;
      var source="maps";
      if(accountSel.channel==="whatsapp")source=accountSel.kind==="channels"?"whatsapp_channel":"whatsapp_group";
      else if(accountSel.channel==="telegram")source="telegram";
      else if(accountSel.channel==="google")source="google";
      else source=accountSel.channel;
      scrapeFormState={sourceChannel:source,groupChannel:name,city:scrapeFormState.city||"",description:name,force:false,risk:false,accountId:accountSel.accountId,groupId:id,
        message:name+" terpilih sebagai target scrape. Periksa form lalu tekan Scrape.",messageClass:"muted"};
      accountSel.msg=scrapeFormState.message;accountSel.msgClass="muted";candidatePending(source+":"+id);databaseTab="scrape";
      renderDatabase();
    };
    row.onclick=choose;
    row.onkeydown=function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();choose()}};
  });
  var scrapeSaveBtn=$("scrapeSaveBtn");
  if(scrapeSaveBtn){
    var syncSaveBtn=function(){
      var checked=document.querySelectorAll(".scrapeCandidate:checked").length;
      var checkedUnsaved=document.querySelectorAll('.scrapeCandidate:checked[data-saved="0"]').length;
      scrapeSaveBtn.disabled=checkedUnsaved===0;
      scrapeSaveBtn.textContent=checkedUnsaved===0?(document.querySelectorAll('.scrapeCandidate[data-saved="0"]').length===0?"Sudah tersimpan":"Pilih kandidat dulu"):"Simpan "+checkedUnsaved+" Leads";
      if($("scrapeSelCount"))$("scrapeSelCount").textContent=checked+" terpilih"+(checkedUnsaved===0&&checked>0?" (sudah tersimpan, hanya bisa dihapus batch)":"");
      if($("scrapeDeleteBatchBtn")){$("scrapeDeleteBatchBtn").disabled=checked===0;$("scrapeDeleteBatchBtn").textContent="Hapus Batch ("+checked+")"}
      var all=$("scrapeSelectAll");
      if(all)all.checked=checked>0&&checked===document.querySelectorAll(".scrapeCandidate").length;
    };
    document.querySelectorAll(".scrapeCandidate").forEach(function(box){box.onchange=syncSaveBtn});
    var selectAll=$("scrapeSelectAll");
    if(selectAll)selectAll.onchange=function(){
      document.querySelectorAll(".scrapeCandidate").forEach(function(box){box.checked=selectAll.checked});
      syncSaveBtn();
    };
    var saveSelectedScrape=async function(){
      var ids=Array.from(document.querySelectorAll('.scrapeCandidate:checked[data-saved="0"]')).map(function(box){return box.value});
      if(!ids.length)return;
      scrapeSaveBtn.disabled=true;scrapeSaveBtn.textContent="Menyimpan…";
      var saveMsg=$("scrapeSaveMsg");if(saveMsg)saveMsg.textContent="Menyimpan lead terpilih ke Database…";
      var res=await api("/v1/database/scrape/save",{method:"POST",body:{jobId:scrapeSaveBtn.dataset.job,candidateIds:ids}});
      if(res.error){if(saveMsg){saveMsg.textContent="Gagal: "+plainError(res.error);saveMsg.className="err"}scrapeSaveBtn.disabled=false;syncSaveBtn();return}
      scrapeFormState.message="Tersimpan: "+res.added+" lead masuk, "+res.duplicates+" duplikat.";
      scrapeFormState.messageClass="muted";databaseMsg=scrapeFormState.message;
      await renderDatabase();
    };
    scrapeSaveBtn.onclick=saveSelectedScrape;
    if($("scrapeDeleteBatchBtn"))$("scrapeDeleteBatchBtn").onclick=async function(){
      var ids=Array.from(document.querySelectorAll(".scrapeCandidate:checked")).map(function(box){return box.value});
      if(!ids.length)return;
      if(!await askDialog("Hapus "+ids.length+" kandidat hasil scrape?","Kandidat terpilih dihapus dari hasil scrape. Lead yang sudah tersimpan tidak ikut terhapus.","Hapus "+ids.length+" kandidat"))return;
      var btn=$("scrapeDeleteBatchBtn");btn.disabled=true;
      var res=await api("/v1/database/scrape/delete-batch",{method:"POST",body:{jobId:btn.dataset.job,candidateIds:ids}});
      if(res.error){databaseMsg="Gagal: "+plainError(res.error);btn.disabled=false;return}
      databaseMsg="Hapus Batch hasil scrape selesai: "+res.deleted+" terhapus, "+res.skipped+" dilewati.";
      await renderDatabase();
    };
    syncSaveBtn();
  }
  function wireBulk(checkClass,selectAllId,countId,buttons){
    var sync=function(){
      var checked=document.querySelectorAll("."+checkClass+":checked").length;
      if($(countId))$(countId).textContent=checked+" terpilih";
      buttons.forEach(function(id){
        var b=$(id);if(!b)return;b.disabled=checked===0;
        if(b.textContent.indexOf("Hapus Batch")===0)b.textContent="Hapus Batch ("+checked+")";
      });
      var all=$(selectAllId);
      if(all)all.checked=checked>0&&checked===document.querySelectorAll("."+checkClass).length;
    };
    document.querySelectorAll("."+checkClass).forEach(function(box){box.onchange=sync});
    var all=$(selectAllId);
    if(all)all.onchange=function(){
      document.querySelectorAll("."+checkClass).forEach(function(box){box.checked=all.checked});
      sync();
    };
    sync();
    return function(){return Array.from(document.querySelectorAll("."+checkClass+":checked")).map(function(box){return box.value})};
  }
  var selectedLeads=wireBulk("lead-check","leadSelectAll","leadSelCount",["leadStageBtn","leadDeleteBatchBtn"]);
  var selectedSegments=wireBulk("segment-check","segmentSelectAll","segmentSelCount",["segmentDeleteBatchBtn"]);
  if($("leadDeleteBatchBtn"))$("leadDeleteBatchBtn").onclick=async function(){
    var ids=selectedLeads();if(!ids.length)return;
    if(!await askDialog("Hapus "+ids.length+" lead?","Lead terpilih dihapus. Pesan antre untuk lead ini ditahan.","Hapus "+ids.length+" lead"))return;
    var res=await api("/v1/database/leads/delete-batch",{method:"POST",body:{ids:ids}});
    databaseMsg=res.error?"Gagal: "+plainError(res.error):"Hapus Batch leads selesai: "+res.deleted+" lead terhapus, "+res.skipped+" dilewati.";
    await renderDatabase();
  };
  if($("leadStageBtn"))$("leadStageBtn").onclick=async function(){
    var ids=selectedLeads();if(!ids.length)return;
    var stage=$("leadStageSel").value;
    var res=await api("/v1/database/leads/stage-batch",{method:"POST",body:{ids:ids,stage:stage}});
    databaseMsg=res.error?"Gagal: "+plainError(res.error):"Status diubah ke "+stageLabels[stage]+": "+res.updated+" lead, "+res.skipped+" dilewati"+(res.noContact?". "+res.noContact+" lead tanpa kontak tetap tidak bisa dikirimi campaign sampai kontaknya ada.":".");
    await renderDatabase();
  };
  if($("segmentDeleteBatchBtn"))$("segmentDeleteBatchBtn").onclick=async function(){
    var ids=selectedSegments();if(!ids.length)return;
    if(!await askDialog("Hapus "+ids.length+" database?","Database terpilih dihapus. Lead tetap ada.","Hapus "+ids.length+" database"))return;
    var res=await api("/v1/database/segment/delete-batch",{method:"POST",body:{ids:ids}});
    databaseMsg=res.error?"Gagal: "+plainError(res.error):"Hapus Batch database selesai: "+res.deleted+" database terhapus, "+res.skipped+" dilewati. Lead tetap ada.";
    await renderDatabase();
  };
  function discInput(){return {sources:Array.from(document.querySelectorAll(".discSrc:checked")).map(function(x){return x.value}),keyword:$("discKeyword").value.trim(),location:$("discLocation").value.trim(),niche:$("discNiche").value.trim(),url:$("discUrl").value.trim(),followersMin:$("discFollowersMin").value?Number($("discFollowersMin").value):null,followersMax:$("discFollowersMax").value?Number($("discFollowersMax").value):null,engagementMin:$("discEngagement").value?Number($("discEngagement").value):null,volumeTarget:Number($("discVolume").value||100),mode:$("discMode").value,enrichWebsite:$("discEnrich").checked,hasWebsite:$("discHasWebsite").checked,hasPhone:$("discHasPhone").checked,hasEmail:$("discHasEmail").checked,riskAck:$("discRisk").checked}}
  if($("discEstimateBtn"))$("discEstimateBtn").onclick=async function(){var res=await api("/v1/database/discovery/estimate",{method:"POST",body:discInput()});if(res.error){$("discEstimate").textContent="Gagal: "+plainError(res.error);return}var e=res.estimate;$("discEstimate").textContent="Estimasi "+e.volumeTarget+" per sumber, "+e.calls+" panggilan, "+e.credits+" kredit. Sisa "+e.creditsRemaining+" dari "+e.creditLimit+", sesudah jalan "+e.creditsAfter+". "+e.note};
  if($("discRun"))$("discRun").onclick=async function(){$("discMsg").textContent="Mencari leads…";var res=await api("/v1/database/discovery/run",{method:"POST",body:discInput(),timeout:180000});if(res.error){$("discMsg").textContent="Gagal: "+(res.message||plainError(res.error));$("discMsg").className="err";return}$("discMsg").textContent="Selesai: "+res.candidates.length+" kandidat, "+res.job.duplicates+" duplikat, "+res.job.suppressed+" opt-out disaring.";candidateDone(res.job.id,"discovery");setTimeout(renderDatabase,700)};

  function capInput(){return {capabilityId:$("capSelect").value,urls:$("capUrls").value.split(/\\n+/).map(function(x){return x.trim()}).filter(Boolean),csv:$("capCsv").value,idempotencyKey:"ui-"+Date.now()}}
  if($("capSelect"))$("capSelect").onchange=function(){var c=(r.capabilities.capabilities||[]).filter(function(x){return x.id===$("capSelect").value})[0];$("capPlain").textContent=c?c.plain:""};
  if($("capEstimateBtn"))$("capEstimateBtn").onclick=async function(){var res=await api("/v1/database/capabilities/estimate",{method:"POST",body:capInput()});$("capEstimate").textContent=res.error?("Gagal: "+plainError(res.error)):res.estimate.verdict};
  if($("capRunBtn"))$("capRunBtn").onclick=async function(){$("capMsg").textContent="Pekerjaan dimulai. Boleh tinggalkan halaman ini.";var res=await api("/v1/database/capabilities/jobs",{method:"POST",body:capInput()});if(res.error){$("capMsg").textContent="Gagal: "+(res.message||plainError(res.error));return}$("capMsg").textContent=res.job.verdict;setTimeout(renderDatabase,1200)};
  if($("revalidateBtn"))$("revalidateBtn").onclick=async function(){var res=await api("/v1/database/contacts/revalidate",{method:"POST",body:{}});$("revalidateMsg").textContent=res.error?("Gagal: "+plainError(res.error)):res.verdict;setTimeout(renderDatabase,900)};
  document.querySelectorAll("button[data-cap-cancel]").forEach(function(b){b.onclick=async function(){await api("/v1/database/capabilities/jobs/"+b.dataset.capCancel+"/cancel",{method:"POST",body:{}});renderDatabase()}});
  document.querySelectorAll("button[data-cap-resume]").forEach(function(b){b.onclick=async function(){await api("/v1/database/capabilities/jobs/"+b.dataset.capResume+"/resume",{method:"POST",body:{}});setTimeout(renderDatabase,1200)}});
  document.querySelectorAll("button[data-cap-csv]").forEach(function(b){b.onclick=async function(){var res=await fetch("/v1/database/capabilities/jobs/"+b.dataset.capCsv+"/result.csv",{headers:{authorization:"Bearer "+token}});var blob=await res.blob();var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="hasil-pekerjaan.csv";a.click()}});
  document.querySelectorAll("button[data-disc-keep]").forEach(function(b){b.onclick=async function(){await api("/v1/database/discovery/candidates/"+b.dataset.discKeep+"/keep",{method:"POST",body:{}});renderDatabase()}});
  document.querySelectorAll("button[data-disc-reject]").forEach(function(b){b.onclick=async function(){await api("/v1/database/discovery/candidates/"+b.dataset.discReject+"/reject",{method:"POST",body:{}});renderDatabase()}});
  var discCommit=$("discCommit");if(discCommit)discCommit.onclick=async function(){var dest=$("discDest").value;var res=await api("/v1/database/discovery/commit",{method:"POST",body:{jobId:latestJob.id,destination:dest,segmentName:$("discSegmentName").value,campaignName:$("discSegmentName").value}});if(res.error){$("discMsg").textContent="Gagal: "+plainError(res.error);return}if(dest==="export"&&res.csv){var blob=new Blob([res.csv],{type:"text/csv"});var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="kandidat-discovery.csv";a.click()}$("discMsg").textContent=dest==="campaign"?"Campaign draf dibuat, batch pertama menunggu persetujuan manusia.":"Kandidat dimasukkan.";setTimeout(renderDatabase,700)};
  wireCrawl(renderDatabase);
  if($("crawlPreviewBtn"))$("crawlPreviewBtn").onclick=async function(){var btn=$("crawlPreviewBtn");btn.disabled=true;btn.setAttribute("aria-busy","true");$("crawlMsg").textContent="Menyusun query dari brief dan mencari sumber publik…";var res=await api("/v1/database/crawl/preview",{method:"POST",body:{seedUrls:$("crawlSeedUrls").value},timeout:180000});if(res.error){$("crawlMsg").textContent="Gagal: "+(res.message||plainError(res.error));btn.disabled=false;return}renderDatabase()};
  var pendingImport=null;
  function showPreview(p){
    if(p.error){$("importPreview").innerHTML='<p class="err">'+esc(plainError(p.error))+"</p>";return}
    $("importPreview").innerHTML="<p><strong>"+esc(p.fileName||"File")+"</strong>: "+p.rows+" baris, "+p.columnCount+" kolom ("+esc(p.columns.join(", "))+
      ")<br>"+p.valid+" valid, "+p.invalid+" tidak valid, "+p.duplicates+" duplikat.</p>"+
      (p.empty?'<p class="err">File kosong, tidak ada baris data.</p>':"")+
      (p.wrongColumns?'<p class="err">Kolom tidak dikenal. Pakai name, phone, email, city, category, address, website.</p>':"");
    if(!p.empty&&!p.wrongColumns){
      $("importPreview").innerHTML+='<p><button class="primary" type="button" id="importCsv">Masukkan ke Database</button></p>';
      $("importCsv").onclick=async function(){
        if(!pendingImport)return;
        var res=await api("/v1/database/import",{method:"POST",body:pendingImport});
        $("importMsg").textContent=res.error?("Gagal: "+plainError(res.error)):("Impor: "+res.added+" masuk, "+res.duplicates+" duplikat, "+res.invalid+" tidak valid.");
        if(!res.error)setTimeout(renderDatabase,900);
      };
    }
  }
  async function previewBody(body){
    pendingImport=body;
    var res=await api("/v1/database/import-preview",{method:"POST",body:body});
    showPreview(res);
  }
  async function readLocalFile(file){
    if(!file)return;
    $("selectedFile").textContent=file.name;
    if(file.size>5*1024*1024){showPreview({error:"file_too_large"});return}
    var lower=file.name.toLowerCase();
    if(lower.endsWith(".xlsx")){
      var buf=new Uint8Array(await file.arrayBuffer());var bin="";
      for(var i=0;i<buf.length;i+=32768)bin+=String.fromCharCode.apply(null,buf.subarray(i,i+32768));
      await previewBody({fileName:file.name,xlsxBase64:btoa(bin)});
    }else if(lower.endsWith(".csv")){
      await previewBody({fileName:file.name,csv:await file.text()});
    }else showPreview({error:"file_invalid"});
  }

  if($("saveLeadsDbBtn"))$("saveLeadsDbBtn").onclick=function(){var ids=selectedLeads();var scope=ids.length?ids.length+" lead terpilih akan disimpan.":document.querySelectorAll(".lead-check").length+" lead tampil hasil filter akan disimpan.";$("saveDbScope").textContent=scope;$("saveDbDialog").hidden=false;$("saveDbName").focus()};
  if($("saveDbCancel"))$("saveDbCancel").onclick=function(){$("saveDbDialog").hidden=true};
  if($("saveDbConfirm"))$("saveDbConfirm").onclick=async function(){var ids=selectedLeads();if(!ids.length)ids=Array.from(document.querySelectorAll(".lead-check")).map(function(x){return x.value});var res=await api("/v1/database/save-leads",{method:"POST",body:{name:$("saveDbName").value,programName:$("saveDbProgram").value,leadIds:ids}});if(res.error){$("saveDbMsg").textContent="Gagal: "+(res.message||plainError(res.error));return}$("saveDbMsg").textContent=res.verdict;setTimeout(renderDatabase,1000)};
  if($("pickCsv"))$("pickCsv").onclick=function(){$("csvFile").click()};
  if($("csvFile"))$("csvFile").onchange=function(){readLocalFile($("csvFile").files[0])};
  var zone=$("dropZone");
  if(zone)zone.ondragover=function(e){e.preventDefault();zone.classList.add("over")};
  if(zone)zone.ondragleave=function(){zone.classList.remove("over")};
  if(zone)zone.ondrop=function(e){e.preventDefault();zone.classList.remove("over");readLocalFile(e.dataTransfer.files[0])};
  restoreDatabaseView(viewState);
}
async function renderCampaign(){
  var r=await api("/v1/campaign");
  if(r.error){pageError("Campaign",r);return}
  var segOpts=r.segments.length?r.segments.map(function(s){return '<option value="'+s.id+'">'+esc(s.name)+" ("+(s.leadCount??s.leadIds.length)+" lead)</option>"}).join(""):'<option value="">Belum ada database</option>';
  var channelOpts=r.identity.accounts.map(function(a){return '<option value="'+a.id+'"'+(a.connected?"":" disabled")+">"+esc(a.name)+" — "+esc(a.label)+"</option>"}).join("");
  var anyConnected=r.identity.accounts.some(function(a){return a.connected});
  var cf=campaignFormState;
  if(!cf.segmentId&&r.segments.length)cf.segmentId=r.segments[0].id;
  if(!cf.channel&&r.identity.accounts.length)cf.channel=(r.identity.accounts.find(function(a){return a.connected})||r.identity.accounts[0]).id;
  segOpts=r.segments.length?r.segments.map(function(seg){return '<option value="'+seg.id+'"'+(seg.id===cf.segmentId?" selected":"")+">"+esc(seg.name)+" ("+(seg.leadCount??seg.leadIds.length)+" lead)</option>"}).join(""):'<option value="">Belum ada database</option>';
  channelOpts=r.identity.accounts.map(function(a){return '<option value="'+a.id+'"'+(a.id===cf.channel?" selected":"")+(a.connected?"":" disabled")+">"+esc(a.name)+" — "+esc(a.label)+"</option>"}).join("");
  cf.variantCount=Math.max(1,Math.min(5,Math.floor(Number(cf.variantCount)||5)));cf.variants=(cf.variants||[]).slice(0,cf.variantCount);cf.selectedVariantIds=(cf.selectedVariantIds||[]).filter(function(id){return cf.variants.some(function(v){return v.id===id})});
  var variantCards=cf.variants.length?cf.variants.map(function(v,index){
    var checked=cf.selectedVariantIds.indexOf(v.id)>=0;
    return '<div class="variant-card"><div class="variant-head"><input type="checkbox" id="campVariantPick-'+index+'" data-variant-pick="'+index+'"'+(checked?" checked":"")+'><label for="campVariantPick-'+index+'">Pakai Varian '+(index+1)+'</label><button class="plain" type="button" data-variant-regenerate="'+index+'">Generate ulang</button></div>'+
    '<label for="campVariant-'+index+'">Varian Pesan '+(index+1)+'</label><textarea id="campVariant-'+index+'" data-variant-text="'+index+'">'+esc(v.text)+'</textarea></div>';
  }).join(""):'<div class="empty">Belum ada varian. Isi brief lalu tekan Generate '+cf.variantCount+' varian.</div>';
  var left=identityPanel(r.identity,"Campaign",
    '<label for="campName">Nama Campaign</label><input id="campName" placeholder="Contoh: Promo restoran Surabaya" value="'+esc(cf.name)+'">'+
    '<label for="campSegment">Database penerima</label><select id="campSegment">'+segOpts+'</select>'+
    '<label for="campChannel">Channel pengirim</label><select id="campChannel">'+channelOpts+"</select>"+
    '<fieldset><legend>Cara membuat pesan</legend><div class="mode-grid">'+
    '<label class="mode-card"><input type="radio" name="campMode" value="manual"'+(cf.mode==="manual"?" checked":"")+'>Tulis Pesan Manual</label>'+
    '<label class="mode-card"><input type="radio" name="campMode" value="ai"'+(cf.mode==="ai"?" checked":"")+'>Generate AI</label></div></fieldset>'+
    '<div id="campManualBox"'+(cf.mode==="manual"?"":" hidden")+'>'+
    '<label for="campTemplate">Pesan manual</label><textarea id="campTemplate" placeholder="Halo {name}, ...">'+esc(cf.manualText)+'</textarea>'+
    '<p class="muted">Pakai {name} untuk nama penerima, {city} untuk kota, {category} untuk kategori.</p></div>'+
    '<div id="campAiBox"'+(cf.mode==="ai"?"":" hidden")+'>'+
    '<label for="campBrief">Brief untuk AI</label><textarea id="campBrief" placeholder="Contoh: Ajak pemilik restoran Surabaya mencoba konsultasi brand gratis 15 menit, nada hangat, satu ajakan balas YA.">'+esc(cf.brief)+'</textarea>'+
    '<label for="campVariantCount">Jumlah varian</label><select id="campVariantCount">'+[1,2,3,4,5].map(function(n){return '<option value="'+n+'"'+(n===cf.variantCount?' selected':'')+'>'+n+'</option>'}).join("")+'</select>'+
    '<button class="plain" type="button" id="generateVariants">Generate '+cf.variantCount+' varian</button>'+
    '<div id="campVariants">'+variantCards+'</div></div>'+
    '<label for="campMedia">Lampiran media</label><input id="campMedia" type="file" accept="image/*">'+
    (cf.mediaName?'<p class="muted">Lampiran dipilih: '+esc(cf.mediaName)+'</p>':"")+
    '<label for="campLink">Link</label><input id="campLink" type="url" placeholder="https://" value="'+esc(cf.link)+'">'+
    '<p id="campMsg" class="'+esc(cf.messageClass||"muted")+'">'+esc(cf.message||"")+'</p>'+
    '<button class="primary" id="previewCampaign"'+(r.segments.length?"":" disabled title=\\"Buat database dulu di menu Database\\"")+">Lihat preview campaign</button>");
  var stateLabel={draft:"Draf",awaiting_approval:"Menunggu persetujuan batch pertama",running:"Berjalan",paused:"Jeda",stopped:"Berhenti",done:"Selesai"};
  var postAccounts=r.identity.accounts.filter(function(a){return ["instagram","facebook","threads","linkedin","tiktok"].indexOf(a.channel)>=0});
  if(!postAccounts.some(function(a){return a.channel+"|"+a.id===cf.postAccount})&&postAccounts.length)cf.postAccount=postAccounts[0].channel+"|"+postAccounts[0].id;
  var postAccountOpts=postAccounts.map(function(a){var value=a.channel+"|"+a.id;return '<option value="'+value+'"'+(value===cf.postAccount?" selected":"")+'>'+esc(a.name)+" — "+esc(a.label)+"</option>"}).join("");
  var postState={awaiting_approval:"Menunggu persetujuan",queued:"Antre",held:"Tertahan",sent:"Terkirim"};
  var scheduledOpen=false;try{scheduledOpen=localStorage.getItem("crmScheduledOpen")==="1"}catch(e){}
  var scheduledHtml='<div class="card collapse-card" style="margin-top:16px"><button class="collapse-head" id="scheduledToggle" type="button" aria-expanded="'+(scheduledOpen?"true":"false")+'" aria-controls="scheduledBody"><span class="collapse-title">Posting terjadwal</span><span class="collapse-count">'+(r.scheduledPosts||[]).length+' antrean</span><span class="collapse-chev" aria-hidden="true">›</span></button><div class="collapse-body" id="scheduledBody"'+(scheduledOpen?"":" hidden")+'>'+
  '<label for="postAccount">Platform dan akun</label><select id="postAccount">'+postAccountOpts+"</select>"+
  '<label for="postText">Teks</label><textarea id="postText">'+esc(cf.postText||"")+'</textarea>'+
  '<label for="postMedia">Media</label><input id="postMedia" type="file" accept="image/*,video/*">'+
  (cf.postMediaName?'<p class="muted">Media dipilih: '+esc(cf.postMediaName)+'</p>':"")+
  '<label for="postAt">Waktu</label><input id="postAt" type="datetime-local" value="'+esc(cf.postAt||"")+'">'+
  '<label><input type="checkbox" id="postApproved" style="width:auto;min-height:auto"'+(cf.postApproved?" checked":"")+'> Setujui posting</label>'+
  '<button class="plain" id="addPost">Antrekan posting</button><p id="postMsg" class="'+esc(cf.postMessageClass||"muted")+'">'+esc(cf.postMessage||"")+'</p>'+
  ((r.scheduledPosts||[]).length?r.scheduledPosts.map(function(p){return '<div class="funnel-row"><span>'+esc(p.platform)+": "+esc(p.text)+'<br><span class="muted">'+esc(new Date(p.at).toLocaleString("id-ID"))+(p.media&&p.media.filename?" · "+esc(p.media.filename):"")+(p.reason?" · "+esc(p.reason):"")+'</span></span><span>'+esc(postState[p.state]||p.state)+(p.state==="awaiting_approval"?' <button class="plain" data-approve-post="'+p.id+'">Setujui</button>':"")+"</span></div>"}).join(""):'<p class="muted">Belum ada posting terjadwal.</p>')+"</div></div>";
  var rows=r.campaigns.map(function(c){
    var drafts=r.draftsPending.filter(function(d){return d.campaignId===c.id});
    return '<div class="card"><h3>'+esc(c.name)+'</h3><p>Status <b>'+esc(stateLabel[c.state]||c.state)+"</b> · "+esc(c.channel)+" · penerima "+c.stats.recipients+
    " · draf menunggu "+c.stats.draftsPending+" · antre "+c.stats.queued+" · terkirim "+c.stats.sent+" · gagal "+c.stats.failed+" · tertahan "+c.stats.held+"</p>"+
    (c.media?'<p class="muted">Media: '+esc(c.media.filename)+"</p>":"")+(c.link?'<p class="muted">Link: '+esc(c.link)+"</p>":"")+
    drafts.map(function(d){return '<div class="msg">'+esc(d.text)+'<br><span class="muted">untuk '+esc(d.lead?d.lead.name:"lead")+"</span></div>"}).join("")+
    '<button class="plain" data-act="run" data-id="'+c.id+'">Jalankan campaign ini</button>'+
    (c.firstBatchApproved?"":'<button class="plain" data-act="approve-first-batch" data-id="'+c.id+'"'+(drafts.length?"":" disabled title=\\"Jalankan dulu untuk membuat draf batch pertama\\"")+">Setujui batch pertama</button>")+
    '<button class="plain" data-act="pause" data-id="'+c.id+'">Jeda campaign ini</button>'+
    '<button class="plain danger" data-act="stop" data-id="'+c.id+'">Hentikan campaign ini</button>'+
    '<button class="plain danger" data-del-camp="'+c.id+'" data-name="'+esc(c.name)+'">Hapus campaign</button></div>';
  }).join("");
  var running=r.campaigns.filter(function(c){return c.state==="running"}).length;
  var waiting=r.campaigns.filter(function(c){return c.state==="awaiting_approval"}).length;
  var sentTotal=r.campaigns.reduce(function(a,c){return a+(c.stats.sent||0)},0);
  var recipTotal=r.campaigns.reduce(function(a,c){return a+(c.stats.recipients||0)},0);
  var campVerdict=verdictHtml("Keadaan campaign",
    r.campaigns.length+" campaign, "+running+" berjalan, "+waiting+" menunggu persetujuanmu, "+sentTotal+" dari "+recipTotal+" pesan terkirim.",
    r.killSwitch?"Jeda semua pengiriman aktif, tidak ada pesan terkirim ke channel mana pun.":(r.queueStatus?r.queueStatus.label:"")+" Batch pertama selalu menunggu persetujuan manusia. Lead Blokir dan opt-out tidak dikirimi.",
    waiting?"Periksa draf batch pertama di bawah, lalu setujui atau jangan.":r.campaigns.length?"Jeda campaign ini menghentikan satu campaign. Jeda semua pengiriman menahan semua channel.":"Buat campaign pertama dari panel kiri, penerima dari database yang sudah ada.",
    r.killSwitch?"warn":waiting?"warn":"good")+
    (recipTotal?'<div class="progress" role="progressbar" aria-valuenow="'+sentTotal+'" aria-valuemax="'+recipTotal+'" aria-label="Pesan terkirim"><div style="width:'+Math.min(100,Math.round(sentTotal/recipTotal*100))+'%"></div></div>':"");
  var analytics=r.analytics||{campaigns:[],verdict:"Belum ada hasil campaign."};
  var analyticsHtml='<div class="card" style="margin-top:16px"><h3>Hasil langkah campaign</h3><p><b>'+esc(analytics.verdict)+'</b></p>'+
  (analytics.campaigns.length?analytics.campaigns.map(function(a){return '<p><b>'+esc(a.name)+'</b> masuk '+a.entered+' · terkirim '+a.sent+' · dibalas '+a.replied+' · minat '+a.interested+' · closing '+a.closing+' · minta berhenti '+a.stopped+'</p><div class="tablewrap"><table><thead><tr><th>Langkah</th><th class="num">Masuk</th><th class="num">Terkirim</th><th class="num">Dibalas</th><th class="num">Minat</th><th class="num">Berhenti</th><th>Vonis</th></tr></thead><tbody>'+
  a.steps.map(function(st){return '<tr><td>'+(st.stepIndex+1)+' '+esc(st.type==="wait"?"Tunggu":st.type==="task"?"Tugas":"Pesan")+'</td><td class="num">'+st.entered+'</td><td class="num">'+st.sent+'</td><td class="num">'+st.replied+'</td><td class="num">'+st.interested+'</td><td class="num">'+st.stopped+'</td><td>'+esc(st.verdict)+'</td></tr>'}).join("")+
  '</tbody></table></div><p class="muted">'+a.variants.map(function(v){return esc(v.variant)+' terkirim '+v.sent+' minat '+v.interested}).join('. ')+'. '+esc(a.variantVerdict)+'</p>'}).join(""):'<div class="empty">Belum ada campaign. Hasil per langkah muncul sesudah campaign pertama berjalan.</div>')+"</div>";
  var tasksHtml='<div class="card" style="margin-top:16px"><h3>Tugas tindak lanjut</h3>'+
  ((r.tasks||[]).length?r.tasks.map(function(t){return '<div class="funnel-row"><span><b>'+esc(t.title)+'</b><br><span class="muted">'+esc(t.lead?t.lead.name:"Lead")+' · batas '+esc(new Date(t.dueAt).toLocaleString("id-ID"))+'</span></span><button class="plain" data-complete-task="'+t.id+'">Selesai</button></div>'}).join(""):'<div class="empty">Tidak ada tugas menunggu. Tugas muncul dari balasan lead dan aturan Project.</div>')+'<p id="taskMsg"></p></div>';
  var workflowHtml='<div class="card" style="margin-top:16px"><h3>Aturan otomatis ada di Project</h3><p class="muted">Skenario perilaku Jika maka ditentukan dan disetujui di menu Project. Campaign menjalankan rencana yang sudah disetujui, bukan tempat menentukan perilakunya.</p><button class="plain" id="goProjectFromCampaign" type="button">Buka Project</button></div>';
  var previewHtml='<section class="preview-card" id="campaignPreview"><h3>Preview campaign</h3>';
  if(cf.preview){
    var pv=cf.preview;
    previewHtml+='<p><b>'+(pv.valid?"Preview siap disetujui.":"Preview belum bisa dijalankan.")+'</b> '+
    esc(pv.databaseName)+' · '+pv.eligibleCount+' dari '+pv.recipientCount+' penerima layak kirim · '+esc(pv.channelLabel)+'.</p>'+
    (cf.previewStale?'<p class="err">Form berubah sesudah preview. Lihat preview lagi sebelum menyetujui.</p>':"")+
    (pv.errors&&pv.errors.length?'<p class="err">'+pv.errors.map(esc).join("<br>")+'</p>':"")+
    '<div class="preview-meta"><div><b>Contoh penerima</b><br>'+esc(pv.sampleRecipient?pv.sampleRecipient.name:"-")+'<br><span class="muted">'+esc(pv.sampleRecipient?pv.sampleRecipient.contact:"-")+'</span></div>'+
    '<div><b>Channel</b><br>'+esc(pv.channelLabel)+'</div><div><b>Database</b><br>'+esc(pv.databaseName)+'<br><span class="muted">'+pv.eligibleCount+' layak, '+pv.excludedCount+' dikecualikan</span></div>'+
    '<div><b>Lampiran dan link</b><br>'+esc(pv.media?pv.media.filename:"Tanpa lampiran")+(pv.link?'<br>'+esc(pv.link):"")+'</div></div>'+
    pv.variants.map(function(v){return '<h4>'+esc(v.label)+'</h4><div class="preview-msg">'+esc(v.text)+'</div>'}).join("")+
    '<h4>Jadwal langkah</h4><ul>'+pv.schedule.map(function(step){return '<li>'+esc(step.label)+'</li>'}).join("")+'</ul>'+
    '<h4>Pengaman pengiriman</h4><ul>'+pv.guardrails.map(function(g){return '<li>'+esc(g)+'</li>'}).join("")+'</ul>'+((pv.lintWarnings||[]).length?'<h4>Pemeriksaan pesan</h4><ul>'+pv.lintWarnings.map(function(g){return '<li>'+esc(g)+'</li>'}).join("")+'</ul>':"")+
    '<button class="primary" id="approveCampaignPreview"'+(pv.valid&&!cf.previewStale?"":" disabled")+'>Setujui dan jalankan campaign</button> '+
    '<button class="plain" id="editCampaignPreview">Ubah pesan</button>';
  }else{
    previewHtml+='<p class="muted">Isi form di kiri, lalu tekan Lihat preview campaign. Pesan final tampil di sini sebelum campaign dijalankan.</p>'+
    '<button class="primary" id="approveCampaignPreview" disabled>Setujui dan jalankan campaign</button>';
  }
  previewHtml+='</section>';
  $("page").innerHTML='<div class="split"><section class="pane" tabindex="0" aria-label="Kolom kiri">'+left+"</section>"+
  '<section class="pane" tabindex="0" aria-label="Kolom kanan">'+campVerdict+previewHtml+'<div class="guard"><span class="chip">Persetujuan batch pertama wajib manusia</span><span class="chip">'+(r.queueStatus?r.queueStatus.label:"")+'</span><span class="chip">Opt-out otomatis blokir</span><span class="chip">Jeda semua pengiriman '+(r.killSwitch?"aktif":"mati")+"</span></div>"+
  '<div class="send-controls"><button class="plain pause-send" id="killOn" aria-pressed="'+(r.killSwitch?"true":"false")+'"'+(r.killSwitch?" disabled":"")+'>Jeda semua pengiriman'+(r.killSwitch?" · aktif":"")+'</button><button class="plain resume-send" id="killOff" aria-pressed="'+(r.killSwitch?"false":"true")+'"'+(r.killSwitch?"":" disabled")+">Lanjutkan pengiriman"+(r.killSwitch?"":" · aktif")+"</button></div>"+
  (rows||'<div class="empty" style="margin-top:16px">Belum ada campaign. Isi nama, database penerima, dan channel di panel kiri, lalu tekan Lihat preview campaign. Setujui preview dulu, draf batch pertama tetap menunggu persetujuanmu sebelum terkirim.</div>')+analyticsHtml+tasksHtml+workflowHtml+scheduledHtml+
  '<p id="campDelMsg"></p></section></div>';
  var syncCampaignForm=function(){
    cf.name=$("campName").value;cf.segmentId=$("campSegment").value;cf.channel=$("campChannel").value;
    var mode=document.querySelector('input[name="campMode"]:checked');cf.mode=mode?mode.value:"manual";
    cf.manualText=$("campTemplate").value;cf.brief=$("campBrief").value;cf.link=$("campLink").value;
    var countEl=$("campVariantCount");if(countEl)cf.variantCount=Math.max(1,Math.min(5,Math.floor(Number(countEl.value)||5)));
    cf.variants=(cf.variants||[]).slice(0,cf.variantCount);
    document.querySelectorAll("[data-variant-text]").forEach(function(el){
      var index=Number(el.dataset.variantText);
      if(cf.variants[index]&&cf.variants[index].text!==el.value){cf.variants[index].text=el.value;cf.variants[index].edited=true}
    });
    cf.selectedVariantIds=[];
    document.querySelectorAll("[data-variant-pick]").forEach(function(el){
      var index=Number(el.dataset.variantPick);
      if(el.checked&&cf.variants[index])cf.selectedVariantIds.push(cf.variants[index].id);
    });
    campaignFormSave();
  };
  var campaignPayload=async function(){
    syncCampaignForm();
    var media=null,file=$("campMedia").files[0];
    if(file){
      if(file.size>2000000)throw new Error("Media maksimal 2 MB.");
      var buf=new Uint8Array(await file.arrayBuffer());var binary="";
      buf.forEach(function(b){binary+=String.fromCharCode(b)});
      media={filename:file.name,mimetype:file.type||"image/jpeg",dataBase64:btoa(binary)};
      cf.mediaName=file.name;
    }else if(cf.mediaName){
      media={filename:cf.mediaName,mimetype:"image/jpeg",dataBase64:""};
    }
    return {
      name:cf.name.trim(),segmentId:cf.segmentId||null,channel:cf.channel,
      template:cf.mode==="manual"?cf.manualText.trim():"",
      link:cf.link.trim(),media:media,followSteps:[],autoSendApproved:false,
      message:{mode:cf.mode,manualText:cf.manualText,brief:cf.brief,variantCount:cf.variantCount,variants:cf.variants.slice(0,cf.variantCount),selectedVariantIds:cf.selectedVariantIds.filter(function(id){return cf.variants.slice(0,cf.variantCount).some(function(v){return v.id===id})})}
    };
  };
  var setCampMsg=function(text,cls){cf.message=text;cf.messageClass=cls||"muted";campaignFormSave();var el=$("campMsg");if(el){el.textContent=text;el.className=cf.messageClass}say(text)};
  document.querySelectorAll('input[name="campMode"]').forEach(function(el){el.onchange=function(){
    syncCampaignForm();campaignPreviewInvalidate();
    $("campManualBox").hidden=cf.mode!=="manual";$("campAiBox").hidden=cf.mode!=="ai";
    setCampMsg(cf.mode==="ai"?"Mode Generate AI. Isi brief lalu generate "+cf.variantCount+" varian.":"Mode Tulis Pesan Manual.","muted");
  }});
  ["campName","campSegment","campChannel","campTemplate","campBrief","campLink"].forEach(function(id){
    var el=$(id);if(!el)return;
    el.addEventListener("input",function(){syncCampaignForm();campaignPreviewInvalidate()});
    el.addEventListener("change",function(){syncCampaignForm();campaignPreviewInvalidate()});
  });
  var variantCountEl=$("campVariantCount");if(variantCountEl)variantCountEl.addEventListener("change",function(){syncCampaignForm();campaignPreviewInvalidate();setCampMsg("Jumlah varian "+cf.variantCount+". Tekan Generate "+cf.variantCount+" varian.","muted");renderCampaign();setTimeout(function(){var el=$("campVariantCount");if(el)el.focus()},50)});
  $("campMedia").addEventListener("change",function(){cf.mediaName=$("campMedia").files[0]?$("campMedia").files[0].name:"";campaignPreviewInvalidate()});
  document.querySelectorAll("[data-variant-text],[data-variant-pick]").forEach(function(el){
    el.addEventListener("input",function(){syncCampaignForm();campaignPreviewInvalidate()});
    el.addEventListener("change",function(){syncCampaignForm();campaignPreviewInvalidate()});
  });
  var generateBtn=$("generateVariants");
  if(generateBtn)generateBtn.onclick=async function(){
    syncCampaignForm();
    if(!cf.brief.trim()){setCampMsg("Isi brief untuk AI dulu.","err");$("campBrief").focus();return}
    setCampMsg("AI sedang membuat "+cf.variantCount+" varian…","muted");
    var res=await api("/v1/campaign/variants/generate",{method:"POST",body:{brief:cf.brief,count:cf.variantCount,variantCount:cf.variantCount},timeout:120000});
    if(res.error){setCampMsg("Generate AI gagal: "+(res.message||plainError(res.error))+". Tidak ada varian yang dibuat. Kamu bisa lanjut Tulis Pesan Manual.","err");return}
    cf.variants=(res.variants||[]).slice(0,cf.variantCount);cf.selectedVariantIds=cf.variants.map(function(v){return v.id});
    cf.preview=null;cf.previewStale=false;
    setCampMsg(cf.variantCount+" varian selesai dari brief kamu. Edit atau pilih varian, lalu lihat preview.","ok");
    renderCampaign();
  };
  document.querySelectorAll("[data-variant-regenerate]").forEach(function(b){b.onclick=async function(){
    syncCampaignForm();var index=Number(b.dataset.variantRegenerate);
    setCampMsg("AI sedang membuat ulang Varian "+(index+1)+"…","muted");
    var res=await api("/v1/campaign/variants/generate",{method:"POST",body:{brief:cf.brief,count:cf.variantCount,variantCount:cf.variantCount,regenerateIndex:index,currentVariants:cf.variants.slice(0,cf.variantCount)},timeout:120000});
    if(res.error){setCampMsg("Generate ulang gagal: "+(res.message||plainError(res.error))+". Varian lama tetap utuh.","err");return}
    cf.variants[index]=res.variants[0];campaignPreviewInvalidate();
    setCampMsg("Varian "+(index+1)+" sudah dibuat ulang. Lihat preview lagi sebelum menyetujui.","ok");
    renderCampaign();
  }});
  $("previewCampaign").onclick=async function(){
    var payload;
    try{payload=await campaignPayload()}catch(e){setCampMsg(e.message,"err");return}
    var res=await api("/v1/campaign/preview",{method:"POST",body:payload});
    if(res.error){setCampMsg("Preview gagal: "+(res.message||plainError(res.error)),"err");return}
    cf.preview=res.preview;cf.previewStale=false;
    setCampMsg(res.preview.valid?"Preview siap di kolom kanan. Periksa lalu setujui.":"Preview belum valid: "+res.preview.errors.join(" "),res.preview.valid?"ok":"err");
    renderCampaign();
    setTimeout(function(){var box=$("campaignPreview");if(box&&box.scrollIntoView)box.scrollIntoView({block:"start"})},50);
  };
  var editPreview=$("editCampaignPreview");
  if(editPreview)editPreview.onclick=function(){campaignPreviewInvalidate();renderCampaign();setTimeout(function(){var el=cf.mode==="ai"?$("campBrief"):$("campTemplate");if(el)el.focus()},50)};
  var approvePreview=$("approveCampaignPreview");
  if(approvePreview)approvePreview.onclick=async function(){
    if(!cf.preview||cf.previewStale||!cf.preview.valid){setCampMsg("Lihat preview terbaru dulu sebelum menyetujui.","err");return}
    var payload;
    try{payload=await campaignPayload()}catch(e){setCampMsg(e.message,"err");return}
    payload.previewHash=cf.preview.hash;
    var res=await api("/v1/campaign",{method:"POST",body:payload});
    if(res.error){setCampMsg("Campaign belum dibuat: "+(res.message||plainError(res.error)),"err");return}
    var run=await api("/v1/campaign/"+res.campaign.id+"/run",{method:"POST",body:{}});
    if(run.error){setCampMsg("Campaign dibuat, menjalankan gagal: "+plainError(run.error),"err");return}
    cf.preview=null;cf.previewStale=false;
    setCampMsg("Campaign dijalankan. Draf batch pertama menunggu persetujuanmu, belum ada pesan terkirim.","ok");
    renderCampaign();
  };
  $("killOn").onclick=async function(){if(!await askDialog("Jeda semua pengiriman?","Semua pengiriman di semua channel ditahan sampai kamu melanjutkan lagi. Campaign tidak dihapus.","Jeda semua pengiriman"))return;var r=await api("/v1/campaign/kill-switch",{method:"POST",body:{on:true}});if(r.error){$("campDelMsg").textContent="Gagal: "+plainError(r.error);say($("campDelMsg").textContent);return}say("Semua pengiriman dijeda.");renderCampaign()};
  $("killOff").onclick=async function(){if(!await askDialog("Lanjutkan pengiriman?","Pengiriman yang antre dapat berjalan lagi, tetap mengikuti jam tenang dan persetujuan batch pertama.","Lanjutkan pengiriman"))return;var r=await api("/v1/campaign/kill-switch",{method:"POST",body:{on:false}});if(r.error){$("campDelMsg").textContent="Gagal: "+plainError(r.error);say($("campDelMsg").textContent);return}say("Pengiriman dilanjutkan.");renderCampaign()};
  var syncScheduledForm=function(){
    cf.postAccount=$("postAccount").value;cf.postText=$("postText").value;cf.postAt=$("postAt").value;cf.postApproved=$("postApproved").checked;
    if($("postMedia").files[0]){scheduledMediaFile=$("postMedia").files[0];cf.postMediaName=scheduledMediaFile.name}
    campaignFormSave();
  };
  ["postAccount","postText","postAt","postApproved","postMedia"].forEach(function(id){
    var el=$(id);if(!el)return;
    el.addEventListener("input",syncScheduledForm);el.addEventListener("change",syncScheduledForm);
  });
  $("scheduledToggle").onclick=function(){
    syncScheduledForm();
    var body=$("scheduledBody"),open=body.hidden;
    body.hidden=!open;
    $("scheduledToggle").setAttribute("aria-expanded",open?"true":"false");
    try{localStorage.setItem("crmScheduledOpen",open?"1":"0")}catch(e){}
  };
  $("addPost").onclick=async function(){
    syncScheduledForm();
    var parts=cf.postAccount.split("|"),text=cf.postText.trim(),at=cf.postAt?new Date(cf.postAt).getTime():Date.now();
    var setPostMsg=function(message,cls){cf.postMessage=message;cf.postMessageClass=cls;campaignFormSave();$("postMsg").textContent=message;$("postMsg").className=cls;say(message)};
    if(!parts[0]||!text){setPostMsg("Isi platform, akun, dan teks dulu.","err");return}
    var media=null,file=scheduledMediaFile;
    if(file){
      if(file.size>2000000){setPostMsg("Media maksimal 2 MB.","err");return}
      var buf=new Uint8Array(await file.arrayBuffer()),binary="";
      buf.forEach(function(b){binary+=String.fromCharCode(b)});
      media={filename:file.name,mimetype:file.type||"",dataBase64:btoa(binary)};
    }else if(cf.postMediaName){
      setPostMsg("Pilih ulang media "+cf.postMediaName+" sesudah aplikasi dibuka lagi.","err");return;
    }
    var res=await api("/v1/campaign/scheduled",{method:"POST",body:{platform:parts[0],accountId:parts[1],text:text,at:at,media:media,approved:cf.postApproved}});
    if(res.error){setPostMsg("Gagal: "+plainError(res.error),"err");return}
    cf.postText="";cf.postAt="";cf.postApproved=false;cf.postMediaName="";cf.postMessage="Posting masuk antrean.";cf.postMessageClass="ok";scheduledMediaFile=null;campaignFormSave();
    say(cf.postMessage);renderCampaign();
  };
  document.querySelectorAll("button[data-complete-task]").forEach(function(b){b.onclick=async function(){
    var res=await api("/v1/campaign/tasks/"+b.dataset.completeTask+"/complete",{method:"POST",body:{}});
    if(res.error){$("taskMsg").textContent="Gagal: "+plainError(res.error);return}
    say("Tugas selesai.");renderCampaign();
  }});
  var goProjectBtn=$("goProjectFromCampaign");if(goProjectBtn)goProjectBtn.onclick=function(){page="project";renderRail();renderPage()};
  document.querySelectorAll("button[data-approve-post]").forEach(function(b){b.onclick=async function(){
    var res=await api("/v1/campaign/scheduled/"+b.dataset.approvePost+"/approve",{method:"POST",body:{}});
    if(res.error){$("campDelMsg").textContent="Gagal: "+plainError(res.error);say($("campDelMsg").textContent);return}
    renderCampaign();
  }});
  document.querySelectorAll("button[data-del-camp]").forEach(function(b){b.onclick=async function(){
    if(!await askDialog("Hapus campaign "+b.dataset.name+"?","Antrean kirim ditahan, lead tetap ada, draf dan riwayat tetap tercatat.","Hapus campaign"))return;
    var res=await api("/v1/campaign/"+b.dataset.delCamp+"/delete",{method:"POST",body:{}});
    if(res.error){$("campDelMsg").textContent="Gagal: "+plainError(res.error);return}
    renderCampaign();
  }});
  document.querySelectorAll("button[data-act]").forEach(function(b){b.onclick=async function(){
    if(b.dataset.act==="stop"&&!await askDialog("Hentikan campaign ini?","Campaign ini berhenti dan antreannya ditahan. Campaign lain dan channel lain tidak terpengaruh.","Hentikan campaign ini"))return;
    var res=await api("/v1/campaign/"+b.dataset.id+"/"+b.dataset.act,{method:"POST",body:{}});
    if(res.error){$("campDelMsg").textContent="Gagal: "+plainError(res.error);say($("campDelMsg").textContent);return}
    say(b.dataset.act==="run"?"Campaign dijalankan. Draf batch pertama menunggu persetujuanmu.":b.dataset.act==="pause"?"Campaign ini dijeda.":"Campaign ini dihentikan.");
    renderCampaign();
  }});
}
async function renderChat(){
  var r=await api("/v1/chat");
  if(r.error){pageError("Chat",r);return}
  var campFilter=$("chatCampaign")?$("chatCampaign").value:"";
  var leadSearch=$("chatLeadSearch")?$("chatLeadSearch").value.toLowerCase():"";
  var leads=r.leads.filter(function(l){
    if(campFilter&&l.campaignId!==campFilter)return false;
    if(leadSearch&&String(l.name||l.phone||"").toLowerCase().indexOf(leadSearch)<0)return false;
    return true;
  });
  if(!chatLeadId&&leads.length)chatLeadId=leads[0].id;
  var lead=leads.find(function(l){return l.id===chatLeadId})||leads[0]||null;
  var thread=lead?r.threads.find(function(t){return t.leadId===lead.id}):null;
  var drafts=lead?r.draftsPending.filter(function(d){return d.leadId===lead.id}):[];
  var left=identityPanel(r.identity,"Inbox",
    '<h2>Detail Leads</h2><label for="chatCampaign">Nama Campaign</label><select id="chatCampaign"><option value="">Semua campaign</option>'+r.campaigns.map(function(c){return '<option value="'+c.id+'"'+(c.id===campFilter?" selected":"")+">"+esc(c.name)+"</option>"}).join("")+"</select>"+
    '<label for="chatLeadSearch">Cari lead</label><input id="chatLeadSearch" value="'+esc(leadSearch)+'" placeholder="Ketik nama lead">'+
    '<div class="lead-scroll" aria-label="Detail Leads bisa digulir">'+(leads.length?leads.map(function(l){
      var pend=r.draftsPending.filter(function(d){return d.leadId===l.id}).length;
      var th=r.threads.find(function(t){return t.leadId===l.id});
      var lastMsg=th&&th.messages.length?th.messages[th.messages.length-1]:null;
      var sd=l.scoreDetail||{};
      return '<details class="lead-item"'+(lead&&l.id===lead.id?" open":"")+'><summary aria-label="Buka atau tutup detail '+esc(l.name||l.phone)+'">'+esc(l.name||l.phone)+' <span class="stage-pill" style="background:'+stageColors[l.stage]+'">'+stageLabels[l.stage]+'</span>'+(pend?' <span class="muted">'+pend+' draf menunggu</span>':"")+'</summary>'+
      '<div class="lead-detail">'+
      [l.phone,l.email,l.city,l.category,l.source?"Sumber "+l.source:""].filter(Boolean).map(esc).join(" · ")+
      '<br>Skor '+scoreUi(l.score)+' dari 10. '+esc(sd.verdict||"")+
      (sd.reasons&&sd.reasons.length?'<br>Alasan skor: '+esc(sd.reasons.join(" · ")):"")+((l.invalidReasons||[]).length?'<br><b>Kenapa tidak valid:</b> '+esc(l.invalidReasons.join("; ")):"")+
      (lastMsg?'<br>Pesan terakhir: '+esc(String(lastMsg.text).slice(0,120)):"<br>Belum ada pesan.")+
      '<br><button class="plain" type="button" data-chat-lead="'+l.id+'">Buka percakapan</button></div></details>';
    }).join(""):'<p class="muted">Belum ada lead.</p>')+"</div>");
  var messages=thread&&thread.messages.length?thread.messages.map(function(m){
    return '<div class="msg'+(m.direction==="out"?" out":"")+'">'+esc(m.text)+'<br><span class="muted">'+(m.direction==="in"?"Masuk":"Keluar")+"</span></div>";
  }).join(""):emptyHtml(lead?"Belum ada percakapan dengan lead ini. Buat draf di bawah, draf tidak terkirim sebelum kamu setujui.":"Belum ada lead. Scrape atau impor lead dulu di Database.",lead?"":"goDatabaseChat",lead?"":"Buka Database");
  var draftHtml=drafts.length?drafts.map(function(d){
    var guardNotes=[].concat((d.lint&&d.lint.blocked||[]).map(function(x){return x.plain}),(d.risk&&d.risk.reasons||[]).map(function(x){return x.plain}));
    return '<div class="card"><h3>Draf menunggu persetujuan</h3><p>'+esc(d.text)+'</p>'+(guardNotes.length?'<p class="err"><b>Ditahan untuk Anda periksa:</b> '+esc(guardNotes.join(" "))+'</p>':"")+'<button class="plain" data-draft="'+d.id+'" data-decide="approve">Setujui dan antrekan</button><button class="plain danger" data-draft="'+d.id+'" data-decide="discard">Buang draf</button></div>';
  }).join(""):'<p class="muted">Tidak ada draf menunggu.</p>';
  $("page").innerHTML='<div class="split"><section class="pane" tabindex="0" aria-label="Kolom kiri">'+left+"</section>"+
  '<section class="pane" tabindex="0" aria-label="Kolom kanan"><h2>Inbox belum dibalas</h2>'+
  ((r.unreplied||[]).length?'<div class="unreplied-list">'+r.unreplied.map(function(u){
    return '<button type="button" class="unreplied-item'+(u.needsAttention?" attention":"")+'" data-unreplied-lead="'+u.leadId+'"><b>'+esc(u.name)+'</b> <span class="stage-pill" style="background:'+stageColors[u.stage]+'">'+stageLabels[u.stage]+'</span> <span class="muted">'+esc(u.channel)+' · '+esc(new Date(u.at).toLocaleString("id-ID"))+'</span><br>'+esc(u.snippet)+'<br><span class="muted">'+(u.needsAttention?("Perlu perhatian, jangan balas otomatis."+((u.riskReasons||[]).length?" "+u.riskReasons.map(function(x){return x.plain}).join(" "):"")):"Belum dibalas")+'</span></button>';
  }).join("")+"</div>":'<div class="empty">Tidak ada reply yang belum dibalas.</div>')+
  '<h2>'+(lead?esc(lead.name||lead.phone):"Belum ada lead")+"</h2>"+
  (lead?'<p class="muted">'+esc(lead.phone)+" · "+esc(lead.paidAt?"Menang":stageLabels[lead.stage])+"</p>"+paidFormHtml(lead,"chat"):"")+
  '<div class="guard"><span class="chip">Jeda semua pengiriman '+(r.killSwitch?"aktif":"mati")+'</span><span class="chip">'+(r.quietHours?"Jam tenang sekarang":"Di luar jam tenang")+'</span><span class="chip">WhatsApp: '+esc(r.channels.whatsapp.label)+"</span></div>"+
  messages+draftHtml+
  '<label for="replyText">Tulis draf balasan</label><textarea id="replyText" placeholder="Balasan masuk draf dulu, tidak langsung terkirim"></textarea>'+
  '<button class="plain" id="makeDraft"'+(lead?"":" disabled title=\\"Belum ada lead\\"")+'>Buat draf</button><p id="chatMsg" aria-live="polite"></p></section></div>';
  $("chatCampaign").onchange=renderChat;
  var searchBox=$("chatLeadSearch");if(searchBox)searchBox.oninput=function(){clearTimeout(window.__chatSearchT);window.__chatSearchT=setTimeout(renderChat,350)};
  document.querySelectorAll("button[data-unreplied-lead]").forEach(function(b){b.onclick=function(){chatLeadId=b.dataset.unrepliedLead;renderChat()}});
  document.querySelectorAll("button[data-chat-lead]").forEach(function(b){b.onclick=function(){chatLeadId=b.dataset.chatLead;renderChat()}});
  var goDbChat=$("goDatabaseChat");if(goDbChat)goDbChat.onclick=function(){page="database";renderRail();renderPage()};
  var make=$("makeDraft");
  if(make)make.onclick=async function(){
    var text=$("replyText").value.trim();
    $("chatMsg").textContent=text?"Menyimpan draf saya…":"Membuat draf AI…";
    var res=await api("/v1/chat/draft",{method:"POST",body:{leadId:lead.id,text:text||null},timeout:90000});
    $("chatMsg").textContent=res.error?("Gagal: "+plainError(res.error)):"Draf dibuat. Belum terkirim. Setujui untuk mengantrekan kirim.";say($("chatMsg").textContent);
    setTimeout(renderChat,700);
  };
  wirePaidForms(renderChat);
  document.querySelectorAll("button[data-draft]").forEach(function(b){b.onclick=async function(){
    if(b.dataset.decide==="discard"&&!await askDialog("Buang draf ini?","Draf dibuang dan tidak terkirim. Percakapan tetap ada.","Buang draf"))return;
    var r=await api("/v1/chat/drafts/"+b.dataset.draft+"/"+b.dataset.decide,{method:"POST",body:{}});
    if(r.error){$("chatMsg").textContent="Gagal: "+plainError(r.error);say($("chatMsg").textContent)}else{say(b.dataset.decide==="approve"?"Draf disetujui dan diantrekan.":"Draf dibuang.");renderChat()}
  }});
}
async function renderSetting(){
  var r=await api("/v1/setting");
  if(r.error){pageError("Setting",r);return}
  var tabs=[["theme","Tema"],["channel","Channel"],["provider","Provider"],["scrape","Scrape"],["queue","Antrean dan campaign"],["followup","Follow Up"],["migration","Migrasi data lama"]];
  var body="";
  if(settingTab==="theme"){
    var themeNow=effectiveTheme()==="dark"?"Gelap":"Terang";
    body='<h2>Tema</h2><div class="theme-options" role="radiogroup" aria-label="Pilihan tema">'+
    [["system","Ikuti sistem"],["dark","Gelap"],["light","Terang"]].map(function(o){return '<label class="theme-card"><input type="radio" name="crmTheme" value="'+o[0]+'" data-theme-choice="'+o[0]+'"'+(themePreference===o[0]?" checked":"")+'>'+o[1]+"</label>"}).join("")+
    '</div><p class="muted" id="themeStatus">Tema sekarang: '+themeNow+'.</p>';
  }else if(settingTab==="channel"){
    var ca=r.channelAccounts||{limit:1,channels:{}};
    var chanOrder=["whatsapp","telegram","google","instagram","facebook","threads","linkedin","tiktok"];
    var chan=ca.channels[channelTab]||{name:channelTab,accounts:[],canAdd:false,limit:ca.limit};
    var chanConnected=chan.accounts.filter(function(a){return a.connected}).length;
    body='<h2>Channel</h2>'+'<div class="chan-tabs" role="tablist">'+
    chanOrder.map(function(id){var c=ca.channels[id];return '<button role="tab" data-chan="'+id+'" class="'+(channelTab===id?"active":"")+'" aria-selected="'+(channelTab===id)+'">'+esc(c?c.name:id)+"</button>"}).join("")+"</div>"+
    '<div class="acct-grid">'+
    chan.accounts.map(function(a){
      var actions="";
      if(a.overLimit)actions='<p class="err">'+esc(a.nextStep)+"</p>";
      else if(channelTab==="whatsapp"){var repairWaiting=a.repair&&["waiting_qr","syncing","preparing"].includes(a.repair.state);actions='<p id="waMsg-'+a.id+'"></p>'+repairPanelHtml(a.id,a.repair,"repairBoxSet",repairWaiting)+(a.connected&&!repairWaiting?'<button class="plain danger" data-unlink-wa="'+a.id+'">Putuskan tautan</button>':"");}
      else if(channelTab==="telegram")actions='<label for="tgToken-'+a.id+'">Token bot Telegram</label><input id="tgToken-'+a.id+'" type="password" placeholder="'+(a.tokenSet?"Token tersimpan, isi untuk mengganti":"Tempel token dari BotFather")+'"><button class="plain" data-save-tg="'+a.id+'">Simpan token Telegram</button><button class="plain" data-test-tg="'+a.id+'">Tes koneksi Telegram</button><p id="tgMsg-'+a.id+'"></p>';
      else if(channelTab==="google")actions=
        '<details><summary>Panduan Google Cloud</summary><p class="muted">1. Buka Google Cloud Console, buat proyek. 2. Aktifkan Gmail API, Drive API, Docs API, Sheets API, Calendar API, People API. 3. OAuth consent screen: External, tambahkan emailmu sebagai test user, atau Publish untuk produksi. 4. Credentials, Create OAuth client ID, tipe Desktop app. Untuk tipe Web, daftarkan redirect URI persis: '+esc(r.googleRedirectUri||"")+' 5. Salin Client ID dan Secret ke form ini. Secret tersegel di perangkat, tidak tampil lagi.</p></details>'+
        '<label for="gType-'+a.id+'">Tipe OAuth client</label><select id="gType-'+a.id+'"><option value="desktop"'+(a.clientType!=="web"?" selected":"")+'>Desktop app (disarankan)</option><option value="web"'+(a.clientType==="web"?" selected":"")+'>Web application</option></select>'+
        '<label for="gId-'+a.id+'">Client ID Google</label><input id="gId-'+a.id+'" autocomplete="off" placeholder="'+(a.clientIdSet?"Client ID tersimpan, isi untuk mengganti":"Tempel Client ID")+'">'+
        '<label for="gSecret-'+a.id+'">Client Secret Google</label><input id="gSecret-'+a.id+'" type="password" autocomplete="off" placeholder="Tempel Client Secret, tidak ditampilkan lagi">'+
        '<fieldset><legend>Layanan yang diminta izinnya</legend>'+[["gmail","Gmail"],["drive","Drive"],["docs","Docs"],["sheets","Sheets"],["calendar","Calendar"],["contacts","Kontak"]].map(function(sv){return '<label><input type="checkbox" class="gSvc-'+a.id+'" value="'+sv[0]+'" style="width:auto;min-height:auto"'+(!a.services||a.services.indexOf(sv[0])>=0?" checked":"")+'> '+sv[1]+"</label>"}).join("")+"</fieldset>"+
        '<button class="plain" data-save-google="'+a.id+'">Simpan kredensial Google</button>'+
        '<button class="plain" data-link-google="'+a.id+'">Tautkan Google</button>'+
        '<button class="plain" data-test-google="'+a.id+'">Tes koneksi Google</button>'+
        (a.connected?'<button class="plain danger" data-unlink-google="'+a.id+'">Putuskan tautan Google</button>':"")+
        '<label for="gAction-'+a.id+'">Fungsi Google Workspace</label><select id="gAction-'+a.id+'">'+[["gmail.list","Gmail: daftar email"],["gmail.send","Gmail: kirim email"],["gmail.draft","Gmail: buat draf"],["drive.list","Drive: daftar file"],["drive.upload","Drive: unggah teks"],["drive.download","Drive: unduh file"],["docs.read","Docs: baca dokumen"],["docs.create","Docs: buat dokumen"],["sheets.read","Sheets: baca"],["sheets.write","Sheets: tulis"],["calendar.list","Calendar: daftar acara"],["calendar.create","Calendar: buat acara"],["contacts.list","Kontak: daftar kontak"],["contacts.groups","Kontak: label kontak"]].map(function(o){return '<option value="'+o[0]+'">'+o[1]+"</option>"}).join("")+"</select>"+
        '<label for="gTo-'+a.id+'">Tujuan email / judul dokumen / judul acara / nama file</label><input id="gTo-'+a.id+'">'+
        '<label for="gSubject-'+a.id+'">Subjek email / ID file, dokumen, spreadsheet / rentang Sheets</label><input id="gSubject-'+a.id+'">'+
        '<label for="gBody-'+a.id+'">Isi email, draf, dokumen, file, nilai Sheets, atau deskripsi acara</label><textarea id="gBody-'+a.id+'"></textarea>'+
        '<label for="gStart-'+a.id+'">Mulai acara</label><input id="gStart-'+a.id+'" type="datetime-local">'+
        '<label for="gEnd-'+a.id+'">Selesai acara</label><input id="gEnd-'+a.id+'" type="datetime-local">'+
        '<button class="plain" data-run-google="'+a.id+'">Jalankan fungsi Google</button><p id="gMsg-'+a.id+'"></p><pre id="gOut-'+a.id+'" style="white-space:pre-wrap;word-break:break-word"></pre>';
      else if(["instagram","facebook","threads","linkedin","tiktok"].indexOf(channelTab)>=0){
        var caps=a.capabilities||{};
        actions='<details><summary>Panduan developer, review, webhook relay</summary><p class="muted">'+esc(((a.guide&&a.guide.steps)||[]).join(" "))+'</p><p class="muted">Redirect URI tester loopback: '+esc((r.socialRedirectUris||{})[channelTab]||"")+'<br>Webhook lokal: '+esc((r.socialWebhookUrls||{})[channelTab]||"")+' Relay HTTPS publik milik user meneruskan callback dan webhook ke alamat lokal ini. Tanpa kredensial dan review status belum live.</p></details>'+
        '<p class="muted">Kemampuan: '+Object.keys(caps).map(function(k){return k+" "+(caps[k].state||caps[k])}).join(" · ")+'</p>'+
        '<label for="socAppId-'+a.id+'">App ID atau Client ID</label><input id="socAppId-'+a.id+'" autocomplete="off" placeholder="'+(a.appIdSet?"Tersimpan, isi untuk mengganti":"Tempel App ID")+'">'+
        '<label for="socSecret-'+a.id+'">App Secret atau Client Secret</label><input id="socSecret-'+a.id+'" type="password" autocomplete="off" placeholder="Tersegel di perangkat, tidak ditampilkan lagi">'+
        '<label for="socRedirect-'+a.id+'">Redirect URI HTTPS relay atau loopback tester</label><input id="socRedirect-'+a.id+'" value="'+esc(a.redirectUri||((r.socialRedirectUris||{})[channelTab]||""))+'">'+
        '<label for="socRelay-'+a.id+'">URL relay webhook HTTPS</label><input id="socRelay-'+a.id+'" value="'+esc(a.relayUrl||"")+'" placeholder="https://relay.domainmu.id">'+
        '<label for="socWebhookSecret-'+a.id+'">Webhook secret</label><input id="socWebhookSecret-'+a.id+'" type="password" placeholder="Tersegel, bila platform memberi">'+
        '<label for="socReview-'+a.id+'">Status review</label><select id="socReview-'+a.id+'"><option value="not_started">Belum diajukan</option><option value="development">Mode developer atau tester</option><option value="submitted">Menunggu review</option><option value="approved">Disetujui</option><option value="rejected">Ditolak</option></select>'+
        '<label for="socPage-'+a.id+'">Page ID, IG user ID, atau Organization ID</label><input id="socPage-'+a.id+'" value="'+esc(a.pageId||a.igUserId||a.organizationId||"")+'">'+
        '<button class="plain" data-save-social="'+a.id+'">Simpan kredensial '+esc(chan.name)+'</button>'+
        '<button class="plain" data-link-social="'+a.id+'">Tautkan resmi '+esc(chan.name)+'</button>'+
        '<button class="plain" data-test-social="'+a.id+'">Tes koneksi</button>'+
        (a.connected?'<button class="plain danger" data-unlink-social="'+a.id+'">Putuskan tautan</button>':"")+
        '<label for="socAction-'+a.id+'">Fungsi channel</label><select id="socAction-'+a.id+'"><option value="post">Posting</option><option value="comment">Komentar atau balasan</option><option value="dm">DM atau pesan</option><option value="inbox">Inbox</option><option value="analytics">Analitik</option></select>'+
        '<label for="socTarget-'+a.id+'">Target ID, penerima, atau post ID</label><input id="socTarget-'+a.id+'">'+
        '<label for="socText-'+a.id+'">Teks posting, komentar, atau pesan</label><textarea id="socText-'+a.id+'"></textarea>'+
        '<button class="plain" data-run-social="'+a.id+'">Jalankan fungsi resmi</button>'+
        '<button class="plain" data-manual-social="'+a.id+'">Siapkan jalur manual aman</button>'+
        '<details><summary>Jalur sesi cookie dan extension, mati secara default</summary>'+
        '<p class="err">Jalur ini memakai sesi login dan otomasi browser di luar API resmi. Dapat melanggar ToS, akun dapat dibatasi, diblokir, atau ditutup. CRM Studio tidak menjanjikan aman. Saya memilih sendiri dan bertanggung jawab penuh.</p>'+
        '<label><input type="checkbox" id="socRisk-'+a.id+'" style="width:auto;min-height:auto"> Jalur sesi</label>'+
        '<label for="socCookie-'+a.id+'">Cookie sesi dari extension pairing, opsional</label><input id="socCookie-'+a.id+'" type="password" autocomplete="off" placeholder="Tersegel lokal, jangan kirim lewat chat">'+
        '<label for="socRateHour-'+a.id+'">Batas aksi per jam</label><input id="socRateHour-'+a.id+'" type="number" value="10" min="1" max="60">'+
        '<label for="socRateDay-'+a.id+'">Batas aksi per hari</label><input id="socRateDay-'+a.id+'" type="number" value="50" min="1" max="300">'+
        '<button class="plain" data-session-social="'+a.id+'">Aktifkan jalur sesi</button>'+
        '<button class="plain" data-pair-social="'+a.id+'">Buat kode pairing extension</button>'+
        '<button class="plain" data-session-action="'+a.id+'">Antrekan aksi sesi</button>'+
        '<button class="plain danger" data-kill-social="'+a.id+'">Jeda semua pengiriman akun</button>'+
        '<button class="plain danger" data-delete-session="'+a.id+'">Matikan dan hapus sesi</button></details>'+
        '<p id="socMsg-'+a.id+'"></p><pre id="socOut-'+a.id+'" style="white-space:pre-wrap;word-break:break-word"></pre>';
      }
      else actions='<button class="plain" disabled title="'+esc(a.nextStep||"")+'">Tautkan '+esc(chan.name)+"</button>";
      var remove=chan.accounts.length>1&&!a.connected?'<button class="plain danger" data-remove-acct="'+a.id+'">Hapus akun kosong</button>':"";
      return '<div class="acct-card"><h3>'+esc(chan.name)+" · "+esc(a.name)+'</h3><p class="status">'+esc(a.label)+"</p>"+
      (a.nextStep&&!a.overLimit?'<p class="muted">'+esc(a.nextStep)+"</p>":"")+actions+remove+"</div>";
    }).join("")+"</div>"+
    (ca.limit>1
      ? '<div class="add-row"><button class="plain" id="addAcct"'+(chan.canAdd?"":" disabled title=\\"Batas "+chan.limit+" akun per tab tercapai\\"")+'>Tambah akun '+esc(chan.name)+" ("+chan.accounts.length+"/"+chan.limit+")</button></div>"
      : '<p class="muted">Batas 1 akun per channel.</p>')+
    '<p id="chanMsg"></p>';
  }else if(settingTab==="provider"){
    var ps=r.providerStatus||{providers:[],settings:{},usage:{},label:"Provider belum dipilih."};
    var pv=ps.settings||{};
    var providerRows=ps.providers||[];
    var activeProvider=providerRows.filter(function(x){return x.id===pv.provider})[0]||providerRows[0]||{models:[],profile:{}};
    var localStatus=(r.localModels&&(r.localModels.ollama||r.localModels.opencode))?r.localModels:{};
    var activeLocal=localStatus[pv.provider]||null;
    var localModels=activeLocal&&activeLocal.models?activeLocal.models:[];
    var activeCatalog=activeProvider.catalog||ps.catalog||{entries:[],label:"Katalog belum diperiksa."};
    var catalogEntries=(activeCatalog.entries||[]).slice();
    localModels.forEach(function(m){if(!catalogEntries.some(function(e){return e.id===m}))catalogEntries.unshift({id:m,label:m,origin:"installed",state:"ready"})});
    if(!catalogEntries.length)catalogEntries=(activeProvider.models||[]).map(function(m){return {id:m,label:m,origin:activeProvider.local?"pullable":"fallback",state:activeProvider.local?"needs_pull":"unverified"}});
    var modelChoices=catalogEntries.map(function(e){return e.id});
    var providerOptions=providerRows.filter(function(x){return x.id!=="binder"||pv.provider==="binder"}).map(function(x){return '<option value="'+x.id+'"'+(pv.provider===x.id?" selected":"")+'>'+esc(x.name)+'</option>'}).join("");
    var modelOptions=modelChoices.map(function(m){return '<option value="'+esc(m)+'">'}).join("");
    var catalogBadge=function(e){return e.state==="deprecated"?"Deprecated":e.origin==="installed"?"Terpasang":e.origin==="pullable"?"Perlu ditarik":e.origin==="binder"?"Agen BINDER":e.origin==="live"?"Live":"Katalog bawaan"};
    var catalogOptions=catalogEntries.map(function(e){return '<button class="model-row" type="button" role="option" data-model="'+esc(e.id)+'" aria-selected="'+(e.id===pv.model)+'"><span class="model-name">'+esc(e.label||e.id)+(e.label&&e.label!==e.id?'<span class="model-id">'+esc(e.id)+'</span>':"")+'</span><span class="model-badge '+esc(e.state==="deprecated"?"deprecated":e.origin||"")+'">'+catalogBadge(e)+'</span></button>'}).join("");
    var catalogCheckLabel=ps.catalogCheck&&ps.catalogCheck.label?ps.catalogCheck.label:"";
    var binderSource=pv.source==="binder";
    var disabled=binderSource?" disabled":"";
    var keyPlaceholder=pv.provider==="binder"?"Tidak perlu, memakai agen BINDER":ps.keySource==="binder"?"API key sinkron dari BINDER":ps.keySet?"Tersegel di perangkat, kosongkan untuk tetap":activeProvider.keyRequired?"Tempel API key":"Tidak wajib";
    var localHtml=["ollama","opencode"].map(function(runtimeId){
      var localName=runtimeId==="ollama"?"Ollama":"OpenCode";
      var st=localStatus[runtimeId]||null;
      var localLabel=st?st.label:(localName+" belum diperiksa.");
      var installLabel=st&&st.installed?"Jalankan "+localName:"Pasang "+localName;
      return '<div class="card" id="localCard-'+runtimeId+'"'+(pv.provider===runtimeId?"":' hidden')+'><h3>'+localName+' lokal</h3><p class="status" id="localModelStatus-'+runtimeId+'">'+esc(localLabel)+'</p>'+
      '<p class="muted" id="localModelProgress-'+runtimeId+'">'+(st&&st.progress!=null?esc(Math.round(st.progress))+"%":"")+'</p>'+
      '<button class="plain" id="localInstallBtn-'+runtimeId+'" data-local-install="'+runtimeId+'" data-local-installed="'+(st&&st.installed?"1":"0")+'" type="button">'+installLabel+'</button>'+
      '<button class="plain" id="localPullBtn-'+runtimeId+'" data-local-pull="'+runtimeId+'" type="button">Tarik model</button>'+
      '<button class="plain" id="localRefreshBtn-'+runtimeId+'" data-local-refresh="'+runtimeId+'" type="button">Periksa lagi</button><p id="localModelMsg-'+runtimeId+'"></p></div>';
    }).join("");
    body='<h2>Provider</h2>'+verdictHtml("Model yang menjawab",(ps.label||"Provider belum dipilih."),"Model aktif "+esc(pv.model||"belum dipilih")+(binderSource?", tersinkron dari agen BINDER. Ganti model di BINDER.":", dipilih manual di sini."),"Pilih model dari katalog, tekan Simpan provider di bawah, lalu Tes koneksi.",pv.model?"good":"warn")+'<p class="status" id="providerStatusLabel">'+esc(ps.label||"")+'</p>'+
    '<p class="muted">Biaya bulan ini USD '+Number(ps.usage&&ps.usage.spentUsd||0).toFixed(2)+' dari batas USD '+Number(pv.monthlyBudgetUsd||0).toFixed(2)+'. Sisa USD '+Number(ps.remainingUsd||0).toFixed(2)+'.</p>'+
    '<label for="providerSource">Sumber provider</label><select id="providerSource"><option value="manual"'+(!binderSource?" selected":"")+'>Manual</option><option value="binder"'+(binderSource?" selected":"")+((pv.binder&&pv.binder.state==="synced")||binderSource?"":" disabled")+'>Sinkron dari BINDER'+((pv.binder&&pv.binder.state==="synced")||binderSource?"":" (buka BINDER dulu)")+'</option></select>'+
    '<label for="providerId">Provider</label><select id="providerId"'+disabled+'>'+providerOptions+'</select>'+
    '<label for="providerModelSearch">Cari model</label><input id="providerModelSearch" type="search" placeholder="Ketik nama model" autocomplete="off">'+
    '<div class="model-catalog-head"><label id="providerCatalogLabel">Katalog model</label><span class="model-catalog-count" id="providerCatalogCount">'+catalogEntries.length+' model</span><button class="plain" id="providerCatalogExpand" type="button" aria-expanded="false">Perbesar daftar</button></div><div class="model-catalog" id="providerCatalog" role="listbox" aria-labelledby="providerCatalogLabel" tabindex="0">'+catalogOptions+'</div>'+
    '<p class="muted" id="providerCatalogStatus">'+esc(activeCatalog.label||"")+(catalogCheckLabel?" "+esc(catalogCheckLabel):"")+'</p>'+
    '<label for="providerModel">Model aktif atau kustom</label><input id="providerModel" list="providerModels" value="'+esc(pv.model||"")+'" autocomplete="off" placeholder="Pilih dari katalog atau ketik model kustom"'+disabled+'><datalist id="providerModels">'+modelOptions+'</datalist>'+
    '<div id="providerBaseUrlRow"><label for="providerBaseUrl">Base URL</label><input id="providerBaseUrl" type="url" value="'+esc(pv.baseUrl||"")+'" placeholder="Otomatis untuk provider terpilih" autocomplete="off"'+disabled+'>'+
    '<label for="providerApiKey">API key</label><input id="providerApiKey" type="password" autocomplete="off" placeholder="'+esc(keyPlaceholder)+'"'+disabled+'>'+
    '<label><input type="checkbox" id="providerDeleteKey" style="width:auto;min-height:auto"'+disabled+'> Hapus API key tersimpan</label></div>'+
    localHtml+
    '<label for="providerBudget">Batas biaya per bulan (USD)</label><input id="providerBudget" type="number" min="0" step="0.01" value="'+esc(pv.monthlyBudgetUsd==null?10:pv.monthlyBudgetUsd)+'">'+
    '<label for="providerInputPrice">Harga input per 1 juta token (USD)</label><input id="providerInputPrice" type="number" min="0" step="0.0001" value="'+esc(pv.inputPricePerMillionUsd||0)+'">'+
    '<label for="providerOutputPrice">Harga output per 1 juta token (USD)</label><input id="providerOutputPrice" type="number" min="0" step="0.0001" value="'+esc(pv.outputPricePerMillionUsd||0)+'">'+
    '<label for="providerMaxTokens">Maksimum token jawaban</label><input id="providerMaxTokens" type="number" min="16" max="8000" value="'+esc(pv.maxOutputTokens||500)+'">'+
    '<label for="providerTemp">Temperature (kreativitas jawaban)</label><input id="providerTemp" type="number" min="0" max="2" step="0.1" value="'+esc(pv.temperature==null?0.4:pv.temperature)+'">'+
     '<div class="sticky-actions"><button class="primary" style="width:auto;margin-top:0" id="saveSetting" type="button">Simpan provider</button><button class="plain" id="providerModelsBtn" type="button">Muat model</button><button class="plain" id="providerRefreshBtn" type="button">Perbarui model</button><button class="plain" id="providerTestBtn" type="button">Tes koneksi</button></div><p id="providerMsg" aria-live="polite"></p>';
  }else if(settingTab==="scrape"){
    body='<h2>Scrape</h2><div class="card"><h3>Google Scrape</h3><details><summary>Panduan Places API (New)</summary><p class="muted">Google Cloud Console: aktifkan Places API (New) dan billing, buat API key, batasi hanya Places API (New), tempel di sini.</p></details>'+
    '<label for="googleApiKey">Kunci API Google Scrape</label><input id="googleApiKey" type="password" placeholder="'+(r.settings.scrape.googleApiKeySet?"Tersimpan, isi untuk mengganti":"Tempel kunci API Google")+'">'+
    '<button class="plain" id="testGoogleScrape" type="button">Tes koneksi Google Scrape</button><p id="gScrapeMsg"></p></div>'+
    '<label for="scrapeProvider">Jalur scrape</label><select id="scrapeProvider"><option value="">API resmi</option><option value="apify"'+(r.settings.scrape.provider==="apify"?" selected":"")+'>Apify</option></select>'+
    '<label for="apifyToken">Token Apify</label><input id="apifyToken" type="password" placeholder="'+(r.settings.scrape.apifyTokenSet?"Tersimpan, isi untuk mengganti":"Tempel token Apify")+'">'+
    '<label for="scrapeActor">Nama actor Apify umum</label><input id="scrapeActor" value="'+esc(r.settings.scrape.actor||"")+'" placeholder="username/actor">'+
    '<label for="xBearerToken">Token X resmi (Bearer)</label><input id="xBearerToken" type="password" placeholder="'+(r.settings.scrape.xBearerTokenSet?"Tersimpan, isi untuk mengganti":"Tempel Bearer Token X")+'">'+
    ["instagram","x","facebook","threads","tiktok"].map(function(src){return '<label for="actor-'+src+'">Actor Apify '+src+'</label><input id="actor-'+src+'" value="'+esc(r.settings.scrape["actor_"+src]||"")+'" placeholder="username/actor">'}).join("")+
    '<button class="plain" id="saveSetting">Simpan</button>';
  }else if(settingTab==="queue"){
    var q=r.settings.queue;
    body='<h2>Antrean dan campaign</h2>'+verdictHtml("Jadwal kirim",(r.queueStatus?r.queueStatus.label:""),"Kirim jam kerja "+esc(q.workStart)+" sampai "+esc(q.workEnd)+" WIB, tenang "+esc(q.quietStart)+" sampai "+esc(q.quietEnd)+" WIB, jeda acak "+esc(q.intervalMinSeconds)+" sampai "+esc(q.intervalMaxSeconds)+" detik antar pesan, batch pertama "+esc(q.batchSize)+", batas "+esc(q.dailyCapPerChannel)+" per channel per hari.","Ubah angka di bawah lalu tekan Simpan. Perubahan berlaku untuk antrean berikutnya.","")+'<p class="status">'+(r.queueStatus?r.queueStatus.label:"")+'</p>'+
    '<label for="workStart">Jam mulai kerja (WIB)</label><input id="workStart" type="time" value="'+esc(q.workStart)+'">'+
    '<label for="workEnd">Jam selesai kerja (WIB)</label><input id="workEnd" type="time" value="'+esc(q.workEnd)+'">'+
    '<label for="quietStart">Jam mulai tenang (WIB)</label><input id="quietStart" type="time" value="'+esc(q.quietStart)+'">'+
    '<label for="quietEnd">Jam selesai tenang (WIB)</label><input id="quietEnd" type="time" value="'+esc(q.quietEnd)+'">'+
    '<label for="intervalMin">Interval minimum antar pesan (detik)</label><input id="intervalMin" type="number" min="0" max="86400" value="'+esc(q.intervalMinSeconds)+'">'+
    '<label for="intervalMax">Interval maksimum antar pesan (detik)</label><input id="intervalMax" type="number" min="0" max="86400" value="'+esc(q.intervalMaxSeconds)+'">'+
    '<label for="batchSize">Ukuran batch pertama</label><input id="batchSize" type="number" value="'+esc(q.batchSize)+'">'+
    '<label for="dailyCap">Batas harian per channel</label><input id="dailyCap" type="number" value="'+esc(q.dailyCapPerChannel)+'">'+
    '<button class="plain" id="saveSetting">Simpan</button>';
  }else if(settingTab==="followup"){
    var fu=r.settings.followup||{silenceEnabled:true,silenceDays:[3,7,14],silenceMax:3,taskDueHours:{},payment:{},afterPay:{}};
    var due=fu.taskDueHours||{},pay=fu.payment||{},after=fu.afterPay||{};
    body='<h2>Follow Up dan pembayaran</h2>'+
    '<p class="muted">Ini pengaturan umum. Project bisa menimpanya di langkah Skenario, isian kosong di project ikut pengaturan umum ini. Sapa ulang berhenti sendiri saat prospek membalas, minta berhenti, atau sudah bayar. Tidak ada pesan terkirim tanpa persetujuan Anda.</p>'+
    '<div class="card"><h3>Sapa ulang yang diam</h3>'+
    '<label><input type="checkbox" id="fuSilenceEnabled" style="width:auto;min-height:auto"'+(fu.silenceEnabled?" checked":"")+'> Sapa ulang prospek yang diam</label>'+
    '<div class="fu-grid"><div><label for="fuSilenceDays">Hari sapa ulang, pisahkan koma</label><input id="fuSilenceDays" value="'+esc((fu.silenceDays||[]).join(", "))+'" placeholder="3, 7, 14"></div>'+
    '<div><label for="fuSilenceMax">Maksimal berapa kali</label><input id="fuSilenceMax" type="number" min="0" max="5" value="'+esc(fu.silenceMax)+'"></div></div></div>'+
    '<div class="card"><h3>Tenggat tugas sesudah balasan (jam)</h3><div class="fu-grid">'+
    [["fuDueMinat","Berminat",due.minat],["fuDueHarga","Tanya harga",due.tanya_harga],["fuDueJadwal","Minta jadwal",due.jadwal],["fuDueTidakJelas","Belum jelas",due.tidak_jelas],["fuDueTunda","Minta tunda",due.tunda]].map(function(f){return '<div><label for="'+f[0]+'">'+f[1]+'</label><input id="'+f[0]+'" type="number" min="1" max="720" value="'+esc(f[2]==null?"":f[2])+'"></div>'}).join("")+
    '</div></div>'+
    '<div class="card"><h3>Info pembayaran resmi</h3>'+
    '<p class="muted">Bila prospek bertanya cara bayar, info ini menjadi draf siap Anda setujui. Draf tidak terkirim sendiri.</p><div class="fu-grid">'+
    '<div><label for="fuPayPrice">Harga</label><input id="fuPayPrice" value="'+esc(pay.price||"")+'" placeholder="Contoh: Rp600.000 per tahun"></div>'+
    '<div><label for="fuPayMethods">Metode pembayaran</label><input id="fuPayMethods" value="'+esc(pay.methods||"")+'" placeholder="Contoh: transfer bank atau QRIS"></div>'+
    '<div><label for="fuPayAccount">Rekening</label><input id="fuPayAccount" value="'+esc(pay.account||"")+'" placeholder="Bank, nomor rekening, nama pemilik"></div>'+
    '<div><label for="fuPayQris">QRIS, teks atau link resmi</label><input id="fuPayQris" value="'+esc(pay.qris||"")+'" placeholder="https:// atau teks QRIS"></div></div></div>'+
    '<div class="card"><h3>Pengingat sesudah bayar (hari)</h3>'+
    '<p class="muted">Dibuat sebagai tugas terjadwal saat tombol Sudah bayar ditekan. Angka 0 berarti pengingat itu mati.</p><div class="fu-grid">'+
    [["fuAfterThanks","Terima kasih, hari ke",after.thanksDays],["fuAfterUsage","Cek pemakaian, hari ke",after.usageDays],["fuAfterRenew","Ingatkan perpanjangan, hari sebelum jatuh tempo",after.renewBeforeDays],["fuAfterCycle","Hari siklus sampai jatuh tempo berikutnya",after.cycleDays]].map(function(f){return '<div><label for="'+f[0]+'">'+f[1]+'</label><input id="'+f[0]+'" type="number" min="0" max="730" value="'+esc(f[2]==null?"":f[2])+'"></div>'}).join("")+
    '</div></div>'+
    '<div class="card"><h3>Pola chat per fase dan pemicu</h3>'+
    '<p class="muted">Variabel yang bisa dipakai: {name} nama, {city} kota, {category} kategori, {price} harga, {method} metode, {link} tautan pola ini. Draf otomatis memakai pola ini dan tetap menunggu persetujuan Anda sebelum terkirim.</p>'+
    chatPatternFieldsHtml("fuPat",fu.patterns,false)+'</div>'+
    '<button class="primary" id="saveSetting" type="button" style="width:auto;min-height:48px">Simpan Follow Up</button>';
  }else if(settingTab==="migration"){
    body='<h2>Migrasi data lama</h2>'+
    '<label for="migCsv">CSV ekspor lama</label><textarea id="migCsv"></textarea><button class="plain" id="migImport">Impor migrasi</button><p id="migMsg"></p>';
  }
  $("page").innerHTML='<div class="split"><section class="pane" tabindex="0" aria-label="Kolom kiri"><div class="tabs">'+
  tabs.map(function(t){return '<button data-tab="'+t[0]+'" class="'+(settingTab===t[0]?"active":"")+'">'+t[1]+"</button>"}).join("")+
  '</div></section><section class="pane" tabindex="0" aria-label="Kolom kanan">'+body+'<p id="setMsg" aria-live="polite"></p></section></div>';
  document.querySelectorAll("button[data-tab]").forEach(function(b){b.onclick=function(){settingTab=b.dataset.tab;if(qrTimer){clearInterval(qrTimer);qrTimer=null}renderSetting()}});
  document.querySelectorAll("[data-theme-choice]").forEach(function(input){input.onchange=function(){setThemePreference(input.value);var st=$("themeStatus");if(st)st.textContent="Tema sekarang: "+(effectiveTheme()==="dark"?"Gelap":"Terang")+"." }});
  wireExport();
  document.querySelectorAll("button[data-chan]").forEach(function(b){b.onclick=function(){channelTab=b.dataset.chan;if(qrTimer){clearInterval(qrTimer);qrTimer=null}renderSetting()}});
  var addAcct=$("addAcct");
  if(addAcct)addAcct.onclick=async function(){
    var res=await api("/v1/setting/channel/"+channelTab+"/accounts",{method:"POST",body:{}});
    if(res.error){$("chanMsg").textContent="Gagal: "+plainError(res.error);$("chanMsg").className="err";return}
    renderSetting();
  };
  document.querySelectorAll("button[data-remove-acct]").forEach(function(b){b.onclick=async function(){
    if(!await askDialog("Hapus akun kosong ini?","Akun kosong dihapus dari daftar. Akun terhubung tidak bisa dihapus.","Hapus akun kosong"))return;
    var res=await api("/v1/setting/channel/"+channelTab+"/accounts/"+b.dataset.removeAcct+"/remove",{method:"POST",body:{}});
    if(res.error){$("chanMsg").textContent="Gagal: "+plainError(res.error);$("chanMsg").className="err";return}
    renderSetting();
  }});
  ((chan&&chan.accounts)||[]).filter(function(a){return channelTab==="whatsapp"&&a.repair}).forEach(function(a){
    var show=wireRepairPanel("repairBoxSet",a.id,renderSetting);
    if(["waiting_qr","syncing","preparing"].includes(a.repair.state))
      api("/v1/setting/whatsapp/repair/status",{method:"POST",body:{accountId:a.id},timeout:180000}).then(function(res){if(show)show(res)});
  });
  document.querySelectorAll("button[data-unlink-wa]").forEach(function(b){b.onclick=async function(){
    if(!await askDialog("Putuskan tautan WhatsApp?","Pengiriman WhatsApp berhenti sampai ditautkan lagi lewat QR. Lead dan riwayat tetap ada.","Putuskan tautan"))return;
    var r=await api("/v1/setting/whatsapp/unlink",{method:"POST",body:{accountId:b.dataset.unlinkWa}});
    if(r.error){$("chanMsg").textContent="Gagal: "+plainError(r.error);$("chanMsg").className="err";return}
    renderSetting();
  }});
  document.querySelectorAll("button[data-save-tg]").forEach(function(b){b.onclick=async function(){
    var accountId=b.dataset.saveTg,values={};
    values["telegramBotToken:"+accountId]=$("tgToken-"+accountId).value;
    var res=await api("/v1/setting",{method:"PUT",body:{tab:"channel",values:values}});
    $("tgMsg-"+accountId).textContent=res.error?("Gagal: "+plainError(res.error)):"Token Telegram tersimpan di perangkat ini.";
  }});
  document.querySelectorAll("button[data-test-tg]").forEach(function(b){b.onclick=async function(){
    var accountId=b.dataset.testTg;
    var res=await api("/v1/setting/telegram/test",{method:"POST",body:{accountId:accountId}});
    $("tgMsg-"+accountId).textContent=res.label+(res.nextStep?" "+res.nextStep:"");
    $("tgMsg-"+accountId).className=res.ok?"ok":"err";
  }});
  document.querySelectorAll("button[data-save-google]").forEach(function(b){b.onclick=async function(){
    var id=b.dataset.saveGoogle;
    var res=await api("/v1/setting/google/credentials",{method:"POST",body:{accountId:id,clientId:$("gId-"+id).value,clientSecret:$("gSecret-"+id).value,clientType:$("gType-"+id).value}});
    $("gMsg-"+id).textContent=res.error?("Gagal: "+(res.message||plainError(res.error))):"Kredensial Google tersimpan tersegel di perangkat ini.";
    $("gMsg-"+id).className=res.error?"err":"ok";if(!res.error)setTimeout(renderSetting,600);
  }});
  document.querySelectorAll("button[data-link-google]").forEach(function(b){b.onclick=async function(){
    var id=b.dataset.linkGoogle;
    var services=Array.from(document.querySelectorAll(".gSvc-"+id+":checked")).map(function(x){return x.value});
    $("gMsg-"+id).textContent="Membuka halaman persetujuan resmi Google…";
    var res=await api("/v1/setting/google/link/start",{method:"POST",body:{accountId:id,services:services}});
    if(res.error){$("gMsg-"+id).textContent="Gagal: "+(res.message||plainError(res.error));$("gMsg-"+id).className="err";return}
    window.open(res.authUrl,"_blank");
    $("gMsg-"+id).textContent="Setujui di tab Google yang terbuka, lalu kembali ke sini. Status diperiksa otomatis.";
    var tries=0;var timer=setInterval(async function(){tries++;var s=await api("/v1/setting");var acct=s.channelAccounts&&s.channelAccounts.channels.google.accounts.filter(function(a){return a.id===id})[0];
      if(acct&&acct.connected){clearInterval(timer);renderSetting()}
      if(tries>40)clearInterval(timer)},3000);
  }});
  document.querySelectorAll("button[data-test-google]").forEach(function(b){b.onclick=async function(){
    var id=b.dataset.testGoogle;var res=await api("/v1/setting/google/test",{method:"POST",body:{accountId:id}});
    $("gMsg-"+id).textContent=res.error?("Gagal: "+(res.message||plainError(res.error))):res.label;$("gMsg-"+id).className=res.error?"err":"ok";
  }});
  document.querySelectorAll("button[data-unlink-google]").forEach(function(b){b.onclick=async function(){
    if(!await askDialog("Putuskan tautan Google?","Fungsi Google berhenti sampai ditautkan lagi. Data lokal tetap ada.","Putuskan tautan"))return;
    var id=b.dataset.unlinkGoogle;var res=await api("/v1/setting/google/unlink",{method:"POST",body:{accountId:id}});
    if(res.error){$("gMsg-"+id).textContent="Gagal: "+(res.message||plainError(res.error));return}renderSetting();
  }});
  document.querySelectorAll("button[data-run-google]").forEach(function(b){b.onclick=async function(){
    var id=b.dataset.runGoogle,action=$("gAction-"+id).value;
    var to=$("gTo-"+id).value,sub=$("gSubject-"+id).value,bodyText=$("gBody-"+id).value;
    var params={to:to,subject:sub,body:bodyText,title:to,summary:to,name:to,content:bodyText,description:bodyText,
      fileId:sub,documentId:sub,spreadsheetId:sub,range:sub||"A1:Z100",value:bodyText,query:sub,start:$("gStart-"+id).value,end:$("gEnd-"+id).value};
    $("gMsg-"+id).textContent="Menjalankan "+action+"…";
    var res=await api("/v1/setting/google/action",{method:"POST",body:{accountId:id,action:action,params:params},timeout:60000});
    if(res.error){$("gMsg-"+id).textContent="Gagal: "+(res.message||plainError(res.error));$("gMsg-"+id).className="err";return}
    $("gMsg-"+id).textContent=(res.result&&res.result.label)||"Selesai.";$("gMsg-"+id).className="ok";
    $("gOut-"+id).textContent=JSON.stringify(res.result,null,2).slice(0,6000);
  }});
  function socMsg(id,res,okText){var el=$("socMsg-"+id);if(!el)return;el.textContent=res.error?("Gagal: "+(res.message||plainError(res.error))):(okText||"Selesai.");el.className=res.error?"err":"ok";var out=$("socOut-"+id);if(out&&res.result)out.textContent=JSON.stringify(res.result,null,2).slice(0,6000)}
  document.querySelectorAll("button[data-save-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.saveSocial;var res=await api("/v1/setting/social/"+channelTab+"/credentials",{method:"POST",body:{accountId:id,appId:$("socAppId-"+id).value,appSecret:$("socSecret-"+id).value,redirectUri:$("socRedirect-"+id).value,relayUrl:$("socRelay-"+id).value,webhookSecret:$("socWebhookSecret-"+id).value,reviewState:$("socReview-"+id).value,pageId:$("socPage-"+id).value,igUserId:$("socPage-"+id).value,organizationId:$("socPage-"+id).value}});socMsg(id,res,"Kredensial tersegel di perangkat.");if(!res.error)setTimeout(renderSetting,600)}});
  document.querySelectorAll("button[data-link-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.linkSocial;var res=await api("/v1/setting/social/"+channelTab+"/link/start",{method:"POST",body:{accountId:id,redirectUri:$("socRedirect-"+id).value}});if(res.error){socMsg(id,res);return}window.open(res.result.authUrl,"_blank");socMsg(id,res,"Setujui di halaman resmi platform, lalu kembali. Status diperiksa saat halaman dimuat ulang.")}});
  document.querySelectorAll("button[data-test-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.testSocial;socMsg(id,await api("/v1/setting/social/"+channelTab+"/test",{method:"POST",body:{accountId:id}}),"Koneksi resmi bekerja.")}});
  document.querySelectorAll("button[data-unlink-social]").forEach(function(b){b.onclick=async function(){if(!await askDialog("Putuskan tautan channel ini?","Fungsi resmi channel berhenti sampai ditautkan lagi. Data lokal tetap ada.","Putuskan tautan"))return;var id=b.dataset.unlinkSocial;var res=await api("/v1/setting/social/"+channelTab+"/unlink",{method:"POST",body:{accountId:id}});socMsg(id,res,"Tautan diputuskan.");if(!res.error)setTimeout(renderSetting,600)}});
  document.querySelectorAll("button[data-run-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.runSocial;var action=$("socAction-"+id).value;var res=await api("/v1/setting/social/"+channelTab+"/action",{method:"POST",body:{accountId:id,action:action,params:{text:$("socText-"+id).value,targetId:$("socTarget-"+id).value,recipientId:$("socTarget-"+id).value,postId:$("socTarget-"+id).value}},timeout:60000});socMsg(id,res,"Fungsi resmi selesai.")}});
  document.querySelectorAll("button[data-manual-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.manualSocial;var res=await api("/v1/setting/social/"+channelTab+"/manual",{method:"POST",body:{accountId:id,action:$("socAction-"+id).value,text:$("socText-"+id).value}});socMsg(id,res,"Jalur manual siap. Buka platform resmi dan tekan kirim sendiri.");if(res.result&&res.result.url)window.open(res.result.url,"_blank")}});
  document.querySelectorAll("button[data-session-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.sessionSocial;var res=await api("/v1/setting/social/"+channelTab+"/session",{method:"POST",body:{accountId:id,ack:$("socRisk-"+id).checked,cookie:$("socCookie-"+id).value,ttlDays:30,ratePerHour:Number($("socRateHour-"+id).value),ratePerDay:Number($("socRateDay-"+id).value)}});socMsg(id,res,"Jalur sesi aktif dengan persetujuan risiko tercatat maksimal 30 hari.");if(!res.error)setTimeout(renderSetting,600)}});
  document.querySelectorAll("button[data-pair-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.pairSocial;socMsg(id,await api("/v1/setting/social/"+channelTab+"/pairing",{method:"POST",body:{accountId:id}}),"Kode pairing extension dibuat, berlaku singkat.")}});
  document.querySelectorAll("button[data-session-action]").forEach(function(b){b.onclick=async function(){var id=b.dataset.sessionAction;var res=await api("/v1/setting/social/"+channelTab+"/action",{method:"POST",body:{accountId:id,action:"session",params:{action:$("socAction-"+id).value,text:$("socText-"+id).value,target:$("socTarget-"+id).value}}});socMsg(id,res,"Aksi sesi diantrekan untuk extension, belum diklaim terkirim.")}});
  document.querySelectorAll("button[data-kill-social]").forEach(function(b){b.onclick=async function(){var id=b.dataset.killSocial;socMsg(id,await api("/v1/setting/social/"+channelTab+"/kill",{method:"POST",body:{accountId:id}}),"Jeda semua pengiriman akun aktif, sesi dimatikan.")}});
  document.querySelectorAll("button[data-delete-session]").forEach(function(b){b.onclick=async function(){var id=b.dataset.deleteSession;var res=await api("/v1/setting/social/"+channelTab+"/session/delete",{method:"POST",body:{accountId:id}});socMsg(id,res,"Sesi dihapus dari perangkat.");if(!res.error)setTimeout(renderSetting,600)}});
  var testGs=$("testGoogleScrape");
  if(testGs)testGs.onclick=async function(){
    if($("googleApiKey").value){await api("/v1/setting",{method:"PUT",body:{tab:"scrape",values:{googleApiKey:$("googleApiKey").value}}})}
    var res=await api("/v1/setting/google-scrape/test",{method:"POST",body:{}});
    $("gScrapeMsg").textContent=res.error?("Gagal: "+(res.message||plainError(res.error))):res.label;
    $("gScrapeMsg").className=res.error?"err":"ok";
  };
  if(settingTab==="followup")wireChatPatternPreview("fuPat","fuPayPrice","fuPayMethods");
  var save=$("saveSetting");
  if(save)save.onclick=async function(){
    var values={};
    if(settingTab==="scrape")values={provider:$("scrapeProvider").value,googleApiKey:$("googleApiKey").value,apifyToken:$("apifyToken").value,actor:$("scrapeActor").value,xBearerToken:$("xBearerToken").value,actor_instagram:$("actor-instagram").value,actor_x:$("actor-x").value,actor_facebook:$("actor-facebook").value,actor_threads:$("actor-threads").value,actor_tiktok:$("actor-tiktok").value};
    if(settingTab==="provider")values={source:$("providerSource").value,provider:$("providerId").value,model:$("providerModel").value.trim(),baseUrl:$("providerBaseUrl").value.trim(),apiKey:$("providerApiKey").value,deleteApiKey:$("providerDeleteKey").checked,monthlyBudgetUsd:Number($("providerBudget").value),inputPricePerMillionUsd:Number($("providerInputPrice").value),outputPricePerMillionUsd:Number($("providerOutputPrice").value),maxOutputTokens:Number($("providerMaxTokens").value),temperature:Number($("providerTemp").value)};
    if(settingTab==="followup")values={silenceEnabled:$("fuSilenceEnabled").checked,silenceDays:$("fuSilenceDays").value,silenceMax:Number($("fuSilenceMax").value),taskDueHours:{minat:Number($("fuDueMinat").value),tanya_harga:Number($("fuDueHarga").value),jadwal:Number($("fuDueJadwal").value),tidak_jelas:Number($("fuDueTidakJelas").value),tunda:Number($("fuDueTunda").value)},payment:{price:$("fuPayPrice").value,methods:$("fuPayMethods").value,account:$("fuPayAccount").value,qris:$("fuPayQris").value},afterPay:{thanksDays:Number($("fuAfterThanks").value),usageDays:Number($("fuAfterUsage").value),renewBeforeDays:Number($("fuAfterRenew").value),cycleDays:Number($("fuAfterCycle").value)},patterns:collectChatPatterns("fuPat")};
    if(settingTab==="queue")values={workStart:$("workStart").value,workEnd:$("workEnd").value,quietStart:$("quietStart").value,quietEnd:$("quietEnd").value,intervalMinSeconds:Number($("intervalMin").value),intervalMaxSeconds:Number($("intervalMax").value),batchSize:Number($("batchSize").value),dailyCapPerChannel:Number($("dailyCap").value)};
    var res=await api("/v1/setting",{method:"PUT",body:{tab:settingTab,values:values}});
    $("setMsg").textContent=res.error?("Gagal: "+(res.message||plainError(res.error))):"Tersimpan.";
    if(!res.error&&settingTab==="provider")setTimeout(renderSetting,500);
  };
  var providerSaveValues=function(){return {source:$("providerSource").value,provider:$("providerId").value,model:$("providerModel").value.trim(),baseUrl:$("providerBaseUrl").value.trim(),apiKey:$("providerApiKey").value,deleteApiKey:$("providerDeleteKey").checked,monthlyBudgetUsd:Number($("providerBudget").value),inputPricePerMillionUsd:Number($("providerInputPrice").value),outputPricePerMillionUsd:Number($("providerOutputPrice").value),maxOutputTokens:Number($("providerMaxTokens").value),temperature:Number($("providerTemp").value)}};
  var providerRowsForUi=(r.providerStatus&&r.providerStatus.providers)||[];
  var providerLocalForUi=r.localModels||{};
  var providerCatalogEntries=[];
  var catalogBadgeUi=function(e){return e.state==="deprecated"?"Deprecated":e.origin==="installed"?"Terpasang":e.origin==="pullable"?"Perlu ditarik":e.origin==="binder"?"Agen BINDER":e.origin==="live"?"Live":"Katalog bawaan"};
  var chooseProviderModel=function(model){
    if($("providerSource").value==="binder"){$("providerMsg").textContent="Model agen BINDER diganti di BINDER, lalu sinkron otomatis ke CRM Studio.";renderProviderCatalog(providerCatalogEntries);return}
    $("providerModel").value=model;
    $("providerMsg").textContent="Model dipilih. Tekan Simpan.";
    renderProviderCatalog(providerCatalogEntries);
  };
  var renderProviderCatalog=function(entries,label){
    providerCatalogEntries=(entries||[]).slice();
    var query=($("providerModelSearch")&&$("providerModelSearch").value||"").toLowerCase();
    var shown=providerCatalogEntries.filter(function(e){return !query||String(e.id+" "+(e.label||"")).toLowerCase().indexOf(query)>=0});
    if($("providerCatalogCount"))$("providerCatalogCount").textContent=shown.length+" dari "+providerCatalogEntries.length+" model";
    if($("providerCatalog")){
      $("providerCatalog").innerHTML=shown.length?shown.map(function(e){return '<button class="model-row" type="button" role="option" data-model="'+esc(e.id)+'" aria-selected="'+(e.id===$("providerModel").value)+'"><span class="model-name">'+esc(e.label||e.id)+(e.label&&e.label!==e.id?'<span class="model-id">'+esc(e.id)+'</span>':"")+'</span><span class="model-badge '+esc(e.state==="deprecated"?"deprecated":e.origin||"")+'">'+catalogBadgeUi(e)+'</span></button>'}).join(""):'<div class="model-empty">Tidak ada model cocok. Ubah pencarian atau ketik model kustom.</div>';
      $("providerCatalog").querySelectorAll("button[data-model]").forEach(function(b){b.onclick=function(){chooseProviderModel(b.dataset.model)}});
      var selected=$("providerCatalog").querySelector('[aria-selected="true"]');
      if(selected)selected.scrollIntoView({block:"nearest"});
    }
    if($("providerModels"))$("providerModels").innerHTML=shown.map(function(e){return '<option value="'+esc(e.id)+'">'}).join("");
    if(label&&$("providerCatalogStatus"))$("providerCatalogStatus").textContent=label;
  };
  var catalogForRow=function(row){
    var entries=row&&row.catalog&&row.catalog.entries?row.catalog.entries.slice():(row&&row.models||[]).map(function(m){return {id:m,label:m,origin:row.local?"pullable":"fallback",state:row.local?"needs_pull":"unverified"}});
    var local=providerLocalForUi[row.id]||null;
    if(local&&local.models)local.models.forEach(function(m){if(!entries.some(function(e){return e.id===m}))entries.unshift({id:m,label:m,origin:"installed",state:"ready"})});
    return {entries:entries,label:row&&row.catalog?row.catalog.label:""};
  };
  var setProviderFieldsEnabled=function(enabled){
    ["providerId","providerModel","providerBaseUrl","providerApiKey","providerDeleteKey"].forEach(function(id){var el=$(id);if(el)el.disabled=!enabled});
  };
  var providerSourceEl=$("providerSource");
  if(providerSourceEl)providerSourceEl.onchange=function(){
    setProviderFieldsEnabled(providerSourceEl.value==="manual");
    if($("providerMsg"))$("providerMsg").textContent=providerSourceEl.value==="manual"?"Sumber manual. Tekan Simpan.":"Sinkron dari BINDER.";
  };
  var providerIdEl=$("providerId");
  if(providerIdEl)providerIdEl.onchange=function(){
    var row=providerRowsForUi.filter(function(x){return x.id===providerIdEl.value})[0]||{models:[],profile:{},defaultModel:"",keyRequired:true,local:false};
    var profile=row.profile||{};
    var local=providerLocalForUi[row.id]||null;
    var catalog=catalogForRow(row);
    var choices=catalog.entries.map(function(e){return e.id});
    $("providerModel").value=profile.model||row.defaultModel||choices[0]||"";
    if($("providerModelSearch"))$("providerModelSearch").value="";
    renderProviderCatalog(catalog.entries,catalog.label);
    $("providerBaseUrl").value=profile.baseUrl||"";
    $("providerApiKey").value="";
    $("providerApiKey").placeholder=row.keySource==="binder"?"API key sinkron dari BINDER":row.keySet?"Tersegel di perangkat, kosongkan untuk tetap":row.keyRequired?"Tempel API key":"Tidak wajib";
    $("providerDeleteKey").checked=false;
    if($("providerStatusLabel"))$("providerStatusLabel").textContent=row.name+" · "+($("providerModel").value||"model belum dipilih")+". Tekan Simpan.";
    ["ollama","opencode"].forEach(function(runtimeId){var card=$("localCard-"+runtimeId);if(card)card.hidden=providerIdEl.value!==runtimeId});
    var keyRow=$("providerBaseUrlRow");if(keyRow)keyRow.hidden=Boolean(row.local);
    if(row.local&&$("providerMsg"))$("providerMsg").textContent=local?local.label:"Tekan Pasang.";
  };
  if($("providerCatalog")){
    var initialRow=providerRowsForUi.filter(function(x){return x.id===$("providerId").value})[0];
    if(initialRow){var initialCatalog=catalogForRow(initialRow);renderProviderCatalog(initialCatalog.entries,initialCatalog.label)}
    var expandBtn=$("providerCatalogExpand");
    if(expandBtn)expandBtn.onclick=function(){var box=$("providerCatalog"),open=box.classList.toggle("expanded");expandBtn.setAttribute("aria-expanded",String(open));expandBtn.textContent=open?"Perkecil daftar":"Perbesar daftar"};
    $("providerCatalog").onkeydown=function(ev){
      var rows=Array.from($("providerCatalog").querySelectorAll("button[data-model]"));
      if(!rows.length)return;
      var at=rows.indexOf(document.activeElement);
      if(at<0)at=rows.findIndex(function(b){return b.getAttribute("aria-selected")==="true"});
      var next=null;
      if(ev.key==="ArrowDown")next=rows[Math.min(rows.length-1,at+1)];
      else if(ev.key==="ArrowUp")next=rows[Math.max(0,at-1)];
      else if(ev.key==="Home")next=rows[0];
      else if(ev.key==="End")next=rows[rows.length-1];
      else if(ev.key==="PageDown")next=rows[Math.min(rows.length-1,at+10)];
      else if(ev.key==="PageUp")next=rows[Math.max(0,at-10)];
      else if((ev.key==="Enter"||ev.key===" ")&&at>=0){ev.preventDefault();chooseProviderModel(rows[at].dataset.model);return}
      if(next){ev.preventDefault();next.focus();next.scrollIntoView({block:"nearest"})}
    };
  }
  if($("providerModelSearch"))$("providerModelSearch").oninput=function(){renderProviderCatalog(providerCatalogEntries)};
  if(r.providerStatus&&r.providerStatus.catalogCheck&&r.providerStatus.catalogCheck.state==="checking"&&!window.__providerCatalogPoll){
    window.__providerCatalogPoll=setTimeout(function(){window.__providerCatalogPoll=null;if(page==="setting"&&settingTab==="provider")renderSetting()},2500);
  }
  var refreshLocalStatus=async function(){
    var res=await api("/v1/setting/provider/local",{timeout:20000});
    if(res.error||!res.localModels)return null;
    providerLocalForUi=res.localModels;
    var runtimeId=$("providerId").value;
    var row=providerLocalForUi[runtimeId];
    if(row&&$("localModelStatus-"+runtimeId))$("localModelStatus-"+runtimeId).textContent=row.label;
    if(row&&$("localModelProgress-"+runtimeId))$("localModelProgress-"+runtimeId).textContent=row.progress!=null?Math.round(row.progress)+"%":"";
    return row;
  };
  document.querySelectorAll("button[data-local-refresh]").forEach(function(b){b.onclick=async function(){await refreshLocalStatus();setTimeout(renderSetting,300)}});
  document.querySelectorAll("button[data-local-install]").forEach(function(b){b.onclick=async function(){
    var runtimeId=b.dataset.localInstall,msg=$("localModelMsg-"+runtimeId);
    var startOnly=b.dataset.localInstalled==="1";
    msg.textContent=(startOnly?"Menjalankan ":"Menyiapkan ")+(runtimeId==="ollama"?"Ollama":"OpenCode")+"…";
    var saved=await api("/v1/setting",{method:"PUT",body:{tab:"provider",values:providerSaveValues()}});
    if(saved.error){msg.textContent="Gagal: "+plainError(saved.error);return}
    var poll=setInterval(refreshLocalStatus,2000);
    var res=await api(startOnly?"/v1/setting/provider/local/start":"/v1/setting/provider/local/install",{method:"POST",body:{runtime:runtimeId},timeout:1800000});
    clearInterval(poll);
    msg.textContent=res.error?("Gagal: "+plainError(res.error)):(res.status&&res.status.label||"Siap.");
    msg.className=res.error?"err":"ok";
    setTimeout(renderSetting,700);
  }});
  document.querySelectorAll("button[data-local-pull]").forEach(function(b){b.onclick=async function(){
    var runtimeId=b.dataset.localPull,model=$("providerModel").value.trim(),msg=$("localModelMsg-"+runtimeId);
    if(!model){msg.textContent="Pilih model dulu.";return}
    msg.textContent="Menarik model "+model+"…";
    var saved=await api("/v1/setting",{method:"PUT",body:{tab:"provider",values:providerSaveValues()}});
    if(saved.error){msg.textContent="Gagal: "+plainError(saved.error);return}
    var poll=setInterval(refreshLocalStatus,2000);
    var res=await api("/v1/setting/provider/local/pull",{method:"POST",body:{runtime:runtimeId,model:model},timeout:3600000});
    clearInterval(poll);
    msg.textContent=res.error?("Gagal: "+plainError(res.error)):(res.status&&res.status.label||"Model siap.");
    msg.className=res.error?"err":"ok";
    setTimeout(renderSetting,700);
  }});
  var providerModelsBtn=$("providerModelsBtn");if(providerModelsBtn)providerModelsBtn.onclick=async function(){
    $("providerMsg").textContent="Memuat katalog model…";
    var res=await api("/v1/setting/provider/models",{method:"POST",body:{provider:$("providerId").value,model:$("providerModel").value.trim(),baseUrl:$("providerBaseUrl").value.trim(),apiKey:$("providerApiKey").value},timeout:60000});
    if(res.error){$("providerMsg").textContent="Gagal: "+plainError(res.error);$("providerMsg").className="err";return}
    renderProviderCatalog(res.entries||(res.models||[]).map(function(m){return {id:m,label:m,origin:"live",state:"ready"}}),res.label);
    $("providerMsg").textContent=res.label;$("providerMsg").className="ok";
  };
  var providerRefreshBtn=$("providerRefreshBtn");if(providerRefreshBtn)providerRefreshBtn.onclick=async function(){
    $("providerMsg").textContent="Memperbarui katalog model tiap provider…";
    var res=await api("/v1/setting/provider/catalog/refresh",{method:"POST",body:{},timeout:180000});
    if(res.error){$("providerMsg").textContent="Gagal: "+plainError(res.error);$("providerMsg").className="err";return}
    var row=res.providerStatus&&res.providerStatus.providers.filter(function(x){return x.id===$("providerId").value})[0];
    if(row){var catalog=catalogForRow(row);renderProviderCatalog(catalog.entries,(catalog.label?catalog.label+" ":"")+res.label)}
    $("providerMsg").textContent=res.label;$("providerMsg").className="ok";
  };
  var providerTestBtn=$("providerTestBtn");if(providerTestBtn)providerTestBtn.onclick=async function(){$("providerMsg").textContent="Menguji koneksi…";var saved=await api("/v1/setting",{method:"PUT",body:{tab:"provider",values:providerSaveValues()}});if(saved.error){$("providerMsg").textContent="Gagal: "+plainError(saved.error);return}var res=await api("/v1/setting/provider/test",{method:"POST",body:{},timeout:190000});$("providerMsg").textContent=res.error?("Gagal: "+plainError(res.error)):res.label;$("providerMsg").className=res.error?"err":"ok";await refreshLocalStatus();if(!res.error)setTimeout(renderSetting,700)};
  var mig=$("migImport");
  if(mig)mig.onclick=async function(){
    var res=await api("/v1/setting/migration-import",{method:"POST",body:{csv:$("migCsv").value}});
    $("migMsg").textContent=res.error?("Gagal: "+plainError(res.error)):("Impor: "+res.added+" masuk, "+res.duplicates+" duplikat, "+res.invalid+" tidak valid.");
  };
}
$("logoutBtn").onclick=logout;
renderRail();
refresh();
</script></body></html>`;
}
export function adminHtml() {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>CRM Studio Admin</title><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" href="/icon-192x192.png" sizes="192x192"><link rel="apple-touch-icon" href="/icon-192x192.png"><style>${style}body{display:block;height:auto;padding:28px}</style></head><body>
<h1 style="font-size:32px">Admin CRM Studio</h1>
<label for="adminToken">Token admin dari folder data, atau masuk sebagai owner</label>
<input id="adminToken" type="password">
<button class="plain" id="load">Muat order</button>
<p id="msg"></p>
<table><thead><tr><th>Order</th><th>Email</th><th>Paket</th><th>Nominal unik</th><th>Status</th><th>Bukti</th><th>Aksi</th></tr></thead>
<tbody id="rows"></tbody></table>
<script>
const $=id=>document.getElementById(id);
async function api(path,opts={}){
  const token=localStorage.getItem("crmToken")||"";
  const r=await fetch(path,{...opts,headers:{"content-type":"application/json","x-admin-token":$("adminToken").value,...(token?{authorization:"Bearer "+token}:{})}});
  return r.json().catch(()=>({error:"bad_response"}));
}
const labels={verify:"Verifikasi",reject:"Tolak",reopen:"Buka lagi",refund:"Refund"};
async function load(){
  const r=await api("/v1/admin/orders");
  if(r.error){$("msg").textContent="Gagal memuat order. Periksa token admin atau sesi owner.";$("msg").className="err";return;}
  $("msg").textContent=r.orders.length+" order. Kunci otoritas penerbit token: "+(r.authorityKeyPresent?"ada":"belum ada di perangkat ini")+".";
  $("rows").innerHTML=r.orders.map(o=>"<tr><td>"+o.id.slice(0,8)+"</td><td>"+o.email+"</td><td>"+o.tier+"/"+o.channel+"</td><td>Rp"+o.totalIdr.toLocaleString("id-ID")+"</td><td>"+o.state+"</td><td>"+(o.proof?(o.proof.fileName+(o.proof.duplicateHashFlag?" (hash duplikat, periksa)":"")):"-")+"</td><td>"+["verify","reject","reopen","refund"].map(a=>'<button class="plain" data-id="'+o.id+'" data-a="'+a+'">'+labels[a]+"</button>").join(" ")+"</td></tr>").join("");
  document.querySelectorAll("button[data-a]").forEach(b=>b.onclick=async()=>{
    const r=await api("/v1/admin/orders/"+b.dataset.id+"/"+b.dataset.a,{method:"POST",body:"{}"});
    $("msg").textContent=r.error?"Gagal. Periksa status order lalu coba lagi.":("Order "+b.dataset.id.slice(0,8)+" sekarang "+r.order.state+".");
    load();
  });
}
$("load").onclick=load;
</script></body></html>`;
}
