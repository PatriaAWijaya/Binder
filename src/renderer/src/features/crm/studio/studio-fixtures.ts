// Fixtures for the Studio panel test and stories. Synthetic data only.

import type {
  CrmStudioLeadDetail,
  CrmStudioLeadRow,
  CrmStudioLeads,
  CrmStudioOverview,
  CrmStudioStageFilter,
  CrmStudioText,
  StudioPort,
} from "./studio-port";

export const studioFixtureText: CrmStudioText = {
  title: "Data CRM Studio",
  description: "Lead, segmen, campaign, dan draf follow up dari database di komputer ini.",
  loading: "Membaca data CRM Studio.",
  inactiveTitle: "CRM Studio belum aktif",
  inactiveBody: "Nyalakan CRM Studio di atas. Lead dan campaign tampil di sini sesudah itu.",
  failedTitle: "Data CRM Studio belum bisa dibaca",
  failedBody: "Biarkan aplikasi terbuka, lalu tekan tombol untuk membaca data lagi.",
  refresh: "Baca Data Lagi",
  funnelHeading: "Tahapan lead",
  totalLeads: "Semua lead",
  stageLabel: {
    all: "Semua tahapan",
    cold: "Cold",
    warm: "Warm",
    hot: "Hot",
    tunda: "Tunda",
    blokir: "Blokir",
    invalid: "Tidak valid",
    none: "Belum ada tahapan",
  },
  leadsHeading: "Lead",
  stageFilterLabel: "Tahapan",
  campaignFilterLabel: "Campaign",
  allCampaigns: "Semua campaign",
  leadCount: (shown, total) => `Menampilkan ${shown} dari ${total} lead.`,
  column: {
    name: "Nama",
    stage: "Tahapan",
    campaign: "Campaign",
    score: "Skor",
    phone: "Telepon",
    otherPhone: "Telepon lain",
    email: "Email",
    website: "Website",
    social: "Media sosial",
    address: "Alamat",
    city: "Kota",
    category: "Kategori",
    source: "Sumber",
    action: "Aksi",
  },
  viewDetail: "Lihat Detail",
  detailHeading: "Detail lead",
  closeDetail: "Tutup Detail",
  detailLoading: "Membaca detail lead.",
  detailMissing: "Lead ini sudah tidak ada di database.",
  field: {
    phone: "Telepon",
    otherPhone: "Telepon lain",
    email: "Email",
    website: "Website",
    social: "Media sosial",
    address: "Alamat",
    city: "Kota",
    category: "Kategori",
    source: "Sumber",
    stage: "Tahapan",
    campaign: "Campaign",
    score: "Skor",
    reason: "Alasan tahapan",
    cta: "Tawaran langkah berikut",
    conversationStep: "Langkah percakapan",
    segments: "Segmen",
    updatedAt: "Terakhir diperbarui",
  },
  validPhone: "Nomor valid",
  invalidPhone: "Nomor tidak valid",
  noValue: "Belum terisi",
  messagesHeading: "Pesan terakhir",
  noMessages: "Belum ada pesan dengan lead ini.",
  directionLabel: (value) => (value === "keluar" ? "Terkirim dari kita" : "Balasan dari lead"),
  messageStatusLabel: (value) => (value === "draf" ? "Draf" : value),
  segmentsHeading: "Segmen",
  segmentColumn: { name: "Nama segmen", leads: "Lead" },
  emptySegments: "Belum ada segmen.",
  campaignsHeading: "Campaign",
  campaignColumn: {
    name: "Nama campaign",
    channel: "Channel",
    status: "Status",
    segment: "Segmen",
    leads: "Lead ditangani",
  },
  emptyCampaigns: "Belum ada campaign.",
  channelLabel: (value) => (value === "whatsapp" ? "WhatsApp" : value),
  campaignStatusLabel: (value) => (value === "berjalan" ? "Berjalan" : value),
  held: "Ditahan",
  action: {
    stageHeading: "Ubah tahap",
    newStageLabel: "Tahap baru",
    reasonLabel: "Alasan",
    chooseReason: "Pilih alasan",
    reasonLabelFor: {
      "asked-to-stop": "Meminta kami berhenti",
      "wrong-number": "Nomor salah",
      "not-interested": "Tidak tertarik",
      "asked-later": "Meminta dihubungi nanti",
      "busy-now": "Sedang sibuk",
      "waiting-decision": "Menunggu keputusan",
      other: "Lainnya",
    },
    saveStage: "Simpan tahap",
    confirmBlockTitle: "Blokir kontak ini?",
    confirmBlockBody: "Kami akan berhenti mengirim semua pesan ke kontak ini. Apakah Anda yakin?",
    confirmBlock: "Blokir kontak",
    cancel: "Batalkan",
    segmentHeading: "Keanggotaan segmen",
    segmentLabel: "Segmen",
    chooseSegment: "Pilih segmen",
    addToSegment: "Tambahkan ke segmen",
    removeFromSegment: "Keluarkan dari segmen",
    removeNamedSegment: (name) => `Lepas dari segmen ${name}`,
    approveDraft: "Setujui draf",
    rejectDraft: "Tolak draf",
    confirmApproveTitle: "Setujui draf ini?",
    confirmApproveBody: "Draf yang disetujui akan menunggu di antrean. Tidak ada pesan yang dikirim sekarang.",
    confirmApprove: "Setujui draf",
    working: "Mohon tunggu",
    done: {
      stage: "Tahap disimpan.",
      segmentAdded: "Berhasil ditambahkan ke segmen.",
      segmentRemoved: "Berhasil dikeluarkan dari segmen.",
      draftApproved: "Draf disetujui dan masuk antrean. Belum dikirim.",
      draftRejected: "Draf ditolak.",
    },
    failed: {
      inactive: "Fitur ini belum aktif.",
      "invalid-input": "Ada data yang tidak valid. Silakan periksa dan coba lagi.",
      "lead-not-found": "Kami tidak dapat menemukan kontak ini.",
      "segment-not-found": "Kami tidak dapat menemukan segmen ini.",
      "draft-not-found": "Kami tidak dapat menemukan draf ini.",
      "reason-required": "Silakan pilih alasan.",
      "lead-held": "Kontak ini sedang ditahan.",
      "lead-blocked": "Kontak ini diblokir.",
      "lead-optout": "Kontak ini minta berhenti. Draf tidak disetujui.",
      "kill-switch": "Kill switch global aktif. Draf tidak disetujui.",
      "rule-changed": "Aturan kampanye berubah. Draf tidak disetujui.",
      "draft-not-pending": "Draf ini tidak lagi menunggu peninjauan.",
      "already-in-segment": "Kontak ini sudah ada di segmen.",
      "not-in-segment": "Kontak ini tidak ada di segmen.",
      unknown: "Terjadi kesalahan. Silakan coba lagi.",
    },
  },
  draftsHeading: "Draf follow up",
  queueNote: "Antrean draf belum dikirim. Pengiriman terkunci, jadi draf yang disetujui berhenti di antrean.",
  queuedLabel: "Di antrean, belum dikirim",
  emptyDrafts: "Belum ada draf follow up.",
  draftFor: (leadName) => `Draf untuk ${leadName}`,
  emptyLeads: "Tidak ada lead yang cocok dengan filter ini.",
  emptyAllLeads: "Belum ada lead. Database ini kosong.",
  emptyAllLeadsAction: "Tambahkan lead pertama dari tab Scrape di aplikasi, atau minta agen menambahkan lead.",
};

