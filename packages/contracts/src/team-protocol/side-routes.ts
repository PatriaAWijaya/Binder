// The optional side protocols that every Team API version shares: channels, MCP servers, storage and
// the admin routes in `optional-routes.ts`.
// Each has its own frozen codec, and a route that belongs to one of them never reaches the adapter of
// the negotiated protocol. Every transport, HTTP and WebRTC, client and host, asks here, so a new side
// protocol cannot be added to one of them and left out of another.
//
// The route sets compare `url.pathname` for equality and share no path, so the order of the checks
// below does not change which codec a route gets.

import { withAgentTaskUiBlocks } from "./agent-task-ui-blocks-v1";
import { AGENT_TURN_RETRY_CODEC, isAgentTurnRetryRoute } from "./agent-turn-retry-v1";
import { ATTACHMENT_PREVIEW_CODEC, isAttachmentPreviewRoute } from "./attachment-preview-v1";
import { isChannelAttentionRoute, withChannelAttention } from "./channel-attention-v1";
import { withChannelBrowser, withChannelDraftBrowser } from "./channel-browser-v1";
import { withChannelDraftIsolation, withChannelIsolation } from "./channel-isolation-v1";
import {
  channelPictureRoute,
  isChannelPictureRoute,
  withChannelDraftPicture,
  withChannelPicture,
} from "./channel-picture-v1";
import { withChannelSeenSubtasks } from "./channel-seen-subtasks-v1";
import { withChannelTaskStarts } from "./channel-task-starts-v1";
import { withChannelTaskWaits } from "./channel-task-waits-v1";
import { withChannelTaskWaitsV2 } from "./channel-task-waits-v2";
import { CHANNEL_ROUTES, channelRequest, channelResponse, isChannelRoute } from "./channels-v1";
import { isChannelHistoryExtentRoute, withChannelHistoryExtent } from "./history-extent-v1";
import { isMcpSignInListRoute, mcpManyServersResponse, mcpManySignInsResponse } from "./mcp-many-servers-v1";
import { isMcpRoute, mcpRequest, mcpResponse } from "./mcp-v1";
import { optionalRouteCodec } from "./optional-routes";
import { withAgentTaskPromptMultiSelect, withChannelPromptMultiSelect } from "./prompt-multi-select-v1";
import { withProviderApiKeyClearVendor } from "./provider-api-key-clear-vendor-v1";
import { withProviderApiKeyVendor } from "./provider-api-key-vendor-v1";
import { providerManyAccountsRequest, providerManyAccountsResponse } from "./provider-many-accounts-v1";
import { providerManyAccountsV2Request, providerManyAccountsV2Response } from "./provider-many-accounts-v2";
import { isRoutineResultsRoute, routineResultsWhatsAppResponse } from "./routine-results-whatsapp-v1";
import { isStorageRoute, storageRequest, storageResponse } from "./storage-v1";
import { withStorageWorkflowFiles } from "./storage-workflow-files-v1";
import type { TeamProtocolV2Json } from "./v2";

