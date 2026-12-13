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
  draftsHeading: "Draf follow up",
  emptyDrafts: "Belum ada draf follow up.",
  draftFor: (leadName) => `Draf untuk ${leadName}`,
  emptyLeads: "Tidak ada lead yang cocok dengan filter ini.",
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
    },
  ],
  drafts: [
    {
      id: "55555555-5555-4555-8555-555555555555",
      leadId: LEAD_COLD.id,
      leadName: LEAD_COLD.name,
      campaignName: "Campaign Sintetis",
      channel: "whatsapp",
      body: "Halo, draf sintetis yang belum terkirim.",
      createdAt: "2026-12-13T00:00:00.000Z",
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
  calls: { overview: number; leads: Array<{ stage: CrmStudioStageFilter; campaignId: string | null }>; lead: string[] };
}

export function createFakeStudioPort(overview: CrmStudioOverview = ACTIVE_OVERVIEW): FakeStudioPort {
  const allLeads = [LEAD_COLD, LEAD_WARM];
  const calls: FakeStudioPort["calls"] = { overview: 0, leads: [], lead: [] };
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
  };
}