export const CAMPAIGN_ID = "11111111-1111-4111-8111-111111111111";
export const SEGMENT_ID = "22222222-2222-4222-8222-222222222222";

export const LEAD_COLD: CrmStudioLeadRow = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "Resto Sintetis Cold",
  phone: "6281200000001",
  otherPhone: null,
  email: "cold@contoh.id",
  website: null,
  social: "instagram: @resto.cold",
  address: "Jalan Contoh 1",
  city: "Surabaya",
  category: "restoran",
  score: 80,
  source: "maps",
  stage: "cold",
  campaignId: CAMPAIGN_ID,
  campaignName: "Campaign Sintetis",
  validPhone: true,
  held: false,
};

export const LEAD_WARM: CrmStudioLeadRow = {
  ...LEAD_COLD,
  id: "44444444-4444-4444-8444-444444444444",
  name: "Resto Sintetis Warm",
  phone: null,
  email: null,
  social: null,
  score: 60,
  stage: "warm",
  campaignId: null,
  campaignName: null,
  validPhone: false,
};

export const ACTIVE_OVERVIEW: CrmStudioOverview = {
  state: "active",
  funnel: { cold: 1, warm: 1, hot: 0, tunda: 0, blokir: 0, invalid: 1, total: 2 },
  segments: [{ id: SEGMENT_ID, name: "Segmen Sintetis", leadCount: 2 }],
  campaigns: [
    {
      id: CAMPAIGN_ID,
      name: "Campaign Sintetis",
      channel: "whatsapp",
      status: "berjalan",
      segmentName: "Segmen Sintetis",
      leadCount: 1,
      cold: 1,
      warm: 0,
      hot: 0,
    },
  ],
  drafts: [
    {
      id: "55555555-5555-4555-8555-555555555555",
      leadId: LEAD_COLD.id,
      leadName: LEAD_COLD.name,
      held: false,
      stage: "cold",
      campaignName: "Campaign Sintetis",
      channel: "whatsapp",
      body: "Halo, draf sintetis yang belum terkirim.",
      createdAt: "2026-12-13T00:00:00.000Z",
      queued: false,
      queueNote: null,
    },
  ],
};