export interface TeamSideRouteOptions {
  /**
   * history-extent-v1: a channel page keeps its unloaded length. A host passes the negotiated
   * capability; a client passes `true`, because a host sends the extent only when it was negotiated.
   */
  historyExtent?: boolean;
  /**
   * channel-attention-v1: a channel summary keeps its threads and preview author, and a channel page
   * keeps its UI blocks. A host passes the negotiated capability; a client passes `true`, as above.
   */
  channelAttention?: boolean;
  /** agent-task-ui-blocks-v1: a task conversation keeps its UI blocks. Passed as `channelAttention` is. */
  agentTaskUiBlocks?: boolean;
  /**
   * channel-isolation-v1: a channel keeps `isolated`, in a response and in the draft of a save. Passed
   * as `channelAttention` is, for a request as for a response.
   */
  channelIsolation?: boolean;
  /**
   * channel-picture-v1: a channel keeps `icon` and `imageUrl`, and the draft of a save keeps `icon`.
   * Passed as `channelIsolation` is.
   */
  channelPicture?: boolean;
  /** channel-browser-v1: a channel keeps `browser`, as `channelIsolation` keeps `isolated`. */
  channelBrowser?: boolean;
  /**
   * provider-api-key-vendor-v1: an `apiKeySet` request keeps the Pi `vendor` and `vendorEnv`
   * beside the frozen keys. A host passes whether the peer negotiated `providers-v5` or
   * `providers-v8`; a client passes `true`, as `channelIsolation` is.
   */
  providerApiKeyVendor?: boolean;
  /**
   * provider-api-key-clear-vendor-v1: an `apiKeyClear` request keeps the Pi `vendor` beside
   * the frozen keys. A host passes whether the peer negotiated `providers-v5` or
   * `providers-v8`; a client passes `true`, as `channelIsolation` is.
   */
  providerApiKeyClearVendor?: boolean;
  /** channel-seen-subtasks-v1: a waiting task of a channel page keeps `seenDependencies`. Passed as `channelAttention` is. */
  channelSeenSubtasks?: boolean;
  /** channel-task-waits-v1: the first page of a channel keeps `waits`. Passed as `channelAttention` is. */
  channelTaskWaits?: boolean;
  /**
   * mcp-many-servers-v1: a list of MCP servers or of their sign-ins holds up to 100 rows. Passed as
   * `channelAttention` is.
   */
  mcpManyServers?: boolean;
  /** prompt-multi-select-v1: a prompt question keeps `multiSelect`. Passed as `channelAttention` is. */
  promptMultiSelect?: boolean;
  /** channel-task-waits-v2: a waiting task keeps the v2 wait reasons. Passed as `channelAttention` is. */
  channelTaskWaitsV2?: boolean;
  /** channel-task-starts-v1: a channel page keeps `startingTaskIds`. Passed as `channelAttention` is. */
  channelTaskStarts?: boolean;
  /** provider-many-accounts-v1: a provider list holds many accounts. Passed as `channelAttention` is. */
  providerManyAccounts?: boolean;
  /** provider-many-accounts-v2: as `providerManyAccounts`, with the v2 account shape. */
  providerManyAccountsV2?: boolean;
  /** routine-results-whatsapp-v1: a routine result keeps its WhatsApp delivery. Passed as above. */
  routineResultsWhatsApp?: boolean;
  /** storage-workflow-files-v1: a storage list keeps workflow files. Passed as `channelAttention` is. */
  storageWorkflowFiles?: boolean;
}

export interface TeamSideRouteCodec {
  request(path: string, value: unknown, options?: TeamSideRouteOptions): TeamProtocolV2Json;
  response(path: string, status: number, value: unknown, options?: TeamSideRouteOptions): TeamProtocolV2Json;
}

