// The boundary between the Studio panel and the host. The real port is
// built from IPC in CrmStudioSection. Tests and stories inject a fake. The
// renderer names a stage filter, a campaign id, or a lead id only. It never
// opens the database and never sends SQL.

import type {
  CrmStudioLead,
  CrmStudioLeadDetail,
  CrmStudioLeadRow,
  CrmStudioLeads,
  CrmStudioOverview,
  CrmStudioStage,
  CrmStudioStageFilter,
} from "@openbot/contracts/ipc";

export type {
  CrmStudioLead,
  CrmStudioLeadDetail,
  CrmStudioLeadRow,
  CrmStudioLeads,
  CrmStudioOverview,
  CrmStudioStage,
  CrmStudioStageFilter,
};

export interface StudioPort {
  /** Funnel counts, segments, campaigns, and follow up drafts. */
  getOverview(): Promise<CrmStudioOverview>;
  /** The lead table for one stage filter and one campaign or all campaigns. */
  getLeads(input: { stage: CrmStudioStageFilter; campaignId: string | null }): Promise<CrmStudioLeads>;
  /** One lead with its segments and recent messages. */
  getLead(leadId: string): Promise<CrmStudioLeadDetail>;
}

export interface CrmStudioText {
  title: string;
  description: string;
  loading: string;
  inactiveTitle: string;
  inactiveBody: string;
  failedTitle: string;
  failedBody: string;
  refresh: string;
  funnelHeading: string;
  totalLeads: string;
  stageLabel: Record<CrmStudioStage | "invalid" | "all" | "none", string>;
  leadsHeading: string;
  stageFilterLabel: string;
  campaignFilterLabel: string;
  allCampaigns: string;
  leadCount: (shown: number, total: number) => string;
  column: {
    name: string;
    stage: string;
    campaign: string;
    score: string;
    phone: string;
    otherPhone: string;
    email: string;
    website: string;
    social: string;
    address: string;
    city: string;
    category: string;
    source: string;
    action: string;
  };
  viewDetail: string;
  detailHeading: string;
  closeDetail: string;
  detailLoading: string;
  detailMissing: string;
  field: {
    phone: string;
    otherPhone: string;
    email: string;
    website: string;
    social: string;
    address: string;
    city: string;
    category: string;
    source: string;
    stage: string;
    campaign: string;
    score: string;
    reason: string;
    cta: string;
    conversationStep: string;
    segments: string;
    updatedAt: string;
  };
  validPhone: string;
  invalidPhone: string;
  noValue: string;
  messagesHeading: string;
  noMessages: string;
  directionLabel: (value: string) => string;
  messageStatusLabel: (value: string) => string;
  segmentsHeading: string;
  segmentColumn: { name: string; leads: string };
  emptySegments: string;
  campaignsHeading: string;
  campaignColumn: { name: string; channel: string; status: string; segment: string; leads: string };
  emptyCampaigns: string;
  channelLabel: (value: string) => string;
  campaignStatusLabel: (value: string) => string;
  draftsHeading: string;
  emptyDrafts: string;
  draftFor: (leadName: string) => string;
  emptyLeads: string;
}
