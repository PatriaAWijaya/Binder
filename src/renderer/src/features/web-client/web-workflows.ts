// The Workflows page of the joined server in the browser client. The host serves the workflows
// through `workflows-v1`, and the GitHub catalog, options, history and last-event runs through
// `workflows-github-v1`, and keeps an uploaded picture through `workflows-media-v1`. It gives the live
// Sunra and Higgsfield models and a price for a step through `workflows-media-catalog-v1`. The targets
// of an output use the same capabilities as on desktop.

import {
  type AgentEvent,
  type AttachmentSummary,
  decodeWorkflowFoldersSnapshot,
  isAgentTask,
  isWorkflowBuilderSession,
  isWorkflowStepSettings,
  STORAGE_CAPABILITY,
  type TeamRealtimeEvent,
  type WorkflowFolderAction,
  type WorkflowMediaKind,
} from "@openbot/contracts/ipc";
import { AGENT_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-access-v1";
import { ROUTINE_RESULTS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-results-v1";
import { decodeTeamProtocolV2Json, TEAM_PROTOCOL_V2_MAX_FILE_BYTES } from "@openbot/contracts/team-protocol/v2";
import {
  WORKFLOW_BUILDER_CAPABILITY,
  WORKFLOW_BUILDER_ROUTES,
} from "@openbot/contracts/team-protocol/workflow-builder-v1";
import {
  WORKFLOW_FOLDERS_CAPABILITY,
  WORKFLOW_FOLDERS_ROUTES,
} from "@openbot/contracts/team-protocol/workflow-folders-v1";
import type { WorkflowSpotInput } from "@openbot/contracts/team-protocol/workflow-presence-v1";
import { WORKFLOWS_AGENT_FILES_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-agent-files-v1";
import { WORKFLOWS_ANSWERS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-answers-v1";
import { WORKFLOWS_CHANNELS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-channels-v1";
import { WORKFLOWS_CHATS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-chats-v1";
import {
  WORKFLOWS_GITHUB_CAPABILITY,
  WORKFLOWS_GITHUB_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-github-v1";
import {
  WORKFLOWS_HIGGSFIELD_CAPABILITY,
  WORKFLOWS_HIGGSFIELD_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-higgsfield-v1";
import { WORKFLOWS_MEDIA_ACCOUNT_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-account-v1";
import {
  WORKFLOWS_MEDIA_CATALOG_CAPABILITY,
  WORKFLOWS_MEDIA_CATALOG_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-media-catalog-v1";
import {
  WORKFLOWS_MEDIA_CATALOG_V2_CAPABILITY,
  WORKFLOWS_MEDIA_CATALOG_V2_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-media-catalog-v2";
import { WORKFLOWS_MEDIA_CLIPS_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-clips-v1";
import { WORKFLOWS_MEDIA_SIZE_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-size-v1";
import { WORKFLOWS_MEDIA_TRANSPARENT_CAPABILITY } from "@openbot/contracts/team-protocol/workflows-media-transparent-v1";
import {
  WORKFLOWS_MEDIA_CAPABILITY,
  WORKFLOWS_MEDIA_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-media-v1";
import {
  WORKFLOWS_PAUSE_CAPABILITY,
  WORKFLOWS_PAUSE_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-pause-v1";
import {
  WORKFLOWS_STEP_SETTINGS_CAPABILITY,
  WORKFLOWS_STEP_SETTINGS_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-step-settings-v1";
import {
  WORKFLOWS_SUNRA_CAPABILITY,
  WORKFLOWS_SUNRA_ROUTES,
} from "@openbot/contracts/team-protocol/workflows-sunra-v1";
import { WORKFLOWS_CAPABILITY, WORKFLOWS_ROUTES } from "@openbot/contracts/team-protocol/workflows-v1";
import { runTeamEffect } from "@openbot/team-client";
import { bytesToBase64 } from "@openbot/team-client/base64";
import {
  getHostAgentAccess,
  getStorageUsage,
  listRoutineResultOptions,
  type TeamAdminRequestError,
} from "@openbot/team-client/team-admin-requests";
import {
  agentTaskControl,
  discardAttachmentDraft,
  readAgentTask,
  type TeamApiRequest,
  teamChannelsApi,
  uploadAttachmentDraft,
} from "@openbot/team-client/team-api-requests";
import {
  decodeRemoteHiggsfieldCredits,
  decodeRemoteHiggsfieldProviders,
  decodeRemoteWorkflowDetail,
  decodeRemoteWorkflowGitHubCatalog,
  decodeRemoteWorkflowGitHubHistory,
  decodeRemoteWorkflowGitHubOptions,
  decodeRemoteWorkflowList,
  decodeRemoteWorkflowMediaCatalog,
  decodeRemoteWorkflowMediaCredits,
  decodeRemoteWorkflowMediaPrice,
  decodeRemoteWorkflowMediaProviders,
  decodeRemoteWorkflowPicture,
  decodeRemoteWorkflowRunDetail,
  decodeRemoteWorkflowRunPage,
  decodeRemoteWorkflowSaveResult,
  decodeRemoteWorkflowSecret,
  decodeRemoteWorkflowStep,
  decodeRemoteWorkflowSummary,
  decodeRemoteWorkflowVersionGraph,
  decodeRemoteWorkflowVersions,
} from "@openbot/team-client/workflow-decoding";
import type { AttachmentMediaSource } from "@openbot/ui/features/conversation/AttachmentCards";
import { currentText } from "@openbot/ui/text";
import { Effect } from "effect";
import type { GitHubConnectorPort } from "../connectors/github-connector-port";
import { isTaskEvent } from "../tasks/tasks-port";
import { checkPicture, keptPicture, libraryPictures, type WorkflowHost } from "../workflows/workflows-port";
import { withoutPreviewUrls } from "./web-agent-threads";
import { openWebLink } from "./web-attachments";

/**
 * Each value is read on each call, so one host serves each server that the tab connects to. The page
 * remounts on a server switch.
 */
export interface WebWorkflowHostOptions {
  /** The admin requests of the connected host. It throws when no server is connected. */
  request: () => TeamApiRequest;
  capabilities: () => readonly string[];
  /** Whether this account is an owner or admin of the connected host. */
  admin: () => boolean;
  hostName: () => string | undefined;
  /** Every event of the connected host. Returns the unsubscribe function. */
  onHostEvent: (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void;
  /** Calls `listener` each time the connected host is online again. Returns the unsubscribe function. */
  onReconnect: (listener: () => void) => () => void;
  githubConnector: GitHubConnectorPort;
  /** The object URLs of the chat's host files. A media step shows its file through them. */
  attachmentMedia: AttachmentMediaSource | undefined;
}

/** The host sends only the id of a media step's file, so the name and type come from the step kind. */
function mediaSummary(id: string, kind: WorkflowMediaKind): AttachmentSummary {
  const video = kind === "video";
  return {
    id,
    name: video ? "video.mp4" : "image.png",
    mimeType: video ? "video/mp4" : "image/png",
    size: 0,
    kind: video ? "file" : "image",
    previewKind: video ? "none" : "image",
    previewUrl: null,
  };
}

export function webWorkflowHost(options: WebWorkflowHostOptions): WorkflowHost {
  const has = (capability: string) => options.capabilities().includes(capability);
  /** Only an owner or admin reads the host's connections (`routine-results-v1`). */
  const placesSupported = () => options.admin() && has(ROUTINE_RESULTS_CAPABILITY);
  const chatsSupported = () => placesSupported() && has(WORKFLOWS_CHATS_CAPABILITY);
  const channelsSupported = () => options.admin() && has(WORKFLOWS_CHANNELS_CAPABILITY);
  const githubSupported = () => has(WORKFLOWS_GITHUB_CAPABILITY);
  const tooOld = () => new Error(currentText().t("error.workflow.serverTooOld"));

  const post = async <T>(path: string, decode: (value: unknown) => T, body: unknown): Promise<T> => {
    if (!has(WORKFLOWS_CAPABILITY)) throw tooOld();
    return options.request()("POST", path, decode, decodeTeamProtocolV2Json(body));
  };
  const postGitHub = async <T>(path: string, decode: (value: unknown) => T, body: unknown): Promise<T> => {
    if (!githubSupported()) throw tooOld();
    return post(path, decode, body);
  };
  const postMedia = async <T>(path: string, decode: (value: unknown) => T, body: unknown): Promise<T> => {
    if (!has(WORKFLOWS_MEDIA_CAPABILITY)) throw tooOld();
    return post(path, decode, body);
  };
  const foldersSupported = () => has(WORKFLOWS_CAPABILITY) && has(WORKFLOW_FOLDERS_CAPABILITY);
  const postFolders = async (path: string, body: unknown) => {
    if (!foldersSupported()) throw tooOld();
    return post(path, decodeWorkflowFoldersSnapshot, body);
  };
  const folders = () => postFolders(WORKFLOW_FOLDERS_ROUTES.read, {});
  const setSpot = (_input: WorkflowSpotInput) => {
    // Presence spots have no web transport in this build: the action stays hidden.
  };
  const folderAction = (action: WorkflowFolderAction) => postFolders(WORKFLOW_FOLDERS_ROUTES.actions, action);
  const builderSupported = () => has(WORKFLOW_BUILDER_CAPABILITY);
  const postBuilder = async <T>(path: string, decode: (value: unknown) => T, body: unknown): Promise<T> => {
    if (!builderSupported()) throw tooOld();
    return options.request()("POST", path, decode, decodeTeamProtocolV2Json(body));
  };
  const decoded =
    <T>(guard: (value: unknown) => value is T) =>
    (value: unknown): T => {
      if (!guard(value)) throw tooOld();
      return value;
    };
  const empty = () => undefined;
  const run = <T>(effect: (request: TeamApiRequest) => Effect.Effect<T, TeamAdminRequestError>) =>
    runTeamEffect(Effect.suspend(() => effect(options.request())).pipe(Effect.mapError((error) => error.cause)));
  /** The places, Telegram chats and Slack workspaces read the connections at the same time, so they share one call. */
  let optionsCall: ReturnType<typeof readOptions> | undefined;
  const readOptions = () => run(listRoutineResultOptions);
  const connectionOptions = () => {
    optionsCall ??= readOptions().finally(() => {
      optionsCall = undefined;
    });
    return optionsCall;
  };

  return {
    workflows: {
      list: () => post(WORKFLOWS_ROUTES.list, decodeRemoteWorkflowList, {}),
      get: (workflowId) => post(WORKFLOWS_ROUTES.get, decodeRemoteWorkflowDetail, { workflowId }),
      create: (input) => post(WORKFLOWS_ROUTES.create, decodeRemoteWorkflowDetail, input),
      rename: (input) => post(WORKFLOWS_ROUTES.rename, decodeRemoteWorkflowSummary, input),
      delete: (workflowId) => post(WORKFLOWS_ROUTES.delete, empty, { workflowId }),
      setPaused: (input) =>
        has(WORKFLOWS_PAUSE_CAPABILITY)
          ? post(WORKFLOWS_PAUSE_ROUTES.pause, decodeRemoteWorkflowSummary, input)
          : Promise.reject(tooOld()),
      exportFile: () => Promise.reject(tooOld()),
      stepSettings: (stepId) =>
        has(WORKFLOWS_STEP_SETTINGS_CAPABILITY)
          ? post(WORKFLOWS_STEP_SETTINGS_ROUTES.read, decoded(isWorkflowStepSettings), { stepId })
          : Promise.reject(tooOld()),
      saveGraph: (input) => post(WORKFLOWS_ROUTES.saveGraph, decodeRemoteWorkflowSaveResult, input),
      versions: (workflowId) => post(WORKFLOWS_ROUTES.versions, decodeRemoteWorkflowVersions, { workflowId }),
      versionGraph: (input) => post(WORKFLOWS_ROUTES.versionGraph, decodeRemoteWorkflowVersionGraph, input),
      restoreVersion: (input) => post(WORKFLOWS_ROUTES.restoreVersion, decodeRemoteWorkflowDetail, input),
      startRun: (input) => post(WORKFLOWS_ROUTES.startRun, decodeRemoteWorkflowRunDetail, input),
      runStep: (input) => post(WORKFLOWS_ROUTES.runStep, decodeRemoteWorkflowStep, input),
      stopStep: (stepId) => post(WORKFLOWS_ROUTES.stopStep, empty, { stepId }),
      stopRun: (runId) => post(WORKFLOWS_ROUTES.stopRun, empty, { runId }),
      retryStep: (input) => post(WORKFLOWS_ROUTES.retryStep, decodeRemoteWorkflowStep, input),
      decide: (input) => post(WORKFLOWS_ROUTES.decide, empty, input),
      runs: (input) => post(WORKFLOWS_ROUTES.runs, decodeRemoteWorkflowRunPage, input),
      run: (runId) => post(WORKFLOWS_ROUTES.run, decodeRemoteWorkflowRunDetail, { runId }),
      rotateWebhookSecret: (input) => post(WORKFLOWS_ROUTES.rotateWebhookSecret, decodeRemoteWorkflowSecret, input),
      githubCatalog: () => postGitHub(WORKFLOWS_GITHUB_ROUTES.catalog, decodeRemoteWorkflowGitHubCatalog, {}),
      githubOptions: (input) => postGitHub(WORKFLOWS_GITHUB_ROUTES.options, decodeRemoteWorkflowGitHubOptions, input),
      githubHistory: (workflowId) =>
        postGitHub(WORKFLOWS_GITHUB_ROUTES.history, decodeRemoteWorkflowGitHubHistory, { workflowId }),
      githubRunLastEvent: (input) =>
        postGitHub(WORKFLOWS_GITHUB_ROUTES.runLastEvent, decodeRemoteWorkflowRunDetail, input),
      keepPicture: (draftId) => postMedia(WORKFLOWS_MEDIA_ROUTES.keepPicture, decodeRemoteWorkflowPicture, { draftId }),
      // A host without `workflows-sunra-v1` does not run the Sunra models, and a host without
      // `workflows-higgsfield-v1` does not run the Higgsfield models.
      mediaProviders: async () => {
        const [sunra, higgsfield] = await Promise.all([
          has(WORKFLOWS_SUNRA_CAPABILITY)
            ? post(WORKFLOWS_SUNRA_ROUTES.providers, decodeRemoteWorkflowMediaProviders, {})
            : { sunra: false },
          has(WORKFLOWS_HIGGSFIELD_CAPABILITY)
            ? post(WORKFLOWS_HIGGSFIELD_ROUTES.providers, decodeRemoteHiggsfieldProviders, {})
            : { higgsfield: false },
        ]);
        return { ...sunra, ...higgsfield };
      },
      mediaCredits: async () => {
        const [sunra, higgsfield] = await Promise.all([
          has(WORKFLOWS_SUNRA_CAPABILITY)
            ? post(WORKFLOWS_SUNRA_ROUTES.credits, decodeRemoteWorkflowMediaCredits, {})
            : { sunra: null },
          has(WORKFLOWS_HIGGSFIELD_CAPABILITY)
            ? post(WORKFLOWS_HIGGSFIELD_ROUTES.credits, decodeRemoteHiggsfieldCredits, {})
            : { higgsfield: null },
        ]);
        return { ...sunra, ...higgsfield };
      },
      // A host without `workflows-media-catalog-v1` runs only the fixed models and gives no quote.
      mediaCatalog: async () =>
        has(WORKFLOWS_MEDIA_CATALOG_CAPABILITY)
          ? post(WORKFLOWS_MEDIA_CATALOG_ROUTES.catalog, decodeRemoteWorkflowMediaCatalog, {})
          : { models: [] },
      mediaPrice: async (input) =>
        has(WORKFLOWS_MEDIA_CATALOG_V2_CAPABILITY)
          ? post(WORKFLOWS_MEDIA_CATALOG_V2_ROUTES.price, decodeRemoteWorkflowMediaPrice, input)
          : has(WORKFLOWS_MEDIA_CATALOG_CAPABILITY)
            ? post(WORKFLOWS_MEDIA_CATALOG_ROUTES.price, decodeRemoteWorkflowMediaPrice, input)
            : { credits: null },
      folders,
      folderAction,
      setSpot: async (input) => setSpot(input),
      builderOpen: (input) => postBuilder(WORKFLOW_BUILDER_ROUTES.open, decoded(isWorkflowBuilderSession), input),
      builderSend: (input) => postBuilder(WORKFLOW_BUILDER_ROUTES.send, decoded(isAgentTask), input),
      builderRuntime: (input) => postBuilder(WORKFLOW_BUILDER_ROUTES.runtime, decoded(isWorkflowBuilderSession), input),
    },
    builderSupported,
    builder: {
      read: (input) =>
        runTeamEffect(
          readAgentTask(options.request(), input).pipe(
            Effect.map(withoutPreviewUrls),
            Effect.mapError((error) => error.cause),
          ),
        ),
      stop: (input) =>
        runTeamEffect(agentTaskControl(options.request(), "stop", input).pipe(Effect.mapError((error) => error.cause))),
      onEvent(apply, reload) {
        const events = options.onHostEvent((event) => {
          if (event.type === "agent-task-conversation")
            apply({ ...event, snapshot: withoutPreviewUrls(event.snapshot) });
          else if (isTaskEvent(event)) apply(event);
        });
        const reconnect = options.onReconnect(reload);
        return () => {
          events();
          reconnect();
        };
      },
      async importFiles(files) {
        const request = options.request();
        return Promise.all(
          files.map(async (file) =>
            runTeamEffect(
              uploadAttachmentDraft(request, {
                name: file.name,
                mimeType: file.type || "application/octet-stream",
                base64: bytesToBase64(new Uint8Array(await file.arrayBuffer())),
                maxBytes: TEAM_PROTOCOL_V2_MAX_FILE_BYTES,
              }).pipe(Effect.mapError((error) => error.cause)),
            ),
          ),
        );
      },
      discardFile: (attachmentId) =>
        runTeamEffect(
          discardAttachmentDraft(options.request(), attachmentId).pipe(Effect.mapError((error) => error.cause)),
        ),
    },
    onChanged(changed) {
      const events = options.onHostEvent((event) => {
        if (event.type === "workflows-changed")
          changed(event.workflowId, event.agentId, "fromSync" in event && event.fromSync === true);
        else if (event.type === "agent-access-changed") changed(null);
      });
      const reconnect = options.onReconnect(() => changed(null));
      return () => {
        events();
        reconnect();
      };
    },
    async places() {
      if (!placesSupported()) return [];
      const connections = await connectionOptions();
      return connections.flatMap((connection) =>
        connection.places.map((place) => ({
          connectionId: connection.connectionId,
          placeId: place.id,
          label: `${connection.connectionName} · ${place.name}`,
          platform: connection.platform,
          connection: connection.connectionName,
          name: place.name,
        })),
      );
    },
    async channels() {
      if (!channelsSupported()) return [];
      const channels = await teamChannelsApi(options.request()).listChannels();
      return channels.filter((channel) => !channel.archived).map((channel) => ({ id: channel.id, name: channel.name }));
    },
    async discordServers() {
      // As on desktop for a joined server: the role filter needs the host's Discord roles, which no
      // Team API route sends.
      return [];
    },
    async telegramChats() {
      if (!chatsSupported()) return [];
      return (await connectionOptions())
        .filter((option) => option.platform === "telegram")
        .map((option) => ({ connectionId: option.connectionId, name: option.connectionName }));
    },
    async slackWorkspaces() {
      if (!chatsSupported()) return [];
      return (await connectionOptions())
        .filter((option) => option.platform === "slack")
        .map((option) => ({
          connectionId: option.connectionId,
          name: option.connectionName,
          // The rows show their own "#" icon.
          channels: option.places.map((place) => ({ id: place.id, name: place.name.replace(/^#/u, "") })),
        }));
    },
    async agentLevels() {
      // A host without `agent-access-v1` has no levels per agent: a member uses each agent it sees.
      if (options.admin() || !has(AGENT_ACCESS_CAPABILITY)) return null;
      return (await run(getHostAgentAccess)).mine;
    },
    async pictures() {
      if (!has(WORKFLOWS_MEDIA_CAPABILITY) || !has(STORAGE_CAPABILITY)) return [];
      // The browser gets no preview address: the canvas reads each picture through `mediaUrl`.
      const usage = await run((request) => getStorageUsage(request, { scope: "host" }));
      return libraryPictures(usage, has(WORKFLOWS_MEDIA_CLIPS_CAPABILITY)).map((file) => ({
        ...file,
        previewUrl: null,
      }));
    },
    // The draft goes to the host as a chat attachment does; a draft that the host does not keep goes
    // away. The canvas reads the picture through `mediaUrl`.
    async uploadPicture(file) {
      if (!has(WORKFLOWS_MEDIA_CAPABILITY)) throw tooOld();
      const mimeType = checkPicture(file, TEAM_PROTOCOL_V2_MAX_FILE_BYTES, has(WORKFLOWS_MEDIA_CLIPS_CAPABILITY));
      const bytes = new Uint8Array(await file.arrayBuffer());
      const request = options.request();
      const draft = await runTeamEffect(
        uploadAttachmentDraft(request, {
          name: file.name,
          mimeType,
          base64: bytesToBase64(bytes),
          maxBytes: TEAM_PROTOCOL_V2_MAX_FILE_BYTES,
        }).pipe(Effect.mapError((error) => error.cause)),
      );
      const fileId = await postMedia(WORKFLOWS_MEDIA_ROUTES.keepPicture, decodeRemoteWorkflowPicture, {
        draftId: draft.id,
      }).catch(async (error: unknown) => {
        await runTeamEffect(
          discardAttachmentDraft(request, draft.id).pipe(Effect.mapError((failure) => failure.cause)),
        ).catch(() => undefined);
        throw error;
      });
      return keptPicture(fileId, file, mimeType, null);
    },
    githubSupported,
    clipsSupported: () => has(WORKFLOWS_MEDIA_CAPABILITY) && has(WORKFLOWS_MEDIA_CLIPS_CAPABILITY),
    agentFilesSupported: () => has(WORKFLOWS_AGENT_FILES_CAPABILITY),
    answersSupported: () => has(WORKFLOWS_ANSWERS_CAPABILITY),
    stepSettingsSupported: () => has(WORKFLOWS_STEP_SETTINGS_CAPABILITY),
    pauseSupported: () => has(WORKFLOWS_PAUSE_CAPABILITY),
    portableSupported: () => false,
    foldersSupported,
    folders,
    folderAction,
    onFoldersChanged: () => () => undefined,
    presenceSupported: () => false,
    setSpot,
    onSpot: () => () => undefined,
    mediaPreviewUrl: () => undefined,
    remote: () => true,
    mediaSupported: () => has(WORKFLOWS_MEDIA_CAPABILITY),
    mediaAccountSupported: () => has(WORKFLOWS_MEDIA_CAPABILITY) && has(WORKFLOWS_MEDIA_ACCOUNT_CAPABILITY),
    mediaTransparentSupported: () => has(WORKFLOWS_MEDIA_CAPABILITY) && has(WORKFLOWS_MEDIA_TRANSPARENT_CAPABILITY),
    mediaSizeSupported: () => has(WORKFLOWS_MEDIA_CAPABILITY) && has(WORKFLOWS_MEDIA_SIZE_CAPABILITY),
    mediaUrl(attachmentId, kind) {
      const media = options.attachmentMedia;
      if (!media) return undefined;
      void media.load(mediaSummary(attachmentId, kind === "video" ? "video" : "image"));
      return media.url(attachmentId);
    },
    githubConnector: options.githubConnector,
    hostName: options.hostName,
    openUrl: openWebLink,
  };
}