const CHANNEL_CODEC: TeamSideRouteCodec = {
  request: (path, value, options) => {
    const projected = channelRequest(path, value);
    const isolated = options?.channelIsolation ? withChannelDraftIsolation(path, projected, value) : projected;
    const pictured = options?.channelPicture ? withChannelDraftPicture(path, isolated, value) : isolated;
    return options?.channelBrowser ? withChannelDraftBrowser(path, pictured, value) : pictured;
  },
  response: (path, status, value, options) => {
    const projected = channelResponse(path, status, value);
    const extended =
      options?.historyExtent && status < 400 && isChannelHistoryExtentRoute(path)
        ? withChannelHistoryExtent(projected, value)
        : projected;
    const isolated = options?.channelIsolation && status < 400 ? withChannelIsolation(path, extended, value) : extended;
    const pictured = options?.channelPicture && status < 400 ? withChannelPicture(path, isolated, value) : isolated;
    const browser = options?.channelBrowser && status < 400 ? withChannelBrowser(path, pictured, value) : pictured;
    const seen = options?.channelSeenSubtasks && status < 400 ? withChannelSeenSubtasks(path, browser, value) : browser;
    const waited =
      status >= 400
        ? seen
        : options?.channelTaskWaitsV2
          ? withChannelTaskWaitsV2(path, seen, value, options.channelTaskStarts === true)
          : options?.channelTaskWaits
            ? withChannelTaskWaits(path, seen, value, options.channelTaskStarts === true)
            : seen;
    const waits = options?.channelTaskStarts && status < 400 ? withChannelTaskStarts(path, waited, value) : waited;
    const multiSelect =
      options?.promptMultiSelect && status < 400 ? withChannelPromptMultiSelect(path, waits, value) : waits;
    return options?.channelAttention && status < 400 && isChannelAttentionRoute(path)
      ? withChannelAttention(path, multiSelect, value)
      : multiSelect;
  },
};
/** The image route of channel-picture-v1. Its channel answer is the answer of a channel command. */
const CHANNEL_PICTURE_CODEC: TeamSideRouteCodec = {
  request: channelPictureRoute.request,
  response: (path, status, value, options) => {
    const projected = channelPictureRoute.response(status, value);
    if (status >= 400) return projected;
    const isolated = options?.channelIsolation
      ? withChannelIsolation(CHANNEL_ROUTES.command, projected, value)
      : projected;
    const pictured = options?.channelPicture ? withChannelPicture(path, isolated, value) : isolated;
    return options?.channelBrowser ? withChannelBrowser(CHANNEL_ROUTES.command, pictured, value) : pictured;
  },
};
const MCP_CODEC: TeamSideRouteCodec = {
  request: mcpRequest,
  response: (path, status, value, options) =>
    options?.mcpManyServers ? mcpManyServersResponse(path, status, value) : mcpResponse(path, status, value),
};
const STORAGE_CODEC: TeamSideRouteCodec = {
  request: storageRequest,
  response: (path, status, value, options) => {
    const projected = storageResponse(path, status, value);
    return options?.storageWorkflowFiles && status < 400 ? withStorageWorkflowFiles(path, projected, value) : projected;
  },
};
const ATTACHMENT_PREVIEW_SIDE_CODEC: TeamSideRouteCodec = {
  request: (_path, value) => ATTACHMENT_PREVIEW_CODEC.request(value),
  response: (_path, status, value) => ATTACHMENT_PREVIEW_CODEC.response(status, value),
};
const AGENT_TURN_RETRY_SIDE_CODEC: TeamSideRouteCodec = {
  request: (_path, value) => AGENT_TURN_RETRY_CODEC.request(value),
  response: (_path, status, value) => AGENT_TURN_RETRY_CODEC.response(status, value),
};

/** The side-protocol codec that owns `path`, or `null` when the negotiated protocol's adapter does. */
export function teamSideRouteCodec(path: string): TeamSideRouteCodec | null {
  if (isChannelRoute(path)) return CHANNEL_CODEC;
  if (isChannelPictureRoute(path)) return CHANNEL_PICTURE_CODEC;
  if (isMcpRoute(path)) return MCP_CODEC;
  if (isStorageRoute(path)) return STORAGE_CODEC;
  if (isAttachmentPreviewRoute(path)) return ATTACHMENT_PREVIEW_SIDE_CODEC;
  if (isAgentTurnRetryRoute(path)) return AGENT_TURN_RETRY_SIDE_CODEC;
  const admin = optionalRouteCodec(path);
  return admin
    ? {
        request: (path, value, options) => {
          const manyAccounts = options?.providerManyAccountsV2
            ? providerManyAccountsV2Request(path)
            : options?.providerManyAccounts
              ? providerManyAccountsRequest(path)
              : null;
          const projected = manyAccounts ? manyAccounts(value) : admin.request(value);
          const keyed = options?.providerApiKeyVendor ? withProviderApiKeyVendor(path, projected, value) : projected;
          return options?.providerApiKeyClearVendor ? withProviderApiKeyClearVendor(path, keyed, value) : keyed;
        },
        response: (path, status, value, options) => {
          const manyAccounts =
            status >= 400
              ? null
              : options?.providerManyAccountsV2
                ? providerManyAccountsV2Response(path)
                : options?.providerManyAccounts
                  ? providerManyAccountsResponse(path)
                  : null;
          const projected = manyAccounts
            ? manyAccounts(value)
            : options?.mcpManyServers && status < 400 && isMcpSignInListRoute(path)
              ? mcpManySignInsResponse(value)
              : options?.routineResultsWhatsApp && status < 400 && isRoutineResultsRoute(path)
                ? routineResultsWhatsAppResponse(path, value)
                : admin.response(status, value);
          const withBlocks =
            options?.agentTaskUiBlocks && status < 400 ? withAgentTaskUiBlocks(path, projected, value) : projected;
          return options?.promptMultiSelect && status < 400
            ? withAgentTaskPromptMultiSelect(path, withBlocks, value)
            : withBlocks;
        },
      }
    : null;
}
