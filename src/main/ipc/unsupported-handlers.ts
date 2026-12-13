// Endpoints whose subsystem foundation is not present in this build.
// The payload is still decoded at the trust boundary, then the handler
// answers with an explicit unavailable error instead of pretending to work.
// Adopting any of these subsystems, or removing its endpoints from the
// contracts, replaces this file group by group.

import type { CreditMediaCatalog } from "@openbot/contracts/credit-media";
import type {
  CreditActivity,
  CreditCheckoutRequest,
  CreditRedeemRequest,
  CreditRedeemResult,
  CreditsState,
  CreditTransferRequest,
} from "@openbot/contracts/credits";
import type {
  AgentFolderBrowse,
  BrowseChannelFoldersInput,
  ChannelFolderChange,
  ChannelFolderInput,
  ChannelFolderList,
  EmailAccountInput,
  EmailAccountPatch,
  EmailAccountRef,
  EmailAccountResult,
  EmailApplyResult,
  EmailAttachmentInput,
  EmailChange,
  EmailDetectInput,
  EmailDetectResult,
  EmailDraftInput,
  EmailDraftRef,
  EmailDraftResult,
  EmailEnhanceInput,
  EmailEnhanceResult,
  EmailInlinePicture,
  EmailListInput,
  EmailListPage,
  EmailOverview,
  EmailPictureData,
  EmailPictureResult,
  EmailPictureUpload,
  EmailSaveResult,
  EmailSendInput,
  EmailSendResult,
  EmailSettings,
  EmailSignatureCardInput,
  EmailSignatureCardList,
  EmailSignatureDefault,
  EmailSignatureInput,
  EmailSignatureResult,
  EmailSuggestInput,
  EmailSuggestResult,
  EmailTemplateInput,
  EmailTemplateLibrary,
  EmailTemplateRef,
  EmailTemplateResult,
  EmailThread,
  EmailThreadInput,
  NearAgentsInput,
  NearAllowPaymentInput,
  NearDepositAddress,
  NearDepositInput,
  NearRuleInput,
  NearWalletCreateInput,
  NearWalletStatus,
  TerminalOpenInput,
  TerminalResizeInput,
  TerminalSnapshot,
  TerminalWriteInput,
} from "@openbot/contracts/ipc";
import type { ReferralPageRequest, ReferralState } from "@openbot/contracts/referral";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { type BoundHandler, handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";

function unavailable(feature: string): never {
  throw new Error(`${feature} is not available in this build.`);
}

/**
 * The payload is checked at the boundary, then the request is refused: no handler in this file
 * reads a payload, so the decoder never hands one on.
 */
function decodeRecord<Payload>(feature: string): (value: unknown) => Payload {
  return (value) => {
    if (!isDynamicRecord(value)) throw new Error(`Invalid ${feature} request.`);
    return unavailable(feature);
  };
}

function decodeString(feature: string): (value: unknown) => string {
  return (value) => {
    if (typeof value !== "string") throw new Error(`Invalid ${feature} request.`);
    return value;
  };
}

function unsupported<Payload, Result>(feature: string): BoundHandler<Payload, Result> {
  return payloadHandler(decodeRecord<Payload>(feature), () => unavailable(feature));
}

function unsupportedString<Result>(feature: string): BoundHandler<string, Result> {
  return payloadHandler(decodeString(feature), () => unavailable(feature));
}

function unsupportedVoid<Result>(feature: string): BoundHandler<undefined, Result> {
  return handler(() => unavailable(feature));
}

function unsupportedScoped<Payload, Result>(feature: string) {
  return scopedHandler<Payload, Result>(decodeRecord<Payload>(feature), {
    local: () => unavailable(feature),
    remote: () => unavailable(feature),
  });
}

function unsupportedScopedString<Result>(feature: string) {
  return scopedHandler<string, Result>(decodeString(feature), {
    local: () => unavailable(feature),
    remote: () => unavailable(feature),
  });
}

function unsupportedScopedQuery<Result>(feature: string) {
  return scopedQueryHandler<Result>({
    local: () => unavailable(feature),
    remote: () => unavailable(feature),
  });
}

export function unsupportedIpcHandlers(): Pick<
  IpcGroupHandlers,
  "terminal" | "nearWallet" | "referral" | "credits" | "channelFolders" | "email"
> {
  return {
    terminal: {
      open: unsupported<TerminalOpenInput, TerminalSnapshot>("Terminal"),
      write: unsupported<TerminalWriteInput, void>("Terminal"),
      resize: unsupported<TerminalResizeInput, void>("Terminal"),
    },
    nearWallet: {
      status: unsupportedScopedQuery<NearWalletStatus>("Near wallet"),
      create: unsupportedScoped<NearWalletCreateInput, NearWalletStatus>("Near wallet"),
      setBudget: unsupportedScoped<{ dailyBudgetUsd: string }, NearWalletStatus>("Near wallet"),
      setAgents: unsupportedScoped<NearAgentsInput, NearWalletStatus>("Near wallet"),
      renewGrant: unsupportedScopedQuery<NearWalletStatus>("Near wallet"),
      freeze: unsupportedScopedQuery<NearWalletStatus>("Near wallet"),
      unfreeze: unsupportedScopedQuery<NearWalletStatus>("Near wallet"),
      deposit: unsupportedScoped<NearDepositInput, NearDepositAddress>("Near wallet"),
      saveRule: unsupportedScoped<NearRuleInput, NearWalletStatus>("Near wallet"),
      removeRule: unsupportedScoped<{ domain: string }, NearWalletStatus>("Near wallet"),
      allowPayment: unsupportedScoped<NearAllowPaymentInput, NearWalletStatus>("Near wallet"),
      openSigning: unsupportedScopedQuery<void>("Near wallet"),
      cancelSigning: unsupportedScopedQuery<NearWalletStatus>("Near wallet"),
      checkBackup: unsupportedScopedQuery<NearWalletStatus>("Near wallet"),
      disconnect: unsupportedScopedQuery<NearWalletStatus>("Near wallet"),
    },
    referral: {
      getState: unsupported<ReferralPageRequest, ReferralState>("Referral"),
    },
    credits: {
      getState: unsupportedVoid<CreditsState>("Credits"),
      getActivity: unsupportedVoid<CreditActivity>("Credits"),
      getCatalog: unsupportedVoid<CreditMediaCatalog>("Credits"),
      openCheckout: unsupported<CreditCheckoutRequest, void>("Credits"),
      transfer: unsupported<CreditTransferRequest, CreditsState>("Credits"),
      redeem: unsupported<CreditRedeemRequest, CreditRedeemResult>("Credits"),
    },
    channelFolders: {
      listChannelFolders: unsupportedScopedString<ChannelFolderList>("Channel folders"),
      chooseChannelFolder: unsupportedString<ChannelFolderChange>("Channel folders"),
      addChannelFolder: unsupportedScoped<ChannelFolderInput, ChannelFolderChange>("Channel folders"),
      removeChannelFolder: unsupportedScoped<ChannelFolderInput, ChannelFolderChange>("Channel folders"),
      browseChannelFolders: unsupportedScoped<BrowseChannelFoldersInput, AgentFolderBrowse>("Channel folders"),
    },
    email: {
      settings: unsupportedScopedQuery<EmailSettings>("Email"),
      setSettings: unsupportedScoped<EmailSettings, EmailSettings>("Email"),
      overview: unsupportedScopedQuery<EmailOverview>("Email"),
      detect: unsupportedScoped<EmailDetectInput, EmailDetectResult>("Email"),
      addAccount: unsupportedScoped<EmailAccountInput, EmailAccountResult>("Email"),
      updateAccount: unsupportedScoped<EmailAccountPatch, EmailAccountResult>("Email"),
      removeAccount: unsupportedScoped<EmailAccountRef, EmailApplyResult>("Email"),
      list: unsupportedScoped<EmailListInput, EmailListPage>("Email"),
      thread: unsupportedScoped<EmailThreadInput, EmailThread>("Email"),
      apply: unsupportedScoped<EmailChange, EmailApplyResult>("Email"),
      send: unsupportedScoped<EmailSendInput, EmailSendResult>("Email"),
      saveAttachment: unsupportedScoped<EmailAttachmentInput, boolean>("Email"),
      inlinePicture: unsupportedScoped<EmailAttachmentInput, EmailInlinePicture>("Email"),
      saveDraft: unsupportedScoped<EmailDraftInput, EmailDraftResult>("Email"),
      deleteDraft: unsupportedScoped<EmailDraftRef, EmailSendResult>("Email"),
      enhance: unsupportedScoped<EmailEnhanceInput, EmailEnhanceResult>("Email"),
      templates: unsupportedScopedQuery<EmailTemplateLibrary>("Email"),
      saveTemplate: unsupportedScoped<EmailTemplateInput, EmailTemplateResult>("Email"),
      removeTemplate: unsupportedScoped<EmailTemplateRef, EmailSaveResult>("Email"),
      saveSignature: unsupportedScoped<EmailSignatureInput, EmailSignatureResult>("Email"),
      removeSignature: unsupportedScoped<EmailTemplateRef, EmailSaveResult>("Email"),
      setDefaultSignature: unsupportedScoped<EmailSignatureDefault, EmailSaveResult>("Email"),
      signatureCards: unsupportedScopedQuery<EmailSignatureCardList>("Email"),
      saveSignatureCard: unsupportedScoped<EmailSignatureCardInput, EmailSignatureResult>("Email"),
      addPicture: unsupportedScoped<EmailPictureUpload, EmailPictureResult>("Email"),
      picture: unsupportedScoped<EmailTemplateRef, EmailPictureData>("Email"),
      suggest: unsupportedScoped<EmailSuggestInput, EmailSuggestResult>("Email"),
    },
  };
}