export const INACTIVE_OVERVIEW: CrmStudioOverview = {
  state: "inactive",
  funnel: { cold: 0, warm: 0, hot: 0, tunda: 0, blokir: 0, invalid: 0, total: 0 },
  segments: [],
  campaigns: [],
  drafts: [],
};

export interface FakeStudioPort extends StudioPort {
  calls: {
    overview: number;
    leads: Array<{ stage: CrmStudioStageFilter; campaignId: string | null }>;
    lead: string[];
    setStage: Array<{ leadId: string; stage: string; reason: string | null }>;
    addSegment: Array<{ leadId: string; segmentId: string }>;
    removeSegment: Array<{ leadId: string; segmentId: string }>;
    approveDraft: string[];
    rejectDraft: string[];
  };
}

export function createFakeStudioPort(overview: CrmStudioOverview = ACTIVE_OVERVIEW): FakeStudioPort {
  const allLeads = [LEAD_COLD, LEAD_WARM];
  const calls: FakeStudioPort["calls"] = {
    overview: 0,
    leads: [],
    lead: [],
    setStage: [],
    addSegment: [],
    removeSegment: [],
    approveDraft: [],
    rejectDraft: [],
  };
  return {
    calls,
    getOverview: async () => {
      calls.overview += 1;
      return overview;
    },
    getLeads: async (input): Promise<CrmStudioLeads> => {
      calls.leads.push(input);
      if (overview.state !== "active") return { state: overview.state, total: 0, leads: [] };
      const leads = allLeads.filter((lead) => {
        if (input.stage === "invalid" && lead.validPhone) return false;
        if (input.stage !== "all" && input.stage !== "invalid" && lead.stage !== input.stage) return false;
        if (input.campaignId !== null && lead.campaignId !== input.campaignId) return false;
        return true;
      });
      return { state: "active", total: leads.length, leads };
    },
    getLead: async (leadId): Promise<CrmStudioLeadDetail> => {
      calls.lead.push(leadId);
      const row = allLeads.find((lead) => lead.id === leadId);
      if (!row) return { state: "active", lead: null };
      return {
        state: "active",
        lead: {
          ...row,
          reason: "Alasan sintetis",
          cta: "Jadwalkan demo",
          conversationStep: 1,
          segments: ["Segmen Sintetis"],
          segmentIds: [SEGMENT_ID],
          messages: [
            {
              id: "66666666-6666-4666-8666-666666666666",
              direction: "masuk",
              channel: "whatsapp",
              status: "dibalas",
              body: "Balasan sintetis dari lead.",
              at: "2026-12-13T01:00:00.000Z",
            },
          ],
          updatedAt: "2026-12-13T01:00:00.000Z",
        },
      };
    },
    setStage: async (input) => {
      calls.setStage.push(input);
      if ((input.stage === "blokir" || input.stage === "tunda") && input.reason === null) {
        return { done: false, reason: "reason-required" as const };
      }
      return { done: true, reason: null };
    },
    addSegment: async (input) => {
      calls.addSegment.push(input);
      return { done: true, reason: null };
    },
    removeSegment: async (input) => {
      calls.removeSegment.push(input);
      return { done: true, reason: null };
    },
    approveDraft: async (draftId) => {
      calls.approveDraft.push(draftId);
      return { done: true, reason: null };
    },
    rejectDraft: async (draftId) => {
      calls.rejectDraft.push(draftId);
      return { done: true, reason: null };
    },
  };
}
