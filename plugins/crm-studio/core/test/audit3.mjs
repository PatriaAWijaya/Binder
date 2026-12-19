// Audit 3 loop: every CRM Studio button/function surface, synthetic data.
// Owner, non-owner, Basic/Business/Premium, empty and filled states.
// Prints a markdown table per function with loop 1/2/3 results.
import { createHash, createHmac, generateKeyPairSync } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDaemon } from "../src/daemon.mjs";

const results = new Map();
function record(name, round, ok, note = "") {
  if (!results.has(name)) results.set(name, { name, rounds: [], note });
  results.get(name).rounds[round - 1] = ok ? "lulus" : "GAGAL";
  if (note) results.get(name).note = note;
}

for (let round = 1; round <= 3; round += 1) {
  const dataDir = await mkdtemp(join(tmpdir(), `crm-audit-${round}-`));
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicHex = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
  const keyFile = join(dataDir, "authority.pem");
  await writeFile(keyFile, privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600 });
  await writeFile(
    join(dataDir, "payment-config.json"),
    JSON.stringify({ bank: "Bank BNI", accountName: "Audit", accountNumber: "0000000000" }),
    { mode: 0o600 },
  );
  const sent = [];
  const daemon = await createDaemon({
    dataDir,
    mailer: async (mail) => sent.push(mail),
    authorityKeyFile: keyFile,
    publicKeyHex: publicHex,
    deviceId: `audit-device-${round}`,
    fetchImpl: async (url, init = {}) => {
      if (String(url).includes("nominatim"))
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify([
              {
                lat: "-7.31",
                lon: "112.72",
                type: "suburb",
                display_name: "Ketintang, Surabaya",
                boundingbox: ["-7.32", "-7.30", "112.71", "112.73"],
                address: { city: "Surabaya" },
              },
            ]),
        };
      if (String(url).includes("overpass"))
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              elements: [
                {
                  type: "node",
                  id: 123,
                  lat: -7.31,
                  lon: 112.72,
                  tags: { name: "Cafe Audit Ketintang", phone: "081200001234", "addr:city": "Surabaya" },
                },
              ],
            }),
        };
      if (String(url).includes("/v1/challenge")) {
        const nonce = new URL(String(url)).searchParams.get("nonce");
        return {
          ok: true,
          status: 200,
          json: async () => ({
            proof: createHmac("sha256", "broker-secret-audit").update(`challenge:${nonce}`).digest("hex"),
          }),
        };
      }
      if (String(url).endsWith("/v1/generate")) {
        const expected = createHmac("sha256", "broker-secret-audit")
          .update(
            `${init.headers["x-crm-timestamp"]}.${init.headers["x-crm-nonce"]}.${createHash("sha256").update(init.body).digest("hex")}`,
          )
          .digest("hex");
        if (init.headers["x-crm-signature"] !== expected)
          return { ok: false, status: 401, json: async () => ({ error: "unauthorized" }) };
        return {
          ok: true,
          status: 200,
          json: async () => ({
            text: "OK dari agen BINDER",
            provider: "codex",
            model: "gpt-5",
            agentId: "agent-audit",
            agentName: "Agen Audit",
          }),
        };
      }
      if (String(url).endsWith("/models"))
        return { ok: true, status: 200, json: async () => ({ data: [{ id: "model-audit" }] }) };
      if (String(url).includes("provider.example")) {
        const body = JSON.parse(init.body || "{}");
        const prompt = body.messages?.[1]?.content ?? "";
        const leadId = prompt.match(/[0-9a-f]{8}-[0-9a-f-]{27,}/)?.[0];
        const text = prompt.includes("Brief campaign dari user")
          ? prompt.includes("satu varian pengganti")
            ? JSON.stringify({ text: "Halo {name}, varian pengganti audit." })
            : JSON.stringify({
                variants: [1, 2, 3, 4, 5].map((n) => ({
                  text: `Halo {name}, varian ${n} audit.`,
                })),
              })
          : prompt.includes("Tujuan:")
            ? JSON.stringify({ name: "Segmen AI Audit", leadIds: [leadId, "id-karangan"] })
            : prompt.includes("Campaign:")
              ? "Halo, draf campaign AI audit."
              : prompt.includes("Percakapan terakhir")
                ? "Terima kasih, draf chat AI audit."
                : "OK";
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{ message: { content: text } }],
            usage: { prompt_tokens: 50, completion_tokens: 10 },
          }),
        };
      }
      throw new Error("synthetic_unreachable");
    },
    authFetch: async (url, init) => {
      const body = JSON.parse(init.body);
      if (url.endsWith("/v1/auth/email/start"))
        return { ok: true, json: async () => ({ challengeId: "chal", expiresAt: Date.now() + 600000 }) };
      if (body.code !== "123456") return { ok: false, json: async () => ({ error: "bad" }) };
      return { ok: true, json: async () => ({ user: { email: "wijaya.patria@gmail.com", emailVerified: true } }) };
    },
  });
  const api = async (path, { method = "GET", token, admin, body } = {}) => {
    const res = await fetch(`${daemon.url}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(admin ? { "x-admin-token": admin } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { text };
    }
    return { status: res.status, body: parsed, text };
  };
  const adminToken = (await readFile(join(dataDir, "admin-token"), "utf8")).trim();
  const signIn = async (email) => {
    await api("/v1/auth/start", { method: "POST", body: { email } });
    const code = email === "wijaya.patria@gmail.com" ? "123456" : sent.at(-1).text.match(/(\d{6})/)[1];
    return (await api("/v1/auth/verify", { method: "POST", body: { email, code } })).body.token;
  };
  const R = (name, ok, note) => record(name, round, ok, note);
  try {
    // Login paket + existing akun
    const html = (await api("/")).text;
    R(
      "Login 3 kartu paket + Sudah punya akun, tanpa menu owner",
      html.includes("Pilih paket CRM Studio") &&
        html.includes("Sudah punya akun") &&
        html.includes("Rp600.000") &&
        html.includes("Rp1.000.000") &&
        html.includes("Rp1.500.000") &&
        !html.includes("Masuk sebagai owner") &&
        !html.includes("owner-login") &&
        html.includes("<span>/ tahun</span>") &&
        !html.includes("/ tahun / channel") &&
        !html.includes("PPN") &&
        html.includes("grid-template-columns:repeat(3,minmax(260px,1fr))") &&
        html.includes("width:min(100%,1680px)") &&
        html.includes("@media(max-width:980px){.plan-grid{grid-template-columns:minmax(0,1fr)}") &&
        html.includes(".plan-card:hover,.plan-card:focus-within{transform:scale(1.03)") &&
        html.includes("@media(prefers-reduced-motion:reduce)"),
    );
    R(
      "Tombol login/registrasi/back/order/proof/activate terhubung",
      ["loginSend", "loginVerify", "regSend", "regVerify", "backPlans", "createOrder", "sendProof", "activate"].every(
        (id) => html.includes(`id="${id}"`) || html.includes(id),
      ),
    );
    R(
      "Teks penjelasan panjang dihapus, status risiko panduan tetap",
      ![
        "File dibaca di komputer ini saja",
        "Jalur resmi API dan Apify dipakai dulu",
        "Pilih sumber, perkirakan volume dan kredit, jalankan",
        "akun bisa diblokir dan melanggar ketentuan platform",
        "dapat melanggar ToS, akun atau IP bisa diblokir",
        "Data tersimpan lokal di folder data CRM Studio",
        "Enam plugin ini dilayani daemon CRM Studio",
        "Tautkan WhatsApp atau Telegram di Setting dulu",
      ].some((t) => html.includes(t)) &&
        html.includes("> Risiko saya tanggung</label>") &&
        html.includes("Saya paham risiko jalur Apify atau URL langsung") &&
        html.includes("Jalur ini memakai sesi login") &&
        html.includes("Panduan Google Cloud") &&
        html.includes("Panduan Places API (New)"),
    );
    const owner = await signIn("wijaya.patria@gmail.com");
    const ent = await api("/v1/entitlement", { token: owner });
    R(
      "Owner existing akun langsung menu penuh",
      ent.body.entitlement.state === "owner" && ent.body.runtime === "running",
    );
    const projectLocked = await api("/v1/project", { token: owner });
    const databaseOpen = await api("/v1/database", { token: owner });
    const chatOpen = await api("/v1/chat", { token: owner });
    const campaignLocked = await api("/v1/campaign", { token: owner });
    const projectCreated = await api("/v1/project", { method: "POST", token: owner, body: {} });
    const projectNoAgree = await api("/v1/project/approve", {
      method: "POST",
      token: owner,
      body: { projectId: projectCreated.body.activeProjectId },
    });
    const projectApproved = await api("/v1/project/approve", {
      method: "POST",
      token: owner,
      body: { projectId: projectCreated.body.activeProjectId, agree: true },
    });
    R(
      "Project draf Database Chat terbuka, kirim massal Campaign terkunci, setuju membuka",
      projectLocked.status === 200 &&
        projectLocked.body.locked === true &&
        projectLocked.body.project === null &&
        databaseOpen.status === 200 &&
        chatOpen.status === 200 &&
        campaignLocked.status === 409 &&
        campaignLocked.body.error === "project_locked" &&
        projectCreated.status === 201 &&
        projectCreated.body.project.plan.scenarios.length === 5 &&
        projectNoAgree.status === 400 &&
        projectNoAgree.body.error === "project_agree_required" &&
        projectApproved.status === 200 &&
        projectApproved.body.locked === false,
    );
    const attachment = await api("/v1/project/attachment", {
      method: "POST",
      token: owner,
      body: {
        projectId: projectCreated.body.activeProjectId,
        filename: "profil-audit.pdf",
        mime: "application/pdf",
        contentBase64: Buffer.from("pdf audit sintetis").toString("base64"),
      },
    });
    const attachmentDeleted = await api("/v1/project/attachment/delete", {
      method: "POST",
      token: owner,
      body: {
        projectId: projectCreated.body.activeProjectId,
        attachmentId: attachment.body.attachment?.id,
      },
    });
    R(
      "Data pendukung project tersimpan lokal dan bisa dihapus dari draf",
      attachment.status === 201 &&
        attachment.body.attachment.kind === "doc" &&
        attachmentDeleted.status === 200 &&
        attachmentDeleted.body.project.draftPlan.attachments.length === 0 &&
        attachmentDeleted.body.project.revision === false,
    );
    const projectReapproved = await api("/v1/project/approve", {
      method: "POST",
      token: owner,
      body: { projectId: projectCreated.body.activeProjectId, agree: true },
    });
    R(
      "Revisi project disetujui lagi tanpa mengunci menu",
      projectReapproved.status === 200 &&
        projectReapproved.body.locked === false &&
        projectReapproved.body.project.revision === false,
    );
    await api("/v1/auth/start", { method: "POST", body: { email: "wijaya.patria@gmail.com" } });
    const wrong = await api("/v1/auth/verify", {
      method: "POST",
      body: { email: "wijaya.patria@gmail.com", code: "000000" },
    });
    R("Kode owner salah ditolak plain", wrong.status === 403 && wrong.body.error === "code_mismatch");

    // Non-owner + tiers
    for (const [tier, price, limit] of [
      ["basic", 600000, 1],
      ["business", 1000000, 5],
      ["premium", 1500000, 10],
    ]) {
      const email = `audit-${tier}-${round}@example.com`;
      const token = await signIn(email);
      const locked = await api("/v1/dashboard", { token });
      const order = (await api("/v1/orders", { method: "POST", token, body: { tier } })).body.order;
      R(
        `Non-owner ${tier} terkunci, order Rp${price.toLocaleString("id-ID")}`,
        locked.status === 403 && order.totalIdr > price && order.totalIdr <= price + 999,
      );
      if (tier === "business") {
        await api(`/v1/orders/${order.id}/proof`, {
          method: "POST",
          token,
          body: { fileName: "bukti.png", sha256: "a".repeat(64), sizeBytes: 10 },
        });
        const verified = await api(`/v1/admin/orders/${order.id}/verify`, {
          method: "POST",
          admin: adminToken,
          body: {},
        });
        const activated = await api("/v1/entitlement/activate", { method: "POST", token, body: { orderId: order.id } });
        const setting = await api("/v1/setting", { token });
        R(
          "Business bayar sintetis aktif, batas 5 akun channel",
          verified.body.order.state === "verified" &&
            activated.body.entitlement.state === "active" &&
            setting.body.channelAccounts.limit === limit,
        );
      }
    }

    // Dashboard kosong lalu berisi
    let dash = await api("/v1/dashboard", { token: owner });
    R("Dashboard kosong jujur + ring akun", dash.status === 200 && Array.isArray(dash.body.accounts));
    R("Tombol Dashboard ke Setting terhubung", html.includes("goSetting"));

    // Database
    let db = await api("/v1/database", { token: owner });
    R("Database kosong jujur", db.status === 200 && db.body.leads.length === 0);
    R(
      "Panel Akun Terhubung 8 channel status segar batas paket",
      db.body.connectedAccounts?.accounts?.length === 8 &&
        db.body.connectedAccounts.limit === 10 &&
        html.includes("Akun Terhubung") &&
        html.includes("Sinkronkan") &&
        html.includes("data-acct-kind"),
    );
    const acctSync = await api("/v1/database/accounts/instagram/instagram-1/sync", {
      method: "POST",
      token: owner,
      body: {},
    });
    R(
      "Sinkron akun belum terhubung hasil plain",
      acctSync.status === 200 && acctSync.body.ok === false && /belum terhubung/.test(acctSync.body.verdict),
    );
    const acctDir = await api("/v1/database/accounts/instagram/instagram-1/contacts", { token: owner });
    R(
      "Channel tidak mendukung jujur di katalog capability",
      acctDir.body.capability?.state === "unsupported_official" && acctDir.body.entries.length === 0,
    );
    const preview = await api("/v1/database/import-preview", {
      method: "POST",
      token: owner,
      body: { fileName: "lead.csv", csv: "name,phone,city\nSatu,081234567890,Surabaya\nDua,081234567890,Surabaya\n" },
    });
    R(
      "Impor file pratinjau nama/baris/kolom/valid/duplikat",
      preview.body.fileName === "lead.csv" &&
        preview.body.rows === 2 &&
        preview.body.valid === 1 &&
        preview.body.duplicates === 1,
    );
    const imported = await api("/v1/database/import", {
      method: "POST",
      token: owner,
      body: { fileName: "lead.csv", csv: "name,phone,city\nSatu,081234567890,Surabaya\nDua,081234567890,Surabaya\n" },
    });
    R("Tombol Import Database nyata", imported.body.added === 1 && imported.body.duplicates === 1);
    R(
      "Import Database satu tombol + drag drop + XLSX di UI",
      html.includes(">Import Database</button>") &&
        html.includes('id="selectedFile"') &&
        html.includes('id="csvFile"') &&
        html.includes("hidden") &&
        !html.includes("Pilih file CSV") &&
        !html.includes("Pilih file dari komputer") &&
        html.includes("dropZone") &&
        !html.includes("csvText") &&
        html.includes(".xlsx"),
    );
    const lead = (
      await api("/v1/database/leads", {
        method: "POST",
        token: owner,
        body: { name: "Tiga", phone: "081298765432", city: "Surabaya", category: "restoran" },
      })
    ).body.lead;
    R("Tambah lead manual", Boolean(lead?.id));
    db = await api("/v1/database?stage=cold&search=Satu", { token: owner });
    R("Filter tahapan + cari", db.body.leads.length === 1 && db.body.leads[0].name === "Satu");
    const exported = await api("/v1/database/export", { token: owner });
    R("Export Database terautentikasi", exported.status === 200 && exported.text.includes("Satu"));
    R("Ekspor tanpa sesi ditolak", (await api("/v1/database/export")).status === 401);
    const scrape = await api("/v1/database/scrape", {
      method: "POST",
      token: owner,
      body: {
        kind: "maps",
        sourceChannel: "maps",
        description: "cafe daerah ketintang surabaya",
        query: "cafe daerah ketintang surabaya",
        force: true,
        riskAck: true,
        preview: true,
      },
    });
    const leadsBeforeSave = (await api("/v1/database", { token: owner })).body.leads.length;
    R(
      "Scrape Maps query alami tanpa Places Apify lewat OpenStreetMap",
      scrape.status === 201 &&
        scrape.body.job.state === "preview" &&
        scrape.body.job.added === 0 &&
        scrape.body.job.candidates.length >= 1 &&
        /OpenStreetMap/.test(scrape.body.job.reason),
      "force tidak blokir query Maps, hasil pratinjau belum masuk Database",
    );
    const saveLeads = await api("/v1/database/scrape/save", {
      method: "POST",
      token: owner,
      body: { jobId: scrape.body.job.id, candidateIds: scrape.body.job.candidates.map((c) => c.id) },
    });
    const saveAgain = await api("/v1/database/scrape/save", {
      method: "POST",
      token: owner,
      body: { jobId: scrape.body.job.id, candidateIds: null },
    });
    const leadsAfterSave = (await api("/v1/database", { token: owner })).body.leads.length;
    R(
      "Tombol Simpan Leads menyimpan hasil scrape sekali",
      html.includes("Simpan Leads") &&
        html.includes("Hasil scrape") &&
        saveLeads.status === 200 &&
        saveLeads.body.added >= 1 &&
        leadsAfterSave === leadsBeforeSave + saveLeads.body.added &&
        saveAgain.body.alreadySaved === true &&
        saveAgain.body.added === 0,
      "pratinjau, simpan terpilih, simpan ulang tidak dobel",
    );
    const manualLead = await api("/v1/database/leads", {
      method: "POST",
      token: owner,
      body: { name: "Lead Manual Audit", phone: "081200003001", city: "Surabaya", category: "cafe" },
    });
    const manualDup = await api("/v1/database/leads", {
      method: "POST",
      token: owner,
      body: { name: "Lead Manual Audit", phone: "081200003001" },
    });
    const bulkStage = await api("/v1/database/leads/stage-batch", {
      method: "POST",
      token: owner,
      body: { ids: [manualLead.body.lead.id, "id-tidak-ada"], stage: "warm" },
    });
    const bulkDeleteLead = await api("/v1/database/leads/delete-batch", {
      method: "POST",
      token: owner,
      body: { ids: [manualLead.body.lead.id] },
    });
    const afterBulkDelete = await api("/v1/database", { token: owner });
    const bulkRestoreLead = await api("/v1/database/leads/restore-batch", {
      method: "POST",
      token: owner,
      body: { ids: [manualLead.body.lead.id] },
    });
    const extraSegment = await api("/v1/database/segment", {
      method: "POST",
      token: owner,
      body: { name: "Audit Hapus Batch", stage: "warm" },
    });
    const bulkDeleteSegment = await api("/v1/database/segment/delete-batch", {
      method: "POST",
      token: owner,
      body: { ids: [extraSegment.body.segment.id, "id-tidak-ada"] },
    });
    const bulkDeleteScrapeSaved = await api("/v1/database/scrape/delete-batch", {
      method: "POST",
      token: owner,
      body: { jobId: scrape.body.job.id, candidateIds: scrape.body.job.candidates.map((c) => c.id) },
    });
    R(
      "Menu tab Hasil scrape Leads Database hitungan",
      html.includes("data-db-tab") &&
        html.includes("Hasil scrape") &&
        html.includes("Leads") &&
        html.includes("Database") &&
        afterBulkDelete.body.counts &&
        typeof afterBulkDelete.body.counts.leads === "number",
    );
    R(
      "Hapus Batch tiga tab nonaktif aktif konfirmasi jumlah",
      html.includes('id="scrapeDeleteBatchBtn"') &&
        html.includes('id="leadDeleteBatchBtn"') &&
        html.includes('id="segmentDeleteBatchBtn"') &&
        html.includes("Hapus Batch (0)") &&
        html.includes('Hapus Batch ("+checked+")') &&
        html.includes("kandidat hasil scrape?") &&
        html.includes("Lead terpilih dihapus") &&
        html.includes("Database terpilih dihapus") &&
        bulkDeleteLead.body.deleted === 1 &&
        bulkRestoreLead.body.restored === 1 &&
        bulkDeleteSegment.body.deleted === 1 &&
        bulkDeleteScrapeSaved.body.deleted >= 1,
      "kandidat tersimpan bisa dihapus dari hasil, lead tetap ada",
    );
    R(
      "Tombol simpan merah pastel beda Hapus Batch",
      html.includes("save-pastel") &&
        html.includes("#f2b8c6") &&
        html.includes("Simpan ") &&
        html.includes('class="plain danger" id="leadDeleteBatchBtn"'),
    );
    R(
      "UI bersih dari akses tempat sampah",
      !html.toLowerCase().includes("sampah") &&
        !html.includes("data-trash-toggle") &&
        !html.includes("data-restore-lead") &&
        !html.includes("data-restore-seg") &&
        !html.includes("data-restore-camp") &&
        bulkRestoreLead.body.restored === 1,
      "vonis Patria 18.55, pulihkan hanya bukti backend",
    );
    R(
      "Form Tambah lead manual tidak tampil di Leads",
      !html.includes("Tambah lead manual") &&
        !html.includes("manualAddBtn") &&
        html.includes("Simpan ") &&
        html.includes("Import Database"),
      "menambah lead lewat Hasil scrape dan Import Database",
    );
    R(
      "Tempel isi CSV tidak tampil import file tetap ada",
      !html.includes("Atau tempel isi CSV") &&
        !html.includes("csvText") &&
        !html.includes("previewCsv") &&
        html.includes('id="pickCsv"') &&
        html.includes('id="dropZone"') &&
        html.includes("Tarik file CSV atau XLSX ke sini"),
      "Import Database lewat pilih file dan drag drop",
    );
    R(
      "Riwayat scrape tidak tampil kandidat tetap ada",
      !html.includes("Riwayat scrape") &&
        html.includes("Hasil scrape") &&
        html.includes("Simpan ") &&
        html.includes('id="scrapeDeleteBatchBtn"'),
      "tab Hasil scrape hanya kandidat yang bisa ditandai",
    );
    R(
      "Layout bar aksi tiga tab tertata sama",
      html.includes(".bulk-left,.bulk-actions{display:flex;align-items:center;gap:8px") &&
        html.includes(".bulk-actions{margin-left:auto") &&
        html.includes(".bulkbar button{margin:0;min-height:48px") &&
        (html.match(/class="bulk-left"/g) || []).length >= 3 &&
        (html.match(/class="bulk-actions"/g) || []).length >= 3 &&
        (html.match(/class="bulk-select"/g) || []).length >= 3,
      "kiri Pilih semua dan hitungan, kanan aksi sejajar",
    );
    R(
      "Pilih kandidat tersimpan satu dan semua aktif",
      html.includes('data-saved="') &&
        html.includes('.scrapeCandidate:checked[data-saved="0"]') &&
        html.includes('document.querySelectorAll(".scrapeCandidate")') &&
        !html.includes('c.saved?" disabled"'),
      "Simpan hanya belum tersimpan, Hapus Batch semua terpilih",
    );
    R(
      "Lead manual dedupe dan ubah status batch",
      manualLead.status === 201 &&
        manualDup.body.lead.duplicate === true &&
        bulkStage.body.updated === 1 &&
        bulkStage.body.skipped === 1 &&
        afterBulkDelete.body.deletedLeads.some((l) => l.id === manualLead.body.lead.id),
    );
    R(
      "Tombol Scrape loading status form tidak reset",
      html.includes("scrapeFormState") &&
        html.includes("Mencari tempat…") &&
        html.includes("preview:true") &&
        html.includes('btn.textContent="Mencari…"') &&
        html.includes("await renderDatabase()"),
    );
    for (const channel of [
      "maps",
      "whatsapp_group",
      "telegram",
      "google",
      "instagram",
      "facebook",
      "threads",
      "linkedin",
      "tiktok",
    ]) {
      const job = await api("/v1/database/scrape", {
        method: "POST",
        token: owner,
        body: { sourceChannel: channel, description: "restoran Surabaya", query: "restoran Surabaya" },
      });
      R(
        `Scrape ${channel} jalur/lankah nyata`,
        job.status === 201 && Boolean(job.body.job.reason || job.body.job.state === "done"),
      );
    }
    const forceNoAck = await api("/v1/database/scrape", {
      method: "POST",
      token: owner,
      body: { sourceChannel: "google", description: "https://example.com", force: true, riskAck: false },
    });
    R("Force scrape tanpa ack risiko ditahan", forceNoAck.body.job.state === "waiting_risk_ack");
    const segment = await api("/v1/database/segment", {
      method: "POST",
      token: owner,
      body: { name: "Audit", stage: "cold" },
    });
    R("Segmentasi database", segment.status === 201 || segment.body.segment?.leadIds?.length >= 1);
    R(
      "Segmen dinamis aturan skor status kontak",
      segment.body.segment?.dynamic === true && segment.body.segment?.leadCount >= 1,
    );
    const dashPriority = await api("/v1/dashboard", { token: owner });
    R(
      "Skor transparan antrean prioritas Dashboard",
      Array.isArray(dashPriority.body.priorityQueue) &&
        dashPriority.body.priorityQueue.every((row) => row.reasons.length >= 1 && row.verdict.length > 0),
    );
    const seqCamp = await api("/v1/campaign", {
      method: "POST",
      token: owner,
      body: {
        name: "Sequence Audit",
        segmentId: segment.body.segment?.id,
        channel: "whatsapp",
        template: "Halo {name}",
        autoSendApproved: true,
        steps: [
          { type: "message", text: "Halo {name}", variantB: "Halo {name}, mau info?" },
          { type: "wait", waitDays: 2 },
          { type: "task", taskTitle: "Tindak lanjut audit" },
          { type: "message", text: "Lanjut {name}" },
        ],
      },
    });
    const seqRun = await api(`/v1/campaign/${seqCamp.body.campaign.id}/run`, {
      method: "POST",
      token: owner,
      body: {},
    });
    const campView = await api("/v1/campaign", { token: owner });
    R(
      "Sequence langkah tunggu tugas varian AB draf batch pertama",
      seqCamp.status === 201 && seqRun.body.drafted >= 1 && seqRun.body.queued === 0,
    );
    R(
      "Analitik workflow per langkah vonis awam",
      campView.body.analytics?.campaigns?.some((row) => row.steps.length === 4 && row.verdict.length > 0),
    );
    const wf = await api("/v1/campaign/workflow", {
      method: "POST",
      token: owner,
      body: { name: "Audit workflow", trigger: "reply_minat", action: "create_task", approved: true },
    });
    const wfNoApproval = await api("/v1/campaign/workflow", {
      method: "POST",
      token: owner,
      body: {
        name: "Audit tanpa setuju",
        trigger: "reply_minat",
        action: "enroll_campaign",
        campaignId: seqCamp.body.campaign.id,
      },
    });
    R("Workflow pemicu aksi dan gerbang persetujuan", wf.status === 201 && wfNoApproval.status === 400);
    const dbForReply = await api("/v1/database", { token: owner });
    const replyLead = dbForReply.body.leads.find((lead) => lead.stage !== "blokir");
    const classified = await api("/v1/chat/reply-log", {
      method: "POST",
      token: owner,
      body: { leadId: replyLead.id, text: "Berapa harganya?" },
    });
    const campAfterReply = await api("/v1/campaign", { token: owner });
    R(
      "Klasifikasi balasan harga funnel tugas tindak lanjut",
      classified.body.classification?.class === "tanya_harga" &&
        campAfterReply.body.tasks.some((task) => task.title.includes("harga")),
    );
    const priceTask = campAfterReply.body.tasks.find((task) => task.title.includes("harga"));
    const taskDone = await api(`/v1/campaign/tasks/${priceTask.id}/complete`, {
      method: "POST",
      token: owner,
      body: {},
    });
    const taskDoneAgain = await api(`/v1/campaign/tasks/${priceTask.id}/complete`, {
      method: "POST",
      token: owner,
      body: {},
    });
    R("Tugas selesai idempoten", taskDone.body.task.state === "done" && taskDoneAgain.body.task.state === "done");

    // Campaign
    const segId = segment.body.segment?.id;
    const camp = await api("/v1/campaign", {
      method: "POST",
      token: owner,
      body: {
        name: "Audit",
        segmentId: segId,
        channel: "whatsapp",
        template: "Halo {name}",
        link: "https://example.com",
      },
    });
    R("Run Campaign buat campaign + link", camp.status === 201 && camp.body.campaign.link === "https://example.com");
    R(
      "Campaign radio manual AI dropdown 1-5 preview tanpa Varian B dan Langkah lanjutan",
      [
        "Tulis Pesan Manual",
        "Generate AI",
        "Brief untuk AI",
        "Jumlah varian",
        "campVariantCount",
        "Preview campaign",
        "Setujui dan jalankan campaign",
        "Ubah pesan",
      ].every((t) => html.includes(t)) &&
        !html.includes("Varian B") &&
        !html.includes("Langkah lanjutan") &&
        !html.includes("Tugas manual") &&
        !html.includes("Pesan lanjutan") &&
        !html.includes("campWaitDays") &&
        !html.includes("Buat dan jalankan campaign"),
    );
    await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: {
        tab: "provider",
        values: {
          source: "manual",
          provider: "custom",
          model: "model-audit",
          baseUrl: "https://provider.example/v1",
          apiKey: "synthetic-audit-key",
          monthlyBudgetUsd: 10,
          inputPricePerMillionUsd: 1,
          outputPricePerMillionUsd: 2,
        },
      },
    });
    const genVariants = await api("/v1/campaign/variants/generate", {
      method: "POST",
      token: owner,
      body: { brief: "Ajak resto audit mencoba konsultasi." },
    });
    const regenVariant = await api("/v1/campaign/variants/generate", {
      method: "POST",
      token: owner,
      body: {
        brief: "Ajak resto audit mencoba konsultasi.",
        regenerateIndex: 0,
        currentVariants: genVariants.body.variants,
      },
    });
    R(
      "Generate AI 5 varian dan generate ulang per varian",
      genVariants.status === 200 &&
        genVariants.body.variants.length === 5 &&
        regenVariant.body.variants[0].text.includes("pengganti"),
    );
    const aiMessage = {
      mode: "ai",
      brief: "Ajak resto audit mencoba konsultasi.",
      variants: genVariants.body.variants,
      selectedVariantIds: ["varian-1", "varian-2"],
    };
    const campPreview = await api("/v1/campaign/preview", {
      method: "POST",
      token: owner,
      body: {
        name: "Preview Audit",
        segmentId: segId,
        channel: "whatsapp-1",
        message: aiMessage,
      },
    });
    const noPreviewCamp = await api("/v1/campaign", {
      method: "POST",
      token: owner,
      body: {
        name: "Tanpa Preview",
        segmentId: segId,
        channel: "whatsapp-1",
        message: aiMessage,
      },
    });
    R(
      "Preview kanan wajib dan campaign tanpa persetujuan preview ditolak",
      campPreview.status === 200 &&
        campPreview.body.preview.variants.length === 2 &&
        campPreview.body.preview.guardrails.length >= 4 &&
        noPreviewCamp.status === 400,
    );
    const campId = camp.body.campaign.id;
    const run = await api(`/v1/campaign/${campId}/run`, { method: "POST", token: owner, body: {} });
    R("Campaign Run buat draf batch pertama", run.status === 200);
    const pause = await api(`/v1/campaign/${campId}/pause`, { method: "POST", token: owner, body: {} });
    R("Campaign Pause", pause.status === 200);
    const killOn = await api("/v1/campaign/kill-switch", { method: "POST", token: owner, body: { on: true } });
    const killOff = await api("/v1/campaign/kill-switch", { method: "POST", token: owner, body: { on: false } });
    R("Stop Sending on/off", killOn.status === 200 && killOff.status === 200);
    const approve = await api(`/v1/campaign/${campId}/approve-first-batch`, { method: "POST", token: owner, body: {} });
    R("Setujui batch pertama manusia", approve.status === 200 || approve.body.error === "kill_switch_active");
    const stop = await api(`/v1/campaign/${campId}/stop`, { method: "POST", token: owner, body: {} });
    R("Campaign Stop", stop.status === 200);
    const delCamp = await api(`/v1/campaign/${campId}/delete`, { method: "POST", token: owner, body: {} });
    const campAfterDelete = await api("/v1/campaign", { token: owner });
    R(
      "Hapus campaign soft backend",
      delCamp.body.deleted === "soft" &&
        !campAfterDelete.body.campaigns.some((item) => item.id === campId) &&
        campAfterDelete.body.deletedCampaigns.some((item) => item.id === campId),
    );
    const restoreCamp = await api(`/v1/campaign/${campId}/restore`, { method: "POST", token: owner, body: {} });
    R("Pulihkan campaign", restoreCamp.body.restored === true);
    await api(`/v1/campaign/${campId}/delete`, { method: "POST", token: owner, body: {} });
    const permCampWrong = await api(`/v1/campaign/${campId}/delete`, {
      method: "POST",
      token: owner,
      body: { permanent: true, confirmName: "salah" },
    });
    const permCamp = await api(`/v1/campaign/${campId}/delete`, {
      method: "POST",
      token: owner,
      body: { permanent: true, confirmName: "Audit" },
    });
    R("Hapus campaign permanen konfirmasi nama", permCampWrong.status === 400 && permCamp.body.deleted === "permanent");
    const delSeg = await api(`/v1/database/segment/${segId}/delete`, { method: "POST", token: owner, body: {} });
    const dbAfterDelete = await api("/v1/database", { token: owner });
    R(
      "Hapus database soft, lead tetap ada",
      delSeg.body.deleted === "soft" &&
        dbAfterDelete.body.segments.length === 0 &&
        dbAfterDelete.body.leads.length >= 1,
    );
    const restoreSeg = await api(`/v1/database/segment/${segId}/restore`, { method: "POST", token: owner, body: {} });
    R("Pulihkan database", restoreSeg.body.restored === true);
    await api(`/v1/database/segment/${segId}/delete`, { method: "POST", token: owner, body: {} });
    const permSeg = await api(`/v1/database/segment/${segId}/delete`, {
      method: "POST",
      token: owner,
      body: { permanent: true, confirmName: "Audit" },
    });
    R("Hapus database permanen konfirmasi nama", permSeg.body.deleted === "permanent");

    // Lead discovery wizard
    R(
      "Wizard Pencarian leads sumber estimasi filter di UI",
      [
        "Pencarian leads",
        "Perkirakan volume dan kredit",
        "Follower minimum",
        "Interaksi minimum",
        "Saya paham risiko jalur Apify",
      ].every((t) => html.includes(t)),
    );
    const estimate = await api("/v1/database/discovery/estimate", {
      method: "POST",
      token: owner,
      body: { sources: ["instagram", "x", "google_maps", "web_public"], volumeTarget: 100 },
    });
    R(
      "Discovery estimasi volume kredit kuota",
      estimate.body.estimate.credits === 500 && estimate.body.estimate.withinQuota === true,
    );
    const discNoAck = await api("/v1/database/discovery/run", {
      method: "POST",
      token: owner,
      body: { sources: ["instagram"], mode: "apify", keyword: "restoran" },
    });
    R(
      "Discovery Apify force tanpa ack ditahan",
      discNoAck.status === 400 && discNoAck.body.error === "discovery_risk_ack_required",
    );
    const disc = await api("/v1/database/discovery/run", {
      method: "POST",
      token: owner,
      body: {
        sources: ["instagram"],
        mode: "manual",
        keyword: "restoran",
        location: "Surabaya",
        niche: "kuliner",
        followersMin: 1000,
        volumeTarget: 10,
        manualCsv:
          "name,phone,email,city,category,website,handle,followers,engagement\nResto Discovery,081299999999,halo@discovery.id,Surabaya,kuliner,https://discovery.id,restodiscovery,5000,4.5\nResto Dup,081299999999,halo@discovery.id,Surabaya,kuliner,https://discovery.id,restodiscovery,5000,4.5",
      },
    });
    R(
      "Discovery manual filter dedup skor kandidat",
      disc.status === 201 &&
        disc.body.candidates.length === 1 &&
        disc.body.job.duplicates === 1 &&
        disc.body.candidates[0].score >= 8 &&
        disc.body.candidates[0].score <= 10,
    );
    const discReject = await api(`/v1/database/discovery/candidates/${disc.body.candidates[0].id}/reject`, {
      method: "POST",
      token: owner,
      body: {},
    });
    const discKeep = await api(`/v1/database/discovery/candidates/${disc.body.candidates[0].id}/keep`, {
      method: "POST",
      token: owner,
      body: {},
    });
    R(
      "Discovery kandidat tolak simpan",
      discReject.body.candidate.state === "rejected" && discKeep.body.candidate.state === "kept",
    );
    const discCommit = await api("/v1/database/discovery/commit", {
      method: "POST",
      token: owner,
      body: {
        jobId: disc.body.job.id,
        destination: "campaign",
        segmentName: "Discovery Audit",
        campaignName: "Campaign Discovery Audit",
      },
    });
    R(
      "Discovery commit Database segmen campaign approval",
      discCommit.body.imported.added === 1 &&
        discCommit.body.approvalRequired === true &&
        discCommit.body.drafted === 1,
    );
    const discExport = await api(`/v1/database/discovery/export?jobId=${disc.body.job.id}`, { token: owner });
    R("Discovery ekspor CSV kandidat", discExport.status === 200 && discExport.text.includes("Resto Discovery"));

    // Chat
    const chat = await api("/v1/chat", { token: owner });
    R("Chat inbox + funnel", chat.status === 200 && chat.body.funnel.cold >= 1);
    const draft = await api("/v1/chat/draft", {
      method: "POST",
      token: owner,
      body: { leadId: lead.id, text: "Halo" },
    });
    R("Buat draf balasan", draft.status === 201);
    const discard = await api(`/v1/chat/drafts/${draft.body.draft.id}/discard`, {
      method: "POST",
      token: owner,
      body: {},
    });
    R("Buang draf", discard.status === 200);
    const draft2 = await api("/v1/chat/draft", {
      method: "POST",
      token: owner,
      body: { leadId: lead.id, text: "Halo lagi" },
    });
    const approveDraft = await api(`/v1/chat/drafts/${draft2.body.draft.id}/approve`, {
      method: "POST",
      token: owner,
      body: {},
    });
    R("Setujui draf antrekan", approveDraft.status === 200);

    // Setting semua tab
    const setting = await api("/v1/setting", { token: owner });
    R(
      "Setting berfungsi, backend enam plugin MCP tetap",
      setting.status === 200 &&
        setting.body.channelAccounts.limit === 10 &&
        setting.body.mcpPlugins.length === 6 &&
        setting.body.scheduledPosts === undefined,
    );
    R(
      "Tab Setting berfungsi, menu pajangan Lisensi dan Plugin MCP hilang",
      ["Channel", "Provider", "Scrape", "Antrean dan campaign", "Migrasi data lama"].every((t) => html.includes(t)) &&
        !html.includes('["licence","Lisensi dan pembayaran"]') &&
        !html.includes('["mcp","Plugin MCP"]') &&
        !html.includes("<h2>Plugin MCP</h2>") &&
        !html.includes('["scheduled","Posting terjadwal"]') &&
        html.includes("Posting terjadwal") &&
        html.includes("/v1/campaign/scheduled") &&
        !html.includes('["data","Data"]') &&
        html.includes(">Ekspor Database</button>") &&
        html.includes("Jeda semua pengiriman") &&
        html.includes("Lanjutkan pengiriman") &&
        !html.includes("Kill switch") &&
        !html.includes("kill switch") &&
        [
          "Jam mulai kerja (WIB)",
          "Jam selesai kerja (WIB)",
          "Jam mulai tenang (WIB)",
          "Jam selesai tenang (WIB)",
          "Interval minimum antar pesan (detik)",
          "Interval maksimum antar pesan (detik)",
        ].every((t) => html.includes(t)) &&
        !html.includes("Custom Search") &&
        !html.includes("terpisah dari Google Workspace"),
    );
    const providerSave = await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: {
        tab: "provider",
        values: {
          provider: "custom",
          model: "model-audit",
          baseUrl: "https://provider.example/v1",
          apiKey: "provider-secret-audit",
          monthlyBudgetUsd: 10,
          inputPricePerMillionUsd: 1,
          outputPricePerMillionUsd: 2,
        },
      },
    });
    const providerModels = await api("/v1/setting/provider/models", { method: "POST", token: owner, body: {} });
    const providerRefresh = await api("/v1/setting/provider/catalog/refresh", {
      method: "POST",
      token: owner,
      body: {},
    });
    const providerTest = await api("/v1/setting/provider/test", { method: "POST", token: owner, body: {} });
    const providerSetting = await api("/v1/setting", { token: owner });
    const providerSecrets = await readFile(join(dataDir, "channel-secrets.json"), "utf8");
    const runtimeState = await readFile(join(dataDir, "runtime-state.json"), "utf8");
    R(
      "Setting Provider model API key tersegel muat model tes koneksi batas biaya",
      providerSave.status === 200 &&
        providerModels.body.models?.[0] === "model-audit" &&
        providerModels.body.source === "live" &&
        providerRefresh.body.catalogCheck.results.length === 8 &&
        providerRefresh.body.providerStatus.settings.model === "model-audit" &&
        providerSetting.body.providerStatus.catalog.label.includes("model") &&
        providerSetting.body.providerStatus.providers.every((row) => row.catalog?.label) &&
        providerTest.body.ok === true &&
        providerSetting.body.providerStatus.configured === true &&
        providerSetting.body.providerStatus.keySet === true &&
        providerSecrets.includes("provider-secret-audit") &&
        !runtimeState.includes("provider-secret-audit") &&
        !JSON.stringify(providerSetting.body).includes("provider-secret-audit") &&
        [
          "Cari model",
          "Katalog model",
          "Model aktif atau kustom",
          "Perbarui model",
          "API key",
          "Batas biaya per bulan (USD)",
          "Muat model",
          "Tes koneksi",
          "Segmentasi AI",
          "Buat draf",
          "Tulis Pesan Manual",
          "Generate AI",
          "Brief untuk AI",
        ].every((t) => html.includes(t)),
    );
    const aiSegment = await api("/v1/database/segment/ai", {
      method: "POST",
      token: owner,
      body: { goal: "lead siap dihubungi" },
    });
    const aiDraft = await api("/v1/chat/draft", {
      method: "POST",
      token: owner,
      body: { leadId: lead.id, text: null },
    });
    const aiCampaign = await api("/v1/campaign", {
      method: "POST",
      token: owner,
      body: { name: "Campaign AI Audit", segmentId: aiSegment.body.segment.id, channel: "whatsapp", template: "" },
    });
    await api(`/v1/campaign/${aiCampaign.body.campaign.id}/run`, { method: "POST", token: owner, body: {} });
    const chatAfterAi = await api("/v1/chat", { token: owner });
    R(
      "Katalog model list scroll expand cari status keyboard",
      html.includes('class="model-catalog"') &&
        html.includes("height:min(46vh,440px)") &&
        html.includes("model-catalog.expanded") &&
        html.includes("providerCatalogExpand") &&
        html.includes("providerCatalogCount") &&
        html.includes('role="listbox"') &&
        html.includes("ArrowDown") &&
        html.includes("PageDown") &&
        html.includes("Terpasang") &&
        html.includes("Perlu ditarik") &&
        html.includes("Deprecated") &&
        !html.includes('<select id="providerCatalog"'),
    );
    R(
      "Provider aktif segmentasi chat campaign draf AI",
      aiSegment.status === 201 &&
        aiSegment.body.segment.leadIds.length === 1 &&
        aiDraft.body.draft.text === "Terima kasih, draf chat AI audit." &&
        chatAfterAi.body.draftsPending.some((d) => d.text === "Halo, draf campaign AI audit."),
    );
    const anthropicSwitch = await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: { tab: "provider", values: { source: "manual", provider: "anthropic", model: "gpt-4.1-mini" } },
    });
    const localStatus = await api("/v1/setting/provider/local", { token: owner });
    R(
      "Ganti provider model default valid Anthropic tidak membawa GPT",
      anthropicSwitch.body.providerStatus.settings.provider === "anthropic" &&
        anthropicSwitch.body.providerStatus.settings.model === "claude-sonnet-5-5" &&
        html.includes("providerIdEl.onchange") &&
        html.includes("profile.model||row.defaultModel"),
    );
    R(
      "Model lokal Ollama OpenCode status pasang tarik plain tanpa terminal",
      localStatus.status === 200 &&
        Boolean(localStatus.body.localModels.ollama.label) &&
        Boolean(localStatus.body.localModels.opencode.label) &&
        ["Pasang ", "Tarik model", "Periksa lagi", "localInstallBtn", "localPullBtn"].every((t) => html.includes(t)),
    );
    const binderSync = await api("/v1/admin/provider-sync", {
      method: "POST",
      admin: adminToken,
      body: {
        state: "oauth_only",
        agentId: "agent-audit",
        agentName: "Agen Audit",
        binderProvider: "codex",
        binderModel: "gpt-5",
        provider: "openai",
        model: "gpt-5",
        brokerUrl: "http://127.0.0.1:45678",
        brokerToken: "broker-secret-audit",
      },
    });
    const binderSave = await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: { tab: "provider", values: { source: "binder", monthlyBudgetUsd: 10, temperature: 0.4 } },
    });
    const binderModels = await api("/v1/setting/provider/models", { method: "POST", token: owner, body: {} });
    const binderTest = await api("/v1/setting/provider/test", { method: "POST", token: owner, body: {} });
    const binderSetting = await api("/v1/setting", { token: owner });
    const binderSecrets = await readFile(join(dataDir, "channel-secrets.json"), "utf8");
    R(
      "Sinkron BINDER OAuth agen Simpan Muat model Tes koneksi tanpa API key",
      binderSync.status === 200 &&
        binderSync.body.ok === true &&
        binderSave.status === 200 &&
        binderModels.body.models?.[0] === "gpt-5" &&
        binderModels.body.source === "binder" &&
        binderModels.body.entries?.[0]?.origin === "binder" &&
        binderTest.body.ok === true &&
        binderTest.body.label.includes("OK dari agen BINDER") &&
        binderSetting.body.providerStatus.settings.source === "binder" &&
        binderSetting.body.providerStatus.settings.provider === "binder" &&
        binderSetting.body.providerStatus.settings.model === "gpt-5" &&
        binderSetting.body.providerStatus.configured === true &&
        binderSecrets.includes("broker-secret-audit") &&
        !JSON.stringify(binderSetting.body).includes("broker-secret-audit") &&
        html.includes("Sinkron dari BINDER") &&
        html.includes("Tidak perlu, memakai agen BINDER"),
    );
    await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: {
        tab: "provider",
        values: {
          source: "manual",
          provider: "custom",
          model: "model-audit",
          baseUrl: "https://provider.example/v1",
          monthlyBudgetUsd: 10,
        },
      },
    });
    const addAcct = await api("/v1/setting/channel/whatsapp/accounts", { method: "POST", token: owner, body: {} });
    R("Tambah akun channel owner sampai 10", addAcct.status === 201);
    const removeAcct = await api(`/v1/setting/channel/whatsapp/accounts/${addAcct.body.account.id}/remove`, {
      method: "POST",
      token: owner,
      body: {},
    });
    R("Hapus akun channel kosong", removeAcct.status === 200);
    const tgSave = await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: { tab: "channel", values: { "telegramBotToken:telegram-1": "123456:synthetic" } },
    });
    R("Simpan token Telegram lokal", tgSave.status === 200);
    const tgTest = await api("/v1/setting/telegram/test", {
      method: "POST",
      token: owner,
      body: { accountId: "telegram-1" },
    });
    R("Tes Telegram beralasan plain", Boolean(tgTest.body.label), "token sintetis tidak terhubung");
    const waLink = await api("/v1/setting/whatsapp/link", {
      method: "POST",
      token: owner,
      body: { accountId: "whatsapp-1" },
    });
    R(
      "Tautkan WhatsApp QR atau alasan plain",
      Boolean(waLink.body.qr || waLink.body.label || waLink.body.reason),
      "scan QR nomor uji milik Patria",
    );
    const waUnlink = await api("/v1/setting/whatsapp/unlink", {
      method: "POST",
      token: owner,
      body: { accountId: "whatsapp-1" },
    });
    R("Putuskan tautan WhatsApp", waUnlink.status === 200);
    for (const platform of ["instagram", "facebook", "threads", "linkedin", "tiktok"]) {
      const cred = await api(`/v1/setting/social/${platform}/credentials`, {
        method: "POST",
        token: owner,
        body: {
          accountId: `${platform}-1`,
          appId: "app-synthetic",
          appSecret: "secret-synthetic",
          redirectUri: `https://relay.example.id/callback/${platform}`,
          relayUrl: "https://relay.example.id",
          reviewState: "development",
          pageId: "123",
          igUserId: "123",
          organizationId: "123",
        },
      });
      const link = await api(`/v1/setting/social/${platform}/link/start`, {
        method: "POST",
        token: owner,
        body: { accountId: `${platform}-1`, redirectUri: `https://relay.example.id/callback/${platform}` },
      });
      R(
        `Penautan resmi ${platform} form tersegel OAuth panduan`,
        cred.status === 200 &&
          Boolean(link.body.result?.authUrl) &&
          !JSON.stringify(cred.body).includes("secret-synthetic"),
      );
      const manual = await api(`/v1/setting/social/${platform}/manual`, {
        method: "POST",
        token: owner,
        body: { accountId: `${platform}-1`, action: "post", text: "Halo" },
      });
      R(
        `Jalur manual aman ${platform}`,
        manual.status === 200 && Boolean(manual.body.result?.url || manual.body.result?.checklist),
      );
      const sessionNoAck = await api(`/v1/setting/social/${platform}/session`, {
        method: "POST",
        token: owner,
        body: { accountId: `${platform}-1`, ack: false },
      });
      const session = await api(`/v1/setting/social/${platform}/session`, {
        method: "POST",
        token: owner,
        body: {
          accountId: `${platform}-1`,
          ack: true,
          cookie: "session=synthetic",
          ttlDays: 30,
          ratePerHour: 10,
          ratePerDay: 50,
        },
      });
      R(`Jalur sesi ${platform} risiko tercatat maks 30 hari`, sessionNoAck.status === 400 && session.status === 200);
      const pairing = await api(`/v1/setting/social/${platform}/pairing`, {
        method: "POST",
        token: owner,
        body: { accountId: `${platform}-1` },
      });
      R(
        `Pairing extension ${platform}`,
        pairing.status === 200 && Boolean(pairing.body.result?.pairingToken || pairing.body.result?.code),
      );
      const killSocial = await api(`/v1/setting/social/${platform}/kill`, {
        method: "POST",
        token: owner,
        body: { accountId: `${platform}-1` },
      });
      const deleteSession = await api(`/v1/setting/social/${platform}/session/delete`, {
        method: "POST",
        token: owner,
        body: { accountId: `${platform}-1` },
      });
      R(`Stop Sending hapus sesi ${platform}`, killSocial.status === 200 && deleteSession.status === 200);
    }
    const tiktokDm = await api("/v1/setting/social/tiktok/action", {
      method: "POST",
      token: owner,
      body: { accountId: "tiktok-1", action: "dm", params: { text: "Halo", recipientId: "x" } },
    });
    R("TikTok DM unsupported plain bukan palsu", tiktokDm.status === 400);
    const saveScrape = await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: { tab: "scrape", values: { mapsProvider: "", socialProvider: "" } },
    });
    const saveQueue = await api("/v1/setting", {
      method: "PUT",
      token: owner,
      body: {
        tab: "queue",
        values: {
          batchSize: 20,
          dailyCapPerChannel: 100,
          workStart: "08:00",
          workEnd: "21:00",
          quietStart: "21:00",
          quietEnd: "08:00",
          intervalMinSeconds: 30,
          intervalMaxSeconds: 120,
        },
      },
    });
    R("Simpan Setting Scrape + Antrean", saveScrape.status === 200 && saveQueue.status === 200);
    const post = await api("/v1/campaign/scheduled", {
      method: "POST",
      token: owner,
      body: {
        platform: "threads",
        accountId: "threads-1",
        text: "Halo",
        at: Date.now() + 3600000,
        media: { filename: "halo.png", mimetype: "image/png", dataBase64: "aGVsbG8=" },
      },
    });
    const approvedPost = await api(`/v1/campaign/scheduled/${post.body.post.id}/approve`, {
      method: "POST",
      token: owner,
      body: {},
    });
    const campaignAfterPost = await api("/v1/campaign", { token: owner });
    R(
      "Posting terjadwal di Campaign, approval antrean media status",
      post.status === 201 &&
        post.body.post.state === "awaiting_approval" &&
        approvedPost.body.post.state === "queued" &&
        campaignAfterPost.body.scheduledPosts.some(
          (p) => p.id === post.body.post.id && p.media.filename === "halo.png",
        ),
    );
    const migration = await api("/v1/setting/migration-import", {
      method: "POST",
      token: owner,
      body: { csv: "name,phone\nEmpat,081277777777\n" },
    });
    R("Impor migrasi data lama", migration.body.added === 1);
    dash = await api("/v1/dashboard", { token: owner });
    R(
      "Dashboard berisi sesudah impor/campaign",
      dash.body.databasesByProject.length >= 0 && dash.body.accounts.length >= 1,
    );

    const capEstimate = await api("/v1/database/capabilities/estimate", {
      method: "POST",
      token: owner,
      body: { capabilityId: "website_contacts", urls: ["https://contoh.id"] },
    });
    R(
      "Capability katalog estimasi hanya hasil ditemukan memakai kredit",
      capEstimate.body.estimate.maxCredits === 1 &&
        /Hanya yang ditemukan/.test(capEstimate.body.estimate.verdict) &&
        html.includes("Pekerjaan dan lengkapi data"),
    );
    const capJob = await api("/v1/database/capabilities/jobs", {
      method: "POST",
      token: owner,
      body: { capabilityId: "contact_validation", idempotencyKey: `audit-cap-${round}` },
    });
    R(
      "Job center asinkron bisa ditinggal status plain",
      capJob.status === 201 &&
        ["queued", "running", "done"].includes(capJob.body.job.state) &&
        Boolean(capJob.body.job.verdict),
    );
    const revalidate = await api("/v1/database/contacts/revalidate", { method: "POST", token: owner, body: {} });
    R("Validasi kontak bercap waktu 30 hari", revalidate.body.checked >= 1 && /30 hari/.test(revalidate.body.verdict));
    R(
      "Kartu vonis channel hapus semua tab",
      !html.includes("Tautkan dulu di kartu akun di bawah") && !html.includes("Satu aksi utama di tiap kartu akun"),
    );

    const saveDbLeads = await api("/v1/database", { token: owner });
    const saveDb = await api("/v1/database/save-leads", {
      method: "POST",
      token: owner,
      body: {
        name: `Database Audit ${round}`,
        programName: "Program Audit",
        leadIds: saveDbLeads.body.leads.slice(0, 2).map((lead) => lead.id),
      },
    });
    const saveDbAgain = await api("/v1/database/save-leads", {
      method: "POST",
      token: owner,
      body: {
        name: `Database Audit ${round}`,
        programName: "Program Audit",
        leadIds: saveDbLeads.body.leads.slice(0, 2).map((lead) => lead.id),
      },
    });
    R(
      "Simpan ke Database dua tombol nama program idempoten",
      html.includes("Simpan ke Database") &&
        html.includes("saveDbDialog") &&
        saveDb.body.added >= 1 &&
        saveDbAgain.body.added === 0,
    );
    R(
      "Alasan tidak valid plain dan chevron lipat jelas",
      html.includes("Kenapa tidak valid") &&
        html.includes("lead-item summary::after") &&
        html.includes("width:44px;height:44px"),
    );
    R(
      "Detail fitur di kartu paket dan jarak tombol form 24px",
      !html.includes("Semua paket berisi") &&
        html.includes("plan-features") &&
        html.includes("Kuota pencarian leads 10.000 kredit per bulan") &&
        html.includes("Pekerjaan lengkapi data, validasi kontak 30 hari") &&
        html.includes(".pane select+button") &&
        html.includes("margin-top:24px"),
    );
    // Admin + suspend + MCP
    const orders = await api("/v1/admin/orders", { admin: adminToken });
    R("Admin muat order", orders.status === 200 && orders.body.orders.length >= 3);
    R("Admin tanpa token ditolak", (await api("/v1/admin/orders")).status === 403);
    const audit = await api("/v1/admin/audit", { admin: adminToken });
    R("Admin audit log", audit.status === 200);
    const suspend = await api("/v1/admin/accounts/suspend", {
      method: "POST",
      admin: adminToken,
      body: { email: `audit-basic-${round}@example.com`, suspended: true },
    });
    R("Manager suspend user", suspend.body.entitlement.state === "suspended");
    const health = await api("/health", { token: owner });
    R(
      "Health owner runtime + enam MCP 52 tools",
      health.body.entitlement === "owner" &&
        health.body.runtime === "running" &&
        Object.values(health.body.mcpToolCounts).reduce((a, b) => a + b, 0) === 52,
    );
    const nonOwner = await signIn(`audit-logout-${round}@example.com`);
    const nonOwnerLogout = await api("/v1/auth/logout", { method: "POST", token: nonOwner, body: {} });
    const nonOwnerAfter = await api("/v1/entitlement", { token: nonOwner });
    const ownerLogout = await api("/v1/auth/logout", { method: "POST", token: owner, body: {} });
    const ownerAfter = await api("/v1/entitlement", { token: owner });
    const healthAfterLogout = await api("/health");
    const ownerAgain = await signIn("wijaya.patria@gmail.com");
    const databaseAfterLogin = await api("/v1/database", { token: ownerAgain });
    R(
      "Log out owner nonowner revoke sesi runtime berhenti data tetap",
      html.includes('id="logoutBtn"') &&
        !html.includes('id="settingLogout"') &&
        html.includes("Log out dari CRM Studio?") &&
        nonOwnerLogout.status === 200 &&
        nonOwnerAfter.status === 401 &&
        ownerLogout.status === 200 &&
        ownerAfter.status === 401 &&
        healthAfterLogout.body.runtime === "stopped" &&
        databaseAfterLogin.status === 200 &&
        databaseAfterLogin.body.leads.length > 0,
    );
    R(
      "Dashboard scroll penuh kartu tidak terpotong bar konteks hapus termasuk Inbox Chat Campaign Database",
      html.includes("overflow-y:auto;overflow-x:hidden") &&
        html.includes("grid-template-rows:none") &&
        !html.includes("ctxbar") &&
        !html.includes("Konteks saat ini") &&
        !html.includes("Tanpa centang itu") &&
        !html.includes("Belum ada channel terhubung.") &&
        !html.includes("Tahapan lead") &&
        !html.includes("chatFunnel"),
    );
    R(
      "Detail Leads collapsible scroll dan Inbox belum dibalas",
      html.includes("Detail Leads") &&
        html.includes("lead-scroll") &&
        html.includes("Inbox belum dibalas") &&
        html.includes("unreplied-item"),
    );
    R(
      "Tidak ada error mentah/status palsu di UI",
      !html.includes("not_configured") &&
        !html.includes("provider_not_configured") &&
        !html.includes("Masuk sebagai owner"),
    );
  } finally {
    await daemon.close();
  }
}

const rows = [...results.values()];
console.log("| Fungsi | Loop 1 | Loop 2 | Loop 3 | Catatan |");
console.log("|---|---|---|---|---|");
for (const row of rows)
  console.log(`| ${row.name} | ${row.rounds[0]} | ${row.rounds[1]} | ${row.rounds[2]} | ${row.note} |`);
const failed = rows.filter((row) => row.rounds.some((r) => r !== "lulus"));
console.log(`AUDIT3 ${rows.length - failed.length}/${rows.length} fungsi lulus 3 loop`);
if (failed.length) process.exit(1);
