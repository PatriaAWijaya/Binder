// The boundary between the Studio panel and the host. The real port is
// built from IPC in CrmStudioSection. Tests and stories inject a fake. The
// renderer names a stage filter, a campaign id, or a lead id only. It never
// opens the database and never sends SQL.

import type {
  CrmStudioActionReason,
  CrmStudioActionResult,
  CrmStudioLead,
  CrmStudioLeadDetail,
  CrmStudioLeadRow,
  CrmStudioLeads,
  CrmStudioOverview,
  CrmStudioSegmentRow,
  CrmStudioStage,
  CrmStudioStageFilter,
  CrmStudioStageReason,
} from "@openbot/contracts/ipc";

export type {
  CrmStudioActionReason,
  CrmStudioActionResult,
  CrmStudioLead,
  CrmStudioLeadDetail,
  CrmStudioLeadRow,
  CrmStudioLeads,
  CrmStudioOverview,
  CrmStudioSegmentRow,
  CrmStudioStage,
  CrmStudioStageFilter,
  CrmStudioStageReason,
};

export interface StudioPort {
  /** Funnel counts, segments, campaigns, and follow up drafts. */
  getOverview(): Promise<CrmStudioOverview>;
  /** The lead table for one stage filter and one campaign or all campaigns. */
  getLeads(input: { stage: CrmStudioStageFilter; campaignId: string | null }): Promise<CrmStudioLeads>;
  /** One lead with its segments and recent messages. */
  getLead(leadId: string): Promise<CrmStudioLeadDetail>;
  /** Change one lead stage. A reason choice is required for tunda and blokir. */
  setStage(input: {
    leadId: string;
    stage: CrmStudioStage;
    reason: CrmStudioStageReason | null;
  }): Promise<CrmStudioActionResult>;
  /** Add one lead to one segment. */
  addSegment(input: { leadId: string; segmentId: string }): Promise<CrmStudioActionResult>;
  /** Remove one lead from one segment. */
  removeSegment(input: { leadId: string; segmentId: string }): Promise<CrmStudioActionResult>;
  /** Approve one draft into the queue. Nothing is sent. */
  approveDraft(draftId: string): Promise<CrmStudioActionResult>;
  /** Reject one draft. */
  rejectDraft(draftId: string): Promise<CrmStudioActionResult>;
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
  held: string;
  action: {
    stageHeading: string;
    newStageLabel: string;
    reasonLabel: string;
    chooseReason: string;
    reasonLabelFor: Record<CrmStudioStageReason, string>;
    saveStage: string;
    confirmBlockTitle: string;
    confirmBlockBody: string;
    confirmBlock: string;
    cancel: string;
    segmentHeading: string;
    segmentLabel: string;
    chooseSegment: string;
    addToSegment: string;
    removeFromSegment: string;
    removeNamedSegment: (name: string) => string;
    approveDraft: string;
    rejectDraft: string;
    confirmApproveTitle: string;
    confirmApproveBody: string;
    confirmApprove: string;
    working: string;
    done: {
      stage: string;
      segmentAdded: string;
      segmentRemoved: string;
      draftApproved: string;
      draftRejected: string;
    };
    failed: Record<CrmStudioActionReason, string>;
  };
  draftsHeading: string;
  queueNote: string;
  queuedLabel: string;
  emptyDrafts: string;
  draftFor: (leadName: string) => string;
  emptyLeads: string;
  emptyAllLeads: string;
  emptyAllLeadsAction: string;
}
