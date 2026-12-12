import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { connect } from "node:net";
import { homedir, tmpdir } from "node:os";
import { join, parse, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { ATTACHMENT_LIMITS, INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AccountUsageLimit,
  AGENT_PROVIDERS,
  type AgentEvent,
  type AgentModelId,
  type AgentModelOption,
  type AgentProviderId,
  type AgentStatus,
  type AgentSummary,
  type AgentTask,
  type AgentTaskHold,
  type AttachmentDataInput,
  type BitwardenConnectorStatus,
  type CentralAuthUser,
  CHANNEL_CHATS_CAPABILITY,
  type ChannelMessage,
  type ChannelRoutine,
  type ChannelTask,
  type ConversationMessage,
  type CustomAgentResult,
  type CustomAgentSummary,
  type CustomProviderResult,
  type CustomProviderSummary,
  DEFAULT_AGENT_DEFAULTS,
  DEFAULT_VOICE_SETTINGS,
  decodeHostPasswordManagerList,
  decodeHostPasswordManagerStatus,
  decodeHostProviderAccountModels,
  decodeHostProviderAccountPools,
  decodeHostWhatsAppLinkState,
  decodeHostWhatsAppOverview,
  decodeInstalledSkills,
  disconnectedPasswordManager,
  type GeminiLiveEvent,
  type HiddenAgentsSnapshot,
  INSTANCE_TRANSFER_LIMITS,
  isAccountUsage,
  isLocalVoiceModelId,
  isNotificationRules,
  isQueueSnapshot,
  isWhatsAppStatusReactionsList,
  isWhatsAppWorkingMessageList,
  type LibraryFolderAction,
  LOCAL_VOICE_MODEL_IDS,
  type LocalVoiceModelId,
  NOTIFICATION_KINDS,
  type NotificationDefaults,
  type NotificationException,
  type NotificationRules,
  type PasswordManagerConnectMethod,
  type PasswordManagerStatus,
  type PinnedMessagesSnapshot,
  type ProviderAccountPool,
  type ProviderDetectionSettings,
  type QueueDelivery,
  type QueueHold,
  type QueueSnapshot,
  type RemoveNotificationExceptionInput,
  ROUTINE_QUIET_ANSWER_ITEM_TYPE,
  type Routine,
  type RoutineResultConnectionOption,
  type RoutineResultDestination,
  STORAGE_CAPABILITY,
  type StorageUsage,
  type StoredFileRow,
  type UpdateChannelRoutineInput,
  type UpdateRoutineInput,
  VOICE_AUDIO_LIMITS,
  VOICE_MODEL_IDS,
  type VoiceLiveEvent,
  type VoiceModelStatus,
  type VoiceSettings,
  type WhatsAppAccount,
  type WhatsAppLinkState,
  type WhatsAppStatusReactionsList,
  type WhatsAppWorkingMessageList,
  withHostProviderAccountModels,
  withWhatsAppStatusReactions,
  withWhatsAppWorkingMessages,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES, WORKSPACE_FILE_EXACT_PATH_QUERY } from "@openbot/contracts/team-api-routes";
import { TEAM_PROTOCOL_V1_WEBSOCKET } from "@openbot/contracts/team-protocol";
import {
  AGENT_ACTIVE_QUEUE_DELIVERY_LIMIT,
  AGENT_ACTIVE_QUEUES_CAPABILITY,
  AGENT_ACTIVE_QUEUES_ROUTES,
} from "@openbot/contracts/team-protocol/agent-active-queues-v1";
import {
  AGENT_BACKUP_MODEL_EFFORT_CAPABILITY,
  AGENT_BACKUP_MODELS_CAPABILITY,
  AGENT_BACKUP_MODELS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-backup-models-v1";
import { AGENT_COLORS_CAPABILITY, AGENT_COLORS_ROUTES } from "@openbot/contracts/team-protocol/agent-colors-v1";
import { AGENT_DEFAULTS_CAPABILITY, AGENT_DEFAULTS_ROUTES } from "@openbot/contracts/team-protocol/agent-defaults-v1";
import {
  AGENT_FAST_MODE_CAPABILITY,
  AGENT_FAST_MODE_ROUTES,
} from "@openbot/contracts/team-protocol/agent-fast-mode-v1";
import { AGENT_FOLDERS_CAPABILITY, AGENT_FOLDERS_ROUTES } from "@openbot/contracts/team-protocol/agent-folders-v1";
import { AGENT_HIDDEN_CAPABILITY, AGENT_HIDDEN_ROUTES } from "@openbot/contracts/team-protocol/agent-hidden-v1";
import { AGENT_IMPORT_CAPABILITY, AGENT_IMPORT_ROUTES } from "@openbot/contracts/team-protocol/agent-import-v1";
import {
  AGENT_IMPORT_V2_CAPABILITY,
  AGENT_IMPORT_V2_CHUNK_BYTES,
  AGENT_IMPORT_V2_ROUTES,
  agentImportV2ChunkPath,
} from "@openbot/contracts/team-protocol/agent-import-v2";
import {
  AGENT_INSTRUCTIONS_CAPABILITY,
  AGENT_INSTRUCTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-instructions-v1";
import {
  AGENT_MODEL_INPUTS_CAPABILITY,
  AGENT_MODEL_INPUTS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-model-inputs-v1";
import { AGENT_NEW_CHAT_CAPABILITY, AGENT_NEW_CHAT_ROUTES } from "@openbot/contracts/team-protocol/agent-new-chat-v1";
import {
  AGENT_NOTIFICATION_LEVELS_CAPABILITY,
  AGENT_NOTIFICATION_LEVELS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import {
  AGENT_PENDING_RUNTIME_CAPABILITY,
  AGENT_PENDING_RUNTIME_ROUTES,
} from "@openbot/contracts/team-protocol/agent-pending-runtime-v1";
import {
  AGENT_PLAN_CARD_CAPABILITY,
  AGENT_PLAN_CARD_ROUTES,
} from "@openbot/contracts/team-protocol/agent-plan-card-v1";
import {
  AGENT_PROFILE_CREATE_CAPABILITY,
  AGENT_PROFILE_CREATE_ROUTES,
} from "@openbot/contracts/team-protocol/agent-profile-create-v1";
import {
  AGENT_QUEUE_TASK_CAPABILITY,
  AGENT_QUEUE_TASK_ROUTES,
} from "@openbot/contracts/team-protocol/agent-queue-task-v1";
import { AGENT_SPEED_CAPABILITY, AGENT_SPEED_ROUTES } from "@openbot/contracts/team-protocol/agent-speed-v1";
import {
  AGENT_TASK_LIMIT_CAPABILITY,
  AGENT_TASK_LIMIT_ROUTES,
} from "@openbot/contracts/team-protocol/agent-task-limit-v1";
import { AGENT_TASKS_CAPABILITY, AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import {
  AGENT_THREAD_FILES_CAPABILITY,
  AGENT_THREAD_FILES_ROUTES,
} from "@openbot/contracts/team-protocol/agent-thread-files-v1";
import {
  AGENT_THREAD_PAGES_CAPABILITY,
  AGENT_THREAD_PAGES_ROUTES,
} from "@openbot/contracts/team-protocol/agent-thread-pages-v1";
import {
  AGENT_THREAD_QUEUE_CAPABILITY,
  AGENT_THREAD_QUEUE_ROUTES,
} from "@openbot/contracts/team-protocol/agent-thread-queue-v1";
import {
  AGENT_THREAD_REPLIES_CAPABILITY,
  AGENT_THREAD_REPLIES_ROUTES,
} from "@openbot/contracts/team-protocol/agent-thread-replies-v1";
import {
  AGENT_THREAD_REQUESTS_CAPABILITY,
  AGENT_THREAD_REQUESTS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-thread-requests-v1";
import {
  AGENT_THREAD_UNREAD_CAPABILITY,
  AGENT_THREAD_UNREAD_ROUTE,
} from "@openbot/contracts/team-protocol/agent-thread-unread-v1";
import { AGENT_THREADS_CAPABILITY, AGENT_THREADS_ROUTES } from "@openbot/contracts/team-protocol/agent-threads-v1";
import {
  AGENT_USAGE_LIMIT_CAPABILITY,
  AGENT_USAGE_LIMIT_ROUTES,
} from "@openbot/contracts/team-protocol/agent-usage-limit-v1";
import { AGENT_VOICES_CAPABILITY, AGENT_VOICES_ROUTES } from "@openbot/contracts/team-protocol/agent-voices-v1";
import {
  AGENT_WAITS_CAPABILITY,
  AGENT_WAITS_REQUEST_TEXT_LIMIT,
  AGENT_WAITS_ROUTES,
} from "@openbot/contracts/team-protocol/agent-waits-v1";
import { ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/antigravity-code-sign-in-v1";
import {
  ATTACHMENT_RANGE_MAX_BYTES,
  ATTACHMENT_RANGES_CAPABILITY,
  attachmentRangePath,
} from "@openbot/contracts/team-protocol/attachment-ranges-v1";
import {
  BACKGROUND_PROCESS_COMMAND_LIMIT,
  BACKGROUND_PROCESSES_CAPABILITY,
  BACKGROUND_PROCESSES_ROUTES,
} from "@openbot/contracts/team-protocol/background-processes-v1";
import {
  BITWARDEN_CONNECTOR_CAPABILITY,
  BITWARDEN_CONNECTOR_ROUTES,
} from "@openbot/contracts/team-protocol/bitwarden-connector-v1";
import {
  BROWSER_PROFILES_CAPABILITY,
  BROWSER_PROFILES_ROUTES,
} from "@openbot/contracts/team-protocol/browser-profiles-v1";
import {
  BROWSER_SECRET_VAULT_CAPABILITY,
  BROWSER_SECRET_VAULT_ROUTES,
} from "@openbot/contracts/team-protocol/browser-secret-vault-v1";
import {
  BROWSER_SIGN_IN_STORAGE_CAPABILITY,
  BROWSER_SIGN_IN_STORAGE_ROUTES,
  decodeBrowserSignInStorageResult,
} from "@openbot/contracts/team-protocol/browser-sign-in-storage-v1";
import {
  BROWSER_TEACH_CAPABILITY,
  BROWSER_TEACH_ROUTES,
  decodeBrowserTeachSteps,
} from "@openbot/contracts/team-protocol/browser-teach-v1";
import {
  BROWSING_MEMORY_CAPABILITY,
  BROWSING_MEMORY_ROUTES,
} from "@openbot/contracts/team-protocol/browsing-memory-v1";
import { BUDGET_POLICY_ROUTES } from "@openbot/contracts/team-protocol/budget-policies-v1";
import {
  CACHE_EXPIRY_COMPACTION_CAPABILITY,
  CACHE_EXPIRY_COMPACTION_CODECS,
  CACHE_EXPIRY_COMPACTION_ROUTES,
} from "@openbot/contracts/team-protocol/cache-expiry-compaction-v1";
import {
  CHANNEL_PICTURE_CAPABILITY,
  CHANNEL_PICTURE_ROUTES,
} from "@openbot/contracts/team-protocol/channel-picture-v1";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
import { CHAT_COLORS_CAPABILITY, CHAT_COLORS_ROUTES } from "@openbot/contracts/team-protocol/chat-colors-v1";
import { CHAT_HISTORY_CAPABILITY, CHAT_HISTORY_ROUTES } from "@openbot/contracts/team-protocol/chat-history-v1";
import {
  CLAUDE_COMPACT_WINDOW_CAPABILITY,
  CLAUDE_COMPACT_WINDOW_CODECS,
  CLAUDE_COMPACT_WINDOW_ROUTES,
} from "@openbot/contracts/team-protocol/claude-compact-window-v1";
import {
  CLAUDE_USER_SETUP_CAPABILITY,
  CLAUDE_USER_SETUP_CODECS,
  CLAUDE_USER_SETUP_ROUTES,
} from "@openbot/contracts/team-protocol/claude-user-setup-v1";
import {
  CLIENT_BROWSER_CAPABILITY,
  CLIENT_BROWSER_ROUTES,
  type ClientBrowserCommandEvent,
  clientBrowserCommandEvent,
} from "@openbot/contracts/team-protocol/client-browser-v1";
import { TEAM_CLIENT_KIND_HEADER, type TeamClientUseKind } from "@openbot/contracts/team-protocol/client-kind-v1";
import { CODEX_API_KEY_CAPABILITY } from "@openbot/contracts/team-protocol/codex-api-key-v1";
import {
  COMPANY_CONTRACT_CAPABILITY,
  COMPANY_CONTRACT_ROUTES,
} from "@openbot/contracts/team-protocol/company-contract-v1";
import { COMPANY_CAPABILITY, COMPANY_ROUTES } from "@openbot/contracts/team-protocol/company-v1";
import {
  CONTEXT_COMPACT_CAPABILITY,
  CONTEXT_COMPACT_ROUTES,
  ContextCompactRefusedError,
} from "@openbot/contracts/team-protocol/context-compact-v1";
import {
  CONTEXT_COMPACTION_SIZES_CAPABILITY,
  CONTEXT_COMPACTION_SIZES_CODECS,
  CONTEXT_COMPACTION_SIZES_ROUTES,
} from "@openbot/contracts/team-protocol/context-compaction-sizes-v1";
import { ContextResetBusyError } from "@openbot/contracts/team-protocol/context-reset-v1";
import {
  CONVERSATION_UNREAD_FROM_CAPABILITY,
  CONVERSATION_UNREAD_FROM_ROUTE,
} from "@openbot/contracts/team-protocol/conversation-unread-from-v1";
import {
  AGENT_HIDDEN_WORK_CAPABILITY,
  CHANNEL_PAGE_TASKS_CAPABILITY,
  decodeTeamProtocolSupportExpanded,
  TEAM_CURRENT_CAPABILITIES,
  TEAM_HISTORY_EXTENT_CAPABILITY,
  TEAM_PROMPT_MULTI_SELECT_CAPABILITY,
  TEAM_USAGE_GROUPS_CAPABILITY,
  TEAM_USAGE_READ_FAILED_CAPABILITY,
  TEAM_USAGE_READ_FAILED_REASON_CAPABILITY,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import {
  CUSTOM_AGENTS_CAPABILITY,
  CUSTOM_AGENTS_CODECS,
  CUSTOM_AGENTS_ROUTES,
} from "@openbot/contracts/team-protocol/custom-agents-v1";
import {
  CUSTOM_PROVIDER_EDIT_CAPABILITY,
  CUSTOM_PROVIDER_EDIT_CODECS,
  CUSTOM_PROVIDER_EDIT_ROUTES,
} from "@openbot/contracts/team-protocol/custom-provider-edit-v1";
import {
  CUSTOM_PROVIDER_EDIT_V2_CAPABILITY,
  CUSTOM_PROVIDER_EDIT_V2_CODECS,
  CUSTOM_PROVIDER_EDIT_V2_ROUTES,
} from "@openbot/contracts/team-protocol/custom-provider-edit-v2";
import {
  CUSTOM_PROVIDER_HARNESS_CHOICE_CAPABILITY,
  CUSTOM_PROVIDER_HARNESS_CHOICE_CODECS,
  CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES,
} from "@openbot/contracts/team-protocol/custom-provider-harness-choice-v1";
import {
  CUSTOM_PROVIDER_HARNESS_CAPABILITY,
  CUSTOM_PROVIDER_HARNESS_CODECS,
  CUSTOM_PROVIDER_HARNESS_ROUTES,
} from "@openbot/contracts/team-protocol/custom-provider-harness-v1";
import { DIVISION_ROUTES } from "@openbot/contracts/team-protocol/division-v1";
import {
  decodeFeedbackWithdrawResult,
  FEEDBACK_WITHDRAW_CAPABILITY,
  FEEDBACK_WITHDRAW_ROUTES,
} from "@openbot/contracts/team-protocol/feedback-withdraw-v1";
import {
  GEMINI_LIVE_VOICE_CAPABILITY,
  GEMINI_LIVE_VOICE_EVENT,
  GEMINI_LIVE_VOICE_ROUTES,
  type GeminiLiveVoiceEvent,
  geminiLiveVoiceEvent,
} from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import { GITHUB_SKILLS_CAPABILITY, GITHUB_SKILLS_ROUTES } from "@openbot/contracts/team-protocol/github-skills-v1";
import {
  GOOGLE_APPS_USAGE_CAPABILITY,
  GOOGLE_APPS_USAGE_CODECS,
  GOOGLE_APPS_USAGE_ROUTES,
} from "@openbot/contracts/team-protocol/google-apps-usage-v1";
import {
  HOST_AGENT_LIMIT_CAPABILITY,
  HOST_AGENT_LIMIT_ROUTES,
} from "@openbot/contracts/team-protocol/host-agent-limit-v1";
import {
  HOST_APPEARANCE_CAPABILITY,
  HOST_APPEARANCE_EVENT,
  HOST_APPEARANCE_ROUTES,
  type ServerAppearance,
  serverAppearanceOrNull,
} from "@openbot/contracts/team-protocol/host-appearance-v1";
import {
  HOST_KEY_ROTATION_CAPABILITY,
  HOST_KEY_ROTATION_ROUTES,
} from "@openbot/contracts/team-protocol/host-key-rotation-v1";
import { HOST_RESTART_CAPABILITY, HOST_RESTART_ROUTES } from "@openbot/contracts/team-protocol/host-restart-v1";
import {
  HOST_SHARED_INSTRUCTIONS_CAPABILITY,
  HOST_SHARED_INSTRUCTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/host-shared-instructions-v1";
import {
  HOST_SIGNAL_HOME_CAPABILITY,
  HOST_SIGNAL_HOME_ROUTES,
} from "@openbot/contracts/team-protocol/host-signal-home-v1";
import { HOST_TURN_LIMITS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/host-turn-limits-events-v1";
import {
  HOST_TURN_LIMITS_CAPABILITY,
  HOST_TURN_LIMITS_ROUTES,
} from "@openbot/contracts/team-protocol/host-turn-limits-v1";
import {
  HOST_VOICE_MODEL_CAPABILITY,
  HOST_VOICE_MODEL_ROUTES,
} from "@openbot/contracts/team-protocol/host-voice-model-v1";
import { teamHttpCodec } from "@openbot/contracts/team-protocol/http-codecs";
import {
  INSTANCE_TRANSFER_CHUNK_BYTES,
  INSTANCE_TRANSFER_CHUNKS_CAPABILITY,
  INSTANCE_TRANSFER_CHUNKS_ROUTES,
} from "@openbot/contracts/team-protocol/instance-transfer-chunks-v1";
import {
  INSTANCE_TRANSFER_FULL_COPY_CAPABILITY,
  INSTANCE_TRANSFER_FULL_COPY_ROUTES,
} from "@openbot/contracts/team-protocol/instance-transfer-full-copy-v1";
import {
  INSTANCE_TRANSFER_CAPABILITY,
  INSTANCE_TRANSFER_ROUTES,
} from "@openbot/contracts/team-protocol/instance-transfer-v1";
import { LARGE_AGENT_LISTS_CAPABILITY } from "@openbot/contracts/team-protocol/large-agent-lists-v1";
import { LIBRARY_FOLDERS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/library-folders-events-v1";
import {
  LIBRARY_FOLDERS_CAPABILITY,
  LIBRARY_FOLDERS_ROUTES,
} from "@openbot/contracts/team-protocol/library-folders-v1";
import {
  LIVE_VOICE_CAPABILITY,
  LIVE_VOICE_ROUTES,
  type LiveVoiceEvent,
  liveVoiceEvent,
} from "@openbot/contracts/team-protocol/live-voice-v1";
import { LOCAL_SERVERS_CAPABILITY, LOCAL_SERVERS_ROUTES } from "@openbot/contracts/team-protocol/local-servers-v1";
import { MAC_APPS_LIMIT_CAPABILITY } from "@openbot/contracts/team-protocol/mac-apps-limit-v1";
import {
  MACHINE_RESOURCES_CAPABILITY,
  MACHINE_RESOURCES_ROUTES,
  type MachineAlertEvent,
  machineAlertEvent,
} from "@openbot/contracts/team-protocol/machine-resources-v1";
import {
  MEDIA_APPROVAL_CREDITS_CAPABILITY,
  MEDIA_APPROVAL_CREDITS_CODECS,
  MEDIA_APPROVAL_CREDITS_ROUTES,
} from "@openbot/contracts/team-protocol/media-approval-credits-v1";
import { MEMORY_REVIEW_CAPABILITY, MEMORY_REVIEW_ROUTES } from "@openbot/contracts/team-protocol/memory-review-v1";
import { MESSAGE_DELETE_CAPABILITY, MESSAGE_DELETE_ROUTES } from "@openbot/contracts/team-protocol/message-delete-v1";
import { MESSAGE_PINS_CAPABILITY, MESSAGE_PINS_ROUTES } from "@openbot/contracts/team-protocol/message-pins-v1";
import { MISTRAL_CODE_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/mistral-code-sign-in-v1";
import { MODEL_STEERING_CAPABILITY, MODEL_STEERING_ROUTES } from "@openbot/contracts/team-protocol/model-steering-v1";
import { MODEL_SWITCH_ERROR_CAPABILITY } from "@openbot/contracts/team-protocol/model-switch-error-v1";
import {
  MODEL_VISIBILITY_KEPT_CAPABILITY,
  MODEL_VISIBILITY_KEPT_ROUTES,
} from "@openbot/contracts/team-protocol/model-visibility-kept-v1";
import {
  MODEL_VISIBILITY_CAPABILITY,
  MODEL_VISIBILITY_ROUTES,
} from "@openbot/contracts/team-protocol/model-visibility-v1";
import {
  NOTIFICATION_RULES_CAPABILITY,
  NOTIFICATION_RULES_ROUTES,
} from "@openbot/contracts/team-protocol/notification-rules-v1";
import { OPENBOT_CREDITS_EVENTS_CAPABILITY } from "@openbot/contracts/team-protocol/openbot-credits-events-v1";
import {
  PASSWORD_MANAGERS_CAPABILITY,
  PASSWORD_MANAGERS_CODECS,
  PASSWORD_MANAGERS_ROUTES,
} from "@openbot/contracts/team-protocol/password-managers-v1";
import {
  PENDING_APPROVAL_CAPABILITY,
  PENDING_APPROVAL_ROUTES,
} from "@openbot/contracts/team-protocol/pending-approval-v1";
import { PHONE_FEEDBACK_CAPABILITY, PHONE_FEEDBACK_ROUTES } from "@openbot/contracts/team-protocol/phone-feedback-v1";
import {
  PROMPT_CACHE_TTL_CAPABILITY,
  PROMPT_CACHE_TTL_PI_CAPABILITY,
} from "@openbot/contracts/team-protocol/prompt-cache-ttl-v1";
import {
  addPromptQuestionDetails,
  TEAM_PROMPT_DETAIL_CAPABILITY,
  withPromptQuestionDetails,
} from "@openbot/contracts/team-protocol/prompt-detail-v1";
import {
  PROVIDER_ACCOUNT_CODE_CAPABILITY,
  PROVIDER_ACCOUNT_CODE_ROUTES,
} from "@openbot/contracts/team-protocol/provider-account-code-v1";
import {
  PROVIDER_ACCOUNT_API_KEYS_CAPABILITY,
  PROVIDER_ACCOUNT_KEYS_CAPABILITY,
  PROVIDER_ACCOUNT_KEYS_ROUTES,
} from "@openbot/contracts/team-protocol/provider-account-keys-v1";
import {
  PROVIDER_ACCOUNT_MODELS_CAPABILITY,
  PROVIDER_ACCOUNT_MODELS_ROUTES,
} from "@openbot/contracts/team-protocol/provider-account-models-v1";
import {
  PROVIDER_ACCOUNT_POOL_CAPABILITY,
  PROVIDER_ACCOUNT_POOL_ROUTES,
} from "@openbot/contracts/team-protocol/provider-account-pool-v1";
import {
  PROVIDER_DEFAULT_CAPABILITY,
  PROVIDER_DEFAULT_ROUTES,
} from "@openbot/contracts/team-protocol/provider-default-v1";
import {
  PROVIDER_DETECTION_CAPABILITY,
  PROVIDER_DETECTION_ROUTES,
} from "@openbot/contracts/team-protocol/provider-detection-v1";
import {
  PROVIDER_ENVIRONMENT_CAPABILITY,
  PROVIDER_ENVIRONMENT_CODECS,
  PROVIDER_ENVIRONMENT_ROUTES,
} from "@openbot/contracts/team-protocol/provider-environment-v1";
import {
  PROVIDER_MODEL_SOURCE_CAPABILITY,
  PROVIDER_MODEL_SOURCE_ROUTES,
} from "@openbot/contracts/team-protocol/provider-model-source-v1";
import {
  PROVIDER_USAGE_RESET_CAPABILITY,
  PROVIDER_USAGE_RESET_ROUTES,
} from "@openbot/contracts/team-protocol/provider-usage-reset-v1";
import {
  PROVIDER_USE_CAPABILITY,
  PROVIDER_USE_CODECS,
  PROVIDER_USE_ROUTES,
} from "@openbot/contracts/team-protocol/provider-use-v1";
import { PROVIDERS_ADMIN_CAPABILITY, PROVIDERS_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/providers-v1";
import { PROVIDERS_V5_CAPABILITY, PROVIDERS_V5_ROUTES } from "@openbot/contracts/team-protocol/providers-v5";
import { PROVIDERS_V8_CAPABILITY, PROVIDERS_V8_ROUTES } from "@openbot/contracts/team-protocol/providers-v8";
import { QueueEditRejectedError, TEAM_QUEUE_EDIT_CAPABILITY } from "@openbot/contracts/team-protocol/queue-edit-v1";
import {
  QUEUE_WELCOME_CAPABILITY,
  supportsQueueWelcome,
  withQueueEventWelcome,
} from "@openbot/contracts/team-protocol/queue-welcome-v1";
import {
  REMOTE_CHAT_CONTENT_CAPABILITY,
  REMOTE_CHAT_CONTENT_EVENT,
  REMOTE_CHAT_CONTENT_ROUTES,
} from "@openbot/contracts/team-protocol/remote-chat-content-v1";
import {
  ROUTINE_CHECK_SCRIPTS_CAPABILITY,
  ROUTINE_CHECK_SCRIPTS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-check-scripts-v1";
import {
  ROUTINE_PAUSE_REASONS_CAPABILITY,
  ROUTINE_PAUSE_REASONS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-pause-reasons-v1";
import { ROUTINE_QUIET_ANSWERS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-quiet-answers-v1";
import {
  ROUTINE_RESULTS_CAPABILITY,
  ROUTINE_RESULTS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-results-v1";
import { ROUTINE_RESULTS_WHATSAPP_CAPABILITY } from "@openbot/contracts/team-protocol/routine-results-whatsapp-v1";
import {
  decodeRoutineRunCommandResponse,
  ROUTINE_RUN_COMMAND_CAPABILITY,
  ROUTINE_RUN_COMMAND_ROUTES,
} from "@openbot/contracts/team-protocol/routine-run-command-v1";
import {
  ROUTINE_RUN_PLACE_CAPABILITY,
  ROUTINE_RUN_PLACE_ROUTES,
} from "@openbot/contracts/team-protocol/routine-run-place-v1";
import { ROUTINES_ONCE_CAPABILITY, ROUTINES_ONCE_ROUTES } from "@openbot/contracts/team-protocol/routines-once-v1";
import { AGENT_RUNS_CAPABILITY } from "@openbot/contracts/team-protocol/runs-v1";
import { SETTING_LINK_MARKERS_CAPABILITY } from "@openbot/contracts/team-protocol/setting-link-markers-v1";
import {
  SIDE_QUESTION_CAPABILITY,
  SIDE_QUESTION_ROUTES,
  SIDE_QUESTION_THREADS_CAPABILITY,
} from "@openbot/contracts/team-protocol/side-question-v1";
import { teamSideRouteCodec } from "@openbot/contracts/team-protocol/side-routes";
import { SIDEBAR_PINS_CAPABILITY, SIDEBAR_PINS_ROUTES } from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import { SKILL_LEARNING_CAPABILITY, SKILL_LEARNING_ROUTES } from "@openbot/contracts/team-protocol/skill-learning-v1";
import { SKILL_PROBLEMS_CAPABILITY } from "@openbot/contracts/team-protocol/skill-problems-v1";
import { SKILLS_ADMIN_CAPABILITY, SKILLS_ADMIN_ROUTES } from "@openbot/contracts/team-protocol/skills-admin-v1";
import { STORAGE_DISK_CAPABILITY, STORAGE_DISK_ROUTES } from "@openbot/contracts/team-protocol/storage-disk-v1";
import {
  STORAGE_USER_FILES_CAPABILITY,
  STORAGE_USER_FILES_ROUTES,
} from "@openbot/contracts/team-protocol/storage-user-files-v1";
import { STORAGE_ROUTES } from "@openbot/contracts/team-protocol/storage-v1";
import { TEAM_ORG_ROUTES } from "@openbot/contracts/team-protocol/team-v1";
import {
  THREAD_MESSAGE_SEARCH_CAPABILITY,
  THREAD_MESSAGE_SEARCH_ROUTES,
} from "@openbot/contracts/team-protocol/thread-message-search-v1";
import { UI_BLOCK_PREVIEW_EDIT_CAPABILITY } from "@openbot/contracts/team-protocol/ui-block-preview-edit-v1";
import { USAGE_CREDITS_CAPABILITY, USAGE_CREDITS_ROUTES } from "@openbot/contracts/team-protocol/usage-credits-v1";
import { USAGE_LIMIT_EVENT_CAPABILITY } from "@openbot/contracts/team-protocol/usage-limit-event-v1";
import {
  TEAM_APP_VERSION_HEADER,
  TEAM_CAPABILITIES_HEADER,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol/v1";
import { TEAM_PROTOCOL_V8 } from "@openbot/contracts/team-protocol/v8";
import { decodeTeamProtocolV8CurrentHttpResponse } from "@openbot/contracts/team-protocol/v8-adapter";
import {
  decodeTeamProtocolV8BaseCurrentEvent,
  encodeTeamProtocolV8BaseCurrentEvent,
} from "@openbot/contracts/team-protocol/v8-base-adapter";
import { TEAM_LONG_CAPABILITY_LISTS_CAPABILITY, TEAM_PROTOCOL_V9 } from "@openbot/contracts/team-protocol/v9";
import { TEAM_PROTOCOL_V10 } from "@openbot/contracts/team-protocol/v10";
import { decodeTeamProtocolV10WebRtcHttpResponse } from "@openbot/contracts/team-protocol/v10-webrtc-adapter";
import { VAULT_IMPORT_CAPABILITY, VAULT_IMPORT_ROUTES } from "@openbot/contracts/team-protocol/vault-import-v1";
import { VAULT_MEMBER_SAVE_CAPABILITY } from "@openbot/contracts/team-protocol/vault-member-save-v1";
import { VAULT_CAPABILITY, VAULT_ROUTES } from "@openbot/contracts/team-protocol/vault-v1";
import { VAULT_V2_CAPABILITY, VAULT_V2_ROUTES } from "@openbot/contracts/team-protocol/vault-v2";
import { VAULT_V3_CAPABILITY, VAULT_V3_ROUTES } from "@openbot/contracts/team-protocol/vault-v3";
import { VAULT_V4_CAPABILITY, VAULT_V4_ROUTES } from "@openbot/contracts/team-protocol/vault-v4";
import {
  VOICE_TRANSCRIPTION_CAPABILITY,
  VOICE_TRANSCRIPTION_ROUTES,
} from "@openbot/contracts/team-protocol/voice-transcription-v1";
import {
  WEBHOOK_AGENT_SECRET_CAPABILITY,
  WEBHOOK_AGENT_SECRET_ROUTES,
} from "@openbot/contracts/team-protocol/webhook-agent-secret-v1";
import { WEBHOOK_DOMAIN_CAPABILITY, WEBHOOK_DOMAIN_ROUTES } from "@openbot/contracts/team-protocol/webhook-domain-v1";
import {
  WHATSAPP_CONNECTOR_CAPABILITY,
  WHATSAPP_CONNECTOR_CODECS,
  WHATSAPP_CONNECTOR_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-connector-v1";
import {
  WHATSAPP_STATUS_REACTIONS_CAPABILITY,
  WHATSAPP_STATUS_REACTIONS_CODECS,
  WHATSAPP_STATUS_REACTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-status-reactions-v1";
import {
  WHATSAPP_WORKING_MESSAGE_CAPABILITY,
  WHATSAPP_WORKING_MESSAGE_CODECS,
  WHATSAPP_WORKING_MESSAGE_ROUTES,
} from "@openbot/contracts/team-protocol/whatsapp-working-message-v1";
import { WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY } from "@openbot/contracts/team-protocol/workspace-only-process-limit-v1";
import { parseTwoStepKey, twoStepCode } from "@openbot/contracts/two-step-code";
import { UI_CONFIRM_PREVIEW_ANSWER_ID } from "@openbot/contracts/ui-blocks";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import {
  decodeRemoteCompanyMember,
  decodeRemoteCompanyMemberList,
  decodeRemoteCompanyOrg,
} from "@openbot/team-client/company-decoding";
import { planLimitRows } from "@openbot/team-client/plan-limits";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import { Effect } from "effect";
import { strToU8, unzipSync, zipSync } from "fflate";
import { runClientBrowserTool, withClientTabs } from "../src/backend/agent/client-browser-tools";
import { GeminiLiveVoice } from "../src/backend/agent/gemini-live-voice";
import { ForbiddenAttentionAnswer, InactiveAttentionRequest } from "../src/backend/agent/inactive-attention-request";
import type { LiveVoiceRelayed, LiveVoiceReply } from "../src/backend/agent/live-voice";
import { SteerUnsupportedError } from "../src/backend/agent/queue-controls";
import { AgentLifecycleFailed } from "../src/backend/agent-service";
import { AgentThreadLimitError } from "../src/backend/agent-tasks/agent-tasks";
import { AgentWaitError } from "../src/backend/agent-waits/agent-wait-store";
import { BrowserProfileStore } from "../src/backend/browser-profiles/browser-profile-store";
import { BrowserProxyStore } from "../src/backend/browser-profiles/browser-proxy-store";
import type { BrowserTabSession } from "../src/backend/browser-state";
import { ChannelImages } from "../src/backend/channel-images";
import { ChannelService } from "../src/backend/channel-service";
import { createCompanyService } from "../src/backend/company/company-service";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { LIBRARY_FOLDERS_FILE, LibraryFoldersStore } from "../src/backend/library-folders-store";
import { MailboxStore } from "../src/backend/mailbox-store";
import { MessageDeleteRefused } from "../src/backend/message-delete";
import { MessagePinRefused } from "../src/backend/message-pins";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { canConfineProcesses } from "../src/backend/process-confinement";
import { RoutineResultError } from "../src/backend/routine-results/routine-results";
import type { OwnedRoutineRecord } from "../src/backend/routine-store";
import { TeamChatStore } from "../src/backend/team-chat-store";
import {
  resolveSharedFile as resolveSharedFileOnDisk,
  resolveWorkspaceFile as resolveWorkspaceFileOnDisk,
} from "../src/backend/workspace-paths";
import { HostAccountActivity } from "../src/main/account-activity-reporter";
import type { AgentAccessState } from "../src/main/agent-access-store";
import { createAgentDefaultsPreferenceStore } from "../src/main/agent-defaults-preference-store";
import { createAgentDefaultsSettings } from "../src/main/agent-defaults-settings";
import { createAgentFolders } from "../src/main/agent-folders";
import { createAgentHostSettings } from "../src/main/agent-host-settings";
import { AgentImportService } from "../src/main/agent-import-service";
import { createAgentInstructionsFiles } from "../src/main/agent-instructions-files";
import { AgentNotificationLevelStore } from "../src/main/agent-notification-level-store";
import {
  type BitwardenCliRunner,
  BitwardenConnectorService,
  BitwardenKeyIdBackfillError,
} from "../src/main/bitwarden-connector-service";
import { BitwardenConnectorStore } from "../src/main/bitwarden-connector-store";
import { createBrowserProfileService } from "../src/main/browser-profile-service";
import { BrowsingMemoryPreferenceStore } from "../src/main/browsing-memory-preference-store";
import { BusyMessageModePreferenceStore } from "../src/main/busy-message-mode-preference-store";
import {
  cacheExpiryCompactionControl,
  createCacheExpiryCompactionPreferenceStore,
} from "../src/main/cache-expiry-compaction-preference-store";
import { CEO_SKILL_PACK_SLUGS, ceoSkillPackSkillId } from "../src/main/ceo-skill-pack";
import {
  claudeCompactWindowControl,
  createClaudeCompactWindowPreferenceStore,
} from "../src/main/claude-compact-window-preference-store";
import {
  claudeUserSetupControl,
  createClaudeUserSetupPreferenceStore,
} from "../src/main/claude-user-setup-preference-store";
import { ClientBrowserHub } from "../src/main/client-browser-hub";
import {
  contextCompactionSizesControl,
  createContextCompactionSizesPreferenceStore,
} from "../src/main/context-compaction-sizes-preference-store";
import { createCustomProviderChanges } from "../src/main/custom-provider-changes";
import { CustomProviderStore } from "../src/main/custom-provider-store";
import { githubSkillSource } from "../src/main/github-skill-source";
import { GoogleAppsAllowance } from "../src/main/google-apps-allowance";
import { HostAgentLimitPreferenceStore, hostAgentLimitSetting } from "../src/main/host-agent-limit-preference-store";
import type { HostEventsApi } from "../src/main/host-events-api";
import { HostSignalHomeService, SIGNAL_HOME_PREFERENCE_FILE } from "../src/main/host-signal-home";
import { HostTurnLimitsPreferenceStore } from "../src/main/host-turn-limits-preference-store";
import { HostVoiceModelService, type VoiceModels } from "../src/main/host-voice-model";
import {
  INSTANCE_TRANSFER_FORMAT,
  INSTANCE_TRANSFER_MANIFEST,
  INSTANCE_TRANSFER_VERSION,
} from "../src/main/instance-transfer-manifest";
import { deleteRemoteCompany } from "../src/main/ipc/company-handlers";
import { LibraryFoldersService, type LibraryFoldersSources } from "../src/main/library-folders-service";
import { LocalSkillLibrary } from "../src/main/local-skill-library";
import { MachineAlertMonitor, MachineAlertPreferenceStore } from "../src/main/machine-alerts";
import {
  createMediaApprovalCreditsPreferenceStore,
  mediaApprovalCreditsControl,
} from "../src/main/media-approval-credits-preference-store";
import { MemoryReviewPreferenceStore } from "../src/main/memory-review-preference-store";
import { ModelReleaseCatalog, ModelVisibility } from "../src/main/model-visibility";
import type { PasswordManagerDriver } from "../src/main/password-managers/driver";
import { PasswordManagersService } from "../src/main/password-managers/password-managers-service";
import type { PreferenceFileFailure } from "../src/main/preference-file";
import { ProviderAccountsHost } from "../src/main/provider-accounts-host";
import { ProviderCredentialStore } from "../src/main/provider-credential-store";
import {
  createProviderEnvironmentPreferenceStore,
  providerEnvironmentControl,
  providerEnvironmentSecret,
} from "../src/main/provider-environment-store";
import { RemoteChatContentPreferenceStore } from "../src/main/remote-chat-content-preference-store";
import { downloadTransferInParts, uploadTransferInParts } from "../src/main/remote-instance-transfer-chunks";
import { RemoteRequestError } from "../src/main/remote-server-errors";
import { RemoteWorkflowError } from "../src/main/remote-service-effects";
import { ServerSharedInstructionsPreferenceStore } from "../src/main/server-shared-instructions-preference-store";
import { SidebarPinStore } from "../src/main/sidebar-pin-store";
import { SkillLearningPreferenceStore } from "../src/main/skill-learning-preference-store";
import { SkillMarketplaceFailure, SkillMarketplaceService } from "../src/main/skill-marketplace-service";
import type {
  TeamApiAgentAccess,
  TeamApiAgents,
  TeamApiAgentTasks,
  TeamApiBrowser,
  TeamApiConnectors,
  TeamApiLiveVoice,
  TeamApiMailbox,
  TeamApiRoutineRunPlaces,
  TeamApiVoiceTranscription,
} from "../src/main/team-api/dependencies";
import { isPeerHiddenProvider } from "../src/main/team-api/provider-visibility";
import { WEBRTC_FRAME_BODY_BUDGET } from "../src/main/team-api/request-helpers";
import type { TeamApiGeminiLiveVoice } from "../src/main/team-api/route-gemini-live-voice";
import { TeamApiServer } from "../src/main/team-api-server";
import { TeamStore } from "../src/main/team-store";
import { VaultService } from "../src/main/vault-service";
import { VaultStore } from "../src/main/vault-store";
import { VoiceOperationError } from "../src/main/voice-model-service";
import { emptyInstanceTransferService } from "./instance-transfer-e2e-fixture";

const OUT = resolve(import.meta.dirname, "../.openbot-build/team-api-routes-e2e");
const APP_VERSION = "0.43.0";
const PROMPT_DETAIL_E2E_TEXT = "Run:\n```sh\necho hello\n```";
const MIB = 1024 * 1024;

interface Check {
  name: string;
  passed: boolean;
  detail: unknown;
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

interface Reply {
  status: number;
  body: Json;
  text: string;
  headers: Headers;
}

interface ReplySummary {
  status: number;
  body: Json;
}

interface CallOptions {
  base?: string;
  token?: string;
  json?: unknown;
  bytes?: Uint8Array<ArrayBuffer>;
  protocol?: number | null;
  capabilities?: string[];
  headers?: Record<string, string>;
}

interface RecordedCall {
  method: string;
  args: readonly unknown[];
}

mkdirSync(OUT, { recursive: true });
const root = mkdtempSync(join(tmpdir(), "openbot-team-api-routes-"));
const agentDefaultsPath = join(root, "agent-defaults.json");
const agentDefaultsPreferences = createAgentDefaultsPreferenceStore(agentDefaultsPath);
const busyMessageModePreferences = new BusyMessageModePreferenceStore(join(root, "busy-message-mode.json"));
const hostTurnLimitsPath = join(root, "host-turn-limits.json");
const hostTurnLimits = new HostTurnLimitsPreferenceStore(hostTurnLimitsPath, () => 8);
await runCauseEffect(hostTurnLimits.load());
const hostAgentLimitPath = join(root, "host-agent-limit.json");
const hostAgentLimitPreference = new HostAgentLimitPreferenceStore(hostAgentLimitPath);
await runCauseEffect(hostAgentLimitPreference.load());
let hostAgentCount = 3;
const hostAgentLimit = hostAgentLimitSetting(hostAgentLimitPreference, () => hostAgentCount);

class FakeVoiceModels extends EventEmitter<{ modelStatus: [VoiceModelStatus] }> implements VoiceModels {
  settings: VoiceSettings = { ...DEFAULT_VOICE_SETTINGS };
  readonly statuses = new Map<string, VoiceModelStatus>(
    VOICE_MODEL_IDS.map((modelId) => [modelId, { modelId, phase: "missing", progress: null, message: null }]),
  );

  set(modelId: LocalVoiceModelId, phase: VoiceModelStatus["phase"], progress: number | null): VoiceModelStatus {
    const status: VoiceModelStatus = { modelId, phase, progress, message: null };
    this.statuses.set(modelId, status);
    this.emit("modelStatus", status);
    return status;
  }

  getModelStatuses() {
    return Effect.sync(() => [...this.statuses.values()].map((status) => ({ ...status })));
  }

  getSettings() {
    return { ...this.settings };
  }

  setSettings(settings: VoiceSettings) {
    return Effect.sync(() => {
      record("setVoiceSettings", settings.modelId);
      this.settings = { ...settings };
      return { ...settings };
    });
  }

  downloadModel(modelId: LocalVoiceModelId): Effect.Effect<VoiceModelStatus> {
    return Effect.gen({ self: this }, function* () {
      record("downloadVoiceModel", modelId);
      yield* Effect.yieldNow;
      this.set(modelId, "downloading", 5);
      return yield* Effect.never;
    });
  }

  cancelModelDownload(modelId: LocalVoiceModelId) {
    return Effect.sync(() => this.set(modelId, "missing", null));
  }

  removeModel(modelId: LocalVoiceModelId) {
    return Effect.sync(() => {
      record("removeVoiceModel", modelId);
      return this.set(modelId, "missing", null);
    });
  }
}
const fakeVoiceModels = new FakeVoiceModels();
const signalHomePreferencePath = join(root, SIGNAL_HOME_PREFERENCE_FILE);
let signalHomeInUse: string | null = "a";
const hostSignalHome = new HostSignalHomeService({
  path: signalHomePreferencePath,
  fetch: async (url) => {
    record("signalHealth", url);
    if (url.startsWith("https://signal-down.test/")) throw new TypeError("fetch failed");
    return new Response("{}", { status: 200 });
  },
  listHomes: () =>
    Effect.succeed([
      { id: "a", url: "wss://signal-a.test/v1/signal" },
      { id: "au", url: "wss://signal-au.test/v1/signal" },
      { id: "sg", url: "wss://signal-down.test/v1/signal" },
    ]),
  currentHome: () => signalHomeInUse,
  followHome: () =>
    Effect.sync(() => {
      record("followSignalHome");
      signalHomeInUse = hostSignalHome.preferred() ?? "a";
    }),
});
const transferUploads = join(root, "user-data", "instance-transfer-uploads");
const checks: Check[] = [];
const calls: RecordedCall[] = [];
const logged: string[] = [];
const uploads: AttachmentDataInput[] = [];
let clock = Date.now();
let reportMemberUse: (memberId: string, client: TeamClientUseKind | undefined) => void = () => undefined;
let reportClientMessage: (client: TeamClientUseKind) => void = () => undefined;
const routineResultOptions: RoutineResultConnectionOption[] = [
  {
    connectionId: "slack-acme",
    platform: "slack",
    connectionName: "Acme",
    places: [{ id: "C0123", name: "general" }],
    placesFailed: false,
  },
  {
    connectionId: "whatsapp-ada",
    platform: "whatsapp",
    connectionName: "Ada's phone",
    places: [{ id: "120363000000000000@g.us", name: "Family" }],
    placesFailed: false,
  },
];
let routineDestination: RoutineResultDestination | null = null;
let detectionSettings: ProviderDetectionSettings = { enabled: true, addresses: [], folders: [], hiddenIds: [] };
const DETECTED_SERVER = {
  id: "ollama",
  name: "Ollama",
  baseUrl: "http://127.0.0.1:11434/v1",
  models: [{ id: "llama3" }],
};
const DETECTED_AGENT = { id: "gemini", name: "Gemini CLI", command: "/usr/local/bin/gemini", args: ["--acp"] };
let providerDefault: { provider: AgentProviderId | null; model: AgentModelId | null } = {
  provider: "codex",
  model: null,
};

function check(name: string, passed: boolean, detail: unknown = null): void {
  checks.push({ name, passed, detail });
}

const MISTRAL_SIGN_IN_PAGE = "https://console.mistral.ai/vibe/sign-in/e2e";
const GOOGLE_SIGN_IN_PAGE = "https://accounts.google.com/o/oauth2/auth?client_id=e2e";

function record(method: string, ...args: unknown[]): void {
  calls.push({ method, args });
}

function callsOf(method: string): readonly (readonly unknown[])[] {
  return calls.filter((call) => call.method === method).map((call) => call.args);
}

function parseJson(text: string): Json {
  const value: Json = JSON.parse(text);
  return value;
}

function objectKeys(value: Json | undefined): string[] {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? Object.keys(value) : [];
}

function field(value: Json | undefined, ...path: (string | number)[]): Json | undefined {
  let current = value;
  for (const key of path) {
    if (current === undefined || current === null || typeof current !== "object") return undefined;
    if (Array.isArray(current)) current = typeof key === "number" ? current[key] : undefined;
    else current = typeof key === "string" ? current[key] : undefined;
  }
  return current;
}

function list(value: Json | undefined): Json[] {
  return Array.isArray(value) ? value : [];
}

function startDisk(volumes: Json | undefined): boolean {
  const root = parse(realpathSync(homedir())).root;
  return list(volumes).some((volume) => field(volume, "path") === root);
}

const FAST_MODE_MODELS: AgentModelOption[] = [
  {
    provider: "codex",
    id: "gpt-fast",
    name: "GPT Fast",
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
    fastServiceTier: "priority",
    ultrafastServiceTier: "ultrafast",
  },
  {
    provider: "claude",
    id: "claude-fast",
    name: "Claude Fast",
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
    fastServiceTier: "fast",
  },
  {
    provider: "codex",
    id: "gpt-standard",
    name: "GPT Standard",
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
  },
  {
    provider: "acp",
    id: "steering-agent/default",
    name: "Steering agent",
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
    steersTurns: true,
  },
  {
    provider: "acp",
    id: "plain-agent/default",
    name: "Plain agent",
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
  },
  {
    provider: "opencode",
    id: "opencode/glm-5.3-flash-free",
    name: "GLM 5.3 Flash Free",
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
  },
  {
    provider: "opencode",
    id: "opencode/seaglass-alpha-free",
    name: "Seaglass Alpha Free",
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
  },
];

const OPENCODE_CATALOG = {
  opencode: {
    models: {
      "glm-5.3-flash-free": { modalities: { input: ["text", "image", "video"], output: ["text"] } },
      "seaglass-alpha-free": { modalities: { input: ["text"], output: ["text"] } },
    },
  },
};

const SPENT_WEEK = { usedPercent: 100, windowDurationMins: 10_080, resetsAt: 1_900_000_000 };

const THREAD_LIMIT_START_TEXT = "A new topic";

function unused(name: string): () => never {
  return () => {
    throw new Error(`${name} is not used by the Team API routes E2E run.`);
  };
}

const FAKE_SECRET = ["sk", "ant", "e2e", "fake0000000000000000"].join("-");

const files = join(root, "files");
mkdirSync(files, { recursive: true });
mkdirSync(join(root, "cache", "opencode"), { recursive: true });
writeFileSync(join(root, "cache", "opencode", "models.json"), JSON.stringify(OPENCODE_CATALOG));
const attachmentPath = join(files, "report one.txt");
const attachmentBytes = "attachment bytes for the download check\n";
writeFileSync(attachmentPath, attachmentBytes);
const sharedPath = join(files, "shared.txt");
writeFileSync(sharedPath, "shared file bytes\n");
const workspacePath = join(files, "notes.md");
const folderLinkName = "reports";
mkdirSync(join(files, folderLinkName), { recursive: true });
writeFileSync(workspacePath, "# workspace notes\n");
const pictureAttachmentPath = join(files, "picture.png");
writeFileSync(pictureAttachmentPath, "the whole picture\n");
const picturePreviewPath = join(files, "picture-preview.jpg");
const picturePreviewBytes = "the small copy of the picture\n";
writeFileSync(picturePreviewPath, picturePreviewBytes);

function agent(id: string, name: string, provider: AgentProviderId, model: string): AgentSummary {
  return {
    id,
    name,
    title: "",
    description: "",
    notifications: true,
    provider,
    model,
    reasoningEffort: "medium",
    threadId: null,
    workspacePath: join(root, "workspaces", id),
    preview: "",
    updatedAt: null,
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
  };
}

const agents = [
  agent("agent-ada", "Ada", "claude", "claude-sonnet-4-5"),
  agent("agent-oc", "Oscar", "opencode", "anthropic/claude-sonnet-4-5"),
  agent("agent-pi", "Pia", "pi", "anthropic/claude-sonnet-4-5"),
];
const transferAgent = agent("agent-transfer", "Tess", "claude", "claude-sonnet-4-5");
mkdirSync(transferAgent.workspacePath, { recursive: true });
writeFileSync(join(transferAgent.workspacePath, "random.bin"), randomBytes(INSTANCE_TRANSFER_CHUNK_BYTES + 4096));

let activeQueueText = "open work";
let activeQueueDeliveries = 1;

function activeQueue(agentId: string): QueueSnapshot {
  const [delivery] = queueSnapshot(agentId).deliveries;
  if (!delivery) throw new Error("The queue fixture has no delivery.");
  return {
    agentId,
    ...(agentId === "agent-oc" ? { welcome: true as const } : {}),
    deliveries: Array.from({ length: agentId === "agent-ada" ? activeQueueDeliveries : 1 }, (_, index) => ({
      ...delivery,
      id: `delivery-${agentId}-${index}`,
      text: activeQueueText,
      attachments: [
        {
          id: "attachment-1",
          name: "notes.txt",
          size: 4,
          kind: "file" as const,
          mimeType: "text/plain",
          previewKind: "text" as const,
          previewUrl: "http://127.0.0.1:1/preview/attachment-1",
        },
      ],
    })),
  };
}

const queueSnapshotHold: { agentId: string; hold: QueueHold } | null = null;
let queueSnapshotWelcomeAgentId: string | null = null;

let groupedUsageLimit: AccountUsageLimit | null = null;
let readFailedUsageLimit: AccountUsageLimit | null = null;

const ANTIGRAVITY_GROUPS = [
  {
    name: "Gemini Models",
    models: ["gemini-3-pro"],
    primary: { usedPercent: 28, windowDurationMins: 10_080, resetsAt: 1_900_000_000 },
    secondary: null,
  },
  {
    name: "Claude and GPT models",
    models: ["claude-sonnet-4-6", "gpt-oss-120b"],
    primary: { usedPercent: 66, windowDurationMins: 300, resetsAt: 1_890_000_000 },
    secondary: { usedPercent: 40, windowDurationMins: 10_080, resetsAt: 1_900_000_000 },
  },
];

function queueSnapshot(agentId: string): QueueSnapshot {
  return {
    ...(queueSnapshotHold?.agentId === agentId ? { hold: queueSnapshotHold.hold } : {}),
    ...(queueSnapshotWelcomeAgentId === agentId ? { welcome: true as const } : {}),
    agentId,
    deliveries: [
      {
        id: "delivery-1",
        messageId: "message-1",
        recipientAgentId: agentId,
        sender: { kind: "user" },
        text: "queued text",
        attachments: [],
        replyToMessageId: null,
        status: "queued",
        position: 1,
        turnId: null,
        error: null,
        createdAt: new Date(0).toISOString(),
      },
    ],
  };
}

const providerKeys = new Set<string>();
let codexOnKey = false;
const offProviders = new Set<string>();
const mutedCreditAskMembers = new Set<string>();
const NO_STATUS: AgentStatus = {
  phase: "ready",
  cliVersion: null,
  auth: { kind: "unknown" },
  capabilities: { chat: "ready", browser: "unavailable", computerUse: "unavailable" },
  message: null,
  fullAccess: true,
};

function providerStatus(): AgentStatus {
  return {
    ...NO_STATUS,
    providers: (["codex", "claude", "grok"] as const).map((id) => ({
      id,
      state: "available" as const,
      version: null,
      message: null,
      ...(id === "codex" && codexOnKey ? { apiKeyInUse: true } : {}),
      ...(offProviders.has(id) ? { off: true } : {}),
    })),
  };
}

const ULTRA_ACCOUNT = "a00000000000000a1";
const FREE_ACCOUNT = "a00000000000000f2";
const ARGON_MODEL: AgentModelOption = {
  provider: "antigravity",
  id: "gemini-4-argon",
  name: "Gemini 4 Argon",
  description: "Ultra plan model",
  defaultReasoningEffort: "high",
  supportedReasoningEfforts: ["low", "high"],
  listing: "new",
};
const CODE_ACCOUNT = "ac0de000000000001";
const REFUSED_ACCOUNT_KEY = "key_e2e_refused";
const ACCOUNT_KEY = "key_e2e_accepted";

let antigravityPool: ProviderAccountPool | undefined;
let codeSignInAccount: string | null = null;
let agentStatus: AgentStatus | null = null;
let deleteFailure: string | null = null;

function accountModelsStatus(): AgentStatus {
  const account = (id: string, models?: AgentModelOption[]) => ({
    id,
    label: null,
    email: null,
    state: "connected" as const,
    message: null,
    ...(models ? { models } : {}),
  });
  return {
    ...NO_STATUS,
    providers: [
      {
        id: "antigravity",
        state: "available",
        version: null,
        message: null,
        accounts: [account("default"), account(ULTRA_ACCOUNT, [ARGON_MODEL]), account(FREE_ACCOUNT, [])],
        ...(antigravityPool ? { accountPool: antigravityPool } : {}),
      },
    ],
  };
}

const hostReaderId = "";
let hidden: HiddenAgentsSnapshot = { agents: [{ agentId: "agent-pi", hiddenAt: new Date(0).toISOString() }] };

const agentEventListeners = new Set<(event: AgentEvent, memberId?: string) => void>();
hostTurnLimits.onChange(() => {
  for (const listener of agentEventListeners) listener({ type: "host-turn-limits-changed" });
});
let accessLevels: AgentAccessState = { revision: 0, everyone: {}, roles: [] };
const accessListeners = new Set<(serverId: string, levels: AgentAccessState) => void>();
let importFreeBytes: number | null = null;
const agentAccess: TeamApiAgentAccess = {
  get: () => accessLevels,
  levels: () => accessLevels,
  subscribe: (listener) => {
    accessListeners.add(listener);
    return () => accessListeners.delete(listener);
  },
  set: unused("agentAccess.set"),
  copyAgent: unused("agentAccess.copyAgent"),
};

const libraryHostFiles = new Map<string, string | null>([
  ["file-ada-1", "agent-ada"],
  ["file-ada-2", "agent-ada"],
  ["file-oc-1", "agent-oc"],
]);
let libraryScannedFiles = new Map(libraryHostFiles);
const libraryStorePath = join(root, LIBRARY_FOLDERS_FILE);
const libraryStore = new LibraryFoldersStore(libraryStorePath);
function libraryScan(): StorageUsage {
  const scannedAt = new Date(0).toISOString();
  return {
    scope: "host",
    agentId: null,
    conversationId: null,
    scannedAt,
    freeBytes: null,
    breakdown: [],
    agents: [],
    conversations: [],
    files: [...libraryScannedFiles].map(
      ([id, agentId]): StoredFileRow => ({
        id,
        name: `${id}.txt`,
        size: 1,
        kind: "file",
        mimeType: "text/plain",
        previewKind: "none",
        previewUrl: null,
        source: "attachment",
        agentId,
        conversation: null,
        messageId: null,
        createdAt: scannedAt,
        status: "available",
        deletable: true,
      }),
    ),
    truncated: false,
  };
}
const libraryStorage: LibraryFoldersSources["storage"] = {
  usage: () =>
    Effect.sync(() => {
      record("libraryScan");
      return libraryScan();
    }),
  invalidate: () => {
    record("libraryInvalidate");
    libraryScannedFiles = new Map(libraryHostFiles);
  },
};
const libraryFolders = new LibraryFoldersService({
  store: libraryStore,
  storage: libraryStorage,
  agents: () => agents,
});

const routineRecordTimes = { createdAt: "2026-11-01T08:00:00.000Z", updatedAt: "2026-11-01T08:00:00.000Z" };
let routineRecords: OwnedRoutineRecord[] = [
  {
    id: "routine-ada",
    ownerId: "agent-ada",
    name: "Morning report",
    instruction: "Report the overnight changes.",
    active: true,
    timezone: "Europe/Warsaw",
    limitPolicy: "wait",
    missedPolicy: "skip",
    runIn: "chat",
    trigger: {
      kind: "schedule",
      id: "trigger-ada",
      routineId: "routine-ada",
      schedule: { kind: "daily", time: "08:00" },
      nextRunAt: "2026-11-08T07:00:00.000Z",
      ...routineRecordTimes,
    },
    ...routineRecordTimes,
  },
  {
    id: "routine-hook",
    ownerId: "agent-ada",
    name: "Deploy watch",
    instruction: "Check each deploy.",
    active: true,
    timezone: "Europe/Warsaw",
    runIn: "chat",
    trigger: {
      kind: "webhook",
      routeId: "route-hook",
      url: "https://hooks.example.test/route-hook",
      eventType: "deploy",
      filters: [],
      ...routineRecordTimes,
    },
    ...routineRecordTimes,
  },
  {
    id: "routine-once",
    ownerId: "agent-ada",
    name: "Launch day check",
    instruction: "Check the launch.",
    active: true,
    timezone: "Europe/Warsaw",
    runIn: "chat",
    trigger: {
      kind: "schedule",
      id: "trigger-once",
      routineId: "routine-once",
      schedule: { kind: "once", date: "2026-12-01", time: "09:00" },
      nextRunAt: "2026-12-01T08:00:00.000Z",
      ...routineRecordTimes,
    },
    ...routineRecordTimes,
  },
];
let channelRoutineRecords: ChannelRoutine[] = [
  {
    id: "channel-routine-daily",
    channelId: "channel-once",
    name: "Daily status",
    instruction: "Post the status.",
    active: true,
    timezone: "Europe/Warsaw",
    trigger: {
      id: "trigger-channel-daily",
      routineId: "channel-routine-daily",
      schedule: { kind: "daily", time: "09:00" },
      nextRunAt: "2026-11-08T08:00:00.000Z",
      ...routineRecordTimes,
    },
    ...routineRecordTimes,
  },
  {
    id: "channel-routine-once",
    channelId: "channel-once",
    name: "Launch post",
    instruction: "Post the launch notes.",
    active: true,
    timezone: "Europe/Warsaw",
    trigger: {
      id: "trigger-channel-once",
      routineId: "channel-routine-once",
      schedule: { kind: "once", date: "2026-12-02", time: "10:00" },
      nextRunAt: "2026-12-02T09:00:00.000Z",
      ...routineRecordTimes,
    },
    ...routineRecordTimes,
  },
];

function agentRoutineOf(routine: OwnedRoutineRecord): Routine {
  if (routine.trigger.kind !== "schedule") throw new RoutineInputError(sourceText("error.backend.routineGone"));
  const { kind: _kind, ...trigger } = routine.trigger;
  const { ownerId, trigger: _record, ...fields } = routine;
  return { ...fields, agentId: ownerId, trigger };
}

function routineChanges(input: UpdateRoutineInput | UpdateChannelRoutineInput) {
  return {
    ...(input.name === undefined ? {} : { name: input.name }),
    ...(input.instruction === undefined ? {} : { instruction: input.instruction }),
    ...(input.active === undefined ? {} : { active: input.active }),
    ...(input.limitPolicy === undefined ? {} : { limitPolicy: input.limitPolicy }),
    ...(input.missedPolicy === undefined ? {} : { missedPolicy: input.missedPolicy }),
  };
}

const fakeRoutineRunPlaces: TeamApiRoutineRunPlaces = {
  list: (owner) => routineRecords.filter((routine) => routine.ownerId === owner.id),
  get: (owner, routineId) =>
    routineRecords.find((routine) => routine.ownerId === owner.id && routine.id === routineId) ?? null,
  save: (owner, routineId, input) => {
    record("saveRoutineRecord", owner, routineId, input);
    const current = routineRecords.find((routine) => routine.id === routineId);
    if (!current) throw new Error("No routine record to save.");
    const saved = { ...current, ...(input.runIn ? { runIn: input.runIn } : {}) };
    routineRecords = routineRecords.map((routine) => (routine.id === routineId ? saved : routine));
    return saved;
  },
};

const notInThisCheck = () => Effect.die(new Error("Not used by this check."));
const fakeEvents: HostEventsApi = {
  getStatus: notInThisCheck,
  listRoutines: notInThisCheck,
  saveRoutine: notInThisCheck,
  deleteRoutine: notInThisCheck,
  testRoutine: notInThisCheck,
  rotateSecret: notInThisCheck,
  setSecret: notInThisCheck,
  sendTestEvent: notInThisCheck,
  listActivity: notInThisCheck,
  listRoutineRuns: notInThisCheck,
};

function pinnedSnapshot(agentId: string, messageIds: string[] = ["message-pinned"]): PinnedMessagesSnapshot {
  return {
    agentId,
    pins: messageIds.map((messageId) => ({
      messageId,
      taskId: "task-1",
      threadTitle: "Release checklist",
      pinnedAt: "2026-11-11T08:00:00.000Z",
      pinnedBy: { kind: "agent", agentId },
      author: "agent",
      sender: null,
      senderAgentId: null,
      createdAt: "2026-11-10T08:00:00.000Z",
      text: "Staging is ready for review.",
    })),
  };
}

const fakeAgents: TeamApiAgents = {
  on: (_event, listener) => {
    agentEventListeners.add(listener);
  },
  off: (_event, listener) => {
    agentEventListeners.delete(listener);
  },
  preferredProvider: () => "claude",
  newAgentProvider: () => "claude",
  getStatus: () => {
    if (agentStatus) return agentStatus;
    throw new Error(`The status backend failed with ${FAKE_SECRET}.`);
  },
  listAgents: () => agents,
  listWaits: (agentId) => {
    record("listWaits", agentId);
    return {
      agentId,
      waits: [
        {
          id: "wait-open",
          agentId,
          note: "Waits for the nightly build.",
          requestMessageId: "message-wait",
          requestText: "r".repeat(AGENT_WAITS_REQUEST_TEXT_LIMIT + 50),
          routineId: null,
          createdAt: "2026-11-05T07:00:00.000Z",
          wokenAt: null,
          wakeDeliveryId: null,
        },
      ],
    };
  },
  cancelWait: (agentId, waitId) => {
    record("cancelWait", agentId, waitId);
    if (waitId !== "wait-open") throw new AgentWaitError(sourceText("error.backend.agentWaitGone"));
  },
  listPinnedMessages: (agentId) => {
    record("listPinnedMessages", agentId);
    return pinnedSnapshot(agentId);
  },
  setMessagePinned: (input, pinner) => {
    record("setMessagePinned", input, pinner);
    if (input.messageId === "message-gone") return Effect.fail(new MessagePinRefused({ reason: "not-found" }));
    if (input.messageId === "message-over-limit") return Effect.fail(new MessagePinRefused({ reason: "limit" }));
    return Effect.succeed(pinnedSnapshot(input.agentId, input.pinned ? [input.messageId] : []));
  },
  listQueue: (agentId) => {
    record("listQueue", agentId);
    return queueSnapshot(agentId);
  },
  listActiveQueues: (agentIds) => {
    record("listActiveQueues", agentIds);
    return agentIds.map(activeQueue);
  },
  acknowledgeFailedTurn: (agentId, turnId) => record("acknowledgeFailedTurn", agentId, turnId),
  cancelQueuedMessage: (agentId, deliveryId) => Effect.sync(() => record("cancelQueuedMessage", agentId, deliveryId)),
  steerQueuedMessage: (input) => {
    record("steerQueuedMessage", input);
    if (input.agentId === "agent-oc")
      return Effect.fail(
        new AgentLifecycleFailed({ operation: "steerQueuedMessage", cause: new SteerUnsupportedError() }),
      );
    return Effect.void;
  },
  updateQueuedMessage: (input, sender) => Effect.sync(() => record("updateQueuedMessage", input, sender)),
  editQueuedMessage: (agentId, input, sender) => {
    record("editQueuedMessage", agentId, input, sender);
    if (input.editId === "edit-rejected") {
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "editQueuedMessage",
          cause: new QueueEditRejectedError("another editor holds this message."),
        }),
      );
    }
    return Effect.succeed(queueSnapshot(agentId));
  },
  reorderQueue: (input) => {
    record("reorderQueue", input);
    if (input.deliveryIds.includes("delivery-stale"))
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "reorderQueue",
          cause: new Error(sourceText("error.backend.queueOrderStale")),
        }),
      );
    return Effect.void;
  },
  interrupt: (agentId, turnId) => Effect.sync(() => record("interrupt", agentId, turnId)),
  prepareImportedAttachments: (paths, data) =>
    Effect.sync(() => {
      record("prepareImportedAttachments", paths, data);
      uploads.push(...data);
      return data.map((item, index) => ({
        id: `draft-${index + 1}`,
        name: item.name,
        size: item.bytes.length,
        kind: "file",
        mimeType: item.mimeType,
        previewKind: "none",
        previewUrl: null,
      }));
    }),
  discardDraftAttachment: (id) => Effect.sync(() => record("discardDraftAttachment", id)),
  resolveSharedFile: (path) =>
    Effect.sync(() => {
      record("resolveSharedFile", path);
    }).pipe(
      Effect.flatMap(() =>
        path === "big.bin"
          ? Effect.succeed({ path: sharedPath, name: "big.bin", size: ATTACHMENT_LIMITS.fileBytes + 1 })
          : resolveSharedFileOnDisk(files, path).pipe(
              Effect.mapError(
                (failure) => new AgentLifecycleFailed({ operation: "resolveSharedFile", cause: failure.cause }),
              ),
            ),
      ),
    ),
  resolveWorkspaceFile: (agentId, path) =>
    path === folderLinkName
      ? resolveWorkspaceFileOnDisk({ id: agentId, workspacePath: files }, path).pipe(
          Effect.mapError(
            (failure) => new AgentLifecycleFailed({ operation: "resolve workspace file", cause: failure.cause }),
          ),
        )
      : Effect.sync(() => {
          record("resolveWorkspaceFile", agentId, path);
          return path === "big.bin"
            ? { path: workspacePath, name: "big.bin", size: ATTACHMENT_LIMITS.fileBytes + 1, insideWorkspace: true }
            : {
                path: workspacePath,
                name: "notes.md",
                size: readFileSync(workspacePath).length,
                insideWorkspace: true,
              };
        }),
  resolveLocalWorkspaceFile: (agentId, path, options) =>
    Effect.sync(() => {
      record("resolveLocalWorkspaceFile", agentId, path, options?.exactPath === true);
      return {
        path: workspacePath,
        name: "notes.md",
        size: readFileSync(workspacePath).length,
        insideWorkspace: false,
      };
    }),
  deleteAgent: (agentId) =>
    deleteFailure === null
      ? Effect.sync(() => record("deleteAgent", agentId))
      : Effect.fail(new AgentLifecycleFailed({ operation: "deleteAgent", cause: new Error(deleteFailure) })),
  getRuntimeSnapshot: () => ({
    agents: [],
    activeTurns: [],
    work: [],
    latestMessages: [],
    attentionComplete: true,
    pendingApprovals: [],
    pendingPrompts: [],
    pendingBrowserTakeovers: [],
    failedTurns: [],
    usageLimits: [
      { agentId: "agent-ada", resetsAt: 1_900_000_000 },
      { agentId: "agent-pi", resetsAt: null },
    ],
    usageLimitedModels: [
      { provider: "claude", model: "claude-sonnet-4-5" },
      { provider: "pi", model: "anthropic/claude-sonnet-4-5" },
    ],
    failedModels: [{ provider: "codex", model: "gpt-5", providerAccountId: "a0123456789abcdef" }],
  }),
  getUsage: () =>
    Effect.succeed({
      limits: [
        { id: "codex", primary: null, secondary: SPENT_WEEK, creditsAvailable: true },
        { id: "claude", primary: null, secondary: SPENT_WEEK },
        { id: "codex", accountId: "a0123456789abcdef", primary: null, secondary: SPENT_WEEK, creditsAvailable: false },
        ...(groupedUsageLimit ? [groupedUsageLimit] : []),
        ...(readFailedUsageLimit ? [readFailedUsageLimit] : []),
      ],
    }),
  getAnalytics: unused("getAnalytics"),
  getHostAnalytics: unused("getHostAnalytics"),
  // One finished run of agent-ada, so the runs route can answer a real page.
  listRuns: (input) => {
    record("listRuns", input);
    return {
      runs: [
        {
          id: "run-1",
          agentId: "agent-ada",
          taskId: null,
          deliveryId: "delivery-1",
          status: "succeeded",
          startedAt: "2026-11-26T12:00:00.000Z",
          completedAt: "2026-11-26T12:00:01.000Z",
          durationMs: 1000,
          summary: "Done.",
          error: null,
        },
      ],
    };
  },
  // One complaint of agent-ada, so the commentary route can answer a real page.
  listCommentary: (input) => {
    record("listCommentary", input);
    return {
      commentary: [
        {
          id: "commentary-1",
          agentId: "agent-ada",
          type: "complaint",
          message: "The queue holds my messages.",
          runId: "run-1",
          createdAt: "2026-11-26T12:00:02.000Z",
        },
      ],
    };
  },
  listModels: () => FAST_MODE_MODELS,
  sidebarChatIds: unused("sidebarChatIds"),
  listConversationReads: unused("listConversationReads"),
  generateProfile: unused("generateProfile"),
  askSideQuestion: (input) => {
    record("askSideQuestion", input);
    if (input.question === "busy?")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "ask side question",
          cause: new Error(sourceText("error.agent.sideQuestionBusy")),
        }),
      );
    return Effect.succeed(`Answer to ${input.question}`);
  },
  saveSkillSuggestion: (input) => {
    record("saveSkillSuggestion", input);
    return Effect.succeed({ saved: input.messageId === "suggestion-1" });
  },
  withdrawFeedback: (input) => {
    record("withdrawFeedback", input);
    return Effect.succeed({ status: input.messageId === "feedback-card-1" ? "withdrawn" : "notYours" });
  },
  saveProfile: unused("saveProfile"),
  createAgent: unused("createAgent"),
  createAgentProfile: (input) => {
    record("createAgentProfile", input);
    return Effect.succeed(
      agent("agent-ceo", input.name, input.provider ?? "claude", input.model ?? "claude-sonnet-4-5"),
    );
  },
  committedAgentDuplication: unused("committedAgentDuplication"),
  duplicateAgent: unused("duplicateAgent"),
  commitAgentDuplication: unused("commitAgentDuplication"),
  updateAgent: (input, _initiatingAgentId, queueWhileBusy) =>
    Effect.sync(() => {
      const runtime = !input.leaveUsageLimit && (input.provider ?? input.model ?? input.reasoningEffort) !== undefined;
      if (runtime) record("updateAgentRuntime", input, queueWhileBusy);
      else
        record(
          input.leaveUsageLimit
            ? "updateAgentModel"
            : input.chatColor === undefined
              ? "updateAgentColor"
              : "updateAgentChatColor",
          input,
        );
      const target = agents.find((item) => item.id === input.agentId);
      if (!target) throw new Error("Agent not found.");
      if (runtime && input.provider && input.model && input.reasoningEffort)
        target.pendingRuntime = {
          provider: input.provider,
          model: input.model,
          reasoningEffort: input.reasoningEffort,
          ...(input.providerAccountId ? { providerAccountId: input.providerAccountId } : {}),
        };
      if (input.avatarColor === null) delete target.avatarColor;
      else if (input.avatarColor !== undefined) target.avatarColor = input.avatarColor;
      if (input.chatColor === null) delete target.chatColor;
      else if (input.chatColor !== undefined) target.chatColor = input.chatColor;
      // As the agent store: `null` removes the placement, `undefined` leaves it alone (R1e).
      if (input.companyId === null) delete target.companyId;
      else if (input.companyId !== undefined) target.companyId = input.companyId;
      if (input.divisionId === null) delete target.divisionId;
      else if (input.divisionId !== undefined) target.divisionId = input.divisionId;
      if (input.teamId === null) delete target.teamId;
      else if (input.teamId !== undefined) target.teamId = input.teamId;
      if (input.reportsToAgentId === null) delete target.reportsToAgentId;
      else if (input.reportsToAgentId !== undefined) target.reportsToAgentId = input.reportsToAgentId;
      if (input.chatColor !== undefined)
        for (const listener of agentEventListeners) listener({ type: "agents-changed", agents });
      return target;
    }),
  getMemorySelection: unused("getMemorySelection"),
  setMemoryInclusion: unused("setMemoryInclusion"),
  listMemories: unused("listMemories"),
  createMemory: unused("createMemory"),
  updateMemory: unused("updateMemory"),
  deleteMemory: unused("deleteMemory"),
  clearMemories: unused("clearMemories"),
  listRoutines: (agentId) =>
    routineRecords
      .filter((routine) => routine.ownerId === agentId && routine.trigger.kind === "schedule")
      .map(agentRoutineOf),
  createRoutine: (input) => {
    record("createRoutine", input);
    const { agentId, schedule, limitPolicy, missedPolicy, runIn, ...fields } = input;
    const id = `routine-new-${routineRecords.length + 1}`;
    const created: OwnedRoutineRecord = {
      id,
      ownerId: agentId,
      ...fields,
      limitPolicy: limitPolicy ?? "wait",
      missedPolicy: missedPolicy ?? "skip",
      runIn: runIn ?? "chat",
      trigger: {
        kind: "schedule",
        id: `trigger-${id}`,
        routineId: id,
        schedule,
        nextRunAt: "2026-12-05T09:00:00.000Z",
        ...routineRecordTimes,
      },
      ...routineRecordTimes,
    };
    routineRecords = [...routineRecords, created];
    return agentRoutineOf(created);
  },
  updateRoutine: (input, options) => {
    record("updateRoutine", input, options);
    const current = routineRecords.find(
      (routine) => routine.ownerId === input.agentId && routine.id === input.routineId,
    );
    if (current?.trigger.kind !== "schedule") throw new RoutineInputError(sourceText("error.backend.routineGone"));
    const saved: OwnedRoutineRecord = {
      ...current,
      ...routineChanges(input),
      ...(input.runIn ? { runIn: input.runIn } : {}),
      trigger: input.schedule ? { ...current.trigger, schedule: input.schedule } : current.trigger,
    };
    routineRecords = routineRecords.map((routine) => (routine.id === input.routineId ? saved : routine));
    return agentRoutineOf(saved);
  },
  deleteRoutine: unused("deleteRoutine"),
  testRoutine: unused("testRoutine"),
  listRoutineRuns: unused("listRoutineRuns"),
  listChannelMemories: unused("listChannelMemories"),
  createChannelMemory: unused("createChannelMemory"),
  updateChannelMemory: unused("updateChannelMemory"),
  deleteChannelMemory: unused("deleteChannelMemory"),
  clearChannelMemories: unused("clearChannelMemories"),
  listChannelRoutines: (channelId) => channelRoutineRecords.filter((routine) => routine.channelId === channelId),
  createChannelRoutine: (input) => {
    record("createChannelRoutine", input);
    const { channelId, schedule, limitPolicy, missedPolicy, ...fields } = input;
    const id = `channel-routine-new-${channelRoutineRecords.length + 1}`;
    const created: ChannelRoutine = {
      id,
      channelId,
      ...fields,
      limitPolicy: limitPolicy ?? "wait",
      missedPolicy: missedPolicy ?? "skip",
      trigger: {
        id: `trigger-${id}`,
        routineId: id,
        schedule,
        nextRunAt: "2026-12-06T09:00:00.000Z",
        ...routineRecordTimes,
      },
      ...routineRecordTimes,
    };
    channelRoutineRecords = [...channelRoutineRecords, created];
    return created;
  },
  updateChannelRoutine: (input) => {
    record("updateChannelRoutine", input);
    const current = channelRoutineRecords.find(
      (routine) => routine.channelId === input.channelId && routine.id === input.routineId,
    );
    if (!current) throw new RoutineInputError(sourceText("error.backend.routineGone"));
    const saved: ChannelRoutine = {
      ...current,
      ...routineChanges(input),
      trigger: input.schedule ? { ...current.trigger, schedule: input.schedule } : current.trigger,
    };
    channelRoutineRecords = channelRoutineRecords.map((routine) => (routine.id === input.routineId ? saved : routine));
    return saved;
  },
  deleteChannelRoutine: unused("deleteChannelRoutine"),
  testChannelRoutine: unused("testChannelRoutine"),
  listChannelRoutineRuns: unused("listChannelRoutineRuns"),
  setAvatar: unused("setAvatar"),
  resolveAvatar: unused("resolveAvatar"),
  readConversation: unused("readConversation"),
  readConversationFor: (agentId) =>
    Effect.succeed({
      agentId,
      threadId: `thread-${agentId}`,
      activeTurnId: null,
      revision: 1,
      messages: [
        {
          id: "run-answer",
          author: "assistant",
          text: "Reply",
          createdAt: "2026-11-05T08:00:00.000Z",
          status: "completed",
        },
        {
          id: "quiet-report",
          author: "assistant",
          text: "Inbox rundown",
          createdAt: "2026-11-05T08:01:00.000Z",
          status: "completed",
          itemType: ROUTINE_QUIET_ANSWER_ITEM_TYPE,
        },
      ],
      readState: { unreadCount: 0, firstUnreadMessageId: null, throughMessageId: "quiet-report" },
    }),
  readConversationPageFor: (agentId, memberId, anchor, limit, options) => {
    record("readConversationPageFor", agentId, memberId, anchor, limit, options);
    const shown = anchor?.type === "around" && anchor.messageId !== "message-gone";
    return Effect.succeed({
      agentId,
      threadId: `thread-${agentId}`,
      activeTurnId: null,
      revision: 1,
      messages:
        shown && anchor?.type === "around"
          ? [
              {
                id: anchor.messageId,
                author: "assistant",
                text: "Reply",
                createdAt: "2026-11-05T08:00:00.000Z",
                status: "completed",
                ...(anchor.messageId === "skill-question"
                  ? { itemType: "skill-suggestion:create", skillSuggestion: { name: "Weekly report" } }
                  : {}),
                ...(anchor.messageId === "detail-question"
                  ? {
                      questionPrompt: {
                        requestId: "request-detail",
                        questions: [
                          {
                            id: "install",
                            header: "Install",
                            question: "Did the install work?",
                            detail: PROMPT_DETAIL_E2E_TEXT,
                            isSecret: false,
                            options: null,
                          },
                        ],
                        resolution: null,
                      },
                    }
                  : {}),
              },
            ]
          : [],
      references: {},
      pageInfo: { hasOlder: false, olderCursor: null },
    });
  },
  searchConversationMessages: (query, agentId, cursor, limit, includeSideThreads) => {
    record("searchConversationMessages", query, agentId, cursor, limit, includeSideThreads ?? false);
    const hit = (id: string): ConversationMessage => ({
      id,
      author: "assistant",
      text: `Found ${query}`,
      createdAt: "2026-11-05T08:00:00.000Z",
      status: "completed",
    });
    const results = [
      { agentId: "agent-ada", message: hit("hit-chat") },
      { agentId: "agent-ada", message: hit("hit-thread"), taskId: "task-1" },
      { agentId: "agent-pi", message: hit("hit-pi") },
    ].filter((result) => (includeSideThreads || !result.taskId) && (!agentId || result.agentId === agentId));
    return { results, total: results.length, nextCursor: null };
  },
  searchConversationFiles: unused("searchConversationFiles"),
  markConversationRead: unused("markConversationRead"),
  markConversationUnread: (agentId, memberId, fromMessageId, options) => {
    record("markConversationUnread", agentId, memberId, fromMessageId, options);
    return Effect.succeed({
      unreadCount: 2,
      firstUnreadMessageId: fromMessageId ?? null,
      throughMessageId: fromMessageId ? `before-${fromMessageId}` : null,
    });
  },
  listWorkspaceDirectory: unused("listWorkspaceDirectory"),
  sendMessage: unused("sendMessage"),
  setMessageReaction: (input, sender) =>
    Effect.sync(() => {
      record("setMessageReaction", input, sender);
      return undefined;
    }),
  deleteConversationMessage: (input, access) => {
    record("deleteConversationMessage", input, access);
    if (input.messageId === "message-gone") return Effect.fail(new MessageDeleteRefused({ reason: "not-found" }));
    if (input.messageId === "message-busy") return Effect.fail(new MessageDeleteRefused({ reason: "busy" }));
    if (!access.deleteAny && input.messageId !== `message-of-${access.memberId}`)
      return Effect.fail(new MessageDeleteRefused({ reason: "forbidden" }));
    return Effect.void;
  },
  clearAgentContext: unused("clearAgentContext"),
  deleteAgentHistory: (agentId) => {
    record("deleteAgentHistory", agentId);
    if (agentId === "agent-oc")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "delete agent history",
          cause: new ContextResetBusyError(sourceText("error.agent.waitBeforeDeleteHistory")),
        }),
      );
    return Effect.succeed(undefined);
  },
  clearChannelContext: unused("clearChannelContext"),
  compactChannelContext: unused("compactChannelContext"),
  deleteChannelHistory: unused("deleteChannelHistory"),
  compactAgentContext: (agentId) => Effect.sync(() => record("compactAgentContext", agentId)),
  compactTaskContext: (input) => {
    record("compactTaskContext", input);
    if (input.taskId === "task-busy")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "compact task context",
          cause: new ContextCompactRefusedError(sourceText("error.agent.waitBeforeCompactContext")),
        }),
      );
    return Effect.void;
  },
  agentIdForRequest: (requestId) => (requestId === 7 ? "agent-ada" : undefined),
  pendingApproval: (requestId) => {
    record("pendingApproval", requestId);
    if (requestId === 7)
      return {
        requestId: 7,
        agentId: "agent-ada",
        threadId: "thread-ada",
        turnId: "turn-ada",
        kind: "permissions",
        command: `Long report\n\n${"r".repeat(5_000)}`,
        cwd: null,
        reason: sourceText("status.agent.reportProblem"),
        grantRoot: null,
        permissions: null,
      };
    return undefined;
  },
  pendingCreditsHold: (agentId, requestId, canEnable, owner) => {
    record("pendingCreditsHold", agentId, requestId, canEnable);
    return agentId === "agent-ada" && requestId === 10
      ? {
          reason: "agentsOff",
          images: 2,
          videos: 1,
          cost: 160,
          balance: null,
          canEnable,
          ...(owner ? { own: 300 } : {}),
        }
      : undefined;
  },
  respondToPrompt: (input, responder) => Effect.sync(() => record("respondToPrompt", input, responder)),
  respondToApproval: (input, responder) => {
    record("respondToApproval", input, responder);
    const refuse = (cause: Error) => Effect.fail(new AgentLifecycleFailed({ operation: "respondToApproval", cause }));
    if (input.requestId !== 7)
      return refuse(new InactiveAttentionRequest(sourceText("error.backend.approvalInactive")));
    if (responder && !responder.owner)
      return refuse(new ForbiddenAttentionAnswer(sourceText("error.backend.approvalOwnerOnly")));
    if (input.decision === "accept" && !responder?.phone)
      return refuse(new ForbiddenAttentionAnswer(sourceText("error.backend.feedbackNeedsPhone")));
    return Effect.void;
  },
  respondToBrowserSecret: (input) => Effect.sync(() => record("respondToBrowserSecret", input)),
  respondToBrowserTakeover: unused("respondToBrowserTakeover"),
};

let longThreadQueue = false;
const queuedTaskHold: AgentTaskHold | null = null;
const fakeAgentTasks: TeamApiAgentTasks = {
  listAgents: () => agents,
  listTasks: (agentId) => {
    record("listTasks", agentId);
    const task = (id: string, queue: QueueDelivery[]): AgentTask => ({
      id,
      agentId,
      threadId: `thread-${id}`,
      origin: "user",
      title: id,
      state: queue.length > 0 ? "queued" : "idle",
      outcome: null,
      hold: queue.length > 0 ? queuedTaskHold : null,
      activeTurnId: null,
      progress: null,
      error: null,
      queuedMessages: queue.map((delivery) => ({
        deliveryId: delivery.id,
        text: delivery.text,
        createdAt: delivery.createdAt,
      })),
      queue,
      createdAt: "2026-11-05T07:00:00.000Z",
      updatedAt: "2026-11-05T07:00:00.000Z",
      closedAt: null,
    });
    const waiting: QueueDelivery = {
      id: "delivery-thread",
      messageId: "message-thread",
      recipientAgentId: agentId,
      sender: { kind: "user" },
      text: "queued in a thread",
      replyToMessageId: null,
      status: "queued",
      position: 1,
      turnId: null,
      error: null,
      createdAt: new Date(0).toISOString(),
      attachments: [
        {
          id: "attachment-thread",
          name: "notes.txt",
          size: 12,
          kind: "file",
          mimeType: "text/plain",
          previewKind: "text",
          previewUrl: "openbot-attachment://attachment-thread",
        },
      ],
    };
    const queue = longThreadQueue
      ? Array.from({ length: 20 }, (_, index) => ({
          ...waiting,
          id: `delivery-long-${index}`,
          text: "x".repeat(100_000),
          position: index + 1,
        }))
      : [waiting];
    const asking: AgentTask = {
      ...task("task-idle", []),
      awaitedReplies: [{ messageId: "message-asked", recipientAgentId: "agent-grace", status: "running" }],
    };
    return { agentId, tasks: [task("task-queued", queue), asking], limit: 10 };
  },
  readTask: (agentId, taskId) => {
    record("readTask", [agentId, taskId]);
    return {
      agentId,
      threadId: "thread-multi-select",
      activeTurnId: null,
      revision: 1,
      messages: [
        {
          id: "task-multi-select-question",
          turnId: "turn-multi-select",
          author: "assistant",
          text: "",
          createdAt: "2026-12-03T08:00:00.000Z",
          status: "completed",
          questionPrompt: {
            requestId: "request-task-multi-select",
            questions: [
              {
                id: "pick",
                header: "Pick",
                question: "Which reports?",
                isSecret: false,
                options: ["Sales", "Costs", "Stock", "Staff"].map((label) => ({ label, description: "" })),
                multiSelect: true,
              },
            ],
            resolution: null,
          },
        },
      ],
    };
  },
  readTaskPage: (input) => {
    record("readTaskPage", input);
    return {
      conversation: {
        agentId: input.agentId,
        threadId: `thread-${input.taskId}`,
        activeTurnId: null,
        revision: 3,
        messages:
          input.beforeMessageId === "message-7"
            ? [
                {
                  id: "message-older",
                  author: "assistant",
                  text: "Older reply",
                  createdAt: "2026-11-05T07:00:00.000Z",
                  status: "completed",
                },
              ]
            : [],
      },
      hasOlder: false,
    };
  },
  readTaskAround: (input) => {
    record("readTaskAround", input);
    const held = input.messageId === "message-old";
    return {
      conversation: {
        agentId: input.agentId,
        threadId: `thread-${input.taskId}`,
        activeTurnId: null,
        revision: 3,
        messages: held
          ? [
              {
                id: "message-old",
                author: "user",
                text: "Old pinned question",
                createdAt: "2026-10-01T07:00:00.000Z",
                status: "completed",
              },
            ]
          : [],
      },
      hasOlder: held,
      hasNewer: held,
    };
  },
  startTask: (input, sender) => {
    if (input.text !== THREAD_LIMIT_START_TEXT) return unused("startTask")();
    record("startTask", input, sender);
    return Effect.fail(new AgentLifecycleFailed({ operation: "start task", cause: new AgentThreadLimitError() }));
  },
  runQueuedMessageAsTask: (input) => {
    record("runQueuedMessageAsTask", input);
    if (input.deliveryId === "delivery-full")
      return Effect.fail(new AgentLifecycleFailed({ operation: "create task", cause: new AgentThreadLimitError() }));
    if (input.deliveryId !== "delivery-1")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "find queued message",
          cause: new Error(sourceText("error.backend.queuedMessageUnavailable")),
        }),
      );
    return Effect.succeed({
      id: "task-from-queue",
      agentId: input.agentId,
      threadId: "thread-task-from-queue",
      origin: "user",
      title: "queued text",
      state: "queued",
      outcome: null,
      hold: null,
      activeTurnId: null,
      progress: null,
      error: null,
      queuedMessages: [{ deliveryId: input.deliveryId, text: "queued text", createdAt: "2026-11-05T07:00:00.000Z" }],
      createdAt: "2026-11-05T07:00:00.000Z",
      updatedAt: "2026-11-05T07:00:00.000Z",
      closedAt: null,
    });
  },
  sendMessage: (input, sender) =>
    Effect.sync(() => {
      record("sendTaskMessage", input, sender);
      return {
        messageId: "message-reply",
        deliveries: [{ id: "delivery-reply", recipientAgentId: input.agentId, status: "queued" as const, position: 1 }],
      };
    }),
  stopTask: unused("stopTask"),
  closeTask: unused("closeTask"),
  reopenTask: (input) => {
    if (input.taskId !== "task-archived") return unused("reopenTask")();
    record("reopenTask", input);
    throw new AgentThreadLimitError();
  },
  renameTask: unused("renameTask"),
  deleteTask: (input) => Effect.sync(() => record("deleteTask", input)),
  listTaskReads: (agentId, memberId) => {
    record("listTaskReads", agentId, memberId);
    const unread = agentId === "agent-oc" ? 0 : 3;
    return [
      { taskId: `${agentId}-task-read`, unreadCount: 0, firstUnreadMessageId: null, throughMessageId: "message-1" },
      {
        taskId: `${agentId}-task-unread`,
        unreadCount: unread,
        firstUnreadMessageId: unread > 0 ? "message-2" : null,
        throughMessageId: "message-1",
      },
    ];
  },
  markTaskRead: unused("markTaskRead"),
  branchTask: unused("branchTask"),
};

const mailbox: TeamApiMailbox = {
  resolveAttachment: (id) =>
    Effect.succeed(
      id === "att-1"
        ? { path: attachmentPath, mimeType: "text/plain", name: "report one.txt" }
        : id === "att-picture"
          ? { path: pictureAttachmentPath, mimeType: "image/png", name: "picture.png" }
          : id === "att-large-webp"
            ? { path: pictureAttachmentPath, mimeType: "image/webp", name: "large.webp" }
            : null,
    ),
};

const TEACH_STEPS: ReturnType<TeamApiBrowser["stopTeach"]> = [
  { kind: "page", host: "shop.example", path: "/orders", title: "Orders" },
  { kind: "click", host: "shop.example", path: "/orders", role: "button", name: "Export" },
];

const releasedHolders: Parameters<TeamApiBrowser["releaseUserControlHeldBy"]>[0][] = [];
const releasedSession = (sessionId: string | undefined) =>
  releasedHolders.some((holder) => holder.kind === "session" && holder.sessionId === sessionId);

let browserTabs: ReturnType<TeamApiBrowser["listTabs"]> = [];

const browser: TeamApiBrowser = {
  listTabs: () => browserTabs,
  getControlState: unused("getControlState"),
  open: unused("open"),
  activate: unused("activate"),
  navigate: unused("navigate"),
  reload: unused("reload"),
  stop: unused("stop"),
  takeUserControl: unused("takeUserControl"),
  releaseUserControl: unused("releaseUserControl"),
  startTeach: (tabId, holder) => {
    record("startTeach", tabId, holder.kind, holder.kind === "member" && holder.sessionId.length > 0);
    return Effect.void;
  },
  stopTeach: (tabId, holder, save) => {
    record("stopTeach", tabId, holder, save);
    return save ? TEACH_STEPS : [];
  },
  releaseUserControlHeldBy: (holder) => {
    releasedHolders.push(holder);
  },
  close: unused("close"),
  capturePreview: unused("capturePreview"),
  setVisible: unused("setVisible"),
  getDisplayState: () => ({ tabs: browserTabs, activeTabId: null }),
  loadUrl: unused("loadUrl"),
  isPrivate: (tabId) => tabId === "tab-private",
  startView: unused("startView"),
  dispatchViewInput: unused("dispatchViewInput"),
  copyViewSelection: unused("copyViewSelection"),
  importSignIn: (tabId, cookies, storage = null) => {
    record("importSignIn", tabId, cookies.length, storage?.origin ?? null, storage?.entries.length ?? 0);
    return Effect.succeed({ cookies: cookies.length, storage: storage?.entries.length ?? 0 });
  },
};

const accountUsers: Record<string, CentralAuthUser> = {
  "ticket-bob": { id: "account-bob", email: "bob@example.com", name: "Bob", avatarUrl: null },
  "ticket-stranger": { id: "account-stranger", email: "stranger@example.com", name: null, avatarUrl: null },
};
const redeemedServerIds: string[] = [];

const BW_ITEM_ID = "12345678-1234-1234-1234-123456789abc";
const BW_CLIENT_ID = "user.e2e-client";
const BW_CLIENT_SECRET = ["bw", "e2e", "client", "secret"].join("-");
const BW_MASTER_PASSWORD = ["bw", "e2e", "master", "password"].join("-");
const BW_SESSION_KEY = ["bw", "e2e", "session"].join("-");
const BW_LOGIN_PASSWORD = ["bw", "e2e", "login", "password"].join("-");
const BW_SECRETS = [BW_CLIENT_SECRET, BW_MASTER_PASSWORD, BW_SESSION_KEY, BW_LOGIN_PASSWORD];
const bitwardenData = join(root, "bitwarden-host");
const bitwardenFile = join(root, "openbot-bitwarden-connector-v1.json");
const bitwardenCalls: { args: string[]; env: Record<string, string> }[] = [];
let bitwardenUnlockGate: { started: () => void; released: Promise<void> } | null = null;
let bitwardenServerRefusesBackfill = false;
interface BitwardenCliState {
  server: string | null;
  signedIn: boolean;
  backfillPaused?: boolean;
}
function bitwardenCliState(): BitwardenCliState {
  const path = join(bitwardenData, "data.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { server: null, signedIn: false };
}
function saveBitwardenCliState(change: Partial<BitwardenCliState>): void {
  mkdirSync(bitwardenData, { recursive: true });
  writeFileSync(join(bitwardenData, "data.json"), JSON.stringify({ ...bitwardenCliState(), ...change }));
}
const fakeBitwardenCli: BitwardenCliRunner = async (_executable, args, env) => {
  bitwardenCalls.push({ args, env: { ...env } });
  if (env.BITWARDENCLI_APPDATA_DIR !== bitwardenData) throw new Error("bw ran outside the host data folder.");
  const [command, target] = args;
  const state = bitwardenCliState();
  if (command === "status")
    return JSON.stringify({ status: state.signedIn ? "locked" : "unauthenticated", serverUrl: state.server });
  if (command === "logout") {
    saveBitwardenCliState({ signedIn: false });
    return "";
  }
  if (command === "config") {
    if (state.signedIn) throw new Error("Logout required before server config update.");
    saveBitwardenCliState({ server: args[2] ?? null });
    return "Saved setting `config`.";
  }
  if (command === "login") {
    if (env.BW_CLIENTID !== BW_CLIENT_ID || env.BW_CLIENTSECRET !== BW_CLIENT_SECRET) throw new Error("bad key");
    saveBitwardenCliState({ signedIn: true });
    return "You are logged in!";
  }
  if (command === "unlock") {
    if (bitwardenUnlockGate) {
      bitwardenUnlockGate.started();
      await bitwardenUnlockGate.released;
    }
    if (!state.signedIn || env.BW_PASSWORD !== BW_MASTER_PASSWORD) throw new Error("bad password");
    if (bitwardenServerRefusesBackfill && !state.backfillPaused) {
      saveBitwardenCliState({ backfillPaused: true });
      throw new BitwardenKeyIdBackfillError("KeyIdBackfillError");
    }
    return `${BW_SESSION_KEY}\n`;
  }
  if (env.BW_SESSION !== BW_SESSION_KEY) throw new Error("locked");
  const item = {
    id: BW_ITEM_ID,
    name: "Example",
    type: 1,
    folderId: "shared",
    login: { username: "ada", password: BW_LOGIN_PASSWORD, uris: [{ uri: "https://example.com/login", match: null }] },
  };
  if (command === "sync") return "Syncing complete.";
  if (command === "list" && target === "folders") return JSON.stringify([{ id: "shared", name: "Shared with BINDER" }]);
  if (command === "list" && target === "items") return JSON.stringify([item]);
  if (command === "get" && target === "item") return JSON.stringify(item);
  throw new Error(`Unexpected bw call: ${command}`);
};
const fakeCipher = {
  encrypt: (value: string) => Buffer.from(Buffer.from(value, "utf8").toString("hex"), "utf8"),
  decrypt: (value: Buffer) => Buffer.from(value.toString("utf8"), "hex").toString("utf8"),
};
const createBitwardenHost = () =>
  new BitwardenConnectorService({
    runCli: fakeBitwardenCli,
    findCli: async () => "/fixture/bw",
    host: {
      store: new BitwardenConnectorStore(bitwardenFile, fakeCipher),
      dataDirectory: bitwardenData,
      installCli: null,
    },
  });
const bitwardenConnector = createBitwardenHost();
const PROTON_PASS_KEY = "pst_e2eAccessKeyThatNoAnswerCarries::e2eEncryptionKey";
const PROTON_PASS_SIGN_IN = "https://account.proton.me/authorize?code=e2e";
let protonPassStatus = disconnectedPasswordManager("protonpass", ["browser", "key"]);
const protonPassListeners = new Set<(status: PasswordManagerStatus) => void>();
function setProtonPass(change: Partial<PasswordManagerStatus>): PasswordManagerStatus {
  protonPassStatus = { ...protonPassStatus, ...change };
  for (const listener of protonPassListeners) listener(protonPassStatus);
  return protonPassStatus;
}
const protonPassDriver: PasswordManagerDriver = {
  id: "protonpass",
  prefix: "proton:",
  brand: "Proton Pass",
  signInHosts: ["account.proton.me"],
  vault: {
    connected: () => protonPassStatus.state === "connected",
    loginsFor: () => Effect.succeed(null),
    secretFor: () => Effect.succeed(null),
  },
  status: () => protonPassStatus,
  connect: (method: PasswordManagerConnectMethod) =>
    Effect.sync(() => {
      record("protonpass.connect", method.kind, method.kind === "key" && method.key === PROTON_PASS_KEY);
      return method.kind === "key"
        ? setProtonPass({
            state: "connected",
            step: null,
            signInUrl: null,
            vaultNames: ["Shared with BINDER"],
            loginCount: 0,
          })
        : setProtonPass({ state: "signing-in", step: "browser", signInUrl: PROTON_PASS_SIGN_IN });
    }),
  cancel: () =>
    Effect.sync(() => {
      record("protonpass.cancel");
      return protonPassStatus.state === "signing-in"
        ? setProtonPass(disconnectedPasswordManager("protonpass", ["browser", "key"]))
        : protonPassStatus;
    }),
  disconnect: () =>
    Effect.sync(() => {
      record("protonpass.disconnect");
      return setProtonPass(disconnectedPasswordManager("protonpass", ["browser", "key"]));
    }),
  onChanged: (listener) => {
    protonPassListeners.add(listener);
    return () => protonPassListeners.delete(listener);
  },
};
const passwordManagers = new PasswordManagersService([protonPassDriver]);
const WHATSAPP_NUMBER = "48600100200";
const whatsappAccount: WhatsAppAccount = {
  workspaceId: WHATSAPP_NUMBER,
  ownNumber: true,
  workingMessage: true,
  statusReactions: true,
  allowedSenders: [],
  pendingRequests: [{ code: "K7Q2ZP", senderId: "48600100400", name: "Ola", expiresAt: "2026-11-03T21:00:00.000Z" }],
};
let whatsappLinkError: WhatsAppLinkState["error"] = null;
const whatsappMessaging: TeamApiConnectors["messaging"] = {
  slackOverview: unused("slackOverview"),
  discordOverview: unused("discordOverview"),
  telegramOverview: unused("telegramOverview"),
  connectSlackWorkspace: unused("connectSlackWorkspace"),
  connectDiscordGuild: unused("connectDiscordGuild"),
  connectTelegramChat: unused("connectTelegramChat"),
  completeSlackWorkspace: unused("completeSlackWorkspace"),
  completeDiscordGuild: unused("completeDiscordGuild"),
  disconnectSlackWorkspace: unused("disconnectSlackWorkspace"),
  disconnectDiscordGuild: unused("disconnectDiscordGuild"),
  disconnectTelegramChat: unused("disconnectTelegramChat"),
  addOrchestrator: unused("addOrchestrator"),
  addTelegramOrchestrator: unused("addTelegramOrchestrator"),
  discordAccess: unused("discordAccess"),
  listDiscordRoles: unused("listDiscordRoles"),
  setDiscordAccess: unused("setDiscordAccess"),
  reconnect: (platform, workspaceId, opensPage) =>
    Effect.sync(() => {
      record("whatsapp.reconnect", platform, workspaceId, opensPage);
      return null;
    }),
  setEnabled: (platform, workspaceId, enabled) =>
    Effect.sync(() => record("whatsapp.setEnabled", platform, workspaceId, enabled)),
  whatsappOverview: () => {
    record("whatsapp.overview");
    return {
      connections: [
        {
          workspaceId: WHATSAPP_NUMBER,
          platform: "whatsapp",
          enabled: true,
          state: "connected",
          workspaceName: "+48 600 100 200",
          botUserId: `${WHATSAPP_NUMBER}:3@s.whatsapp.net`,
          missingScopes: [],
          retryAt: null,
          credentials: "saved",
          orchestratorAgentId: null,
        },
      ],
      accounts: [structuredClone(whatsappAccount)],
    };
  },
  whatsappLinkState: () => {
    record("whatsapp.linkState");
    return {
      status: whatsappLinkError ? "failed" : "waiting",
      qr: whatsappLinkError ? null : "2@e2e-qr-ref,e2e-noise-key,e2e-identity-key,e2e-adv-secret",
      code: null,
      workspaceId: null,
      error: whatsappLinkError,
    };
  },
  startWhatsAppLink: (input) =>
    Effect.sync(() => {
      record("whatsapp.startLink", input);
      return {
        status: "waiting",
        qr: input.method === "qr" ? "2@e2e-qr-ref,e2e-noise-key,e2e-identity-key,e2e-adv-secret" : null,
        code: input.method === "code" ? "E2EPAIR1" : null,
        workspaceId: null,
        error: null,
      };
    }),
  cancelWhatsAppLink: () => Effect.sync(() => record("whatsapp.cancelLink")),
  disconnectWhatsAppNumber: (workspaceId) => Effect.sync(() => record("whatsapp.disconnect", workspaceId)),
  addWhatsAppOrchestrator: (input) =>
    Effect.sync(() => {
      record("whatsapp.addOrchestrator", input);
      return { agentId: "agent-whatsapp-orchestrator", sectionId: "section-integrations" };
    }),
  listWhatsAppGroups: (workspaceId) =>
    Effect.sync(() => {
      record("whatsapp.groups", workspaceId);
      return { groups: [{ id: "120363000000000001@g.us", name: "Family" }] };
    }),
  addWhatsAppSender: (workspaceId, sender) =>
    Effect.sync(() => {
      record("whatsapp.addSender", workspaceId, sender);
      whatsappAccount.allowedSenders.push(sender);
    }),
  removeWhatsAppSender: (workspaceId, senderId) =>
    Effect.sync(() => {
      record("whatsapp.removeSender", workspaceId, senderId);
      whatsappAccount.allowedSenders = whatsappAccount.allowedSenders.filter((sender) => sender.id !== senderId);
    }),
  answerWhatsAppRequest: (workspaceId, code, approve) =>
    Effect.sync(() => record("whatsapp.answerRequest", workspaceId, code, approve)),
  setWhatsAppOwnNumber: (workspaceId, ownNumber) =>
    Effect.sync(() => {
      record("whatsapp.setOwnNumber", workspaceId, ownNumber);
      whatsappAccount.ownNumber = ownNumber;
    }),
  setWhatsAppWorkingMessage: (workspaceId, workingMessage) =>
    Effect.sync(() => {
      record("whatsapp.setWorkingMessage", workspaceId, workingMessage);
      whatsappAccount.workingMessage = workingMessage;
    }),
  setWhatsAppStatusReactions: (workspaceId, statusReactions) =>
    Effect.sync(() => {
      record("whatsapp.setStatusReactions", workspaceId, statusReactions);
      whatsappAccount.statusReactions = statusReactions;
    }),
};
const connectors: TeamApiConnectors = {
  github: {
    status: unused("github.status"),
    pages: unused("github.pages"),
    connect: unused("github.connect"),
    cancel: unused("github.cancel"),
    disconnect: unused("github.disconnect"),
    repositories: unused("github.repositories"),
  },
  messaging: whatsappMessaging,
};
const vaultFile = join(root, "openbot-vault-v1.json");
const vault = new VaultService({ store: new VaultStore(vaultFile, fakeCipher), canPersist: () => true });

// The NEAR wallet fake was removed in the 0.88 rebase; the wallet is not in the merged Team API.
await Effect.runPromise(vault.load());
const providerCredentials = new ProviderCredentialStore(join(root, "provider-credentials.json"), fakeCipher);
await Effect.runPromise(providerCredentials.load());
const providerEnvironment = providerEnvironmentControl(
  createProviderEnvironmentPreferenceStore(join(root, "provider-environment.json")),
  providerCredentials,
  (provider) => Effect.sync(() => record("providerEnvironmentChanged", provider)),
);
const VAULT_PASSWORD = "e2e-vault-password-7f3c";
const VAULT_API_KEY = "e2e-vault-api-key-91d2";
const VAULT_TWO_STEP_KEY = "e2ev ault twos tepk ey23";
const VAULT_TWO_STEP_SECRET = "E2EVAULTTWOSTEPKEY23";
function bitwardenSettled(connector: BitwardenConnectorService): Promise<BitwardenConnectorStatus> {
  return new Promise((resolveStatus) => {
    let started = false;
    const stop = connector.onChanged((status) => {
      if (status.connecting) started = true;
      if (!started || status.connecting) return;
      stop();
      resolveStatus(status);
    });
  });
}

const store = new TeamStore(join(root, "team.json"));
const machineMetrics = {
  diskUsedBytes: 61 * 1024 ** 3,
  diskFreeBytes: 3 * 1024 ** 3,
  diskTotalBytes: 64 * 1024 ** 3,
  memoryAvailableBytes: 2 * 1024 ** 3,
  memoryTotalBytes: 16 * 1024 ** 3,
  cpuPercent: 37,
  cpuMillicores: 1500,
  checkedAt: "2026-10-27T12:00:00.000Z",
};
const machineAlertStore = new MachineAlertPreferenceStore(join(root, "machine-alerts.json"));
const voiceTranscription: TeamApiVoiceTranscription = {
  transcribe: (audio) => {
    record("transcribe", audio.byteLength);
    if (audio.byteLength === 44)
      return Effect.fail(new VoiceOperationError({ cause: new Error("The voice model is still preparing.") }));
    if (audio.byteLength === 46)
      return Effect.fail(
        new VoiceOperationError({ cause: new Error("Voice transcription is not set up on this host.") }),
      );
    return Effect.succeed({ text: `heard ${audio.byteLength - 44} bytes` });
  },
};

class ObservedClientBrowserHub extends ClientBrowserHub {
  readonly #sessionMembers = new Map<string, string>();
  readonly #lostWaiters = new Set<(memberId: string | undefined) => void>();

  override setPresence(
    memberId: string,
    sessionId: string,
    presence: Parameters<ClientBrowserHub["setPresence"]>[2],
  ): void {
    super.setPresence(memberId, sessionId, presence);
    this.#sessionMembers.set(sessionId, memberId);
  }

  override connectionLost(sessionId: string): void {
    super.connectionLost(sessionId);
    const memberId = this.#sessionMembers.get(sessionId);
    for (const lost of [...this.#lostWaiters]) lost(memberId);
  }

  nextConnectionLost(memberId: string): Promise<boolean> {
    return new Promise((resolveLost) => {
      const deadline = setTimeout(() => {
        this.#lostWaiters.delete(seen);
        resolveLost(false);
      }, 5_000);
      const seen = (lostMemberId: string | undefined) => {
        if (lostMemberId !== memberId) return;
        this.#lostWaiters.delete(seen);
        clearTimeout(deadline);
        resolveLost(true);
      };
      this.#lostWaiters.add(seen);
    });
  }
}

const clientBrowser = new ObservedClientBrowserHub({ commandMs: 1_500, presenceMs: 60_000, reconnectMs: 3_000 });

const liveVoiceListeners = new Set<(event: VoiceLiveEvent, memberId: string | null) => void>();
let liveVoiceStarts = 0;
let liveVoiceStopped: (() => void) | null = null;
const liveVoice: TeamApiLiveVoice = {
  startLiveVoice: (input, voice, owner) => {
    record("startLiveVoice", input, voice, owner?.memberId ?? null, owner?.sender?.id ?? null);
    if (input.sdp === "offer-without-sign-in")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "startLiveVoice",
          cause: new Error(sourceText("error.voice.live.signIn")),
        }),
      );
    if (input.sdp === "offer-codex-failed")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "startLiveVoice",
          cause: new Error("Live voice could not start: realtime session failed."),
        }),
      );
    if (input.sdp === "offer-codex-not-ready")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "startLiveVoice",
          cause: new Error(sourceText("error.provider.cliNotReady", { provider: "ChatGPT" })),
        }),
      );
    if (input.sdp === "offer-crashed")
      return Effect.fail(
        new AgentLifecycleFailed({
          operation: "startLiveVoice",
          cause: new Error("EACCES: permission denied, mkdir '/tmp/openbot-live-voice'"),
        }),
      );
    liveVoiceStarts += 1;
    return Effect.succeed({ sessionId: `voice-${liveVoiceStarts}`, sdp: `answer to ${input.sdp}` });
  },
  stopLiveVoice: (sessionId, memberId) =>
    Effect.sync(() => {
      record("stopLiveVoice", sessionId, memberId);
      liveVoiceStopped?.();
    }),
  subscribe: (listener) => {
    liveVoiceListeners.add(listener);
    return () => liveVoiceListeners.delete(listener);
  },
};
const geminiTokenRequests: { path: string | undefined; key: string | undefined; body: Json }[] = [];
const geminiApi = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const key = request.headers["x-goog-api-key"];
    const body: Json = JSON.parse(Buffer.concat(chunks).toString("utf8") || "null");
    geminiTokenRequests.push({ path: request.url, key: typeof key === "string" ? key : undefined, body });
    response.setHeader("content-type", "application/json");
    if (key === "rejected-key") {
      response.statusCode = 400;
      response.end(
        JSON.stringify({
          error: { code: 400, message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT" },
        }),
      );
      return;
    }
    response.end(JSON.stringify({ name: `auth_tokens/token-${geminiTokenRequests.length}` }));
  });
});
await new Promise<void>((resolveListen) => geminiApi.listen(0, "127.0.0.1", resolveListen));
const geminiApiAddress = geminiApi.address();
assert.ok(geminiApiAddress && typeof geminiApiAddress !== "string", "The fake Gemini API did not listen.");
let geminiKey: string | null = null;
let geminiStopped: (() => void) | null = null;
let geminiSendGate: Promise<void> | null = null;
let geminiSendsStarted = 0;
const geminiSends: { agentId: string; relayed: LiveVoiceRelayed; senderId: string | null }[] = [];
const geminiReplies = new Map<string, LiveVoiceReply>();
const geminiListeners = new Set<(event: GeminiLiveEvent, memberId: string | null) => void>();
const geminiVoice = new GeminiLiveVoice({
  agent: (agentId) => {
    const found = agents.find((candidate) => candidate.id === agentId);
    if (!found) throw new Error(sourceText("error.agent.selectedGone"));
    return found;
  },
  apiKey: () => geminiKey,
  send: (agentId, relayed, sender) =>
    Effect.sync(() => {
      geminiSendsStarted += 1;
    }).pipe(
      Effect.andThen(Effect.promise(() => geminiSendGate ?? Promise.resolve())),
      Effect.andThen(
        Effect.sync(() => {
          geminiSends.push({ agentId, relayed, senderId: sender?.id ?? null });
          return `gemini-delivery-${geminiSends.length}`;
        }),
      ),
    ),
  reply: (_agentId, deliveryId) => geminiReplies.get(deliveryId) ?? null,
  emit: (event, memberId) => {
    for (const listener of geminiListeners) listener(event, memberId);
  },
  redact: (text) => text.replaceAll("secret-in-answer", "REDACTED"),
  apiUrl: `http://127.0.0.1:${geminiApiAddress.port}`,
});
const geminiLive: TeamApiGeminiLiveVoice = {
  available: () => geminiVoice.available(),
  setKey: (key) =>
    Effect.sync(() => {
      record("setGeminiLiveKey", key === null ? null : "saved");
      geminiKey = key;
    }),
  start: (agentId, owner) => geminiVoice.start(agentId, owner),
  ask: (input, memberId) => geminiVoice.ask(input, memberId),
  stop: (sessionId, memberId) =>
    Effect.sync(() => {
      record("stopGeminiLive", sessionId, memberId);
      geminiStopped?.();
    }).pipe(Effect.andThen(geminiVoice.stop(sessionId, memberId))),
  subscribe: (listener) => {
    geminiListeners.add(listener);
    return () => geminiListeners.delete(listener);
  },
};
const memoryReviewFile = join(root, "memory-review.json");
const ROTATED_HOST_KEY = "-----BEGIN PUBLIC KEY-----\nrotated-e2e\n-----END PUBLIC KEY-----\n";
let refuseHostKeyRotation = false;
/** The stand-in of `LocalServers` refuses the next delete, so a company deep clean fails first. */
let refuseLocalServerDelete = false;
const localServerList: { serverId: string; name: string; published: boolean }[] = [];
const memoryReview = new MemoryReviewPreferenceStore(memoryReviewFile);
const sharedInstructionsFile = join(root, "shared-instructions.json");
const sharedInstructions = new ServerSharedInstructionsPreferenceStore(sharedInstructionsFile);
const sharedInstructionsChanges: string[] = [];
sharedInstructions.onChange((instructions) => sharedInstructionsChanges.push(instructions.rules));
const GITHUB_COMMIT = "0123456789abcdef0123456789abcdef01234567";
const GITHUB_SKILL_FILES: Record<string, string> = {
  "skills/pdf/SKILL.md": "---\nname: pdf\ndescription: Read and fill PDF forms.\n---\n\n# PDF\n",
  "skills/pdf/reference.md": "# Reference\n",
  "skills/docx/SKILL.md": "---\nname: docx\ndescription: Write Word documents.\n---\n\n# DOCX\n",
  "skills/docx/nested/SKILL.md": "---\nname: nested\ndescription: A skill inside a skill.\n---\n",
  "docs/guide.md": "# Guide\n",
};
const githubFetches: string[] = [];
const githubReader = githubSkillSource(async (url) => {
  githubFetches.push(url);
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const commit = /^https:\/\/api\.github\.com\/repos\/acme\/skills\/commits\/(HEAD|main)$/u.exec(url);
  if (commit) return json(200, { sha: GITHUB_COMMIT, commit: { committer: { date: "2026-11-01T10:00:00Z" } } });
  if (url === `https://api.github.com/repos/acme/skills/git/trees/${GITHUB_COMMIT}?recursive=1`)
    return json(200, {
      tree: Object.entries(GITHUB_SKILL_FILES).map(([path, text]) => ({ type: "blob", path, size: text.length })),
    });
  const raw = `https://raw.githubusercontent.com/acme/skills/${GITHUB_COMMIT}/`;
  const file = url.startsWith(raw) ? GITHUB_SKILL_FILES[url.slice(raw.length)] : undefined;
  if (file !== undefined) return new Response(file);
  return json(404, { message: "Not Found" });
});

const githubSkillsAdmin: Pick<
  SkillMarketplaceService,
  "listInstalled" | "install" | "uninstall" | "setEnabled" | "readGithub" | "localLibrary"
> = {
  localLibrary: new LocalSkillLibrary(join(root, "skill-library"), () => agents),
  readGithub: (link) =>
    githubReader.read(link).pipe(Effect.mapError((error) => new SkillMarketplaceFailure({ cause: error.cause }))),
  listInstalled: () => Effect.succeed([]),
  install: (input) =>
    Effect.sync(() => {
      record("installSkill", input);
      return {
        skillId: input.skillId,
        slug: "pdf",
        name: "pdf",
        installedVersion: 1,
        availableVersion: 1,
        state: "installed" as const,
      };
    }),
  uninstall: (input) => Effect.sync(() => record("uninstallSkill", input)),
  setEnabled: () => Effect.die(new Error("Not used.")),
};

const adaSkills = join(root, "workspaces", "agent-ada", ".claude", "skills");
mkdirSync(join(adaSkills, "good-skill"), { recursive: true });
writeFileSync(join(adaSkills, "good-skill", "SKILL.md"), "---\nname: good-skill\ndescription: Works.\n---\n# Good\n");
mkdirSync(join(adaSkills, "bom-skill"), { recursive: true });
writeFileSync(
  join(adaSkills, "bom-skill", "SKILL.md"),
  "\uFEFF---\r\nname: bom-skill\r\ndescription: Saved with a byte order mark.\r\n---\r\n# Bom\r\n",
);
mkdirSync(join(adaSkills, "settlement-economy"), { recursive: true });
writeFileSync(join(adaSkills, "settlement-economy", "SKILL.md"), "\uFEFF# Settle\r\n");
const chatSkills = new SkillMarketplaceService(
  {
    requestAuthorized: () => Effect.die("Not used."),
    downloadAuthorized: () => Effect.die("Not used."),
    resolveApiUrl: () => "",
  },
  () => agents,
);

const skillLearningFile = join(root, "skill-learning.json");
const skillLearning = new SkillLearningPreferenceStore(skillLearningFile);
const browsingMemoryFile = join(root, "browsing-memory.json");
const browsingMemory = new BrowsingMemoryPreferenceStore(browsingMemoryFile);
const remoteChatContentFile = join(root, "remote-chat-content.json");
const remoteChatContent = new RemoteChatContentPreferenceStore(remoteChatContentFile);
const agentLevelsFile = join(root, "agent-notification-levels.json");
const agentLevels = new AgentNotificationLevelStore(agentLevelsFile);

// The merged host has no notification-rules store module, so the check keeps the rules in a
// local file-backed stand-in with the same surface the routes use.
class LocalNotificationRulesStore {
  readonly #path: string;
  readonly #levels: AgentNotificationLevelStore;
  #members: Record<string, NotificationRules> = {};
  readonly #listeners = new Set<(memberId: string) => void>();
  constructor(path: string, levels: AgentNotificationLevelStore) {
    this.#path = path;
    this.#levels = levels;
  }
  load(): Effect.Effect<void, PreferenceFileFailure> {
    return Effect.sync(() => {
      if (!existsSync(this.#path)) return;
      const parsed = JSON.parse(readFileSync(this.#path, "utf8"));
      if (!isDynamicRecord(parsed)) throw new Error("Invalid notification rules file.");
      const members: Record<string, NotificationRules> = {};
      for (const [memberId, rules] of Object.entries(parsed)) {
        if (!isNotificationRules(rules)) throw new Error("Invalid notification rules file.");
        members[memberId] = rules;
      }
      this.#members = members;
    });
  }
  #persist(): void {
    writeFileSync(this.#path, JSON.stringify(this.#members));
  }
  savedRules(memberId: string): NotificationRules | null {
    return this.#members[memberId] ?? null;
  }
  rules(memberId: string): NotificationRules {
    return (
      this.#members[memberId] ?? {
        saved: false,
        defaults: { kinds: [...NOTIFICATION_KINDS], phoneOnlyWhenAway: false, awayAfterSeconds: 30, updatedAt: 0 },
        exceptions: [],
      }
    );
  }
  #save(memberId: string, rules: NotificationRules): Effect.Effect<NotificationRules, PreferenceFileFailure> {
    return Effect.sync(() => {
      this.#members = { ...this.#members, [memberId]: { ...rules, saved: true } };
      this.#persist();
      for (const listener of this.#listeners) listener(memberId);
      return this.rules(memberId);
    });
  }
  setDefaults(
    memberId: string,
    defaults: NotificationDefaults,
  ): Effect.Effect<NotificationRules, PreferenceFileFailure> {
    return this.#save(memberId, { ...this.rules(memberId), defaults });
  }
  setException(
    memberId: string,
    exception: NotificationException,
  ): Effect.Effect<NotificationRules, PreferenceFileFailure> {
    const current = this.rules(memberId);
    const exceptions = [
      ...current.exceptions.filter((entry) => !(entry.scope === exception.scope && entry.id === exception.id)),
      exception,
    ];
    const saved = this.#save(memberId, { ...current, exceptions });
    if (exception.scope !== "agent") return saved;
    const level = exception.level === "default" || exception.level === "custom" ? null : exception.level;
    return saved.pipe(Effect.tap(() => this.#levels.set(memberId, { agentId: exception.id, level })));
  }
  removeException(
    memberId: string,
    input: RemoveNotificationExceptionInput,
  ): Effect.Effect<NotificationRules, PreferenceFileFailure> {
    const current = this.rules(memberId);
    const saved = this.#save(memberId, {
      ...current,
      exceptions: current.exceptions.filter((entry) => !(entry.scope === input.scope && entry.id === input.id)),
    });
    if (input.scope !== "agent") return saved;
    return saved.pipe(Effect.tap(() => this.#levels.set(memberId, { agentId: input.id, level: null })));
  }
  subscribe(listener: (memberId: string) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
}
const notificationRulesFile = join(root, "notification-rules.json");
const notificationRules = new LocalNotificationRulesStore(notificationRulesFile, agentLevels);
const sidebarPinsFile = join(root, "sidebar-pins.json");
const sidebarPinStore = new SidebarPinStore(sidebarPinsFile);
let customEndpoints: CustomProviderSummary[] = [
  {
    id: "spark",
    name: "DGX Spark",
    baseUrl: "http://spark.local:8080/v1",
    hasApiKey: false,
    headerNames: ["X-Tenant"],
    models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 131072 }],
    harness: "pi",
  },
];
const customEndpointResult = (): CustomProviderResult => ({ providers: customEndpoints, restart: "not-running" });
let customAgentList: CustomAgentSummary[] = [
  {
    id: "goose",
    name: "Goose",
    command: "goose",
    args: ["acp"],
    envNames: ["GOOSE_PROVIDER"],
    usagePrompt: null,
    resolvedCommand: "/usr/local/bin/goose",
  },
];
const customAgentResult = (): CustomAgentResult => ({ agents: customAgentList, restart: "not-running" });
const readMachine = () =>
  Effect.sync(() => {
    record("machineMetrics");
    return machineMetrics;
  });
const machine = new MachineAlertMonitor({
  read: readMachine,
  display: readMachine,
  store: machineAlertStore,
  members: () => store.listMembers(),
  onError: (message) => logged.push(message),
});
// The email service setup was removed in the 0.88 rebase; email is not in the merged Team API.
const claudeCompactWindow = claudeCompactWindowControl(
  createClaudeCompactWindowPreferenceStore(join(root, "claude-compact-window.json")),
  () => record("claudeCompactWindowChanged"),
);
const contextCompactionSizes = contextCompactionSizesControl(
  createContextCompactionSizesPreferenceStore(join(root, "context-compaction-sizes.json")),
  claudeCompactWindow,
  () => record("contextCompactionSizesChanged"),
);
const database = new OpenBotDatabase(join(root, "user-data"));
let server: TeamApiServer | null = null;
let channelHost: TeamApiServer | null = null;
let channelService: ChannelService | null = null;

try {
  await runCauseEffect(store.initialize());
  const OWNER_PASSWORD = "owner-password-e2e";
  await runCauseEffect(store.configure("E2E Server", "owner", OWNER_PASSWORD));
  await runCauseEffect(database.initialize());
  const owner = await runCauseEffect(store.login("owner", OWNER_PASSWORD));
  const serverId = store.getIdentity()?.serverId;
  assert.ok(serverId, "The team store has no identity after configure.");

  const profileTabs: { tabId: string; tabSession: BrowserTabSession }[] = [];
  const inSession = (left: BrowserTabSession, right: BrowserTabSession) =>
    left.kind === "profile" && right.kind === "profile"
      ? left.profileId === right.profileId
      : left.kind === "agent" && right.kind === "agent" && left.key === right.key;
  const browserProfiles = createBrowserProfileService({
    store: new BrowserProfileStore(database),
    proxies: new BrowserProxyStore(database),
    cipher: { canPersist: () => true, encrypt: (value) => Buffer.from(value, "utf8") },
    agents: {
      listAgents: () => agents,
      updateAgent: (input) =>
        Effect.sync(() => {
          record("updateAgentBrowserProfile", input);
          const target = agents.find((item) => item.id === input.agentId);
          if (!target) throw new Error("Agent not found.");
          if (typeof input.browserProfileId === "string") target.browserProfileId = input.browserProfileId;
          else if (input.ownBrowserSession !== undefined) {
            delete target.browserProfileId;
            target.ownBrowserSession = input.ownBrowserSession;
          }
          return target;
        }),
    },
    browser: {
      tabIdsInSession: (tabSession) =>
        profileTabs.filter((tab) => inSession(tab.tabSession, tabSession)).map((tab) => tab.tabId),
      listTabSessions: () => profileTabs.map((tab) => ({ ...tab })),
      close: (tabId) =>
        Effect.sync(() => {
          record("closeProfileTab", tabId);
          profileTabs.splice(
            profileTabs.findIndex((tab) => tab.tabId === tabId),
            1,
          );
        }),
      proxyFailure: () => null,
      forgetProxyFailure: () => undefined,
      clearTabSession: (tabSession) => Effect.sync(() => record("clearTabSession", tabSession)),
      releaseProfileProxy: () => Effect.void,
    },
  });

  const agentImport = new AgentImportService(
    {
      listAgents: () => [],
      createAgentProfile: () => Effect.die("The import is not applied in this run."),
      createRoutine: unused("agentImport.createRoutine"),
      createMemory: unused("agentImport.createMemory"),
      memoryLimit: () => 50,
      initializeMemorySelection: unused("agentImport.initializeMemorySelection"),
      setAvatar: () => Effect.die("The export has no avatars."),
      deleteAgent: () => Effect.die("The import is not applied in this run."),
      channels: { command: () => Effect.die("The export has no group chats.") },
      createChannelMemory: unused("agentImport.createChannelMemory"),
      createChannelRoutine: unused("agentImport.createChannelRoutine"),
      deleteChannel: () => Effect.die("The export has no group chats."),
    },
    { library: unused("agentImport.library"), installLocal: () => Effect.void },
    () => ({ id: "local", name: "Local" }),
    () => "UTC",
    join(root, "agent-import-uploads"),
    () => Effect.sync(() => importFreeBytes),
  );

  await Effect.runPromise(libraryStore.initialize());
  libraryStore.onChanged(() => {
    for (const listener of agentEventListeners) listener({ type: "library-folders-changed" });
  });
  const agentFolders = createAgentFolders({
    service: {
      listAgents: () => agents,
      sharedRoot: join(root, "BINDER", "Shared"),
      updateAgent: (input) =>
        Effect.sync(() => {
          record("updateAgentFolders", input);
          const target = agents.find((item) => item.id === input.agentId);
          if (!target) throw new Error("Agent not found.");
          if (input.additionalFolders) target.additionalFolders = input.additionalFolders;
          if (input.excludedFolders) target.excludedFolders = input.excludedFolders;
          return target;
        }),
    },
    userDataPath: join(root, "user-data"),
  });
  // The real company service over the test database and the fake agents. Agent approval is not
  // covered here: creating an agent profile dies, as the import does above.
  const company = createCompanyService({
    database,
    identity: () => {
      const identity = store.getIdentity();
      return identity ? { serverId: identity.serverId, serverName: identity.serverName } : null;
    },
    listServerMembers: () => store.listMembers(),
    // The audit log is a recording double: the contract records one entry per call, and the
    // checks below count them. The audit read route has no store in this run.
    audit: {
      record: (serverId, actor, changes) => Effect.sync(() => record("auditContract", serverId, actor, changes)),
    },
    agents: {
      listAgents: () => agents,
      createAgentProfile: () => Effect.die("The company approve is not applied in this run."),
      updateAgent: (input) =>
        Effect.sync(() => {
          record("updateAgentCompany", input);
          const target = agents.find((item) => item.id === input.agentId);
          if (!target) throw new Error("Agent not found.");
          // As the agent store above: `null` removes the placement, `undefined` leaves it alone (R1e).
          if (input.companyId === null) delete target.companyId;
          else if (input.companyId !== undefined) target.companyId = input.companyId;
          if (input.divisionId === null) delete target.divisionId;
          else if (input.divisionId !== undefined) target.divisionId = input.divisionId;
          if (input.teamId === null) delete target.teamId;
          else if (input.teamId !== undefined) target.teamId = input.teamId;
          if (input.reportsToAgentId === null) delete target.reportsToAgentId;
          else if (input.reportsToAgentId !== undefined) target.reportsToAgentId = input.reportsToAgentId;
          return target;
        }),
      startTask: () => Effect.die("The company approve is not applied in this run."),
    },
    enqueueOrgDirectionTurn: () => Effect.void,
    changed: (event) => {
      for (const listener of agentEventListeners) listener({ type: event });
    },
  });
  await runCauseEffect(company.seedCompany());
  const googleAppsRequested: number[] = [];
  const googleAppsAccount = {
    paidCredits: 0,
    spendableCredits: 9,
    reads: 0,
    buys: 0,
    requested: googleAppsRequested,
    signerDown: false,
  };
  const googleAppsReceipt = (paidCredits: number) => (googleAppsAccount.signerDown ? null : `receipt-${paidCredits}`);
  let googleAppsNow = new Date("2026-12-10T12:00:00.000Z");
  const googleAppsAllowance = new GoogleAppsAllowance({
    path: join(root, "google-apps-usage.json"),
    now: () => googleAppsNow,
    credits: {
      hostId: () => "host-google-apps",
      read: (_hostId, month) =>
        Effect.sync(() => {
          googleAppsAccount.reads += 1;
          return {
            month,
            paidCredits: googleAppsAccount.paidCredits,
            receipt: googleAppsReceipt(googleAppsAccount.paidCredits),
          };
        }),
      buy: (_hostId, request) =>
        Effect.sync(() => {
          googleAppsAccount.buys += 1;
          googleAppsAccount.requested.push(request.credits);
          if (googleAppsAccount.spendableCredits < request.credits) return null;
          googleAppsAccount.spendableCredits -= request.credits;
          googleAppsAccount.paidCredits += request.credits;
          return {
            month: request.month,
            paidCredits: googleAppsAccount.paidCredits,
            receipt: googleAppsReceipt(googleAppsAccount.paidCredits),
          };
        }),
    },
  });
  server = new TeamApiServer({
    appVersion: APP_VERSION,
    agentCount: () => hostAgentCount,
    onMemberUse: (memberId, client) => reportMemberUse(memberId, client),
    onClientMessage: (client) => reportClientMessage(client),
    agentImport,
    libraryFolders,
    store,
    agents: fakeAgents,
    agentTasks: fakeAgentTasks,
    agentAccess,
    mailbox,
    browser,
    chat: new TeamChatStore(database),
    skills: chatSkills,
    admin: {
      company,
      skills: githubSkillsAdmin,
      modelVisibility: new ModelVisibility({
        path: join(root, "model-visibility.json"),
        catalog: new ModelReleaseCatalog({ XDG_CACHE_HOME: join(root, "cache") }, root),
        listModels: () => FAST_MODE_MODELS,
        listAgents: () => agents,
        customEndpoints: () => [],
        modelsChanged: () => {},
      }),
      customAgents: {
        list: () => Effect.succeed(customAgentList),
        save: (input) =>
          Effect.sync(() => {
            record("saveCustomAgent", input.id, input.env);
            const { env, ...agent } = input;
            customAgentList = [
              ...customAgentList.filter((saved) => saved.id !== input.id),
              { ...agent, envNames: env.map(({ name }) => name), resolvedCommand: null },
            ];
            return customAgentResult();
          }),
        remove: (id) =>
          Effect.sync(() => {
            customAgentList = customAgentList.filter((saved) => saved.id !== id);
            return customAgentResult();
          }),
      },
      folders: agentFolders,
      instructions: createAgentInstructionsFiles({
        listAgents: () => agents,
        instructionsSaving: (agentId, text) => {
          record("instructionsSaving", agentId, text);
          return (written) => record("instructionsSaved", agentId, written);
        },
      }),
      agentHost: createAgentHostSettings({
        agents: {
          listAgents: () => agents,
          updateAgent: (input) =>
            Effect.sync(() => {
              record("updateAgent", input);
              const target = agents.find((item) => item.id === input.agentId);
              if (!target) throw new Error("Agent not found.");
              if (input.backupModels === null) delete target.backupModels;
              else if (input.backupModels) target.backupModels = input.backupModels;
              if (input.taskLimit === null) delete target.taskLimit;
              else if (input.taskLimit !== undefined) target.taskLimit = input.taskLimit;
              if (input.allowNewChat === null) delete target.allowNewChat;
              else if (input.allowNewChat !== undefined) target.allowNewChat = input.allowNewChat;
              if (input.quickAcknowledgement === null) delete target.quickAcknowledgement;
              else if (input.quickAcknowledgement !== undefined)
                target.quickAcknowledgement = input.quickAcknowledgement;
              if (input.fastMode !== undefined) {
                target.fastMode = input.fastMode;
                if (input.fastMode && input.ultrafast) target.ultrafast = true;
                else delete target.ultrafast;
              }
              return target;
            }),
          listModels: () => FAST_MODE_MODELS,
        },
        busyMessageMode: { get: () => ({ mode: "queue" }) },
        agentDefaults: { get: () => DEFAULT_AGENT_DEFAULTS },
      }),
      agentDefaults: createAgentDefaultsSettings({
        agents: {
          listAgents: () => agents,
          updateAgent: (input) =>
            Effect.sync(() => {
              record("updateAgent", input);
              const target = agents.find((item) => item.id === input.agentId);
              if (!target) throw new Error("Agent not found.");
              if (input.allowAutomation === null) delete target.allowAutomation;
              else if (input.allowAutomation !== undefined) target.allowAutomation = input.allowAutomation;
              if (input.busyMessageMode === null) delete target.busyMessageMode;
              else if (input.busyMessageMode !== undefined) target.busyMessageMode = input.busyMessageMode;
              return target;
            }),
          agentDefaultsChanged: (previous) => record("agentDefaultsChanged", previous),
        },
        agentDefaults: agentDefaultsPreferences,
        busyMessageMode: busyMessageModePreferences,
      }),
      memoryReview,
      sharedInstructions,
      skillLearning,
      browsingMemory,
      remoteChatContent,
      hostKey: {
        rotate: () =>
          refuseHostKeyRotation
            ? Effect.fail(new RemoteWorkflowError({ cause: new Error(sourceText("error.host.keyRotationRefused")) }))
            : Effect.sync(() => {
                record("rotateHostKey");
                return { publicKey: ROTATED_HOST_KEY };
              }),
      },
      restart: { request: (memberId) => record("restartHost", memberId) },
      identity: {
        updateIdentity: (input) =>
          store.updateIdentity(input).pipe(
            Effect.tap(() =>
              Effect.sync(() => {
                record("updateIdentity", input);
                server?.refreshAppearance();
              }),
            ),
            Effect.asVoid,
          ),
      },
      turnLimits: hostTurnLimits,
      agentLimit: hostAgentLimit,
      voiceModel: new HostVoiceModelService(fakeVoiceModels),
      signalHome: hostSignalHome,
      localServers: {
        list: () => Effect.sync(() => ({ servers: [...localServerList], limit: 5 })),
        create: (name) =>
          name.trim().length < INPUT_LIMITS.serverNameMin
            ? Effect.fail(
                new RemoteWorkflowError({
                  cause: new Error(
                    sourceText("error.team.serverNameLength", {
                      min: INPUT_LIMITS.serverNameMin,
                      max: INPUT_LIMITS.serverName,
                    }),
                  ),
                }),
              )
            : Effect.sync(() => {
                record("createLocalServer", name);
                const server = { serverId: `local-server-${localServerList.length + 1}`, name, published: true };
                localServerList.push(server);
                return server;
              }),
        delete: (serverId) =>
          Effect.suspend(() => {
            if (refuseLocalServerDelete)
              return Effect.fail(
                new RemoteWorkflowError({
                  cause: new Error("The company check refuses the local server delete."),
                }),
              );
            const index = localServerList.findIndex((server) => server.serverId === serverId);
            if (index < 0)
              return Effect.fail(
                new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.localServerNotFound")) }),
              );
            record("deleteLocalServer", serverId);
            localServerList.splice(index, 1);
            return Effect.void;
          }),
      },
      defaultProvider: {
        get: () => Effect.sync(() => providerDefault),
        set: (input) =>
          Effect.sync(() => {
            record("setDefaultProvider", input);
            providerDefault = { provider: input.preferredProvider, model: input.preferredModel };
            return providerDefault;
          }),
      },
      routineResults: {
        options: () => Effect.succeed(routineResultOptions),
        destination: (input) =>
          input.agentId === "agent-ada" && input.routineId === "routine-ada"
            ? Effect.succeed(routineDestination)
            : Effect.fail({ cause: new RoutineResultError(sourceText("error.backend.routineGone")) }),
        setDestination: (input) =>
          Effect.suspend(() => {
            record("setRoutineResultDestination", input);
            if (input.agentId !== "agent-ada" || input.routineId !== "routine-ada")
              return Effect.fail({ cause: new RoutineResultError(sourceText("error.backend.routineGone")) });
            const { destination } = input;
            const connection = routineResultOptions.find((option) => option.connectionId === destination?.connectionId);
            routineDestination =
              destination && connection
                ? { ...destination, platform: connection.platform, connectionName: connection.connectionName }
                : null;
            return Effect.succeed(routineDestination);
          }),
      },
      claudeUserSetup: claudeUserSetupControl(
        createClaudeUserSetupPreferenceStore(join(root, "claude-user-setup.json")),
        () => record("claudeUserSetupChanged"),
      ),
      cacheExpiryCompaction: cacheExpiryCompactionControl(
        createCacheExpiryCompactionPreferenceStore(join(root, "cache-expiry-compaction.json")),
      ),
      claudeCompactWindow,
      contextCompactionSizes,
      mediaApprovalCredits: mediaApprovalCreditsControl(
        createMediaApprovalCreditsPreferenceStore(join(root, "media-approval-credits.json")),
        () => record("mediaApprovalCreditsChanged"),
      ),
      googleAppsUsage: googleAppsAllowance,
      creditAsks: {
        mutedFor: (person) => person !== null && !person.canAdminister && mutedCreditAskMembers.has(person.id),
      },
      promptCacheTtl: {
        get: () => ({ ttl: "1h" as const }),
        set: (ttl) => Effect.succeed({ ttl }),
      },
      providerEnvironment,
      providerDetection: {
        detection: {
          scanModelServers: () =>
            Effect.sync(() => {
              record("scanModelServers");
              return [DETECTED_SERVER];
            }),
          scanAgents: () =>
            Effect.sync(() => {
              record("scanAgents");
              return [DETECTED_AGENT];
            }),
          discoverModels: (input) =>
            Effect.sync(() => {
              record("discoverModels", input);
              return { models: [{ id: "llama3" }] };
            }),
        },
        settings: {
          get: () => detectionSettings,
          set: (next) =>
            Effect.sync(() => {
              record("setDetectionSettings", next);
              detectionSettings = next;
              return detectionSettings;
            }),
        },
      },
      routineRunCommand: {
        listAgents: () => agents,
        automationRunCommand: (input) => {
          record("automationRunCommand", input);
          if (input.agentId !== "agent-ada") throw new Error(sourceText("error.agent.automationOff"));
          if (input.routineId !== "routine-ada") throw new Error(sourceText("error.backend.routineGone"));
          return `openbot-run ${input.agentId} ${input.routineId}`;
        },
      },
      providers: {
        service: {
          startProviderCodeLogin: (provider) => {
            record("startProviderCodeLogin", provider);
            if (provider === "antigravity")
              return Effect.succeed({ kind: "paste", verificationUrl: GOOGLE_SIGN_IN_PAGE, expiresAt: 1 });
            if (provider !== "mistral") throw new Error(sourceText("error.provider.noCodeSignIn", { provider }));
            return Effect.succeed({ kind: "link", verificationUrl: MISTRAL_SIGN_IN_PAGE, expiresAt: 1 });
          },
          submitProviderCodeLogin: unused("providers.submitProviderCodeLogin"),
          cancelProviderCodeLogin: unused("providers.cancelProviderCodeLogin"),
          changeProviderCredential: (provider, change) => {
            record("changeProviderCredential", provider);
            return change().pipe(Effect.as(NO_STATUS));
          },
          clearProviderCredential: (_provider, change) => change().pipe(Effect.as(NO_STATUS)),
          signInCodexWithApiKey: (key) =>
            Effect.sync(() => {
              record("signInCodexWithApiKey", key);
              codexOnKey = true;
              return NO_STATUS;
            }),
          getStatus: () => providerStatus(),
          setProviderOn: (provider, on) => {
            record("setProviderOn", `${provider}:${on}`);
            if (!on && provider === "claude")
              return Effect.fail(
                new AgentLifecycleFailed({
                  operation: "setProviderOn",
                  cause: new Error(sourceText("error.provider.inUse", { provider: "Claude" })),
                }),
              );
            return Effect.sync(() => {
              if (on) offProviders.delete(provider);
              else offProviders.add(provider);
              return providerStatus();
            });
          },
        },
        credentials: {
          status: (provider) => (providerKeys.has(provider) ? "saved" : "missing"),
          accountKey: () => null,
          accountIds: () => [],
          setAccountKey: () => Effect.void,
          set: (provider, key) =>
            Effect.sync(() => {
              record("setProviderKey", provider, key);
              providerKeys.add(provider);
            }),
          clear: (provider) =>
            Effect.sync(() => {
              record("clearProviderKey", provider);
              providerKeys.delete(provider);
            }),
        },
        runtimes: {
          getStatus: unused("providers.runtimes.getStatus"),
          download: unused("providers.runtimes.download"),
          cancel: unused("providers.runtimes.cancel"),
          checkForUpdates: unused("providers.runtimes.checkForUpdates"),
          startKeyProviderCli: (provider) =>
            Effect.sync(() => {
              record("startKeyProviderCli", provider);
              return provider === "inception";
            }),
        },
        customProviders: {
          list: () => customEndpoints,
          save: (input) =>
            Effect.sync(() => {
              record("saveCustomProvider", input.id, input.harness);
              const { apiKey, headers, harness, ...endpoint } = input;
              customEndpoints = [
                ...customEndpoints,
                {
                  ...endpoint,
                  hasApiKey: apiKey !== null,
                  headerNames: headers.map(({ name }) => name),
                  harness: harness ?? "opencode",
                },
              ];
              return customEndpointResult();
            }),
          peerUpdate: (input) =>
            Effect.sync(() => {
              record("peerUpdateCustomProvider", input);
              customEndpoints = customEndpoints.map((endpoint) =>
                endpoint.id === input.id ? { ...endpoint, name: input.name } : endpoint,
              );
              return customEndpointResult();
            }),
          peerHarnessUpdate: (input, harness) =>
            Effect.sync(() => {
              record("peerHarnessUpdateCustomProvider", input, harness);
              customEndpoints = customEndpoints.map((endpoint) =>
                endpoint.id === input.id ? { ...endpoint, name: input.name, harness } : endpoint,
              );
              return customEndpointResult();
            }),
          peerV2Update: (input) =>
            Effect.sync(() => {
              record("peerV2UpdateCustomProvider", input);
              customEndpoints = customEndpoints.map((endpoint) =>
                endpoint.id === input.id ? { ...endpoint, name: input.name } : endpoint,
              );
              return customEndpointResult();
            }),
          remove: (id) =>
            Effect.sync(() => {
              customEndpoints = customEndpoints.filter((endpoint) => endpoint.id !== id);
              return customEndpointResult();
            }),
        },
        pasteSignIn: false,
      },
    },
    bitwardenConnector,
    passwordManagers,
    connectors,
    vault,
    instanceTransfer: emptyInstanceTransferService(transferUploads, [transferAgent], () => store.getOwnerMemberId()),
    browserProfiles,
    machine,
    backgroundProcesses: {
      list: () =>
        Effect.sync(() => {
          record("listBackgroundProcesses");
          return [
            {
              id: "4242-1700000000",
              pid: 4242,
              command: `node server.js --token [redacted] ${"x".repeat(BACKGROUND_PROCESS_COMMAND_LIMIT)}`,
              startedAt: 1_700_000_000_000,
              ports: [5173],
              agentId: "agent-ada",
            },
          ];
        }),
      stop: (id) => Effect.sync(() => record("stopBackgroundProcess", id)),
    },
    liveVoice,
    geminiLive,
    voiceTranscription,
    clientBrowser,
    storage: {
      usage: (input) =>
        Effect.sync(() => {
          record("storageUsage", input);
          return libraryScan();
        }),
      deleteFile: (fileId) =>
        Effect.sync(() => {
          record("deleteStoredFile", fileId);
          libraryHostFiles.delete(fileId);
          return undefined;
        }),
      clear: unused("storage.clear"),
      disk: () =>
        Effect.sync(() => {
          record("disk");
          return { freeBytes: 2 * 1024 ** 3, totalBytes: 64 * 1024 ** 3 };
        }),
      diskUse: () =>
        Effect.sync(() => {
          record("diskUse");
          return { freeBytes: 2 * 1024 ** 3, totalBytes: 64 * 1024 ** 3, userBytes: 5 * 1024 ** 3 };
        }),
    },
    providerAccounts: new ProviderAccountsHost({
      service: {
        getStatus: accountModelsStatus,
        setProviderAccountPool: (provider, enabled, leftOut) =>
          Effect.suspend(() => {
            if (provider === "claude" && enabled)
              return Effect.fail(
                new AgentLifecycleFailed({
                  operation: "setProviderAccountPool",
                  cause: new Error("Claude does not support account pools."),
                }),
              );
            if (provider === "codex" && enabled)
              return Effect.fail(
                new AgentLifecycleFailed({ operation: "setProviderAccountPool", cause: new Error("disk I/O error") }),
              );
            return Effect.succeed(undefined);
          }).pipe(
            Effect.map(() => {
              record("setProviderAccountPool", { provider, enabled, leftOut });
              const known = ["default", ULTRA_ACCOUNT, FREE_ACCOUNT];
              const out = leftOut.filter((id) => known.includes(id));
              antigravityPool = enabled
                ? { leftOut: out, inUse: known.find((id) => !out.includes(id)) ?? null }
                : undefined;
              return accountModelsStatus();
            }),
          ),
        getProviderAccountUsage: unused("providerAccounts.getProviderAccountUsage"),
        listAgents: () => [],
        updateAgent: unused("providerAccounts.updateAgent"),
        signInProviderAccountOnHost: unused("providerAccounts.signInProviderAccountOnHost"),
        connectProviderAccountKey: (provider, accountId, key) => {
          record("connectProviderAccountKey", { provider, accountId, keyLength: key.length });
          return key === REFUSED_ACCOUNT_KEY
            ? Effect.fail(
                new AgentLifecycleFailed({
                  operation: "connectProviderAccount",
                  cause: new Error(sourceText("error.provider.accountKeyRefused", { provider: "Cursor" })),
                }),
              )
            : Effect.sync(accountModelsStatus);
        },
        startProviderAccountCodeLogin: (provider, accountId) => {
          record("startProviderAccountCodeLogin", { provider, accountId });
          if (provider === "claude") {
            codeSignInAccount = accountId ?? CODE_ACCOUNT;
            return Effect.succeed({
              accountId: codeSignInAccount,
              start: {
                kind: "paste" as const,
                verificationUrl: "https://claude.ai/oauth/authorize",
                expiresAt: clock + 900_000,
              },
            });
          }
          if (provider !== "codex")
            return Effect.fail(
              new AgentLifecycleFailed({
                operation: "connectProviderAccount",
                cause: new Error(sourceText("error.provider.noCodeSignIn", { provider: "Cursor" })),
              }),
            );
          codeSignInAccount = accountId ?? CODE_ACCOUNT;
          return Effect.succeed({
            accountId: codeSignInAccount,
            start: {
              kind: "code" as const,
              userCode: "ABCD-12345",
              verificationUrl: "https://auth.openai.com/codex/device",
              expiresAt: clock + 900_000,
            },
          });
        },
        submitProviderAccountCodeLogin: (provider, accountId, code) => {
          record("submitProviderAccountCodeLogin", { provider, accountId, code });
          if (codeSignInAccount !== accountId) throw new Error(`The provider refused ${code}`);
        },
        providerAccountCodeLoginStatus: (provider, accountId) => {
          record("providerAccountCodeLoginStatus", { provider, accountId });
          return codeSignInAccount === accountId ? { result: null } : { result: { error: "e".repeat(2_500) } };
        },
        cancelProviderAccountSignIn: (provider, accountId) =>
          Effect.sync(() => {
            record("cancelProviderAccountSignIn", { provider, accountId });
            codeSignInAccount = null;
            return accountModelsStatus();
          }),
        renameProviderAccount: unused("providerAccounts.renameProviderAccount"),
        removeProviderAccount: unused("providerAccounts.removeProviderAccount"),
      },
      browser: {
        openPrivate: unused("providerAccounts.openPrivate"),
        privateTab: unused("providerAccounts.privateTab"),
        close: unused("providerAccounts.close"),
      },
    }),
    providerUsageResets: {
      providerUsageResets: (provider) =>
        Effect.sync(() => {
          record("providerUsageResets", provider);
          return [{ provider, accountId: "default", available: 2 }];
        }),
      resetProviderUsage: (provider, accountId) =>
        Effect.sync(() => {
          record("resetProviderUsage", { provider, accountId });
          return "reset" as const;
        }),
    },
    sidebarPins: {
      snapshot: (memberId, hiddenIds) => sidebarPinStore.snapshot(memberId, hiddenIds),
      set: (memberId, items, hiddenIds) => sidebarPinStore.set(memberId, items, hiddenIds),
      seed: (memberId, items, hiddenIds) => sidebarPinStore.seed(memberId, items, hiddenIds),
      subscribe: (listener) => sidebarPinStore.subscribe(listener),
    },
    agentNotificationLevels: {
      snapshot: (memberId, hiddenIds) => agentLevels.snapshot(memberId, hiddenIds),
      set: (memberId, input) => agentLevels.set(memberId, input),
      setServer: (memberId, level) => agentLevels.setServer(memberId, level),
      subscribe: (listener) => agentLevels.subscribe(listener),
    },
    notificationRules: {
      rules: (memberId) => notificationRules.rules(memberId),
      setDefaults: (memberId, defaults) => notificationRules.setDefaults(memberId, defaults),
      setException: (memberId, exception) => notificationRules.setException(memberId, exception),
      removeException: (memberId, input) => notificationRules.removeException(memberId, input),
      subscribe: (listener) => notificationRules.subscribe(listener),
    },
    routineRunPlaces: fakeRoutineRunPlaces,
    events: fakeEvents,
    localReaderId: () => hostReaderId,
    hiddenAgents: {
      listHiddenAgents: () => hidden,
      setAgentHidden: (input) =>
        Effect.sync(() => {
          record("setAgentHidden", input);
          const others = hidden.agents.filter((entry) => entry.agentId !== input.agentId);
          hidden = {
            agents: input.hidden
              ? [...others, { agentId: input.agentId, hiddenAt: new Date(clock).toISOString() }]
              : others,
          };
          return hidden;
        }),
    },
    redeemCentralTicket: (ticket, id) =>
      Effect.sync(() => {
        redeemedServerIds.push(id);
        return accountUsers[ticket] ?? null;
      }),
    now: () => clock,
    logger: createOpenBotLogger("team-api-e2e", (line) => logged.push(line)),
  });
  const port = await Effect.runPromise(server.start());
  const base = `http://127.0.0.1:${port}`;

  function protocolHeaders(options: CallOptions): Record<string, string> {
    const protocol = options.protocol === undefined ? 7 : options.protocol;
    return {
      ...(protocol === null
        ? {}
        : {
            [TEAM_PROTOCOL_VERSION_HEADER]: String(protocol),
            [TEAM_APP_VERSION_HEADER]: APP_VERSION,
            [TEAM_CAPABILITIES_HEADER]: (
              options.capabilities ?? [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY]
            ).join(","),
          }),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    };
  }

  async function call(method: string, path: string, options: CallOptions = {}): Promise<Reply> {
    const headers = protocolHeaders(options);
    let body: string | Uint8Array<ArrayBuffer> | null = null;
    if (options.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.json);
    } else if (options.bytes) body = options.bytes;
    const response = await fetch(`${options.base ?? base}${path}`, { method, headers, body });
    const text = await response.text();
    let parsed: Json = null;
    if (response.headers.get("content-type")?.startsWith("application/json")) parsed = parseJson(text);
    return { status: response.status, body: parsed, text, headers: response.headers };
  }

  function rawCall(
    path: string,
    token: string,
    contentLength: number,
    body: Uint8Array | null,
    options: CallOptions = {},
  ): Promise<ReplySummary> {
    return new Promise((resolveCall, rejectCall) => {
      const request = httpRequest(
        {
          host: "127.0.0.1",
          port,
          method: "POST",
          path,
          headers: {
            ...protocolHeaders({ ...options, token }),
            "Content-Type": "application/octet-stream",
            "Content-Length": String(contentLength),
          },
        },
        (response) => {
          const chunks: Buffer[] = [];
          response.on("data", (chunk: Buffer) => chunks.push(chunk));
          response.on("end", () => {
            request.destroy();
            const text = Buffer.concat(chunks).toString("utf8");
            resolveCall({ status: response.statusCode ?? 0, body: text ? parseJson(text) : null });
          });
        },
      );
      request.on("error", rejectCall);
      if (body) request.end(body);
      else request.flushHeaders();
    });
  }

  function errorIs(reply: Reply, status: number, message: string): boolean {
    return reply.status === status && field(reply.body, "error") === message;
  }

  function summary(reply: Reply): ReplySummary {
    return { status: reply.status, body: reply.body ?? reply.text.slice(0, 200) };
  }

  function rawUpgradeStatusLine(target: string): Promise<string> {
    return new Promise((resolveLine, rejectLine) => {
      const socket = connect(port, "127.0.0.1", () => {
        socket.write(
          [
            `GET ${target} HTTP/1.1`,
            `Host: 127.0.0.1:${port}`,
            "Connection: Upgrade",
            "Upgrade: websocket",
            "Sec-WebSocket-Version: 13",
            `Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}`,
            `Sec-WebSocket-Protocol: ${TEAM_PROTOCOL_V1_WEBSOCKET}`,
            "",
            "",
          ].join("\r\n"),
        );
      });
      const deadline = setTimeout(() => {
        socket.destroy();
        resolveLine("no answer");
      }, 5_000);
      let received = "";
      socket.on("data", (chunk: Buffer) => {
        received += chunk.toString("utf8");
      });
      socket.on("close", () => {
        clearTimeout(deadline);
        resolveLine(received.split("\r\n")[0] ?? "");
      });
      socket.on("error", (error) => {
        clearTimeout(deadline);
        rejectLine(error);
      });
    });
  }

  function rawPathGet(path: string): Promise<ReplySummary> {
    return new Promise((resolveCall, rejectCall) => {
      const request = httpRequest({ host: "127.0.0.1", port, method: "GET", path }, (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolveCall({ status: response.statusCode ?? 0, body: text ? parseJson(text) : null });
        });
      });
      request.setTimeout(5_000, () => request.destroy(new Error("The host did not answer.")));
      request.on("error", rejectCall);
      request.end();
    });
  }

  {
    const uncaught: string[] = [];
    const recordUncaught = (error: Error) => uncaught.push(error.message);
    process.on("uncaughtException", recordUncaught);
    try {
      const unparsable = await rawUpgradeStatusLine("//[");
      const afterwards = await rawUpgradeStatusLine(TEAM_API_ROUTES.events);
      check(
        "an upgrade with a target that is not a URL gets 400 before the token check, and the next upgrade gets 401",
        unparsable === "HTTP/1.1 400 Bad Request" &&
          afterwards === "HTTP/1.1 401 Unauthorized" &&
          uncaught.length === 0,
        { unparsable, afterwards, uncaught },
      );
      const loggedBefore = logged.length;
      const plain = await rawPathGet("//[");
      const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: null });
      check(
        "a request with a target that is not a URL gets 400 with the request error, writes no error log line, and the host keeps answering",
        plain.status === 400 &&
          field(plain.body, "error") === sourceText("error.team.requestFailed") &&
          logged.slice(loggedBefore).every((line) => !line.includes("Team API request failed")) &&
          compatibility.status === 200 &&
          uncaught.length === 0,
        { plain, compatibility: compatibility.status, uncaught },
      );
    } finally {
      process.off("uncaughtException", recordUncaught);
    }
  }

  {
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: null });
    check(
      "compatibility answers without protocol headers and names the supported range",
      compatibility.status === 200 &&
        field(compatibility.body, "protocol", "minimum") === 1 &&
        field(compatibility.body, "protocol", "maximum") === TEAM_PROTOCOL_V10,
      summary(compatibility),
    );
    const noHeaders = await call("GET", TEAM_API_ROUTES.identity, { protocol: null });
    check(
      "a request without protocol headers gets 426 client_update_required",
      noHeaders.status === 426 && field(noHeaders.body, "code") === "client_update_required",
      summary(noHeaders),
    );
    const badHeader = await call("GET", TEAM_API_ROUTES.identity, {
      headers: { [TEAM_PROTOCOL_VERSION_HEADER]: "7.5" },
    });
    check(
      "a protocol header that is not an integer gets 400 protocol_error",
      badHeader.status === 400 && field(badHeader.body, "code") === "protocol_error",
      summary(badHeader),
    );
    const newer = await call("GET", TEAM_API_ROUTES.identity, { protocol: TEAM_PROTOCOL_V10 + 1 });
    check(
      "a newer protocol gets 426 host_update_required with the client version",
      newer.status === 426 &&
        field(newer.body, "code") === "host_update_required" &&
        field(newer.body, "client", "protocol") === TEAM_PROTOCOL_V10 + 1,
      summary(newer),
    );
    const zero = await call("GET", TEAM_API_ROUTES.identity, { protocol: 0 });
    check(
      "protocol 0 is not a valid protocol header and gets 400 protocol_error",
      zero.status === 400 && field(zero.body, "code") === "protocol_error",
      summary(zero),
    );
    const identity = await call("GET", TEAM_API_ROUTES.identity);
    check(
      "identity answers without a token and names this server",
      identity.status === 200 && field(identity.body, "serverId") === serverId,
      summary(identity),
    );
  }

  const adminInvite = await runCauseEffect(store.createInvite("admin"));
  const memberInvite = await runCauseEffect(store.createInvite("member"));
  const ADA_PASSWORD = "ada-password-e2e-1";
  const adaJoin = await call("POST", TEAM_API_ROUTES.join.server, {
    json: { inviteToken: adminInvite.token, username: "ada", password: ADA_PASSWORD },
  });
  const adaToken = field(adaJoin.body, "sessionToken");
  const adaId = field(adaJoin.body, "member", "id");
  check(
    "join with an admin invitation gives 201 and an admin session",
    adaJoin.status === 201 && typeof adaToken === "string" && field(adaJoin.body, "member", "role") === "admin",
    { status: adaJoin.status, role: field(adaJoin.body, "member", "role") },
  );
  assert.ok(typeof adaToken === "string" && typeof adaId === "string", "ada did not join.");

  const reuse = await call("POST", TEAM_API_ROUTES.join.server, {
    json: { inviteToken: adminInvite.token, username: "ada2", password: ADA_PASSWORD },
  });
  check(
    "a used invitation is refused with inviteInvalid",
    errorIs(reuse, 400, sourceText("error.team.inviteInvalid")),
    summary(reuse),
  );

  const unknownTicket = await call("POST", TEAM_API_ROUTES.join.account, {
    json: { inviteToken: memberInvite.token, accountTicket: "ticket-unknown" },
  });
  check(
    "join with a ticket that the account service refuses gives 401 signInRequired",
    errorIs(unknownTicket, 401, sourceText("error.team.signInRequired")),
    summary(unknownTicket),
  );
  const bobJoin = await call("POST", TEAM_API_ROUTES.join.account, {
    json: { inviteToken: memberInvite.token, accountTicket: "ticket-bob" },
  });
  const bobToken = field(bobJoin.body, "sessionToken");
  const bobId = field(bobJoin.body, "member", "id");
  check(
    "join with an account ticket gives 201 and a member with the account email",
    bobJoin.status === 201 &&
      field(bobJoin.body, "member", "role") === "member" &&
      field(bobJoin.body, "member", "email") === "bob@example.com",
    { status: bobJoin.status, role: field(bobJoin.body, "member", "role") },
  );
  check(
    "the ticket is redeemed for this server only",
    redeemedServerIds.length > 0 && redeemedServerIds.every((id) => id === serverId),
    { redeemedServerIds, serverId },
  );
  assert.ok(typeof bobToken === "string" && typeof bobId === "string", "bob did not join.");

  {
    const sends: string[][] = [];
    const activity = new HostAccountActivity({
      analyticsOn: true,
      resolveOwner: () => null,
      memberAccountId: (memberId) =>
        store.memberAccounts().find((entry) => entry.memberId === memberId)?.accountId ?? null,
      send: (accounts) => Effect.sync(() => sends.push([...accounts])),
    });
    reportMemberUse = (memberId) => activity.memberUsed(memberId);
    const bobAccount = store.memberAccounts().find((entry) => entry.memberId === bobId)?.accountId ?? null;
    await call("GET", TEAM_API_ROUTES.me, { token: bobToken });
    await activity.idle();
    const afterRead = sends.length;
    await call("POST", TEAM_API_ROUTES.team.invites, { token: bobToken, json: { role: "member" } });
    await call("POST", TEAM_API_ROUTES.team.invites, { token: bobToken, json: { role: "member" } });
    await call("PUT", TEAM_API_ROUTES.me, { token: adaToken, json: {} });
    await activity.idle();
    check(
      "a member's client use reports the member's account once a day, and a read or a member with no account reports nothing",
      bobAccount !== null && afterRead === 0 && isDeepStrictEqual(sends, [[bobAccount]]),
      { afterRead, sends, bobAccount },
    );

    const offSends: string[][] = [];
    const offActivity = new HostAccountActivity({
      analyticsOn: false,
      resolveOwner: () => null,
      memberAccountId: (memberId) =>
        store.memberAccounts().find((entry) => entry.memberId === memberId)?.accountId ?? null,
      send: (accounts) => Effect.sync(() => offSends.push([...accounts])),
    });
    reportMemberUse = (memberId) => offActivity.memberUsed(memberId);
    await call("POST", TEAM_API_ROUTES.team.invites, { token: bobToken, json: { role: "member" } });
    await offActivity.idle();
    const whileOff = offSends.length;
    offActivity.setAnalyticsOn(true);
    await call("POST", TEAM_API_ROUTES.team.invites, { token: bobToken, json: { role: "member" } });
    await offActivity.idle();
    check(
      "a host with analytics off reports no member, and reports again when analytics is turned on",
      whileOff === 0 && isDeepStrictEqual(offSends, [[bobAccount]]),
      { whileOff, offSends },
    );
    reportMemberUse = () => undefined;
  }

  const seatInvite = await runCauseEffect(store.createInvite("member"));
  const fourth = await call("POST", TEAM_API_ROUTES.join.server, {
    json: { inviteToken: seatInvite.token, username: "carol", password: "carol-password-e2e" },
  });
  check(
    "a fourth member is refused with memberLimit",
    errorIs(fourth, 400, sourceText("error.team.memberLimit", { limit: 3 })) && store.listMembers().length === 3,
    summary(fourth),
  );

  {
    const results: number[] = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const wrong = await call("POST", TEAM_API_ROUTES.auth.login, {
        json: { username: "owner", password: "not-the-owner-password" },
      });
      results.push(wrong.status);
    }
    const blocked = await call("POST", TEAM_API_ROUTES.auth.login, {
      json: { username: "owner", password: OWNER_PASSWORD },
    });
    check(
      "five wrong passwords give loginIncorrect, then the correct password gets 429",
      results.every((status) => status === 400) &&
        errorIs(blocked, 429, sourceText("error.team.tooManySignInAttempts")) &&
        field(blocked.body, "sessionToken") === undefined,
      { results, blocked: summary(blocked) },
    );
    const otherUser = await call("POST", TEAM_API_ROUTES.auth.login, {
      json: { username: "ada", password: ADA_PASSWORD },
    });
    check(
      "the limit of one user name does not block another user name",
      otherUser.status === 200 && typeof field(otherUser.body, "sessionToken") === "string",
      { status: otherUser.status },
    );
    clock += 15 * 60 * 1_000 + 1;
    const afterWindow = await call("POST", TEAM_API_ROUTES.auth.login, {
      json: { username: "owner", password: OWNER_PASSWORD },
    });
    check(
      "after the 15 minute window the owner signs in again",
      afterWindow.status === 200 && field(afterWindow.body, "member", "role") === "owner",
      { status: afterWindow.status },
    );

    const adaSecond = field(otherUser.body, "sessionToken");
    assert.ok(typeof adaSecond === "string", "ada has no second session.");
    const adaSecondSession = store.authenticateSession(adaSecond)?.sessionId;
    const logout = await call("POST", TEAM_API_ROUTES.auth.logout, { token: adaSecond, json: {} });
    const afterLogout = await call("GET", TEAM_API_ROUTES.me, { token: adaSecond });
    const firstStill = await call("GET", TEAM_API_ROUTES.me, { token: adaToken });
    check(
      "logout ends only that session and gives back the browser control of that session",
      logout.status === 204 &&
        errorIs(afterLogout, 401, sourceText("error.team.authenticationRequired")) &&
        firstStill.status === 200 &&
        releasedSession(adaSecondSession),
      {
        logout: logout.status,
        afterLogout: afterLogout.status,
        firstStill: firstStill.status,
        released: releasedSession(adaSecondSession),
      },
    );
  }

  const bobSessionsBefore = new Set(store.listSessions().map((session) => session.id));
  const accountLogin = await call("POST", TEAM_API_ROUTES.auth.account, { json: { accountTicket: "ticket-bob" } });
  const bobSecond = field(accountLogin.body, "sessionToken");
  check(
    "account sign-in with a member ticket gives a session for that member",
    accountLogin.status === 200 && field(accountLogin.body, "member", "id") === bobId && typeof bobSecond === "string",
    { status: accountLogin.status },
  );
  assert.ok(typeof bobSecond === "string", "bob has no account session.");
  const bobSecondSession = store
    .listSessions()
    .find((session) => !bobSessionsBefore.has(session.id) && session.memberId === bobId);
  const stranger = await call("POST", TEAM_API_ROUTES.auth.account, { json: { accountTicket: "ticket-stranger" } });
  check(
    "account sign-in for an account that is not a member gives accountNotMember",
    errorIs(stranger, 400, sourceText("error.team.accountNotMember")) &&
      field(stranger.body, "sessionToken") === undefined,
    summary(stranger),
  );
  const refusedTicket = await call("POST", TEAM_API_ROUTES.auth.account, { json: { accountTicket: "ticket-unknown" } });
  check(
    "account sign-in with a refused ticket gives 401 signInRequired",
    errorIs(refusedTicket, 401, sourceText("error.team.signInRequired")),
    summary(refusedTicket),
  );

  {
    const required = sourceText("error.team.authenticationRequired");
    const noToken = await call("GET", TEAM_API_ROUTES.me);
    const unknownPath = await call("GET", "/v1/no-such-route");
    const shortToken = await call("GET", TEAM_API_ROUTES.me, { headers: { Authorization: "Bearer short" } });
    const unknownToken = await call("GET", TEAM_API_ROUTES.me, { token: "A".repeat(43) });
    const basic = await call("GET", TEAM_API_ROUTES.me, { headers: { Authorization: `Basic ${bobToken}` } });
    check(
      "no token, a malformed token, an unknown token and a non-bearer scheme all get 401",
      [noToken, shortToken, unknownToken, basic].every((reply) => errorIs(reply, 401, required)),
      [noToken, shortToken, unknownToken, basic].map((reply) => reply.status),
    );
    check(
      "an unknown route without a token gets 401, not 404",
      errorIs(unknownPath, 401, required),
      summary(unknownPath),
    );
    const me = await call("GET", TEAM_API_ROUTES.me, { token: bobToken });
    check(
      "me returns the caller and no credential fields",
      me.status === 200 &&
        field(me.body, "id") === bobId &&
        field(me.body, "role") === "member" &&
        !/password|salt|hash|token/iu.test(objectKeys(me.body).join(",")),
      summary(me),
    );
    const notFound = await call("GET", "/v1/no-such-route", { token: bobToken });
    const wrongMethod = await call("PUT", TEAM_API_ROUTES.me, { token: bobToken, json: {} });
    check(
      "an unknown route and a wrong method with a token get 404 routeNotFound",
      errorIs(notFound, 404, sourceText("error.team.routeNotFound")) &&
        errorIs(wrongMethod, 404, sourceText("error.team.routeNotFound")),
      { notFound: notFound.status, wrongMethod: wrongMethod.status },
    );
    const events = await call("GET", TEAM_API_ROUTES.events, { token: bobToken });
    const remoteMac = await call("GET", TEAM_API_ROUTES.host.remoteMac, { token: bobToken });
    const remoteDesktop = await call("GET", TEAM_API_ROUTES.host.remoteDesktopAccess, { token: bobToken });
    check(
      "events over HTTP and the two removed host routes get 426",
      events.status === 426 &&
        [remoteMac, remoteDesktop].every(
          (reply) =>
            errorIs(reply, 426, sourceText("error.team.updateRequired")) &&
            field(reply.body, "code") === "protocol_mismatch",
        ),
      [summary(events), summary(remoteMac), summary(remoteDesktop)],
    );
  }

  {
    const adminRequired = sourceText("error.team.adminRequired");
    const membersBefore = JSON.stringify(store.listMembers());
    const invitesBefore = store.listInvites().length;
    const sessionsBefore = store.listSessions().length;
    const ownerSession = store.authenticateSession(owner.sessionToken)?.sessionId ?? "";
    const memberAttempts = [
      await call("GET", TEAM_API_ROUTES.team.members, { token: bobToken }),
      await call("PATCH", TEAM_API_ROUTES.team.member(adaId), { token: bobToken, json: { disabled: true } }),
      await call("DELETE", TEAM_API_ROUTES.team.member(adaId), { token: bobToken }),
      await call("POST", TEAM_API_ROUTES.team.invites, { token: bobToken, json: { role: "admin" } }),
      await call("GET", TEAM_API_ROUTES.team.invites, { token: bobToken }),
      await call("DELETE", TEAM_API_ROUTES.team.invite(seatInvite.id), { token: bobToken }),
      await call("GET", TEAM_API_ROUTES.team.sessions, { token: bobToken }),
      await call("DELETE", TEAM_API_ROUTES.team.session(ownerSession), { token: bobToken }),
    ];
    check(
      "a member gets 403 adminRequired on every member, invitation and session admin route",
      memberAttempts.every((reply) => errorIs(reply, 403, adminRequired)),
      memberAttempts.map((reply) => reply.status),
    );
    check(
      "the refused admin requests changed no member, invitation or session",
      JSON.stringify(store.listMembers()) === membersBefore &&
        store.listInvites().length === invitesBefore &&
        store.listSessions().length === sessionsBefore,
      {
        members: store.listMembers().length,
        invites: store.listInvites().length,
        sessions: store.listSessions().length,
      },
    );
    const sessionsList = await call("GET", TEAM_API_ROUTES.team.sessions, { token: bobToken });
    check(
      "the refused session list does not include any session data",
      !sessionsList.text.includes(ownerSession) && !sessionsList.text.includes(String(bobId)),
      summary(sessionsList),
    );

    const members = await call("GET", TEAM_API_ROUTES.team.members, { token: adaToken });
    check("an admin lists the three members", members.status === 200 && list(members.body).length === 3, {
      status: members.status,
      count: list(members.body).length,
    });
    const invite = await call("POST", TEAM_API_ROUTES.team.invites, { token: adaToken, json: { role: "member" } });
    check(
      "an invitation without the invite service gets 503 inviteServiceUnavailable",
      errorIs(invite, 503, sourceText("error.team.inviteServiceUnavailable")),
      summary(invite),
    );
    const ownerId = store.getOwnerMemberId() ?? "";
    const changeOwner = await call("PATCH", TEAM_API_ROUTES.team.member(ownerId), {
      token: adaToken,
      json: { role: "member" },
    });
    const badRole = await call("PATCH", TEAM_API_ROUTES.team.member(bobId), {
      token: adaToken,
      json: { role: "owner" },
    });
    const badDisabled = await call("PATCH", TEAM_API_ROUTES.team.member(bobId), {
      token: adaToken,
      json: { disabled: "yes" },
    });
    check(
      "an admin cannot change the owner and gets 400 for an invalid role or disabled value",
      errorIs(changeOwner, 400, sourceText("error.team.ownerCannotChange")) &&
        badRole.status === 400 &&
        badDisabled.status === 400 &&
        store.getMember(ownerId)?.role === "owner" &&
        store.getMember(bobId)?.role === "member",
      [summary(changeOwner), summary(badRole), summary(badDisabled)],
    );
    const revokeOwner = await call("DELETE", TEAM_API_ROUTES.team.session(ownerSession), { token: adaToken });
    check(
      "an admin cannot end a session of the owner",
      errorIs(revokeOwner, 400, sourceText("error.team.ownerCannotChange")) &&
        store.authenticateSession(owner.sessionToken) !== null,
      summary(revokeOwner),
    );
    const revokeBob = await call("DELETE", TEAM_API_ROUTES.team.session(bobSecondSession?.id ?? "missing"), {
      token: adaToken,
    });
    const revokedUse = await call("GET", TEAM_API_ROUTES.me, { token: bobSecond });
    const bobFirst = await call("GET", TEAM_API_ROUTES.me, { token: bobToken });
    check(
      "an admin ends one session of a member; that token gets 401, the other session stays, and the browser control of that session is given back",
      revokeBob.status === 204 &&
        revokedUse.status === 401 &&
        bobFirst.status === 200 &&
        releasedSession(bobSecondSession?.id),
      {
        revoke: revokeBob.status,
        revokedUse: revokedUse.status,
        bobFirst: bobFirst.status,
        released: releasedSession(bobSecondSession?.id),
      },
    );
  }

  {
    const ownerId = store.getOwnerMemberId() ?? "";
    const privateText = "owner to ada: private plan";
    const sent = await call("POST", TEAM_API_ROUTES.direct.messages, {
      token: owner.sessionToken,
      json: { memberId: adaId, text: privateText, clientMessageId: "client-message-1" },
    });
    const adaView = await call("GET", TEAM_API_ROUTES.direct.conversation(ownerId), { token: adaToken });
    check(
      "a direct message reaches its recipient",
      sent.status === 201 &&
        adaView.status === 200 &&
        list(field(adaView.body, "messages")).some((message) => field(message, "text") === privateText),
      { sent: sent.status, adaView: adaView.status },
    );
    const bobThreads = await call("GET", TEAM_API_ROUTES.direct.threads, { token: bobToken });
    const bobWithOwner = await call("GET", TEAM_API_ROUTES.direct.conversation(ownerId), { token: bobToken });
    const bobWithAda = await call("GET", TEAM_API_ROUTES.direct.conversation(adaId), { token: bobToken });
    const bobPage = await call("GET", TEAM_API_ROUTES.direct.conversationPage(ownerId), { token: bobToken });
    check(
      "a third member does not see the direct message in threads, conversations or pages",
      [bobThreads, bobWithOwner, bobWithAda, bobPage].every(
        (reply) => reply.status === 200 && !reply.text.includes(privateText),
      ) && list(bobThreads.body).length === 0,
      [bobThreads, bobWithOwner, bobWithAda, bobPage].map((reply) => reply.status),
    );
    const loggedBefore = logged.length;
    const toSelf = await call("POST", TEAM_API_ROUTES.direct.messages, {
      token: bobToken,
      json: { memberId: bobId, text: "hello me", clientMessageId: "client-message-2" },
    });
    const toStranger = await call("POST", TEAM_API_ROUTES.direct.messages, {
      token: bobToken,
      json: { memberId: "not-a-member", text: "hello stranger", clientMessageId: "client-message-3" },
    });
    const withStranger = await call("GET", TEAM_API_ROUTES.direct.conversation("not-a-member"), { token: bobToken });
    const threadsAfter = await call("GET", TEAM_API_ROUTES.direct.threads, { token: bobToken });
    const unavailable = sourceText("error.team.directRecipientUnavailable");
    check(
      "a direct message to oneself gets 400; to someone not on the team, 404; nothing is stored",
      errorIs(toSelf, 400, sourceText("error.team.directMessageSelf")) &&
        errorIs(toStranger, 404, unavailable) &&
        errorIs(withStranger, 404, unavailable) &&
        threadsAfter.status === 200 &&
        list(threadsAfter.body).length === 0,
      {
        toSelf: summary(toSelf),
        toStranger: summary(toStranger),
        withStranger: summary(withStranger),
        threadsAfter: summary(threadsAfter),
      },
    );
    check(
      "the refused direct messages are client errors and write no error log line",
      logged.slice(loggedBefore).every((line) => !line.includes("Team API request failed")),
      { lines: logged.slice(loggedBefore) },
    );
  }

  {
    const notFound = sourceText("error.team.agentNotFound");
    const ids = (reply: Reply) => list(reply.body).map((item) => field(item, "id"));
    const v3 = await call("GET", TEAM_API_ROUTES.agents.all, { token: bobToken, protocol: 3 });
    const v6 = await call("GET", TEAM_API_ROUTES.agents.all, { token: bobToken, protocol: 6 });
    const v7 = await call("GET", TEAM_API_ROUTES.agents.all, { token: bobToken });
    const v8 = await call("GET", TEAM_API_ROUTES.agents.all, { token: bobToken, protocol: 8 });
    check(
      "the agent list leaves out the agents whose provider the client protocol does not know",
      isDeepStrictEqual(ids(v3), ["agent-ada"]) &&
        isDeepStrictEqual(ids(v6), ["agent-ada", "agent-oc"]) &&
        isDeepStrictEqual(ids(v7), ["agent-ada", "agent-oc", "agent-pi"]) &&
        isDeepStrictEqual(ids(v8), ["agent-ada", "agent-oc", "agent-pi"]),
      { v3: ids(v3), v6: ids(v6), v7: ids(v7), v8: ids(v8) },
    );
    const hiddenBy = (protocol: number) =>
      AGENT_PROVIDERS.filter((provider) => isPeerHiddenProvider(provider, protocol));
    const known1 = ["codex", "claude", "grok"];
    const known4 = [...known1, "opencode"];
    const known5 = [...known4, "antigravity", "acp"];
    const known6 = [...known5, "cursor", "cline"];
    const known7 = [...known6, "pi", "muse"];
    const known: Record<number, readonly string[] | null> = {
      1: known1,
      2: known1,
      3: known1,
      4: known4,
      5: known5,
      6: known6,
      7: known7,
      8: null,
      9: null,
    };
    const hiddenRows = Object.entries(known).map(([protocol, names]) => ({
      protocol: Number(protocol),
      hidden: hiddenBy(Number(protocol)),
      expected: names === null ? [] : AGENT_PROVIDERS.filter((provider) => !names.includes(provider)),
    }));
    check(
      "the frozen provider lists hide each provider that a protocol below 8 does not know, and protocol 8 hides none",
      hiddenRows.every((row) => isDeepStrictEqual(row.hidden, row.expected)),
      hiddenRows,
    );
    const listQueueCalls = callsOf("listQueue").length;
    const pathV3 = await call("GET", TEAM_API_ROUTES.agent.queue("agent-oc"), { token: bobToken, protocol: 3 });
    const pathV6 = await call("GET", TEAM_API_ROUTES.agent.queue("agent-pi"), { token: bobToken, protocol: 6 });
    const queryV6 = await call("GET", `${TEAM_API_ROUTES.workspaceFiles}?botId=agent-pi&path=notes.md`, {
      token: bobToken,
      protocol: 6,
    });
    check(
      "a hidden agent in the path or in the botId query gets 404 agentNotFound and reaches no service",
      [pathV3, pathV6, queryV6].every((reply) => errorIs(reply, 404, notFound)) &&
        callsOf("listQueue").length === listQueueCalls &&
        callsOf("resolveWorkspaceFile").length === 0,
      [summary(pathV3), summary(pathV6), summary(queryV6)],
    );
    const pathV7 = await call("GET", TEAM_API_ROUTES.agent.queue("agent-pi"), { token: bobToken });
    check("the same agent is reachable on protocol 7", pathV7.status === 200, summary(pathV7));

    const readHidden = await call("POST", AGENT_HIDDEN_ROUTES.read, { token: bobToken, json: {} });
    const readHiddenV6 = await call("POST", AGENT_HIDDEN_ROUTES.read, { token: bobToken, json: {}, protocol: 6 });
    check(
      "a member reads the hidden agents, without the agents that the client protocol does not know",
      readHidden.status === 200 &&
        isDeepStrictEqual(
          list(field(readHidden.body, "agents")).map((item) => field(item, "agentId")),
          ["agent-pi"],
        ) &&
        readHiddenV6.status === 200 &&
        list(field(readHiddenV6.body, "agents")).length === 0,
      [summary(readHidden), summary(readHiddenV6)],
    );
    const hiddenWorkV9 = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const hiddenWorkV8 = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-hidden-work to a protocol 9 peer only",
      list(field(hiddenWorkV9.body, "capabilities")).includes(AGENT_HIDDEN_WORK_CAPABILITY) &&
        !list(field(hiddenWorkV8.body, "capabilities")).includes(AGENT_HIDDEN_WORK_CAPABILITY),
      [summary(hiddenWorkV9), list(field(hiddenWorkV8.body, "capabilities")).length],
    );
    check(
      "the host advertises workspace-only-process-limit to a protocol 9 peer only when it cannot confine the process",
      list(field(hiddenWorkV9.body, "capabilities")).includes(WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY) ===
        !canConfineProcesses() &&
        !list(field(hiddenWorkV8.body, "capabilities")).includes(WORKSPACE_ONLY_PROCESS_LIMIT_CAPABILITY),
      { platform: process.platform, v9: summary(hiddenWorkV9) },
    );
    check(
      "the host advertises mac-apps-limit to a protocol 9 peer only when it is not a Mac",
      list(field(hiddenWorkV9.body, "capabilities")).includes(MAC_APPS_LIMIT_CAPABILITY) ===
        (process.platform !== "darwin") &&
        !list(field(hiddenWorkV8.body, "capabilities")).includes(MAC_APPS_LIMIT_CAPABILITY),
      { platform: process.platform, v9: summary(hiddenWorkV9) },
    );
    check(
      "the host advertises ui-block-preview-edit to a protocol 9 peer only",
      list(field(hiddenWorkV9.body, "capabilities")).includes(UI_BLOCK_PREVIEW_EDIT_CAPABILITY) &&
        !list(field(hiddenWorkV8.body, "capabilities")).includes(UI_BLOCK_PREVIEW_EDIT_CAPABILITY),
      { v9: summary(hiddenWorkV9) },
    );
    const unsupported = await call("POST", AGENT_HIDDEN_ROUTES.read, { token: bobToken, json: {}, capabilities: [] });
    check(
      "the hidden-agent routes without the capability get 400 agentHideUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentHideUnsupported")),
      summary(unsupported),
    );
    const memberSet = await call("POST", AGENT_HIDDEN_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", hidden: true },
    });
    check(
      "a member cannot hide an agent",
      errorIs(memberSet, 403, sourceText("error.team.membersCannotHideAgents")) &&
        callsOf("setAgentHidden").length === 0,
      summary(memberSet),
    );
    const adminSetHidden = await call("POST", AGENT_HIDDEN_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-pi", hidden: false },
      protocol: 6,
    });
    check(
      "an admin cannot change an agent that the client protocol does not show",
      errorIs(adminSetHidden, 404, notFound) && callsOf("setAgentHidden").length === 0,
      summary(adminSetHidden),
    );
    const adminSet = await call("POST", AGENT_HIDDEN_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", hidden: true },
    });
    check(
      "an admin hides an agent and gets the new list",
      adminSet.status === 200 &&
        list(field(adminSet.body, "agents")).some((item) => field(item, "agentId") === "agent-ada") &&
        isDeepStrictEqual(callsOf("setAgentHidden").at(-1), [{ agentId: "agent-ada", hidden: true }]),
      summary(adminSet),
    );

    const memberDelete = await call("DELETE", TEAM_API_ROUTES.agent.one("agent-ada"), { token: bobToken });
    check(
      "a member cannot delete an agent",
      errorIs(memberDelete, 403, sourceText("error.team.membersCannotDeleteAgents")) &&
        callsOf("deleteAgent").length === 0,
      summary(memberDelete),
    );

    // The merged catalog has no delete-failure texts, so the fake throws plain texts and
    // the check matches those (0.88 rebase).
    for (const [key, status] of [
      ["Stop the agent before deleting it.", 409],
      ["The agent is busy deleting.", 409],
      ["Delete the agent when its folder is free.", 409],
      ["Deleting the agent did not finish.", 500],
      ["The agent folder is locked.", 500],
      ["No permission to delete the agent folder.", 500],
    ] as const) {
      deleteFailure = key;
      const loggedBefore = logged.length;
      const refused = await call("DELETE", TEAM_API_ROUTES.agent.one("agent-ada"), { token: adaToken });
      deleteFailure = null;
      const loggedAsFault = logged.slice(loggedBefore).some((line) => line.includes("Team API request failed"));
      check(
        `an admin's delete that fails with ${key} answers ${status} with its text`,
        errorIs(refused, status, key) && callsOf("deleteAgent").length === 0 && loggedAsFault === (status === 500),
        { ...summary(refused), loggedAsFault },
      );
    }
  }

  {
    const backupCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_BACKUP_MODELS_CAPABILITY];
    const backupModels = {
      automatic: true,
      order: [
        { provider: "codex", model: "gpt-5.5" },
        { provider: "claude", model: "claude-opus-4-5", providerAccountId: "a0123456789abcdef" },
      ],
    };
    const adminRead = await call("POST", AGENT_BACKUP_MODELS_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: backupCapabilities,
    });
    check(
      "an admin reads null backup models for an agent with none",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, { backupModels: null, usageLimitReturn: null }),
      summary(adminRead),
    );
    const unsupported = await call("POST", AGENT_BACKUP_MODELS_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
    });
    check(
      "the backup-model routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", AGENT_BACKUP_MODELS_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: backupCapabilities,
    });
    const memberSet = await call("POST", AGENT_BACKUP_MODELS_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", backupModels },
      capabilities: backupCapabilities,
    });
    check(
      "a member cannot read or set backup models",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgent").length === 0,
      [summary(memberRead), summary(memberSet)],
    );
    const unknownProvider = await call("POST", AGENT_BACKUP_MODELS_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", backupModels: { automatic: false, order: [{ provider: "later", model: "m-1" }] } },
      capabilities: backupCapabilities,
    });
    const tooMany = await call("POST", AGENT_BACKUP_MODELS_ROUTES.update, {
      token: adaToken,
      json: {
        agentId: "agent-ada",
        backupModels: { automatic: false, order: Array.from({ length: 9 }, () => backupModels.order[0]) },
      },
      capabilities: backupCapabilities,
    });
    check(
      "the host refuses a provider it does not know and more than eight models, and writes nothing",
      unknownProvider.status === 400 && tooMany.status === 400 && callsOf("updateAgent").length === 0,
      [summary(unknownProvider), summary(tooMany)],
    );
    const adminSet = await call("POST", AGENT_BACKUP_MODELS_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", backupModels },
      capabilities: backupCapabilities,
    });
    const readBack = await call("POST", AGENT_BACKUP_MODELS_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: backupCapabilities,
    });
    check(
      "an admin sets backup models through the agent writer and reads them back",
      adminSet.status === 200 &&
        isDeepStrictEqual(adminSet.body, { backupModels, usageLimitReturn: null }) &&
        isDeepStrictEqual(readBack.body, { backupModels, usageLimitReturn: null }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", backupModels }]),
      [summary(adminSet), summary(readBack)],
    );
    const effortCompatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const effortOlder = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises agent-backup-model-effort-v1 to a protocol 10 peer only",
      list(field(effortCompatibility.body, "capabilities")).includes(AGENT_BACKUP_MODEL_EFFORT_CAPABILITY) &&
        effortOlder.status === 200 &&
        !list(field(effortOlder.body, "capabilities")).includes(AGENT_BACKUP_MODEL_EFFORT_CAPABILITY),
      [summary(effortCompatibility), summary(effortOlder)],
    );
    const withEfforts = {
      automatic: true,
      order: [
        { provider: "codex", model: "gpt-5.5", reasoningEffort: "high" },
        { provider: "claude", model: "claude-opus-4-5", providerAccountId: "a0123456789abcdef" },
      ],
    };
    const effortSet = await call("POST", AGENT_BACKUP_MODELS_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", backupModels: withEfforts },
      capabilities: [...backupCapabilities, AGENT_BACKUP_MODEL_EFFORT_CAPABILITY],
      protocol: TEAM_PROTOCOL_V10,
    });
    const effortRead = await call("POST", AGENT_BACKUP_MODELS_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: [...backupCapabilities, AGENT_BACKUP_MODEL_EFFORT_CAPABILITY],
      protocol: TEAM_PROTOCOL_V10,
    });
    check(
      "an admin sets an effort on a backup model and reads it back",
      effortSet.status === 200 &&
        isDeepStrictEqual(effortRead.body, { backupModels: withEfforts, usageLimitReturn: null }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", backupModels: withEfforts }]),
      [summary(effortSet), summary(effortRead)],
    );
    const reordered = { automatic: false, order: [backupModels.order[1], backupModels.order[0]] };
    const olderSave = await call("POST", AGENT_BACKUP_MODELS_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", backupModels: reordered },
      capabilities: backupCapabilities,
    });
    const keptEfforts = {
      automatic: false,
      order: [withEfforts.order[1], withEfforts.order[0]],
    };
    check(
      "a peer without agent-backup-model-effort-v1 reorders the backup models and the host keeps their efforts",
      olderSave.status === 200 &&
        isDeepStrictEqual(olderSave.body, { backupModels: keptEfforts, usageLimitReturn: null }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", backupModels: keptEfforts }]),
      summary(olderSave),
    );
    const ada = agents.find((item) => item.id === "agent-ada");
    const usageLimitReturn = {
      provider: "claude" as const,
      model: "claude-opus-4-5",
      reasoningEffort: "medium" as const,
    };
    if (ada) ada.usageLimitReturn = usageLimitReturn;
    const atLimit = await call("POST", AGENT_BACKUP_MODELS_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: backupCapabilities,
    });
    if (ada) delete ada.usageLimitReturn;
    check(
      "an admin reads the model that the agent left for a usage limit",
      atLimit.status === 200 && isDeepStrictEqual(field(atLimit.body, "usageLimitReturn"), usageLimitReturn),
      summary(atLimit),
    );
    const adminClear = await call("POST", AGENT_BACKUP_MODELS_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", backupModels: null },
      capabilities: backupCapabilities,
    });
    const missing = await call("POST", AGENT_BACKUP_MODELS_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-none" },
      capabilities: backupCapabilities,
    });
    check(
      "an admin clears backup models, and an unknown agent gets 404",
      adminClear.status === 200 &&
        isDeepStrictEqual(adminClear.body, { backupModels: null, usageLimitReturn: null }) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")),
      [summary(adminClear), summary(missing)],
    );
  }

  {
    const limitCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_TASK_LIMIT_CAPABILITY];
    const writes = callsOf("updateAgent").length;
    const adminRead = await call("POST", AGENT_TASK_LIMIT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: limitCapabilities,
    });
    check(
      "an admin reads a null task limit for an agent on the default",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, { taskLimit: null }),
      summary(adminRead),
    );
    const unsupported = await call("POST", AGENT_TASK_LIMIT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
    });
    check(
      "the task-limit routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", AGENT_TASK_LIMIT_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: limitCapabilities,
    });
    const memberSet = await call("POST", AGENT_TASK_LIMIT_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", taskLimit: 3 },
      capabilities: limitCapabilities,
    });
    check(
      "a member cannot read or set the task limit",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgent").length === writes,
      [summary(memberRead), summary(memberSet)],
    );
    const tooHigh = await call("POST", AGENT_TASK_LIMIT_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", taskLimit: 5 },
      capabilities: limitCapabilities,
    });
    const zero = await call("POST", AGENT_TASK_LIMIT_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", taskLimit: 0 },
      capabilities: limitCapabilities,
    });
    check(
      "the host refuses a task limit outside 1 to 4, and writes nothing",
      tooHigh.status === 400 && zero.status === 400 && callsOf("updateAgent").length === writes,
      [summary(tooHigh), summary(zero)],
    );
    const adminSet = await call("POST", AGENT_TASK_LIMIT_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", taskLimit: 3 },
      capabilities: limitCapabilities,
    });
    const readBack = await call("POST", AGENT_TASK_LIMIT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: limitCapabilities,
    });
    check(
      "an admin sets the task limit through the agent writer and reads it back",
      adminSet.status === 200 &&
        isDeepStrictEqual(adminSet.body, { taskLimit: 3 }) &&
        isDeepStrictEqual(readBack.body, { taskLimit: 3 }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", taskLimit: 3 }]),
      [summary(adminSet), summary(readBack)],
    );
    const adminClear = await call("POST", AGENT_TASK_LIMIT_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", taskLimit: null },
      capabilities: limitCapabilities,
    });
    const missing = await call("POST", AGENT_TASK_LIMIT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-none" },
      capabilities: limitCapabilities,
    });
    check(
      "an admin returns the agent to the default task limit, and an unknown agent gets 404",
      adminClear.status === 200 &&
        isDeepStrictEqual(adminClear.body, { taskLimit: null }) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")),
      [summary(adminClear), summary(missing)],
    );
    const hiddenRead = await call("POST", AGENT_TASK_LIMIT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-pi" },
      capabilities: limitCapabilities,
      protocol: 6,
    });
    const hiddenSet = await call("POST", AGENT_TASK_LIMIT_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-pi", taskLimit: 3 },
      capabilities: limitCapabilities,
      protocol: 6,
    });
    check(
      "an admin cannot read or set the task limit of an agent that the client protocol does not show",
      errorIs(hiddenRead, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenSet, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgent").length === writes + 2,
      [summary(hiddenRead), summary(hiddenSet)],
    );
  }

  {
    const v9 = { capabilities: [HOST_TURN_LIMITS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const automatic = { turnLimit: null, automaticTurnLimit: 8, agentTaskLimit: null, defaultAgentTaskLimit: 4 };
    const adminRead = await call("POST", HOST_TURN_LIMITS_ROUTES.settings, { token: adaToken, json: {}, ...v9 });
    check(
      "an admin reads the automatic turn limits of a host with no choice",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, automatic),
      summary(adminRead),
    );
    const unsupported = await call("POST", HOST_TURN_LIMITS_ROUTES.settings, { token: adaToken, json: {} });
    const memberRead = await call("POST", HOST_TURN_LIMITS_ROUTES.settings, { token: bobToken, json: {}, ...v9 });
    const memberSet = await call("POST", HOST_TURN_LIMITS_ROUTES.update, {
      token: bobToken,
      json: { turnLimit: 32, agentTaskLimit: 8 },
      ...v9,
    });
    check(
      "a member cannot read or set the turn limits, and a client without host-turn-limits-v1 gets 400",
      errorIs(unsupported, 400, sourceText("error.team.hostTurnLimitsUnsupported")) &&
        errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        isDeepStrictEqual(hostTurnLimits.get(), automatic),
      [summary(unsupported), summary(memberRead), summary(memberSet)],
    );
    const outOfRange = await Promise.all(
      [
        { turnLimit: 0, agentTaskLimit: null },
        { turnLimit: 129, agentTaskLimit: null },
        { turnLimit: "infinite", agentTaskLimit: null },
        { turnLimit: null, agentTaskLimit: "unlimited" },
        { turnLimit: null, agentTaskLimit: 65 },
        { turnLimit: 2.5, agentTaskLimit: null },
      ].map((json) => call("POST", HOST_TURN_LIMITS_ROUTES.update, { token: adaToken, json, ...v9 })),
    );
    check(
      "the host refuses a turn limit outside 1 to 128 or unlimited, or an agent default outside 1 to 64, and saves nothing",
      outOfRange.every((reply) => reply.status === 400) &&
        isDeepStrictEqual(hostTurnLimits.get(), automatic) &&
        !existsSync(hostTurnLimitsPath),
      outOfRange.map(summary),
    );
    const openTurnLimitsSocket = async (capabilities: string[]) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${bobToken}`,
      ]);
      const heardAccountIds: unknown[] = [];
      const state = {
        declared: false,
        changed: 0,
        credits: 0,
        emailSync: 0,
        emailSyncAccounts: heardAccountIds,
        email: 0,
        emailTemplates: 0,
        marked: false,
      };
      const waiters = new Set<() => void>();
      socket.addEventListener("message", (message) => {
        const value = JSON.parse(String(message.data));
        if (isDynamicRecord(value) && value.type === "chat-colors-changed") state.declared = true;
        if (isDynamicRecord(value) && value.type === "host-turn-limits-changed") state.changed++;
        if (isDynamicRecord(value) && value.type === "openbot-credits-changed") state.credits++;
        if (isDynamicRecord(value) && value.type === "email-sync-changed") {
          state.emailSync++;
          state.emailSyncAccounts = Array.isArray(value.accounts)
            ? value.accounts.map((status) => (isDynamicRecord(status) ? status.accountId : null))
            : [];
        }
        if (isDynamicRecord(value) && value.type === "email-changed") state.email++;
        if (isDynamicRecord(value) && value.type === "email-templates-changed") state.emailTemplates++;
        if (isDynamicRecord(value) && value.type === "library-folders-changed") state.marked = true;
        for (const wake of waiters) wake();
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      const until = (ready: () => boolean) =>
        new Promise<boolean>((resolveReady) => {
          if (ready()) return resolveReady(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveReady(false);
          }, 5_000);
          const wake = () => {
            if (!ready()) return;
            clearTimeout(timer);
            waiters.delete(wake);
            resolveReady(true);
          };
          waiters.add(wake);
        });
      socket.send(
        JSON.stringify({
          type: "agent-event-scope",
          includeConversations: false,
          capabilities: [CHAT_COLORS_CAPABILITY, LIBRARY_FOLDERS_EVENTS_CAPABILITY, ...capabilities],
        }),
      );
      const ready = await until(() => state.declared);
      return { socket, state, ready, until };
    };
    const listening = await openTurnLimitsSocket([HOST_TURN_LIMITS_EVENTS_CAPABILITY]);
    const older = await openTurnLimitsSocket([]);
    const adminSet = await call("POST", HOST_TURN_LIMITS_ROUTES.update, {
      token: adaToken,
      json: { turnLimit: 32, agentTaskLimit: 8 },
      ...v9,
    });
    const heard = await listening.until(() => listening.state.changed === 1);
    for (const listener of agentEventListeners) listener({ type: "library-folders-changed" });
    const olderMarked = await older.until(() => older.state.marked);
    listening.socket.close();
    older.socket.close();
    check(
      "a change of the limits reaches a member socket that has the events capability, and not an older socket",
      listening.ready && older.ready && heard && olderMarked && older.state.changed === 0,
      JSON.stringify({ listening: listening.state, older: older.state }),
    );
    const creditsListening = await openTurnLimitsSocket([OPENBOT_CREDITS_EVENTS_CAPABILITY]);
    const creditsOlder = await openTurnLimitsSocket([]);
    for (const listener of agentEventListeners) listener({ type: "openbot-credits-changed" });
    const creditsHeard = await creditsListening.until(() => creditsListening.state.credits === 1);
    for (const listener of agentEventListeners) listener({ type: "library-folders-changed" });
    const creditsOlderMarked = await creditsOlder.until(() => creditsOlder.state.marked);
    creditsListening.socket.close();
    creditsOlder.socket.close();
    check(
      "a credits change reaches a member socket that has the credits events capability, and not an older socket",
      creditsListening.ready &&
        creditsOlder.ready &&
        creditsHeard &&
        creditsOlderMarked &&
        creditsOlder.state.credits === 0,
      JSON.stringify({ listening: creditsListening.state, older: creditsOlder.state }),
    );
    // Email sync and template socket checks were removed in the 0.88 rebase; email is not in the merged Team API.
    const reloaded = new HostTurnLimitsPreferenceStore(hostTurnLimitsPath, () => 8);
    await runCauseEffect(reloaded.load());
    const chosen = { turnLimit: 32, automaticTurnLimit: 8, agentTaskLimit: 8, defaultAgentTaskLimit: 4 };
    check(
      "an admin sets limits above the automatic one, the file keeps them, and agents on the default get 8",
      adminSet.status === 200 &&
        isDeepStrictEqual(adminSet.body, chosen) &&
        isDeepStrictEqual(reloaded.get(), chosen) &&
        reloaded.agentTaskLimit() === 8,
      summary(adminSet),
    );
    const unlimitedSet = await call("POST", HOST_TURN_LIMITS_ROUTES.update, {
      token: adaToken,
      json: { turnLimit: "unlimited", agentTaskLimit: 64 },
      ...v9,
    });
    const reloadedUnlimited = new HostTurnLimitsPreferenceStore(hostTurnLimitsPath, () => 8);
    await runCauseEffect(reloadedUnlimited.load());
    const unlimited = { turnLimit: "unlimited", automaticTurnLimit: 8, agentTaskLimit: 64, defaultAgentTaskLimit: 4 };
    check(
      "an admin sets no total limit and 64 for each agent, and the file keeps them",
      unlimitedSet.status === 200 &&
        isDeepStrictEqual(unlimitedSet.body, unlimited) &&
        isDeepStrictEqual(reloadedUnlimited.get(), unlimited) &&
        reloadedUnlimited.turnLimit() === "unlimited",
      summary(unlimitedSet),
    );
    const adminReset = await call("POST", HOST_TURN_LIMITS_ROUTES.update, {
      token: adaToken,
      json: { turnLimit: null, agentTaskLimit: null },
      ...v9,
    });
    check(
      "an admin returns both limits to their defaults",
      adminReset.status === 200 && isDeepStrictEqual(adminReset.body, automatic),
      summary(adminReset),
    );
  }

  // Email routes are not in the merged Team API (email capability false), so the email check block was removed in the 0.88 rebase.

  {
    const v10 = {
      capabilities: [HOST_AGENT_LIMIT_CAPABILITY, LARGE_AGENT_LISTS_CAPABILITY],
      protocol: TEAM_PROTOCOL_V10,
    };
    const defaults = { limit: null, defaultLimit: 100, agentCount: 3 };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const adminRead = await call("POST", HOST_AGENT_LIMIT_ROUTES.settings, { token: adaToken, json: {}, ...v10 });
    check(
      "the host advertises host-agent-limit-v1 and large-agent-lists-v1, and an admin reads the default agent limit",
      JSON.stringify(compatibility.body).includes(HOST_AGENT_LIMIT_CAPABILITY) &&
        JSON.stringify(compatibility.body).includes(LARGE_AGENT_LISTS_CAPABILITY) &&
        adminRead.status === 200 &&
        isDeepStrictEqual(adminRead.body, defaults),
      summary(adminRead),
    );
    const unsupported = await call("POST", HOST_AGENT_LIMIT_ROUTES.settings, {
      token: adaToken,
      json: {},
      capabilities: [],
      protocol: TEAM_PROTOCOL_V10,
    });
    const memberRead = await call("POST", HOST_AGENT_LIMIT_ROUTES.settings, { token: bobToken, json: {}, ...v10 });
    const memberSet = await call("POST", HOST_AGENT_LIMIT_ROUTES.update, {
      token: bobToken,
      json: { limit: 300 },
      ...v10,
    });
    check(
      "a member cannot read or set the agent limit, and a client without host-agent-limit-v1 gets 400",
      unsupported.status === 400 &&
        errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        isDeepStrictEqual(hostAgentLimit.get(), defaults),
      [summary(unsupported), summary(memberRead), summary(memberSet)],
    );
    const outOfRange = await Promise.all(
      [{ limit: 0 }, { limit: 501 }, { limit: 2.5 }, { limit: "300" }, {}].map((json) =>
        call("POST", HOST_AGENT_LIMIT_ROUTES.update, { token: adaToken, json, ...v10 }),
      ),
    );
    check(
      "the host refuses an agent limit outside 1 to 500 and saves nothing",
      outOfRange.every((reply) => reply.status === 400) &&
        isDeepStrictEqual(hostAgentLimit.get(), defaults) &&
        !existsSync(hostAgentLimitPath),
      outOfRange.map(summary),
    );
    const adminSet = await call("POST", HOST_AGENT_LIMIT_ROUTES.update, {
      token: adaToken,
      json: { limit: 300 },
      ...v10,
    });
    const reloaded = new HostAgentLimitPreferenceStore(hostAgentLimitPath);
    await runCauseEffect(reloaded.load());
    check(
      "an admin sets 300 agents, and the file keeps it",
      adminSet.status === 200 &&
        isDeepStrictEqual(adminSet.body, { limit: 300, defaultLimit: 100, agentCount: 3 }) &&
        reloaded.agentLimit() === 300,
      summary(adminSet),
    );

    const openAgentListSocket = async (capabilities: string[], token = bobToken) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const state: { declared: boolean; closeCode: number | null; largestAgentList: number } = {
        declared: false,
        closeCode: null,
        largestAgentList: 0,
      };
      const listWaiters = new Set<() => void>();
      const closed = new Promise<void>((resolveClosed) =>
        socket.addEventListener(
          "close",
          (event) => {
            state.closeCode = event.code;
            resolveClosed();
          },
          { once: true },
        ),
      );
      const declared = new Promise<void>((resolveDeclared) =>
        socket.addEventListener("message", (message) => {
          const value = JSON.parse(String(message.data));
          if (isDynamicRecord(value) && value.type === "chat-colors-changed") {
            state.declared = true;
            resolveDeclared();
          }
          const listed = isDynamicRecord(value) ? (value.agents ?? value.bots) : undefined;
          if (Array.isArray(listed)) {
            state.largestAgentList = Math.max(state.largestAgentList, listed.length);
            for (const wake of listWaiters) wake();
          }
        }),
      );
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      socket.send(
        JSON.stringify({
          type: "agent-event-scope",
          includeConversations: false,
          capabilities: [CHAT_COLORS_CAPABILITY, ...capabilities],
        }),
      );
      await Promise.race([declared, closed]);
      const listsAtLeast = (count: number) =>
        new Promise<boolean>((resolveList) => {
          if (state.largestAgentList >= count) return resolveList(true);
          const timer = setTimeout(() => {
            listWaiters.delete(wake);
            resolveList(false);
          }, 5_000);
          const wake = () => {
            if (state.largestAgentList < count) return;
            clearTimeout(timer);
            listWaiters.delete(wake);
            resolveList(true);
          };
          listWaiters.add(wake);
        });
      return { socket, state, closed, listsAtLeast };
    };

    hostAgentCount = 101;
    const olderRequest = await call("GET", TEAM_API_ROUTES.identity, { token: bobToken });
    const olderV10Request = await call("GET", TEAM_API_ROUTES.identity, {
      token: bobToken,
      capabilities: [HOST_AGENT_LIMIT_CAPABILITY],
      protocol: TEAM_PROTOCOL_V10,
    });
    const newerRequest = await call("GET", TEAM_API_ROUTES.identity, { token: bobToken, ...v10 });
    const compatibilityAbove = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const olderShareMessage = await call("POST", TEAM_API_ROUTES.agent.messages("agent-missing"), {
      token: bobToken,
      json: { text: "shared" },
    });
    const olderSocket = await openAgentListSocket([]);
    const newerSocket = await openAgentListSocket([LARGE_AGENT_LISTS_CAPABILITY]);
    check(
      "above 100 agents, a client without large-agent-lists-v1 gets update required and its event socket closes, but can still send a shared message; a newer client keeps working",
      errorIs(olderRequest, 426, sourceText("error.team.clientUpdateRequired")) &&
        field(olderRequest.body, "code") === "client_update_required" &&
        errorIs(olderV10Request, 426, sourceText("error.team.clientUpdateRequired")) &&
        newerRequest.status === 200 &&
        compatibilityAbove.status === 200 &&
        olderShareMessage.status !== 426 &&
        olderSocket.state.closeCode === 1008 &&
        !olderSocket.state.declared &&
        newerSocket.state.declared &&
        newerSocket.state.closeCode === null,
      JSON.stringify({
        older: summary(olderRequest),
        olderV10: summary(olderV10Request),
        newer: summary(newerRequest),
        olderShareMessage: summary(olderShareMessage),
        olderSocket: olderSocket.state,
        newerSocket: newerSocket.state,
      }),
    );
    newerSocket.socket.close();
    await newerSocket.closed;

    const largeList = await openAgentListSocket([...TEAM_CURRENT_CAPABILITIES], adaToken);
    const manyAgents = Array.from({ length: 150 }, (_, index) =>
      agent(`agent-many-${index}`, `Many ${index}`, "claude", "claude-sonnet-4-5"),
    );
    for (const listener of agentEventListeners) listener({ type: "agents-changed", agents: manyAgents });
    const heardManyAgents = await largeList.listsAtLeast(150);
    largeList.socket.close();
    await largeList.closed;
    check(
      "the host sends a list of 150 agents to a client with large-agent-lists-v1",
      largeList.state.declared && heardManyAgents,
      JSON.stringify(largeList.state),
    );

    hostAgentCount = 100;
    const olderAtLimit = await call("GET", TEAM_API_ROUTES.identity, { token: bobToken });
    hostAgentCount = 3;
    const adminReset = await call("POST", HOST_AGENT_LIMIT_ROUTES.update, {
      token: adaToken,
      json: { limit: null },
      ...v10,
    });
    check(
      "with 100 agents an older client still works, and an admin returns the agent limit to the default",
      olderAtLimit.status === 200 && adminReset.status === 200 && isDeepStrictEqual(adminReset.body, defaults),
      [summary(olderAtLimit), summary(adminReset)],
    );
  }

  {
    const v10 = { capabilities: [HOST_VOICE_MODEL_CAPABILITY], protocol: TEAM_PROTOCOL_V10 };
    const route = HOST_VOICE_MODEL_ROUTES;
    const modelOf = (body: Json, modelId: string) =>
      list(field(body, "models")).find((model) => field(model, "modelId") === modelId);
    const unsupported = await call("POST", route.settings, {
      token: adaToken,
      json: {},
      capabilities: [],
      protocol: TEAM_PROTOCOL_V10,
    });
    const memberRead = await call("POST", route.settings, { token: bobToken, json: {}, ...v10 });
    const memberChange = await call("POST", route.change, {
      token: bobToken,
      json: { action: "select", modelId: "whisper-turbo" },
      ...v10,
    });
    check(
      "a member cannot read or change the server speech model, and a client without host-voice-model-v1 gets 400",
      unsupported.status === 400 &&
        errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberChange, 403, sourceText("error.team.adminRequired")) &&
        callsOf("setVoiceSettings").length === 0,
      [summary(unsupported), summary(memberRead), summary(memberChange)],
    );
    const adminRead = await call("POST", route.settings, { token: adaToken, json: {}, ...v10 });
    const models = list(field(adminRead.body, "models"));
    check(
      "an admin reads the selected speech model and only the models that the server downloads",
      adminRead.status === 200 &&
        field(adminRead.body, "modelId") === DEFAULT_VOICE_SETTINGS.modelId &&
        models.length === LOCAL_VOICE_MODEL_IDS.length &&
        models.every((model) => isLocalVoiceModelId(field(model, "modelId")) && field(model, "phase") === "missing"),
      summary(adminRead),
    );
    const cloudChoice = await call("POST", route.change, {
      token: adaToken,
      json: { action: "select", modelId: "groq-whisper-large-v3" },
      ...v10,
    });
    check(
      "the host refuses a cloud model as the server speech model and saves nothing",
      cloudChoice.status === 400 && callsOf("setVoiceSettings").length === 0,
      summary(cloudChoice),
    );
    const selected = await call("POST", route.change, {
      token: adaToken,
      json: { action: "select", modelId: "whisper-turbo" },
      ...v10,
    });
    check(
      "an admin selects the server speech model, and the host saves it with the old language",
      selected.status === 200 &&
        field(selected.body, "modelId") === "whisper-turbo" &&
        fakeVoiceModels.getSettings().modelId === "whisper-turbo" &&
        fakeVoiceModels.getSettings().language === DEFAULT_VOICE_SETTINGS.language,
      summary(selected),
    );
    const download = await call("POST", route.change, {
      token: adaToken,
      json: { action: "download", modelId: "whisper-turbo" },
      ...v10,
    });
    check(
      "the download route answers when the download starts, not when it ends",
      download.status === 200 &&
        field(modelOf(download.body, "whisper-turbo"), "phase") === "downloading" &&
        callsOf("downloadVoiceModel").length === 1 &&
        fakeVoiceModels.listenerCount("modelStatus") === 0,
      summary(download),
    );
    const cancelled = await call("POST", route.change, {
      token: adaToken,
      json: { action: "cancel", modelId: "whisper-turbo" },
      ...v10,
    });
    check(
      "an admin stops the download of the server speech model",
      cancelled.status === 200 && field(modelOf(cancelled.body, "whisper-turbo"), "phase") === "missing",
      summary(cancelled),
    );
    fakeVoiceModels.set("whisper-turbo", "ready", 100);
    const removed = await call("POST", route.change, {
      token: adaToken,
      json: { action: "remove", modelId: "whisper-turbo" },
      ...v10,
    });
    check(
      "an admin removes a downloaded server speech model",
      removed.status === 200 &&
        field(modelOf(removed.body, "whisper-turbo"), "phase") === "missing" &&
        isDeepStrictEqual(callsOf("removeVoiceModel"), [["whisper-turbo"]]),
      summary(removed),
    );
  }

  {
    const v10 = { capabilities: [HOST_SIGNAL_HOME_CAPABILITY], protocol: TEAM_PROTOCOL_V10 };
    const route = HOST_SIGNAL_HOME_ROUTES;
    const latencyOf = (body: Json, id: string) =>
      field(
        list(field(body, "homes")).find((home) => field(home, "id") === id),
        "latencyMs",
      );
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const unsupported = await call("POST", route.settings, {
      token: adaToken,
      json: {},
      capabilities: [],
      protocol: TEAM_PROTOCOL_V10,
    });
    const memberRead = await call("POST", route.settings, { token: bobToken, json: {}, ...v10 });
    const memberChange = await call("POST", route.update, { token: bobToken, json: { home: "au" }, ...v10 });
    check(
      "the host advertises host-signal-home-v1; a member reads the Signal servers but cannot choose one, and a client without the capability gets 400",
      JSON.stringify(compatibility.body).includes(HOST_SIGNAL_HOME_CAPABILITY) &&
        unsupported.status === 400 &&
        memberRead.status === 200 &&
        list(field(memberRead.body, "homes")).length === 3 &&
        errorIs(memberChange, 403, sourceText("error.team.adminRequired")) &&
        callsOf("followSignalHome").length === 0,
      [summary(unsupported), summary(memberRead), summary(memberChange)],
    );
    const adminRead = await call("POST", route.settings, { token: adaToken, json: {}, ...v10 });
    check(
      "an admin reads each Signal server with the latency that the host measures once a minute, and no latency for a server that does not answer",
      adminRead.status === 200 &&
        field(adminRead.body, "preferred") === null &&
        field(adminRead.body, "current") === "a" &&
        typeof latencyOf(adminRead.body, "a") === "number" &&
        typeof latencyOf(adminRead.body, "au") === "number" &&
        latencyOf(adminRead.body, "sg") === null &&
        callsOf("signalHealth").filter(([url]) => url === "https://signal-a.test/health/ready").length === 4,
      summary(adminRead),
    );
    const unknown = await call("POST", route.update, { token: adaToken, json: { home: "eu" }, ...v10 });
    const invalid = await call("POST", route.update, { token: adaToken, json: { home: "Not a home" }, ...v10 });
    check(
      "the host refuses a Signal server that the account service does not list, and saves nothing",
      unknown.status === 400 &&
        invalid.status === 400 &&
        !existsSync(signalHomePreferencePath) &&
        callsOf("followSignalHome").length === 0,
      [summary(unknown), summary(invalid)],
    );
    const chosen = await call("POST", route.update, { token: adaToken, json: { home: "au" }, ...v10 });
    check(
      "an admin chooses a Signal server; the host saves it, moves to it, and answers with the new server in use",
      chosen.status === 200 &&
        field(chosen.body, "preferred") === "au" &&
        field(chosen.body, "current") === "au" &&
        hostSignalHome.preferred() === "au" &&
        JSON.parse(readFileSync(signalHomePreferencePath, "utf8")).home === "au" &&
        callsOf("followSignalHome").length === 1,
      summary(chosen),
    );
    const reloaded = new HostSignalHomeService({
      path: signalHomePreferencePath,
      fetch: async () => new Response("{}", { status: 200 }),
      listHomes: () => Effect.succeed([]),
      currentHome: () => null,
      followHome: () => Effect.void,
    });
    await Effect.runPromise(reloaded.load());
    const automatic = await call("POST", route.update, { token: adaToken, json: { home: null }, ...v10 });
    check(
      "the choice stays after a restart, and an admin returns the server to the automatic Signal server",
      reloaded.preferred() === "au" &&
        automatic.status === 200 &&
        field(automatic.body, "preferred") === null &&
        field(automatic.body, "current") === "a" &&
        callsOf("followSignalHome").length === 2,
      summary(automatic),
    );
  }

  {
    const capabilities = [AGENT_FOLDERS_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const projects = join(root, "projects");
    mkdirSync(join(projects, "app", "build"), { recursive: true });
    mkdirSync(join(projects, ".hidden"), { recursive: true });
    mkdirSync(join(root, "workspaces", "agent-ada"), { recursive: true });
    mkdirSync(join(root, "BINDER", "Shared"), { recursive: true });
    writeFileSync(join(projects, "notes.txt"), "not a folder\n");
    const app = realpathSync(join(projects, "app"));
    const build = realpathSync(join(projects, "app", "build"));
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-folders-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_FOLDERS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(AGENT_FOLDERS_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    const writes = callsOf("updateAgentFolders").length;
    const unsupported = await call("POST", AGENT_FOLDERS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      protocol: TEAM_PROTOCOL_V9,
    });
    check(
      "the folder routes without the capability get 400 agentFoldersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentFoldersUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", AGENT_FOLDERS_ROUTES.read, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      ...v9,
    });
    const memberBrowse = await call("POST", AGENT_FOLDERS_ROUTES.browse, {
      token: bobToken,
      json: { agentId: "agent-ada", path: null },
      ...v9,
    });
    const memberAdd = await call("POST", AGENT_FOLDERS_ROUTES.add, {
      token: bobToken,
      json: { agentId: "agent-ada", path: app },
      ...v9,
    });
    check(
      "a member cannot read, browse or change the folders of an agent",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberBrowse, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberAdd, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgentFolders").length === writes,
      [summary(memberRead), summary(memberBrowse), summary(memberAdd)],
    );
    const browse = await call("POST", AGENT_FOLDERS_ROUTES.browse, {
      token: adaToken,
      json: { agentId: "agent-ada", path: projects },
      ...v9,
    });
    check(
      "an admin lists the folders in a host folder, without files and hidden folders",
      browse.status === 200 &&
        field(browse.body, "path") === realpathSync(projects) &&
        field(browse.body, "parentPath") === realpathSync(root) &&
        isDeepStrictEqual(field(browse.body, "entries"), [{ name: "app", path: app }]) &&
        field(browse.body, "truncated") === false,
      summary(browse),
    );
    const home = await call("POST", AGENT_FOLDERS_ROUTES.browse, {
      token: adaToken,
      json: { agentId: "agent-ada", path: null },
      ...v9,
    });
    const gone = await call("POST", AGENT_FOLDERS_ROUTES.browse, {
      token: adaToken,
      json: { agentId: "agent-ada", path: join(projects, "gone") },
      ...v9,
    });
    check(
      "a browse without a path lists the home folder, names the home folder and the start disk, and a missing folder gets 404 folderUnavailable",
      home.status === 200 &&
        field(home.body, "path") === realpathSync(homedir()) &&
        field(home.body, "home") === realpathSync(homedir()) &&
        startDisk(field(home.body, "volumes")) &&
        errorIs(gone, 404, sourceText("error.team.folderUnavailable")),
      [summary(home).status, field(home.body, "volumes"), summary(gone)],
    );
    const added = await call("POST", AGENT_FOLDERS_ROUTES.add, {
      token: adaToken,
      json: { agentId: "agent-ada", path: app },
      ...v9,
    });
    const readBack = await call("POST", AGENT_FOLDERS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      ...v9,
    });
    check(
      "an admin adds a host folder through the agent writer and reads it back",
      added.status === 200 &&
        field(added.body, "outcome") === "added" &&
        isDeepStrictEqual(field(readBack.body, "folders"), [{ path: app, found: true }]) &&
        isDeepStrictEqual(callsOf("updateAgentFolders").at(-1), [{ agentId: "agent-ada", additionalFolders: [app] }]),
      [summary(added), summary(readBack)],
    );
    const covered = await call("POST", AGENT_FOLDERS_ROUTES.add, {
      token: adaToken,
      json: { agentId: "agent-ada", path: build },
      ...v9,
    });
    const userData = await call("POST", AGENT_FOLDERS_ROUTES.add, {
      token: adaToken,
      json: { agentId: "agent-ada", path: join(root, "user-data") },
      ...v9,
    });
    const file = await call("POST", AGENT_FOLDERS_ROUTES.add, {
      token: adaToken,
      json: { agentId: "agent-ada", path: join(projects, "notes.txt") },
      ...v9,
    });
    check(
      "the host does not add a folder in an added folder, the app data, or a file, and writes nothing",
      field(covered.body, "outcome") === "covered" &&
        field(covered.body, "coverage", "reason") === "in-folder" &&
        field(userData.body, "refusal") === "protected" &&
        field(file.body, "refusal") === "missing" &&
        callsOf("updateAgentFolders").length === writes + 1,
      [summary(covered), summary(userData), summary(file)],
    );
    const excluded = await call("POST", AGENT_FOLDERS_ROUTES.exclude, {
      token: adaToken,
      json: { agentId: "agent-ada", path: build },
      ...v9,
    });
    const outside = await call("POST", AGENT_FOLDERS_ROUTES.exclude, {
      token: adaToken,
      json: { agentId: "agent-ada", path: projects },
      ...v9,
    });
    const included = await call("POST", AGENT_FOLDERS_ROUTES.include, {
      token: adaToken,
      json: { agentId: "agent-ada", path: build },
      ...v9,
    });
    check(
      "an admin excludes a folder in an added folder and includes it again; a folder outside is refused",
      field(excluded.body, "outcome") === "excluded" &&
        isDeepStrictEqual(field(excluded.body, "list", "excluded"), [build]) &&
        field(outside.body, "refusal") === "outside" &&
        field(included.body, "outcome") === "included" &&
        isDeepStrictEqual(field(included.body, "list", "excluded"), []),
      [summary(excluded), summary(outside), summary(included)],
    );
    const removed = await call("POST", AGENT_FOLDERS_ROUTES.remove, {
      token: adaToken,
      json: { agentId: "agent-ada", path: app },
      ...v9,
    });
    check(
      "an admin removes the added folder",
      field(removed.body, "outcome") === "removed" &&
        isDeepStrictEqual(field(removed.body, "list", "folders"), []) &&
        isDeepStrictEqual(callsOf("updateAgentFolders").at(-1), [{ agentId: "agent-ada", additionalFolders: [] }]),
      summary(removed),
    );
    const missing = await call("POST", AGENT_FOLDERS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-none" },
      ...v9,
    });
    const hidden = await call("POST", AGENT_FOLDERS_ROUTES.add, {
      token: adaToken,
      json: { agentId: "agent-pi", path: app },
      capabilities,
      protocol: 6,
    });
    check(
      "an unknown agent and an agent that the client protocol does not show get 404, and the host writes nothing",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hidden, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgentFolders").length === writes + 4,
      [summary(missing), summary(hidden)],
    );
    const emptyPath = await call("POST", AGENT_FOLDERS_ROUTES.add, {
      token: adaToken,
      json: { agentId: "agent-ada", path: "" },
      ...v9,
    });
    check(
      "an empty folder path gets 400, and the host writes nothing",
      emptyPath.status === 400 && callsOf("updateAgentFolders").length === writes + 4,
      summary(emptyPath),
    );
  }

  // ---- Agent runs (runs-v1) ----
  {
    const v9 = { capabilities: [AGENT_RUNS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const runs = await call("GET", TEAM_API_ROUTES.runs, { token: bobToken, ...v9 });
    check(
      "a member reads the recorded agent runs, newest first",
      runs.status === 200 &&
        list(field(runs.body, "runs")).length === 1 &&
        field(field(runs.body, "runs", 0), "id") === "run-1" &&
        field(field(runs.body, "runs", 0), "status") === "succeeded" &&
        callsOf("listRuns").length === 1,
      summary(runs),
    );
    const unknownAgent = await call("GET", `${TEAM_API_ROUTES.runs}?agentId=agent-nope`, {
      token: bobToken,
      ...v9,
    });
    const badStatus = await call("GET", `${TEAM_API_ROUTES.runs}?status=bogus`, { token: bobToken, ...v9 });
    const unsupported = await call("GET", TEAM_API_ROUTES.runs, { token: bobToken });
    check(
      "an unknown agent gets 404 agentNotFound, a bad status gets 400, and a client without agent-runs gets 400 agentRunsUnsupported",
      errorIs(unknownAgent, 404, sourceText("error.team.agentNotFound")) &&
        badStatus.status === 400 &&
        errorIs(unsupported, 400, sourceText("error.team.agentRunsUnsupported")),
      [summary(unknownAgent), summary(badStatus), summary(unsupported)],
    );
  }

  // ---- Agent commentary (commentary-v1) ----
  {
    const v9 = { capabilities: [COMPANY_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const commentary = await call("GET", TEAM_API_ROUTES.commentary, { token: bobToken, ...v9 });
    check(
      "a member reads the recorded agent commentary, newest first",
      commentary.status === 200 &&
        list(field(commentary.body, "commentary")).length === 1 &&
        field(field(commentary.body, "commentary", 0), "id") === "commentary-1" &&
        field(field(commentary.body, "commentary", 0), "type") === "complaint" &&
        callsOf("listCommentary").length === 1,
      summary(commentary),
    );
    const unknownAgent = await call("GET", `${TEAM_API_ROUTES.commentary}?agentId=agent-nope`, {
      token: bobToken,
      ...v9,
    });
    const badType = await call("GET", `${TEAM_API_ROUTES.commentary}?type=bogus`, { token: bobToken, ...v9 });
    const unsupported = await call("GET", TEAM_API_ROUTES.commentary, { token: bobToken });
    check(
      "an unknown agent gets 404 agentNotFound, a bad type gets 400, and a client without company-v1 gets 400 companyUnsupported",
      errorIs(unknownAgent, 404, sourceText("error.team.agentNotFound")) &&
        badType.status === 400 &&
        errorIs(unsupported, 400, sourceText("error.team.companyUnsupported")),
      [summary(unknownAgent), summary(badType), summary(unsupported)],
    );
  }

  // ---- Company (company-v1, division-v1, team-v1) ----
  {
    // The B3 contract route needs the contract capability offered, as a protocol 9 client
    // offers it; without it the host answers companyUnsupported (400).
    const capabilities = [COMPANY_CAPABILITY, COMPANY_CONTRACT_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises company-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(COMPANY_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(COMPANY_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    const unsupported = await call("POST", DIVISION_ROUTES.create, {
      token: owner.sessionToken,
      json: { name: "Nope" },
      protocol: TEAM_PROTOCOL_V9,
    });
    check(
      "the company routes without the capability get 400 companyUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.companyUnsupported")),
      summary(unsupported),
    );
    const memberCreate = await call("POST", DIVISION_ROUTES.create, {
      token: bobToken,
      json: { name: "Nope" },
      ...v9,
    });
    check(
      "a member cannot create a division",
      errorIs(memberCreate, 403, sourceText("error.team.companyAdminRequired")),
      summary(memberCreate),
    );
    const companyRead = await call("POST", COMPANY_ROUTES.read, {
      token: bobToken,
      json: {},
      ...v9,
    });
    check(
      "a member reads the seeded company",
      companyRead.status === 200 &&
        field(companyRead.body, "name") === "E2E Server" &&
        field(companyRead.body, "prefix") === "e2eserver" &&
        field(companyRead.body, "status") === "active",
      summary(companyRead),
    );
    const emptyPolicies = await call("POST", BUDGET_POLICY_ROUTES.list, {
      token: bobToken,
      json: {},
      ...v9,
    });
    check(
      "a member reads no budget policies on a fresh company",
      emptyPolicies.status === 200 && list(field(emptyPolicies.body, "policies")).length === 0,
      summary(emptyPolicies),
    );
    const savedPolicies = await call("POST", BUDGET_POLICY_ROUTES.save, {
      token: adaToken,
      json: { policies: [{ scopeKind: "ceo", budgetMonthlyCents: 5000 }] },
      ...v9,
    });
    check(
      "an admin saves a CEO budget policy and the company total becomes the sum of the policies",
      savedPolicies.status === 200 &&
        list(field(savedPolicies.body, "policies")).length === 1 &&
        field(field(savedPolicies.body, "policies", 0), "scopeKind") === "ceo" &&
        field(field(savedPolicies.body, "policies", 0), "budgetMonthlyCents") === 5000,
      summary(savedPolicies),
    );
    const companyAfterSave = await call("POST", COMPANY_ROUTES.read, {
      token: bobToken,
      json: {},
      ...v9,
    });
    check(
      "the company budget total follows the saved policies",
      companyAfterSave.status === 200 && field(companyAfterSave.body, "budgetMonthlyCents") === 5000,
      summary(companyAfterSave),
    );
    const badPolicy = await call("POST", BUDGET_POLICY_ROUTES.save, {
      token: adaToken,
      json: { policies: [{ scopeKind: "division-shared", budgetMonthlyCents: 100 }] },
      ...v9,
    });
    const memberSave = await call("POST", BUDGET_POLICY_ROUTES.save, {
      token: bobToken,
      json: { policies: [{ scopeKind: "ceo", budgetMonthlyCents: 100 }] },
      ...v9,
    });
    check(
      "a division policy without a division gets 400, and a member cannot save policies",
      badPolicy.status === 400 && errorIs(memberSave, 403, sourceText("error.team.companyAdminRequired")),
      [summary(badPolicy), summary(memberSave)],
    );
    const created = await call("POST", DIVISION_ROUTES.create, {
      token: adaToken,
      json: { name: "Engineering", description: "Builds the product." },
      ...v9,
    });
    check(
      "an admin creates a division",
      created.status === 200 &&
        typeof field(created.body, "id") === "string" &&
        field(created.body, "name") === "Engineering" &&
        field(created.body, "status") === "active",
      summary(created),
    );
    const divisionId = String(field(created.body, "id"));
    const teamCreated = await call("POST", TEAM_ORG_ROUTES.create, {
      token: adaToken,
      json: { name: "Core", divisionId },
      ...v9,
    });
    check(
      "an admin creates a team under the division",
      teamCreated.status === 200 &&
        field(teamCreated.body, "divisionId") === divisionId &&
        field(teamCreated.body, "name") === "Core",
      summary(teamCreated),
    );
    const teamId = String(field(teamCreated.body, "id"));
    const divisions = await call("POST", DIVISION_ROUTES.list, {
      token: bobToken,
      json: {},
      ...v9,
    });
    const teams = await call("POST", TEAM_ORG_ROUTES.list, {
      token: bobToken,
      json: {},
      ...v9,
    });
    const renamed = await call("POST", COMPANY_ROUTES.update, {
      token: adaToken,
      json: { name: "E2E Company" },
      ...v9,
    });
    const readBack = await call("POST", COMPANY_ROUTES.read, {
      token: adaToken,
      json: {},
      ...v9,
    });
    check(
      "a member reads the divisions and teams back, and an admin renames the company",
      divisions.status === 200 &&
        list(field(divisions.body, "divisions")).some((entry) => field(entry, "id") === divisionId) &&
        teams.status === 200 &&
        list(field(teams.body, "teams")).some((entry) => field(entry, "id") === teamId) &&
        renamed.status === 200 &&
        field(renamed.body, "name") === "E2E Company" &&
        field(readBack.body, "name") === "E2E Company",
      [summary(divisions), summary(teams), summary(renamed), summary(readBack)],
    );
    const adaAssigned = await call("POST", TEAM_ORG_ROUTES.memberAssign, {
      token: adaToken,
      json: { teamId, principalType: "agent", principalId: "agent-ada" },
      ...v9,
    });
    const oscarAssigned = await call("POST", TEAM_ORG_ROUTES.memberAssign, {
      token: adaToken,
      json: { teamId, principalType: "agent", principalId: "agent-oc" },
      ...v9,
    });
    // A member with no stored human role keeps its grants when its org role changes (Q2): Ada
    // has none, so the org role edit below must not invent a preset for her.
    const adaRole = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: adaToken,
      json: { principalType: "agent", principalId: "agent-ada", orgRole: "member" },
      ...v9,
    });
    const adaGrants = await call("POST", COMPANY_ROUTES.grants, {
      token: adaToken,
      json: { principalType: "agent", principalId: "agent-ada" },
      ...v9,
    });
    const oscarArchived = await call("POST", COMPANY_ROUTES.memberArchive, {
      token: adaToken,
      json: { principalType: "agent", principalId: "agent-oc" },
      ...v9,
    });
    const org = await call("POST", COMPANY_ROUTES.org, {
      token: bobToken,
      json: {},
      ...v9,
    });
    const orgAgents = list(field(org.body, "agents"));
    check(
      "a terminated agent never appears in the org chart, and an org role edit without a stored human role leaves the grants alone",
      adaAssigned.status === 200 &&
        oscarAssigned.status === 200 &&
        adaRole.status === 200 &&
        adaGrants.status === 200 &&
        list(field(adaGrants.body, "grants")).length === 0 &&
        oscarArchived.status === 200 &&
        field(oscarArchived.body, "status") === "archived" &&
        org.status === 200 &&
        orgAgents.some((entry) => field(entry, "agentId") === "agent-ada") &&
        !orgAgents.some((entry) => field(entry, "agentId") === "agent-oc"),
      [
        summary(adaAssigned),
        summary(oscarAssigned),
        summary(adaRole),
        summary(adaGrants),
        summary(oscarArchived),
        summary(org),
      ],
    );
    // G1 (blocker Fase 3): the division-v1 and team-v1 wire codecs carry no `humanRole`,
    // so a member row in a division list or a team list has no role. The remote decode
    // path normalizes a missing `humanRole` to null. These checks run the decode
    // directly on the real wire response body, plus the route itself through the
    // harness call. The harness has no live remote client, so the full poison chain
    // through `ensureCompatibility` is not proven here. The live lab run proves it.
    const divisionMembers = await call("POST", DIVISION_ROUTES.members, {
      token: bobToken,
      json: { divisionId },
      ...v9,
    });
    const divisionWireRows = list(field(divisionMembers.body, "members"));
    let divisionDecoded: ReturnType<typeof decodeRemoteCompanyMemberList> | null = null;
    let divisionDecodeError: unknown = null;
    try {
      divisionDecoded = decodeRemoteCompanyMemberList(divisionMembers.body);
    } catch (error) {
      divisionDecodeError = error;
    }
    check(
      "a division member row without humanRole decodes, with the role normalized to null",
      divisionMembers.status === 200 &&
        divisionWireRows.some((row) => field(row, "principalId") === "agent-ada") &&
        divisionWireRows.every((row) => field(row, "humanRole") === undefined) &&
        divisionDecodeError === null &&
        divisionDecoded?.members.some((row) => row.principalId === "agent-ada" && row.humanRole === null) === true,
      [summary(divisionMembers), divisionWireRows.length, divisionDecodeError],
    );
    const teamMembers = await call("POST", TEAM_ORG_ROUTES.members, {
      token: bobToken,
      json: { teamId },
      ...v9,
    });
    const teamWireRows = list(field(teamMembers.body, "members"));
    let teamDecoded: ReturnType<typeof decodeRemoteCompanyMemberList> | null = null;
    let teamDecodeError: unknown = null;
    try {
      teamDecoded = decodeRemoteCompanyMemberList(teamMembers.body);
    } catch (error) {
      teamDecodeError = error;
    }
    check(
      "a team member row without humanRole decodes, with the role normalized to null",
      teamMembers.status === 200 &&
        teamWireRows.some((row) => field(row, "principalId") === "agent-ada") &&
        teamWireRows.every((row) => field(row, "humanRole") === undefined) &&
        teamDecodeError === null &&
        teamDecoded?.members.some((row) => row.principalId === "agent-ada" && row.humanRole === null) === true,
      [summary(teamMembers), teamWireRows.length, teamDecodeError],
    );
    const withRoleRows = (divisionDecoded?.members ?? []).map((row) => ({ ...row, humanRole: "viewer" }));
    let withRoleDecoded: ReturnType<typeof decodeRemoteCompanyMemberList> | null = null;
    let withRoleError: unknown = null;
    try {
      withRoleDecoded = decodeRemoteCompanyMemberList({ members: withRoleRows, total: withRoleRows.length });
    } catch (error) {
      withRoleError = error;
    }
    check(
      "a member row with humanRole decodes and keeps its role",
      withRoleRows.length > 0 &&
        withRoleError === null &&
        withRoleDecoded?.members.every((row) => row.humanRole === "viewer") === true,
      [withRoleRows.length, withRoleError],
    );
    const orgAfterMembers = await call("POST", COMPANY_ROUTES.org, {
      token: bobToken,
      json: {},
      ...v9,
    });
    let orgDecoded: ReturnType<typeof decodeRemoteCompanyOrg> | null = null;
    let orgDecodeError: unknown = null;
    try {
      orgDecoded = decodeRemoteCompanyOrg(orgAfterMembers.body);
    } catch (error) {
      orgDecodeError = error;
    }
    check(
      "a division-members decode followed by a team-members decode and an org() decode all succeed",
      divisionDecodeError === null &&
        teamDecodeError === null &&
        orgAfterMembers.status === 200 &&
        orgDecodeError === null &&
        orgDecoded !== null,
      [summary(orgAfterMembers), orgDecodeError],
    );
    const firstDecodedRow = divisionDecoded?.members[0];
    const invalidPayload =
      firstDecodedRow === undefined
        ? { members: [], total: 0 }
        : { members: [{ ...firstDecodedRow, humanRole: "ceo" }], total: 1 };
    let invalidListRejected = false;
    let invalidRowRejected = false;
    try {
      decodeRemoteCompanyMemberList(invalidPayload);
    } catch {
      invalidListRejected = true;
    }
    try {
      decodeRemoteCompanyMember(
        firstDecodedRow === undefined ? { humanRole: "ceo" } : { ...firstDecodedRow, humanRole: "ceo" },
      );
    } catch {
      invalidRowRejected = true;
    }
    check(
      "a member row with an invalid humanRole is still rejected",
      firstDecodedRow !== undefined && invalidListRejected && invalidRowRejected,
      [invalidListRejected, invalidRowRejected],
    );
    const viewerInvite = await call("POST", COMPANY_ROUTES.inviteCreate, {
      token: adaToken,
      json: { allowedJoinTypes: "human", humanRole: "viewer" },
      ...v9,
    });
    const viewerToken = field(viewerInvite.body, "token");
    assert.ok(typeof viewerToken === "string", "the viewer invite has no token.");
    // acceptInvite has no Team API route (Q5), so the check calls the service directly.
    const accepted = await runCauseEffect(
      company.acceptInvite({
        token: viewerToken,
        requestIp: "127.0.0.1",
        requestingPrincipalId: String(bobId),
      }),
    );
    const membersAfterAccept = await call("POST", COMPANY_ROUTES.members, {
      token: adaToken,
      json: {},
      ...v9,
    });
    const bobMember = list(field(membersAfterAccept.body, "members")).find(
      (entry) => field(entry, "principalId") === bobId,
    );
    const grantKeys = async (): Promise<string[]> => {
      const reply = await call("POST", COMPANY_ROUTES.grants, {
        token: adaToken,
        json: { principalType: "user", principalId: String(bobId) },
        ...v9,
      });
      return list(field(reply.body, "grants"))
        .map((grant) => String(field(grant, "permissionKey")))
        .sort();
    };
    const viewerGrants = await grantKeys();
    const bobPromoted = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: adaToken,
      json: { principalType: "user", principalId: String(bobId), orgRole: "team_lead" },
      ...v9,
    });
    const grantsAfterOrgRole = await grantKeys();
    const bobOperator = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: adaToken,
      json: { principalType: "user", principalId: String(bobId), humanRole: "operator" },
      ...v9,
    });
    const grantsAfterOperator = await grantKeys();
    const bobCleared = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: adaToken,
      json: { principalType: "user", principalId: String(bobId), humanRole: null },
      ...v9,
    });
    const bobDemoted = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: adaToken,
      json: { principalType: "user", principalId: String(bobId), orgRole: "member" },
      ...v9,
    });
    const grantsAfterCleared = await grantKeys();
    check(
      "a viewer who joins by invite keeps the viewer grants when the org role changes, follows a stored human role change, and keeps its grants when the role is cleared",
      viewerInvite.status === 200 &&
        accepted.request.status === "approved" &&
        field(bobMember, "humanRole") === "viewer" &&
        viewerGrants.join(",") === "company.view,members.view" &&
        bobPromoted.status === 200 &&
        grantsAfterOrgRole.join(",") === "company.view,members.view" &&
        bobOperator.status === 200 &&
        grantsAfterOperator.join(",") ===
          "agents.create,company.invite,company.view,division.manage,members.view,tasks.assign,team.manage" &&
        bobCleared.status === 200 &&
        bobDemoted.status === 200 &&
        grantsAfterCleared.join(",") === grantsAfterOperator.join(","),
      [
        summary(viewerInvite),
        accepted.request.status,
        field(bobMember, "humanRole"),
        viewerGrants,
        summary(bobPromoted),
        grantsAfterOrgRole,
        summary(bobOperator),
        grantsAfterOperator,
        summary(bobCleared),
        summary(bobDemoted),
        grantsAfterCleared,
      ],
    );
    // G-U2-2 (R1e): a remote PATCH of an agent carries its placement through the agent route
    // (transport whitelist, host decoder, store), and the org chart reads the manager back.
    const placementPatch = await call("PATCH", TEAM_API_ROUTES.agent.one("agent-ada"), {
      token: adaToken,
      json: { reportsToAgentId: "agent-oc", divisionId, teamId },
      ...v9,
    });
    const orgAfterPlacement = await call("POST", COMPANY_ROUTES.org, {
      token: bobToken,
      json: {},
      ...v9,
    });
    const adaNode = list(field(orgAfterPlacement.body, "agents")).find(
      (entry) => field(entry, "agentId") === "agent-ada",
    );
    check(
      "a remote agent PATCH with placement answers 200, writes the placement, and the org chart reads the manager back",
      placementPatch.status === 200 &&
        isDeepStrictEqual(callsOf("updateAgentColor").at(-1), [
          { agentId: "agent-ada", reportsToAgentId: "agent-oc", divisionId, teamId },
        ]) &&
        orgAfterPlacement.status === 200 &&
        field(adaNode, "reportsToAgentId") === "agent-oc",
      [summary(placementPatch), summary(orgAfterPlacement)],
    );
    const placementCleared = await call("PATCH", TEAM_API_ROUTES.agent.one("agent-ada"), {
      token: adaToken,
      json: { reportsToAgentId: null },
      ...v9,
    });
    const orgAfterClear = await call("POST", COMPANY_ROUTES.org, {
      token: bobToken,
      json: {},
      ...v9,
    });
    const adaNodeCleared = list(field(orgAfterClear.body, "agents")).find(
      (entry) => field(entry, "agentId") === "agent-ada",
    );
    check(
      "a remote agent PATCH with a null manager clears it, and the org chart reads it back null",
      placementCleared.status === 200 &&
        orgAfterClear.status === 200 &&
        field(adaNodeCleared, "reportsToAgentId") === null,
      [summary(placementCleared), summary(orgAfterClear)],
    );
    const placementWrites = callsOf("updateAgentColor").length;
    const placementBad = await call("PATCH", TEAM_API_ROUTES.agent.one("agent-ada"), {
      token: adaToken,
      json: { reportsToAgentId: "" },
      ...v9,
    });
    check(
      "a remote agent PATCH with an empty manager id answers 400 and writes nothing",
      placementBad.status === 400 && callsOf("updateAgentColor").length === placementWrites,
      [summary(placementBad)],
    );
    // B2 (R11, D2): one active CEO per company. Ada becomes the CEO, Pia is refused as a
    // second CEO with 409, Ada can be written CEO again as the same principal, and archiving
    // Ada hands the CEO role to Pia in the same transaction. Ada is restored to an active
    // member at the end, so the checks below still see her as they did before this block.
    const adaCeo = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: owner.sessionToken,
      json: { principalType: "agent", principalId: "agent-ada", orgRole: "ceo" },
      ...v9,
    });
    const piaSecondCeo = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: owner.sessionToken,
      json: { principalType: "agent", principalId: "agent-pi", orgRole: "ceo" },
      ...v9,
    });
    const adaCeoAgain = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: owner.sessionToken,
      json: { principalType: "agent", principalId: "agent-ada", orgRole: "ceo" },
      ...v9,
    });
    check(
      "a second active CEO is refused with 409, while the same principal can be written CEO again",
      adaCeo.status === 200 &&
        field(adaCeo.body, "orgRole") === "ceo" &&
        errorIs(piaSecondCeo, 409, sourceText("error.team.companyCeoExists")) &&
        adaCeoAgain.status === 200,
      [summary(adaCeo), summary(piaSecondCeo), summary(adaCeoAgain)],
    );
    const piaMember = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: owner.sessionToken,
      json: { principalType: "agent", principalId: "agent-pi", orgRole: "member" },
      ...v9,
    });
    const adaArchived = await call("POST", COMPANY_ROUTES.memberArchive, {
      token: owner.sessionToken,
      json: {
        principalType: "agent",
        principalId: "agent-ada",
        transferLeadershipTo: { principalType: "agent", principalId: "agent-pi" },
      },
      ...v9,
    });
    const membersAfterTransfer = await call("POST", COMPANY_ROUTES.members, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const adaRow = list(field(membersAfterTransfer.body, "members")).find(
      (entry) => field(entry, "principalId") === "agent-ada",
    );
    const piaRow = list(field(membersAfterTransfer.body, "members")).find(
      (entry) => field(entry, "principalId") === "agent-pi",
    );
    check(
      "archiving the CEO hands the CEO role to the named member in the same transaction",
      piaMember.status === 200 &&
        adaArchived.status === 200 &&
        field(adaArchived.body, "status") === "archived" &&
        membersAfterTransfer.status === 200 &&
        field(adaRow, "status") === "archived" &&
        field(piaRow, "orgRole") === "ceo" &&
        field(piaRow, "status") === "active",
      [summary(piaMember), summary(adaArchived), summary(membersAfterTransfer)],
    );
    // B2 (D2): promoting Pia changes her model and her membership. The first PATCH gives her a
    // manager, the second clears it with the model change, as the CEO is the root.
    const piaManaged = await call("PATCH", TEAM_API_ROUTES.agent.one("agent-pi"), {
      token: owner.sessionToken,
      json: { reportsToAgentId: "agent-ada" },
      ...v9,
    });
    const orgAfterManage = await call("POST", COMPANY_ROUTES.org, {
      token: bobToken,
      json: {},
      ...v9,
    });
    const piaNodeManaged = list(field(orgAfterManage.body, "agents")).find(
      (entry) => field(entry, "agentId") === "agent-pi",
    );
    const piaPromoted = await call("PATCH", TEAM_API_ROUTES.agent.one("agent-pi"), {
      token: owner.sessionToken,
      json: { provider: "codex", model: "gpt-6-luna", reasoningEffort: "low", reportsToAgentId: null },
      ...v9,
    });
    const piaCeo = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: owner.sessionToken,
      json: { principalType: "agent", principalId: "agent-pi", orgRole: "ceo", reportsToMemberId: null },
      ...v9,
    });
    const membersAfterPromote = await call("POST", COMPANY_ROUTES.members, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const piaRowAfterPromote = list(field(membersAfterPromote.body, "members")).find(
      (entry) => field(entry, "principalId") === "agent-pi",
    );
    const orgAfterPromote = await call("POST", COMPANY_ROUTES.org, {
      token: bobToken,
      json: {},
      ...v9,
    });
    const piaNode = list(field(orgAfterPromote.body, "agents")).find((entry) => field(entry, "agentId") === "agent-pi");
    check(
      "promoting an agent changes its model and clears its manager, and its membership becomes the active CEO",
      piaManaged.status === 200 &&
        orgAfterManage.status === 200 &&
        field(piaNodeManaged, "reportsToAgentId") === "agent-ada" &&
        piaPromoted.status === 200 &&
        isDeepStrictEqual(callsOf("updateAgentRuntime").at(-1), [
          {
            agentId: "agent-pi",
            provider: "codex",
            model: "gpt-6-luna",
            reasoningEffort: "low",
            reportsToAgentId: null,
          },
          false,
        ]) &&
        piaCeo.status === 200 &&
        membersAfterPromote.status === 200 &&
        field(piaRowAfterPromote, "orgRole") === "ceo" &&
        field(piaRowAfterPromote, "status") === "active" &&
        field(piaRowAfterPromote, "reportsToMemberId") === null &&
        orgAfterPromote.status === 200 &&
        field(piaNode, "reportsToAgentId") === null,
      [
        summary(piaManaged),
        summary(orgAfterManage),
        summary(piaPromoted),
        summary(piaCeo),
        summary(membersAfterPromote),
        summary(orgAfterPromote),
      ],
    );
    // Ada returns to an active member, so the checks below see her as before this block.
    const adaRestored = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: owner.sessionToken,
      json: { principalType: "agent", principalId: "agent-ada", orgRole: "member", status: "active" },
      ...v9,
    });
    check(
      "restoring an archived member leaves it an active member",
      adaRestored.status === 200 && field(adaRestored.body, "status") === "active",
      [summary(adaRestored)],
    );
    // B3 (D13, contract): contracting Pia records the contract columns, marks her org node
    // contracted with the model, and writes one audit entry.
    const installsBeforePiaContract = callsOf("installSkill").length;
    const piaContracted = await call("POST", COMPANY_CONTRACT_ROUTES.contractCeo, {
      token: owner.sessionToken,
      json: { ceoAgentId: "agent-pi", provider: "codex", model: "gpt-6-luna" },
      ...v9,
    });
    const companyAfterPiaContract = await call("POST", COMPANY_ROUTES.read, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const orgAfterPiaContract = await call("POST", COMPANY_ROUTES.org, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const piaContractNode = list(field(orgAfterPiaContract.body, "agents")).find(
      (entry) => field(entry, "agentId") === "agent-pi",
    );
    check(
      "contracting the CEO fills the contract columns, marks her org node contracted, and records one audit entry",
      piaContracted.status === 200 &&
        companyAfterPiaContract.status === 200 &&
        field(companyAfterPiaContract.body, "ceoAgentId") === "agent-pi" &&
        field(companyAfterPiaContract.body, "ceoProvider") === "codex" &&
        field(companyAfterPiaContract.body, "ceoModel") === "gpt-6-luna" &&
        field(companyAfterPiaContract.body, "ceoContractedAt") !== null &&
        field(companyAfterPiaContract.body, "ceoContractedBy") !== null &&
        orgAfterPiaContract.status === 200 &&
        field(piaContractNode, "isContractedCeo") === true &&
        field(piaContractNode, "contractModel") === "gpt-6-luna" &&
        callsOf("auditContract").length === 1,
      [summary(piaContracted), summary(companyAfterPiaContract), summary(orgAfterPiaContract)],
    );
    // The contract also installs the CEO skill pack on Pia, in the background,
    // so wait for the calls to land before the check.
    const piaPackInstalls = CEO_SKILL_PACK_SLUGS.map((slug) => [
      { agentId: "agent-pi", skillId: ceoSkillPackSkillId(slug) },
    ]);
    const piaPackDeadline = Date.now() + 10_000;
    while (
      callsOf("installSkill").length < installsBeforePiaContract + piaPackInstalls.length &&
      Date.now() < piaPackDeadline
    ) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    check(
      "contracting the CEO installs the CEO skill pack on her, in the background",
      isDeepStrictEqual(callsOf("installSkill").slice(installsBeforePiaContract), piaPackInstalls),
      [callsOf("installSkill").slice(installsBeforePiaContract)],
    );
    // B3 (D13, replace): contracting Ada demotes Pia to a member who reports to Ada, moves the
    // contract columns to Ada, and records a second audit entry. The agent forest follows: Pia
    // reports to Ada in the agent tree.
    const adaContracted = await call("POST", COMPANY_CONTRACT_ROUTES.contractCeo, {
      token: owner.sessionToken,
      json: { ceoAgentId: "agent-ada", provider: "claude", model: "claude-haiku-5-5" },
      ...v9,
    });
    const membersAfterAdaContract = await call("POST", COMPANY_ROUTES.members, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const adaContractRow = list(field(membersAfterAdaContract.body, "members")).find(
      (entry) => field(entry, "principalId") === "agent-ada",
    );
    const piaContractRow = list(field(membersAfterAdaContract.body, "members")).find(
      (entry) => field(entry, "principalId") === "agent-pi",
    );
    const companyAfterAdaContract = await call("POST", COMPANY_ROUTES.read, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const orgAfterAdaContract = await call("POST", COMPANY_ROUTES.org, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const adaContractNode = list(field(orgAfterAdaContract.body, "agents")).find(
      (entry) => field(entry, "agentId") === "agent-ada",
    );
    const piaContractNodeAfter = list(field(orgAfterAdaContract.body, "agents")).find(
      (entry) => field(entry, "agentId") === "agent-pi",
    );
    check(
      "contracting a second CEO demotes the first to a member reporting to the new CEO, moves the contract, and records a second audit entry",
      adaContracted.status === 200 &&
        membersAfterAdaContract.status === 200 &&
        field(adaContractRow, "orgRole") === "ceo" &&
        field(adaContractRow, "status") === "active" &&
        field(piaContractRow, "orgRole") === "member" &&
        field(piaContractRow, "status") === "active" &&
        field(piaContractRow, "reportsToMemberId") === "agent-ada" &&
        companyAfterAdaContract.status === 200 &&
        field(companyAfterAdaContract.body, "ceoAgentId") === "agent-ada" &&
        field(companyAfterAdaContract.body, "ceoProvider") === "claude" &&
        field(companyAfterAdaContract.body, "ceoModel") === "claude-haiku-5-5" &&
        orgAfterAdaContract.status === 200 &&
        field(adaContractNode, "isContractedCeo") === true &&
        field(adaContractNode, "contractModel") === "claude-haiku-5-5" &&
        field(piaContractNodeAfter, "isContractedCeo") !== true &&
        field(piaContractNodeAfter, "reportsToAgentId") === "agent-ada" &&
        callsOf("auditContract").length === 2 &&
        callsOf("updateAgentCompany").some((call) =>
          isDeepStrictEqual(call, [{ agentId: "agent-pi", reportsToAgentId: "agent-ada" }]),
        ),
      [
        summary(adaContracted),
        summary(membersAfterAdaContract),
        summary(companyAfterAdaContract),
        summary(orgAfterAdaContract),
      ],
    );
    // Pia is contracted again, so the checks below see the company as before this block: Pia
    // the CEO, Ada an active member reporting to her.
    const installsBeforePiaRecontract = callsOf("installSkill").length;
    const piaRecontracted = await call("POST", COMPANY_CONTRACT_ROUTES.contractCeo, {
      token: owner.sessionToken,
      json: { ceoAgentId: "agent-pi", provider: "codex", model: "gpt-6-luna" },
      ...v9,
    });
    const membersAfterRestore = await call("POST", COMPANY_ROUTES.members, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const adaRestoreRow = list(field(membersAfterRestore.body, "members")).find(
      (entry) => field(entry, "principalId") === "agent-ada",
    );
    const piaRestoreRow = list(field(membersAfterRestore.body, "members")).find(
      (entry) => field(entry, "principalId") === "agent-pi",
    );
    check(
      "re-contracting the first CEO restores her as the CEO and the second as a member reporting to her",
      piaRecontracted.status === 200 &&
        membersAfterRestore.status === 200 &&
        field(piaRestoreRow, "orgRole") === "ceo" &&
        field(piaRestoreRow, "status") === "active" &&
        field(adaRestoreRow, "orgRole") === "member" &&
        field(adaRestoreRow, "reportsToMemberId") === "agent-pi" &&
        callsOf("auditContract").length === 3,
      [summary(piaRecontracted), summary(membersAfterRestore)],
    );
    // Re-contracting Pia installs the pack on her again, in the background.
    const piaRepackDeadline = Date.now() + 10_000;
    while (
      callsOf("installSkill").length < installsBeforePiaRecontract + piaPackInstalls.length &&
      Date.now() < piaRepackDeadline
    ) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    check(
      "re-contracting the CEO installs the CEO skill pack on her again",
      isDeepStrictEqual(callsOf("installSkill").slice(installsBeforePiaRecontract), piaPackInstalls),
      [callsOf("installSkill").slice(installsBeforePiaRecontract)],
    );
    // G-U2-1 (R1e): the invite mark-sent route, the 34th company route.
    const emailInvite = await call("POST", COMPANY_ROUTES.inviteCreate, {
      token: adaToken,
      json: { allowedJoinTypes: "human", humanRole: "viewer", invitedEmail: "bob@example.com" },
      ...v9,
    });
    const emailInviteId = String(field(emailInvite.body, "invite", "id"));
    const memberMarkSent = await call("POST", COMPANY_ROUTES.inviteMarkSent, {
      token: bobToken,
      json: { inviteId: emailInviteId },
      ...v9,
    });
    const adminMarkSent = await call("POST", COMPANY_ROUTES.inviteMarkSent, {
      token: adaToken,
      json: { inviteId: emailInviteId },
      ...v9,
    });
    const invitesAfterMark = await call("POST", COMPANY_ROUTES.invites, {
      token: adaToken,
      json: {},
      ...v9,
    });
    const markedInvite = list(field(invitesAfterMark.body, "invites")).find(
      (entry) => field(entry, "id") === emailInviteId,
    );
    check(
      "an admin marks an emailed invite sent and reads it back sent, and a member cannot mark it sent",
      emailInvite.status === 200 &&
        errorIs(memberMarkSent, 403, sourceText("error.team.companyAdminRequired")) &&
        adminMarkSent.status === 200 &&
        field(adminMarkSent.body, "deliveryStatus") === "sent" &&
        invitesAfterMark.status === 200 &&
        field(markedInvite, "deliveryStatus") === "sent",
      [summary(emailInvite), summary(memberMarkSent), summary(adminMarkSent), summary(invitesAfterMark)],
    );
    // A deep clean whose server delete fails answers 500 and leaves every organisation row
    // intact (D32, Q4): the company still reads back with the rename above.
    refuseLocalServerDelete = true;
    const failedDeepClean = await call("POST", COMPANY_ROUTES.delete, {
      token: owner.sessionToken,
      json: { mode: "deep-clean" },
      ...v9,
    });
    refuseLocalServerDelete = false;
    const companyAfterFailedDelete = await call("POST", COMPANY_ROUTES.read, {
      token: bobToken,
      json: {},
      ...v9,
    });
    check(
      "a deep clean whose server delete fails answers 500 and leaves the company intact",
      failedDeepClean.status === 500 &&
        companyAfterFailedDelete.status === 200 &&
        field(companyAfterFailedDelete.body, "name") === "E2E Company",
      [summary(failedDeepClean), summary(companyAfterFailedDelete)],
    );
    // G1 (R1d): `memberUpdate` upserts. Ada is a server member with no membership row yet, so
    // this update creates her row from the fields given, with no division or team.
    const adaUpserted = await call("POST", COMPANY_ROUTES.memberUpdate, {
      token: adaToken,
      json: { principalType: "user", principalId: String(adaId), jobTitle: "Brand Strategist", orgRole: "member" },
      ...v9,
    });
    const membersAfterUpsert = await call("POST", COMPANY_ROUTES.members, {
      token: adaToken,
      json: {},
      ...v9,
    });
    const adaMember = list(field(membersAfterUpsert.body, "members")).find(
      (entry) => field(entry, "principalId") === adaId,
    );
    check(
      "memberUpdate creates the membership row of a server member who has none, and listMembers shows it with the given fields",
      adaUpserted.status === 200 &&
        field(adaUpserted.body, "jobTitle") === "Brand Strategist" &&
        field(adaUpserted.body, "orgRole") === "member" &&
        field(adaUpserted.body, "divisionId") === null &&
        field(adaUpserted.body, "teamId") === null &&
        membersAfterUpsert.status === 200 &&
        field(adaMember, "jobTitle") === "Brand Strategist" &&
        field(adaMember, "orgRole") === "member" &&
        field(adaMember, "divisionId") === null &&
        field(adaMember, "teamId") === null,
      [summary(adaUpserted), summary(membersAfterUpsert)],
    );
    // D1 (D32): deleting with mode `archive` archives only: the company reads back
    // archived, and unarchive restores it to active. The deep clean of this host
    // answers 500 by design (the failed check above), so it is not repeated here.
    const archivedDelete = await call("POST", COMPANY_ROUTES.delete, {
      token: owner.sessionToken,
      json: { mode: "archive" },
      ...v9,
    });
    const companyArchived = await call("POST", COMPANY_ROUTES.read, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const unarchived = await call("POST", COMPANY_ROUTES.unarchive, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    const companyActive = await call("POST", COMPANY_ROUTES.read, {
      token: owner.sessionToken,
      json: {},
      ...v9,
    });
    check(
      "deleting with mode archive archives the company and unarchive restores it to active",
      archivedDelete.status === 200 &&
        field(archivedDelete.body, "outcome") === "archived" &&
        companyArchived.status === 200 &&
        field(companyArchived.body, "status") === "archived" &&
        unarchived.status === 200 &&
        field(unarchived.body, "status") === "active" &&
        companyActive.status === 200 &&
        field(companyActive.body, "status") === "active",
      [summary(archivedDelete), summary(companyArchived), summary(unarchived), summary(companyActive)],
    );

    // D1b: a remote deep clean deletes the child server on this computer, after the rows are
    // gone on the joined server. The remote leg here is a stand-in: the host route proves the
    // remote leg over HTTP above, and these checks drive the main app's half, which no HTTP
    // call can reach. The child list holds one child; the fake delete records each call.
    const childServerId = "child-server-1";
    const childServerDeletes: string[] = [];
    let refuseChildServerDelete = false;
    let remoteDeletes = 0;
    const childServers = {
      list: () => ({ servers: [{ serverId: childServerId }] }),
      delete: (serverId: string) =>
        Effect.suspend(() => {
          if (refuseChildServerDelete)
            return Effect.fail({ cause: new Error("The child server delete is refused by the check.") });
          childServerDeletes.push(serverId);
          return Effect.void;
        }),
    };
    const e2eCompanyId = String(field(companyRead.body, "id"));
    const remoteDelete = (outcome: "archived" | "deleted") => async () => {
      remoteDeletes += 1;
      return { outcome, companyId: e2eCompanyId } as const;
    };
    let remoteFailureSeen = false;
    try {
      await deleteRemoteCompany(
        "deep-clean",
        childServerId,
        async () => {
          throw new Error("The joined server refused the delete.");
        },
        childServers,
      );
    } catch {
      remoteFailureSeen = true;
    }
    check(
      "a remote deep clean that the joined server refuses never touches the child server",
      remoteFailureSeen && remoteDeletes === 0 && childServerDeletes.length === 0,
      { remoteDeletes, childServerDeletes },
    );
    const archivedRemote = await deleteRemoteCompany("archive", childServerId, remoteDelete("archived"), childServers);
    check(
      "a remote archive never deletes the child server",
      archivedRemote.outcome === "archived" && remoteDeletes === 1 && childServerDeletes.length === 0,
      { remoteDeletes, childServerDeletes },
    );
    const elsewhereRemote = await deleteRemoteCompany(
      "deep-clean",
      "elsewhere-server",
      remoteDelete("deleted"),
      childServers,
    );
    const noLocalRemote = await deleteRemoteCompany("deep-clean", childServerId, remoteDelete("deleted"), null);
    check(
      "a remote deep clean of a server hosted elsewhere, or with no local servers, leaves this computer's children alone",
      elsewhereRemote.outcome === "deleted" &&
        noLocalRemote.outcome === "deleted" &&
        remoteDeletes === 3 &&
        childServerDeletes.length === 0,
      { remoteDeletes, childServerDeletes },
    );
    const deletedRemote = await deleteRemoteCompany("deep-clean", childServerId, remoteDelete("deleted"), childServers);
    check(
      "a remote deep clean deletes the child server on this computer after the rows are gone",
      deletedRemote.outcome === "deleted" &&
        remoteDeletes === 4 &&
        isDeepStrictEqual(childServerDeletes, [childServerId]),
      { remoteDeletes, childServerDeletes },
    );
    refuseChildServerDelete = true;
    let childFailureMessage: unknown = null;
    try {
      await deleteRemoteCompany("deep-clean", childServerId, remoteDelete("deleted"), childServers);
    } catch (error) {
      childFailureMessage = error instanceof Error ? error.message : String(error);
    }
    refuseChildServerDelete = false;
    check(
      "a remote deep clean whose child delete fails answers with the failure, not a false success",
      remoteDeletes === 5 &&
        childFailureMessage === sourceText("error.team.companyChildServerDeleteFailed") &&
        isDeepStrictEqual(childServerDeletes, [childServerId]),
      { remoteDeletes, childFailureMessage, childServerDeletes },
    );
  }

  // Channel folders are not in the merged Team API, so the channel-folders check block was removed in the 0.88 rebase.

  {
    const v9 = { capabilities: [PROVIDER_ACCOUNT_MODELS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises provider-account-models-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_ACCOUNT_MODELS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_ACCOUNT_MODELS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", PROVIDER_ACCOUNT_MODELS_ROUTES.list, {
      token: adaToken,
      json: {},
      protocol: TEAM_PROTOCOL_V9,
    });
    check(
      "the account models route without the capability gets 400 providersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")),
      summary(unsupported),
    );
    const member = await call("POST", PROVIDER_ACCOUNT_MODELS_ROUTES.list, { token: bobToken, json: {}, ...v9 });
    check(
      "a member cannot read the account models",
      errorIs(member, 403, sourceText("error.team.adminRequired")),
      summary(member),
    );
    const admin = await call("POST", PROVIDER_ACCOUNT_MODELS_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    const { provider: _provider, listing: _listing, ...argonOnWire } = ARGON_MODEL;
    check(
      "an admin reads the models of the second account only, without the provider and the listing",
      admin.status === 200 &&
        isDeepStrictEqual(admin.body, {
          providers: [{ provider: "antigravity", accounts: [{ accountId: ULTRA_ACCOUNT, models: [argonOnWire] }] }],
        }),
      summary(admin),
    );
    const merged = withHostProviderAccountModels(
      {
        providers: [
          {
            provider: "antigravity",
            accounts: ["default", ULTRA_ACCOUNT, FREE_ACCOUNT].map((id) => ({
              id,
              label: null,
              email: null,
              state: "connected" as const,
              message: null,
            })),
          },
        ],
        agents: [],
      },
      decodeHostProviderAccountModels(admin.body),
    );
    const { listing: _clientListing, ...argonOnClient } = ARGON_MODEL;
    check(
      "the client puts the models on the second account and leaves the others as they are",
      isDeepStrictEqual(
        merged.providers[0]?.accounts.map((account) => [account.id, account.models ?? null]),
        [
          ["default", null],
          [ULTRA_ACCOUNT, [argonOnClient]],
          [FREE_ACCOUNT, null],
        ],
      ),
      merged,
    );
  }

  // Provider account usesApiKey marks are not in the merged contracts, so their check block was removed in the 0.88 rebase.

  {
    const v9 = { capabilities: [PROVIDER_ACCOUNT_POOL_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises provider-account-pool-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_ACCOUNT_POOL_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_ACCOUNT_POOL_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.list, {
      token: adaToken,
      json: {},
      protocol: TEAM_PROTOCOL_V9,
    });
    check(
      "the pool route without the capability gets 400 providersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")),
      summary(unsupported),
    );
    const writes = callsOf("setProviderAccountPool").length;
    const memberRead = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.list, { token: bobToken, json: {}, ...v9 });
    const memberUpdate = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.update, {
      token: bobToken,
      json: { provider: "antigravity", enabled: true, leftOut: [] },
      ...v9,
    });
    check(
      "a member cannot read or change the pool, and the host writes nothing",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberUpdate, 403, sourceText("error.team.adminRequired")) &&
        callsOf("setProviderAccountPool").length === writes,
      [summary(memberRead), summary(memberUpdate)],
    );
    const off = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    check(
      "with the pool off, the list has no pool",
      off.status === 200 && isDeepStrictEqual(off.body, { pools: [] }),
      summary(off),
    );
    const badAccount = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.update, {
      token: adaToken,
      json: { provider: "antigravity", enabled: true, leftOut: ["not-an-account"] },
      ...v9,
    });
    check(
      "an account id that is not one gets 400, and the host writes nothing",
      badAccount.status === 400 && callsOf("setProviderAccountPool").length === writes,
      summary(badAccount),
    );
    const refused = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.update, {
      token: adaToken,
      json: { provider: "claude", enabled: true, leftOut: [] },
      ...v9,
    });
    const broken = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.update, {
      token: adaToken,
      json: { provider: "codex", enabled: true, leftOut: [] },
      ...v9,
    });
    check(
      "a refused pool gets 409 with the reason, an unexpected failure stays a generic 500, and the host writes nothing",
      errorIs(refused, 409, "Claude does not support account pools.") &&
        errorIs(broken, 500, sourceText("error.team.requestFailed")) &&
        callsOf("setProviderAccountPool").length === writes,
      [summary(refused), summary(broken)],
    );
    const on = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.update, {
      token: adaToken,
      json: { provider: "antigravity", enabled: true, leftOut: ["default"] },
      ...v9,
    });
    const pooled = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    const expected = { leftOut: ["default"], inUse: ULTRA_ACCOUNT };
    check(
      "an admin turns the pool on with one account left out, and the list gives the pool",
      on.status === 200 &&
        isDeepStrictEqual(callsOf("setProviderAccountPool").at(-1), [
          { provider: "antigravity", enabled: true, leftOut: ["default"] },
        ]) &&
        pooled.status === 200 &&
        isDeepStrictEqual(pooled.body, { pools: [{ provider: "antigravity", ...expected }] }),
      [summary(on), summary(pooled)],
    );
    const decoded = { providers: [], agents: [], pools: decodeHostProviderAccountPools(pooled.body) };
    check(
      "the client decodes the pool",
      isDeepStrictEqual(decoded.pools, [{ provider: "antigravity", pool: expected }]),
      decoded,
    );
    const offAgain = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.update, {
      token: adaToken,
      json: { provider: "antigravity", enabled: false, leftOut: [] },
      ...v9,
    });
    const cleared = await call("POST", PROVIDER_ACCOUNT_POOL_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    check(
      "an admin turns the pool off again",
      offAgain.status === 200 && isDeepStrictEqual(cleared.body, { pools: [] }),
      [summary(offAgain), summary(cleared)],
    );
  }

  // Provider account pool strategies are not in the merged Team API, so their check block was removed in the 0.88 rebase.

  // The live voice account route is not in the merged Team API, so its check block was removed in the 0.88 rebase.

  {
    const v9 = { capabilities: [PROVIDER_ACCOUNT_KEYS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const connect = PROVIDER_ACCOUNT_KEYS_ROUTES.connect;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises provider-account-keys-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_ACCOUNT_KEYS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_ACCOUNT_KEYS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const body = { provider: "cursor", accountId: null, key: ACCOUNT_KEY };
    const unsupported = await call("POST", connect, { token: adaToken, json: body, protocol: TEAM_PROTOCOL_V9 });
    check(
      "the account key route without the capability gets 400 providersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")),
      summary(unsupported),
    );
    const writes = callsOf("connectProviderAccountKey").length;
    const member = await call("POST", connect, { token: bobToken, json: body, ...v9 });
    check(
      "a member cannot give an account a key, and the host saves nothing",
      errorIs(member, 403, sourceText("error.team.adminRequired")) &&
        callsOf("connectProviderAccountKey").length === writes,
      summary(member),
    );
    const noKey = await call("POST", connect, { token: adaToken, json: { ...body, key: "  " }, ...v9 });
    const badAccount = await call("POST", connect, {
      token: adaToken,
      json: { ...body, accountId: "not-an-account" },
      ...v9,
    });
    const longKey = await call("POST", connect, { token: adaToken, json: { ...body, key: "k".repeat(513) }, ...v9 });
    check(
      "an empty key, a key that is too long and an account id that is not one get 400, and the host saves nothing",
      noKey.status === 400 &&
        badAccount.status === 400 &&
        longKey.status === 400 &&
        callsOf("connectProviderAccountKey").length === writes,
      [summary(noKey), summary(badAccount), summary(longKey)],
    );
    const added = await call("POST", connect, { token: adaToken, json: body, ...v9 });
    const replaced = await call("POST", connect, {
      token: adaToken,
      json: { ...body, accountId: ULTRA_ACCOUNT, key: ` ${ACCOUNT_KEY} ` },
      ...v9,
    });
    check(
      "an admin adds an account from a key and gives an account a new key; the answer holds no key",
      added.status === 200 &&
        isDeepStrictEqual(added.body, {}) &&
        replaced.status === 200 &&
        isDeepStrictEqual(callsOf("connectProviderAccountKey").slice(writes), [
          [{ provider: "cursor", accountId: null, keyLength: ACCOUNT_KEY.length }],
          [{ provider: "cursor", accountId: ULTRA_ACCOUNT, keyLength: ACCOUNT_KEY.length }],
        ]),
      [summary(added), summary(replaced)],
    );
    const refused = await call("POST", connect, {
      token: adaToken,
      json: { ...body, key: REFUSED_ACCOUNT_KEY },
      ...v9,
    });
    check(
      "a key that the provider refuses fails with the reason, and the answer does not repeat the key",
      errorIs(refused, 409, sourceText("error.provider.accountKeyRefused", { provider: "Cursor" })) &&
        !JSON.stringify(refused.body).includes(REFUSED_ACCOUNT_KEY),
      summary(refused),
    );
  }

  {
    const v10 = {
      capabilities: [PROVIDER_ACCOUNT_KEYS_CAPABILITY, PROVIDER_ACCOUNT_API_KEYS_CAPABILITY],
      protocol: TEAM_PROTOCOL_V10,
    };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises provider-account-api-keys-v1 to a protocol 10 peer only",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_ACCOUNT_API_KEYS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_ACCOUNT_API_KEYS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const writes = callsOf("connectProviderAccountKey").length;
    const providers = ["codex", "claude", "antigravity"] as const;
    const added = [];
    for (const provider of providers)
      added.push(
        await call("POST", PROVIDER_ACCOUNT_KEYS_ROUTES.connect, {
          token: adaToken,
          json: { provider, accountId: null, key: ACCOUNT_KEY },
          ...v10,
        }),
      );
    check(
      "an admin adds a Codex, a Claude and a Gemini account from an API key; the answers hold no key",
      added.every((answer) => answer.status === 200 && isDeepStrictEqual(answer.body, {})) &&
        isDeepStrictEqual(
          callsOf("connectProviderAccountKey").slice(writes),
          providers.map((provider) => [{ provider, accountId: null, keyLength: ACCOUNT_KEY.length }]),
        ),
      added.map(summary),
    );
  }

  {
    const v9 = { capabilities: [PROVIDER_ACCOUNT_CODE_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const { start, submit, status, cancel } = PROVIDER_ACCOUNT_CODE_ROUTES;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises provider-account-code-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_ACCOUNT_CODE_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_ACCOUNT_CODE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const body = { provider: "codex", accountId: null };
    const account = { provider: "codex", accountId: CODE_ACCOUNT };
    const unsupported = await call("POST", start, { token: adaToken, json: body, protocol: TEAM_PROTOCOL_V9 });
    check(
      "the account code route without the capability gets 400 providersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")),
      summary(unsupported),
    );
    const starts = callsOf("startProviderAccountCodeLogin").length;
    const memberStart = await call("POST", start, { token: bobToken, json: body, ...v9 });
    const memberStatus = await call("POST", status, { token: bobToken, json: account, ...v9 });
    const memberCancel = await call("POST", cancel, { token: bobToken, json: account, ...v9 });
    check(
      "a member cannot start, read or cancel an account code sign-in",
      [memberStart, memberStatus, memberCancel].every((answer) =>
        errorIs(answer, 403, sourceText("error.team.adminRequired")),
      ) &&
        callsOf("startProviderAccountCodeLogin").length === starts &&
        callsOf("cancelProviderAccountSignIn").length === 0,
      [summary(memberStart), summary(memberStatus), summary(memberCancel)],
    );
    const badAccount = await call("POST", start, {
      token: adaToken,
      json: { ...body, accountId: "not-an-account" },
      ...v9,
    });
    const noAccount = await call("POST", status, { token: adaToken, json: body, ...v9 });
    check(
      "an account id that is not one, and a status with no account, get 400",
      badAccount.status === 400 &&
        noAccount.status === 400 &&
        callsOf("startProviderAccountCodeLogin").length === starts,
      [summary(badAccount), summary(noAccount)],
    );
    const noCode = await call("POST", start, { token: adaToken, json: { ...body, provider: "cursor" }, ...v9 });
    check(
      "a provider whose accounts have no code sign-in fails with the reason",
      errorIs(noCode, 409, sourceText("error.provider.noCodeSignIn", { provider: "Cursor" })),
      summary(noCode),
    );
    const started = await call("POST", start, { token: adaToken, json: body, ...v9 });
    const running = await call("POST", status, { token: adaToken, json: account, ...v9 });
    check(
      "an admin starts the code sign-in of a new account: the answer names the account, the page and the code",
      started.status === 200 &&
        isDeepStrictEqual(started.body, {
          accountId: CODE_ACCOUNT,
          start: {
            kind: "code",
            userCode: "ABCD-12345",
            verificationUrl: "https://auth.openai.com/codex/device",
            expiresAt: clock + 900_000,
          },
        }) &&
        isDeepStrictEqual(running.body, { result: null }),
      [summary(started), summary(running)],
    );
    const cancelled = await call("POST", cancel, { token: adaToken, json: account, ...v9 });
    const ended = await call("POST", status, { token: adaToken, json: account, ...v9 });
    const endedError = field(ended.body, "result", "error");
    check(
      "an admin cancels the sign-in; the status then holds a result with a bounded error",
      cancelled.status === 200 &&
        isDeepStrictEqual(cancelled.body, {}) &&
        isDeepStrictEqual(callsOf("cancelProviderAccountSignIn"), [[{ provider: "codex", accountId: CODE_ACCOUNT }]]) &&
        ended.status === 200 &&
        typeof endedError === "string" &&
        endedError.length === 2_000,
      [summary(cancelled), `status ${ended.status}`],
    );
    const pasteCode = "paste-code-e2e-0123456789";
    const claude = { provider: "claude", accountId: CODE_ACCOUNT };
    const memberSubmit = await call("POST", submit, { token: bobToken, json: { ...claude, code: pasteCode }, ...v9 });
    const idle = await call("POST", submit, { token: adaToken, json: { ...claude, code: pasteCode }, ...v9 });
    check(
      "a member cannot submit a code, and a refusal does not quote the code",
      errorIs(memberSubmit, 403, sourceText("error.team.adminRequired")) &&
        idle.status === 409 &&
        !JSON.stringify(idle.body).includes(pasteCode) &&
        callsOf("submitProviderAccountCodeLogin").length === 1,
      [summary(memberSubmit), summary(idle)],
    );
    const pasteStarted = await call("POST", start, {
      token: adaToken,
      json: { provider: "claude", accountId: null },
      ...v9,
    });
    const submitted = await call("POST", submit, { token: adaToken, json: { ...claude, code: pasteCode }, ...v9 });
    check(
      "an admin starts a paste sign-in and submits the code: the host gets it, and no answer carries it",
      isDeepStrictEqual(pasteStarted.body, {
        accountId: CODE_ACCOUNT,
        start: { kind: "paste", verificationUrl: "https://claude.ai/oauth/authorize", expiresAt: clock + 900_000 },
      }) &&
        submitted.status === 200 &&
        isDeepStrictEqual(submitted.body, {}) &&
        isDeepStrictEqual(callsOf("submitProviderAccountCodeLogin").at(-1), [{ ...claude, code: pasteCode }]),
      [summary(pasteStarted), summary(submitted)],
    );
  }

  {
    const capabilities = [AGENT_INSTRUCTIONS_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const workspace = join(root, "workspaces", "agent-ada");
    mkdirSync(workspace, { recursive: true });
    const instructionsPath = join(workspace, "AGENTS.md");
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-instructions-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_INSTRUCTIONS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(AGENT_INSTRUCTIONS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", AGENT_INSTRUCTIONS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      protocol: TEAM_PROTOCOL_V9,
    });
    check(
      "the instructions routes without the capability get 400 agentInstructionsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentInstructionsUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", AGENT_INSTRUCTIONS_ROUTES.read, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      ...v9,
    });
    const memberSave = await call("POST", AGENT_INSTRUCTIONS_ROUTES.save, {
      token: bobToken,
      json: { agentId: "agent-ada", text: "# Member\n", expected: "" },
      ...v9,
    });
    check(
      "a member cannot read or save the instructions of an agent",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSave, 403, sourceText("error.team.adminRequired")) &&
        callsOf("instructionsSaving").length === 0 &&
        !existsSync(instructionsPath),
      [summary(memberRead), summary(memberSave)],
    );
    const empty = await call("POST", AGENT_INSTRUCTIONS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      ...v9,
    });
    check(
      "an admin reads an instruction file that does not exist yet",
      empty.status === 200 && isDeepStrictEqual(empty.body, { fileName: "AGENTS.md", exists: false, text: "" }),
      summary(empty),
    );
    const saved = await call("POST", AGENT_INSTRUCTIONS_ROUTES.save, {
      token: adaToken,
      json: { agentId: "agent-ada", text: "# Ada\nAnswer in Polish.\n", expected: "" },
      ...v9,
    });
    const readBack = await call("POST", AGENT_INSTRUCTIONS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      ...v9,
    });
    const file = { fileName: "AGENTS.md", exists: true, text: "# Ada\nAnswer in Polish.\n" };
    check(
      "an admin saves the file, the host writes it in the workspace, and a read gives the new text",
      saved.status === 200 &&
        isDeepStrictEqual(saved.body, file) &&
        isDeepStrictEqual(readBack.body, file) &&
        readFileSync(instructionsPath, "utf8") === file.text &&
        isDeepStrictEqual(callsOf("instructionsSaved"), [["agent-ada", true]]),
      [summary(saved), summary(readBack)],
    );
    const stale = await call("POST", AGENT_INSTRUCTIONS_ROUTES.save, {
      token: adaToken,
      json: { agentId: "agent-ada", text: "# Stale\n", expected: "" },
      ...v9,
    });
    check(
      "a save from a text that changed gets 409 with the host's sentence, and the file stays",
      errorIs(stale, 409, sourceText("error.agent.instructionsChanged")) &&
        readFileSync(instructionsPath, "utf8") === file.text,
      summary(stale),
    );
    const tooLong = await call("POST", AGENT_INSTRUCTIONS_ROUTES.save, {
      token: adaToken,
      json: { agentId: "agent-ada", text: "x".repeat(32_001), expected: file.text },
      ...v9,
    });
    check(
      "a text longer than the editor saves gets 400, and the file stays",
      tooLong.status === 400 && readFileSync(instructionsPath, "utf8") === file.text,
      summary(tooLong),
    );
    const missing = await call("POST", AGENT_INSTRUCTIONS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-none" },
      ...v9,
    });
    const hidden = await call("POST", AGENT_INSTRUCTIONS_ROUTES.read, {
      token: adaToken,
      json: { agentId: "agent-pi" },
      capabilities,
      protocol: 6,
    });
    check(
      "an unknown agent and an agent that the client protocol does not show get 404",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hidden, 404, sourceText("error.team.agentNotFound")),
      [summary(missing), summary(hidden)],
    );
  }

  // Server recap is not routed in the merged Team API, so its check block was removed in the 0.88 rebase.

  {
    const colorCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_COLORS_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-colors-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_COLORS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(AGENT_COLORS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", AGENT_COLORS_ROUTES.read, { token: bobToken, json: {} });
    check(
      "the colour routes without the capability get 400 agentColorsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentColorsUnsupported")),
      summary(unsupported),
    );
    const empty = await call("POST", AGENT_COLORS_ROUTES.read, {
      token: bobToken,
      json: {},
      capabilities: colorCapabilities,
    });
    check(
      "a member reads an empty list when no agent has a colour",
      empty.status === 200 && isDeepStrictEqual(empty.body, { agents: [] }),
      summary(empty),
    );
    const writes = callsOf("updateAgentColor").length;
    const upperCase = await call("POST", AGENT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", color: "#A1B2C3" },
      capabilities: colorCapabilities,
    });
    const extraField = await call("POST", AGENT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", color: "#a1b2c3", avatarHue: 10 },
      capabilities: colorCapabilities,
    });
    const notShown = await call("POST", AGENT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-pi", color: "#a1b2c3" },
      capabilities: colorCapabilities,
      protocol: 6,
    });
    check(
      "a colour that is not lower-case #rrggbb, an unknown field, or an agent that the protocol does not show is refused, and nothing is written",
      upperCase.status === 400 &&
        extraField.status === 400 &&
        errorIs(notShown, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgentColor").length === writes,
      [summary(upperCase), summary(extraField), summary(notShown)],
    );
    const set = await call("POST", AGENT_COLORS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-pi", color: "#a1b2c3" },
      capabilities: colorCapabilities,
    });
    const readBack = await call("POST", AGENT_COLORS_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities: colorCapabilities,
    });
    const readV6 = await call("POST", AGENT_COLORS_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities: colorCapabilities,
      protocol: 6,
    });
    const expected = { agents: [{ agentId: "agent-pi", color: "#a1b2c3" }] };
    check(
      "a member with manage access sets a colour through the agent writer, and the read leaves out an agent that the protocol does not show",
      set.status === 200 &&
        isDeepStrictEqual(set.body, expected) &&
        isDeepStrictEqual(readBack.body, expected) &&
        isDeepStrictEqual(callsOf("updateAgentColor").at(-1), [{ agentId: "agent-pi", avatarColor: "#a1b2c3" }]) &&
        readV6.status === 200 &&
        isDeepStrictEqual(readV6.body, { agents: [] }),
      [summary(set), summary(readBack), summary(readV6)],
    );
    const removed = await call("POST", AGENT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-pi", color: null },
      capabilities: colorCapabilities,
    });
    check(
      "a null colour removes the colour",
      removed.status === 200 &&
        isDeepStrictEqual(removed.body, { agents: [] }) &&
        isDeepStrictEqual(callsOf("updateAgentColor").at(-1), [{ agentId: "agent-pi", avatarColor: null }]),
      summary(removed),
    );
  }

  {
    const voiceCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_VOICES_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises agent-voices-v1 to a protocol 10 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_VOICES_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(AGENT_VOICES_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const writes = callsOf("updateAgentVoice").length;
    const unsupportedRead = await call("POST", AGENT_VOICES_ROUTES.read, { token: bobToken, json: {} });
    const unsupportedSet = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: { agents: [{ agentId: "agent-ada", live: "cove", spoken: "M2" }] },
    });
    check(
      "the voice routes without the capability get 400 agentVoicesUnsupported, and nothing is written",
      unsupportedRead.status === 400 && unsupportedSet.status === 400 && callsOf("updateAgentVoice").length === writes,
      [summary(unsupportedRead), summary(unsupportedSet)],
    );
    const empty = await call("POST", AGENT_VOICES_ROUTES.read, {
      token: bobToken,
      json: {},
      capabilities: voiceCapabilities,
    });
    check(
      "a member reads an empty list when no agent has a voice",
      empty.status === 200 && isDeepStrictEqual(empty.body, { agents: [] }),
      summary(empty),
    );
    const unknownVoice = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: { agents: [{ agentId: "agent-ada", live: "nova", spoken: null }] },
      capabilities: voiceCapabilities,
    });
    const noVoice = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: { agents: [{ agentId: "agent-ada" }] },
      capabilities: voiceCapabilities,
    });
    const extraField = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: { agents: [{ agentId: "agent-ada", live: "cove", spoken: "M2", gender: "male" }] },
      capabilities: voiceCapabilities,
    });
    const twice = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: {
        agents: [
          { agentId: "agent-ada", live: "cove", spoken: "M2" },
          { agentId: "agent-ada", live: "juniper", spoken: "F1" },
        ],
      },
      capabilities: voiceCapabilities,
    });
    const notShown = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: { agents: [{ agentId: "agent-pi", live: "cove", spoken: "M2" }] },
      capabilities: voiceCapabilities,
      protocol: 6,
    });
    check(
      "an unknown voice, an entry with no voice, an unknown field, an agent named twice, or an agent that the protocol does not show is refused, and nothing is written",
      unknownVoice.status === 400 &&
        noVoice.status === 400 &&
        extraField.status === 400 &&
        twice.status === 400 &&
        errorIs(notShown, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgentVoice").length === writes,
      [summary(unknownVoice), summary(noVoice), summary(extraField), summary(twice), summary(notShown)],
    );
    const set = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: {
        agents: [
          { agentId: "agent-pi", live: "juniper", spoken: "F3" },
          { agentId: "agent-ada", live: null, spoken: "M2" },
        ],
      },
      capabilities: voiceCapabilities,
    });
    const readBack = await call("POST", AGENT_VOICES_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities: voiceCapabilities,
    });
    const readV6 = await call("POST", AGENT_VOICES_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities: voiceCapabilities,
      protocol: 6,
    });
    const byAgent = (value: Json | undefined) =>
      [...list(field(value, "agents"))].sort((left, right) =>
        String(field(left, "agentId")).localeCompare(String(field(right, "agentId"))),
      );
    const expected = [
      { agentId: "agent-ada", live: null, spoken: "M2" },
      { agentId: "agent-pi", live: "juniper", spoken: "F3" },
    ];
    check(
      "a manager sets the voices of several agents in one call, and the read leaves out an agent that the protocol does not show",
      set.status === 200 &&
        isDeepStrictEqual(byAgent(set.body), expected) &&
        isDeepStrictEqual(byAgent(readBack.body), expected) &&
        isDeepStrictEqual(callsOf("updateAgentVoice").slice(writes), [
          [{ agentId: "agent-pi", liveVoice: "juniper", spokenVoice: "F3" }],
          [{ agentId: "agent-ada", liveVoice: null, spokenVoice: "M2" }],
        ]) &&
        readV6.status === 200 &&
        isDeepStrictEqual(readV6.body, { agents: [{ agentId: "agent-ada", live: null, spoken: "M2" }] }),
      [summary(set), summary(readBack), summary(readV6)],
    );
    const partialWrites = callsOf("updateAgentVoice").length;
    const partial = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: { agents: [{ agentId: "agent-pi", spoken: "F1" }] },
      capabilities: voiceCapabilities,
    });
    const partialCalls = callsOf("updateAgentVoice").slice(partialWrites);
    const partialInput = partialCalls[0]?.[0];
    check(
      "an entry with one voice changes only that voice and keeps the other",
      partial.status === 200 &&
        isDeepStrictEqual(byAgent(partial.body), [
          { agentId: "agent-ada", live: null, spoken: "M2" },
          { agentId: "agent-pi", live: "juniper", spoken: "F1" },
        ]) &&
        partialCalls.length === 1 &&
        isDynamicRecord(partialInput) &&
        partialInput.liveVoice === undefined &&
        partialInput.spokenVoice === "F1",
      [summary(partial), partialCalls],
    );

    const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
      TEAM_PROTOCOL_V1_WEBSOCKET,
      `openbot-token.${bobToken}`,
    ]);
    const events: unknown[] = [];
    const waiters = new Set<() => void>();
    socket.addEventListener("message", (message) => {
      const value = JSON.parse(String(message.data));
      if (isDynamicRecord(value) && value.type === "agent-voices-changed") {
        events.push(value);
        for (const wake of waiters) wake();
      }
    });
    await new Promise<void>((resolveOpen, reject) => {
      socket.addEventListener("open", () => resolveOpen(), { once: true });
      socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
    });
    const received = (count: number) =>
      new Promise<boolean>((resolveReceived) => {
        if (events.length >= count) return resolveReceived(true);
        const timer = setTimeout(() => {
          waiters.delete(wake);
          resolveReceived(false);
        }, 5_000);
        const wake = () => {
          if (events.length < count) return;
          clearTimeout(timer);
          waiters.delete(wake);
          resolveReceived(true);
        };
        waiters.add(wake);
      });
    socket.send(
      JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities: voiceCapabilities }),
    );
    const declared = await received(1);
    const cleared = await call("POST", AGENT_VOICES_ROUTES.set, {
      token: adaToken,
      json: {
        agents: [
          { agentId: "agent-ada", live: null, spoken: null },
          { agentId: "agent-pi", live: null, spoken: null },
        ],
      },
      capabilities: voiceCapabilities,
    });
    const changed = await received(2);
    socket.close();
    const lastEvent = events.at(-1);
    check(
      "a socket gets the voices that it can see when it declares agent-voices-v1, and the new list after a change; null voices clear them",
      declared &&
        changed &&
        isDeepStrictEqual(events[0], {
          type: "agent-voices-changed",
          agents: [{ agentId: "agent-ada", live: null, spoken: "M2" }],
        }) &&
        isDeepStrictEqual(lastEvent, { type: "agent-voices-changed", agents: [] }) &&
        cleared.status === 200 &&
        isDeepStrictEqual(cleared.body, { agents: [] }),
      [events, summary(cleared)],
    );
  }

  // ---- Agent profile create (agent-profile-create-v1) ----
  {
    const createCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_PROFILE_CREATE_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-profile-create-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_PROFILE_CREATE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(AGENT_PROFILE_CREATE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const profile = { name: "Chief", description: "Runs the company.", avatarSeed: "ceo-seed", avatarHue: null };
    const writes = callsOf("createAgentProfile").length;
    const unsupported = await call("POST", AGENT_PROFILE_CREATE_ROUTES.create, { token: bobToken, json: profile });
    check(
      "the profile create route without the capability gets 400 profileCreateUnsupported, and nothing is created",
      errorIs(unsupported, 400, sourceText("error.team.profileCreateUnsupported")) &&
        callsOf("createAgentProfile").length === writes,
      summary(unsupported),
    );
    const created = await call("POST", AGENT_PROFILE_CREATE_ROUTES.create, {
      token: bobToken,
      json: profile,
      capabilities: createCapabilities,
    });
    check(
      "a member creates an agent from a profile, without an initial message, and reads the created agent back",
      created.status === 201 &&
        isDeepStrictEqual(created.body, agent("agent-ceo", "Chief", "claude", "claude-sonnet-4-5")) &&
        isDeepStrictEqual(callsOf("createAgentProfile").at(-1), [profile]),
      [summary(created), callsOf("createAgentProfile").at(-1)],
    );
    const withMessage = await call("POST", AGENT_PROFILE_CREATE_ROUTES.create, {
      token: bobToken,
      json: { ...profile, initialMessage: "Hello" },
      capabilities: createCapabilities,
    });
    const emptyDescription = await call("POST", AGENT_PROFILE_CREATE_ROUTES.create, {
      token: bobToken,
      json: { ...profile, description: "   " },
      capabilities: createCapabilities,
    });
    check(
      "an initial message or an empty description is refused, and nothing more is created",
      withMessage.status === 400 &&
        emptyDescription.status === 400 &&
        callsOf("createAgentProfile").length === writes + 1,
      [summary(withMessage), summary(emptyDescription)],
    );
  }

  {
    const chatCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, CHAT_COLORS_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises chat-colors-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CHAT_COLORS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CHAT_COLORS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const writes = callsOf("updateAgentChatColor").length;
    const unsupportedRead = await call("POST", CHAT_COLORS_ROUTES.read, { token: bobToken, json: {} });
    const unsupportedSet = await call("POST", CHAT_COLORS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", color: "#a1b2c3" },
    });
    check(
      "the chat colour routes without the capability get 400 chatColorsUnsupported, and nothing is written",
      errorIs(unsupportedRead, 400, sourceText("error.team.chatColorsUnsupported")) &&
        errorIs(unsupportedSet, 400, sourceText("error.team.chatColorsUnsupported")) &&
        callsOf("updateAgentChatColor").length === writes,
      [summary(unsupportedRead), summary(unsupportedSet)],
    );
    const empty = await call("POST", CHAT_COLORS_ROUTES.read, {
      token: bobToken,
      json: {},
      capabilities: chatCapabilities,
    });
    check(
      "a member reads empty lists when no agent and no member has a chat colour",
      empty.status === 200 && isDeepStrictEqual(empty.body, { agents: [], members: [] }),
      summary(empty),
    );
    const upperCase = await call("POST", CHAT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", color: "#A1B2C3" },
      capabilities: chatCapabilities,
    });
    const extraField = await call("POST", CHAT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", color: "#a1b2c3", avatarColor: "#a1b2c3" },
      capabilities: chatCapabilities,
    });
    const notShown = await call("POST", CHAT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-pi", color: "#a1b2c3" },
      capabilities: chatCapabilities,
      protocol: 6,
    });
    check(
      "a chat colour that is not lower-case #rrggbb, an unknown field, or an agent that the protocol does not show is refused, and nothing is written",
      upperCase.status === 400 &&
        extraField.status === 400 &&
        errorIs(notShown, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgentChatColor").length === writes,
      [summary(upperCase), summary(extraField), summary(notShown)],
    );
    const set = await call("POST", CHAT_COLORS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-pi", color: "#a1b2c3" },
      capabilities: chatCapabilities,
    });
    const readBack = await call("POST", CHAT_COLORS_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities: chatCapabilities,
    });
    const readV6 = await call("POST", CHAT_COLORS_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities: chatCapabilities,
      protocol: 6,
    });
    const expected = { agents: [{ agentId: "agent-pi", color: "#a1b2c3" }], members: [] };
    check(
      "a member with manage access sets a chat colour through the agent writer, the avatar colour does not change, and the read leaves out an agent that the protocol does not show",
      set.status === 200 &&
        isDeepStrictEqual(set.body, expected) &&
        isDeepStrictEqual(readBack.body, expected) &&
        isDeepStrictEqual(callsOf("updateAgentChatColor").at(-1), [{ agentId: "agent-pi", chatColor: "#a1b2c3" }]) &&
        agents.find((item) => item.id === "agent-pi")?.avatarColor === undefined &&
        readV6.status === 200 &&
        isDeepStrictEqual(readV6.body, { agents: [], members: [] }),
      [summary(set), summary(readBack), summary(readV6)],
    );
    const removed = await call("POST", CHAT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-pi", color: null },
      capabilities: chatCapabilities,
    });
    check(
      "a null chat colour removes the chat colour",
      removed.status === 200 &&
        isDeepStrictEqual(removed.body, { agents: [], members: [] }) &&
        isDeepStrictEqual(callsOf("updateAgentChatColor").at(-1), [{ agentId: "agent-pi", chatColor: null }]),
      summary(removed),
    );

    const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
      TEAM_PROTOCOL_V1_WEBSOCKET,
      `openbot-token.${bobToken}`,
    ]);
    const events: unknown[] = [];
    const waiters = new Set<() => void>();
    socket.addEventListener("message", (message) => {
      const value = JSON.parse(String(message.data));
      if (isDynamicRecord(value) && value.type === "chat-colors-changed") {
        events.push(value);
        for (const wake of waiters) wake();
      }
    });
    await new Promise<void>((resolveOpen, reject) => {
      socket.addEventListener("open", () => resolveOpen(), { once: true });
      socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
    });
    const received = (count: number) =>
      new Promise<boolean>((resolveReceived) => {
        if (events.length >= count) return resolveReceived(true);
        const timer = setTimeout(() => {
          waiters.delete(wake);
          resolveReceived(false);
        }, 5_000);
        const wake = () => {
          if (events.length < count) return;
          clearTimeout(timer);
          waiters.delete(wake);
          resolveReceived(true);
        };
        waiters.add(wake);
      });
    socket.send(
      JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities: chatCapabilities }),
    );
    const declared = await received(1);
    await call("POST", CHAT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", color: "#0a0b0c" },
      capabilities: chatCapabilities,
    });
    const changed = await received(2);
    socket.close();
    await call("POST", CHAT_COLORS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", color: null },
      capabilities: chatCapabilities,
    });
    check(
      "a socket gets the list when it declares chat-colors-v1, and the new list after a change",
      declared &&
        changed &&
        isDeepStrictEqual(events.slice(0, 2), [
          { type: "chat-colors-changed", agents: [], members: [] },
          { type: "chat-colors-changed", agents: [{ agentId: "agent-ada", color: "#0a0b0c" }], members: [] },
        ]),
      events,
    );
  }

  {
    const newChatCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_NEW_CHAT_CAPABILITY];
    const writes = callsOf("updateAgent").length;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-new-chat-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_NEW_CHAT_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(AGENT_NEW_CHAT_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const adminRead = await call("POST", AGENT_NEW_CHAT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: newChatCapabilities,
    });
    check(
      "an admin reads the host default for an agent without its own choice",
      adminRead.status === 200 &&
        isDeepStrictEqual(adminRead.body, { allowNewChat: DEFAULT_AGENT_DEFAULTS.allowNewChat }),
      summary(adminRead),
    );
    const unsupported = await call("POST", AGENT_NEW_CHAT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
    });
    check(
      "the new-chat routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", AGENT_NEW_CHAT_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: newChatCapabilities,
    });
    const memberSet = await call("POST", AGENT_NEW_CHAT_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", allowNewChat: true },
      capabilities: newChatCapabilities,
    });
    const invalid = await call("POST", AGENT_NEW_CHAT_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", allowNewChat: null },
      capabilities: newChatCapabilities,
    });
    check(
      "a member cannot read or set new chats, a value that is not a boolean gets 400, and nothing is written",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        invalid.status === 400 &&
        callsOf("updateAgent").length === writes,
      [summary(memberRead), summary(memberSet), summary(invalid)],
    );
    const results: boolean[] = [];
    for (const allowNewChat of [true, false]) {
      const adminSet = await call("POST", AGENT_NEW_CHAT_ROUTES.update, {
        token: adaToken,
        json: { agentId: "agent-ada", allowNewChat },
        capabilities: newChatCapabilities,
      });
      const readBack = await call("POST", AGENT_NEW_CHAT_ROUTES.settings, {
        token: adaToken,
        json: { agentId: "agent-ada" },
        capabilities: newChatCapabilities,
      });
      results.push(
        adminSet.status === 200 &&
          isDeepStrictEqual(adminSet.body, { allowNewChat }) &&
          isDeepStrictEqual(readBack.body, { allowNewChat }) &&
          isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", allowNewChat }]),
      );
    }
    check(
      "an admin turns new chats on and off through the agent writer and reads each value back",
      results.every(Boolean),
      results,
    );
    const missing = await call("POST", AGENT_NEW_CHAT_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-none" },
      capabilities: newChatCapabilities,
    });
    const hiddenSet = await call("POST", AGENT_NEW_CHAT_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-pi", allowNewChat: true },
      capabilities: newChatCapabilities,
      protocol: 6,
    });
    check(
      "an unknown agent and an agent that the client protocol does not show get 404",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenSet, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgent").length === writes + 2,
      [summary(missing), summary(hiddenSet)],
    );
  }

  {
    const planCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_PLAN_CARD_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-plan-card-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_PLAN_CARD_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(AGENT_PLAN_CARD_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const writes = callsOf("updateAgent").length;
    const adminRead = await call("POST", AGENT_PLAN_CARD_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: planCapabilities,
    });
    check(
      "an admin reads the host default plan card setting of an agent without its own",
      adminRead.status === 200 &&
        isDeepStrictEqual(adminRead.body, { quickAcknowledgement: DEFAULT_AGENT_DEFAULTS.quickAcknowledgement }),
      summary(adminRead),
    );
    const unsupported = await call("POST", AGENT_PLAN_CARD_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
    });
    check(
      "the plan card routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", AGENT_PLAN_CARD_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: planCapabilities,
    });
    const memberSet = await call("POST", AGENT_PLAN_CARD_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", quickAcknowledgement: true },
      capabilities: planCapabilities,
    });
    check(
      "a member cannot read or set the plan card",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgent").length === writes,
      [summary(memberRead), summary(memberSet)],
    );
    const notBoolean = await call("POST", AGENT_PLAN_CARD_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", quickAcknowledgement: null },
      capabilities: planCapabilities,
    });
    check(
      "the host refuses a plan card value that is not a boolean, and writes nothing",
      notBoolean.status === 400 && callsOf("updateAgent").length === writes,
      summary(notBoolean),
    );
    const adminOn = await call("POST", AGENT_PLAN_CARD_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", quickAcknowledgement: true },
      capabilities: planCapabilities,
    });
    const readOn = await call("POST", AGENT_PLAN_CARD_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: planCapabilities,
    });
    check(
      "an admin turns on the plan card through the agent writer and reads it back",
      adminOn.status === 200 &&
        isDeepStrictEqual(adminOn.body, { quickAcknowledgement: true }) &&
        isDeepStrictEqual(readOn.body, { quickAcknowledgement: true }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", quickAcknowledgement: true }]),
      [summary(adminOn), summary(readOn)],
    );
    const adminOff = await call("POST", AGENT_PLAN_CARD_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-ada", quickAcknowledgement: false },
      capabilities: planCapabilities,
    });
    const missing = await call("POST", AGENT_PLAN_CARD_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-none" },
      capabilities: planCapabilities,
    });
    check(
      "an admin turns off the plan card, and an unknown agent gets 404",
      adminOff.status === 200 &&
        isDeepStrictEqual(adminOff.body, { quickAcknowledgement: false }) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")),
      [summary(adminOff), summary(missing)],
    );
    const hiddenRead = await call("POST", AGENT_PLAN_CARD_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-pi" },
      capabilities: planCapabilities,
      protocol: 6,
    });
    const hiddenSet = await call("POST", AGENT_PLAN_CARD_ROUTES.update, {
      token: adaToken,
      json: { agentId: "agent-pi", quickAcknowledgement: true },
      capabilities: planCapabilities,
      protocol: 6,
    });
    check(
      "an admin cannot read or set the plan card of an agent that the client protocol does not show",
      errorIs(hiddenRead, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenSet, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgent").length === writes + 2,
      [summary(hiddenRead), summary(hiddenSet)],
    );
  }

  // Agent built-in memory settings are not in the merged Team API, so their check block was removed in the 0.88 rebase.

  // Agent memory source settings are not in the merged Team API, so their check block was removed in the 0.88 rebase.

  {
    const defaultsCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_DEFAULTS_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-defaults-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_DEFAULTS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(AGENT_DEFAULTS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const writes = callsOf("updateAgent").length;
    const unsupported = await call("POST", AGENT_DEFAULTS_ROUTES.settings, { token: adaToken, json: {} });
    check(
      "the agent defaults routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", AGENT_DEFAULTS_ROUTES.settings, {
      token: bobToken,
      json: {},
      capabilities: defaultsCapabilities,
    });
    const memberUpdate = await call("POST", AGENT_DEFAULTS_ROUTES.update, {
      token: bobToken,
      json: { allowAutomation: true },
      capabilities: defaultsCapabilities,
    });
    const memberChoice = await call("POST", AGENT_DEFAULTS_ROUTES.choice, {
      token: bobToken,
      json: { agentIds: ["agent-ada"], setting: "allowAutomation", choice: "on" },
      capabilities: defaultsCapabilities,
    });
    check(
      "a member cannot read or change the agent defaults, and nothing is written",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberUpdate, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberChoice, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgent").length === writes &&
        !existsSync(agentDefaultsPath),
      [summary(memberRead), summary(memberUpdate), summary(memberChoice)],
    );
    const adminRead = await call("POST", AGENT_DEFAULTS_ROUTES.settings, {
      token: adaToken,
      json: {},
      capabilities: defaultsCapabilities,
    });
    const readAgents = list(field(adminRead.body, "agents"));
    check(
      "an admin reads the host defaults, the steer default and the own values of each agent",
      adminRead.status === 200 &&
        isDeepStrictEqual(field(adminRead.body, "defaults"), DEFAULT_AGENT_DEFAULTS) &&
        field(adminRead.body, "busyMessageMode") === "steer" &&
        readAgents.some((agent) => field(agent, "agentId") === "agent-ada"),
      summary(adminRead),
    );
    const hiddenRead = await call("POST", AGENT_DEFAULTS_ROUTES.settings, {
      token: adaToken,
      json: {},
      capabilities: defaultsCapabilities,
      protocol: 6,
    });
    check(
      "the read does not list an agent that the client protocol does not show",
      hiddenRead.status === 200 &&
        readAgents.some((agent) => field(agent, "agentId") === "agent-pi") &&
        !list(field(hiddenRead.body, "agents")).some((agent) => field(agent, "agentId") === "agent-pi"),
      summary(hiddenRead),
    );
    const invalid = await call("POST", AGENT_DEFAULTS_ROUTES.update, {
      token: adaToken,
      json: { planStartAfterMs: 1_234 },
      capabilities: defaultsCapabilities,
    });
    check(
      "the host refuses a plan start time outside the limits, and writes nothing",
      invalid.status === 400 && !existsSync(agentDefaultsPath) && callsOf("agentDefaultsChanged").length === 0,
      summary(invalid),
    );
    const update = await call("POST", AGENT_DEFAULTS_ROUTES.update, {
      token: adaToken,
      json: { allowAutomation: true, planStartAfterMs: null, automationRunsPerHour: 12, busyMessageMode: "queue" },
      capabilities: defaultsCapabilities,
    });
    const stored = existsSync(agentDefaultsPath) ? JSON.parse(readFileSync(agentDefaultsPath, "utf8")) : null;
    const expectedDefaults = {
      ...DEFAULT_AGENT_DEFAULTS,
      allowAutomation: true,
      planStartAfterMs: null,
      automationRunsPerHour: 12,
    };
    check(
      "an admin changes the defaults; the host saves them, keeps the other values and tells the agents once",
      update.status === 200 &&
        isDeepStrictEqual(field(update.body, "defaults"), expectedDefaults) &&
        field(update.body, "busyMessageMode") === "queue" &&
        isDeepStrictEqual(stored, { version: 1, ...expectedDefaults }) &&
        isDeepStrictEqual(busyMessageModePreferences.get(), { mode: "queue" }) &&
        isDeepStrictEqual(callsOf("agentDefaultsChanged"), [[DEFAULT_AGENT_DEFAULTS]]),
      [summary(update), stored],
    );
    const limitOnly = await call("POST", AGENT_DEFAULTS_ROUTES.update, {
      token: adaToken,
      json: { automationRunsPerHour: 20 },
      capabilities: defaultsCapabilities,
    });
    const sameMode = await call("POST", AGENT_DEFAULTS_ROUTES.update, {
      token: adaToken,
      json: { automationRunsPerHour: 20, busyMessageMode: "queue" },
      capabilities: defaultsCapabilities,
    });
    check(
      "each change tells the agents and the open clients (agents-changed); a request that changes nothing does not",
      limitOnly.status === 200 &&
        field(limitOnly.body, "defaults", "automationRunsPerHour") === 20 &&
        sameMode.status === 200 &&
        isDeepStrictEqual(callsOf("agentDefaultsChanged"), [[DEFAULT_AGENT_DEFAULTS], [expectedDefaults]]),
      [summary(limitOnly), summary(sameMode)],
    );
    const steer = await call("POST", AGENT_DEFAULTS_ROUTES.choice, {
      token: adaToken,
      json: { agentIds: ["agent-ada"], setting: "busyMessageMode", choice: "on" },
      capabilities: defaultsCapabilities,
    });
    const ownAda = (body: Json | undefined) =>
      list(field(body, "agents")).find((agent) => field(agent, "agentId") === "agent-ada");
    check(
      "an admin gives an agent its own steer value through the agent writer",
      steer.status === 200 &&
        field(ownAda(steer.body), "busyMessageMode") === "steer" &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", busyMessageMode: "steer" }]),
      summary(steer),
    );
    const followDefault = await call("POST", AGENT_DEFAULTS_ROUTES.choice, {
      token: adaToken,
      json: { agentIds: ["agent-ada"], setting: "busyMessageMode", choice: "default" },
      capabilities: defaultsCapabilities,
    });
    check(
      "the default choice removes the own value, so the agent follows the default again",
      followDefault.status === 200 &&
        field(ownAda(followDefault.body), "busyMessageMode") === null &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", busyMessageMode: null }]),
      summary(followDefault),
    );
    const before = callsOf("updateAgent").length;
    const missing = await call("POST", AGENT_DEFAULTS_ROUTES.choice, {
      token: adaToken,
      json: { agentIds: ["agent-ada", "agent-none"], setting: "allowAutomation", choice: "off" },
      capabilities: defaultsCapabilities,
    });
    const hiddenChoice = await call("POST", AGENT_DEFAULTS_ROUTES.choice, {
      token: adaToken,
      json: { agentIds: ["agent-pi"], setting: "allowAutomation", choice: "off" },
      capabilities: defaultsCapabilities,
      protocol: 6,
    });
    check(
      "a choice that names an unknown agent or an agent that the client protocol does not show gets 404 and writes nothing",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenChoice, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("updateAgent").length === before,
      [summary(missing), summary(hiddenChoice)],
    );
  }

  {
    const fastCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_FAST_MODE_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-fast-mode-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_FAST_MODE_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(AGENT_FAST_MODE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const writes = callsOf("updateAgent").length;
    const unsupported = await call("POST", AGENT_FAST_MODE_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
    });
    check(
      "the fast mode routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")),
      summary(unsupported),
    );
    const models = await call("POST", AGENT_FAST_MODE_ROUTES.models, {
      token: bobToken,
      json: {},
      capabilities: fastCapabilities,
    });
    check(
      "a member reads only the models that have a fast tier, with the tier id",
      models.status === 200 &&
        isDeepStrictEqual(models.body, {
          models: [{ provider: "codex", id: "gpt-fast", fastServiceTier: "priority" }],
        }),
      summary(models),
    );
    const unset = await call("POST", AGENT_FAST_MODE_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: fastCapabilities,
    });
    check(
      "a member reads null for an agent whose fast mode was never set",
      unset.status === 200 && isDeepStrictEqual(unset.body, { fastMode: null }),
      summary(unset),
    );
    const notBoolean = await call("POST", AGENT_FAST_MODE_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", fastMode: null },
      capabilities: fastCapabilities,
    });
    check(
      "the host refuses a fast mode value that is not a boolean, and writes nothing",
      notBoolean.status === 400 && callsOf("updateAgent").length === writes,
      summary(notBoolean),
    );
    const memberOn = await call("POST", AGENT_FAST_MODE_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", fastMode: true },
      capabilities: fastCapabilities,
    });
    const readOn = await call("POST", AGENT_FAST_MODE_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: fastCapabilities,
    });
    check(
      "a member turns on fast mode through the agent writer, and an admin reads it back",
      memberOn.status === 200 &&
        isDeepStrictEqual(memberOn.body, { fastMode: true }) &&
        isDeepStrictEqual(readOn.body, { fastMode: true }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", fastMode: true }]),
      [summary(memberOn), summary(readOn)],
    );
    const memberOff = await call("POST", AGENT_FAST_MODE_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", fastMode: false },
      capabilities: fastCapabilities,
    });
    const missing = await call("POST", AGENT_FAST_MODE_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-none" },
      capabilities: fastCapabilities,
    });
    check(
      "a member turns off fast mode, and an unknown agent gets 404",
      memberOff.status === 200 &&
        isDeepStrictEqual(memberOff.body, { fastMode: false }) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")),
      [summary(memberOff), summary(missing)],
    );
    const hiddenSet = await call("POST", AGENT_FAST_MODE_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-pi", fastMode: true },
      capabilities: fastCapabilities,
      protocol: 6,
    });
    check(
      "a member cannot set the fast mode of an agent that the client protocol does not show",
      errorIs(hiddenSet, 404, sourceText("error.team.agentNotFound")) && callsOf("updateAgent").length === writes + 2,
      summary(hiddenSet),
    );
  }

  {
    const speedCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_SPEED_CAPABILITY];
    const fastCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, AGENT_FAST_MODE_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-speed-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(AGENT_SPEED_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(AGENT_SPEED_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const writes = callsOf("updateAgent").length;
    const unsupported = await call("POST", AGENT_SPEED_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: fastCapabilities,
    });
    check(
      "the speed routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")),
      summary(unsupported),
    );
    const models = await call("POST", AGENT_SPEED_ROUTES.models, {
      token: bobToken,
      json: {},
      capabilities: speedCapabilities,
    });
    const fastModels = await call("POST", AGENT_FAST_MODE_ROUTES.models, {
      token: bobToken,
      json: {},
      capabilities: fastCapabilities,
    });
    check(
      "a member reads the models with a fast tier, with the Ultrafast tier and the Claude model; the older route keeps neither",
      models.status === 200 &&
        isDeepStrictEqual(models.body, {
          models: [
            { provider: "codex", id: "gpt-fast", fastServiceTier: "priority", ultrafastServiceTier: "ultrafast" },
            { provider: "claude", id: "claude-fast", fastServiceTier: "fast" },
          ],
        }) &&
        isDeepStrictEqual(fastModels.body, {
          models: [{ provider: "codex", id: "gpt-fast", fastServiceTier: "priority" }],
        }),
      [summary(models), summary(fastModels)],
    );
    const unknownSpeed = await call("POST", AGENT_SPEED_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", speed: "turbo" },
      capabilities: speedCapabilities,
    });
    check(
      "the host refuses a speed that is not standard, fast or ultrafast, and writes nothing",
      unknownSpeed.status === 400 && callsOf("updateAgent").length === writes,
      summary(unknownSpeed),
    );
    const ultra = await call("POST", AGENT_SPEED_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", speed: "ultrafast" },
      capabilities: speedCapabilities,
    });
    const readUltra = await call("POST", AGENT_SPEED_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: speedCapabilities,
    });
    const readUltraOld = await call("POST", AGENT_FAST_MODE_ROUTES.settings, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: fastCapabilities,
    });
    check(
      "a member sets Ultrafast through the agent writer; the speed route reads it, the older route reads fast mode on",
      ultra.status === 200 &&
        isDeepStrictEqual(ultra.body, { speed: "ultrafast" }) &&
        isDeepStrictEqual(readUltra.body, { speed: "ultrafast" }) &&
        isDeepStrictEqual(readUltraOld.body, { fastMode: true }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", fastMode: true, ultrafast: true }]),
      [summary(ultra), summary(readUltra), summary(readUltraOld)],
    );
    const oldFast = await call("POST", AGENT_FAST_MODE_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", fastMode: true, ultrafast: true },
      capabilities: fastCapabilities,
    });
    const readFast = await call("POST", AGENT_SPEED_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: speedCapabilities,
    });
    check(
      "the older fast-mode route sets only Fast, so Ultrafast ends",
      oldFast.status === 200 &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", fastMode: true }]) &&
        isDeepStrictEqual(readFast.body, { speed: "fast" }),
      [summary(oldFast), summary(readFast)],
    );
    const standard = await call("POST", AGENT_SPEED_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-ada", speed: "standard" },
      capabilities: speedCapabilities,
    });
    const missing = await call("POST", AGENT_SPEED_ROUTES.settings, {
      token: bobToken,
      json: { agentId: "agent-none" },
      capabilities: speedCapabilities,
    });
    check(
      "a member sets Standard, and an unknown agent gets 404",
      standard.status === 200 &&
        isDeepStrictEqual(standard.body, { speed: "standard" }) &&
        isDeepStrictEqual(callsOf("updateAgent").at(-1), [{ agentId: "agent-ada", fastMode: false }]) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")),
      [summary(standard), summary(missing)],
    );
    const hiddenSet = await call("POST", AGENT_SPEED_ROUTES.update, {
      token: bobToken,
      json: { agentId: "agent-pi", speed: "fast" },
      capabilities: speedCapabilities,
      protocol: 6,
    });
    check(
      "a member cannot set the speed of an agent that the client protocol does not show",
      errorIs(hiddenSet, 404, sourceText("error.team.agentNotFound")) && callsOf("updateAgent").length === writes + 3,
      summary(hiddenSet),
    );
  }

  {
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises model-steering-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(MODEL_STEERING_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(MODEL_STEERING_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", MODEL_STEERING_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY],
    });
    check(
      "the steering models route without the capability gets 400 modelVisibilityUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.modelVisibilityUnsupported")),
      summary(unsupported),
    );
    const steering = await call("POST", MODEL_STEERING_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, MODEL_STEERING_CAPABILITY],
    });
    const released = await call("GET", TEAM_API_ROUTES.agents.models, {
      token: bobToken,
      capabilities: [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, MODEL_STEERING_CAPABILITY],
    });
    check(
      "the released model list does not carry steersTurns",
      released.status === 200 &&
        list(released.body).some((model) => field(model, "id") === "steering-agent/default") &&
        list(released.body).every((model) => field(model, "steersTurns") === undefined),
      summary(released),
    );
    const inputsV10 = { capabilities: [AGENT_MODEL_INPUTS_CAPABILITY], protocol: TEAM_PROTOCOL_V10 };
    const inputsCompatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const inputsOlder = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const inputs = await call("POST", AGENT_MODEL_INPUTS_ROUTES.list, { token: bobToken, json: {}, ...inputsV10 });
    const withoutInputs = await call("POST", AGENT_MODEL_INPUTS_ROUTES.list, {
      token: bobToken,
      json: {},
      protocol: TEAM_PROTOCOL_V10,
    });
    check(
      "the host advertises agent-model-inputs-v1 to a protocol 10 peer only, and a client without it gets 400",
      list(field(inputsCompatibility.body, "capabilities")).includes(AGENT_MODEL_INPUTS_CAPABILITY) &&
        inputsOlder.status === 200 &&
        !list(field(inputsOlder.body, "capabilities")).includes(AGENT_MODEL_INPUTS_CAPABILITY) &&
        errorIs(withoutInputs, 400, sourceText("error.team.modelVisibilityUnsupported")),
      [summary(inputsCompatibility), summary(inputsOlder), summary(withoutInputs)],
    );
    check(
      "a member reads the image input of each OpenCode model that the OpenCode catalog lists, and the released model list keeps its fields",
      inputs.status === 200 &&
        isDeepStrictEqual(inputs.body, {
          models: [
            { provider: "opencode", id: "opencode/glm-5.3-flash-free", inputs: ["image"] },
            { provider: "opencode", id: "opencode/seaglass-alpha-free", inputs: [] },
          ],
        }) &&
        list(released.body).every((model) => field(model, "inputs") === undefined),
      [summary(inputs), summary(released)],
    );
    check(
      "a member reads only the custom agent models that steer",
      steering.status === 200 &&
        isDeepStrictEqual(steering.body, { models: [{ provider: "acp", id: "steering-agent/default" }] }),
      summary(steering),
    );
  }

  {
    const visibilityCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, MODEL_VISIBILITY_CAPABILITY];
    const keptCapabilities = [...visibilityCapabilities, MODEL_VISIBILITY_KEPT_CAPABILITY];
    const ada = agents.find((item) => item.id === "agent-ada");
    assert.ok(ada, "agent-ada is missing.");
    const backups = ada.backupModels;
    ada.backupModels = { automatic: true, order: [{ provider: "codex", model: "gpt-standard" }] };
    const hide = await call("POST", MODEL_VISIBILITY_ROUTES.update, {
      token: adaToken,
      json: { provider: "codex", shown: [] },
      capabilities: visibilityCapabilities,
    });
    const unsupported = await call("POST", MODEL_VISIBILITY_KEPT_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: visibilityCapabilities,
    });
    const kept = await call("POST", MODEL_VISIBILITY_KEPT_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: keptCapabilities,
    });
    const listing = await call("POST", MODEL_VISIBILITY_ROUTES.listing, {
      token: bobToken,
      json: {},
      capabilities: keptCapabilities,
    });
    const released = await call("GET", TEAM_API_ROUTES.agents.models, {
      token: bobToken,
      capabilities: keptCapabilities,
    });
    const ids = list(released.body).map((model) => field(model, "id"));
    check(
      "a turned-off model that an agent uses stays in the model list, and only model-visibility-kept-v1 marks it",
      hide.status === 200 &&
        errorIs(unsupported, 400, sourceText("error.team.modelVisibilityUnsupported")) &&
        kept.status === 200 &&
        isDeepStrictEqual(kept.body, { models: [{ provider: "codex", id: "gpt-standard" }] }) &&
        listing.status === 200 &&
        list(field(listing.body, "models")).every((entry) => field(entry, "id") !== "gpt-standard") &&
        released.status === 200 &&
        ids.includes("gpt-standard") &&
        !ids.includes("gpt-fast") &&
        list(released.body).every((model) => field(model, "listing") === undefined),
      [summary(hide), summary(unsupported), summary(kept), summary(listing), summary(released)],
    );
    const reset = await call("POST", MODEL_VISIBILITY_ROUTES.update, {
      token: adaToken,
      json: { provider: "codex", shown: null },
      capabilities: visibilityCapabilities,
    });
    if (backups) ada.backupModels = backups;
    else delete ada.backupModels;
    const none = await call("POST", MODEL_VISIBILITY_KEPT_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: keptCapabilities,
    });
    check(
      "after a reset no model is kept",
      reset.status === 200 && none.status === 200 && isDeepStrictEqual(none.body, { models: [] }),
      [summary(reset), summary(none)],
    );
  }

  {
    const sourceCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, PROVIDER_MODEL_SOURCE_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises provider-model-source-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_MODEL_SOURCE_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_MODEL_SOURCE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", PROVIDER_MODEL_SOURCE_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY],
    });
    check(
      "the model sources route without the capability gets 400 providerModelSourceUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providerModelSourceUnsupported")),
      summary(unsupported),
    );
    agentStatus = {
      ...NO_STATUS,
      providers: [
        {
          id: "codex",
          state: "available",
          version: "0.169.0",
          message: null,
          modelSource: { kind: "provider", name: "Ollama" },
        },
        { id: "claude", state: "available", version: "2.1.0", message: null },
        { id: "opencode", state: "available", version: "2.3.0", message: null, modelSource: { kind: "catalog" } },
      ],
    };
    try {
      const sources = await call("POST", PROVIDER_MODEL_SOURCE_ROUTES.list, {
        token: bobToken,
        json: {},
        capabilities: sourceCapabilities,
      });
      const expected = {
        sources: [
          { provider: "codex", source: { kind: "provider", name: "Ollama" } },
          { provider: "opencode", source: { kind: "catalog" } },
        ],
      };
      check(
        "a member reads where each provider's models come from, only for the providers that give a source",
        sources.status === 200 && isDeepStrictEqual(sources.body, expected),
        summary(sources),
      );
      const released = await call("GET", TEAM_API_ROUTES.agents.status, {
        token: bobToken,
        capabilities: sourceCapabilities,
      });
      check(
        "the released status does not carry modelSource",
        released.status === 200 &&
          list(field(released.body, "providers")).length === 3 &&
          list(field(released.body, "providers")).every((row) => field(row, "modelSource") === undefined),
        summary(released),
      );
    } finally {
      agentStatus = null;
    }
  }

  {
    const compactCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, CONTEXT_COMPACT_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises context-compact-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CONTEXT_COMPACT_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(CONTEXT_COMPACT_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", CONTEXT_COMPACT_ROUTES.compact, {
      token: bobToken,
      json: { agentId: "agent-ada" },
    });
    check(
      "the compact routes without the capability get 400 contextCompactUnsupported, and compact nothing",
      errorIs(unsupported, 400, sourceText("error.team.contextCompactUnsupported")) &&
        callsOf("compactAgentContext").length === 0,
      summary(unsupported),
    );
    const chat = await call("POST", CONTEXT_COMPACT_ROUTES.compact, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: compactCapabilities,
    });
    const task = await call("POST", CONTEXT_COMPACT_ROUTES.compactTask, {
      token: bobToken,
      json: { agentId: "agent-ada", taskId: "task-1" },
      capabilities: compactCapabilities,
    });
    check(
      "a member compacts the agent's chat and one of its tasks, with an empty answer",
      chat.status === 200 &&
        isDeepStrictEqual(chat.body, {}) &&
        task.status === 200 &&
        isDeepStrictEqual(task.body, {}) &&
        isDeepStrictEqual(callsOf("compactAgentContext"), [["agent-ada"]]) &&
        isDeepStrictEqual(callsOf("compactTaskContext"), [[{ agentId: "agent-ada", taskId: "task-1" }]]),
      [summary(chat), summary(task)],
    );
    const busy = await call("POST", CONTEXT_COMPACT_ROUTES.compactTask, {
      token: bobToken,
      json: { agentId: "agent-ada", taskId: "task-busy" },
      capabilities: compactCapabilities,
    });
    check(
      "a refused compaction gets 409 with the host's sentence",
      errorIs(busy, 409, sourceText("error.agent.waitBeforeCompactContext")),
      summary(busy),
    );
    const missing = await call("POST", CONTEXT_COMPACT_ROUTES.compact, {
      token: bobToken,
      json: { agentId: "agent-none" },
      capabilities: compactCapabilities,
    });
    const hidden = await call("POST", CONTEXT_COMPACT_ROUTES.compact, {
      token: bobToken,
      json: { agentId: "agent-pi" },
      capabilities: compactCapabilities,
      protocol: 6,
    });
    check(
      "an unknown agent, and an agent that the client protocol does not show, get 404 and compact nothing",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hidden, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("compactAgentContext").length === 1,
      [summary(missing), summary(hidden)],
    );
  }

  {
    const historyCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, CHAT_HISTORY_CAPABILITY];
    const deletes = () => callsOf("deleteAgentHistory");
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises chat-history-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CHAT_HISTORY_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(CHAT_HISTORY_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", CHAT_HISTORY_ROUTES.agentDelete, {
      token: bobToken,
      json: { agentId: "agent-ada" },
    });
    const unsupportedChannel = await call("POST", CHAT_HISTORY_ROUTES.channelClear, {
      token: bobToken,
      json: { channelId: "channel-1" },
    });
    check(
      "the routes without the capability get 400 historyDeleteUnsupported or channelContextUnsupported, and delete nothing",
      errorIs(unsupported, 400, sourceText("error.team.historyDeleteUnsupported")) &&
        errorIs(unsupportedChannel, 400, sourceText("error.team.channelContextUnsupported")) &&
        deletes().length === 0,
      [summary(unsupported), summary(unsupportedChannel)],
    );
    const deleted = await call("POST", CHAT_HISTORY_ROUTES.agentDelete, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: historyCapabilities,
    });
    check(
      "a member who manages the agent deletes the history of its chat, with an empty answer",
      deleted.status === 200 && isDeepStrictEqual(deleted.body, {}) && isDeepStrictEqual(deletes(), [["agent-ada"]]),
      summary(deleted),
    );
    const busy = await call("POST", CHAT_HISTORY_ROUTES.agentDelete, {
      token: bobToken,
      json: { agentId: "agent-oc" },
      capabilities: historyCapabilities,
    });
    check(
      "a delete while work runs gets 409 with the host's sentence",
      errorIs(busy, 409, sourceText("error.agent.waitBeforeDeleteHistory")),
      summary(busy),
    );
    accessLevels = { revision: 1, everyone: { "agent-ada": "chat" }, roles: [] };
    const chatOnly = await call("POST", CHAT_HISTORY_ROUTES.agentDelete, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: historyCapabilities,
    });
    const admin = await call("POST", CHAT_HISTORY_ROUTES.agentDelete, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities: historyCapabilities,
    });
    accessLevels = { revision: 2, everyone: {}, roles: [] };
    check(
      "with chat on the agent, a member gets 403 agentManageDenied; an admin deletes the history",
      errorIs(chatOnly, 403, sourceText("error.team.agentManageDenied")) &&
        admin.status === 200 &&
        isDeepStrictEqual(deletes(), [["agent-ada"], ["agent-oc"], ["agent-ada"]]),
      [summary(chatOnly), summary(admin)],
    );
    const missing = await call("POST", CHAT_HISTORY_ROUTES.agentDelete, {
      token: bobToken,
      json: { agentId: "agent-none" },
      capabilities: historyCapabilities,
    });
    const hidden = await call("POST", CHAT_HISTORY_ROUTES.agentDelete, {
      token: bobToken,
      json: { agentId: "agent-pi" },
      capabilities: historyCapabilities,
      protocol: 6,
    });
    check(
      "an unknown agent, and an agent that the client protocol does not show, get 404 and delete nothing",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hidden, 404, sourceText("error.team.agentNotFound")) &&
        deletes().length === 3,
      [summary(missing), summary(hidden)],
    );
    const channelRoutes = [
      CHAT_HISTORY_ROUTES.channelClear,
      CHAT_HISTORY_ROUTES.channelCompact,
      CHAT_HISTORY_ROUTES.channelDelete,
    ];
    const channel = await Promise.all(
      channelRoutes.map((route) =>
        call("POST", route, {
          token: bobToken,
          json: { channelId: "channel-1" },
          capabilities: [...historyCapabilities, CHANNEL_CHATS_CAPABILITY],
        }),
      ),
    );
    check(
      "the channel routes on a host without channels get 400 channelsUnsupported",
      channel.every((answer) => errorIs(answer, 400, sourceText("error.team.channelsUnsupported"))),
      channel.map(summary),
    );
  }

  {
    const deleteCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, MESSAGE_DELETE_CAPABILITY];
    const deletes = () => callsOf("deleteConversationMessage");
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises message-delete-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(MESSAGE_DELETE_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(MESSAGE_DELETE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "message-1" },
    });
    check(
      "the delete routes without the capability get 400 messageDeleteUnsupported, and delete nothing",
      errorIs(unsupported, 400, sourceText("error.team.messageDeleteUnsupported")) && deletes().length === 0,
      summary(unsupported),
    );
    const chat = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "message-1" },
      capabilities: deleteCapabilities,
    });
    const task = await call("POST", MESSAGE_DELETE_ROUTES.task, {
      token: bobToken,
      json: { agentId: "agent-ada", taskId: "task-1", messageId: "message-2" },
      capabilities: deleteCapabilities,
    });
    check(
      "a member who manages the agent deletes any message of its chat and of one of its tasks, with an empty answer",
      chat.status === 200 &&
        isDeepStrictEqual(chat.body, {}) &&
        task.status === 200 &&
        isDeepStrictEqual(task.body, {}) &&
        isDeepStrictEqual(deletes(), [
          [
            { agentId: "agent-ada", messageId: "message-1" },
            { memberId: bobId, deleteAny: true },
          ],
          [
            { agentId: "agent-ada", taskId: "task-1", messageId: "message-2" },
            { memberId: bobId, deleteAny: true },
          ],
        ]),
      [summary(chat), summary(task), deletes()],
    );
    const busy = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "message-busy" },
      capabilities: deleteCapabilities,
    });
    const gone = await call("POST", MESSAGE_DELETE_ROUTES.task, {
      token: bobToken,
      json: { agentId: "agent-ada", taskId: "task-1", messageId: "message-gone" },
      capabilities: deleteCapabilities,
    });
    check(
      "a refused delete gets 409 for a running turn and 404 for a message that is not shown, with the host's sentence",
      errorIs(busy, 409, sourceText("error.backend.messageDeleteBusy")) &&
        errorIs(gone, 404, sourceText("error.backend.messageDeleteNotFound")),
      [summary(busy), summary(gone)],
    );
    accessLevels = { revision: 1, everyone: { "agent-ada": "chat" }, roles: [] };
    const before = deletes().length;
    const others = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "message-of-someone" },
      capabilities: deleteCapabilities,
    });
    const own = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: `message-of-${bobId}` },
      capabilities: deleteCapabilities,
    });
    const admin = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: adaToken,
      json: { agentId: "agent-ada", messageId: "message-of-someone" },
      capabilities: deleteCapabilities,
    });
    check(
      "with chat on the agent, a member gets 403 for another message and deletes their own; an admin deletes any",
      errorIs(others, 403, sourceText("error.backend.messageDeleteForbidden")) &&
        own.status === 200 &&
        admin.status === 200 &&
        isDeepStrictEqual(deletes().slice(before), [
          [
            { agentId: "agent-ada", messageId: "message-of-someone" },
            { memberId: bobId, deleteAny: false },
          ],
          [
            { agentId: "agent-ada", messageId: `message-of-${bobId}` },
            { memberId: bobId, deleteAny: false },
          ],
          [
            { agentId: "agent-ada", messageId: "message-of-someone" },
            { memberId: adaId, deleteAny: true },
          ],
        ]),
      [summary(others), summary(own), summary(admin)],
    );
    accessLevels = { revision: 2, everyone: { "agent-ada": "view" }, roles: [] };
    const viewOnly = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: `message-of-${bobId}` },
      capabilities: deleteCapabilities,
    });
    accessLevels = { revision: 3, everyone: {}, roles: [] };
    check(
      "a member who can only view the agent gets 403 agentViewOnly, and the host deletes nothing",
      errorIs(viewOnly, 403, sourceText("error.team.agentViewOnly")) && deletes().length === before + 3,
      summary(viewOnly),
    );
    const missing = await call("POST", MESSAGE_DELETE_ROUTES.agent, {
      token: bobToken,
      json: { agentId: "agent-none", messageId: "message-1" },
      capabilities: deleteCapabilities,
    });
    const hiddenAgent = await call("POST", MESSAGE_DELETE_ROUTES.task, {
      token: bobToken,
      json: { agentId: "agent-pi", taskId: "task-1", messageId: "message-1" },
      capabilities: deleteCapabilities,
      protocol: 6,
    });
    check(
      "an unknown agent, and an agent that the client protocol does not show, get 404 and delete nothing",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        deletes().length === before + 3,
      [summary(missing), summary(hiddenAgent)],
    );
    const channel = await call("POST", MESSAGE_DELETE_ROUTES.channel, {
      token: bobToken,
      json: { channelId: "channel-1", messageId: "message-1" },
      capabilities: [...deleteCapabilities, CHANNEL_CHATS_CAPABILITY],
    });
    check(
      "the channel delete route on a host without channels gets 400 channelsUnsupported",
      errorIs(channel, 400, sourceText("error.team.channelsUnsupported")),
      summary(channel),
    );
  }

  {
    const unreadCapabilities = [AGENT_HIDDEN_CAPABILITY, CONVERSATION_UNREAD_FROM_CAPABILITY];
    const marks = () => callsOf("markConversationUnread");
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises conversation-unread-from-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CONVERSATION_UNREAD_FROM_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(CONVERSATION_UNREAD_FROM_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", CONVERSATION_UNREAD_FROM_ROUTE, {
      token: bobToken,
      json: { agentId: "agent-ada", fromMessageId: "message-1" },
    });
    check(
      "the route without the capability gets 400 markUnreadUnsupported, and marks nothing",
      errorIs(unsupported, 400, sourceText("error.team.markUnreadUnsupported")) && marks().length === 0,
      summary(unsupported),
    );
    accessLevels = { revision: 4, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", CONVERSATION_UNREAD_FROM_ROUTE, {
      token: bobToken,
      json: { agentId: "agent-ada", fromMessageId: "message-1" },
      capabilities: unreadCapabilities,
    });
    accessLevels = { revision: 5, everyone: {}, roles: [] };
    check(
      "a member who can view the agent marks a message unread for themselves and gets the new read state, with the markers that their client does not show",
      viewer.status === 200 &&
        isDeepStrictEqual(viewer.body, {
          unreadCount: 2,
          firstUnreadMessageId: "message-1",
          throughMessageId: "before-message-1",
        }) &&
        isDeepStrictEqual(marks(), [
          [
            "agent-ada",
            bobId,
            "message-1",
            {
              excludeRoutineEvents: true,
              excludeRoutineRunEvents: true,
              excludeHostedSiteEvents: true,
              excludeRoutineQuietAnswers: true,
              excludeSettingLinks: true,
            },
          ],
        ]),
      [summary(viewer), marks()],
    );
    const gone = await call("POST", CONVERSATION_UNREAD_FROM_ROUTE, {
      token: bobToken,
      json: { agentId: "agent-ada", fromMessageId: "message-gone" },
      capabilities: unreadCapabilities,
    });
    const missing = await call("POST", CONVERSATION_UNREAD_FROM_ROUTE, {
      token: bobToken,
      json: { agentId: "agent-none", fromMessageId: "message-1" },
      capabilities: unreadCapabilities,
    });
    const hiddenAgent = await call("POST", CONVERSATION_UNREAD_FROM_ROUTE, {
      token: bobToken,
      json: { agentId: "agent-pi", fromMessageId: "message-1" },
      capabilities: unreadCapabilities,
      protocol: 6,
    });
    check(
      "a message the chat does not show, an unknown agent, and a hidden agent get 404 and mark nothing",
      errorIs(gone, 404, sourceText("error.backend.readBoundaryUnavailable")) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        marks().length === 1,
      [summary(gone), summary(missing), summary(hiddenAgent)],
    );
    const malformed = await call("POST", CONVERSATION_UNREAD_FROM_ROUTE, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities: unreadCapabilities,
    });
    check(
      "a body without fromMessageId fails the wire codec and marks nothing",
      malformed.status === 400 && marks().length === 1,
      summary(malformed),
    );
  }

  {
    const capabilities = [MEMORY_REVIEW_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 7 });
    check(
      "the host advertises memory-review-v1",
      list(field(compatibility.body, "capabilities")).includes(MEMORY_REVIEW_CAPABILITY),
      summary(compatibility),
    );
    const adminRead = await call("POST", MEMORY_REVIEW_ROUTES.settings, { token: adaToken, json: {}, capabilities });
    check(
      "an admin reads the default memory review of 20 turns and the values the host permits",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, { interval: 20, choices: [0, 10, 20, 40] }),
      summary(adminRead),
    );
    const unsupported = await call("POST", MEMORY_REVIEW_ROUTES.settings, { token: adaToken, json: {} });
    check(
      "the memory review routes without the capability get 400 memoryReviewUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.memoryReviewUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", MEMORY_REVIEW_ROUTES.settings, { token: bobToken, json: {}, capabilities });
    const memberSet = await call("POST", MEMORY_REVIEW_ROUTES.update, {
      token: bobToken,
      json: { interval: 0 },
      capabilities,
    });
    const invalid = await call("POST", MEMORY_REVIEW_ROUTES.update, {
      token: adaToken,
      json: { interval: 15 },
      capabilities,
    });
    check(
      "a member cannot read or set the memory review, the host refuses a value it does not permit, and nothing is saved",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        invalid.status === 400 &&
        memoryReview.get().interval === 20 &&
        !existsSync(memoryReviewFile),
      [summary(memberRead), summary(memberSet), summary(invalid)],
    );
    const off = await call("POST", MEMORY_REVIEW_ROUTES.update, {
      token: adaToken,
      json: { interval: 0 },
      capabilities,
    });
    const reloaded = new MemoryReviewPreferenceStore(memoryReviewFile);
    await runCauseEffect(reloaded.load());
    check(
      "an admin turns the memory review off; the host saves it and a restart reads it",
      off.status === 200 &&
        isDeepStrictEqual(off.body, { interval: 0, choices: [0, 10, 20, 40] }) &&
        memoryReview.get().interval === 0 &&
        reloaded.get().interval === 0,
      summary(off),
    );
    const on = await call("POST", MEMORY_REVIEW_ROUTES.update, {
      token: adaToken,
      json: { interval: 40 },
      capabilities,
    });
    check(
      "an admin turns the memory review on again at 40 turns",
      on.status === 200 && field(on.body, "interval") === 40 && memoryReview.get().interval === 40,
      summary(on),
    );
  }

  {
    const capabilities = [HOST_SHARED_INSTRUCTIONS_CAPABILITY];
    const shared = { enabled: true, aboutUser: "I am Ada, an editor in Warsaw.", rules: "Write in British English." };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises host-shared-instructions-v1 on protocol 10 only",
      list(field(compatibility.body, "capabilities")).includes(HOST_SHARED_INSTRUCTIONS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(HOST_SHARED_INSTRUCTIONS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const adminRead = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.settings, {
      token: adaToken,
      json: {},
      capabilities,
    });
    check(
      "an admin reads custom behaviour off, with an empty About me and empty rules",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, { enabled: false, aboutUser: "", rules: "" }),
      summary(adminRead),
    );
    const unsupported = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.settings, { token: adaToken, json: {} });
    check(
      "the shared instructions routes without the capability get 400 hostSharedInstructionsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.hostSharedInstructionsUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.settings, {
      token: bobToken,
      json: {},
      capabilities,
    });
    const memberSet = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.update, {
      token: bobToken,
      json: shared,
      capabilities,
    });
    const tooLong = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.update, {
      token: adaToken,
      json: { enabled: true, aboutUser: "", rules: "x".repeat(INPUT_LIMITS.sharedInstructionsText + 1) },
      capabilities,
    });
    check(
      "a member cannot read or set the shared instructions, the host refuses text over the limit, and nothing is saved",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        tooLong.status === 400 &&
        isDeepStrictEqual(sharedInstructions.get(), { enabled: false, aboutUser: "", rules: "" }) &&
        sharedInstructionsChanges.length === 0 &&
        !existsSync(sharedInstructionsFile),
      [summary(memberRead), summary(memberSet), summary(tooLong)],
    );
    const saved = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.update, {
      token: adaToken,
      json: shared,
      capabilities,
    });
    const again = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.update, {
      token: adaToken,
      json: shared,
      capabilities,
    });
    const reloaded = new ServerSharedInstructionsPreferenceStore(sharedInstructionsFile);
    await runCauseEffect(reloaded.load());
    check(
      "an admin saves About me and the rules; agents reload once, and a restart reads them",
      saved.status === 200 &&
        isDeepStrictEqual(saved.body, shared) &&
        again.status === 200 &&
        isDeepStrictEqual(sharedInstructions.get(), shared) &&
        isDeepStrictEqual(sharedInstructionsChanges, [shared.rules]) &&
        isDeepStrictEqual(reloaded.get(), shared),
      [summary(saved), summary(again)],
    );
    const turnedOff = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.update, {
      token: adaToken,
      json: { ...shared, enabled: false },
      capabilities,
    });
    const offRead = await call("POST", HOST_SHARED_INSTRUCTIONS_ROUTES.settings, {
      token: adaToken,
      json: {},
      capabilities,
    });
    check(
      "an admin turns custom behaviour off; agents reload once, and the texts stay saved",
      turnedOff.status === 200 &&
        isDeepStrictEqual(offRead.body, { ...shared, enabled: false }) &&
        isDeepStrictEqual(sharedInstructionsChanges, [shared.rules, shared.rules]),
      [summary(turnedOff), summary(offRead)],
    );
  }

  {
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises setting-link-markers-v1 on protocol 9 only",
      list(field(compatibility.body, "capabilities")).includes(SETTING_LINK_MARKERS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(SETTING_LINK_MARKERS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const pagePath = `${TEAM_API_ROUTES.agent.conversationPage("agent-ada")}?around=setting-card`;
    const pageExclusions = () => {
      const options = callsOf("readConversationPageFor").at(-1)?.[4];
      return options && typeof options === "object" && "excludeSettingLinks" in options
        ? options.excludeSettingLinks
        : undefined;
    };
    const withCards = await call("GET", pagePath, {
      token: bobToken,
      protocol: TEAM_PROTOCOL_V9,
      capabilities: [SETTING_LINK_MARKERS_CAPABILITY],
    });
    const withCardsExcluded = pageExclusions();
    const withoutCards = await call("GET", pagePath, { token: bobToken, protocol: TEAM_PROTOCOL_V9 });
    const withoutCardsExcluded = pageExclusions();
    check(
      "a conversation page keeps the setting cards only for a client with setting-link-markers-v1",
      withCards.status === 200 &&
        withCardsExcluded === false &&
        withoutCards.status === 200 &&
        withoutCardsExcluded === true,
      [summary(withCards), withCardsExcluded, summary(withoutCards), withoutCardsExcluded],
    );
  }

  {
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, {
      protocol: TEAM_PROTOCOL_V10,
      headers: teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES),
    });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises routine-quiet-answers-v1 to a protocol 10 peer only",
      decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(ROUTINE_QUIET_ANSWERS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(ROUTINE_QUIET_ANSWERS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    check(
      "the host advertises prompt-cache-ttl-pi-v1 with prompt-cache-ttl-v1 to a protocol 10 peer only",
      decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(PROMPT_CACHE_TTL_PI_CAPABILITY) &&
        decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(PROMPT_CACHE_TTL_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(PROMPT_CACHE_TTL_PI_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    check(
      "the host advertises vault-member-save-v1 to a protocol 10 peer only",
      decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(VAULT_MEMBER_SAVE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(VAULT_MEMBER_SAVE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const ids = (response: Awaited<ReturnType<typeof call>>) =>
      list(field(response.body, "messages")).map((message) => field(message, "id"));
    const conversationPath = TEAM_API_ROUTES.agent.conversation("agent-ada");
    const withQuiet = await call("GET", conversationPath, {
      token: bobToken,
      protocol: TEAM_PROTOCOL_V10,
      capabilities: [ROUTINE_QUIET_ANSWERS_CAPABILITY],
    });
    const withoutQuiet = await call("GET", conversationPath, { token: bobToken, protocol: TEAM_PROTOCOL_V10 });
    const through = (response: Awaited<ReturnType<typeof call>>) =>
      field(field(response.body, "readState"), "throughMessageId");
    check(
      "a conversation keeps a quiet routine answer, and a read through it, only for a client with routine-quiet-answers-v1",
      withQuiet.status === 200 &&
        isDeepStrictEqual(ids(withQuiet), ["run-answer", "quiet-report"]) &&
        through(withQuiet) === "quiet-report" &&
        withoutQuiet.status === 200 &&
        isDeepStrictEqual(ids(withoutQuiet), ["run-answer"]) &&
        through(withoutQuiet) === "run-answer",
      [summary(withQuiet), summary(withoutQuiet)],
    );
    const pagePath = `${TEAM_API_ROUTES.agent.conversationPage("agent-ada")}?around=quiet-report`;
    const pageExcludes = () => {
      const options = callsOf("readConversationPageFor").at(-1)?.[4];
      return options && typeof options === "object" && "excludeRoutineQuietAnswers" in options
        ? options.excludeRoutineQuietAnswers
        : undefined;
    };
    await call("GET", pagePath, {
      token: bobToken,
      protocol: TEAM_PROTOCOL_V10,
      capabilities: [ROUTINE_QUIET_ANSWERS_CAPABILITY],
    });
    const withQuietExcluded = pageExcludes();
    await call("GET", pagePath, { token: bobToken, protocol: TEAM_PROTOCOL_V10 });
    const withoutQuietExcluded = pageExcludes();
    check(
      "a conversation page keeps quiet routine answers only for a client with routine-quiet-answers-v1",
      withQuietExcluded === false && withoutQuietExcluded === true,
      [withQuietExcluded, withoutQuietExcluded],
    );
  }

  {
    const capabilities = [SKILL_LEARNING_CAPABILITY];
    const choices = ["automatic", "ask", "off"];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises skill-learning-v1 on protocol 9 only",
      list(field(compatibility.body, "capabilities")).includes(SKILL_LEARNING_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(SKILL_LEARNING_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const adminRead = await call("POST", SKILL_LEARNING_ROUTES.settings, { token: adaToken, json: {}, capabilities });
    check(
      "an admin reads the default automatic skill learning and the values the host permits",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, { mode: "automatic", choices }),
      summary(adminRead),
    );
    const unsupported = await call("POST", SKILL_LEARNING_ROUTES.settings, { token: adaToken, json: {} });
    check(
      "the skill learning routes without the capability get 400 skillLearningUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.skillLearningUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", SKILL_LEARNING_ROUTES.settings, { token: bobToken, json: {}, capabilities });
    const memberSet = await call("POST", SKILL_LEARNING_ROUTES.update, {
      token: bobToken,
      json: { mode: "off" },
      capabilities,
    });
    const invalid = await call("POST", SKILL_LEARNING_ROUTES.update, {
      token: adaToken,
      json: { mode: "always" },
      capabilities,
    });
    check(
      "a member cannot read or set skill learning, the host refuses a value it does not permit, and nothing is saved",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        invalid.status === 400 &&
        skillLearning.get().mode === "automatic" &&
        !existsSync(skillLearningFile),
      [summary(memberRead), summary(memberSet), summary(invalid)],
    );
    const off = await call("POST", SKILL_LEARNING_ROUTES.update, {
      token: adaToken,
      json: { mode: "off" },
      capabilities,
    });
    const reloaded = new SkillLearningPreferenceStore(skillLearningFile);
    await runCauseEffect(reloaded.load());
    check(
      "an admin turns skill learning off; the host saves it and a restart reads it",
      off.status === 200 &&
        isDeepStrictEqual(off.body, { mode: "off", choices }) &&
        skillLearning.get().mode === "off" &&
        reloaded.get().mode === "off",
      summary(off),
    );
    const ask = await call("POST", SKILL_LEARNING_ROUTES.update, {
      token: adaToken,
      json: { mode: "ask" },
      capabilities,
    });
    check(
      "an admin sets skill learning to ask first",
      ask.status === 200 && field(ask.body, "mode") === "ask" && skillLearning.get().mode === "ask",
      summary(ask),
    );

    const skillPagePath = `${TEAM_API_ROUTES.agent.conversationPage("agent-ada")}?around=skill-question`;
    const namedPage = await call("GET", skillPagePath, { token: bobToken, protocol: TEAM_PROTOCOL_V9, capabilities });
    const plainPage = await call("GET", skillPagePath, { token: bobToken, protocol: TEAM_PROTOCOL_V9 });
    const pageQuestion = (reply: Reply) => list(field(reply.body, "messages"))[0];
    check(
      "a conversation page carries the skill name of a skill question only with skill-learning-v1",
      namedPage.status === 200 &&
        isDeepStrictEqual(field(pageQuestion(namedPage), "skillSuggestion"), { name: "Weekly report" }) &&
        field(pageQuestion(namedPage), "itemType") === "skill-suggestion:create" &&
        plainPage.status === 200 &&
        field(pageQuestion(plainPage), "itemType") === "skill-suggestion:create" &&
        field(pageQuestion(plainPage), "skillSuggestion") === undefined,
      [summary(namedPage), summary(plainPage)],
    );

    const saveUnsupported = await call("POST", SKILL_LEARNING_ROUTES.save, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "suggestion-1" },
    });
    const saveMalformed = await call("POST", SKILL_LEARNING_ROUTES.save, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "" },
      capabilities,
    });
    const saveHidden = await call("POST", SKILL_LEARNING_ROUTES.save, {
      token: bobToken,
      protocol: 6,
      json: { agentId: "agent-pi", messageId: "suggestion-1" },
      capabilities,
    });
    const saveMissing = await call("POST", SKILL_LEARNING_ROUTES.save, {
      token: bobToken,
      json: { agentId: "agent-gone", messageId: "suggestion-1" },
      capabilities,
    });
    accessLevels = { revision: 6, everyone: { "agent-ada": "view" }, roles: [] };
    const saveViewer = await call("POST", SKILL_LEARNING_ROUTES.save, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "suggestion-1" },
      capabilities,
    });
    accessLevels = { revision: 7, everyone: {}, roles: [] };
    check(
      "a skill save without the capability, with a bad body, to a hidden or missing agent, or from a viewer reaches no agent",
      errorIs(saveUnsupported, 400, sourceText("error.team.skillLearningUnsupported")) &&
        saveMalformed.status === 400 &&
        errorIs(saveHidden, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(saveMissing, 404, sourceText("error.team.agentNotFound")) &&
        saveViewer.status === 403 &&
        callsOf("saveSkillSuggestion").length === 0,
      [
        summary(saveUnsupported),
        summary(saveMalformed),
        summary(saveHidden),
        summary(saveMissing),
        summary(saveViewer),
      ],
    );
    const saved = await call("POST", SKILL_LEARNING_ROUTES.save, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "suggestion-1" },
      capabilities,
    });
    const notSaved = await call("POST", SKILL_LEARNING_ROUTES.save, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "suggestion-2" },
      capabilities,
    });
    check(
      "a member with chat level saves a suggestion; the host gets the agent and message, and a host that cannot save says so",
      saved.status === 200 &&
        isDeepStrictEqual(saved.body, { saved: true }) &&
        notSaved.status === 200 &&
        isDeepStrictEqual(notSaved.body, { saved: false }) &&
        isDeepStrictEqual(callsOf("saveSkillSuggestion"), [
          [{ agentId: "agent-ada", messageId: "suggestion-1" }],
          [{ agentId: "agent-ada", messageId: "suggestion-2" }],
        ]),
      [summary(saved), summary(notSaved)],
    );
  }

  {
    const capabilities = [TEAM_PROMPT_DETAIL_CAPABILITY];
    check(
      "prompt-detail-v1 is a protocol 10 capability only",
      !teamCapabilitiesForProtocol(TEAM_PROTOCOL_V9).includes(TEAM_PROMPT_DETAIL_CAPABILITY) &&
        teamCapabilitiesForProtocol(TEAM_PROTOCOL_V10).includes(TEAM_PROMPT_DETAIL_CAPABILITY),
    );
    const detailPagePath = `${TEAM_API_ROUTES.agent.conversationPage("agent-ada")}?around=detail-question`;
    const withDetail = await call("GET", detailPagePath, {
      token: bobToken,
      protocol: TEAM_PROTOCOL_V10,
      capabilities,
    });
    const withoutDetail = await call("GET", detailPagePath, {
      token: bobToken,
      protocol: TEAM_PROTOCOL_V10,
      capabilities: [],
    });
    const pageQuestion = (body: Json | undefined) =>
      list(field(list(field(body, "messages"))[0], "questionPrompt", "questions"))[0];
    check(
      "a conversation page carries the detail of an agent question only with prompt-detail-v1",
      withDetail.status === 200 &&
        field(pageQuestion(withDetail.body), "detail") === PROMPT_DETAIL_E2E_TEXT &&
        field(pageQuestion(withDetail.body), "question") === "Did the install work?" &&
        withoutDetail.status === 200 &&
        field(pageQuestion(withoutDetail.body), "question") === "Did the install work?" &&
        field(pageQuestion(withoutDetail.body), "detail") === undefined,
      [summary(withDetail), summary(withoutDetail)],
    );
    const decoded = teamHttpCodec(TEAM_PROTOCOL_V10).decodeResponse("GET", detailPagePath, 200, withDetail.body);
    const frozenDetail = field(pageQuestion(parseJson(JSON.stringify(decoded))), "detail");
    addPromptQuestionDetails(decoded, withDetail.body);
    const restoredDetail = field(pageQuestion(parseJson(JSON.stringify(decoded))), "detail");
    check(
      "a client copies the question detail back after the frozen codec decodes the page",
      frozenDetail === undefined && restoredDetail === PROMPT_DETAIL_E2E_TEXT,
      { frozenDetail: frozenDetail ?? null, restoredDetail: restoredDetail ?? null },
    );

    const promptEvent = {
      type: "prompt" as const,
      requestId: 7,
      agentId: "agent-ada",
      threadId: "thread-agent-ada",
      turnId: "turn-1",
      questions: [
        {
          id: "install",
          header: "Install",
          question: "Did the install work?",
          detail: PROMPT_DETAIL_E2E_TEXT,
          isSecret: false,
          options: [
            { label: "Done", description: "It worked." },
            { label: "Need help", description: "It failed." },
          ],
        },
      ],
    };
    const plainEvent = encodeTeamProtocolV8BaseCurrentEvent(promptEvent, {}) ?? "";
    const detailEvent = JSON.parse(withPromptQuestionDetails(plainEvent, promptEvent));
    const readEvent = decodeTeamProtocolV8BaseCurrentEvent(detailEvent);
    const frozenEventDetail =
      readEvent.kind === "known" && readEvent.event.type === "prompt" ? readEvent.event.questions[0]?.detail : null;
    if (readEvent.kind === "known") addPromptQuestionDetails(readEvent.event, detailEvent);
    const restoredEvent = readEvent.kind === "known" && readEvent.event.type === "prompt" ? readEvent.event : null;
    const otherAgentEvent = JSON.parse(
      withPromptQuestionDetails(plainEvent, { ...promptEvent, agentId: "agent-pi", type: "prompt" }),
    );
    check(
      "a prompt event carries the question detail with prompt-detail-v1, and only for the same prompt",
      !plainEvent.includes("echo hello") &&
        frozenEventDetail === undefined &&
        restoredEvent?.questions[0]?.detail === PROMPT_DETAIL_E2E_TEXT &&
        restoredEvent?.questions[0]?.question === "Did the install work?" &&
        restoredEvent?.questions[0]?.options?.length === 2 &&
        !JSON.stringify(otherAgentEvent).includes("echo hello"),
      { plainEvent, restored: restoredEvent?.questions[0] ?? null },
    );
  }

  {
    const capabilities = [SKILLS_ADMIN_CAPABILITY, GITHUB_SKILLS_CAPABILITY];
    const v9 = { protocol: TEAM_PROTOCOL_V9, capabilities };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises github-skills-v1 on protocol 9 only",
      list(field(compatibility.body, "capabilities")).includes(GITHUB_SKILLS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(GITHUB_SKILLS_CAPABILITY),
    );

    const read = await call("POST", GITHUB_SKILLS_ROUTES.read, {
      ...v9,
      token: adaToken,
      json: { link: "https://github.com/acme/skills" },
    });
    const skills = list(field(read.body, "skills"));
    const ids = skills.map((skill) => field(skill, "id"));
    check(
      "an admin reads a repository link: the host pins the commit and lists each top skill folder once",
      read.status === 200 &&
        field(read.body, "owner") === "acme" &&
        field(read.body, "repo") === "skills" &&
        field(read.body, "commit") === GITHUB_COMMIT &&
        field(read.body, "committedAt") === "2026-11-01T10:00:00Z" &&
        isDeepStrictEqual(ids, [
          `github:acme/skills@${GITHUB_COMMIT}:skills/docx`,
          `github:acme/skills@${GITHUB_COMMIT}:skills/pdf`,
        ]) &&
        field(skills[1], "description") === "Read and fill PDF forms." &&
        field(skills[1], "instructions") === "# PDF" &&
        isDeepStrictEqual(field(skills[1], "files"), ["SKILL.md", "reference.md"]),
      summary(read),
    );

    const fetchesBefore = githubFetches.length;
    const noCapability = await call("POST", GITHUB_SKILLS_ROUTES.read, {
      protocol: TEAM_PROTOCOL_V9,
      capabilities: [SKILLS_ADMIN_CAPABILITY],
      token: adaToken,
      json: { link: "https://github.com/acme/skills" },
    });
    const member = await call("POST", GITHUB_SKILLS_ROUTES.read, {
      ...v9,
      token: bobToken,
      json: { link: "https://github.com/acme/skills" },
    });
    check(
      "without the capability the read gets 400, a member gets 403, and the host does not contact GitHub",
      errorIs(noCapability, 400, sourceText("error.skill.githubHostTooOld")) &&
        errorIs(member, 403, sourceText("error.team.adminRequired")) &&
        githubFetches.length === fetchesBefore,
      { noCapability: summary(noCapability), member: summary(member) },
    );

    const missing = await call("POST", GITHUB_SKILLS_ROUTES.read, {
      ...v9,
      token: adaToken,
      json: { link: "https://github.com/acme/private" },
    });
    const empty = await call("POST", GITHUB_SKILLS_ROUTES.read, {
      ...v9,
      token: adaToken,
      json: { link: "https://github.com/acme/skills/tree/main/docs" },
    });
    const invalid = await call("POST", GITHUB_SKILLS_ROUTES.read, {
      ...v9,
      token: adaToken,
      json: { link: "https://example.com/acme/skills" },
    });
    check(
      "a missing repository, a folder with no SKILL.md and a link that is not GitHub get the admin's reason",
      errorIs(missing, 409, sourceText("error.skill.githubNotFound", { repository: "acme/private" })) &&
        errorIs(empty, 409, sourceText("error.skill.githubNoSkills", { folder: "acme/skills/docs" })) &&
        errorIs(invalid, 409, sourceText("error.skill.githubLinkInvalid")),
      { missing: summary(missing), empty: summary(empty), invalid: summary(invalid) },
    );

    const skillId = `github:acme/skills@${GITHUB_COMMIT}:skills/pdf`;
    const installsBefore = callsOf("installSkill").length;
    const oldClient = await call("POST", SKILLS_ADMIN_ROUTES.install, {
      protocol: TEAM_PROTOCOL_V9,
      capabilities: [SKILLS_ADMIN_CAPABILITY],
      token: adaToken,
      json: { agentId: "agent-ada", skillId },
    });
    const install = await call("POST", SKILLS_ADMIN_ROUTES.install, {
      ...v9,
      token: adaToken,
      json: { agentId: "agent-ada", skillId },
    });
    check(
      "skills-admin-v1 installs a GitHub skill id only for a client with github-skills-v1",
      errorIs(oldClient, 400, sourceText("error.skill.githubHostTooOld")) &&
        install.status === 200 &&
        field(install.body, "skillId") === skillId &&
        isDeepStrictEqual(callsOf("installSkill").slice(installsBefore), [[{ agentId: "agent-ada", skillId }]]),
      { oldClient: summary(oldClient), install: summary(install) },
    );
  }

  // The skill library routes are not in the merged Team API, so their check block was removed in the 0.88 rebase.

  // Browser HTTP sign-in answers are explicit unavailable in the merged browser host, so their check block was removed in the 0.88 rebase.

  // Browser element notes are explicit unavailable in the merged browser host, so their check block was removed in the 0.88 rebase.

  {
    const capabilities = [BROWSER_TEACH_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises browser-teach-v1 on protocol 9 only",
      list(field(compatibility.body, "capabilities")).includes(BROWSER_TEACH_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(BROWSER_TEACH_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", BROWSER_TEACH_ROUTES.start, { token: bobToken, json: { tabId: "tab-1" } });
    check(
      "the teach routes without the capability get 400 browserTeachUnsupported",
      errorIs(unsupported, 400, sourceText("error.backend.browserTeachUnsupported")) &&
        callsOf("startTeach").length === 0,
      summary(unsupported),
    );
    const started = await call("POST", BROWSER_TEACH_ROUTES.start, {
      token: bobToken,
      json: { tabId: "tab-1" },
      capabilities,
    });
    const startCall = callsOf("startTeach").at(-1);
    check(
      "a member starts a recording; the host gets the tab and the member's session as the holder",
      started.status === 200 &&
        isDeepStrictEqual(started.body, {}) &&
        isDeepStrictEqual(startCall, ["tab-1", "member", true]),
      [summary(started), startCall],
    );
    const hidden = await call("POST", BROWSER_TEACH_ROUTES.start, {
      token: bobToken,
      json: { tabId: "tab-private" },
      capabilities,
    });
    check(
      "a member cannot record in a private tab",
      errorIs(hidden, 404, sourceText("error.backend.browserTabNotFound")) &&
        !callsOf("startTeach").some((args) => args[0] === "tab-private"),
      summary(hidden),
    );
    const noSave = await call("POST", BROWSER_TEACH_ROUTES.stop, {
      token: bobToken,
      json: { tabId: "tab-1" },
      capabilities,
    });
    const saved = await call("POST", BROWSER_TEACH_ROUTES.stop, {
      token: bobToken,
      json: { tabId: "tab-1", save: true },
      capabilities,
    });
    const discarded = await call("POST", BROWSER_TEACH_ROUTES.stop, {
      token: bobToken,
      json: { tabId: "tab-1", save: false },
      capabilities,
    });
    check(
      "stop needs `save`; a saved recording gives its steps, which the client decoder takes, and a discarded one gives none",
      noSave.status === 400 &&
        saved.status === 200 &&
        isDeepStrictEqual(decodeBrowserTeachSteps(saved.body), TEACH_STEPS) &&
        discarded.status === 200 &&
        isDeepStrictEqual(discarded.body, { steps: [] }) &&
        isDeepStrictEqual(
          callsOf("stopTeach").map((args) => [args[0], args[2]]),
          [
            ["tab-1", true],
            ["tab-1", false],
          ],
        ),
      [summary(noSave), summary(saved), summary(discarded)],
    );
  }

  // Queue holds other than the internal channel-task hold are not in the merged contracts, so their check block was removed in the 0.88 rebase.

  {
    const path = TEAM_API_ROUTES.agent.queue("agent-ada");
    const read = (headers?: Record<string, string>, protocol: number = TEAM_PROTOCOL_V10) =>
      call("GET", path, { token: bobToken, protocol, ...(headers ? { headers } : {}) });
    queueSnapshotWelcomeAgentId = "agent-ada";
    const welcome = await read(teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES));
    const without = await read(
      teamCapabilityHeaders(
        TEAM_PROTOCOL_V10,
        TEAM_CURRENT_CAPABILITIES.filter((capability) => capability !== QUEUE_WELCOME_CAPABILITY),
      ),
    );
    const older = await read(undefined, TEAM_PROTOCOL_V9);
    queueSnapshotWelcomeAgentId = null;
    const done = await read(teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES));
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const hostCapabilities = decodeTeamProtocolSupportExpanded(compatibility.body).capabilities;
    const queueWelcome = supportsQueueWelcome(TEAM_PROTOCOL_V10, hostCapabilities);
    const decoded = teamHttpCodec(TEAM_PROTOCOL_V10).decodeResponse(
      "GET",
      path,
      welcome.status,
      welcome.body,
      queueWelcome,
    );
    check(
      "a client with queue-welcome-v1 reads that a new agent's welcome turn runs, and its decoder keeps it",
      welcome.status === 200 &&
        field(welcome.body, "welcome") === true &&
        isQueueSnapshot(decoded) &&
        decoded.welcome === true &&
        done.status === 200 &&
        field(done.body, "welcome") === undefined,
      [summary(welcome), decoded, summary(done)],
    );
    check(
      "a client without queue-welcome-v1, and a protocol 9 client, read the queue without the welcome flag, as before",
      without.status === 200 &&
        field(without.body, "welcome") === undefined &&
        isDeepStrictEqual(field(without.body, "deliveries"), field(welcome.body, "deliveries")) &&
        older.status === 200 &&
        field(older.body, "welcome") === undefined,
      [summary(without), summary(older)],
    );
    const event = { type: "queue-changed", snapshot: { ...queueSnapshot("agent-ada"), welcome: true } } as const;
    const eventWith = encodeTeamProtocolV8BaseCurrentEvent(event, { queueWelcome: true });
    const eventWithout = encodeTeamProtocolV8BaseCurrentEvent(event);
    const wireEvent = eventWith ? JSON.parse(eventWith) : null;
    const decodedEvent = decodeTeamProtocolV8BaseCurrentEvent(wireEvent);
    const welcomeEvent =
      decodedEvent.kind === "known" && queueWelcome ? withQueueEventWelcome(decodedEvent.event, wireEvent) : null;
    const decodedWithout = eventWithout ? decodeTeamProtocolV8BaseCurrentEvent(JSON.parse(eventWithout)) : null;
    check(
      "a queue-changed event keeps the welcome flag only for a client with queue-welcome-v1",
      welcomeEvent?.type === "queue-changed" &&
        welcomeEvent.snapshot.welcome === true &&
        decodedWithout?.kind === "known" &&
        decodedWithout.event.type === "queue-changed" &&
        decodedWithout.event.snapshot.welcome === undefined,
      [eventWith, eventWithout],
    );
    assert(isDynamicRecord(welcome.body));
    for (const protocol of [TEAM_PROTOCOL_V8, TEAM_PROTOCOL_V9, TEAM_PROTOCOL_V10]) {
      const advertised =
        protocol === TEAM_PROTOCOL_V10
          ? hostCapabilities.filter((name) => name !== QUEUE_WELCOME_CAPABILITY)
          : hostCapabilities;
      const enabled = supportsQueueWelcome(protocol, advertised);
      assert.equal(enabled, false);
      for (const flag of [true, false]) {
        const snapshot = { ...welcome.body, welcome: flag };
        const http = teamHttpCodec(protocol).decodeResponse("GET", path, 200, snapshot, enabled);
        const rtc = decodeTeamProtocolV10WebRtcHttpResponse("GET", path, 200, snapshot, enabled);
        const received = decodeTeamProtocolV8BaseCurrentEvent({ type: "queue-changed", snapshot });
        check(
          `protocol ${protocol} ignores welcome=${flag} on a queue response and event without the capability`,
          isQueueSnapshot(http) &&
            http.welcome === undefined &&
            isDeepStrictEqual(rtc, http) &&
            received.kind === "known" &&
            received.event.type === "queue-changed" &&
            isDeepStrictEqual(received.event.snapshot, http),
          [http, rtc, received],
        );
      }
    }
    const invalid = { ...welcome.body, welcome: false };
    assert.throws(() => teamHttpCodec(TEAM_PROTOCOL_V10).decodeResponse("GET", path, 200, invalid, queueWelcome));
    assert.throws(() => decodeTeamProtocolV10WebRtcHttpResponse("GET", path, 200, invalid, queueWelcome));
    assert.throws(() => withQueueEventWelcome(event, { type: "queue-changed", snapshot: invalid }));
  }

  {
    const path = TEAM_API_ROUTES.agents.usage;
    groupedUsageLimit = {
      id: "antigravity",
      primary: ANTIGRAVITY_GROUPS[0]?.primary ?? null,
      secondary: null,
      groups: ANTIGRAVITY_GROUPS,
    };
    const read = (headers?: Record<string, string>, protocol: number = TEAM_PROTOCOL_V10) =>
      call("GET", path, { token: bobToken, protocol, ...(headers ? { headers } : {}) });
    const antigravityGroups = (body: unknown) =>
      isDynamicRecord(body) && Array.isArray(body.limits)
        ? (body.limits.find((limit) => isDynamicRecord(limit) && limit.id === "antigravity") ?? { groups: "no limit" })
            .groups
        : "no limits";
    const grouped = await read(teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES));
    const plain = await read(
      teamCapabilityHeaders(
        TEAM_PROTOCOL_V10,
        TEAM_CURRENT_CAPABILITIES.filter((capability) => capability !== TEAM_USAGE_GROUPS_CAPABILITY),
      ),
    );
    const older = await read(undefined, TEAM_PROTOCOL_V9);
    const decoded =
      grouped.status === 200 ? decodeTeamProtocolV8CurrentHttpResponse("GET", path, 200, grouped.body) : null;
    const listed = isAccountUsage(decoded)
      ? planLimitRows(decoded)
          .find((row) => row.provider === "antigravity")
          ?.windows.map((window) => [window.durationMins, window.remainingPercent])
      : null;
    check(
      "a client with usage-groups-v1 reads each Antigravity model pool, and the phone lists every pool window",
      grouped.status === 200 &&
        isDeepStrictEqual(antigravityGroups(grouped.body), ANTIGRAVITY_GROUPS) &&
        Array.isArray(listed) &&
        listed.length > 0,
      [summary(grouped), listed],
    );
    check(
      "a client without usage-groups-v1, and a protocol 9 client, read the usage without the pools, as before",
      plain.status === 200 &&
        antigravityGroups(plain.body) === undefined &&
        older.status === 200 &&
        antigravityGroups(older.body) === undefined,
      [summary(plain), summary(older)],
    );
    const usage = { limits: [groupedUsageLimit] };
    const eventWith = encodeTeamProtocolV8BaseCurrentEvent({ type: "usage-changed", usage }, { usageGroups: true });
    const eventWithout = encodeTeamProtocolV8BaseCurrentEvent({ type: "usage-changed", usage });
    const decodedEvent = eventWith ? decodeTeamProtocolV8BaseCurrentEvent(JSON.parse(eventWith)) : null;
    check(
      "a usage-changed event keeps the pools only for a client with usage-groups-v1, and its decoder keeps them",
      decodedEvent?.kind === "known" &&
        decodedEvent.event.type === "usage-changed" &&
        isDeepStrictEqual(decodedEvent.event.usage.limits[0]?.groups, ANTIGRAVITY_GROUPS) &&
        eventWithout !== null &&
        antigravityGroups(JSON.parse(eventWithout).usage) === undefined,
      [decodedEvent, eventWithout],
    );
    groupedUsageLimit = null;
  }

  {
    const path = TEAM_API_ROUTES.agents.usage;
    readFailedUsageLimit = { id: "grok", primary: null, secondary: null, readFailed: true };
    const read = (headers?: Record<string, string>, protocol: number = TEAM_PROTOCOL_V10) =>
      call("GET", path, { token: bobToken, protocol, ...(headers ? { headers } : {}) });
    const grokLimit = (body: unknown) =>
      isDynamicRecord(body) && Array.isArray(body.limits)
        ? (body.limits.find((limit) => isDynamicRecord(limit) && limit.id === "grok") ?? null)
        : "no limits";
    const withFlag = await read(teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES));
    const plain = await read(
      teamCapabilityHeaders(
        TEAM_PROTOCOL_V10,
        TEAM_CURRENT_CAPABILITIES.filter((capability) => capability !== TEAM_USAGE_READ_FAILED_CAPABILITY),
      ),
    );
    const older = await read(undefined, TEAM_PROTOCOL_V9);
    const decoded =
      withFlag.status === 200 ? decodeTeamProtocolV8CurrentHttpResponse("GET", path, 200, withFlag.body) : null;
    check(
      "a client with usage-read-failed-v1 reads the failed Grok usage read, and its decoder keeps it",
      withFlag.status === 200 &&
        isAccountUsage(decoded) &&
        isDeepStrictEqual(grokLimit(decoded), readFailedUsageLimit) &&
        decoded.limits.length === 3,
      [summary(withFlag), decoded],
    );
    check(
      "a client without usage-read-failed-v1, and a protocol 9 client, read the usage without it, as before",
      plain.status === 200 &&
        grokLimit(plain.body) === null &&
        older.status === 200 &&
        grokLimit(older.body) === null &&
        isDynamicRecord(plain.body) &&
        Array.isArray(plain.body.limits) &&
        plain.body.limits.length === 2,
      [summary(plain), summary(older)],
    );
    readFailedUsageLimit = null;
  }

  {
    const path = TEAM_API_ROUTES.agents.usage;
    const failed: AccountUsageLimit = {
      id: "grok",
      primary: null,
      secondary: null,
      readFailed: true,
      readFailedReason: "accountVerification",
    };
    readFailedUsageLimit = failed;
    const read = (capabilities: readonly string[]) =>
      call("GET", path, {
        token: bobToken,
        protocol: TEAM_PROTOCOL_V10,
        headers: teamCapabilityHeaders(TEAM_PROTOCOL_V10, capabilities),
      });
    const grokLimit = (body: unknown) =>
      isDynamicRecord(body) && Array.isArray(body.limits)
        ? (body.limits.find((limit) => isDynamicRecord(limit) && limit.id === "grok") ?? null)
        : "no limits";
    const withReason = await read(TEAM_CURRENT_CAPABILITIES);
    const withoutReason = await read(
      TEAM_CURRENT_CAPABILITIES.filter((capability) => capability !== TEAM_USAGE_READ_FAILED_REASON_CAPABILITY),
    );
    const decoded =
      withReason.status === 200 ? decodeTeamProtocolV8CurrentHttpResponse("GET", path, 200, withReason.body) : null;
    const usage = { limits: [failed] };
    const eventWith = encodeTeamProtocolV8BaseCurrentEvent(
      { type: "usage-changed", usage },
      { usageReadFailed: true, usageReadFailedReason: true },
    );
    const eventWithout = encodeTeamProtocolV8BaseCurrentEvent(
      { type: "usage-changed", usage },
      { usageReadFailed: true },
    );
    const decodedEvent = eventWith ? decodeTeamProtocolV8BaseCurrentEvent(JSON.parse(eventWith)) : null;
    check(
      "a client with usage-read-failed-reason-v1 reads why the usage read failed, in the route and in the event",
      withReason.status === 200 &&
        isAccountUsage(decoded) &&
        isDeepStrictEqual(grokLimit(decoded), failed) &&
        decodedEvent?.kind === "known" &&
        decodedEvent.event.type === "usage-changed" &&
        isDeepStrictEqual(decodedEvent.event.usage.limits[0], failed),
      [summary(withReason), decoded, decodedEvent],
    );
    check(
      "a client with only usage-read-failed-v1 reads the failed read without the reason, as before",
      withoutReason.status === 200 &&
        isDeepStrictEqual(grokLimit(withoutReason.body), {
          id: "grok",
          primary: null,
          secondary: null,
          readFailed: true,
        }) &&
        eventWithout !== null &&
        isDeepStrictEqual(JSON.parse(eventWithout).usage.limits[0], {
          id: "grok",
          primary: null,
          secondary: null,
          readFailed: true,
        }),
      [summary(withoutReason), eventWithout],
    );
    readFailedUsageLimit = null;
  }

  {
    const withSkillProblems = teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES);
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, {
      protocol: TEAM_PROTOCOL_V10,
      headers: withSkillProblems,
    });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises skill-problems-v1 to a protocol 10 peer only",
      decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(SKILL_PROBLEMS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(SKILL_PROBLEMS_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    const path = TEAM_API_ROUTES.agent.skills("agent-ada");
    const plain = await call("GET", path, {
      token: bobToken,
      protocol: TEAM_PROTOCOL_V10,
      headers: teamCapabilityHeaders(
        TEAM_PROTOCOL_V10,
        TEAM_CURRENT_CAPABILITIES.filter((capability) => capability !== SKILL_PROBLEMS_CAPABILITY),
      ),
    });
    const withProblems = await call("GET", path, {
      token: bobToken,
      protocol: TEAM_PROTOCOL_V10,
      headers: withSkillProblems,
    });
    const named = (reply: Reply) =>
      decodeInstalledSkills(reply.body)
        .filter((skill) => skill.skillId.startsWith("workspace:"))
        .map(({ slug, problem }) => ({ slug, problem }));
    check(
      "an older client gets only the usable skill folders, as before, and a byte order mark does not make a folder unusable",
      plain.status === 200 &&
        isDeepStrictEqual(named(plain), [
          { slug: "bom-skill", problem: undefined },
          { slug: "good-skill", problem: undefined },
        ]),
      summary(plain),
    );
    check(
      "a client with skill-problems-v1 also gets the folder whose SKILL.md has no frontmatter, with the reason",
      withProblems.status === 200 &&
        isDeepStrictEqual(named(withProblems), [
          { slug: "bom-skill", problem: undefined },
          { slug: "good-skill", problem: undefined },
          { slug: "settlement-economy", problem: sourceText("error.skill.frontmatterMissing") },
        ]),
      summary(withProblems),
    );
  }

  {
    const tab = (id: string, ownerAgentId: string) => ({
      id,
      title: id,
      url: "https://shop.example/",
      loading: false,
      ownerThreadId: null,
      ownerAgentId,
    });
    browserTabs = [tab("tab-ada", "agent-ada"), tab("tab-oc", "agent-oc")];
    const ids = (reply: Reply) => list(reply.body).map((entry) => field(entry, "id"));
    const opensBefore = callsOf("open").length;
    const teachesBefore = callsOf("startTeach").length;
    accessLevels = { revision: 93, everyone: { "agent-ada": "none" }, roles: [] };
    const memberTabs = await call("GET", TEAM_API_ROUTES.browser.tabs, { token: bobToken });
    const adminTabs = await call("GET", TEAM_API_ROUTES.browser.tabs, { token: adaToken });
    const teach = await call("POST", BROWSER_TEACH_ROUTES.start, {
      token: bobToken,
      json: { tabId: "tab-ada" },
      capabilities: [BROWSER_TEACH_CAPABILITY],
    });
    const open = await call("POST", TEAM_API_ROUTES.browser.open, {
      token: bobToken,
      json: { url: "https://shop.example/", ownerThreadId: null, ownerAgentId: "agent-ada" },
    });
    const notifyAccess = () => {
      for (const listener of accessListeners) listener(store.getIdentity()?.serverId ?? "", accessLevels);
    };
    notifyAccess();
    accessLevels = { revision: 94, everyone: {}, roles: [] };
    notifyAccess();
    // releaseUserControlRefused is not in the merged browser host, so the hold-release
    // check was removed in the 0.88 rebase.
    const reopened = await call("GET", TEAM_API_ROUTES.browser.tabs, { token: bobToken });
    browserTabs = [];
    check(
      "a member does not see or use a tab of an agent at none, and cannot open one for it; an admin sees it; the member sees it again when the access opens",
      isDeepStrictEqual(ids(memberTabs), ["tab-oc"]) &&
        isDeepStrictEqual(ids(adminTabs), ["tab-ada", "tab-oc"]) &&
        errorIs(teach, 404, sourceText("error.backend.browserTabNotFound")) &&
        errorIs(open, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("open").length === opensBefore &&
        callsOf("startTeach").length === teachesBefore &&
        isDeepStrictEqual(ids(reopened), ["tab-ada", "tab-oc"]),
      [summary(memberTabs), summary(adminTabs), summary(teach), summary(open), summary(reopened)],
    );
  }

  // Browser permission answers are explicit unavailable in the merged browser host, so their check block was removed in the 0.88 rebase.

  {
    const capabilities = [BROWSER_SIGN_IN_STORAGE_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises browser-sign-in-storage-v1 on protocol 9 only",
      list(field(compatibility.body, "capabilities")).includes(BROWSER_SIGN_IN_STORAGE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(BROWSER_SIGN_IN_STORAGE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const cookie = {
      name: "session",
      value: "fixture",
      domain: "shop.example",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      expirationDate: null,
    };
    const storage = { origin: "https://shop.example", entries: [{ name: "token", value: "fixture" }] };
    const json = { tabId: "tab-1", cookies: [cookie], storage };
    const unsupported = await call("POST", BROWSER_SIGN_IN_STORAGE_ROUTES.import, { token: bobToken, json });
    check(
      "the storage sign-in route without the capability gets 400 browserSignInUnsupported",
      errorIs(unsupported, 400, sourceText("error.backend.browserSignInUnsupported")) &&
        callsOf("importSignIn").length === 0,
      summary(unsupported),
    );
    const imported = await call("POST", BROWSER_SIGN_IN_STORAGE_ROUTES.import, { token: bobToken, json, capabilities });
    const cookiesOnly = await call("POST", BROWSER_SIGN_IN_STORAGE_ROUTES.import, {
      token: bobToken,
      json: { ...json, storage: null },
      capabilities,
    });
    check(
      "a member sends cookies and the page storage of one origin; the answer has both counts, which the client decoder takes",
      imported.status === 200 &&
        isDeepStrictEqual(decodeBrowserSignInStorageResult(imported.body), { cookies: 1, storage: 1 }) &&
        cookiesOnly.status === 200 &&
        isDeepStrictEqual(cookiesOnly.body, { cookies: 1, storage: 0 }) &&
        isDeepStrictEqual(callsOf("importSignIn"), [
          ["tab-1", 1, "https://shop.example", 1],
          ["tab-1", 1, null, 0],
        ]),
      [summary(imported), summary(cookiesOnly)],
    );
    const withPath = await call("POST", BROWSER_SIGN_IN_STORAGE_ROUTES.import, {
      token: bobToken,
      json: { ...json, storage: { ...storage, origin: "https://shop.example/account" } },
      capabilities,
    });
    const extra = await call("POST", BROWSER_SIGN_IN_STORAGE_ROUTES.import, {
      token: bobToken,
      json: { ...json, sessionStorage: [] },
      capabilities,
    });
    check(
      "an origin with a path, or an unknown field, gets 400 and sets nothing",
      withPath.status === 400 && extra.status === 400 && callsOf("importSignIn").length === 2,
      [summary(withPath), summary(extra)],
    );
  }

  {
    const capabilities = [BROWSING_MEMORY_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises browsing-memory-v1 on protocol 9 only",
      list(field(compatibility.body, "capabilities")).includes(BROWSING_MEMORY_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(BROWSING_MEMORY_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const adminRead = await call("POST", BROWSING_MEMORY_ROUTES.settings, { token: adaToken, json: {}, capabilities });
    check(
      "an admin reads the default: learning from browsing is off",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, { enabled: false }),
      summary(adminRead),
    );
    const unsupported = await call("POST", BROWSING_MEMORY_ROUTES.settings, { token: adaToken, json: {} });
    check(
      "the browsing memory routes without the capability get 400 browsingMemoryUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.browsingMemoryUnsupported")),
      summary(unsupported),
    );
    const memberRead = await call("POST", BROWSING_MEMORY_ROUTES.settings, { token: bobToken, json: {}, capabilities });
    const memberSet = await call("POST", BROWSING_MEMORY_ROUTES.update, {
      token: bobToken,
      json: { enabled: true },
      capabilities,
    });
    const invalid = await call("POST", BROWSING_MEMORY_ROUTES.update, {
      token: adaToken,
      json: { enabled: "yes" },
      capabilities,
    });
    check(
      "a member cannot read or set browsing memory, the host refuses a value that is not a boolean, and nothing is saved",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        invalid.status === 400 &&
        !browsingMemory.get().enabled &&
        !existsSync(browsingMemoryFile),
      [summary(memberRead), summary(memberSet), summary(invalid)],
    );
    const on = await call("POST", BROWSING_MEMORY_ROUTES.update, {
      token: adaToken,
      json: { enabled: true },
      capabilities,
    });
    const reloaded = new BrowsingMemoryPreferenceStore(browsingMemoryFile);
    await runCauseEffect(reloaded.load());
    check(
      "an admin turns learning from browsing on; the host saves it and a restart reads it",
      on.status === 200 &&
        isDeepStrictEqual(on.body, { enabled: true }) &&
        browsingMemory.get().enabled &&
        reloaded.get().enabled,
      summary(on),
    );
    const off = await call("POST", BROWSING_MEMORY_ROUTES.update, {
      token: adaToken,
      json: { enabled: false },
      capabilities,
    });
    check(
      "an admin turns learning from browsing off again",
      off.status === 200 && isDeepStrictEqual(off.body, { enabled: false }) && !browsingMemory.get().enabled,
      summary(off),
    );
  }

  {
    const capabilities = [REMOTE_CHAT_CONTENT_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises remote-chat-content-v1 on protocol 10 and not on protocol 9",
      list(field(compatibility.body, "capabilities")).includes(REMOTE_CHAT_CONTENT_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(REMOTE_CHAT_CONTENT_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const memberRead = await call("POST", REMOTE_CHAT_CONTENT_ROUTES.settings, {
      token: bobToken,
      json: {},
      capabilities,
    });
    const unsupported = await call("POST", REMOTE_CHAT_CONTENT_ROUTES.settings, { token: bobToken, json: {} });
    check(
      "a member reads the default: remote content in chats is on; without the capability the route gets 400",
      memberRead.status === 200 && isDeepStrictEqual(memberRead.body, { enabled: true }) && unsupported.status === 400,
      [summary(memberRead), summary(unsupported)],
    );

    const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
      TEAM_PROTOCOL_V1_WEBSOCKET,
      `openbot-token.${bobToken}`,
    ]);
    const seen: boolean[] = [];
    const waiters = new Set<() => void>();
    socket.addEventListener("message", (message) => {
      const value = JSON.parse(String(message.data));
      if (!isDynamicRecord(value) || value.type !== REMOTE_CHAT_CONTENT_EVENT || value.serverId !== serverId) return;
      if (typeof value.enabled === "boolean") seen.push(value.enabled);
      for (const wake of waiters) wake();
    });
    await new Promise<void>((resolveOpen, reject) => {
      socket.addEventListener("open", () => resolveOpen(), { once: true });
      socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
    });
    const until = (count: number) =>
      new Promise<boolean>((resolveReady) => {
        if (seen.length >= count) return resolveReady(true);
        const timer = setTimeout(() => {
          waiters.delete(wake);
          resolveReady(false);
        }, 5_000);
        const wake = () => {
          if (seen.length < count) return;
          clearTimeout(timer);
          waiters.delete(wake);
          resolveReady(true);
        };
        waiters.add(wake);
      });
    socket.send(JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities }));
    const atConnect = await until(1);
    check(
      "a member's event socket that declares remote-chat-content-v1 gets the setting at once",
      atConnect && isDeepStrictEqual(seen, [true]),
      seen,
    );

    const memberSet = await call("POST", REMOTE_CHAT_CONTENT_ROUTES.update, {
      token: bobToken,
      json: { enabled: false },
      capabilities,
    });
    const invalid = await call("POST", REMOTE_CHAT_CONTENT_ROUTES.update, {
      token: adaToken,
      json: { enabled: "yes" },
      capabilities,
    });
    check(
      "a member cannot turn remote content off, a bad value gets 400, and nothing is saved",
      errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        invalid.status === 400 &&
        remoteChatContent.get().enabled &&
        !existsSync(remoteChatContentFile),
      [summary(memberSet), summary(invalid)],
    );
    const off = await call("POST", REMOTE_CHAT_CONTENT_ROUTES.update, {
      token: adaToken,
      json: { enabled: false },
      capabilities,
    });
    const pushed = await until(2);
    const reloaded = new RemoteChatContentPreferenceStore(remoteChatContentFile);
    await runCauseEffect(reloaded.load());
    const memberAfter = await call("POST", REMOTE_CHAT_CONTENT_ROUTES.settings, {
      token: bobToken,
      json: {},
      capabilities,
    });
    check(
      "an admin turns remote content off: the host saves it, a restart reads it, and the member sees it at once",
      off.status === 200 &&
        isDeepStrictEqual(off.body, { enabled: false }) &&
        !reloaded.get().enabled &&
        pushed &&
        isDeepStrictEqual(seen, [true, false]) &&
        isDeepStrictEqual(memberAfter.body, { enabled: false }),
      [summary(off), seen, summary(memberAfter)],
    );
    const on = await call("POST", REMOTE_CHAT_CONTENT_ROUTES.update, {
      token: adaToken,
      json: { enabled: true },
      capabilities,
    });
    const pushedOn = await until(3);
    socket.close();
    check(
      "an admin turns remote content on again, and the member's socket gets it",
      on.status === 200 &&
        isDeepStrictEqual(on.body, { enabled: true }) &&
        remoteChatContent.get().enabled &&
        pushedOn &&
        isDeepStrictEqual(seen, [true, false, true]),
      [summary(on), seen],
    );
  }

  {
    const capabilities = [HOST_KEY_ROTATION_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises host-key-rotation-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(HOST_KEY_ROTATION_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(HOST_KEY_ROTATION_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", HOST_KEY_ROTATION_ROUTES.rotate, { token: owner.sessionToken, json: {} });
    check(
      "the server key route without the capability gets 400 hostKeyRotationUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.hostKeyRotationUnsupported")),
      summary(unsupported),
    );
    const adminRotate = await call("POST", HOST_KEY_ROTATION_ROUTES.rotate, {
      token: adaToken,
      json: {},
      capabilities,
    });
    const memberRotate = await call("POST", HOST_KEY_ROTATION_ROUTES.rotate, {
      token: bobToken,
      json: {},
      capabilities,
    });
    check(
      "an admin and a member cannot change the server key, and the host does not start a change",
      errorIs(adminRotate, 403, sourceText("error.team.ownerRequired")) &&
        errorIs(memberRotate, 403, sourceText("error.team.ownerRequired")) &&
        callsOf("rotateHostKey").length === 0,
      [summary(adminRotate), summary(memberRotate)],
    );
    const ownerRotate = await call("POST", HOST_KEY_ROTATION_ROUTES.rotate, {
      token: owner.sessionToken,
      json: {},
      capabilities,
    });
    check(
      "the owner changes the server key and gets only the new public key",
      ownerRotate.status === 200 &&
        isDeepStrictEqual(ownerRotate.body, { publicKey: ROTATED_HOST_KEY }) &&
        callsOf("rotateHostKey").length === 1,
      summary(ownerRotate),
    );
    refuseHostKeyRotation = true;
    const refusedRotate = await call("POST", HOST_KEY_ROTATION_ROUTES.rotate, {
      token: owner.sessionToken,
      json: {},
      capabilities,
    });
    refuseHostKeyRotation = false;
    check(
      "a refused key change gives the owner 409 with the reason, not a host fault",
      errorIs(refusedRotate, 409, sourceText("error.host.keyRotationRefused")),
      summary(refusedRotate),
    );
  }

  {
    const target = { agentId: "agent-ada", taskId: "task-1" };
    const unsupported = await call("POST", AGENT_THREADS_ROUTES.delete, { token: bobToken, json: target });
    check(
      "the thread delete route without agent-threads-v1 gets 400 threadRemoteUnsupported, and deletes nothing",
      errorIs(unsupported, 400, sourceText("error.backend.threadRemoteUnsupported")) &&
        callsOf("deleteTask").length === 0,
      summary(unsupported),
    );
    const deleted = await call("POST", AGENT_THREADS_ROUTES.delete, {
      token: bobToken,
      json: target,
      capabilities: [AGENT_HIDDEN_CAPABILITY, AGENT_THREADS_CAPABILITY],
    });
    check(
      "the thread delete route with agent-threads-v1 deletes the thread of the agent that the member names",
      deleted.status === 200 && isDeepStrictEqual(callsOf("deleteTask"), [[target]]),
      [summary(deleted), callsOf("deleteTask")],
    );
  }

  {
    const capabilities = [AGENT_HIDDEN_CAPABILITY, AGENT_THREAD_REPLIES_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-thread-replies-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(AGENT_THREAD_REPLIES_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(AGENT_THREAD_REPLIES_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const reply = {
      agentId: "agent-ada",
      taskId: "task-1",
      text: "About this answer",
      attachmentDraftIds: [],
      replyToMessageId: "message-7",
      clientMessageId: "client-1",
    };
    const unsupported = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, { token: bobToken, json: reply });
    check(
      "the reply route without the capability gets 400 threadRemoteUnsupported, and sends nothing",
      errorIs(unsupported, 400, sourceText("error.backend.threadRemoteUnsupported")) &&
        callsOf("sendTaskMessage").length === 0,
      summary(unsupported),
    );
    const sent = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, { token: bobToken, json: reply, capabilities });
    const [sentInput, sentSender] = callsOf("sendTaskMessage")[0] ?? [];
    check(
      "a member sends a reply to a side thread: the host gets the task, the reply target and the member, and answers the receipt",
      sent.status === 202 &&
        field(sent.body, "messageId") === "message-reply" &&
        isDeepStrictEqual(sentInput, reply) &&
        isDynamicRecord(sentSender) &&
        sentSender.id === bobId,
      [summary(sent), callsOf("sendTaskMessage")],
    );
    const extra = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, {
      token: bobToken,
      json: { ...reply, voiceRecordingDraftId: "voice-1" },
      capabilities,
    });
    const empty = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, {
      token: bobToken,
      json: { ...reply, text: " " },
      capabilities,
    });
    const noTarget = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, {
      token: bobToken,
      json: { ...reply, replyToMessageId: "" },
      capabilities,
    });
    check(
      "the frozen codec refuses an unknown field, a reply with no text and no file, and an empty reply target",
      extra.status === 400 &&
        empty.status === 400 &&
        noTarget.status === 400 &&
        callsOf("sendTaskMessage").length === 1,
      [summary(extra), summary(empty), summary(noTarget)],
    );
    const hidden = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, {
      token: bobToken,
      json: { ...reply, agentId: "agent-pi" },
      capabilities,
      protocol: 6,
    });
    const missing = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, {
      token: bobToken,
      json: { ...reply, agentId: "agent-none" },
      capabilities,
    });
    check(
      "an unknown agent, and an agent that the client protocol does not show, get 404 and send nothing",
      errorIs(hidden, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("sendTaskMessage").length === 1,
      [summary(hidden), summary(missing)],
    );
  }

  {
    const capabilities = [AGENT_HIDDEN_CAPABILITY, AGENT_THREAD_PAGES_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-thread-pages-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(AGENT_THREAD_PAGES_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(AGENT_THREAD_PAGES_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const request = { agentId: "agent-ada", taskId: "task-1", beforeMessageId: "message-7", limit: 50 };
    const unsupported = await call("POST", AGENT_THREAD_PAGES_ROUTES.readOlder, { token: bobToken, json: request });
    check(
      "the page route without the capability gets 400 threadRemoteUnsupported, and reads nothing",
      errorIs(unsupported, 400, sourceText("error.backend.threadRemoteUnsupported")) &&
        callsOf("readTaskPage").length === 0,
      summary(unsupported),
    );
    const page = await call("POST", AGENT_THREAD_PAGES_ROUTES.readOlder, {
      token: bobToken,
      json: request,
      capabilities,
    });
    const conversation = field(page.body, "conversation");
    const messages = list(field(conversation, "messages"));
    check(
      "a member reads the older messages of a side thread: the host gets the task, the message and the limit, and answers the page",
      page.status === 200 &&
        field(page.body, "hasOlder") === false &&
        messages.length === 1 &&
        field(messages[0], "id") === "message-older" &&
        isDeepStrictEqual(callsOf("readTaskPage")[0], [request]),
      [summary(page), callsOf("readTaskPage")],
    );
    const extra = await call("POST", AGENT_THREAD_PAGES_ROUTES.readOlder, {
      token: bobToken,
      json: { ...request, anchor: "latest" },
      capabilities,
    });
    const tooMany = await call("POST", AGENT_THREAD_PAGES_ROUTES.readOlder, {
      token: bobToken,
      json: { ...request, limit: 101 },
      capabilities,
    });
    const noMessage = await call("POST", AGENT_THREAD_PAGES_ROUTES.readOlder, {
      token: bobToken,
      json: { ...request, beforeMessageId: "" },
      capabilities,
    });
    check(
      "the frozen codec refuses an unknown field, a limit over 100, and an empty message id",
      extra.status === 400 &&
        tooMany.status === 400 &&
        noMessage.status === 400 &&
        callsOf("readTaskPage").length === 1,
      [summary(extra), summary(tooMany), summary(noMessage)],
    );
    const hidden = await call("POST", AGENT_THREAD_PAGES_ROUTES.readOlder, {
      token: bobToken,
      json: { ...request, agentId: "agent-pi" },
      capabilities,
      protocol: 6,
    });
    const missing = await call("POST", AGENT_THREAD_PAGES_ROUTES.readOlder, {
      token: bobToken,
      json: { ...request, agentId: "agent-none" },
      capabilities,
    });
    check(
      "an unknown agent, and an agent that the client protocol does not show, get 404 and read nothing",
      errorIs(hidden, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("readTaskPage").length === 1,
      [summary(hidden), summary(missing)],
    );
  }

  // Archived threads are not routed in the merged Team API, so their check block was removed in the 0.88 rebase.

  {
    const capabilities = [LOCAL_SERVERS_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises local-servers-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(LOCAL_SERVERS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(LOCAL_SERVERS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", LOCAL_SERVERS_ROUTES.list, { token: owner.sessionToken, json: {} });
    check(
      "the local servers route without the capability gets 400 localServersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.localServersUnsupported")),
      summary(unsupported),
    );
    const adminCreate = await call("POST", LOCAL_SERVERS_ROUTES.create, {
      token: adaToken,
      json: { name: "Admin studio" },
      capabilities,
    });
    const memberList = await call("POST", LOCAL_SERVERS_ROUTES.list, { token: bobToken, json: {}, capabilities });
    check(
      "an admin and a member cannot list or create servers on the host computer",
      errorIs(adminCreate, 403, sourceText("error.team.ownerRequired")) &&
        errorIs(memberList, 403, sourceText("error.team.ownerRequired")) &&
        callsOf("createLocalServer").length === 0,
      [summary(adminCreate), summary(memberList)],
    );
    const shortName = await call("POST", LOCAL_SERVERS_ROUTES.create, {
      token: owner.sessionToken,
      json: { name: "Lab" },
      capabilities,
    });
    check(
      "a name that the server name check refuses gives the owner 409 with the reason",
      errorIs(
        shortName,
        409,
        sourceText("error.team.serverNameLength", { min: INPUT_LIMITS.serverNameMin, max: INPUT_LIMITS.serverName }),
      ) && callsOf("createLocalServer").length === 0,
      summary(shortName),
    );
    const ownerCreate = await call("POST", LOCAL_SERVERS_ROUTES.create, {
      token: owner.sessionToken,
      json: { name: "Design studio" },
      capabilities,
    });
    const ownerList = await call("POST", LOCAL_SERVERS_ROUTES.list, {
      token: owner.sessionToken,
      json: {},
      capabilities,
    });
    const created = { serverId: "local-server-1", name: "Design studio", published: true };
    check(
      "the owner creates a server on the host computer and then lists it with the limit",
      ownerCreate.status === 200 &&
        isDeepStrictEqual(ownerCreate.body, created) &&
        ownerList.status === 200 &&
        isDeepStrictEqual(ownerList.body, { servers: [created], limit: 5 }) &&
        isDeepStrictEqual(callsOf("createLocalServer"), [["Design studio"]]),
      [summary(ownerCreate), summary(ownerList)],
    );
    const memberDelete = await call("POST", LOCAL_SERVERS_ROUTES.delete, {
      token: bobToken,
      json: { serverId: created.serverId },
      capabilities,
    });
    const unknownDelete = await call("POST", LOCAL_SERVERS_ROUTES.delete, {
      token: owner.sessionToken,
      json: { serverId: "not-on-this-computer" },
      capabilities,
    });
    check(
      "a member cannot delete a server on the host computer, and a server that is not there gets 409",
      errorIs(memberDelete, 403, sourceText("error.team.ownerRequired")) &&
        errorIs(unknownDelete, 409, sourceText("error.remote.localServerNotFound")) &&
        callsOf("deleteLocalServer").length === 0,
      [summary(memberDelete), summary(unknownDelete)],
    );
    const ownerDelete = await call("POST", LOCAL_SERVERS_ROUTES.delete, {
      token: owner.sessionToken,
      json: { serverId: created.serverId },
      capabilities,
    });
    const afterDelete = await call("POST", LOCAL_SERVERS_ROUTES.list, {
      token: owner.sessionToken,
      json: {},
      capabilities,
    });
    check(
      "the owner deletes a server on the host computer, and the list no longer has it",
      ownerDelete.status === 200 &&
        isDeepStrictEqual(ownerDelete.body, {}) &&
        isDeepStrictEqual(afterDelete.body, { servers: [], limit: 5 }) &&
        isDeepStrictEqual(callsOf("deleteLocalServer"), [[created.serverId]]),
      [summary(ownerDelete), summary(afterDelete)],
    );
  }

  {
    const capabilities = [AGENT_NOTIFICATION_LEVELS_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises agent-notification-levels-v1 to a protocol 9 peer",
      list(field(compatibility.body, "capabilities")).includes(AGENT_NOTIFICATION_LEVELS_CAPABILITY) &&
        list(field(compatibility.body, "capabilities")).includes(TEAM_LONG_CAPABILITY_LISTS_CAPABILITY),
      summary(compatibility),
    );
    for (const protocol of [7, 8]) {
      const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol });
      const names = list(field(older.body, "capabilities"));
      check(
        `a protocol ${protocol} peer gets at most 128 capabilities and none of protocol 9`,
        older.status === 200 &&
          names.length <= 128 &&
          !names.includes(AGENT_NOTIFICATION_LEVELS_CAPABILITY) &&
          !names.includes(TEAM_LONG_CAPABILITY_LISTS_CAPABILITY),
        `${names.length} capabilities`,
      );
    }
    const unsupported = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.read, { token: bobToken, json: {} });
    check(
      "the agent notification level routes without the capability get 400 agentNotificationLevelsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentNotificationLevelsUnsupported")),
      summary(unsupported),
    );
    const memberSet = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", level: "nothing" },
      capabilities,
    });
    const memberRead = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.read, {
      token: bobToken,
      json: {},
      capabilities,
    });
    const adminRead = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities,
    });
    check(
      "a member sets a level for an agent; it is the member's own, and another member does not see it",
      memberSet.status === 200 &&
        isDeepStrictEqual(memberSet.body, { server: null, agents: [{ agentId: "agent-ada", level: "nothing" }] }) &&
        isDeepStrictEqual(memberRead.body, memberSet.body) &&
        adminRead.status === 200 &&
        isDeepStrictEqual(adminRead.body, { server: null, agents: [] }),
      [summary(memberSet), summary(memberRead), summary(adminRead)],
    );
    const missing = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-none", level: "all" },
      capabilities,
    });
    const hiddenSet = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-pi", level: "all" },
      capabilities,
      protocol: 6,
    });
    const invalid = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", level: "loud" },
      capabilities,
    });
    check(
      "an unknown agent and an agent that the client protocol does not show get 404, and a wrong level gets 400",
      errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenSet, 404, sourceText("error.team.agentNotFound")) &&
        invalid.status === 400,
      [summary(missing), summary(hiddenSet), summary(invalid)],
    );
    const saved = JSON.parse(readFileSync(agentLevelsFile, "utf8"));
    const memberKeys = isDynamicRecord(saved) && isDynamicRecord(saved.members) ? Object.keys(saved.members) : [];
    const reloaded = new AgentNotificationLevelStore(agentLevelsFile);
    await runCauseEffect(reloaded.load());
    const reloadedLevels = memberKeys.map((key) => reloaded.snapshot(key));
    const cleared = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", level: null },
      capabilities,
    });
    check(
      "the host keeps the level after a restart, and a null level removes it",
      memberKeys.length === 1 &&
        isDeepStrictEqual(reloadedLevels, [{ server: null, agents: [{ agentId: "agent-ada", level: "nothing" }] }]) &&
        cleared.status === 200 &&
        isDeepStrictEqual(cleared.body, { server: null, agents: [] }),
      [summary(cleared), reloadedLevels],
    );
    const serverSet = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.server, {
      token: bobToken,
      json: { level: "needs-me" },
      capabilities,
    });
    const adminServerRead = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.read, {
      token: adaToken,
      json: {},
      capabilities,
    });
    const serverInvalid = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.server, {
      token: bobToken,
      json: { level: "loud" },
      capabilities,
    });
    const serverReloaded = new AgentNotificationLevelStore(agentLevelsFile);
    await runCauseEffect(serverReloaded.load());
    const keptServerLevels = memberKeys.map((key) => serverReloaded.serverLevel(key));
    const serverCleared = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.server, {
      token: bobToken,
      json: { level: null },
      capabilities,
    });
    check(
      "a member sets their own server level, another member does not see it, a restart keeps it, and null removes it",
      serverSet.status === 200 &&
        isDeepStrictEqual(serverSet.body, { server: "needs-me", agents: [] }) &&
        isDeepStrictEqual(adminServerRead.body, { server: null, agents: [] }) &&
        serverInvalid.status === 400 &&
        isDeepStrictEqual(keptServerLevels, ["needs-me"]) &&
        isDeepStrictEqual(serverCleared.body, { server: null, agents: [] }),
      [summary(serverSet), summary(adminServerRead), summary(serverInvalid), keptServerLevels, summary(serverCleared)],
    );

    const together = await Promise.all([
      call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
        token: bobToken,
        json: { agentId: "agent-ada", level: "nothing" },
        capabilities,
      }),
      call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
        token: bobToken,
        json: { agentId: "agent-oc", level: "all" },
        capabilities,
      }),
      call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.server, {
        token: bobToken,
        json: { level: "needs-me" },
        capabilities,
      }),
    ]);
    const afterTogether = await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.read, {
      token: bobToken,
      json: {},
      capabilities,
    });
    const togetherAgents = isDynamicRecord(afterTogether.body)
      ? list(afterTogether.body.agents).toSorted((left, right) =>
          String(isDynamicRecord(left) ? left.agentId : "").localeCompare(
            String(isDynamicRecord(right) ? right.agentId : ""),
          ),
        )
      : [];
    check(
      "level changes that a member makes at the same time all stay",
      together.every((reply) => reply.status === 200) &&
        isDynamicRecord(afterTogether.body) &&
        afterTogether.body.server === "needs-me" &&
        isDeepStrictEqual(togetherAgents, [
          { agentId: "agent-ada", level: "nothing" },
          { agentId: "agent-oc", level: "all" },
        ]),
      [together.map(summary), summary(afterTogether)],
    );
    for (const agentId of ["agent-ada", "agent-oc"])
      await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
        token: bobToken,
        json: { agentId, level: null },
        capabilities,
      });
    await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.server, {
      token: bobToken,
      json: { level: null },
      capabilities,
    });

    const openLevelsSocket = async (token: string) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const events: unknown[] = [];
      const waiters = new Set<() => void>();
      socket.addEventListener("message", (message) => {
        const value = JSON.parse(String(message.data));
        if (isDynamicRecord(value) && value.type === "agent-notification-levels-changed") {
          events.push(value);
          for (const wake of waiters) wake();
        }
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      socket.send(
        JSON.stringify({
          type: "agent-event-scope",
          includeConversations: false,
          capabilities: [AGENT_NOTIFICATION_LEVELS_CAPABILITY],
        }),
      );
      const arrived = (deadlineMs: number) =>
        new Promise<boolean>((resolveArrived) => {
          if (events.length > 0) return resolveArrived(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveArrived(false);
          }, deadlineMs);
          const wake = () => {
            clearTimeout(timer);
            waiters.delete(wake);
            resolveArrived(true);
          };
          waiters.add(wake);
        });
      return { socket, events, arrived };
    };
    const changeUntilEvent = async (
      device: Awaited<ReturnType<typeof openLevelsSocket>>,
      change: () => Promise<unknown>,
    ) => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await change();
        if (await device.arrived(5_000)) return true;
      }
      return false;
    };
    const bobOther = await openLevelsSocket(bobToken);
    const adaDevice = await openLevelsSocket(adaToken);
    const bobGot = await changeUntilEvent(bobOther, () =>
      call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.server, { token: bobToken, json: { level: "all" }, capabilities }),
    );
    const adaGot = await changeUntilEvent(adaDevice, () =>
      call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
        token: adaToken,
        json: { agentId: "agent-ada", level: "needs-me" },
        capabilities,
      }),
    );
    const bobEvents = [...bobOther.events].slice(0, 1);
    const adaEvents = [...adaDevice.events].slice(0, 1);
    bobOther.socket.close();
    adaDevice.socket.close();
    await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.server, {
      token: bobToken,
      json: { level: null },
      capabilities,
    });
    await call("POST", AGENT_NOTIFICATION_LEVELS_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", level: null },
      capabilities,
    });
    check(
      "a change of a member's levels reaches the other devices of that member at once, and no other member",
      bobGot &&
        adaGot &&
        isDeepStrictEqual(bobEvents, [{ type: "agent-notification-levels-changed", server: "all", agents: [] }]) &&
        isDeepStrictEqual(adaEvents, [
          {
            type: "agent-notification-levels-changed",
            server: null,
            agents: [{ agentId: "agent-ada", level: "needs-me" }],
          },
        ]),
      [bobEvents, adaEvents],
    );
  }

  {
    const capabilities = [NOTIFICATION_RULES_CAPABILITY, AGENT_NOTIFICATION_LEVELS_CAPABILITY];
    const rulesCall = (path: string, token: string, json: unknown, protocol?: number) =>
      call("POST", path, { token, json, capabilities, ...(protocol === undefined ? {} : { protocol }) });
    const allKinds = ["input", "approval", "sign-in", "browser", "reply", "failed", "workflow", "channel", "thread"];
    const withoutReply = allKinds.filter((kind) => kind !== "reply");
    const devices = { computer: true, phone: true };
    const exception = (scope: string, id: string, level: string, kinds: string[] = []) => ({
      scope,
      id,
      level,
      kinds,
      devices,
      mute: null,
    });
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises notification-rules-v1 to a protocol 10 peer only",
      list(field(compatibility.body, "capabilities")).includes(NOTIFICATION_RULES_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(NOTIFICATION_RULES_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", NOTIFICATION_RULES_ROUTES.read, { token: bobToken, json: {} });
    check(
      "the notification rules routes without the capability get 400 notificationRulesUnsupported",
      unsupported.status === 400,
      summary(unsupported),
    );
    await rulesCall(AGENT_NOTIFICATION_LEVELS_ROUTES.server, bobToken, { level: "needs-me" });
    const legacyView = await rulesCall(NOTIFICATION_RULES_ROUTES.read, bobToken, {});
    const adaView = await rulesCall(NOTIFICATION_RULES_ROUTES.read, adaToken, {});
    check(
      "a member with no saved rules reads the rules made from the levels, and another member reads their own",
      legacyView.status === 200 &&
        field(legacyView.body, "saved") === false &&
        isDeepStrictEqual(field(legacyView.body, "exceptions"), [exception("server", "server", "needs-me")]) &&
        isDeepStrictEqual(field(legacyView.body, "defaults", "kinds"), allKinds) &&
        adaView.status === 200 &&
        field(adaView.body, "saved") === false &&
        isDeepStrictEqual(field(adaView.body, "exceptions"), []),
      [summary(legacyView), summary(adaView)],
    );
    const defaults = { kinds: withoutReply, phoneOnlyWhenAway: false, awayAfterSeconds: 120, updatedAt: 100 };
    const defaultsSet = await rulesCall(NOTIFICATION_RULES_ROUTES.defaults, bobToken, { defaults });
    const levelsAfterDefaults = await rulesCall(AGENT_NOTIFICATION_LEVELS_ROUTES.read, bobToken, {});
    check(
      "a member saves the defaults; the rules are saved and keep the server exception from the levels",
      defaultsSet.status === 200 &&
        field(defaultsSet.body, "saved") === true &&
        isDeepStrictEqual(field(defaultsSet.body, "defaults"), defaults) &&
        isDeepStrictEqual(field(defaultsSet.body, "exceptions"), [exception("server", "server", "needs-me")]) &&
        isDeepStrictEqual(levelsAfterDefaults.body, { server: "needs-me", agents: [] }),
      [summary(defaultsSet), summary(levelsAfterDefaults)],
    );
    const staleDefaults = await rulesCall(NOTIFICATION_RULES_ROUTES.defaults, bobToken, {
      defaults: { ...defaults, kinds: [], updatedAt: 50 },
    });
    const newerDefaults = await rulesCall(NOTIFICATION_RULES_ROUTES.defaults, bobToken, {
      defaults: { ...defaults, awayAfterSeconds: 300, updatedAt: 200 },
    });
    check(
      "defaults with an older updatedAt do not replace newer defaults, and newer defaults do",
      staleDefaults.status === 200 &&
        isDeepStrictEqual(field(staleDefaults.body, "defaults"), defaults) &&
        field(newerDefaults.body, "defaults", "awayAfterSeconds") === 300 &&
        field(newerDefaults.body, "defaults", "updatedAt") === 200,
      [summary(staleDefaults), summary(newerDefaults)],
    );
    const agentSet = await rulesCall(NOTIFICATION_RULES_ROUTES.exception, bobToken, {
      exception: exception("agent", "agent-ada", "nothing"),
    });
    const levelsAfterAgent = await rulesCall(AGENT_NOTIFICATION_LEVELS_ROUTES.read, bobToken, {});
    check(
      "an agent exception also writes the nearest level for clients that read only the levels",
      agentSet.status === 200 &&
        list(field(agentSet.body, "exceptions")).some((entry) =>
          isDeepStrictEqual(entry, exception("agent", "agent-ada", "nothing")),
        ) &&
        isDeepStrictEqual(levelsAfterAgent.body, {
          server: "needs-me",
          agents: [{ agentId: "agent-ada", level: "nothing" }],
        }),
      [summary(agentSet), summary(levelsAfterAgent)],
    );
    await rulesCall(AGENT_NOTIFICATION_LEVELS_ROUTES.set, bobToken, { agentId: "agent-oc", level: "all" });
    await rulesCall(AGENT_NOTIFICATION_LEVELS_ROUTES.server, bobToken, { level: null });
    const afterLegacy = await rulesCall(NOTIFICATION_RULES_ROUTES.read, bobToken, {});
    const legacyExceptions = list(field(afterLegacy.body, "exceptions"));
    check(
      "a level that an older client writes changes the saved rules of the member",
      afterLegacy.status === 200 &&
        field(afterLegacy.body, "saved") === true &&
        legacyExceptions.some((entry) => isDeepStrictEqual(entry, exception("agent", "agent-oc", "all"))) &&
        !legacyExceptions.some((entry) => field(entry, "scope") === "server") &&
        field(afterLegacy.body, "defaults", "updatedAt") === 200,
      summary(afterLegacy),
    );
    const adaAfter = await rulesCall(NOTIFICATION_RULES_ROUTES.read, adaToken, {});
    const adaLevels = await rulesCall(AGENT_NOTIFICATION_LEVELS_ROUTES.read, adaToken, {});
    check(
      "the rules of a member do not change the rules or levels of another member",
      field(adaAfter.body, "saved") === false &&
        isDeepStrictEqual(field(adaAfter.body, "exceptions"), []) &&
        isDeepStrictEqual(adaLevels.body, { server: null, agents: [] }),
      [summary(adaAfter), summary(adaLevels)],
    );
    const missingAgent = await rulesCall(NOTIFICATION_RULES_ROUTES.exception, bobToken, {
      exception: exception("agent", "agent-none", "all"),
    });
    const hiddenAgent = await rulesCall(
      NOTIFICATION_RULES_ROUTES.exception,
      bobToken,
      { exception: exception("agent", "agent-pi", "all") },
      6,
    );
    const missingChannel = await rulesCall(NOTIFICATION_RULES_ROUTES.exception, bobToken, {
      exception: exception("channel", "channel-none", "all"),
    });
    const invalidLevel = await rulesCall(NOTIFICATION_RULES_ROUTES.exception, bobToken, {
      exception: exception("agent", "agent-ada", "loud"),
    });
    const invalidAway = await rulesCall(NOTIFICATION_RULES_ROUTES.defaults, bobToken, {
      defaults: { ...defaults, awayAfterSeconds: 45, updatedAt: 300 },
    });
    check(
      "an unknown agent, an agent that the client protocol does not show and an unknown channel get 404, and a wrong value gets 400",
      errorIs(missingAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missingChannel, 404, sourceText("error.backend.channelNotFound")) &&
        invalidLevel.status === 400 &&
        invalidAway.status === 400,
      [
        summary(missingAgent),
        summary(hiddenAgent),
        summary(missingChannel),
        summary(invalidLevel),
        summary(invalidAway),
      ],
    );
    await rulesCall(NOTIFICATION_RULES_ROUTES.exception, bobToken, {
      exception: exception("agent", "agent-pi", "all"),
    });
    const hiddenRead = await rulesCall(NOTIFICATION_RULES_ROUTES.read, bobToken, {}, 6);
    const shownRead = await rulesCall(NOTIFICATION_RULES_ROUTES.read, bobToken, {});
    check(
      "the rules of an agent that the client protocol does not show are kept but not sent",
      !list(field(hiddenRead.body, "exceptions")).some((entry) => field(entry, "id") === "agent-pi") &&
        list(field(shownRead.body, "exceptions")).some((entry) => field(entry, "id") === "agent-pi"),
      [summary(hiddenRead), summary(shownRead)],
    );
    const removed = await rulesCall(NOTIFICATION_RULES_ROUTES.removeException, bobToken, {
      scope: "agent",
      id: "agent-ada",
    });
    const levelsAfterRemove = await rulesCall(AGENT_NOTIFICATION_LEVELS_ROUTES.read, bobToken, {});
    check(
      "a removed exception leaves the rules and the levels",
      removed.status === 200 &&
        !list(field(removed.body, "exceptions")).some((entry) => field(entry, "id") === "agent-ada") &&
        !list(field(levelsAfterRemove.body, "agents")).some((entry) => field(entry, "agentId") === "agent-ada"),
      [summary(removed), summary(levelsAfterRemove)],
    );
    const reloadedLevels = new AgentNotificationLevelStore(agentLevelsFile);
    const reloadedRules = new LocalNotificationRulesStore(notificationRulesFile, reloadedLevels);
    await runCauseEffect(reloadedLevels.load());
    await runCauseEffect(reloadedRules.load());
    const levelsFile = JSON.parse(readFileSync(agentLevelsFile, "utf8"));
    check(
      "the host keeps the rules after a restart, and the levels file keeps its released version",
      isDeepStrictEqual(reloadedRules.rules(bobId), notificationRules.rules(bobId)) &&
        reloadedRules.savedRules(adaId) === null &&
        isDynamicRecord(levelsFile) &&
        levelsFile.version === 2,
      reloadedRules.rules(bobId),
    );

    const openRulesSocket = async (token: string) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const events: Json[] = [];
      const levelEvents: Json[] = [];
      const waiters = new Set<() => void>();
      socket.addEventListener("message", (message) => {
        const value = parseJson(String(message.data));
        const type = field(value, "type");
        if (type === "agent-notification-levels-changed") levelEvents.push(value);
        if (type === "notification-rules-changed") {
          events.push(value);
          for (const wake of waiters) wake();
        }
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      socket.send(JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities }));
      const arrived = (deadlineMs: number) =>
        new Promise<boolean>((resolveArrived) => {
          if (events.length > 0) return resolveArrived(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveArrived(false);
          }, deadlineMs);
          const wake = () => {
            clearTimeout(timer);
            waiters.delete(wake);
            resolveArrived(true);
          };
          waiters.add(wake);
        });
      return { socket, events, levelEvents, arrived };
    };
    const changeUntilEvent = async (
      device: Awaited<ReturnType<typeof openRulesSocket>>,
      change: () => Promise<unknown>,
    ) => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await change();
        if (await device.arrived(5_000)) return true;
      }
      return false;
    };
    const bobOther = await openRulesSocket(bobToken);
    const adaDevice = await openRulesSocket(adaToken);
    const bobGot = await changeUntilEvent(bobOther, () =>
      rulesCall(NOTIFICATION_RULES_ROUTES.exception, bobToken, {
        exception: { ...exception("server", "server", "default"), mute: { until: null } },
      }),
    );
    const adaGot = await changeUntilEvent(adaDevice, () =>
      rulesCall(NOTIFICATION_RULES_ROUTES.exception, adaToken, {
        exception: exception("agent", "agent-ada", "needs-me"),
      }),
    );
    const bobEvent = bobOther.events[0];
    const adaEvent = adaDevice.events[0];
    const bobLevelEvents = bobOther.levelEvents.length;
    bobOther.socket.close();
    adaDevice.socket.close();
    check(
      "a change of a member's rules reaches the other devices of that member with the levels, and no other member",
      bobGot &&
        adaGot &&
        bobLevelEvents > 0 &&
        isDeepStrictEqual(field(bobEvent, "rules", "defaults"), notificationRules.rules(bobId).defaults) &&
        list(field(bobEvent, "rules", "exceptions")).some((entry) =>
          isDeepStrictEqual(entry, { ...exception("server", "server", "default"), mute: { until: null } }),
        ) &&
        isDeepStrictEqual(field(adaEvent, "rules"), notificationRules.rules(adaId)) &&
        bobOther.events.every((event) => field(event, "rules", "defaults", "updatedAt") === 200) &&
        adaDevice.events.every((event) => field(event, "rules", "defaults", "updatedAt") === 0),
      [bobEvent, adaEvent],
    );
  }

  {
    const capabilities = [SIDEBAR_PINS_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises sidebar-pins-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(SIDEBAR_PINS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(SIDEBAR_PINS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", SIDEBAR_PINS_ROUTES.read, { token: bobToken, json: {} });
    check(
      "the pinned chats routes without the capability get 400 sidebarPinsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.sidebarPinsUnsupported")),
      summary(unsupported),
    );
    const first = await call("POST", SIDEBAR_PINS_ROUTES.read, { token: bobToken, json: {}, capabilities });
    const seeded = await call("POST", SIDEBAR_PINS_ROUTES.seed, {
      token: bobToken,
      json: {
        items: [
          { kind: "agent", id: "agent-ada" },
          { kind: "channel", id: "channel-plans" },
        ],
      },
      capabilities,
    });
    const seededAgain = await call("POST", SIDEBAR_PINS_ROUTES.seed, {
      token: bobToken,
      json: { items: [{ kind: "agent", id: "agent-oc" }] },
      capabilities,
    });
    check(
      "a member without pins reads an empty list with no time, and the first seed saves the pins of the device once",
      first.status === 200 &&
        isDeepStrictEqual(first.body, { items: [], updatedAt: null }) &&
        seeded.status === 200 &&
        isDynamicRecord(seeded.body) &&
        isDeepStrictEqual(seeded.body.items, [
          { kind: "agent", id: "agent-ada" },
          { kind: "channel", id: "channel-plans" },
        ]) &&
        typeof seeded.body.updatedAt === "string" &&
        isDeepStrictEqual(seededAgain.body, seeded.body),
      [summary(first), summary(seeded), summary(seededAgain)],
    );
    const replaced = await call("POST", SIDEBAR_PINS_ROUTES.set, {
      token: bobToken,
      json: {
        items: [
          { kind: "channel", id: "channel-plans" },
          { kind: "agent", id: "agent-oc" },
          { kind: "agent", id: "agent-pi" },
        ],
      },
      capabilities,
    });
    const adminRead = await call("POST", SIDEBAR_PINS_ROUTES.read, { token: adaToken, json: {}, capabilities });
    check(
      "a member replaces their pins in a new order, and another member does not see them",
      replaced.status === 200 &&
        isDynamicRecord(replaced.body) &&
        isDeepStrictEqual(replaced.body.items, [
          { kind: "channel", id: "channel-plans" },
          { kind: "agent", id: "agent-oc" },
          { kind: "agent", id: "agent-pi" },
        ]) &&
        isDeepStrictEqual(adminRead.body, { items: [], updatedAt: null }),
      [summary(replaced), summary(adminRead)],
    );
    const olderRead = await call("POST", SIDEBAR_PINS_ROUTES.read, {
      token: bobToken,
      json: {},
      capabilities,
      protocol: 6,
    });
    const olderSet = await call("POST", SIDEBAR_PINS_ROUTES.set, {
      token: bobToken,
      json: { items: [{ kind: "agent", id: "agent-oc" }] },
      capabilities,
      protocol: 6,
    });
    const afterOlder = await call("POST", SIDEBAR_PINS_ROUTES.read, { token: bobToken, json: {}, capabilities });
    check(
      "a peer that cannot see an agent does not read its pin, and its save keeps that pin",
      isDynamicRecord(olderRead.body) &&
        isDeepStrictEqual(olderRead.body.items, [
          { kind: "channel", id: "channel-plans" },
          { kind: "agent", id: "agent-oc" },
        ]) &&
        isDynamicRecord(olderSet.body) &&
        isDeepStrictEqual(olderSet.body.items, [{ kind: "agent", id: "agent-oc" }]) &&
        isDynamicRecord(afterOlder.body) &&
        isDeepStrictEqual(afterOlder.body.items, [
          { kind: "agent", id: "agent-oc" },
          { kind: "agent", id: "agent-pi" },
        ]),
      [summary(olderRead), summary(olderSet), summary(afterOlder)],
    );
    const invalid = await Promise.all(
      [
        {
          items: [
            { kind: "agent", id: "agent-oc" },
            { kind: "agent", id: "agent-oc" },
          ],
        },
        { items: [{ kind: "workflow", id: "workflow-1" }] },
        { items: [], extra: true },
        { items: [{ kind: "agent", id: "" }] },
      ].map((json) => call("POST", SIDEBAR_PINS_ROUTES.set, { token: bobToken, json, capabilities })),
    );
    const afterInvalid = await call("POST", SIDEBAR_PINS_ROUTES.read, { token: bobToken, json: {}, capabilities });
    check(
      "a duplicate pin, an unknown kind, an extra field and an empty id get 400 and change nothing",
      invalid.every((reply) => reply.status === 400) && isDeepStrictEqual(afterInvalid.body, afterOlder.body),
      [invalid.map(summary), summary(afterInvalid)],
    );
    const saved = JSON.parse(readFileSync(sidebarPinsFile, "utf8"));
    const pinKeys = isDynamicRecord(saved) && isDynamicRecord(saved.members) ? Object.keys(saved.members) : [];
    const reloaded = new SidebarPinStore(sidebarPinsFile);
    await runCauseEffect(reloaded.load());
    check(
      "the host keeps the pins after a restart",
      pinKeys.length === 1 &&
        isDeepStrictEqual(
          pinKeys.map((key) => reloaded.snapshot(key)),
          [afterOlder.body],
        ),
      pinKeys.map((key) => reloaded.snapshot(key)),
    );

    const openPinsSocket = async (token: string) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const events: unknown[] = [];
      const waiters = new Set<() => void>();
      socket.addEventListener("message", (message) => {
        const value = JSON.parse(String(message.data));
        if (isDynamicRecord(value) && value.type === "sidebar-pins-changed") {
          events.push(value);
          for (const wake of waiters) wake();
        }
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      socket.send(JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities }));
      const arrived = (deadlineMs: number) =>
        new Promise<boolean>((resolveArrived) => {
          if (events.length > 0) return resolveArrived(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveArrived(false);
          }, deadlineMs);
          const wake = () => {
            clearTimeout(timer);
            waiters.delete(wake);
            resolveArrived(true);
          };
          waiters.add(wake);
        });
      return { socket, events, arrived };
    };
    const changeUntilEvent = async (
      device: Awaited<ReturnType<typeof openPinsSocket>>,
      token: string,
      lists: { kind: string; id: string }[][],
    ) => {
      for (const items of lists) {
        await call("POST", SIDEBAR_PINS_ROUTES.set, { token, json: { items }, capabilities });
        if (await device.arrived(5_000)) return items;
      }
      return null;
    };
    await call("POST", SIDEBAR_PINS_ROUTES.set, { token: bobToken, json: { items: [] }, capabilities });
    const bobOther = await openPinsSocket(bobToken);
    const adaDevice = await openPinsSocket(adaToken);
    const bobLists = [
      [{ kind: "channel", id: "channel-bob-1" }],
      [{ kind: "channel", id: "channel-bob-2" }],
      [
        { kind: "channel", id: "channel-bob-1" },
        { kind: "channel", id: "channel-bob-2" },
      ],
    ];
    const bobSent = await changeUntilEvent(bobOther, bobToken, bobLists);
    const adaLists = [
      [{ kind: "channel", id: "channel-ada-1" }],
      [{ kind: "channel", id: "channel-ada-2" }],
      [
        { kind: "channel", id: "channel-ada-1" },
        { kind: "channel", id: "channel-ada-2" },
      ],
    ];
    const adaSent = await changeUntilEvent(adaDevice, adaToken, adaLists);
    const bobEvent = bobOther.events[0];
    const adaEvent = adaDevice.events[0];
    bobOther.socket.close();
    adaDevice.socket.close();
    check(
      "a change of a member's pins reaches the other devices of that member at once, and no other member",
      bobSent !== null &&
        adaSent !== null &&
        isDynamicRecord(bobEvent) &&
        bobLists.some((items) => isDeepStrictEqual(bobEvent.items, items)) &&
        typeof bobEvent.updatedAt === "string" &&
        isDynamicRecord(adaEvent) &&
        adaLists.some((items) => isDeepStrictEqual(adaEvent.items, items)),
      [bobEvent, adaEvent],
    );
  }

  // Sidebar folder pins are not in the merged Team API, so their check block was removed in the 0.88 rebase.

  {
    const openInvalidationSocket = async (token: string) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const revisions: number[] = [];
      const waiters = new Set<() => void>();
      socket.addEventListener("message", (message) => {
        const value = JSON.parse(String(message.data));
        if (isDynamicRecord(value) && value.type === "conversation-invalidated" && typeof value.revision === "number") {
          revisions.push(value.revision);
          for (const wake of waiters) wake();
        }
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      const arrived = (revision: number) =>
        new Promise<boolean>((resolveArrived) => {
          if (revisions.includes(revision)) return resolveArrived(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveArrived(false);
          }, 5_000);
          const wake = () => {
            if (!revisions.includes(revision)) return;
            clearTimeout(timer);
            waiters.delete(wake);
            resolveArrived(true);
          };
          waiters.add(wake);
        });
      return { socket, revisions, arrived };
    };
    const emit = (revision: number, memberId?: string) => {
      for (const listener of agentEventListeners)
        listener({ type: "conversation-invalidated", agentId: "agent-ada", revision }, memberId);
    };
    const adaDevice = await openInvalidationSocket(adaToken);
    const bobDevice = await openInvalidationSocket(bobToken);
    emit(90_500);
    const ready = (await adaDevice.arrived(90_500)) && (await bobDevice.arrived(90_500));
    emit(90_501, adaId);
    emit(90_502);
    const after = (await adaDevice.arrived(90_502)) && (await bobDevice.arrived(90_502));
    adaDevice.socket.close();
    bobDevice.socket.close();
    check(
      "an invalidation for one member reaches the connections of that member, and no other member",
      ready &&
        after &&
        isDeepStrictEqual(adaDevice.revisions, [90_500, 90_501, 90_502]) &&
        isDeepStrictEqual(bobDevice.revisions, [90_500, 90_502]),
      { ada: adaDevice.revisions, bob: bobDevice.revisions },
    );
  }

  {
    const capabilities = [PROVIDER_DEFAULT_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 7 });
    check(
      "the host advertises provider-default-v1",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_DEFAULT_CAPABILITY),
      summary(compatibility),
    );
    const adminRead = await call("POST", PROVIDER_DEFAULT_ROUTES.settings, { token: adaToken, json: {}, capabilities });
    check(
      "an admin reads the default provider of the host",
      adminRead.status === 200 && isDeepStrictEqual(adminRead.body, { provider: "codex", model: null }),
      summary(adminRead),
    );
    const unsupported = await call("POST", PROVIDER_DEFAULT_ROUTES.settings, { token: adaToken, json: {} });
    check(
      "the default-provider routes without the capability get 400 providerDefaultUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providerDefaultUnsupported")),
      summary(unsupported),
    );
    const writes = callsOf("setDefaultProvider").length;
    const memberRead = await call("POST", PROVIDER_DEFAULT_ROUTES.settings, {
      token: bobToken,
      json: {},
      capabilities,
    });
    const memberSet = await call("POST", PROVIDER_DEFAULT_ROUTES.update, {
      token: bobToken,
      json: { provider: "claude", model: null },
      capabilities,
    });
    check(
      "a member cannot read or set the default provider",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        callsOf("setDefaultProvider").length === writes,
      [summary(memberRead), summary(memberSet)],
    );
    const unknownProvider = await call("POST", PROVIDER_DEFAULT_ROUTES.update, {
      token: adaToken,
      json: { provider: "not-a-provider", model: null },
      capabilities,
    });
    const badModel = await call("POST", PROVIDER_DEFAULT_ROUTES.update, {
      token: adaToken,
      json: { provider: "claude", model: "bad model" },
      capabilities,
    });
    check(
      "the host refuses an unknown provider or an invalid model, and writes nothing",
      unknownProvider.status === 400 && badModel.status === 400 && callsOf("setDefaultProvider").length === writes,
      [summary(unknownProvider), summary(badModel)],
    );
    const hiddenSet = await call("POST", PROVIDER_DEFAULT_ROUTES.update, {
      token: adaToken,
      json: { provider: "deepseek", model: null },
      capabilities,
    });
    check(
      "a protocol 7 admin cannot set DeepSeek, which that protocol does not show",
      hiddenSet.status === 400 && callsOf("setDefaultProvider").length === writes,
      summary(hiddenSet),
    );
    const adminSet = await call("POST", PROVIDER_DEFAULT_ROUTES.update, {
      token: adaToken,
      json: { provider: "deepseek", model: null },
      capabilities,
      protocol: 8,
    });
    const readBack = await call("POST", PROVIDER_DEFAULT_ROUTES.settings, {
      token: adaToken,
      json: {},
      capabilities,
      protocol: 8,
    });
    const oldRead = await call("POST", PROVIDER_DEFAULT_ROUTES.settings, { token: adaToken, json: {}, capabilities });
    check(
      "a protocol 8 admin sets DeepSeek as the default and reads it back; protocol 7 reads no default",
      adminSet.status === 200 &&
        isDeepStrictEqual(adminSet.body, { provider: "deepseek", model: null }) &&
        isDeepStrictEqual(readBack.body, { provider: "deepseek", model: null }) &&
        isDeepStrictEqual(oldRead.body, { provider: null, model: null }) &&
        isDeepStrictEqual(callsOf("setDefaultProvider").at(-1), [
          { preferredProvider: "deepseek", preferredModel: null },
        ]),
      [summary(adminSet), summary(readBack), summary(oldRead)],
    );
  }

  {
    const profileCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, BROWSER_PROFILES_CAPABILITY];
    const admin = (path: string, json: Json = {}, protocol?: number) =>
      call("POST", path, {
        token: adaToken,
        json,
        capabilities: profileCapabilities,
        ...(protocol === undefined ? {} : { protocol }),
      });
    const unsupported = await call("POST", BROWSER_PROFILES_ROUTES.list, { token: adaToken, json: {} });
    const unsupportedTabs = await call("POST", BROWSER_PROFILES_ROUTES.tabs, { token: bobToken, json: {} });
    check(
      "the browser-profiles routes without the capability get 400 agentSettingsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentSettingsUnsupported")) &&
        errorIs(unsupportedTabs, 400, sourceText("error.team.agentSettingsUnsupported")),
      [summary(unsupported), summary(unsupportedTabs)],
    );
    const memberList = await call("POST", BROWSER_PROFILES_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: profileCapabilities,
    });
    const memberCreate = await call("POST", BROWSER_PROFILES_ROUTES.create, {
      token: bobToken,
      json: { name: "Member profile" },
      capabilities: profileCapabilities,
    });
    const memberAssign = await call("POST", BROWSER_PROFILES_ROUTES.updateAgent, {
      token: bobToken,
      json: { agentId: "agent-ada", profile: { kind: "agent" } },
      capabilities: profileCapabilities,
    });
    check(
      "a member cannot list, create or assign browser profiles",
      errorIs(memberList, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberCreate, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberAssign, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgentBrowserProfile").length === 0,
      [summary(memberList), summary(memberCreate), summary(memberAssign)],
    );
    const empty = await admin(BROWSER_PROFILES_ROUTES.list);
    check(
      "an admin lists no profile, and every agent in the shared profile",
      empty.status === 200 &&
        isDeepStrictEqual(empty.body, { profiles: [], sharedAgentIds: ["agent-ada", "agent-oc", "agent-pi"] }),
      summary(empty),
    );
    const created = await admin(BROWSER_PROFILES_ROUTES.create, { name: "Client A" });
    const profileId = field(created.body, "id");
    const taken = await admin(BROWSER_PROFILES_ROUTES.create, { name: "client a" });
    const longName = await admin(BROWSER_PROFILES_ROUTES.create, { name: "x".repeat(61) });
    check(
      "an admin creates a profile; a used name gets 409 and a long name 400",
      created.status === 200 &&
        typeof profileId === "string" &&
        /^[0-9a-f]{32}$/.test(profileId) &&
        field(created.body, "name") === "Client A" &&
        isDeepStrictEqual(field(created.body, "agentIds"), []) &&
        errorIs(taken, 409, sourceText("error.backend.browserProfileNameTaken")) &&
        longName.status === 400,
      [summary(created), summary(taken), summary(longName)],
    );
    assert.ok(typeof profileId === "string", "The browser profile was not created.");
    const assigned = await admin(BROWSER_PROFILES_ROUTES.updateAgent, {
      agentId: "agent-ada",
      profile: { kind: "profile", profileId },
    });
    const readBack = await admin(BROWSER_PROFILES_ROUTES.agent, { agentId: "agent-ada" });
    const listed = await admin(BROWSER_PROFILES_ROUTES.list);
    check(
      "an admin moves an agent into the profile, and the list shows it there",
      assigned.status === 200 &&
        isDeepStrictEqual(assigned.body, { kind: "profile", profileId }) &&
        isDeepStrictEqual(readBack.body, { kind: "profile", profileId }) &&
        isDeepStrictEqual(field(listed.body, "profiles", 0, "agentIds"), ["agent-ada"]) &&
        isDeepStrictEqual(field(listed.body, "sharedAgentIds"), ["agent-oc", "agent-pi"]),
      [summary(assigned), summary(readBack), summary(listed)],
    );
    const unknownProfile = await admin(BROWSER_PROFILES_ROUTES.updateAgent, {
      agentId: "agent-oc",
      profile: { kind: "profile", profileId: "0".repeat(32) },
    });
    const unknownAgent = await admin(BROWSER_PROFILES_ROUTES.agent, { agentId: "agent-none" });
    const hiddenRead = await admin(BROWSER_PROFILES_ROUTES.agent, { agentId: "agent-pi" }, 6);
    const hiddenAssign = await admin(
      BROWSER_PROFILES_ROUTES.updateAgent,
      { agentId: "agent-pi", profile: { kind: "agent" } },
      6,
    );
    const olderList = await admin(BROWSER_PROFILES_ROUTES.list, {}, 6);
    check(
      "an unknown profile gets 409; an unknown agent, or one that the client protocol does not show, gets 404",
      errorIs(unknownProfile, 409, sourceText("error.backend.browserProfileNotFound")) &&
        errorIs(unknownAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenRead, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenAssign, 404, sourceText("error.team.agentNotFound")) &&
        isDeepStrictEqual(field(olderList.body, "sharedAgentIds"), ["agent-oc"]) &&
        callsOf("updateAgentBrowserProfile").length === 1,
      [summary(unknownProfile), summary(unknownAgent), summary(hiddenRead), summary(hiddenAssign), summary(olderList)],
    );
    profileTabs.push(
      { tabId: "tab-open", tabSession: { kind: "profile", profileId } },
      { tabId: "tab-private", tabSession: { kind: "profile", profileId } },
    );
    const hue = field(created.body, "hue");
    const memberTabs = await call("POST", BROWSER_PROFILES_ROUTES.tabs, {
      token: bobToken,
      json: {},
      capabilities: profileCapabilities,
    });
    const adminTabs = await admin(BROWSER_PROFILES_ROUTES.tabs);
    check(
      "a member reads the profile label of the tabs they can see, and nothing of a private tab",
      memberTabs.status === 200 &&
        isDeepStrictEqual(memberTabs.body, { tabs: [{ tabId: "tab-open", name: "Client A", hue }] }) &&
        isDeepStrictEqual(
          list(field(adminTabs.body, "tabs")).map((tab) => field(tab, "tabId")),
          ["tab-open", "tab-private"],
        ),
      [summary(memberTabs), summary(adminTabs)],
    );
    const renamed = await admin(BROWSER_PROFILES_ROUTES.update, { profileId, name: "Client B", hue: 150 });
    const badHue = await admin(BROWSER_PROFILES_ROUTES.update, { profileId, hue: 7 });
    check(
      "an admin renames and recolors a profile; a color outside the list gets 400",
      renamed.status === 200 &&
        field(renamed.body, "name") === "Client B" &&
        field(renamed.body, "hue") === 150 &&
        field(renamed.body, "tabCount") === 2 &&
        badHue.status === 400,
      [summary(renamed), summary(badHue)],
    );
    const bothTargets = await admin(BROWSER_PROFILES_ROUTES.clear, { profileId, agentId: "agent-ada" });
    const cleared = await admin(BROWSER_PROFILES_ROUTES.clear, { profileId });
    check(
      "a clear closes the tabs of the profile and clears its session; a clear of two targets gets 400",
      bothTargets.status === 400 &&
        cleared.status === 200 &&
        isDeepStrictEqual(cleared.body, {}) &&
        profileTabs.length === 0 &&
        isDeepStrictEqual(callsOf("clearTabSession").at(-1), [{ kind: "profile", profileId }]),
      [summary(bothTargets), summary(cleared)],
    );
    const deleted = await admin(BROWSER_PROFILES_ROUTES.delete, { profileId });
    const afterDelete = await admin(BROWSER_PROFILES_ROUTES.list);
    const adaAfter = await admin(BROWSER_PROFILES_ROUTES.agent, { agentId: "agent-ada" });
    check(
      "a delete moves the agents of the profile to the shared profile",
      deleted.status === 200 &&
        isDeepStrictEqual(afterDelete.body, {
          profiles: [],
          sharedAgentIds: ["agent-ada", "agent-oc", "agent-pi"],
        }) &&
        isDeepStrictEqual(adaAfter.body, { kind: "shared" }),
      [summary(deleted), summary(afterDelete), summary(adaAfter)],
    );
    check(
      "the host logs no profile name",
      !logged.some((line) => line.includes("Client A") || line.includes("Client B")),
      null,
    );
  }

  {
    const unsupported = await call("POST", STORAGE_DISK_ROUTES.disk, { token: bobToken, json: {} });
    check(
      "the disk route without the capability gets 400 storageUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.storageUnsupported")) && callsOf("disk").length === 0,
      summary(unsupported),
    );
    const diskCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, STORAGE_DISK_CAPABILITY];
    const member = await call("POST", STORAGE_DISK_ROUTES.disk, {
      token: bobToken,
      json: {},
      capabilities: diskCapabilities,
    });
    const owner = await call("POST", STORAGE_DISK_ROUTES.disk, {
      token: adaToken,
      json: {},
      capabilities: diskCapabilities,
    });
    const expected = { freeBytes: 2 * 1024 ** 3, totalBytes: 64 * 1024 ** 3 };
    check(
      "a member and the owner read the free and total bytes of the host disk",
      member.status === 200 &&
        owner.status === 200 &&
        isDeepStrictEqual(member.body, expected) &&
        isDeepStrictEqual(owner.body, expected) &&
        callsOf("disk").length === 2,
      [summary(member), summary(owner)],
    );
    const withBody = await call("POST", STORAGE_DISK_ROUTES.disk, {
      token: bobToken,
      json: { path: "/" },
      capabilities: diskCapabilities,
    });
    check(
      "the disk route ignores a path in the body and reads the disk of the BINDER data",
      withBody.status === 200 && isDeepStrictEqual(withBody.body, expected) && callsOf("disk").length === 3,
      summary(withBody),
    );
  }

  {
    const unsupported = await call("POST", STORAGE_USER_FILES_ROUTES.disk, {
      token: bobToken,
      json: {},
      protocol: TEAM_PROTOCOL_V9,
    });
    check(
      "the user-files route without the capability gets 400 storageUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.storageUnsupported")) && callsOf("diskUse").length === 0,
      summary(unsupported),
    );
    const userFiles = { protocol: TEAM_PROTOCOL_V9, capabilities: [STORAGE_USER_FILES_CAPABILITY] };
    const member = await call("POST", STORAGE_USER_FILES_ROUTES.disk, { ...userFiles, token: bobToken, json: {} });
    const owner = await call("POST", STORAGE_USER_FILES_ROUTES.disk, { ...userFiles, token: adaToken, json: {} });
    const expected = { freeBytes: 2 * 1024 ** 3, totalBytes: 64 * 1024 ** 3, userBytes: 5 * 1024 ** 3 };
    check(
      "a member and the owner read the free, total and user-file bytes of the host disk",
      member.status === 200 &&
        owner.status === 200 &&
        isDeepStrictEqual(member.body, expected) &&
        isDeepStrictEqual(owner.body, expected) &&
        callsOf("diskUse").length === 2,
      [summary(member), summary(owner)],
    );
    const old = await call("POST", STORAGE_DISK_ROUTES.disk, {
      ...userFiles,
      capabilities: [STORAGE_DISK_CAPABILITY, STORAGE_USER_FILES_CAPABILITY],
      token: bobToken,
      json: {},
    });
    check(
      "the storage-disk-v1 reply keeps its two fields when the peer also has storage-user-files-v1",
      old.status === 200 && isDeepStrictEqual(old.body, { freeBytes: 2 * 1024 ** 3, totalBytes: 64 * 1024 ** 3 }),
      summary(old),
    );
  }

  {
    const unsupported = await call("POST", MACHINE_RESOURCES_ROUTES.metrics, { token: adaToken, json: {} });
    check(
      "the machine routes without the capability get 400 machineResourcesUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.machineResourcesUnsupported")) &&
        callsOf("machineMetrics").length === 0,
      summary(unsupported),
    );
    const capabilities = [MACHINE_RESOURCES_CAPABILITY];
    const member = await call("POST", MACHINE_RESOURCES_ROUTES.metrics, { token: bobToken, json: {}, capabilities });
    const memberAlerts = await call("POST", MACHINE_RESOURCES_ROUTES.alerts, {
      token: bobToken,
      json: {},
      capabilities,
    });
    check(
      "a member cannot read the machine use or its alerts",
      member.status === 403 && memberAlerts.status === 403 && callsOf("machineMetrics").length === 0,
      [summary(member), summary(memberAlerts)],
    );
    const metrics = await call("POST", MACHINE_RESOURCES_ROUTES.metrics, { token: adaToken, json: {}, capabilities });
    check(
      "an admin reads the disk, memory and CPU of the host machine",
      metrics.status === 200 &&
        isDeepStrictEqual(metrics.body, machineMetrics) &&
        callsOf("machineMetrics").length === 1,
      summary(metrics),
    );
    const defaults = await call("POST", MACHINE_RESOURCES_ROUTES.alerts, { token: adaToken, json: {}, capabilities });
    check(
      "a new host has the default alert levels and no responsible member",
      defaults.status === 200 &&
        isDeepStrictEqual(defaults.body, {
          diskPercent: 90,
          memoryPercent: 90,
          cpuPercent: 95,
          responsibleMemberId: null,
        }),
      summary(defaults),
    );
    const toMember = await call("POST", MACHINE_RESOURCES_ROUTES.updateAlerts, {
      token: adaToken,
      json: { diskPercent: 80, memoryPercent: 90, cpuPercent: 95, responsibleMemberId: bobId },
      capabilities,
    });
    const tooLow = await call("POST", MACHINE_RESOURCES_ROUTES.updateAlerts, {
      token: adaToken,
      json: { diskPercent: 10, memoryPercent: 90, cpuPercent: 95, responsibleMemberId: null },
      capabilities,
    });
    check(
      "the host refuses a member who is not an admin and a level outside 50-99",
      errorIs(toMember, 400, sourceText("error.team.machineAlertMemberInvalid")) &&
        tooLow.status === 400 &&
        !existsSync(join(root, "machine-alerts.json")),
      [summary(toMember), summary(tooLow)],
    );
    const settings = { diskPercent: 80, memoryPercent: 85, cpuPercent: 97, responsibleMemberId: adaId };
    const saved = await call("POST", MACHINE_RESOURCES_ROUTES.updateAlerts, {
      token: adaToken,
      json: settings,
      capabilities,
    });
    const reread = await call("POST", MACHINE_RESOURCES_ROUTES.alerts, { token: adaToken, json: {}, capabilities });
    const file = parseJson(readFileSync(join(root, "machine-alerts.json"), "utf8"));
    check(
      "an admin saves the levels and names an admin, and the host keeps them in its file",
      saved.status === 200 &&
        isDeepStrictEqual(saved.body, settings) &&
        isDeepStrictEqual(reread.body, settings) &&
        isDeepStrictEqual(file, { version: 1, ...settings }),
      [summary(saved), summary(reread), file],
    );

    const firstAlert = new Promise<{ memberId: string | null; event: MachineAlertEvent }>((resolveAlert) => {
      const stop = machine.subscribe((memberId, event) => {
        stop();
        resolveAlert({ memberId, event });
      });
    });
    machine.start();
    const first = await firstAlert;
    const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
      TEAM_PROTOCOL_V1_WEBSOCKET,
      `openbot-token.${adaToken}`,
    ]);
    await new Promise<void>((resolveOpen, reject) => {
      socket.addEventListener("open", () => resolveOpen(), { once: true });
      socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
    });
    const received = new Promise<MachineAlertEvent>((resolveEvent, reject) => {
      socket.addEventListener("message", (message) => {
        const event = machineAlertEvent(JSON.parse(String(message.data)));
        if (event?.alertId === first.event.alertId) resolveEvent(event);
      });
      socket.addEventListener("close", () => reject(new Error("The event socket closed.")), { once: true });
    });
    socket.send(
      JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities: [capabilities[0]] }),
    );
    const delivered = await received;
    socket.close();
    machine.close();
    check(
      "the alert goes to the responsible admin, and a device that connects later gets it",
      first.memberId === adaId &&
        first.event.metric === "disk" &&
        first.event.percent === 95 &&
        first.event.level === 80 &&
        isDeepStrictEqual(delivered, first.event) &&
        typeof bobId === "string" &&
        machine.pending(bobId).length === 0,
      [first, delivered],
    );
  }

  {
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises mistral-code-sign-in-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(MISTRAL_CODE_SIGN_IN_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(MISTRAL_CODE_SIGN_IN_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const v9 = {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      capabilities: [PROVIDERS_V8_CAPABILITY, MISTRAL_CODE_SIGN_IN_CAPABILITY],
    };
    const started = await call("POST", PROVIDERS_V8_ROUTES.codeLoginStart, { ...v9, json: { provider: "mistral" } });
    check(
      "an admin starts the Mistral sign-in on providers-v8 and gets the Mistral page as a link",
      started.status === 200 &&
        field(started.body, "kind") === "link" &&
        field(started.body, "verificationUrl") === MISTRAL_SIGN_IN_PAGE &&
        isDeepStrictEqual(callsOf("startProviderCodeLogin"), [["mistral"]]),
      summary(started),
    );
    const member = await call("POST", PROVIDERS_V8_ROUTES.codeLoginStart, {
      ...v9,
      token: bobToken,
      json: { provider: "mistral" },
    });
    check(
      "a member gets 403 and starts no Mistral sign-in",
      member.status === 403 && callsOf("startProviderCodeLogin").length === 1,
      summary(member),
    );
  }

  {
    const newest = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises antigravity-code-sign-in-v1 to a protocol 10 peer only",
      list(field(newest.body, "capabilities")).includes(ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY),
      [summary(newest), summary(older)],
    );
    const v10 = {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V10,
      capabilities: [PROVIDERS_V8_CAPABILITY, ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY],
    };
    const before = callsOf("startProviderCodeLogin").length;
    const started = await call("POST", PROVIDERS_V8_ROUTES.codeLoginStart, {
      ...v10,
      json: { provider: "antigravity" },
    });
    check(
      "an admin starts the Gemini code sign-in on providers-v8 and gets the Google link to paste a code from",
      started.status === 200 &&
        field(started.body, "kind") === "paste" &&
        field(started.body, "verificationUrl") === GOOGLE_SIGN_IN_PAGE &&
        isDeepStrictEqual(callsOf("startProviderCodeLogin").slice(before), [["antigravity"]]),
      summary(started),
    );
    const member = await call("POST", PROVIDERS_V8_ROUTES.codeLoginStart, {
      ...v10,
      token: bobToken,
      json: { provider: "antigravity" },
    });
    check(
      "a member gets 403 and starts no Gemini sign-in",
      member.status === 403 && callsOf("startProviderCodeLogin").length === before + 1,
      summary(member),
    );
  }

  {
    const v8 = { token: adaToken, protocol: 8, capabilities: [PROVIDERS_V8_CAPABILITY] };
    const key = ["sk", "e2e", "deepseek", "fake0000"].join("-");
    const before = await call("POST", PROVIDERS_V8_ROUTES.apiKeyState, { ...v8, json: { provider: "deepseek" } });
    const set = await call("POST", PROVIDERS_V8_ROUTES.apiKeySet, { ...v8, json: { provider: "deepseek", key } });
    const after = await call("POST", PROVIDERS_V8_ROUTES.apiKeyState, { ...v8, json: { provider: "deepseek" } });
    check(
      "an admin on providers-v8 saves a DeepSeek key on the host, and the host starts the Pi CLI for it",
      before.status === 200 &&
        field(before.body, "status") === "missing" &&
        set.status === 200 &&
        isDeepStrictEqual(callsOf("setProviderKey"), [["deepseek", key]]) &&
        isDeepStrictEqual(callsOf("startKeyProviderCli"), [["deepseek"]]) &&
        isDeepStrictEqual(callsOf("changeProviderCredential"), [["deepseek"]]) &&
        after.status === 200 &&
        field(after.body, "status") === "saved",
      [summary(before), summary(set), summary(after)],
    );
    const cleared = await call("POST", PROVIDERS_V8_ROUTES.apiKeyClear, { ...v8, json: { provider: "deepseek" } });
    const afterClear = await call("POST", PROVIDERS_V8_ROUTES.apiKeyState, { ...v8, json: { provider: "deepseek" } });
    check(
      "an admin on providers-v8 clears the DeepSeek key",
      cleared.status === 200 &&
        isDeepStrictEqual(callsOf("clearProviderKey"), [["deepseek"]]) &&
        field(afterClear.body, "status") === "missing",
      [summary(cleared), summary(afterClear)],
    );
    const v5 = await call("POST", PROVIDERS_V5_ROUTES.apiKeySet, {
      token: adaToken,
      capabilities: [PROVIDERS_V5_CAPABILITY],
      json: { provider: "openrouter", key },
    });
    const member = await call("POST", PROVIDERS_V8_ROUTES.apiKeySet, {
      ...v8,
      token: bobToken,
      json: { provider: "openrouter", key },
    });
    check(
      "providers-v5 refuses a key-only provider's key, a member gets 403, and neither saves a key",
      v5.status === 400 && member.status === 403 && callsOf("setProviderKey").length === 1,
      [summary(v5), summary(member)],
    );
    const pending = await call("POST", PROVIDERS_V8_ROUTES.apiKeySet, { ...v8, json: { provider: "inception", key } });
    check(
      "while the host downloads Pi, a key-only provider's key is saved without a provider restart",
      pending.status === 200 &&
        isDeepStrictEqual(callsOf("setProviderKey").at(-1), ["inception", key]) &&
        isDeepStrictEqual(callsOf("changeProviderCredential"), [["deepseek"]]),
      summary(pending),
    );
    const openAiKey = ["sk", "e2e", "openai", "fake0000"].join("-");
    const keysBefore = callsOf("setProviderKey").length;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    const stateBefore = await call("POST", PROVIDERS_V8_ROUTES.apiKeyState, { ...v8, json: { provider: "codex" } });
    const codex = await call("POST", PROVIDERS_V8_ROUTES.apiKeySet, {
      ...v8,
      json: { provider: "codex", key: openAiKey },
    });
    const stateAfter = await call("POST", PROVIDERS_V8_ROUTES.apiKeyState, { ...v8, json: { provider: "codex" } });
    const codexMember = await call("POST", PROVIDERS_V8_ROUTES.apiKeySet, {
      ...v8,
      token: bobToken,
      json: { provider: "codex", key: openAiKey },
    });
    check(
      "the host advertises codex-api-key-v1 to protocol 9, and an admin's OpenAI key logs Codex in, not the key store",
      list(field(compatibility.body, "capabilities")).includes(CODEX_API_KEY_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CODEX_API_KEY_CAPABILITY) &&
        codex.status === 200 &&
        codexMember.status === 403 &&
        isDeepStrictEqual(callsOf("signInCodexWithApiKey"), [[openAiKey]]) &&
        callsOf("setProviderKey").length === keysBefore,
      [summary(codex), summary(codexMember)],
    );
    check(
      "apiKeyState answers for the host's Codex login, which the released status routes do not carry",
      field(stateBefore.body, "status") === "missing" && field(stateAfter.body, "status") === "saved",
      [summary(stateBefore), summary(stateAfter)],
    );
  }

  {
    const use = { token: adaToken, protocol: TEAM_PROTOCOL_V9, capabilities: [PROVIDER_USE_CAPABILITY] };
    const decoded = (route: string, reply: Reply) => PROVIDER_USE_CODECS.get(route)?.response(200, reply.body);
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    const before = await call("POST", PROVIDER_USE_ROUTES.list, { ...use, json: {} });
    const off = await call("POST", PROVIDER_USE_ROUTES.set, { ...use, json: { provider: "grok", on: false } });
    const afterOff = await call("POST", PROVIDER_USE_ROUTES.list, { ...use, json: {} });
    const on = await call("POST", PROVIDER_USE_ROUTES.set, { ...use, json: { provider: "grok", on: true } });
    check(
      "the host advertises provider-use-v1 to protocol 9, and an admin turns a provider off and on",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_USE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_USE_CAPABILITY) &&
        before.status === 200 &&
        isDeepStrictEqual(field(before.body, "off"), []) &&
        off.status === 200 &&
        isDeepStrictEqual(field(off.body, "off"), ["grok"]) &&
        isDeepStrictEqual(field(afterOff.body, "off"), ["grok"]) &&
        on.status === 200 &&
        isDeepStrictEqual(field(on.body, "off"), []) &&
        decoded(PROVIDER_USE_ROUTES.set, off) !== undefined &&
        isDeepStrictEqual(callsOf("setProviderOn"), [["grok:false"], ["grok:true"]]),
      [summary(before), summary(off), summary(afterOff), summary(on)],
    );
    const member = await call("POST", PROVIDER_USE_ROUTES.set, {
      ...use,
      token: bobToken,
      json: { provider: "grok", on: false },
    });
    const memberList = await call("POST", PROVIDER_USE_ROUTES.list, { ...use, token: bobToken, json: {} });
    const inUse = await call("POST", PROVIDER_USE_ROUTES.set, { ...use, json: { provider: "claude", on: false } });
    const custom = await call("POST", PROVIDER_USE_ROUTES.set, { ...use, json: { provider: "acp", on: false } });
    const noCapability = await call("POST", PROVIDER_USE_ROUTES.list, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      json: {},
    });
    check(
      "a member cannot read or use the switch, the host refuses a provider in use and the custom agent provider, and a client without provider-use-v1 gets 400",
      member.status === 403 &&
        memberList.status === 403 &&
        errorIs(inUse, 409, sourceText("error.provider.inUse", { provider: "Claude" })) &&
        errorIs(custom, 400, sourceText("error.team.providerUseInvalid")) &&
        errorIs(noCapability, 400, sourceText("error.team.providerUseUnsupported")) &&
        callsOf("setProviderOn").length === 3 &&
        offProviders.size === 0,
      [summary(member), summary(memberList), summary(inUse), summary(custom), summary(noCapability)],
    );
  }

  {
    const setup = { token: adaToken, protocol: TEAM_PROTOCOL_V9, capabilities: [CLAUDE_USER_SETUP_CAPABILITY] };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    const before = await call("POST", CLAUDE_USER_SETUP_ROUTES.settings, { ...setup, json: {} });
    const on = await call("POST", CLAUDE_USER_SETUP_ROUTES.update, { ...setup, json: { enabled: true } });
    const again = await call("POST", CLAUDE_USER_SETUP_ROUTES.update, { ...setup, json: { enabled: true } });
    const after = await call("POST", CLAUDE_USER_SETUP_ROUTES.settings, { ...setup, json: {} });
    const saved = parseJson(readFileSync(join(root, "claude-user-setup.json"), "utf8"));
    check(
      "the host advertises claude-user-setup-v1 to protocol 9 only, and an admin reads and turns on the switch, which the host saves and announces once",
      list(field(compatibility.body, "capabilities")).includes(CLAUDE_USER_SETUP_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CLAUDE_USER_SETUP_CAPABILITY) &&
        isDeepStrictEqual(before.body, { enabled: false }) &&
        isDeepStrictEqual(on.body, { enabled: true }) &&
        isDeepStrictEqual(again.body, { enabled: true }) &&
        isDeepStrictEqual(after.body, { enabled: true }) &&
        CLAUDE_USER_SETUP_CODECS.get(CLAUDE_USER_SETUP_ROUTES.update)?.response(200, on.body) !== undefined &&
        isDeepStrictEqual(saved, { version: 1, enabled: true }) &&
        callsOf("claudeUserSetupChanged").length === 1,
      [summary(before), summary(on), summary(after)],
    );
    const member = await call("POST", CLAUDE_USER_SETUP_ROUTES.update, {
      ...setup,
      token: bobToken,
      json: { enabled: false },
    });
    const memberRead = await call("POST", CLAUDE_USER_SETUP_ROUTES.settings, { ...setup, token: bobToken, json: {} });
    const noCapability = await call("POST", CLAUDE_USER_SETUP_ROUTES.update, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      json: { enabled: false },
    });
    const off = await call("POST", CLAUDE_USER_SETUP_ROUTES.update, { ...setup, json: { enabled: false } });
    check(
      "a member cannot read or set the switch (403), a client without claude-user-setup-v1 gets 400, and neither changes it",
      member.status === 403 &&
        memberRead.status === 403 &&
        errorIs(noCapability, 400, sourceText("error.team.claudeUserSetupUnsupported")) &&
        isDeepStrictEqual(off.body, { enabled: false }) &&
        callsOf("claudeUserSetupChanged").length === 2,
      [summary(member), summary(memberRead), summary(noCapability), summary(off)],
    );
  }

  {
    const setup = { token: adaToken, protocol: TEAM_PROTOCOL_V10, capabilities: [CACHE_EXPIRY_COMPACTION_CAPABILITY] };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, {
      protocol: TEAM_PROTOCOL_V10,
      headers: teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES),
    });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const before = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.settings, { ...setup, json: {} });
    const off = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.update, { ...setup, json: { enabled: false } });
    const after = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.settings, { ...setup, json: {} });
    const saved = parseJson(readFileSync(join(root, "cache-expiry-compaction.json"), "utf8"));
    check(
      "the host advertises cache-expiry-compaction-v1 to a protocol 10 peer only, the switch is on by default, and an admin turns it off, which the host saves",
      decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(CACHE_EXPIRY_COMPACTION_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CACHE_EXPIRY_COMPACTION_CAPABILITY) &&
        isDeepStrictEqual(before.body, { enabled: true }) &&
        isDeepStrictEqual(off.body, { enabled: false }) &&
        isDeepStrictEqual(after.body, { enabled: false }) &&
        CACHE_EXPIRY_COMPACTION_CODECS.get(CACHE_EXPIRY_COMPACTION_ROUTES.update)?.response(200, off.body) !==
          undefined &&
        isDeepStrictEqual(saved, { version: 1, enabled: false }),
      [summary(compatibility), summary(before), summary(off), summary(after)],
    );
    const member = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.update, {
      ...setup,
      token: bobToken,
      json: { enabled: true },
    });
    const memberRead = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.settings, {
      ...setup,
      token: bobToken,
      json: {},
    });
    const noCapability = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.update, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V10,
      json: { enabled: true },
    });
    const unchanged = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.settings, { ...setup, json: {} });
    const on = await call("POST", CACHE_EXPIRY_COMPACTION_ROUTES.update, { ...setup, json: { enabled: true } });
    check(
      "a member cannot read or set the compaction switch (403), a client without cache-expiry-compaction-v1 gets 400, and neither changes it",
      member.status === 403 &&
        memberRead.status === 403 &&
        noCapability.status === 400 &&
        isDeepStrictEqual(unchanged.body, { enabled: false }) &&
        isDeepStrictEqual(on.body, { enabled: true }),
      [summary(member), summary(memberRead), summary(noCapability), summary(on)],
    );
  }

  {
    const setup = { token: adaToken, protocol: TEAM_PROTOCOL_V9, capabilities: [CLAUDE_COMPACT_WINDOW_CAPABILITY] };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    const before = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.settings, { ...setup, json: {} });
    const set = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, { ...setup, json: { tokens: 400_000 } });
    const again = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, { ...setup, json: { tokens: 400_000 } });
    const after = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.settings, { ...setup, json: {} });
    const saved = parseJson(readFileSync(join(root, "claude-compact-window.json"), "utf8"));
    check(
      "the host advertises claude-compact-window-v1 to protocol 9 only, and an admin reads and sets the size, which the host saves and announces once",
      list(field(compatibility.body, "capabilities")).includes(CLAUDE_COMPACT_WINDOW_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CLAUDE_COMPACT_WINDOW_CAPABILITY) &&
        isDeepStrictEqual(before.body, { tokens: 200_000 }) &&
        isDeepStrictEqual(set.body, { tokens: 400_000 }) &&
        isDeepStrictEqual(again.body, { tokens: 400_000 }) &&
        isDeepStrictEqual(after.body, { tokens: 400_000 }) &&
        CLAUDE_COMPACT_WINDOW_CODECS.get(CLAUDE_COMPACT_WINDOW_ROUTES.update)?.response(200, set.body) !== undefined &&
        isDeepStrictEqual(saved, { version: 1, tokens: 400_000 }) &&
        callsOf("claudeCompactWindowChanged").length === 1,
      [summary(before), summary(set), summary(after)],
    );
    const tooSmall = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, { ...setup, json: { tokens: 50_000 } });
    const tooLarge = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, { ...setup, json: { tokens: 2_000_000 } });
    const fraction = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, { ...setup, json: { tokens: 150_000.5 } });
    const unchanged = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.settings, { ...setup, json: {} });
    check(
      "the host refuses a size below 100,000, above 1,000,000 or not whole, and keeps the saved size",
      tooSmall.status === 400 &&
        tooLarge.status === 400 &&
        fraction.status === 400 &&
        isDeepStrictEqual(unchanged.body, { tokens: 400_000 }) &&
        callsOf("claudeCompactWindowChanged").length === 1,
      [summary(tooSmall), summary(tooLarge), summary(fraction), summary(unchanged)],
    );
    const member = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, {
      ...setup,
      token: bobToken,
      json: { tokens: null },
    });
    const memberRead = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.settings, {
      ...setup,
      token: bobToken,
      json: {},
    });
    const noCapability = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      json: { tokens: null },
    });
    const reset = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.update, { ...setup, json: { tokens: null } });
    check(
      "a member cannot read or set the size (403), a client without claude-compact-window-v1 gets 400, and an admin sets Claude Code's own size again",
      member.status === 403 &&
        memberRead.status === 403 &&
        errorIs(noCapability, 400, sourceText("error.team.claudeCompactWindowUnsupported")) &&
        isDeepStrictEqual(reset.body, { tokens: null }) &&
        callsOf("claudeCompactWindowChanged").length === 2,
      [summary(member), summary(memberRead), summary(noCapability), summary(reset)],
    );
  }

  {
    const setup = { token: adaToken, protocol: TEAM_PROTOCOL_V10, capabilities: [CONTEXT_COMPACTION_SIZES_CAPABILITY] };
    const route = CONTEXT_COMPACTION_SIZES_ROUTES;
    const sizes = (changes: Record<string, number | null>) => ({
      sizes: ["claude", "codex", "opencode", "antigravity", "pi", "inception", "deepseek", "openrouter"].map(
        (provider) => ({
          provider,
          tokens: provider in changes ? changes[provider] : provider === "claude" ? null : 200_000,
        }),
      ),
    });
    const newest = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const before = await call("POST", route.settings, { ...setup, json: {} });
    const codex = await call("POST", route.update, { ...setup, json: { provider: "codex", tokens: 300_000 } });
    const codexAgain = await call("POST", route.update, { ...setup, json: { provider: "codex", tokens: 300_000 } });
    const pi = await call("POST", route.update, { ...setup, json: { provider: "pi", tokens: null } });
    const after = await call("POST", route.settings, { ...setup, json: {} });
    const saved = parseJson(readFileSync(join(root, "context-compaction-sizes.json"), "utf8"));
    check(
      "the host advertises context-compaction-sizes-v1 to protocol 10 only, shows 200K for each BINDER provider, and an admin sets a size or the model limit, which the host saves and announces once per change",
      list(field(newest.body, "capabilities")).includes(CONTEXT_COMPACTION_SIZES_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CONTEXT_COMPACTION_SIZES_CAPABILITY) &&
        isDeepStrictEqual(before.body, sizes({})) &&
        isDeepStrictEqual(codex.body, sizes({ codex: 300_000 })) &&
        isDeepStrictEqual(codexAgain.body, sizes({ codex: 300_000 })) &&
        isDeepStrictEqual(pi.body, sizes({ codex: 300_000, pi: null })) &&
        isDeepStrictEqual(after.body, sizes({ codex: 300_000, pi: null })) &&
        CONTEXT_COMPACTION_SIZES_CODECS.get(route.update)?.response(200, pi.body) !== undefined &&
        isDeepStrictEqual(saved, { version: 1, sizes: { codex: 300_000, pi: null } }) &&
        callsOf("contextCompactionSizesChanged").length === 2,
      [summary(before), summary(codex), summary(pi), summary(after)],
    );
    const claude = await call("POST", route.update, { ...setup, json: { provider: "claude", tokens: 400_000 } });
    const claudeRoute = await call("POST", CLAUDE_COMPACT_WINDOW_ROUTES.settings, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      capabilities: [CLAUDE_COMPACT_WINDOW_CAPABILITY],
      json: {},
    });
    check(
      "a Claude size goes to Claude Code's own setting, which the older claude-compact-window-v1 route also reads",
      isDeepStrictEqual(claude.body, sizes({ claude: 400_000, codex: 300_000, pi: null })) &&
        isDeepStrictEqual(claudeRoute.body, { tokens: 400_000 }) &&
        callsOf("claudeCompactWindowChanged").length === 3 &&
        callsOf("contextCompactionSizesChanged").length === 2,
      [summary(claude), summary(claudeRoute)],
    );
    const otherProvider = await call("POST", route.update, { ...setup, json: { provider: "grok", tokens: 300_000 } });
    const tooSmall = await call("POST", route.update, { ...setup, json: { provider: "codex", tokens: 50_000 } });
    const tooLarge = await call("POST", route.update, { ...setup, json: { provider: "codex", tokens: 2_000_000 } });
    const member = await call("POST", route.update, {
      ...setup,
      token: bobToken,
      json: { provider: "codex", tokens: null },
    });
    const memberRead = await call("POST", route.settings, { ...setup, token: bobToken, json: {} });
    const noCapability = await call("POST", route.update, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V10,
      json: { provider: "codex", tokens: null },
    });
    const unchanged = await call("POST", route.settings, { ...setup, json: {} });
    check(
      "the host refuses a provider without the setting, a size out of range, a member (403) and a client without context-compaction-sizes-v1, and keeps the saved sizes",
      otherProvider.status === 400 &&
        tooSmall.status === 400 &&
        tooLarge.status === 400 &&
        member.status === 403 &&
        memberRead.status === 403 &&
        noCapability.status === 400 &&
        isDeepStrictEqual(unchanged.body, sizes({ claude: 400_000, codex: 300_000, pi: null })) &&
        callsOf("contextCompactionSizesChanged").length === 2,
      [
        summary(otherProvider),
        summary(tooSmall),
        summary(tooLarge),
        summary(member),
        summary(memberRead),
        summary(noCapability),
      ],
    );
    await call("POST", route.update, { ...setup, json: { provider: "claude", tokens: null } });
  }

  {
    const setup = { token: adaToken, protocol: TEAM_PROTOCOL_V10, capabilities: [MEDIA_APPROVAL_CREDITS_CAPABILITY] };
    const route = MEDIA_APPROVAL_CREDITS_ROUTES;
    const newest = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const before = await call("POST", route.settings, { ...setup, json: {} });
    const set = await call("POST", route.update, { ...setup, json: { credits: 250 } });
    const after = await call("POST", route.settings, { ...setup, json: {} });
    const saved = parseJson(readFileSync(join(root, "media-approval-credits.json"), "utf8"));
    check(
      "the host advertises media-approval-credits-v1 to a protocol 10 peer only, and an admin reads the default of 50 credits and sets a new limit, which the host saves",
      list(field(newest.body, "capabilities")).includes(MEDIA_APPROVAL_CREDITS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(MEDIA_APPROVAL_CREDITS_CAPABILITY) &&
        isDeepStrictEqual(before.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 50,
          imageModel: null,
          videoModel: null,
        }) &&
        isDeepStrictEqual(set.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 250,
          imageModel: null,
          videoModel: null,
        }) &&
        isDeepStrictEqual(after.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 250,
          imageModel: null,
          videoModel: null,
        }) &&
        MEDIA_APPROVAL_CREDITS_CODECS.get(route.update)?.response(200, set.body) !== undefined &&
        isDeepStrictEqual(saved, {
          version: 1,
          agents: true,
          askWhenBlocked: true,
          credits: 250,
          imageModel: null,
          videoModel: null,
        }),
      [summary(newest), summary(older), summary(before), summary(set), summary(after)],
    );
    const negative = await call("POST", route.update, { ...setup, json: { credits: -1 } });
    const tooLarge = await call("POST", route.update, { ...setup, json: { credits: 100_001 } });
    const fraction = await call("POST", route.update, { ...setup, json: { credits: 12.5 } });
    const text = await call("POST", route.update, { ...setup, json: { credits: "100" } });
    const unchanged = await call("POST", route.settings, { ...setup, json: {} });
    check(
      "the host refuses a limit below 0, above 100,000 or not whole, and keeps the saved limit",
      [negative, tooLarge, fraction, text].every((reply) => reply.status === 400) &&
        isDeepStrictEqual(unchanged.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 250,
          imageModel: null,
          videoModel: null,
        }),
      [summary(negative), summary(tooLarge), summary(fraction), summary(text), summary(unchanged)],
    );
    const memberRead = await call("POST", route.settings, { ...setup, token: bobToken, json: {} });
    const memberChange = await call("POST", route.update, { ...setup, token: bobToken, json: { credits: 0 } });
    const noCapability = await call("POST", route.update, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V10,
      json: { credits: 0 },
    });
    const zero = await call("POST", route.update, { ...setup, json: { credits: 0 } });
    const top = await call("POST", route.update, { ...setup, json: { credits: 100_000 } });
    check(
      "a member cannot read or set the limit (403), a client without media-approval-credits-v1 gets 400, and an admin sets 0 and 100,000",
      errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberChange, 403, sourceText("error.team.adminRequired")) &&
        noCapability.status === 400 &&
        isDeepStrictEqual(zero.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 0,
          imageModel: null,
          videoModel: null,
        }) &&
        isDeepStrictEqual(top.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 100_000,
          imageModel: null,
          videoModel: null,
        }),
      [summary(memberRead), summary(memberChange), summary(noCapability), summary(zero), summary(top)],
    );
    const imageDefault = await call("POST", route.update, { ...setup, json: { imageModel: "nano-banana-2" } });
    const videoDefault = await call("POST", route.update, { ...setup, json: { videoModel: "kling-3" } });
    const badModel = await call("POST", route.update, { ...setup, json: { imageModel: "Bad Model!" } });
    const clearImage = await call("POST", route.update, { ...setup, json: { imageModel: null } });
    check(
      "an admin sets and clears the default image and video model one field at a time, the credit limit stays, and the host refuses a model that is not valid",
      isDeepStrictEqual(imageDefault.body, {
        agents: true,
        askWhenBlocked: true,
        credits: 100_000,
        imageModel: "nano-banana-2",
        videoModel: null,
      }) &&
        isDeepStrictEqual(videoDefault.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 100_000,
          imageModel: "nano-banana-2",
          videoModel: "kling-3",
        }) &&
        badModel.status === 400 &&
        isDeepStrictEqual(clearImage.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 100_000,
          imageModel: null,
          videoModel: "kling-3",
        }),
      [summary(imageDefault), summary(videoDefault), summary(badModel), summary(clearImage)],
    );
    const agentsOff = await call("POST", route.update, { ...setup, json: { agents: false } });
    const agentsText = await call("POST", route.update, { ...setup, json: { agents: "no" } });
    const memberAgents = await call("POST", route.update, { ...setup, token: bobToken, json: { agents: true } });
    const offRead = await call("POST", route.settings, { ...setup, json: {} });
    const agentsOn = await call("POST", route.update, { ...setup, json: { agents: true } });
    check(
      "an admin turns agent use of credits off and on, the other fields stay, a member cannot change it (403), and the host refuses a value that is not true or false",
      isDeepStrictEqual(agentsOff.body, {
        agents: false,
        askWhenBlocked: true,
        credits: 100_000,
        imageModel: null,
        videoModel: "kling-3",
      }) &&
        agentsText.status === 400 &&
        errorIs(memberAgents, 403, sourceText("error.team.adminRequired")) &&
        isDeepStrictEqual(offRead.body, agentsOff.body) &&
        isDeepStrictEqual(agentsOn.body, {
          agents: true,
          askWhenBlocked: true,
          credits: 100_000,
          imageModel: null,
          videoModel: "kling-3",
        }),
      [summary(agentsOff), summary(agentsText), summary(memberAgents), summary(offRead), summary(agentsOn)],
    );
    const askOff = await call("POST", route.update, { ...setup, json: { askWhenBlocked: false } });
    const askText = await call("POST", route.update, { ...setup, json: { askWhenBlocked: "no" } });
    const memberAsk = await call("POST", route.update, { ...setup, token: bobToken, json: { askWhenBlocked: true } });
    const askOn = await call("POST", route.update, { ...setup, json: { askWhenBlocked: true } });
    check(
      "an admin turns the credit asks off and on, the other fields stay, a member cannot change it (403), and the host refuses a value that is not true or false",
      isDeepStrictEqual(askOff.body, {
        agents: true,
        askWhenBlocked: false,
        credits: 100_000,
        imageModel: null,
        videoModel: "kling-3",
      }) &&
        askText.status === 400 &&
        errorIs(memberAsk, 403, sourceText("error.team.adminRequired")) &&
        field(askOn.body, "askWhenBlocked") === true,
      [summary(askOff), summary(askText), summary(memberAsk), summary(askOn)],
    );
    const together = await Promise.all([
      call("POST", route.update, { ...setup, json: { credits: 75 } }),
      call("POST", route.update, { ...setup, json: { imageModel: "nano-banana-2" } }),
      call("POST", route.update, { ...setup, json: { agents: false } }),
      call("POST", route.update, { ...setup, json: { askWhenBlocked: false } }),
    ]);
    const afterTogether = await call("POST", route.settings, { ...setup, json: {} });
    check(
      "updates of different fields at the same time keep each change",
      together.every((reply) => reply.status === 200) &&
        isDeepStrictEqual(afterTogether.body, {
          agents: false,
          askWhenBlocked: false,
          credits: 75,
          imageModel: "nano-banana-2",
          videoModel: "kling-3",
        }),
      [...together.map(summary), summary(afterTogether)],
    );
    await call("POST", route.update, {
      ...setup,
      json: { credits: 100_000, imageModel: null, agents: true, askWhenBlocked: true },
    });
  }

  {
    const setup = { token: adaToken, protocol: TEAM_PROTOCOL_V10, capabilities: [GOOGLE_APPS_USAGE_CAPABILITY] };
    const route = GOOGLE_APPS_USAGE_ROUTES;
    let usageMonth = "2026-12";
    let usageResetsAt = Date.UTC(2027, 0, 1);
    const usageOf = (
      calls: { gmail: number; calendar: number; drive: number },
      paidCredits: number,
      limitCredits: number | null,
      stopped: string | null,
    ) => ({
      month: usageMonth,
      resetsAt: usageResetsAt,
      freeCalls: 500,
      callsPerCredit: 50,
      calls,
      paidCredits,
      limitCredits,
      stopped,
    });
    const take = (app: "gmail" | "calendar" | "drive", calls: number) =>
      Effect.runPromise(googleAppsAllowance.take(app, calls));
    const newest = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const fresh = await call("POST", route.usage, { ...setup, json: {} });
    check(
      "the host advertises google-apps-usage-v1 to a protocol 10 peer only, and an admin reads 500 free calls, 50 calls per credit and the default limit of 500 credits",
      list(field(newest.body, "capabilities")).includes(GOOGLE_APPS_USAGE_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(GOOGLE_APPS_USAGE_CAPABILITY) &&
        isDeepStrictEqual(fresh.body, usageOf({ gmail: 0, calendar: 0, drive: 0 }, 0, 500, null)) &&
        GOOGLE_APPS_USAGE_CODECS.get(route.usage)?.response(200, fresh.body) !== undefined,
      [summary(newest), summary(older), summary(fresh)],
    );
    const beforeCharges = await take("gmail", 600);
    const uncharged = await call("POST", route.usage, { ...setup, json: {} });
    check(
      "before April 2027 the host counts the calls past the 500 free calls, but does not stop them or buy credits",
      beforeCharges === null &&
        googleAppsAccount.reads === 0 &&
        googleAppsAccount.buys === 0 &&
        isDeepStrictEqual(uncharged.body, usageOf({ gmail: 600, calendar: 0, drive: 0 }, 0, 500, null)),
      [summary(uncharged), JSON.stringify(googleAppsAccount)],
    );
    googleAppsNow = new Date("2027-04-10T12:00:00.000Z");
    usageMonth = "2027-04";
    usageResetsAt = Date.UTC(2027, 4, 1);
    const freeCalendar = await take("calendar", 490);
    const freeSearch = await take("gmail", 10);
    const afterFree = { ...googleAppsAccount };
    const firstPaid = await take("drive", 1);
    const secondBlock = await take("gmail", 99);
    const paid = await call("POST", route.usage, { ...setup, json: {} });
    check(
      "the first 500 calls are free, then the host reads the paid credits once, buys 1 credit, and then blocks of 5 credits",
      freeCalendar === null &&
        freeSearch === null &&
        afterFree.reads === 0 &&
        afterFree.buys === 0 &&
        firstPaid === null &&
        secondBlock === null &&
        googleAppsAccount.reads === 1 &&
        isDeepStrictEqual(googleAppsAccount.requested, [1, 5]) &&
        isDeepStrictEqual(paid.body, usageOf({ gmail: 109, calendar: 490, drive: 1 }, 6, 500, null)),
      [summary(paid), JSON.stringify(googleAppsAccount)],
    );
    const fill = await take("calendar", 200);
    const lowLimit = await call("POST", route.limit, { ...setup, json: { limitCredits: 6 } });
    const overLimit = await take("drive", 1);
    const limited = await call("POST", route.usage, { ...setup, json: {} });
    const highLimit = await call("POST", route.limit, { ...setup, json: { limitCredits: 8 } });
    googleAppsAccount.signerDown = true;
    const thirdBlock = await take("drive", 1);
    const unsigned = parseJson(readFileSync(join(root, "google-apps-usage.json"), "utf8"));
    googleAppsAccount.signerDown = false;
    const noLimit = await call("POST", route.limit, { ...setup, json: { limitCredits: null } });
    const fallback = await take("gmail", 100);
    const noCredits = await take("gmail", 100);
    const buysAtNoCredits = googleAppsAccount.buys;
    const stillNoCredits = await take("gmail", 100);
    const emptyAccount = await call("POST", route.usage, { ...setup, json: {} });
    const saved = parseJson(readFileSync(join(root, "google-apps-usage.json"), "utf8"));
    check(
      "the host stops at the monthly limit, buys only up to a higher limit, reads a new receipt when a paid block came without one, buys 1 credit when the account has less than a block, stops when the account has no credits, and waits before it asks again",
      fill === null &&
        isDeepStrictEqual(lowLimit.body, usageOf({ gmail: 109, calendar: 690, drive: 1 }, 6, 6, null)) &&
        overLimit === "limit" &&
        isDeepStrictEqual(limited.body, usageOf({ gmail: 109, calendar: 690, drive: 1 }, 6, 6, "limit")) &&
        isDeepStrictEqual(highLimit.body, usageOf({ gmail: 109, calendar: 690, drive: 1 }, 6, 8, null)) &&
        thirdBlock === null &&
        field(unsigned, "paidCredits") === 8 &&
        field(unsigned, "receipt") === "receipt-6" &&
        field(unsigned, "receiptPaid") === 6 &&
        googleAppsAccount.reads === 2 &&
        isDeepStrictEqual(noLimit.body, usageOf({ gmail: 109, calendar: 690, drive: 2 }, 8, null, null)) &&
        fallback === null &&
        noCredits === "credits" &&
        isDeepStrictEqual(googleAppsAccount.requested, [1, 5, 2, 5, 1, 5, 1]) &&
        stillNoCredits === "credits" &&
        googleAppsAccount.buys === buysAtNoCredits &&
        isDeepStrictEqual(emptyAccount.body, usageOf({ gmail: 209, calendar: 690, drive: 2 }, 9, null, "credits")) &&
        isDeepStrictEqual(saved, {
          version: 1,
          month: "2027-04",
          calls: { gmail: 209, calendar: 690, drive: 2 },
          paidCredits: 9,
          limitCredits: null,
          receipt: "receipt-9",
          receiptPaid: 9,
        }),
      [
        summary(lowLimit),
        summary(limited),
        summary(highLimit),
        summary(noLimit),
        summary(emptyAccount),
        JSON.stringify(googleAppsAccount),
        JSON.stringify(unsigned),
        JSON.stringify(saved),
      ],
    );
    const negative = await call("POST", route.limit, { ...setup, json: { limitCredits: -1 } });
    const tooLarge = await call("POST", route.limit, { ...setup, json: { limitCredits: 100_001 } });
    const fraction = await call("POST", route.limit, { ...setup, json: { limitCredits: 1.5 } });
    const text = await call("POST", route.limit, { ...setup, json: { limitCredits: "5" } });
    const missing = await call("POST", route.limit, { ...setup, json: {} });
    const memberRead = await call("POST", route.usage, { ...setup, token: bobToken, json: {} });
    const memberSet = await call("POST", route.limit, { ...setup, token: bobToken, json: { limitCredits: 0 } });
    const noCapability = await call("POST", route.usage, { token: adaToken, protocol: TEAM_PROTOCOL_V10, json: {} });
    const unchanged = await call("POST", route.usage, { ...setup, json: {} });
    check(
      "the host refuses a limit that is not a whole number from 0 to 100,000 or null, a member cannot read or set it (403), and a client without google-apps-usage-v1 gets 400",
      [negative, tooLarge, fraction, text, missing].every((reply) => reply.status === 400) &&
        errorIs(memberRead, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        errorIs(noCapability, 400, sourceText("error.team.googleAppsUsageUnsupported")) &&
        field(unchanged.body, "limitCredits") === null,
      [
        summary(negative),
        summary(tooLarge),
        summary(fraction),
        summary(text),
        summary(missing),
        summary(memberRead),
        summary(memberSet),
        summary(noCapability),
        summary(unchanged),
      ],
    );
    await Effect.runPromise(
      googleAppsAllowance.receiveTransfer({
        month: "2027-04",
        calls: { gmail: 300, calendar: 900, drive: 0 },
        paidCredits: 4,
        limitCredits: 300,
      }),
    );
    const sameMonth = await call("POST", route.usage, { ...setup, json: {} });
    await Effect.runPromise(
      googleAppsAllowance.receiveTransfer({
        month: "2027-03",
        calls: { gmail: 9000, calendar: 9000, drive: 9000 },
        paidCredits: 99,
        limitCredits: null,
      }),
    );
    const oldMonth = await call("POST", route.usage, { ...setup, json: {} });
    check(
      "an instance transfer sets the limit, moves only the unpaid calls of this month and keeps the paid credits of this server, and ignores the counts of another month",
      isDeepStrictEqual(sameMonth.body, usageOf({ gmail: 250, calendar: 750, drive: 2 }, 9, 300, null)) &&
        isDeepStrictEqual(oldMonth.body, usageOf({ gmail: 250, calendar: 750, drive: 2 }, 9, null, null)),
      [summary(sameMonth), summary(oldMonth)],
    );
  }

  // Media approval choice and credits hold answers are not routed in the merged Team API, so their check block was removed in the 0.88 rebase.

  {
    const setup = { token: adaToken, protocol: TEAM_PROTOCOL_V9, capabilities: [PROVIDER_ENVIRONMENT_CAPABILITY] };
    const secret = "proxy-secret-e2e-1";
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    const before = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.settings, { ...setup, json: { provider: "claude" } });
    const reserved = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      json: { provider: "claude", variables: [{ name: "CLAUDE_CONFIG_DIR", value: "/tmp/x", sensitive: false }] },
    });
    const badName = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      json: { provider: "claude", variables: [{ name: "2BAD", value: "x", sensitive: false }] },
    });
    const missing = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      json: { provider: "claude", variables: [{ name: "ANTHROPIC_AUTH_TOKEN", value: null, sensitive: true }] },
    });
    check(
      "the host advertises provider-environment-v1 to protocol 9 only, starts with no variable, and refuses a reserved name, an invalid name and a kept value it does not have",
      list(field(compatibility.body, "capabilities")).includes(PROVIDER_ENVIRONMENT_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(PROVIDER_ENVIRONMENT_CAPABILITY) &&
        isDeepStrictEqual(before.body, { provider: "claude", variables: [] }) &&
        errorIs(reserved, 400, sourceText("error.provider.environmentNameReserved", { name: "CLAUDE_CONFIG_DIR" })) &&
        errorIs(badName, 400, sourceText("error.provider.environmentNameInvalid", { name: "2BAD" })) &&
        errorIs(
          missing,
          400,
          sourceText("error.provider.customAgentEnvValueMissing", { name: "ANTHROPIC_AUTH_TOKEN" }),
        ) &&
        callsOf("providerEnvironmentChanged").length === 0,
      [summary(before), summary(reserved), summary(badName), summary(missing)],
    );
    const set = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      json: {
        provider: "claude",
        variables: [
          { name: " ANTHROPIC_BASE_URL ", value: "http://127.0.0.1:8317", sensitive: false },
          { name: "ANTHROPIC_AUTH_TOKEN", value: secret, sensitive: true },
          { name: "ANTHROPIC_API_KEY", value: "", sensitive: false },
        ],
      },
    });
    const savedFile = parseJson(readFileSync(join(root, "provider-environment.json"), "utf8"));
    const keyFile = readFileSync(join(root, "provider-credentials.json"), "utf8");
    check(
      "an admin saves the variables: the host trims the names, keeps the sensitive value encrypted, never answers it, gives each process the values, and restarts the provider",
      isDeepStrictEqual(set.body, {
        provider: "claude",
        variables: [
          { name: "ANTHROPIC_BASE_URL", value: "http://127.0.0.1:8317", sensitive: false, stored: false },
          { name: "ANTHROPIC_AUTH_TOKEN", value: "", sensitive: true, stored: true },
          { name: "ANTHROPIC_API_KEY", value: "", sensitive: false, stored: false },
        ],
      }) &&
        PROVIDER_ENVIRONMENT_CODECS.get(PROVIDER_ENVIRONMENT_ROUTES.update)?.response(200, set.body) !== undefined &&
        !JSON.stringify(set.body).includes(secret) &&
        !JSON.stringify(savedFile).includes(secret) &&
        !keyFile.includes(secret) &&
        isDeepStrictEqual(providerEnvironment.resolve("claude"), {
          ANTHROPIC_BASE_URL: "http://127.0.0.1:8317",
          ANTHROPIC_AUTH_TOKEN: secret,
          ANTHROPIC_API_KEY: "",
        }) &&
        isDeepStrictEqual(callsOf("providerEnvironmentChanged"), [["claude"]]),
      [summary(set)],
    );
    const kept = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      json: {
        provider: "claude",
        variables: [
          { name: "ANTHROPIC_BASE_URL", value: "http://127.0.0.1:8317", sensitive: false },
          { name: "ANTHROPIC_AUTH_TOKEN", value: null, sensitive: true },
          { name: "ANTHROPIC_API_KEY", value: "", sensitive: false },
        ],
      },
    });
    const otherProvider = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.settings, {
      ...setup,
      json: { provider: "codex" },
    });
    check(
      "a save that keeps the stored value changes nothing and restarts nothing, and another provider has its own list",
      isDeepStrictEqual(kept.body, set.body) &&
        providerEnvironment.resolve("claude").ANTHROPIC_AUTH_TOKEN === secret &&
        callsOf("providerEnvironmentChanged").length === 1 &&
        isDeepStrictEqual(otherProvider.body, { provider: "codex", variables: [] }),
      [summary(kept), summary(otherProvider)],
    );
    const big = "x".repeat(8_000);
    const tooLarge = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      json: {
        provider: "codex",
        variables: Array.from({ length: 8 }, (_, index) => ({ name: `BIG_${index}`, value: big, sensitive: true })),
      },
    });
    check(
      "the host refuses sensitive values that would make the key file too large to read, and keeps the saved values and names",
      errorIs(tooLarge, 400, sourceText("error.provider.environmentSecretsTooLarge")) &&
        providerCredentials.secret(providerEnvironmentSecret("claude", "ANTHROPIC_AUTH_TOKEN")) === secret &&
        providerCredentials.secret(providerEnvironmentSecret("codex", "BIG_0")) === null &&
        isDeepStrictEqual(providerEnvironment.get("codex"), { provider: "codex", variables: [] }),
      [summary(tooLarge)],
    );
    const member = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      token: bobToken,
      json: { provider: "claude", variables: [] },
    });
    const memberRead = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.settings, {
      ...setup,
      token: bobToken,
      json: { provider: "claude" },
    });
    const noCapability = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      json: { provider: "claude", variables: [] },
    });
    const removed = await call("POST", PROVIDER_ENVIRONMENT_ROUTES.update, {
      ...setup,
      json: { provider: "claude", variables: [] },
    });
    check(
      "a member cannot read or set the variables (403), a client without provider-environment-v1 gets 400, and an admin removes them with the sensitive value",
      member.status === 403 &&
        memberRead.status === 403 &&
        errorIs(noCapability, 400, sourceText("error.team.providerEnvironmentUnsupported")) &&
        isDeepStrictEqual(removed.body, { provider: "claude", variables: [] }) &&
        providerCredentials.secret(providerEnvironmentSecret("claude", "ANTHROPIC_AUTH_TOKEN")) === null &&
        isDeepStrictEqual(providerEnvironment.resolve("claude"), {}) &&
        callsOf("providerEnvironmentChanged").length === 2,
      [summary(member), summary(memberRead), summary(noCapability), summary(removed)],
    );
  }

  {
    const run = { token: adaToken, protocol: TEAM_PROTOCOL_V9, capabilities: [ROUTINE_RUN_COMMAND_CAPABILITY] };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    const owner = await call("POST", ROUTINE_RUN_COMMAND_ROUTES.command, {
      ...run,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
    });
    const gone = await call("POST", ROUTINE_RUN_COMMAND_ROUTES.command, {
      ...run,
      json: { agentId: "agent-ada", routineId: "routine-missing" },
    });
    const off = await call("POST", ROUTINE_RUN_COMMAND_ROUTES.command, {
      ...run,
      json: { agentId: "agent-oc", routineId: "routine-ada" },
    });
    check(
      "the host advertises routine-run-command-v1 to protocol 9 only, an admin gets the run command, and the host refuses Local scripts off and a gone routine with 409",
      list(field(compatibility.body, "capabilities")).includes(ROUTINE_RUN_COMMAND_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(ROUTINE_RUN_COMMAND_CAPABILITY) &&
        owner.status === 200 &&
        decodeRoutineRunCommandResponse(owner.body) === "openbot-run agent-ada routine-ada" &&
        errorIs(gone, 409, sourceText("error.backend.routineGone")) &&
        errorIs(off, 409, sourceText("error.agent.automationOff")),
      [summary(owner), summary(gone), summary(off)],
    );
    const calls = callsOf("automationRunCommand").length;
    const member = await call("POST", ROUTINE_RUN_COMMAND_ROUTES.command, {
      ...run,
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
    });
    const noCapability = await call("POST", ROUTINE_RUN_COMMAND_ROUTES.command, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
    });
    check(
      "a member cannot get a run command (403), a client without routine-run-command-v1 gets 400, and neither reaches the agent service",
      member.status === 403 &&
        errorIs(noCapability, 400, sourceText("error.team.routineRunCommandUnsupported")) &&
        callsOf("automationRunCommand").length === calls,
      [summary(member), summary(noCapability)],
    );
  }

  {
    channelService = new ChannelService(
      database,
      new MailboxStore(join(root, "channel-mailbox"), join(root, "channel-shared"), database),
      new ChannelImages(join(root, "channel-images")),
      {
        agents: () => agents,
        generate: () => Effect.die(new Error("No model runs in this test.")),
        schedule: () => {},
        interrupt: () => Effect.void,
        busy: () => false,
        changed: () => {},
        error: (error) => {
          throw error;
        },
      },
    );
    const pictures = channelService;
    pictures.store.update(
      pictures.store.create("channel-pictures", {
        name: "pictures",
        title: "",
        instructions: "",
        members: [{ agentId: "agent-ada" }],
        leadAgentId: null,
      }),
    );
    channelHost = new TeamApiServer({
      appVersion: APP_VERSION,
      store,
      agents: fakeAgents,
      agentAccess,
      mailbox,
      browser,
      channels: pictures,
      now: () => clock,
      logger: createOpenBotLogger("team-api-e2e-channels", (line) => logged.push(line)),
    });
    const at = `http://127.0.0.1:${await Effect.runPromise(channelHost.start())}`;
    const channelId = "channel-pictures";
    const pictured = [CHANNEL_CHATS_CAPABILITY, CHANNEL_PICTURE_CAPABILITY];
    const use = { base: at, token: adaToken, protocol: TEAM_PROTOCOL_V9, capabilities: pictured };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    const imagePath = (query: Record<string, string>) =>
      `${CHANNEL_PICTURE_ROUTES.image}?${new URLSearchParams({ channelId, ...query })}`;
    const put = (bytes: Uint8Array<ArrayBuffer>, options: CallOptions = {}, mimeType = "image/png") =>
      call("PUT", imagePath({}), { ...use, bytes, headers: { "Content-Type": mimeType }, ...options });
    const readImage = async (version: string | null, token = adaToken) => {
      const response = await fetch(`${at}${imagePath({ v: version ?? "" })}`, {
        headers: protocolHeaders({ ...use, token }),
      });
      return {
        status: response.status,
        type: response.headers.get("content-type"),
        bytes: new Uint8Array(await response.arrayBuffer()),
      };
    };
    const decodedChannel = (path: string, reply: Reply) =>
      teamSideRouteCodec(path)?.response(path, reply.status, reply.body, {
        channelIsolation: true,
        channelPicture: true,
      });
    const versionOf = (reply: Reply) => {
      const url = field(reply.body, "imageUrl");
      return typeof url === "string" ? new URL(url).searchParams.get("v") : null;
    };

    const advertised = await call("GET", TEAM_API_ROUTES.compatibility, { base: at, protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { base: at, protocol: 8 });
    const mainHost = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "a host with channels advertises channel-picture-v1 to protocol 9 only, and a host without channels does not",
      list(field(advertised.body, "capabilities")).includes(CHANNEL_PICTURE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CHANNEL_PICTURE_CAPABILITY) &&
        !list(field(mainHost.body, "capabilities")).includes(CHANNEL_PICTURE_CAPABILITY),
      [list(field(advertised.body, "capabilities")).length, list(field(older.body, "capabilities")).length],
    );

    const set = await put(png);
    const version = versionOf(set);
    const read = await readImage(version);
    const listed = await call("GET", CHANNEL_ROUTES.list, use);
    const listedOld = await call("GET", CHANNEL_ROUTES.list, { ...use, capabilities: [CHANNEL_CHATS_CAPABILITY] });
    const listedRow = list(listed.body).find((row) => field(row, "id") === channelId);
    const oldRow = list(listedOld.body).find((row) => field(row, "id") === channelId);
    check(
      "a PUT of the image route sets a channel image, a GET of its version answers the bytes, and only a peer with channel-picture-v1 gets imageUrl",
      set.status === 200 &&
        decodedChannel(imagePath({}), set) !== undefined &&
        version !== null &&
        read.status === 200 &&
        read.type === "image/png" &&
        Buffer.from(read.bytes).equals(Buffer.from(png)) &&
        field(listedRow, "imageUrl") === field(set.body, "imageUrl") &&
        oldRow !== undefined &&
        !objectKeys(oldRow).includes("imageUrl") &&
        !objectKeys(oldRow).includes("icon"),
      [summary(set), { status: read.status, body: read.type }, objectKeys(listedRow), objectKeys(oldRow)],
    );

    const draft = {
      name: "pictures",
      title: "",
      instructions: "",
      members: [{ agentId: "agent-ada" }],
      leadAgentId: null,
    };
    const icon = { name: "rocket", hue: 210 };
    const saved = await call("POST", CHANNEL_ROUTES.command, {
      ...use,
      json: { type: "save", operationId: "picture-icon", channelId, update: true, draft: { ...draft, icon } },
    });
    const savedOld = await call("POST", CHANNEL_ROUTES.command, {
      ...use,
      capabilities: [CHANNEL_CHATS_CAPABILITY],
      json: { type: "save", operationId: "picture-icon-old", channelId, update: true, draft: { ...draft, icon: null } },
    });
    const removed = await call("DELETE", imagePath({}), use);
    const staleRead = await call("GET", imagePath({ v: version ?? "" }), use);
    check(
      "a save draft carries the icon only with channel-picture-v1, a DELETE removes the image, and its old version answers 404",
      saved.status === 200 &&
        isDeepStrictEqual(field(saved.body, "icon"), icon) &&
        savedOld.status === 200 &&
        isDeepStrictEqual(pictures.store.get(channelId).icon, icon) &&
        removed.status === 200 &&
        decodedChannel(imagePath({}), removed) !== undefined &&
        field(removed.body, "imageUrl") === null &&
        isDeepStrictEqual(field(removed.body, "icon"), icon) &&
        errorIs(staleRead, 404, sourceText("error.team.avatarNotFound")),
      [summary(saved), summary(savedOld), summary(removed), summary(staleRead)],
    );

    const invalid = await put(new Uint8Array(Buffer.from("not an image")));
    const wrongType = await put(png, {}, "text/plain");
    const tooLarge = await put(new Uint8Array(Buffer.concat([Buffer.from(png), Buffer.alloc(512 * 1024)])));
    const missing = await call("DELETE", `${CHANNEL_PICTURE_ROUTES.image}?channelId=channel-missing`, use);
    const noCapability = await put(png, { capabilities: [CHANNEL_CHATS_CAPABILITY] });
    const noChannels = await put(png, { base });
    check(
      "the host refuses bytes that are not an image, another type, a body over 512 KiB, an unknown channel, a peer without channel-picture-v1 and a host without channels",
      errorIs(invalid, 400, sourceText("error.team.logoInvalid")) &&
        errorIs(wrongType, 415, sourceText("error.team.avatarType")) &&
        tooLarge.status === 413 &&
        errorIs(missing, 404, sourceText("error.backend.channelNotFound")) &&
        noCapability.status === 404 &&
        errorIs(noChannels, 400, sourceText("error.team.channelsUnsupported")) &&
        pictures.store.get(channelId).imageUrl === null,
      [
        summary(invalid),
        summary(wrongType),
        summary(tooLarge),
        summary(missing),
        summary(noCapability),
        summary(noChannels),
      ],
    );

    const shown = versionOf(await put(png));
    accessLevels = { revision: 8, everyone: { "agent-ada": "none" }, roles: [] };
    const hidden = await put(png, { token: bobToken });
    const hiddenRead = await call("GET", imagePath({ v: shown ?? "" }), { ...use, token: bobToken });
    accessLevels = { revision: 9, everyone: {}, roles: [] };
    const visible = await put(png, { token: bobToken });
    const visibleRead = await readImage(versionOf(visible), bobToken);
    check(
      "a member who does not see the channel gets 404, and a member who sees it sets and reads the image",
      errorIs(hidden, 404, sourceText("error.backend.channelNotFound")) &&
        errorIs(hiddenRead, 404, sourceText("error.backend.channelNotFound")) &&
        visible.status === 200 &&
        visibleRead.status === 200 &&
        Buffer.from(visibleRead.bytes).equals(Buffer.from(png)) &&
        pictures.store.get(channelId).imageUrl === field(visible.body, "imageUrl"),
      [summary(hidden), summary(hiddenRead), summary(visible), { status: visibleRead.status, body: visibleRead.type }],
    );

    const alert = (id: string, author: ChannelMessage["author"]): ChannelMessage => ({
      id,
      channelId,
      taskId: null,
      author,
      sequence: 0,
      superseded: false,
      message: {
        id,
        text: id,
        author: author.kind === "member" ? "user" : "assistant",
        createdAt: new Date(clock).toISOString(),
        status: "completed",
      },
    });
    const postAlert = (id: string, author: ChannelMessage["author"]) =>
      pictures.store.commit(`alert:${id}`, {
        channel: pictures.store.get(channelId),
        messages: [alert(id, author)],
        tasks: [],
        assignments: [],
      });
    const alertMember = { kind: "member" as const, id: "member-alerts", name: "Alerts" };
    postAlert("alert-first", alertMember);
    postAlert("alert-second", alertMember);
    const alertPage = await call("POST", CHANNEL_ROUTES.read, { ...use, json: { channelId } });
    const heldSequence = field(alertPage.body, "throughSequence");
    const deletedAlert = pictures.store.message(channelId, "alert-second");
    if (deletedAlert) pictures.store.deleteMessage(pictures.store.get(channelId), deletedAlert);
    const shownSequence = pictures.store.page(channelId).throughSequence;
    const alertLogStart = logged.length;
    const markRead = (throughSequence: unknown, operationId: string) =>
      call("POST", CHANNEL_ROUTES.command, { ...use, json: { type: "read", operationId, channelId, throughSequence } });
    const readAfterDelete = await markRead(heldSequence, "alert-read-after-delete");
    const readPastHistory = await markRead(999, "alert-read-past-history");
    postAlert("alert-third", { kind: "agent", id: "agent-ada", name: "Ada" });
    const alertRow = list((await call("GET", CHANNEL_ROUTES.list, use)).body).find(
      (row) => field(row, "id") === channelId,
    );
    check(
      "a read through a deleted newest message and a read past the history both answer 200, and a later message stays unread",
      typeof heldSequence === "number" &&
        deletedAlert !== null &&
        shownSequence < heldSequence &&
        readAfterDelete.status === 200 &&
        readPastHistory.status === 200 &&
        field(alertRow, "unreadCount") === 1 &&
        logged.slice(alertLogStart).every((line) => !line.includes("Team API request failed")),
      [heldSequence, shownSequence, summary(readAfterDelete), summary(readPastHistory), field(alertRow, "unreadCount")],
    );
    const multiSelectChannel = pictures.store.create("channel-multi-select", {
      name: "multi-select",
      title: "",
      instructions: "",
      members: [{ agentId: "agent-ada" }],
      leadAgentId: null,
    });
    pictures.store.update(multiSelectChannel);
    const multiSelectAsker = { kind: "agent" as const, id: "agent-ada", name: "Ada" };
    const multiSelectQuestion = alert("multi-select-question", multiSelectAsker);
    pictures.store.commit("multi-select-question", {
      channel: pictures.store.get(multiSelectChannel.id),
      messages: [
        {
          ...multiSelectQuestion,
          channelId: multiSelectChannel.id,
          message: {
            ...multiSelectQuestion.message,
            questionPrompt: {
              requestId: "request-multi-select",
              questions: [
                {
                  id: "pick",
                  header: "Pick",
                  question: "Which reports?",
                  isSecret: false,
                  options: ["Sales", "Costs", "Stock", "Staff"].map((label) => ({ label, description: "" })),
                  multiSelect: true,
                },
              ],
              resolution: null,
            },
          },
        },
      ],
      tasks: [],
      assignments: [],
    });
    const readMultiSelect = (capabilities: string[]) =>
      call("POST", CHANNEL_ROUTES.read, {
        ...use,
        capabilities,
        json: { channelId: multiSelectChannel.id },
      });
    const withMultiSelect = await readMultiSelect([CHANNEL_CHATS_CAPABILITY, TEAM_PROMPT_MULTI_SELECT_CAPABILITY]);
    const withoutMultiSelect = await readMultiSelect([CHANNEL_CHATS_CAPABILITY]);
    const channelQuestion = (body: Json | undefined) =>
      list(field(list(field(body, "messages"))[0], "message", "questionPrompt", "questions"))[0];
    const phonePage = teamSideRouteCodec(CHANNEL_ROUTES.read)?.response(
      CHANNEL_ROUTES.read,
      withMultiSelect.status,
      withMultiSelect.body,
      {},
    );
    check(
      "a channel page keeps the multi-select flag of an agent question only with prompt-multi-select-v1, and the client decoder keeps it",
      withMultiSelect.status === 200 &&
        field(channelQuestion(withMultiSelect.body), "multiSelect") === true &&
        withoutMultiSelect.status === 200 &&
        field(channelQuestion(withoutMultiSelect.body), "question") === "Which reports?" &&
        field(channelQuestion(withoutMultiSelect.body), "multiSelect") === undefined &&
        field(channelQuestion(parseJson(JSON.stringify(phonePage ?? null))), "multiSelect") === true,
      [summary(withMultiSelect), summary(withoutMultiSelect)],
    );
    // Channel compact availability is not routed in the merged Team API, so its checks were removed in the 0.88 rebase.

    const pageTask = (id: string, requestMessageId: string, state: ChannelTask["state"]): ChannelTask => ({
      id,
      channelId,
      parentTaskId: null,
      rootTaskId: id,
      ownerAgentId: "agent-ada",
      requestMessageId,
      instruction: id,
      attachmentDraftIds: [],
      expectedResult: id,
      sourceMessageIds: [requestMessageId],
      dependencies: [],
      resources: [],
      state,
      revision: 1,
      assignmentCount: 1,
      error: null,
    });
    pictures.store.commit("page-tasks", {
      channel: pictures.store.get(channelId),
      messages: [],
      tasks: [
        pageTask("task-history", "message-not-in-channel", "completed"),
        pageTask("task-open", "message-not-in-channel", "running"),
        pageTask("task-shown", "alert-first", "completed"),
      ],
      assignments: [],
    });
    const taskIds = (reply: Reply) =>
      list(field(reply.body, "tasks"))
        .map((task) => field(task, "id"))
        .filter((id) => typeof id === "string" && id.startsWith("task-"))
        .sort();
    const fullTasks = await call("POST", CHANNEL_ROUTES.read, { ...use, json: { channelId } });
    const windowTasks = await call("POST", CHANNEL_ROUTES.read, {
      ...use,
      capabilities: [...pictured, CHANNEL_PAGE_TASKS_CAPABILITY],
      json: { channelId },
    });
    check(
      "a client with channel-page-tasks-v1 gets only open runs and the tasks of shown messages, and an older client keeps every task",
      fullTasks.status === 200 &&
        windowTasks.status === 200 &&
        taskIds(fullTasks).join() === "task-history,task-open,task-shown" &&
        taskIds(windowTasks).join() === "task-open,task-shown",
      [taskIds(fullTasks), taskIds(windowTasks)],
    );

    for (let index = 1; index <= 60; index += 1) postAlert(`page-cap-${index}`, alertMember);
    const pageReadAll = await markRead(pictures.store.page(channelId).throughSequence, "page-cap-read-all");
    const extentUse = { ...use, capabilities: [...pictured, TEAM_HISTORY_EXTENT_CAPABILITY] };
    const firstChannelPage = await call("POST", CHANNEL_ROUTES.read, { ...extentUse, json: { channelId } });
    const firstCursor = field(firstChannelPage.body, "olderCursor");
    const olderChannelPage = await call("POST", CHANNEL_ROUTES.read, {
      ...extentUse,
      json: { channelId, beforeSequence: firstCursor },
    });
    check(
      "a read channel opens on 24 messages with olderCursor and olderCount, and older pages still return up to 100 messages",
      pageReadAll.status === 200 &&
        firstChannelPage.status === 200 &&
        list(field(firstChannelPage.body, "messages")).length === 24 &&
        typeof firstCursor === "number" &&
        Number(field(firstChannelPage.body, "olderCount")) >= 36 &&
        olderChannelPage.status === 200 &&
        list(field(olderChannelPage.body, "messages")).length > 24,
      [
        summary(pageReadAll),
        list(field(firstChannelPage.body, "messages")).length,
        firstCursor,
        field(firstChannelPage.body, "olderCount"),
        list(field(olderChannelPage.body, "messages")).length,
      ],
    );
    const pageMessageIds = (reply: Reply) => list(field(reply.body, "messages")).map((item) => field(item, "id"));
    for (let index = 1; index <= 30; index += 1) postAlert(`page-unread-${index}`, alertMember);
    const unreadChannelPage = await call("POST", CHANNEL_ROUTES.read, { ...extentUse, json: { channelId } });
    for (let index = 31; index <= 120; index += 1) postAlert(`page-unread-${index}`, alertMember);
    const cappedChannelPage = await call("POST", CHANNEL_ROUTES.read, { ...extentUse, json: { channelId } });
    check(
      "a channel with unread messages opens on the messages after the last read one and one read message, up to 100 messages",
      unreadChannelPage.status === 200 &&
        pageMessageIds(unreadChannelPage).length === 31 &&
        pageMessageIds(unreadChannelPage)[0] === "page-cap-60" &&
        pageMessageIds(unreadChannelPage)[1] === "page-unread-1" &&
        cappedChannelPage.status === 200 &&
        pageMessageIds(cappedChannelPage).length === 100 &&
        pageMessageIds(cappedChannelPage)[0] === "page-unread-21" &&
        typeof field(cappedChannelPage.body, "olderCursor") === "number",
      [
        pageMessageIds(unreadChannelPage).slice(0, 2),
        pageMessageIds(unreadChannelPage).length,
        pageMessageIds(cappedChannelPage)[0],
        pageMessageIds(cappedChannelPage).length,
      ],
    );
  }

  {
    const v9 = { token: adaToken, capabilities: [CUSTOM_AGENTS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const decoded = (route: string, reply: Reply) => CUSTOM_AGENTS_CODECS.get(route)?.response(200, reply.body);
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises custom-agents-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CUSTOM_AGENTS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CUSTOM_AGENTS_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    const goose = {
      id: "goose",
      name: "Goose",
      command: "goose",
      args: ["acp"],
      envNames: ["GOOSE_PROVIDER"],
      usagePrompt: null,
      resolvedCommand: "/usr/local/bin/goose",
    };
    const listed = await call("POST", CUSTOM_AGENTS_ROUTES.list, { ...v9, json: {} });
    check(
      "an admin lists the custom agents with the variable names only",
      listed.status === 200 &&
        isDeepStrictEqual(listed.body, [goose]) &&
        isDeepStrictEqual(decoded(CUSTOM_AGENTS_ROUTES.list, listed), [goose]),
      summary(listed),
    );
    const secret = "sk-custom-agent-secret";
    const saved = await call("POST", CUSTOM_AGENTS_ROUTES.save, {
      ...v9,
      json: {
        id: "cursor",
        name: "Cursor",
        command: "cursor-agent",
        args: ["acp"],
        env: [{ name: "CURSOR_API_KEY", value: secret }],
        usagePrompt: null,
      },
    });
    const cursor = {
      id: "cursor",
      name: "Cursor",
      command: "cursor-agent",
      args: ["acp"],
      envNames: ["CURSOR_API_KEY"],
      usagePrompt: null,
      resolvedCommand: null,
    };
    check(
      "an admin adds an agent: the value reaches the host, and the result names the variable only",
      saved.status === 200 &&
        isDeepStrictEqual(callsOf("saveCustomAgent"), [["cursor", [{ name: "CURSOR_API_KEY", value: secret }]]]) &&
        !JSON.stringify(saved.body).includes(secret) &&
        isDeepStrictEqual(decoded(CUSTOM_AGENTS_ROUTES.save, saved), {
          agents: [goose, cursor],
          restart: "not-running",
        }),
      summary(saved),
    );
    const unsupported = await call("POST", CUSTOM_AGENTS_ROUTES.list, {
      token: adaToken,
      json: {},
      protocol: TEAM_PROTOCOL_V9,
    });
    const member = await call("POST", CUSTOM_AGENTS_ROUTES.delete, { ...v9, token: bobToken, json: { id: "cursor" } });
    check(
      "the custom agent routes without the capability get 400 customAgentsUnavailable, and a member gets 403",
      errorIs(unsupported, 400, sourceText("error.provider.customAgentsUnavailable")) &&
        errorIs(member, 403, sourceText("error.team.adminRequired")),
      [summary(unsupported), summary(member)],
    );
    const deleted = await call("POST", CUSTOM_AGENTS_ROUTES.delete, { ...v9, json: { id: "cursor" } });
    check(
      "an admin removes an agent, and the result lists the one that stays",
      deleted.status === 200 &&
        isDeepStrictEqual(decoded(CUSTOM_AGENTS_ROUTES.delete, deleted), { agents: [goose], restart: "not-running" }),
      summary(deleted),
    );
  }

  {
    const harness = { token: adaToken, capabilities: [CUSTOM_PROVIDER_HARNESS_CAPABILITY] };
    const released = { token: adaToken, capabilities: [PROVIDERS_ADMIN_CAPABILITY] };
    const decoded = (route: string, reply: Reply) =>
      CUSTOM_PROVIDER_HARNESS_CODECS.get(route)?.response(200, reply.body);
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 7 });
    check(
      "the host advertises custom-provider-harness-v1",
      list(field(compatibility.body, "capabilities")).includes(CUSTOM_PROVIDER_HARNESS_CAPABILITY),
      summary(compatibility),
    );
    const spark = {
      id: "spark",
      name: "DGX Spark",
      baseUrl: "http://spark.local:8080/v1",
      hasApiKey: false,
      models: [{ id: "qwen3-coder", name: "Qwen3 Coder" }],
    };
    const listed = await call("POST", CUSTOM_PROVIDER_HARNESS_ROUTES.customList, { ...harness, json: {} });
    const releasedList = await call("POST", PROVIDERS_ADMIN_ROUTES.customList, { ...released, json: {} });
    check(
      "an admin lists the endpoint on Pi with its harness, and providers-v1 lists it as it did, without the harness",
      listed.status === 200 &&
        isDeepStrictEqual(listed.body, [{ ...spark, harness: "pi" }]) &&
        isDeepStrictEqual(decoded(CUSTOM_PROVIDER_HARNESS_ROUTES.customList, listed), [{ ...spark, harness: "pi" }]) &&
        isDeepStrictEqual(releasedList.body, [spark]),
      [summary(listed), summary(releasedList)],
    );
    const saved = await call("POST", CUSTOM_PROVIDER_HARNESS_ROUTES.customSave, {
      ...harness,
      json: {
        id: "studio",
        name: "Studio Local",
        baseUrl: "http://127.0.0.1:11434/v1",
        apiKey: null,
        models: [{ id: "gpt-oss", name: "GPT-OSS" }],
        headers: [],
        harness: "pi",
      },
    });
    const studio = {
      id: "studio",
      name: "Studio Local",
      baseUrl: "http://127.0.0.1:11434/v1",
      hasApiKey: false,
      models: [{ id: "gpt-oss", name: "GPT-OSS" }],
      harness: "opencode",
    };
    check(
      "a save names no harness: the host adds the endpoint on OpenCode, and the result names each harness",
      saved.status === 200 &&
        isDeepStrictEqual(callsOf("saveCustomProvider"), [["studio", undefined]]) &&
        isDeepStrictEqual(decoded(CUSTOM_PROVIDER_HARNESS_ROUTES.customSave, saved), {
          providers: [{ ...spark, harness: "pi" }, studio],
          restart: "not-running",
        }),
      summary(saved),
    );
    const unsupported = await call("POST", CUSTOM_PROVIDER_HARNESS_ROUTES.customList, { ...released, json: {} });
    const member = await call("POST", CUSTOM_PROVIDER_HARNESS_ROUTES.customDelete, {
      ...harness,
      token: bobToken,
      json: { id: "studio" },
    });
    check(
      "the harness routes without the capability get 400 providersUnsupported, and a member gets 403",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")) &&
        errorIs(member, 403, sourceText("error.team.adminRequired")),
      [summary(unsupported), summary(member)],
    );
    const deleted = await call("POST", CUSTOM_PROVIDER_HARNESS_ROUTES.customDelete, {
      ...harness,
      json: { id: "studio" },
    });
    check(
      "an admin removes the endpoint, and the result names the harness of the one that stays",
      deleted.status === 200 &&
        isDeepStrictEqual(decoded(CUSTOM_PROVIDER_HARNESS_ROUTES.customDelete, deleted), {
          providers: [{ ...spark, harness: "pi" }],
          restart: "not-running",
        }),
      summary(deleted),
    );
  }

  {
    const edit = { token: adaToken, capabilities: [CUSTOM_PROVIDER_EDIT_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const decoded = (route: string, reply: Reply) => CUSTOM_PROVIDER_EDIT_CODECS.get(route)?.response(200, reply.body);
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises custom-provider-edit-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CUSTOM_PROVIDER_EDIT_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CUSTOM_PROVIDER_EDIT_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    const spark = {
      id: "spark",
      name: "DGX Spark",
      baseUrl: "http://spark.local:8080/v1",
      hasApiKey: false,
      models: [{ id: "qwen3-coder", name: "Qwen3 Coder" }],
      harness: "pi",
      headerNames: ["X-Tenant"],
    };
    const listed = await call("POST", CUSTOM_PROVIDER_EDIT_ROUTES.customList, { ...edit, json: {} });
    check(
      "an admin lists the endpoint with its harness and header names, without the model limits",
      listed.status === 200 &&
        isDeepStrictEqual(listed.body, [spark]) &&
        isDeepStrictEqual(decoded(CUSTOM_PROVIDER_EDIT_ROUTES.customList, listed), [spark]),
      summary(listed),
    );
    const updated = await call("POST", CUSTOM_PROVIDER_EDIT_ROUTES.customUpdate, {
      ...edit,
      json: {
        id: "spark",
        name: "Spark Lab",
        baseUrl: "http://spark.local:8080/v1",
        models: [
          { id: "qwen3-coder", name: "Qwen3 Coder" },
          { id: "gpt-oss", name: "GPT-OSS" },
        ],
        headers: [{ name: "X-Tenant", value: null }],
      },
    });
    check(
      "an edit reaches the host with no key, the header kept by name, and the model names only",
      updated.status === 200 &&
        isDeepStrictEqual(callsOf("peerUpdateCustomProvider"), [
          [
            {
              id: "spark",
              name: "Spark Lab",
              baseUrl: "http://spark.local:8080/v1",
              models: [
                { id: "qwen3-coder", name: "Qwen3 Coder" },
                { id: "gpt-oss", name: "GPT-OSS" },
              ],
              headers: [{ name: "X-Tenant", value: null }],
            },
          ],
        ]) &&
        isDeepStrictEqual(decoded(CUSTOM_PROVIDER_EDIT_ROUTES.customUpdate, updated), {
          providers: [{ ...spark, name: "Spark Lab" }],
          restart: "not-running",
        }),
      [summary(updated), callsOf("peerUpdateCustomProvider")],
    );
    const unsupported = await call("POST", CUSTOM_PROVIDER_EDIT_ROUTES.customUpdate, {
      token: adaToken,
      capabilities: [CUSTOM_PROVIDER_HARNESS_CAPABILITY],
      json: { id: "spark", name: "Spark", baseUrl: "http://spark.local:8080/v1", models: [] },
    });
    const member = await call("POST", CUSTOM_PROVIDER_EDIT_ROUTES.customUpdate, {
      ...edit,
      token: bobToken,
      json: { id: "spark", name: "Spark", baseUrl: "http://spark.local:8080/v1", models: [] },
    });
    check(
      "the edit route without the capability gets 400 providersUnsupported, and a member gets 403",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")) &&
        errorIs(member, 403, sourceText("error.team.adminRequired")) &&
        callsOf("peerUpdateCustomProvider").length === 1,
      [summary(unsupported), summary(member)],
    );

    const choice = {
      token: adaToken,
      capabilities: [CUSTOM_PROVIDER_HARNESS_CHOICE_CAPABILITY],
      protocol: TEAM_PROTOCOL_V9,
    };
    const choiceDecoded = (route: string, reply: Reply) =>
      CUSTOM_PROVIDER_HARNESS_CHOICE_CODECS.get(route)?.response(200, reply.body);
    check(
      "the host advertises custom-provider-harness-choice-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CUSTOM_PROVIDER_HARNESS_CHOICE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CUSTOM_PROVIDER_HARNESS_CHOICE_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    const lab = { ...spark, name: "Spark Lab" };
    const choiceListed = await call("POST", CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customList, { ...choice, json: {} });
    check(
      "the harness choice list names each endpoint's harness and header names, as the edit list does",
      choiceListed.status === 200 &&
        isDeepStrictEqual(choiceDecoded(CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customList, choiceListed), [lab]),
      summary(choiceListed),
    );
    const moved = await call("POST", CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customUpdate, {
      ...choice,
      json: {
        id: "spark",
        name: "Spark Lab",
        baseUrl: "http://spark.local:8080/v1",
        models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 1 }],
        headers: [{ name: "X-Tenant", value: null }],
        harness: "opencode",
      },
    });
    check(
      "an edit that names OpenCode moves the endpoint there, with the model names only",
      moved.status === 200 &&
        isDeepStrictEqual(callsOf("peerHarnessUpdateCustomProvider"), [
          [
            {
              id: "spark",
              name: "Spark Lab",
              baseUrl: "http://spark.local:8080/v1",
              models: [{ id: "qwen3-coder", name: "Qwen3 Coder" }],
              headers: [{ name: "X-Tenant", value: null }],
            },
            "opencode",
          ],
        ]) &&
        isDeepStrictEqual(choiceDecoded(CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customUpdate, moved), {
          providers: [{ ...lab, harness: "opencode" }],
          restart: "not-running",
        }),
      [summary(moved), callsOf("peerHarnessUpdateCustomProvider")],
    );
    const movedBack = await call("POST", CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customUpdate, {
      ...choice,
      json: {
        id: "spark",
        name: "Spark Lab",
        baseUrl: "http://spark.local:8080/v1",
        models: [{ id: "qwen3-coder", name: "Qwen3 Coder" }],
        harness: "pi",
      },
    });
    check(
      "an edit that names Pi moves the endpoint back",
      movedBack.status === 200 &&
        isDeepStrictEqual(callsOf("peerHarnessUpdateCustomProvider").at(-1)?.[1], "pi") &&
        isDeepStrictEqual(choiceDecoded(CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customUpdate, movedBack), {
          providers: [lab],
          restart: "not-running",
        }),
      summary(movedBack),
    );
    const choiceSaved = await call("POST", CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customSave, {
      ...choice,
      json: {
        id: "studio",
        name: "Studio Local",
        baseUrl: "http://127.0.0.1:11434/v1",
        apiKey: null,
        models: [{ id: "gpt-oss", name: "GPT-OSS", contextWindow: 1 }],
        headers: [],
        harness: "pi",
      },
    });
    const studioOnPi = {
      id: "studio",
      name: "Studio Local",
      baseUrl: "http://127.0.0.1:11434/v1",
      hasApiKey: false,
      models: [{ id: "gpt-oss", name: "GPT-OSS" }],
      harness: "pi",
      headerNames: [],
    };
    check(
      "a save that names Pi adds the endpoint on Pi",
      choiceSaved.status === 200 &&
        isDeepStrictEqual(callsOf("saveCustomProvider").at(-1), ["studio", "pi"]) &&
        isDeepStrictEqual(choiceDecoded(CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customSave, choiceSaved), {
          providers: [lab, studioOnPi],
          restart: "not-running",
        }),
      summary(choiceSaved),
    );
    const editOnly = await call("POST", CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customUpdate, {
      ...edit,
      json: { id: "spark", name: "Spark", baseUrl: "http://spark.local:8080/v1", models: [], harness: "opencode" },
    });
    const choiceMember = await call("POST", CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customUpdate, {
      ...choice,
      token: bobToken,
      json: { id: "spark", name: "Spark", baseUrl: "http://spark.local:8080/v1", models: [], harness: "opencode" },
    });
    check(
      "the harness choice route with only custom-provider-edit-v1 gets 400, and a member gets 403",
      errorIs(editOnly, 400, sourceText("error.team.providersUnsupported")) &&
        errorIs(choiceMember, 403, sourceText("error.team.adminRequired")) &&
        callsOf("peerHarnessUpdateCustomProvider").length === 2,
      [summary(editOnly), summary(choiceMember)],
    );
    const choiceDeleted = await call("POST", CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customDelete, {
      ...choice,
      json: { id: "studio" },
    });
    check(
      "an admin removes the endpoint on the harness choice route",
      choiceDeleted.status === 200 &&
        isDeepStrictEqual(choiceDecoded(CUSTOM_PROVIDER_HARNESS_CHOICE_ROUTES.customDelete, choiceDeleted), {
          providers: [lab],
          restart: "not-running",
        }),
      summary(choiceDeleted),
    );

    // ---- Custom endpoint edit v2 (custom-provider-edit-v2) ----
    const editV2 = { token: adaToken, capabilities: [CUSTOM_PROVIDER_EDIT_V2_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const decodedV2 = (route: string, reply: Reply) =>
      CUSTOM_PROVIDER_EDIT_V2_CODECS.get(route)?.response(200, reply.body);
    check(
      "the host advertises custom-provider-edit-v2 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(CUSTOM_PROVIDER_EDIT_V2_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CUSTOM_PROVIDER_EDIT_V2_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    // The stored endpoint has a model limit the v1 wire strips; the v2 list keeps it, and names
    // the defaults where the store saved no format or auth mode.
    const sparkV2 = {
      ...lab,
      models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 131072 }],
      format: "chat-completions",
      authMode: "bearer",
    };
    const v2Listed = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customList, { ...editV2, json: {} });
    check(
      "the v2 list names each endpoint's format, auth mode and model settings, with the defaults where the store saved none",
      v2Listed.status === 200 &&
        isDeepStrictEqual(v2Listed.body, [sparkV2]) &&
        isDeepStrictEqual(decodedV2(CUSTOM_PROVIDER_EDIT_V2_ROUTES.customList, v2Listed), [sparkV2]),
      summary(v2Listed),
    );
    const v2Saved = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customSave, {
      ...editV2,
      json: {
        id: "atlas",
        name: "Atlas Lab",
        baseUrl: "http://atlas.local:8080/v1",
        apiKey: "sk-atlas",
        models: [
          {
            id: "qwen3-coder",
            name: "Qwen3 Coder",
            contextWindow: 200_000,
            maxOutput: 8_192,
            reasoningEfforts: ["low", "high"],
            inputs: ["image", "pdf"],
          },
        ],
        headers: [{ name: "X-Tenant", value: "acme" }],
        harness: "pi",
        format: "anthropic-messages",
        authMode: "x-api-key",
      },
    });
    const atlas = {
      id: "atlas",
      name: "Atlas Lab",
      baseUrl: "http://atlas.local:8080/v1",
      hasApiKey: true,
      models: [
        {
          id: "qwen3-coder",
          name: "Qwen3 Coder",
          contextWindow: 200_000,
          maxOutput: 8_192,
          reasoningEfforts: ["low", "high"],
          inputs: ["image", "pdf"],
        },
      ],
      harness: "pi",
      format: "anthropic-messages",
      authMode: "x-api-key",
      headerNames: ["X-Tenant"],
    };
    check(
      "a v2 save carries the format, the auth mode and the model settings, and the list brings them back",
      v2Saved.status === 200 &&
        isDeepStrictEqual(callsOf("saveCustomProvider").at(-1), ["atlas", "pi"]) &&
        isDeepStrictEqual(decodedV2(CUSTOM_PROVIDER_EDIT_V2_ROUTES.customSave, v2Saved), {
          providers: [sparkV2, atlas],
          restart: "not-running",
        }),
      [summary(v2Saved), callsOf("saveCustomProvider")],
    );
    const v2Updated = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, {
      ...editV2,
      json: {
        id: "spark",
        name: "Spark Lab",
        baseUrl: "http://spark.local:8080/v1",
        models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 200_000 }],
        format: "anthropic-messages",
        authMode: "x-api-key",
        harness: "opencode",
      },
    });
    const sparkMoved = {
      ...sparkV2,
      models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 200_000 }],
      format: "anthropic-messages",
      authMode: "x-api-key",
      harness: "opencode",
    };
    check(
      "a v2 edit that names a format, an auth mode and a harness applies them, with the model settings",
      v2Updated.status === 200 &&
        isDeepStrictEqual(callsOf("peerV2UpdateCustomProvider"), [
          [
            {
              id: "spark",
              name: "Spark Lab",
              baseUrl: "http://spark.local:8080/v1",
              models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 200_000 }],
              format: "anthropic-messages",
              authMode: "x-api-key",
              harness: "opencode",
            },
          ],
        ]) &&
        isDeepStrictEqual(decodedV2(CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, v2Updated), {
          providers: [sparkMoved, atlas],
          restart: "not-running",
        }),
      [summary(v2Updated), callsOf("peerV2UpdateCustomProvider")],
    );
    const v2Kept = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, {
      ...editV2,
      json: {
        id: "atlas",
        name: "Atlas Lab",
        baseUrl: "http://atlas.local:8080/v1",
        models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 100_000, maxOutput: 4_096 }],
      },
    });
    const atlasKept = {
      ...atlas,
      models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 100_000, maxOutput: 4_096 }],
    };
    check(
      "a v2 edit that names no key, format or auth mode keeps the saved key, format and auth mode, and replaces the model settings",
      v2Kept.status === 200 &&
        callsOf("peerV2UpdateCustomProvider").length === 2 &&
        isDeepStrictEqual(decodedV2(CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, v2Kept), {
          providers: [sparkMoved, atlasKept],
          restart: "not-running",
        }),
      [summary(v2Kept), callsOf("peerV2UpdateCustomProvider")],
    );
    const v2Stripped = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, {
      ...editV2,
      json: {
        id: "atlas",
        name: "Atlas Lab",
        baseUrl: "http://atlas.local:8080/v1",
        models: [{ id: "qwen3-coder", name: "Qwen3 Coder" }],
      },
    });
    const atlasStripped = { ...atlasKept, models: [{ id: "qwen3-coder", name: "Qwen3 Coder" }] };
    check(
      "a v2 edit that names a model with no settings drops the settings it had",
      v2Stripped.status === 200 &&
        callsOf("peerV2UpdateCustomProvider").length === 3 &&
        isDeepStrictEqual(decodedV2(CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, v2Stripped), {
          providers: [sparkMoved, atlasStripped],
          restart: "not-running",
        }),
      [summary(v2Stripped), callsOf("peerV2UpdateCustomProvider")],
    );
    const v2EditOnly = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, {
      token: adaToken,
      capabilities: [CUSTOM_PROVIDER_EDIT_CAPABILITY],
      json: { id: "spark", name: "Spark", baseUrl: "http://spark.local:8080/v1", models: [] },
    });
    const v2Member = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customUpdate, {
      ...editV2,
      token: bobToken,
      json: { id: "spark", name: "Spark", baseUrl: "http://spark.local:8080/v1", models: [] },
    });
    check(
      "the v2 route with only custom-provider-edit-v1 gets 400, and a member gets 403",
      errorIs(v2EditOnly, 400, sourceText("error.team.providersUnsupported")) &&
        errorIs(v2Member, 403, sourceText("error.team.adminRequired")) &&
        callsOf("peerV2UpdateCustomProvider").length === 3,
      [summary(v2EditOnly), summary(v2Member)],
    );
    const v2Deleted = await call("POST", CUSTOM_PROVIDER_EDIT_V2_ROUTES.customDelete, {
      ...editV2,
      json: { id: "atlas" },
    });
    check(
      "an admin removes the endpoint on the v2 route",
      v2Deleted.status === 200 &&
        isDeepStrictEqual(decodedV2(CUSTOM_PROVIDER_EDIT_V2_ROUTES.customDelete, v2Deleted), {
          providers: [sparkMoved],
          restart: "not-running",
        }),
      summary(v2Deleted),
    );

    // The real merge, over the real store on a temporary file: an edit from a joined admin keeps
    // the harness, the key, the header value and the limits of each model that it keeps.
    const store = new CustomProviderStore({
      path: join(root, "custom-providers.json"),
      cipher: { ...fakeCipher, canPersist: () => true },
    });
    await Effect.runPromise(
      store.save({
        id: "spark",
        name: "DGX Spark",
        baseUrl: "http://spark.local:8080/v1",
        apiKey: "sk-spark-host",
        models: [{ id: "qwen3-coder", name: "Qwen3 Coder", contextWindow: 131072, maxOutput: 8192 }],
        headers: [{ name: "X-Tenant", value: "acme" }],
        harness: "pi",
      }),
    );
    const harnesses: string[] = [];
    const changes = createCustomProviderChanges({
      service: {
        saveCustomProvider: (_id, _harness, persist) => persist(),
        updateCustomProvider: (_id, harness, _removed, persist) => {
          harnesses.push(harness);
          return persist();
        },
        removeCustomProvider: (_id, persist) => persist(),
        reloadCustomProviderConfig: () => Effect.succeed("not-running"),
        startHarnessForMovedAgents: () => Effect.void,
      },
      customProviders: store,
      providerRuntimes: { startCustomProviderHarness: () => Effect.void },
    });
    await Effect.runPromise(
      changes.peerUpdate({
        id: "spark",
        name: "Spark Lab",
        baseUrl: "http://spark.local:8080/v1",
        harness: "opencode",
        models: [
          { id: "qwen3-coder", name: "Qwen3", contextWindow: 1 },
          { id: "gpt-oss", name: "GPT-OSS" },
        ],
        headers: [{ name: "X-Tenant", value: null }],
      }),
    );
    const merged = store.configs();
    check(
      "a joined admin's edit keeps the harness, the key, the header value and the kept model's limits",
      isDeepStrictEqual(harnesses, ["pi"]) &&
        isDeepStrictEqual(merged, [
          {
            id: "spark",
            name: "Spark Lab",
            baseUrl: "http://spark.local:8080/v1",
            apiKey: "sk-spark-host",
            models: [
              { id: "qwen3-coder", name: "Qwen3", contextWindow: 131072, maxOutput: 8192 },
              { id: "gpt-oss", name: "GPT-OSS" },
            ],
            headers: [{ name: "X-Tenant", value: "acme" }],
            harness: "pi",
          },
        ]),
      [harnesses, store.list()],
    );
    await Effect.runPromise(
      changes.peerHarnessUpdate(
        {
          id: "spark",
          name: "Spark Lab",
          baseUrl: "http://spark.local:8080/v1",
          models: [{ id: "qwen3-coder", name: "Qwen3" }],
        },
        "opencode",
      ),
    );
    check(
      "a joined admin's edit that names a harness moves the endpoint, and keeps the key, headers and model limits",
      isDeepStrictEqual(harnesses, ["pi", "opencode"]) &&
        isDeepStrictEqual(store.configs(), [
          {
            id: "spark",
            name: "Spark Lab",
            baseUrl: "http://spark.local:8080/v1",
            apiKey: "sk-spark-host",
            models: [{ id: "qwen3-coder", name: "Qwen3", contextWindow: 131072, maxOutput: 8192 }],
            headers: [{ name: "X-Tenant", value: "acme" }],
            harness: "opencode",
          },
        ]),
      [harnesses, store.list()],
    );
  }

  {
    const resetCapabilities = [PROVIDER_USAGE_RESET_CAPABILITY];
    const unsupported = await call("POST", PROVIDER_USAGE_RESET_ROUTES.list, {
      token: adaToken,
      json: { provider: "codex" },
    });
    check(
      "the usage reset routes without the capability get 400 providersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")),
      summary(unsupported),
    );
    const memberList = await call("POST", PROVIDER_USAGE_RESET_ROUTES.list, {
      token: bobToken,
      json: { provider: "codex" },
      capabilities: resetCapabilities,
    });
    const memberReset = await call("POST", PROVIDER_USAGE_RESET_ROUTES.consume, {
      token: bobToken,
      json: { provider: "codex", accountId: "default" },
      capabilities: resetCapabilities,
    });
    check(
      "a member cannot read or spend usage reset credits",
      errorIs(memberList, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberReset, 403, sourceText("error.team.adminRequired")) &&
        callsOf("resetProviderUsage").length === 0,
      [summary(memberList), summary(memberReset)],
    );
    const adminList = await call("POST", PROVIDER_USAGE_RESET_ROUTES.list, {
      token: adaToken,
      json: { provider: "codex" },
      capabilities: resetCapabilities,
    });
    check(
      "an admin reads the usage reset credits of the host's accounts",
      adminList.status === 200 &&
        isDeepStrictEqual(adminList.body, { accounts: [{ provider: "codex", accountId: "default", available: 2 }] }),
      summary(adminList),
    );
    const badAccount = await call("POST", PROVIDER_USAGE_RESET_ROUTES.consume, {
      token: adaToken,
      json: { provider: "codex", accountId: "../default" },
      capabilities: resetCapabilities,
    });
    const adminReset = await call("POST", PROVIDER_USAGE_RESET_ROUTES.consume, {
      token: adaToken,
      json: { provider: "codex", accountId: "default" },
      capabilities: resetCapabilities,
    });
    check(
      "an admin spends one credit, and an invalid account gets 400",
      badAccount.status === 400 &&
        adminReset.status === 200 &&
        isDeepStrictEqual(adminReset.body, { outcome: "reset" }) &&
        isDeepStrictEqual(callsOf("resetProviderUsage"), [[{ provider: "codex", accountId: "default" }]]),
      [summary(badAccount), summary(adminReset)],
    );
  }

  {
    const unsupported = await call("POST", USAGE_CREDITS_ROUTES.list, { token: bobToken, json: {} });
    check(
      "the usage credits route without the capability gets 400 providersUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")),
      summary(unsupported),
    );
    const memberList = await call("POST", USAGE_CREDITS_ROUTES.list, {
      token: bobToken,
      json: {},
      capabilities: [USAGE_CREDITS_CAPABILITY],
    });
    check(
      "a member reads the credit state of the provider's own sign-ins only, and no provider that reports none",
      memberList.status === 200 &&
        isDeepStrictEqual(memberList.body, {
          accounts: [{ provider: "codex", accountId: "default", available: true }],
        }),
      summary(memberList),
    );
  }

  {
    const bitwardenCapabilities = [BITWARDEN_CONNECTOR_CAPABILITY];
    const input = {
      serverUrl: "https://vault.example.com/",
      clientId: BW_CLIENT_ID,
      clientSecret: BW_CLIENT_SECRET,
      masterPassword: BW_MASTER_PASSWORD,
    };
    const connectAs = (token: string, json: unknown) =>
      call("POST", BITWARDEN_CONNECTOR_ROUTES.connect, { token, json, capabilities: bitwardenCapabilities });
    const unsupported = await call("POST", BITWARDEN_CONNECTOR_ROUTES.status, { token: adaToken, json: {} });
    check(
      "the Bitwarden routes without the capability get 400 connectorsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.connectorsUnsupported")),
      summary(unsupported),
    );
    const memberConnect = await connectAs(bobToken, input);
    const memberDisconnect = await call("POST", BITWARDEN_CONNECTOR_ROUTES.disconnect, {
      token: bobToken,
      json: {},
      capabilities: bitwardenCapabilities,
    });
    check(
      "a member cannot connect or disconnect the host's Bitwarden",
      errorIs(memberConnect, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberDisconnect, 403, sourceText("error.team.adminRequired")) &&
        bitwardenCalls.length === 0,
      [summary(memberConnect), summary(memberDisconnect)],
    );
    const plainHttp = await connectAs(adaToken, { ...input, serverUrl: "http://vault.example.com" });
    check(
      "a server address that is not https is refused before bw runs",
      plainHttp.status === 200 &&
        isDeepStrictEqual(plainHttp.body, {
          state: "disconnected",
          serverUrl: null,
          error: sourceText("error.connector.bitwardenHostInput"),
        }) &&
        bitwardenCalls.length === 0,
      summary(plainHttp),
    );
    const wrongKeySettled = bitwardenSettled(bitwardenConnector);
    const wrongKey = await connectAs(adaToken, { ...input, clientSecret: "wrong-client-secret" });
    const wrongKeyStatus = await wrongKeySettled;
    check(
      "a wrong API key names the sign-in step, does not unlock, and leaves no CLI data",
      field(wrongKey.body, "state") === "connecting" &&
        !wrongKeyStatus.connected &&
        typeof wrongKeyStatus.error === "string" &&
        wrongKeyStatus.error.length > 0 &&
        bitwardenCalls.some((entry) => entry.args[0] === "login") &&
        !bitwardenCalls.some((entry) => entry.args[0] === "unlock") &&
        !existsSync(bitwardenFile) &&
        !existsSync(bitwardenData),
      { wrongKey: summary(wrongKey), wrongKeyStatus },
    );
    bitwardenCalls.length = 0;
    const wrongSettled = bitwardenSettled(bitwardenConnector);
    const wrong = await connectAs(adaToken, { ...input, masterPassword: "wrong-master-password" });
    const wrongStatus = await wrongSettled;
    check(
      "a wrong master password names the unlock step and leaves no connection, no stored file and no signed-in CLI data",
      field(wrong.body, "state") === "connecting" &&
        !wrongStatus.connected &&
        typeof wrongStatus.error === "string" &&
        wrongStatus.error.length > 0 &&
        bitwardenCalls.some((entry) => entry.args[0] === "login") &&
        bitwardenCalls.filter((entry) => entry.args[0] === "unlock").length === 1 &&
        !existsSync(bitwardenFile) &&
        !existsSync(bitwardenData),
      { wrong: summary(wrong), wrongStatus },
    );
    bitwardenCalls.length = 0;
    const settled = bitwardenSettled(bitwardenConnector);
    const connect = await connectAs(adaToken, input);
    const connected = await settled;
    const status = await call("POST", BITWARDEN_CONNECTOR_ROUTES.status, {
      token: adaToken,
      json: {},
      capabilities: bitwardenCapabilities,
    });
    check(
      "an admin connects: the host answers connecting at once, then reports connected",
      isDeepStrictEqual(connect.body, { state: "connecting", serverUrl: "https://vault.example.com", error: null }) &&
        connected.connected &&
        isDeepStrictEqual(status.body, { state: "connected", serverUrl: "https://vault.example.com", error: null }),
      { connect: summary(connect), connected, status: summary(status) },
    );
    const commands = bitwardenCalls.map((entry) => entry.args.join(" "));
    const envOf = (prefix: string) => bitwardenCalls.find((entry) => entry.args.join(" ").startsWith(prefix))?.env;
    check(
      "the host signs in with the API key and unlocks with the master password, only through the environment",
      commands.includes("config server https://vault.example.com") &&
        commands.includes("login --apikey") &&
        commands.includes("unlock --passwordenv BW_PASSWORD --raw") &&
        envOf("login")?.BW_CLIENTSECRET === BW_CLIENT_SECRET &&
        envOf("unlock")?.BW_PASSWORD === BW_MASTER_PASSWORD &&
        bitwardenCalls.every(
          (entry) =>
            !entry.args.some((arg) => BW_SECRETS.includes(arg)) &&
            (entry.args[0] === "unlock" || entry.env.BW_PASSWORD === undefined) &&
            (entry.args[0] === "login" || entry.env.BW_CLIENTSECRET === undefined),
        ),
      commands,
    );
    const stored = existsSync(bitwardenFile) ? readFileSync(bitwardenFile, "utf8") : "";
    const replies = [plainHttp, wrong, connect, status].map((reply) => reply.text).join("\n");
    check(
      "the stored file, the answers and the logs carry no secret in plain text",
      stored !== "" && ![stored, replies, ...logged].some((text) => BW_SECRETS.some((secret) => text.includes(secret))),
      { storedBytes: stored.length },
    );
    const restarted = createBitwardenHost();
    await runCauseEffect(restarted.load());
    const before = bitwardenCalls.length;
    const logins = await runCauseEffect(restarted.loginsFor("https://example.com"));
    const password = await runCauseEffect(restarted.secretFor(BW_ITEM_ID, "https://example.com", "password"));
    const afterRestart = bitwardenCalls.slice(before).map((entry) => entry.args.join(" "));
    check(
      "after a restart the host unlocks again from the stored connection, with no new sign-in",
      restarted.connected() &&
        logins?.[0]?.username === "ada" &&
        password === BW_LOGIN_PASSWORD &&
        afterRestart.includes("unlock --passwordenv BW_PASSWORD --raw") &&
        !afterRestart.some((command) => command.startsWith("login") || command.startsWith("config")),
      { afterRestart, logins },
    );
    await runCauseEffect(restarted.dispose());
    const racing = createBitwardenHost();
    await runCauseEffect(racing.load());
    let release = () => {};
    const unlockStarted = new Promise<void>((started) => {
      bitwardenUnlockGate = { started, released: new Promise<void>((done) => (release = done)) };
    });
    const pendingLogins = runCauseEffect(racing.loginsFor("https://example.com")).then(
      (value) => ({ value }),
      () => ({ value: "failed" as const }),
    );
    await unlockStarted;
    const pendingDisconnect = runCauseEffect(racing.disconnect());
    bitwardenUnlockGate = null;
    release();
    const [raced] = await Promise.all([pendingLogins, pendingDisconnect]);
    check(
      "a disconnect during an unlock from the stored connection leaves no error and no access",
      racing.status().error === null && !racing.connected() && (raced.value === "failed" || raced.value === null),
      { status: racing.status(), raced },
    );
    await runCauseEffect(racing.dispose());
    const disconnect = await call("POST", BITWARDEN_CONNECTOR_ROUTES.disconnect, {
      token: adaToken,
      json: {},
      capabilities: bitwardenCapabilities,
    });
    check(
      "disconnect removes the stored connection and the host's CLI data",
      isDeepStrictEqual(disconnect.body, { state: "disconnected", serverUrl: null, error: null }) &&
        !existsSync(bitwardenFile) &&
        !existsSync(bitwardenData) &&
        !bitwardenConnector.connected(),
      summary(disconnect),
    );
    bitwardenServerRefusesBackfill = true;
    bitwardenCalls.length = 0;
    const backfillSettled = bitwardenSettled(bitwardenConnector);
    await connectAs(adaToken, input);
    const backfill = await backfillSettled;
    const unlocks = bitwardenCalls.filter((entry) => entry.args[0] === "unlock").length;
    check(
      "a server that refuses the user key id backfill still connects: the host unlocks once more",
      backfill.connected && backfill.error === null && unlocks === 2 && existsSync(bitwardenFile),
      { backfill, unlocks },
    );
    bitwardenServerRefusesBackfill = false;
    await runCauseEffect(bitwardenConnector.disconnect());
  }

  {
    const v9 = { capabilities: [WHATSAPP_CONNECTOR_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const whatsappCalls = () => calls.filter((entry) => entry.method.startsWith("whatsapp."));
    const asClient = <T>(route: string, reply: Reply, decode: (value: unknown) => T): T => {
      const codec = WHATSAPP_CONNECTOR_CODECS.get(route);
      assert(codec, route);
      return decode(codec.response(reply.status, reply.body));
    };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises whatsapp-connector-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(WHATSAPP_CONNECTOR_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(WHATSAPP_CONNECTOR_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", WHATSAPP_CONNECTOR_ROUTES.overview, {
      token: adaToken,
      json: {},
      protocol: TEAM_PROTOCOL_V9,
    });
    const memberOverview = await call("POST", WHATSAPP_CONNECTOR_ROUTES.overview, { token: bobToken, json: {}, ...v9 });
    const memberLink = await call("POST", WHATSAPP_CONNECTOR_ROUTES.linkStart, {
      token: bobToken,
      json: { method: "qr", phoneNumber: null, ownNumber: true },
      ...v9,
    });
    check(
      "a client without the capability gets 400, and a member cannot read or link the host's numbers",
      errorIs(unsupported, 400, sourceText("error.team.connectorsUnsupported")) &&
        errorIs(memberOverview, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberLink, 403, sourceText("error.team.adminRequired")) &&
        whatsappCalls().length === 0,
      [summary(unsupported), summary(memberOverview), summary(memberLink)],
    );
    const overview = await call("POST", WHATSAPP_CONNECTOR_ROUTES.overview, { token: adaToken, json: {}, ...v9 });
    const read = asClient(WHATSAPP_CONNECTOR_ROUTES.overview, overview, decodeHostWhatsAppOverview);
    check(
      "an admin reads the host's numbers, their senders and their pairing requests",
      overview.status === 200 &&
        read.connections.length === 1 &&
        read.connections[0]?.workspaceId === WHATSAPP_NUMBER &&
        read.connections[0]?.state === "connected" &&
        read.accounts[0]?.ownNumber === true &&
        read.accounts[0]?.pendingRequests[0]?.code === "K7Q2ZP",
      summary(overview),
    );
    const qr = await call("POST", WHATSAPP_CONNECTOR_ROUTES.linkStart, {
      token: adaToken,
      json: { method: "qr", phoneNumber: null, ownNumber: false },
      ...v9,
    });
    const badPhone = await call("POST", WHATSAPP_CONNECTOR_ROUTES.linkStart, {
      token: adaToken,
      json: { method: "code", phoneNumber: "not a number", ownNumber: true },
      ...v9,
    });
    const code = await call("POST", WHATSAPP_CONNECTOR_ROUTES.linkStart, {
      token: adaToken,
      json: { method: "code", phoneNumber: "+48 (600) 100-200", ownNumber: true },
      ...v9,
    });
    const qrState = asClient(WHATSAPP_CONNECTOR_ROUTES.linkStart, qr, decodeHostWhatsAppLinkState);
    const codeState = asClient(WHATSAPP_CONNECTOR_ROUTES.linkStart, code, decodeHostWhatsAppLinkState);
    check(
      "a link answers the host's QR code or pairing code; a phone number that is not one is refused before the host links",
      qrState.status === "waiting" &&
        qrState.qr?.startsWith("2@") === true &&
        codeState.code === "E2EPAIR1" &&
        badPhone.status === 400 &&
        isDeepStrictEqual(callsOf("whatsapp.startLink"), [
          [{ method: "qr", phoneNumber: null, ownNumber: false }],
          [{ method: "code", phoneNumber: WHATSAPP_NUMBER, ownNumber: true }],
        ]),
      [summary(qr), summary(badPhone), summary(code)],
    );
    whatsappLinkError = "timeout";
    const failed = await call("POST", WHATSAPP_CONNECTOR_ROUTES.linkState, { token: adaToken, json: {}, ...v9 });
    whatsappLinkError = null;
    const cancel = await call("POST", WHATSAPP_CONNECTOR_ROUTES.linkCancel, { token: adaToken, json: {}, ...v9 });
    const failedState = asClient(WHATSAPP_CONNECTOR_ROUTES.linkState, failed, decodeHostWhatsAppLinkState);
    const laterState = asClient(
      WHATSAPP_CONNECTOR_ROUTES.linkState,
      { ...failed, body: isDynamicRecord(failed.body) ? { ...failed.body, error: "rate_limited" } : null },
      decodeHostWhatsAppLinkState,
    );
    check(
      "a failed link reads its error, a later host's unknown error reads as unavailable, and a cancel reaches the host",
      failedState.status === "failed" &&
        failedState.error === "timeout" &&
        laterState.error === "unavailable" &&
        cancel.status === 200 &&
        callsOf("whatsapp.cancelLink").length === 1,
      [summary(failed), summary(cancel)],
    );
    const addContact = await call("POST", WHATSAPP_CONNECTOR_ROUTES.senderAdd, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, sender: { id: "+48 600 100 300", kind: "contact", name: " " } },
      ...v9,
    });
    const badGroup = await call("POST", WHATSAPP_CONNECTOR_ROUTES.senderAdd, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, sender: { id: "family", kind: "group", name: "Family" } },
      ...v9,
    });
    const groups = await call("POST", WHATSAPP_CONNECTOR_ROUTES.groups, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER },
      ...v9,
    });
    const removeContact = await call("POST", WHATSAPP_CONNECTOR_ROUTES.senderRemove, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, senderId: "48600100300" },
      ...v9,
    });
    check(
      "an admin adds a contact in digits, lists the groups and removes the contact; a group id that is not one is refused",
      addContact.status === 200 &&
        badGroup.status === 400 &&
        isDeepStrictEqual(callsOf("whatsapp.addSender"), [
          [WHATSAPP_NUMBER, { id: "48600100300", kind: "contact", name: "48600100300" }],
        ]) &&
        isDeepStrictEqual(field(groups.body, "groups"), [{ id: "120363000000000001@g.us", name: "Family" }]) &&
        removeContact.status === 200 &&
        whatsappAccount.allowedSenders.length === 0,
      [summary(addContact), summary(badGroup), summary(groups), summary(removeContact)],
    );
    const badCode = await call("POST", WHATSAPP_CONNECTOR_ROUTES.requestAnswer, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, code: "??", approve: true },
      ...v9,
    });
    const answer = await call("POST", WHATSAPP_CONNECTOR_ROUTES.requestAnswer, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, code: "k7q2zp", approve: true },
      ...v9,
    });
    const ownNumber = await call("POST", WHATSAPP_CONNECTOR_ROUTES.ownNumber, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, ownNumber: false },
      ...v9,
    });
    const orchestrator = await call("POST", WHATSAPP_CONNECTOR_ROUTES.orchestrator, {
      token: adaToken,
      json: {},
      ...v9,
    });
    check(
      "an admin answers a pairing request, sets the number kind and adds the orchestrator on the host's default model",
      badCode.status === 400 &&
        answer.status === 200 &&
        isDeepStrictEqual(callsOf("whatsapp.answerRequest"), [[WHATSAPP_NUMBER, "K7Q2ZP", true]]) &&
        ownNumber.status === 200 &&
        whatsappAccount.ownNumber === false &&
        isDeepStrictEqual(orchestrator.body, {
          agentId: "agent-whatsapp-orchestrator",
          sectionId: "section-integrations",
        }) &&
        isDeepStrictEqual(callsOf("whatsapp.addOrchestrator"), [[{}]]),
      [summary(badCode), summary(answer), summary(ownNumber), summary(orchestrator)],
    );
    const pause = await call("POST", WHATSAPP_CONNECTOR_ROUTES.enabled, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, enabled: false },
      ...v9,
    });
    const reconnect = await call("POST", WHATSAPP_CONNECTOR_ROUTES.reconnect, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER },
      ...v9,
    });
    const disconnect = await call("POST", WHATSAPP_CONNECTOR_ROUTES.disconnect, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER },
      ...v9,
    });
    check(
      "an admin pauses, reconnects and disconnects a number of the host",
      pause.status === 200 &&
        reconnect.status === 200 &&
        disconnect.status === 200 &&
        isDeepStrictEqual(callsOf("whatsapp.setEnabled"), [["whatsapp", WHATSAPP_NUMBER, false]]) &&
        isDeepStrictEqual(callsOf("whatsapp.reconnect"), [["whatsapp", WHATSAPP_NUMBER, false]]) &&
        isDeepStrictEqual(callsOf("whatsapp.disconnect"), [[WHATSAPP_NUMBER]]),
      [summary(pause), summary(reconnect), summary(disconnect)],
    );
  }

  {
    const v9 = { capabilities: [WHATSAPP_WORKING_MESSAGE_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const settingCalls = () => calls.filter((entry) => entry.method === "whatsapp.setWorkingMessage");
    const asClient = (reply: Reply): WhatsAppWorkingMessageList => {
      const codec = WHATSAPP_WORKING_MESSAGE_CODECS.get(WHATSAPP_WORKING_MESSAGE_ROUTES.list);
      assert(codec, WHATSAPP_WORKING_MESSAGE_ROUTES.list);
      const value = codec.response(reply.status, reply.body);
      assert(isWhatsAppWorkingMessageList(value), "the list does not pass the client's guard");
      return value;
    };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises whatsapp-working-message-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(WHATSAPP_WORKING_MESSAGE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(WHATSAPP_WORKING_MESSAGE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const update = { workspaceId: WHATSAPP_NUMBER, workingMessage: false };
    const unsupported = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.update, {
      token: adaToken,
      json: update,
      protocol: TEAM_PROTOCOL_V9,
    });
    const memberList = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.list, { token: bobToken, json: {}, ...v9 });
    const memberUpdate = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.update, {
      token: bobToken,
      json: update,
      ...v9,
    });
    check(
      "a client without the capability gets 400, and a member cannot read or set the working message",
      errorIs(unsupported, 400, sourceText("error.team.connectorsUnsupported")) &&
        errorIs(memberList, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberUpdate, 403, sourceText("error.team.adminRequired")) &&
        settingCalls().length === 0 &&
        whatsappAccount.workingMessage === true,
      [summary(unsupported), summary(memberList), summary(memberUpdate)],
    );
    const before = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    const bad = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.update, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, workingMessage: "no" },
      ...v9,
    });
    const off = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.update, { token: adaToken, json: update, ...v9 });
    const after = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    const overview = await call("POST", WHATSAPP_CONNECTOR_ROUTES.overview, {
      token: adaToken,
      json: {},
      capabilities: [WHATSAPP_CONNECTOR_CAPABILITY],
      protocol: TEAM_PROTOCOL_V9,
    });
    const connectorCodec = WHATSAPP_CONNECTOR_CODECS.get(WHATSAPP_CONNECTOR_ROUTES.overview);
    assert(connectorCodec, WHATSAPP_CONNECTOR_ROUTES.overview);
    const plain = decodeHostWhatsAppOverview(connectorCodec.response(overview.status, overview.body));
    const merged = withWhatsAppWorkingMessages(plain, asClient(after));
    check(
      "an admin reads the working message of each number and turns it off; a bad value is refused",
      before.status === 200 &&
        asClient(before).numbers[0]?.workspaceId === WHATSAPP_NUMBER &&
        asClient(before).numbers[0]?.workingMessage === true &&
        bad.status === 400 &&
        off.status === 200 &&
        settingCalls().length === 1 &&
        whatsappAccount.workingMessage === false &&
        asClient(after).numbers[0]?.workingMessage === false &&
        plain.accounts[0]?.workingMessage === undefined &&
        merged.accounts[0]?.workingMessage === false &&
        withWhatsAppWorkingMessages(plain, null).accounts[0]?.workingMessage === undefined,
      [summary(before), summary(bad), summary(off), summary(after)],
    );
    const on = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.update, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, workingMessage: true },
      ...v9,
    });
    const restored = await call("POST", WHATSAPP_WORKING_MESSAGE_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    check(
      "an admin turns the working message on again",
      on.status === 200 &&
        whatsappAccount.workingMessage === true &&
        asClient(restored).numbers[0]?.workingMessage === true,
      [summary(on), summary(restored)],
    );
  }

  {
    const v9 = { capabilities: [WHATSAPP_STATUS_REACTIONS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const settingCalls = () => calls.filter((entry) => entry.method === "whatsapp.setStatusReactions");
    const asClient = (reply: Reply): WhatsAppStatusReactionsList => {
      const codec = WHATSAPP_STATUS_REACTIONS_CODECS.get(WHATSAPP_STATUS_REACTIONS_ROUTES.list);
      assert(codec, WHATSAPP_STATUS_REACTIONS_ROUTES.list);
      const value = codec.response(reply.status, reply.body);
      assert(isWhatsAppStatusReactionsList(value), "the list does not pass the client's guard");
      return value;
    };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises whatsapp-status-reactions-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(WHATSAPP_STATUS_REACTIONS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(WHATSAPP_STATUS_REACTIONS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const update = { workspaceId: WHATSAPP_NUMBER, statusReactions: false };
    const unsupported = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.update, {
      token: adaToken,
      json: update,
      protocol: TEAM_PROTOCOL_V9,
    });
    const memberList = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.list, { token: bobToken, json: {}, ...v9 });
    const memberUpdate = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.update, {
      token: bobToken,
      json: update,
      ...v9,
    });
    check(
      "a client without the capability gets 400, and a member cannot read or set the status reactions",
      errorIs(unsupported, 400, sourceText("error.team.connectorsUnsupported")) &&
        errorIs(memberList, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberUpdate, 403, sourceText("error.team.adminRequired")) &&
        settingCalls().length === 0 &&
        whatsappAccount.statusReactions === true,
      [summary(unsupported), summary(memberList), summary(memberUpdate)],
    );
    const before = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    const bad = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.update, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, statusReactions: "no" },
      ...v9,
    });
    const off = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.update, { token: adaToken, json: update, ...v9 });
    const after = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    const overview = await call("POST", WHATSAPP_CONNECTOR_ROUTES.overview, {
      token: adaToken,
      json: {},
      capabilities: [WHATSAPP_CONNECTOR_CAPABILITY],
      protocol: TEAM_PROTOCOL_V9,
    });
    const connectorCodec = WHATSAPP_CONNECTOR_CODECS.get(WHATSAPP_CONNECTOR_ROUTES.overview);
    assert(connectorCodec, WHATSAPP_CONNECTOR_ROUTES.overview);
    const plain = decodeHostWhatsAppOverview(connectorCodec.response(overview.status, overview.body));
    const merged = withWhatsAppStatusReactions(plain, asClient(after));
    check(
      "an admin reads the status reactions of each number and turns them off; a bad value is refused",
      before.status === 200 &&
        asClient(before).numbers[0]?.workspaceId === WHATSAPP_NUMBER &&
        asClient(before).numbers[0]?.statusReactions === true &&
        bad.status === 400 &&
        off.status === 200 &&
        settingCalls().length === 1 &&
        whatsappAccount.statusReactions === false &&
        asClient(after).numbers[0]?.statusReactions === false &&
        plain.accounts[0]?.statusReactions === undefined &&
        merged.accounts[0]?.statusReactions === false &&
        withWhatsAppStatusReactions(plain, null).accounts[0]?.statusReactions === undefined,
      [summary(before), summary(bad), summary(off), summary(after)],
    );
    const on = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.update, {
      token: adaToken,
      json: { workspaceId: WHATSAPP_NUMBER, statusReactions: true },
      ...v9,
    });
    const restored = await call("POST", WHATSAPP_STATUS_REACTIONS_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    check(
      "an admin turns the status reactions on again",
      on.status === 200 &&
        whatsappAccount.statusReactions === true &&
        asClient(restored).numbers[0]?.statusReactions === true,
      [summary(on), summary(restored)],
    );
  }

  // WhatsApp sender read-only is explicit unavailable in the merged service, so its check block was removed in the 0.88 rebase.

  // WhatsApp group every-message is explicit unavailable in the merged service, so its check block was removed in the 0.88 rebase.

  // The WhatsApp agent connector is not in the merged Team API, so its check block was removed in the 0.88 rebase.

  {
    const v9 = { capabilities: [PASSWORD_MANAGERS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const managerCalls = () => calls.filter((entry) => entry.method.startsWith("protonpass."));
    const asClient = <T>(route: string, reply: Reply, decode: (value: unknown) => T): T => {
      const codec = PASSWORD_MANAGERS_CODECS.get(route);
      assert(codec, route);
      return decode(codec.response(reply.status, reply.body));
    };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises password-managers-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PASSWORD_MANAGERS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(PASSWORD_MANAGERS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", PASSWORD_MANAGERS_ROUTES.list, {
      token: adaToken,
      json: {},
      protocol: TEAM_PROTOCOL_V9,
    });
    const memberList = await call("POST", PASSWORD_MANAGERS_ROUTES.list, { token: bobToken, json: {}, ...v9 });
    const memberConnect = await call("POST", PASSWORD_MANAGERS_ROUTES.connect, {
      token: bobToken,
      json: { manager: "protonpass", method: { kind: "key", key: PROTON_PASS_KEY } },
      ...v9,
    });
    check(
      "a client without the capability gets 400, and a member cannot read or connect the host's managers",
      errorIs(unsupported, 400, sourceText("error.team.connectorsUnsupported")) &&
        errorIs(memberList, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberConnect, 403, sourceText("error.team.adminRequired")) &&
        managerCalls().length === 0,
      [summary(unsupported), summary(memberList), summary(memberConnect)],
    );
    const listed = await call("POST", PASSWORD_MANAGERS_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    const managers = asClient(PASSWORD_MANAGERS_ROUTES.list, listed, decodeHostPasswordManagerList);
    check(
      "an admin lists the host's managers with the methods that each one takes",
      isDeepStrictEqual(
        managers.map((status) => [status.manager, status.state, status.methods]),
        [["protonpass", "disconnected", ["browser", "key"]]],
      ),
      summary(listed),
    );
    const unknown = await call("POST", PASSWORD_MANAGERS_ROUTES.connect, {
      token: adaToken,
      json: { manager: "lastpass", method: { kind: "browser" } },
      ...v9,
    });
    const notRegistered = await call("POST", PASSWORD_MANAGERS_ROUTES.connect, {
      token: adaToken,
      json: { manager: "bitwarden", method: { kind: "browser" } },
      ...v9,
    });
    setProtonPass({ methods: ["browser"] });
    const noMethod = await call("POST", PASSWORD_MANAGERS_ROUTES.connect, {
      token: adaToken,
      json: { manager: "protonpass", method: { kind: "key", key: PROTON_PASS_KEY } },
      ...v9,
    });
    setProtonPass({ methods: ["browser", "key"] });
    check(
      "the host refuses an unknown manager, a manager that it does not run, and a method that the manager does not take",
      unknown.status === 400 &&
        notRegistered.status === 400 &&
        errorIs(noMethod, 400, sourceText("error.connector.passwordManagerMethod")) &&
        managerCalls().length === 0,
      [summary(unknown), summary(notRegistered), summary(noMethod)],
    );
    const browser = await call("POST", PASSWORD_MANAGERS_ROUTES.connect, {
      token: adaToken,
      json: { manager: "protonpass", method: { kind: "browser" } },
      ...v9,
    });
    const signingIn = asClient(PASSWORD_MANAGERS_ROUTES.connect, browser, decodeHostPasswordManagerStatus);
    const cancel = await call("POST", PASSWORD_MANAGERS_ROUTES.cancel, {
      token: adaToken,
      json: { manager: "protonpass" },
      ...v9,
    });
    const cancelled = asClient(PASSWORD_MANAGERS_ROUTES.cancel, cancel, decodeHostPasswordManagerStatus);
    check(
      "a browser sign-in answers the sign-in page on the manager's host, and cancel stops it",
      signingIn.state === "signing-in" &&
        signingIn.step === "browser" &&
        passwordManagers.signInPage("protonpass", signingIn) === PROTON_PASS_SIGN_IN &&
        passwordManagers.signInPage("protonpass", { ...signingIn, signInUrl: "https://evil.example/authorize" }) ===
          null &&
        cancelled.state === "disconnected" &&
        isDeepStrictEqual(callsOf("protonpass.connect"), [["browser", false]]) &&
        callsOf("protonpass.cancel").length === 1,
      [summary(browser), summary(cancel)],
    );
    const connect = await call("POST", PASSWORD_MANAGERS_ROUTES.connect, {
      token: adaToken,
      json: { manager: "protonpass", method: { kind: "key", key: PROTON_PASS_KEY } },
      ...v9,
    });
    const connected = asClient(PASSWORD_MANAGERS_ROUTES.connect, connect, decodeHostPasswordManagerStatus);
    const after = await call("POST", PASSWORD_MANAGERS_ROUTES.list, { token: adaToken, json: {}, ...v9 });
    check(
      "an admin connects with an access key; the key reaches the driver and no answer carries it",
      connected.state === "connected" &&
        isDeepStrictEqual(connected.vaultNames, ["Shared with BINDER"]) &&
        isDeepStrictEqual(callsOf("protonpass.connect").at(-1), ["key", true]) &&
        !connect.text.includes(PROTON_PASS_KEY) &&
        !after.text.includes(PROTON_PASS_KEY) &&
        passwordManagers.routes().some((route) => route.prefix === "proton:" && route.vault.connected()),
      [summary(connect), summary(after)],
    );
    const disconnect = await call("POST", PASSWORD_MANAGERS_ROUTES.disconnect, {
      token: adaToken,
      json: { manager: "protonpass" },
      ...v9,
    });
    const disconnected = asClient(PASSWORD_MANAGERS_ROUTES.disconnect, disconnect, decodeHostPasswordManagerStatus);
    check(
      "disconnect stops the connection on the host",
      disconnected.state === "disconnected" &&
        callsOf("protonpass.disconnect").length === 1 &&
        !protonPassDriver.vault.connected(),
      summary(disconnect),
    );
  }

  {
    const vaultCapabilities = [VAULT_CAPABILITY];
    const vaultCall = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities: vaultCapabilities });
    const login = {
      kind: "login",
      id: null,
      website: "https://shop.example.com",
      username: "ada@example.com",
      notes: "",
      password: VAULT_PASSWORD,
    };
    const unsupported = await call("POST", VAULT_ROUTES.list, { token: adaToken, json: {} });
    check(
      "the Vault routes without the capability get 400 vaultUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.vaultUnsupported")),
      summary(unsupported),
    );
    const memberList = await vaultCall(bobToken, VAULT_ROUTES.list);
    const memberSave = await vaultCall(bobToken, VAULT_ROUTES.save, login);
    check(
      "a member cannot list or change the host's Vault",
      errorIs(memberList, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSave, 403, sourceText("error.team.adminRequired")) &&
        vault.state().items.length === 0,
      [summary(memberList), summary(memberSave)],
    );
    const saved = await vaultCall(adaToken, VAULT_ROUTES.save, login);
    const items = field(saved.body, "items");
    const itemId = field(saved.body, "items", 0, "id");
    check(
      "an admin adds a login; the answer lists it with no password",
      saved.status === 200 &&
        field(saved.body, "status") === "ready" &&
        Array.isArray(items) &&
        items.length === 1 &&
        field(saved.body, "items", 0, "hasPassword") === true &&
        typeof itemId === "string" &&
        !saved.text.includes(VAULT_PASSWORD) &&
        !readFileSync(vaultFile, "utf8").includes(VAULT_PASSWORD),
      summary(saved),
    );
    assert.ok(typeof itemId === "string", "the Vault save did not answer an item id.");
    const listed = await vaultCall(adaToken, VAULT_ROUTES.list);
    check(
      "the list carries the login with no password",
      listed.status === 200 &&
        field(listed.body, "items", 0, "username") === "ada@example.com" &&
        !listed.text.includes(VAULT_PASSWORD),
      summary(listed),
    );
    const memberReveal = await vaultCall(bobToken, VAULT_ROUTES.reveal, { id: itemId, field: "password" });
    const revealed = await vaultCall(adaToken, VAULT_ROUTES.reveal, { id: itemId, field: "password" });
    check(
      "only an admin gets the saved password, and only from reveal",
      errorIs(memberReveal, 403, sourceText("error.team.adminRequired")) &&
        !memberReveal.text.includes(VAULT_PASSWORD) &&
        revealed.status === 200 &&
        isDeepStrictEqual(revealed.body, { value: VAULT_PASSWORD }),
      [summary(memberReveal), { status: revealed.status }],
    );
    const badCard = await vaultCall(adaToken, VAULT_ROUTES.save, {
      kind: "card",
      id: null,
      label: "",
      nameOnCard: "Ada",
      expMonth: 12,
      expYear: 2030,
      billingContactId: null,
      number: "4111111111111112",
      securityCode: "123",
    });
    const malformed = await vaultCall(adaToken, VAULT_ROUTES.save, { ...login, kind: "note" });
    check(
      "a card number that fails the check is refused with catalog text, and a malformed item is refused",
      errorIs(badCard, 400, sourceText("error.vault.cardNumberInvalid")) &&
        malformed.status === 400 &&
        vault.state().items.length === 1,
      [summary(badCard), summary(malformed)],
    );
    const readableReset = await vaultCall(adaToken, VAULT_ROUTES.reset);
    check(
      "a reset of a Vault that the host can read gets 409 and keeps every item",
      errorIs(readableReset, 409, sourceText("error.team.vaultResetReadable")) && vault.state().items.length === 1,
      summary(readableReset),
    );
    const deleted = await vaultCall(adaToken, VAULT_ROUTES.delete, { id: itemId });
    const missing = await vaultCall(adaToken, VAULT_ROUTES.delete, { id: itemId });
    check(
      "an admin deletes the login; a second delete says the item is gone",
      deleted.status === 200 &&
        isDeepStrictEqual(deleted.body, { status: "ready", items: [] }) &&
        errorIs(missing, 400, sourceText("error.vault.itemMissing")),
      [summary(deleted), summary(missing)],
    );
    writeFileSync(vaultFile, JSON.stringify({ version: 1, record: "bm90LWEtcmVjb3Jk" }));
    await Effect.runPromise(vault.load());
    const unreadable = await vaultCall(adaToken, VAULT_ROUTES.list);
    const reset = await vaultCall(adaToken, VAULT_ROUTES.reset);
    check(
      "an admin resets a Vault that the host cannot read to no items",
      isDeepStrictEqual(unreadable.body, { status: "unreadable", items: [] }) &&
        reset.status === 200 &&
        isDeepStrictEqual(reset.body, { status: "ready", items: [] }),
      [summary(unreadable), summary(reset)],
    );
  }

  {
    const v1Call = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities: [VAULT_CAPABILITY] });
    const v2Call = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities: [VAULT_V2_CAPABILITY] });
    const kinds = (body: Json | undefined) => {
      const items = field(body, "items");
      return Array.isArray(items) ? items.map((item) => field(item, "kind")) : undefined;
    };
    const apiKey = { kind: "apiKey", id: null, name: "OPENAI_API_KEY", notes: "Billing", key: VAULT_API_KEY };
    const login = {
      kind: "login",
      id: null,
      website: "https://shop.example.com",
      username: "ada@example.com",
      notes: "",
      password: VAULT_PASSWORD,
    };
    const unsupported = await v1Call(adaToken, VAULT_V2_ROUTES.list);
    const memberSave = await v2Call(bobToken, VAULT_V2_ROUTES.save, apiKey);
    check(
      "the vault-v2 routes need vault-v2 and an owner or admin",
      errorIs(unsupported, 400, sourceText("error.team.vaultUnsupported")) &&
        errorIs(memberSave, 403, sourceText("error.team.adminRequired")) &&
        vault.state().items.length === 0,
      [summary(unsupported), summary(memberSave)],
    );
    const saved = await v2Call(adaToken, VAULT_V2_ROUTES.save, apiKey);
    const keyId = field(saved.body, "items", 0, "id");
    check(
      "an admin adds an API key; the answer lists its name with no key",
      saved.status === 200 &&
        field(saved.body, "items", 0, "kind") === "apiKey" &&
        field(saved.body, "items", 0, "name") === "OPENAI_API_KEY" &&
        field(saved.body, "items", 0, "hasKey") === true &&
        typeof keyId === "string" &&
        !saved.text.includes(VAULT_API_KEY) &&
        !readFileSync(vaultFile, "utf8").includes(VAULT_API_KEY),
      summary(saved),
    );
    assert.ok(typeof keyId === "string", "the vault-v2 save did not answer an item id.");
    const duplicate = await v2Call(adaToken, VAULT_V2_ROUTES.save, apiKey);
    const badName = await v2Call(adaToken, VAULT_V2_ROUTES.save, { ...apiKey, name: "openai key" });
    const v1ApiKey = await v1Call(adaToken, VAULT_ROUTES.save, apiKey);
    check(
      "a second key of the same name and a name that is not a variable are refused; vault-v1 cannot add a key",
      errorIs(duplicate, 400, sourceText("error.vault.apiKeyNameTaken")) &&
        errorIs(badName, 400, sourceText("error.vault.apiKeyNameInvalid")) &&
        v1ApiKey.status === 400 &&
        vault.state().items.length === 1,
      [summary(duplicate), summary(badName), summary(v1ApiKey)],
    );
    const v1Login = await v1Call(adaToken, VAULT_ROUTES.save, login);
    const v1List = await v1Call(adaToken, VAULT_ROUTES.list);
    const v1Delete = await v1Call(adaToken, VAULT_ROUTES.delete, { id: keyId });
    const v1Reveal = await v1Call(adaToken, VAULT_ROUTES.reveal, { id: keyId, field: "key" });
    check(
      "vault-v1 on the same host lists no API key, keeps it when it saves a login, and cannot delete or reveal it",
      v1Login.status === 200 &&
        isDeepStrictEqual(kinds(v1List.body), ["login"]) &&
        errorIs(v1Delete, 400, sourceText("error.vault.itemMissing")) &&
        v1Reveal.status === 400 &&
        !v1Reveal.text.includes(VAULT_API_KEY) &&
        vault.state().items.some((item) => item.id === keyId),
      [summary(v1Login), summary(v1List), summary(v1Delete), summary(v1Reveal)],
    );
    const v2List = await v2Call(adaToken, VAULT_V2_ROUTES.list);
    const revealed = await v2Call(adaToken, VAULT_V2_ROUTES.reveal, { id: keyId, field: "key" });
    check(
      "vault-v2 lists the login and the API key, and reveals the key to an admin only from reveal",
      isDeepStrictEqual(kinds(v2List.body), ["login", "apiKey"]) &&
        !v2List.text.includes(VAULT_API_KEY) &&
        isDeepStrictEqual(revealed.body, { value: VAULT_API_KEY }),
      [summary(v2List), { status: revealed.status }],
    );
    const loginId = field(v1Login.body, "items", 0, "id");
    const deletedKey = await v2Call(adaToken, VAULT_V2_ROUTES.delete, { id: keyId });
    const deletedLogin = await v2Call(adaToken, VAULT_V2_ROUTES.delete, { id: loginId });
    check(
      "an admin deletes the API key and the login through vault-v2",
      deletedKey.status === 200 &&
        isDeepStrictEqual(deletedLogin.body, { status: "ready", items: [] }) &&
        vault.state().items.length === 0,
      [summary(deletedKey), summary(deletedLogin)],
    );
  }

  {
    const v2Call = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities: [VAULT_V2_CAPABILITY] });
    const v3Call = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities: [VAULT_V3_CAPABILITY] });
    const key = parseTwoStepKey(VAULT_TWO_STEP_SECRET);
    assert.ok(key, "the e2e two-step key does not parse.");
    const hasKey = (text: string) =>
      text.includes(VAULT_TWO_STEP_SECRET) || text.toLowerCase().includes(VAULT_TWO_STEP_KEY);
    const login = {
      kind: "login",
      id: null,
      website: "https://code.example.com",
      username: "ada@example.com",
      notes: "",
      password: VAULT_PASSWORD,
      twoStepKey: VAULT_TWO_STEP_KEY,
    };
    const unsupported = await v2Call(adaToken, VAULT_V3_ROUTES.codes);
    const memberCodes = await v3Call(bobToken, VAULT_V3_ROUTES.codes);
    const memberSave = await v3Call(bobToken, VAULT_V3_ROUTES.save, login);
    check(
      "the vault-v3 routes need vault-v3 and an owner or admin",
      errorIs(unsupported, 400, sourceText("error.team.vaultUnsupported")) &&
        errorIs(memberCodes, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSave, 403, sourceText("error.team.adminRequired")) &&
        vault.state().items.length === 0,
      [summary(unsupported), summary(memberCodes), summary(memberSave)],
    );
    const badKey = await v3Call(adaToken, VAULT_V3_ROUTES.save, { ...login, twoStepKey: "not a key" });
    check(
      "a two-step key that is not a setup key is refused with catalog text, and no login is added",
      errorIs(badKey, 400, sourceText("error.vault.twoStepKeyInvalid")) && vault.state().items.length === 0,
      summary(badKey),
    );
    const saved = await v3Call(adaToken, VAULT_V3_ROUTES.save, login);
    const loginId = field(saved.body, "items", 0, "id");
    check(
      "an admin adds a login with a two-step key; the answer says it has one and carries no key",
      saved.status === 200 &&
        field(saved.body, "items", 0, "hasTwoStep") === true &&
        typeof loginId === "string" &&
        !hasKey(saved.text) &&
        !hasKey(readFileSync(vaultFile, "utf8")),
      summary(saved),
    );
    assert.ok(typeof loginId === "string", "the vault-v3 save did not answer an item id.");
    const before = Date.now();
    const codes = await v3Call(adaToken, VAULT_V3_ROUTES.codes);
    const after = Date.now();
    const expected = new Set([await twoStepCode(key, before), await twoStepCode(key, after)]);
    const code = field(codes.body, "codes", 0, "code");
    const remainingMs = field(codes.body, "codes", 0, "remainingMs");
    check(
      "codes answers the current code of the login, its period and its time left, with no key",
      codes.status === 200 &&
        field(codes.body, "codes", 0, "id") === loginId &&
        typeof code === "string" &&
        expected.has(code) &&
        field(codes.body, "codes", 0, "period") === 30 &&
        typeof remainingMs === "number" &&
        remainingMs > 0 &&
        remainingMs <= 30_000 &&
        !hasKey(codes.text),
      summary(codes),
    );
    const revealKey = await v3Call(adaToken, VAULT_V3_ROUTES.reveal, { id: loginId, field: "twoStepKey" });
    check("no reveal answers a two-step key", revealKey.status === 400 && !hasKey(revealKey.text), summary(revealKey));
    const v2List = await v2Call(adaToken, VAULT_V2_ROUTES.list);
    const v2Save = await v2Call(adaToken, VAULT_V2_ROUTES.save, {
      kind: "login",
      id: loginId,
      website: "https://code.example.com",
      username: "ada@code.example.com",
      notes: "Changed from vault-v2",
      password: null,
    });
    const keptCodes = await v3Call(adaToken, VAULT_V3_ROUTES.codes);
    check(
      "vault-v2 on the same host lists the login without hasTwoStep, and its save keeps the key",
      v2List.status === 200 &&
        field(v2List.body, "items", 0, "id") === loginId &&
        field(v2List.body, "items", 0, "hasTwoStep") === undefined &&
        v2Save.status === 200 &&
        field(v2Save.body, "items", 0, "username") === "ada@code.example.com" &&
        field(v2Save.body, "items", 0, "hasTwoStep") === undefined &&
        field(keptCodes.body, "codes", 0, "id") === loginId,
      [summary(v2List), summary(v2Save), summary(keptCodes)],
    );
    const kept = await v3Call(adaToken, VAULT_V3_ROUTES.save, {
      ...login,
      id: loginId,
      password: null,
      twoStepKey: undefined,
    });
    const removed = await v3Call(adaToken, VAULT_V3_ROUTES.save, {
      ...login,
      id: loginId,
      password: null,
      twoStepKey: "",
    });
    const noCodes = await v3Call(adaToken, VAULT_V3_ROUTES.codes);
    check(
      "a vault-v3 save without twoStepKey keeps the key, and an empty one removes it",
      field(kept.body, "items", 0, "hasTwoStep") === true &&
        field(removed.body, "items", 0, "hasTwoStep") === false &&
        isDeepStrictEqual(noCodes.body, { codes: [] }),
      [summary(kept), summary(removed), summary(noCodes)],
    );
    const deleted = await v3Call(adaToken, VAULT_V3_ROUTES.delete, { id: loginId });
    check(
      "an admin deletes the login through vault-v3",
      isDeepStrictEqual(deleted.body, { status: "ready", items: [] }) && vault.state().items.length === 0,
      summary(deleted),
    );
  }

  {
    const v3Call = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities: [VAULT_V3_CAPABILITY] });
    const v4Call = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities: [VAULT_V4_CAPABILITY] });
    const apiKey = {
      kind: "apiKey",
      id: null,
      name: "SCOPED_E2E_KEY",
      notes: "",
      key: VAULT_API_KEY,
      agents: ["agent-a", "agent-b"],
    };
    const unsupported = await v3Call(adaToken, VAULT_V4_ROUTES.list);
    const memberSave = await v4Call(bobToken, VAULT_V4_ROUTES.save, apiKey);
    const empty = await v4Call(adaToken, VAULT_V4_ROUTES.save, { ...apiKey, agents: [] });
    check(
      "the vault-v4 routes need vault-v4 and an owner or admin, and an empty agent list is refused",
      errorIs(unsupported, 400, sourceText("error.team.vaultUnsupported")) &&
        errorIs(memberSave, 403, sourceText("error.team.adminRequired")) &&
        errorIs(empty, 400, sourceText("error.vault.agentsRequired")) &&
        vault.state().items.length === 0,
      [summary(unsupported), summary(memberSave), summary(empty)],
    );
    const saved = await v4Call(adaToken, VAULT_V4_ROUTES.save, apiKey);
    const keyId = field(saved.body, "items", 0, "id");
    check(
      "an admin saves an API key for two agents; the list carries the agents and no key",
      saved.status === 200 &&
        isDeepStrictEqual(field(saved.body, "items", 0, "agents"), ["agent-a", "agent-b"]) &&
        typeof keyId === "string" &&
        !saved.text.includes(VAULT_API_KEY),
      summary(saved),
    );
    assert.ok(typeof keyId === "string", "the vault-v4 save did not answer an item id.");
    const v3List = await v3Call(adaToken, VAULT_V3_ROUTES.list);
    const v3Save = await v3Call(adaToken, VAULT_V3_ROUTES.save, {
      kind: "apiKey",
      id: keyId,
      name: "SCOPED_E2E_KEY",
      notes: "Changed from vault-v3",
      key: null,
      agents: null,
    });
    const v4List = await v4Call(adaToken, VAULT_V4_ROUTES.list);
    check(
      "vault-v3 on the same host lists the key without agents, and its save keeps the agents",
      v3List.status === 200 &&
        field(v3List.body, "items", 0, "id") === keyId &&
        field(v3List.body, "items", 0, "agents") === undefined &&
        v3Save.status === 200 &&
        field(v3Save.body, "items", 0, "agents") === undefined &&
        field(v4List.body, "items", 0, "notes") === "Changed from vault-v3" &&
        isDeepStrictEqual(field(v4List.body, "items", 0, "agents"), ["agent-a", "agent-b"]),
      [summary(v3List), summary(v3Save), summary(v4List)],
    );
    const forAll = await v4Call(adaToken, VAULT_V4_ROUTES.save, {
      ...apiKey,
      id: keyId,
      key: null,
      agents: null,
    });
    const forOne = await v4Call(adaToken, VAULT_V4_ROUTES.save, {
      ...apiKey,
      id: keyId,
      key: null,
      agents: ["agent-b"],
    });
    const kept = await v4Call(adaToken, VAULT_V4_ROUTES.save, {
      ...apiKey,
      id: keyId,
      key: null,
      agents: undefined,
    });
    const reveal = await v4Call(adaToken, VAULT_V4_ROUTES.reveal, { id: keyId, field: "key" });
    check(
      "null gives the key to every agent, a list to those agents, and no agents keeps them; the key stays",
      field(forAll.body, "items", 0, "agents") === undefined &&
        isDeepStrictEqual(field(forOne.body, "items", 0, "agents"), ["agent-b"]) &&
        isDeepStrictEqual(field(kept.body, "items", 0, "agents"), ["agent-b"]) &&
        isDeepStrictEqual(reveal.body, { value: VAULT_API_KEY }),
      [summary(forAll), summary(forOne), summary(kept), summary(reveal)],
    );
    const deleted = await v4Call(adaToken, VAULT_V4_ROUTES.delete, { id: keyId });
    check(
      "an admin deletes the key through vault-v4",
      isDeepStrictEqual(deleted.body, { status: "ready", items: [] }) && vault.state().items.length === 0,
      summary(deleted),
    );
  }

  // The NEAR wallet is not in the merged Team API, so the near check block was removed in the 0.88 rebase.

  {
    const capabilities = [INSTANCE_TRANSFER_CAPABILITY, INSTANCE_TRANSFER_CHUNKS_CAPABILITY];
    const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
    const partsCall = (token: string, path: string, json: unknown = {}) =>
      call("POST", path, { token, json, capabilities });
    const sendPart = (
      token: string,
      uploadId: string,
      index: number,
      bytes: Uint8Array<ArrayBuffer>,
      digest?: string,
    ) =>
      call(
        "POST",
        `${INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadChunk}?${new URLSearchParams({
          uploadId,
          index: String(index),
          sha256: digest ?? sha256(bytes),
        })}`,
        { token, bytes, capabilities, headers: { "Content-Type": "application/octet-stream" } },
      );
    const readPart = async (token: string, exportId: string, index: number) => {
      const response = await fetch(`${base}${INSTANCE_TRANSFER_CHUNKS_ROUTES.exportChunk}`, {
        method: "POST",
        headers: { ...protocolHeaders({ token, capabilities }), "Content-Type": "application/json" },
        body: JSON.stringify({ exportId, index }),
      });
      const bytes = new Uint8Array(await response.arrayBuffer());
      const text = new TextDecoder().decode(bytes);
      return {
        status: response.status,
        bytes,
        body: response.headers.get("content-type")?.startsWith("application/json") ? parseJson(text) : null,
        text,
        headers: response.headers,
      };
    };
    const uploads = () => (existsSync(transferUploads) ? readdirSync(transferUploads).sort() : []);
    const manifest = {
      format: INSTANCE_TRANSFER_FORMAT,
      version: INSTANCE_TRANSFER_VERSION,
      source: { appVersion: "e2e", exportedAt: "2026-11-09T00:00:00.000Z" },
      agents: [],
      settings: { mcpServers: [], customProviders: [], customAgents: [], sidebarSections: [], routineFlows: [] },
      shared: null,
      signedIn: [],
    };
    const file = zipSync({
      [INSTANCE_TRANSFER_MANIFEST]: strToU8(JSON.stringify(manifest)),
      "padding.bin": [new Uint8Array(randomBytes(INSTANCE_TRANSFER_CHUNK_BYTES + 4096)), { level: 0 }],
    });
    const firstPart = file.slice(0, INSTANCE_TRANSFER_CHUNK_BYTES);
    const lastPart = file.slice(INSTANCE_TRANSFER_CHUNK_BYTES);
    const begin = { size: file.length, sha256: sha256(file) };

    const unsupported = await call("POST", INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin, {
      token: adaToken,
      json: begin,
      capabilities: [INSTANCE_TRANSFER_CAPABILITY],
    });
    const member = await partsCall(bobToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin, begin);
    const tooLarge = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin, {
      size: INSTANCE_TRANSFER_LIMITS.archiveBytes + 1,
      sha256: begin.sha256,
    });
    check(
      "the parts routes need instance-transfer-chunks-v1 and an owner or admin, and a file over 2 GiB is refused",
      errorIs(unsupported, 400, sourceText("error.team.instanceTransferUnsupported")) &&
        errorIs(member, 403, sourceText("error.team.adminRequired")) &&
        errorIs(tooLarge, 400, sourceText("error.import.transferTooLarge")) &&
        uploads().length === 0,
      [summary(unsupported), summary(member), summary(tooLarge)],
    );

    const started = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin, begin);
    const uploadId = field(started.body, "uploadId");
    assert.ok(typeof uploadId === "string", "the upload did not start.");
    check(
      "an admin starts an upload: the host answers the part size and no parts, and writes one private .part file",
      started.status === 200 &&
        field(started.body, "chunkBytes") === INSTANCE_TRANSFER_CHUNK_BYTES &&
        isDeepStrictEqual(field(started.body, "received"), []) &&
        isDeepStrictEqual(uploads(), [`${uploadId}.part`]) &&
        (statSync(join(transferUploads, `${uploadId}.part`)).mode & 0o777) === 0o600,
      summary(started),
    );
    const wrongDigest = await sendPart(adaToken, uploadId, 0, firstPart, "0".repeat(64));
    const otherAdmin = await sendPart(owner.sessionToken, uploadId, 0, firstPart);
    const pastEnd = await sendPart(adaToken, uploadId, 2, lastPart);
    check(
      "a part with a wrong SHA-256 or index is refused, and another admin cannot use the upload id",
      errorIs(wrongDigest, 400, sourceText("error.import.transferPartInvalid")) &&
        errorIs(pastEnd, 400, sourceText("error.import.transferPartInvalid")) &&
        errorIs(otherAdmin, 400, sourceText("error.import.transferPartsClosed")),
      [summary(wrongDigest), summary(otherAdmin), summary(pastEnd)],
    );
    const first = await sendPart(adaToken, uploadId, 0, firstPart);
    const early = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadFinish, { uploadId });
    const resumed = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin, begin);
    check(
      "the host keeps a part, refuses to finish without all parts, and the same file resumes the same upload",
      first.status === 200 &&
        field(first.body, "receivedBytes") === INSTANCE_TRANSFER_CHUNK_BYTES &&
        errorIs(early, 400, sourceText("error.import.transferPartInvalid")) &&
        field(resumed.body, "uploadId") === uploadId &&
        isDeepStrictEqual(field(resumed.body, "received"), [0]),
      [summary(first), summary(early), summary(resumed)],
    );
    const second = await sendPart(adaToken, uploadId, 1, lastPart);
    const otherFinish = await partsCall(owner.sessionToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadFinish, { uploadId });
    const finished = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadFinish, { uploadId });
    const token = field(finished.body, "token");
    check(
      "after the last part the admin finishes the upload and gets the instance-transfer-v1 preview; another admin cannot",
      field(second.body, "receivedBytes") === file.length &&
        errorIs(otherFinish, 400, sourceText("error.import.transferPartsClosed")) &&
        finished.status === 200 &&
        typeof token === "string" &&
        isDeepStrictEqual(field(finished.body, "agents"), []) &&
        !finished.text.includes("avatarUrl") &&
        uploads().length === 1 &&
        uploads()[0]?.endsWith(".zip") === true,
      [summary(second), summary(otherFinish), summary(finished)],
    );
    const otherApply = await call("POST", INSTANCE_TRANSFER_ROUTES.apply, {
      token: owner.sessionToken,
      json: { token, keys: ["agent-1"], includeSettings: false, timezone: "UTC" },
      capabilities,
    });
    const otherDiscard = await call("POST", INSTANCE_TRANSFER_ROUTES.discard, {
      token: owner.sessionToken,
      json: { token },
      capabilities,
    });
    const keptForOwner = uploads().length === 1;
    const discarded = await call("POST", INSTANCE_TRANSFER_ROUTES.discard, {
      token: adaToken,
      json: { token },
      capabilities,
    });
    check(
      "the token goes to instance-transfer-v1: another admin cannot apply or discard it, its owner discards it and the file goes",
      errorIs(otherApply, 409, sourceText("error.import.exportClosed")) &&
        otherDiscard.status === 200 &&
        keptForOwner &&
        discarded.status === 200 &&
        uploads().length === 0,
      [summary(otherApply), summary(otherDiscard), summary(discarded)],
    );

    const again = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin, begin);
    const againId = String(field(again.body, "uploadId"));
    const otherAbort = await partsCall(owner.sessionToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadAbort, {
      uploadId: againId,
    });
    const keptAfterOtherAbort = uploads().length === 1;
    const aborted = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadAbort, { uploadId: againId });
    const afterAbort = await sendPart(adaToken, againId, 0, firstPart);
    check(
      "abort ends the admin's own upload and removes its file; another admin's abort changes nothing",
      againId !== uploadId &&
        otherAbort.status === 200 &&
        keptAfterOtherAbort &&
        aborted.status === 200 &&
        uploads().length === 0 &&
        errorIs(afterAbort, 400, sourceText("error.import.transferPartsClosed")),
      [summary(again), summary(otherAbort), summary(aborted), summary(afterAbort)],
    );

    const exportInput = { agentIds: [transferAgent.id], includeFiles: true, includeSettings: false };
    const memberExport = await partsCall(bobToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.exportBegin, exportInput);
    const exported = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.exportBegin, exportInput);
    const exportId = String(field(exported.body, "exportId"));
    const exportSize = field(exported.body, "size");
    const exportParts = [await readPart(adaToken, exportId, 0), await readPart(adaToken, exportId, 1)];
    const whole = Buffer.concat(exportParts.map((part) => part.bytes));
    const otherPart = await readPart(owner.sessionToken, exportId, 0);
    const missingPart = await readPart(adaToken, exportId, 2);
    check(
      "an admin exports in parts: each part matches its SHA-256 and the whole file; another admin and a missing part are refused",
      errorIs(memberExport, 403, sourceText("error.team.adminRequired")) &&
        exported.status === 200 &&
        field(exported.body, "chunkBytes") === INSTANCE_TRANSFER_CHUNK_BYTES &&
        typeof exportSize === "number" &&
        exportParts.every((part) => part.status === 200) &&
        exportParts[0]?.bytes.length === INSTANCE_TRANSFER_CHUNK_BYTES &&
        whole.length === exportSize &&
        isDeepStrictEqual(
          field(exported.body, "chunks"),
          exportParts.map((part) => sha256(part.bytes)),
        ) &&
        field(exported.body, "sha256") === sha256(whole) &&
        Array.isArray(field(exported.body, "warnings")) &&
        exportParts[0]?.headers.get("content-type") === "application/octet-stream" &&
        unzipSync(whole)["agents/agent-transfer/workspace/random.bin"]?.length ===
          INSTANCE_TRANSFER_CHUNK_BYTES + 4096 &&
        errorIs(otherPart, 400, sourceText("error.import.transferPartsClosed")) &&
        errorIs(missingPart, 400, sourceText("error.import.transferPartInvalid")) &&
        isDeepStrictEqual(uploads(), [`${exportId}.zip`]),
      [
        summary(memberExport),
        summary(exported),
        exportParts.map((part) => ({ status: part.status, bytes: part.bytes.length })),
        summary(otherPart),
        summary(missingPart),
      ],
    );
    const done = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.exportDone, { exportId });
    const afterDone = await readPart(adaToken, exportId, 0);
    check(
      "done removes the export file, and its id is closed",
      done.status === 200 &&
        uploads().length === 0 &&
        errorIs(afterDone, 400, sourceText("error.import.transferPartsClosed")),
      [summary(done), summary(afterDone)],
    );

    const fullCopyCapabilities = [...capabilities, INSTANCE_TRANSFER_FULL_COPY_CAPABILITY];
    const fullCopyInput = {
      ...exportInput,
      includeFiles: false,
      includeHistory: false,
      includeChannelMessages: false,
      includeServerPreferences: true,
    };
    const exportedManifest = async (begin: Awaited<ReturnType<typeof call>>) => {
      const id = String(field(begin.body, "exportId"));
      const chunks = field(begin.body, "chunks");
      const parts = [];
      for (let index = 0; index < (Array.isArray(chunks) ? chunks.length : 0); index++)
        parts.push((await readPart(adaToken, id, index)).bytes);
      await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.exportDone, { exportId: id });
      const entry = unzipSync(Buffer.concat(parts))[INSTANCE_TRANSFER_MANIFEST];
      return entry ? parseJson(new TextDecoder().decode(entry)) : null;
    };
    const withoutCapability = await partsCall(adaToken, INSTANCE_TRANSFER_FULL_COPY_ROUTES.exportBegin, fullCopyInput);
    const fullCopyMember = await call("POST", INSTANCE_TRANSFER_FULL_COPY_ROUTES.exportBegin, {
      token: bobToken,
      json: fullCopyInput,
      capabilities: fullCopyCapabilities,
    });
    const { includeServerPreferences: _preferences, ...missingField } = fullCopyInput;
    const fullCopyMissing = await call("POST", INSTANCE_TRANSFER_FULL_COPY_ROUTES.exportBegin, {
      token: adaToken,
      json: missingField,
      capabilities: fullCopyCapabilities,
    });
    const fullCopy = await call("POST", INSTANCE_TRANSFER_FULL_COPY_ROUTES.exportBegin, {
      token: adaToken,
      json: fullCopyInput,
      capabilities: fullCopyCapabilities,
    });
    const fullCopyManifest = fullCopy.status === 200 ? await exportedManifest(fullCopy) : null;
    const fullCopyPreferences = field(fullCopyManifest, "serverPreferences");
    const chunksExport = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.exportBegin, fullCopyInput);
    const chunksManifest = chunksExport.status === 200 ? await exportedManifest(chunksExport) : null;
    const applyInput = {
      token: "no-such-token",
      keys: [],
      includeSettings: true,
      includeServerPreferences: true,
      timezone: "UTC",
    };
    const applyWithout = await partsCall(adaToken, INSTANCE_TRANSFER_FULL_COPY_ROUTES.apply, applyInput);
    const applyMember = await call("POST", INSTANCE_TRANSFER_FULL_COPY_ROUTES.apply, {
      token: bobToken,
      json: applyInput,
      capabilities: fullCopyCapabilities,
    });
    const applyClosed = await call("POST", INSTANCE_TRANSFER_FULL_COPY_ROUTES.apply, {
      token: adaToken,
      json: applyInput,
      capabilities: fullCopyCapabilities,
    });
    check(
      "full copy: the apply that replaces the server preferences needs instance-transfer-full-copy-v1 and an owner or admin",
      errorIs(applyWithout, 400, sourceText("error.team.instanceTransferUnsupported")) &&
        errorIs(applyMember, 403, sourceText("error.team.adminRequired")) &&
        applyClosed.status >= 400 &&
        applyClosed.status !== 403,
      [summary(applyWithout), summary(applyMember), summary(applyClosed)],
    );

    const ownerCopy = await call("POST", INSTANCE_TRANSFER_FULL_COPY_ROUTES.exportBegin, {
      token: owner.sessionToken,
      json: fullCopyInput,
      capabilities: fullCopyCapabilities,
    });
    const ownerExportId = String(field(ownerCopy.body, "exportId"));
    const ownerParts = [];
    const ownerChunks = field(ownerCopy.body, "chunks");
    for (let index = 0; index < (Array.isArray(ownerChunks) ? ownerChunks.length : 0); index++) {
      const response = await fetch(`${base}${INSTANCE_TRANSFER_CHUNKS_ROUTES.exportChunk}`, {
        method: "POST",
        headers: {
          ...protocolHeaders({ token: owner.sessionToken, capabilities }),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ exportId: ownerExportId, index }),
      });
      ownerParts.push(new Uint8Array(await response.arrayBuffer()));
    }
    await call("POST", INSTANCE_TRANSFER_CHUNKS_ROUTES.exportDone, {
      token: owner.sessionToken,
      json: { exportId: ownerExportId },
      capabilities,
    });
    const ownerEntry =
      ownerParts.length > 0 ? unzipSync(Buffer.concat(ownerParts))[INSTANCE_TRANSFER_MANIFEST] : undefined;
    const ownerManifest = ownerEntry ? parseJson(new TextDecoder().decode(ownerEntry)) : null;
    check(
      "full copy: the owner who exports from another computer gets their own notification level in the file",
      ownerCopy.status === 200 &&
        field(field(ownerManifest, "serverPreferences"), "ownerNotificationLevel") === "needs-me" &&
        uploads().length === 0,
      [summary(ownerCopy), field(ownerManifest, "serverPreferences")],
    );
    check(
      "full copy: the export start needs instance-transfer-full-copy-v1, an owner or admin and every field; an admin's file has the server preferences without the owner's notification level, and the chunks route leaves them out",
      errorIs(withoutCapability, 400, sourceText("error.team.instanceTransferUnsupported")) &&
        errorIs(fullCopyMember, 403, sourceText("error.team.adminRequired")) &&
        fullCopyMissing.status === 400 &&
        fullCopy.status === 200 &&
        field(fullCopyPreferences, "timezone") === "Europe/Warsaw" &&
        field(fullCopyPreferences, "ownerNotificationLevel") === undefined &&
        chunksExport.status === 200 &&
        chunksManifest !== null &&
        field(chunksManifest, "serverPreferences") === undefined &&
        uploads().length === 0,
      [
        summary(withoutCapability),
        summary(fullCopyMember),
        summary(fullCopyMissing),
        summary(fullCopy),
        fullCopyPreferences,
        summary(chunksExport),
      ],
    );

    const remoteFailure = async (response: Response) => {
      const text = await response.text();
      const message = String((text && field(parseJson(text), "error")) || "failed");
      return new RemoteWorkflowError({ cause: new RemoteRequestError(response.status, message) });
    };
    const hostFetch = (path: string, init: RequestInit) =>
      Effect.tryPromise({
        try: async () => {
          const response = await fetch(`${base}${path}`, {
            ...init,
            headers: { ...protocolHeaders({ token: adaToken, capabilities }), ...init.headers },
          });
          if (!response.ok) throw await remoteFailure(response);
          return response;
        },
        catch: (error) => (error instanceof RemoteWorkflowError ? error : new RemoteWorkflowError({ cause: error })),
      });
    const sentParts: number[] = [];
    let dropNextPartOne = true;
    const remote = {
      request: <T>(_serverId: string, path: string, decoder: (value: unknown) => T, init: { body?: unknown } = {}) =>
        hostFetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(init.body ?? {}),
        }).pipe(
          Effect.flatMap((response) => Effect.promise(() => response.json())),
          Effect.map((value: unknown) => decoder(value)),
        ),
      sendInstanceTransferPart: (
        _serverId: string,
        part: { uploadId: string; index: number; sha256: string },
        bytes: Uint8Array,
      ) =>
        Effect.suspend(() => {
          sentParts.push(part.index);
          if (part.index === 1 && dropNextPartOne) {
            dropNextPartOne = false;
            return Effect.fail(new RemoteWorkflowError({ cause: new Error("The connection closed.") }));
          }
          const query = new URLSearchParams({
            uploadId: part.uploadId,
            index: String(part.index),
            sha256: part.sha256,
          });
          return hostFetch(`${INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadChunk}?${query}`, {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream" },
            body: Buffer.from(bytes),
          }).pipe(Effect.asVoid);
        }),
      readInstanceTransferPart: (_serverId: string, part: { exportId: string; index: number }) =>
        hostFetch(INSTANCE_TRANSFER_CHUNKS_ROUTES.exportChunk, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(part),
        }).pipe(Effect.flatMap((response) => Effect.promise(async () => new Uint8Array(await response.arrayBuffer())))),
    };
    const localFile = join(root, "transfer-upload.zip");
    writeFileSync(localFile, file);
    const earlier = await partsCall(adaToken, INSTANCE_TRANSFER_CHUNKS_ROUTES.uploadBegin, begin);
    await sendPart(adaToken, String(field(earlier.body, "uploadId")), 0, firstPart);
    const preview = await Effect.runPromise(uploadTransferInParts(remote, "host", localFile).pipe(Effect.result));
    const previewToken = preview._tag === "Success" ? preview.success.token : null;
    const stagedFiles = uploads();
    if (previewToken)
      await call("POST", INSTANCE_TRANSFER_ROUTES.discard, {
        token: adaToken,
        json: { token: previewToken },
        capabilities,
      });
    check(
      "the desktop upload resumes: it sends only the missing part, sends it again after a lost connection, and gets the preview",
      typeof previewToken === "string" &&
        isDeepStrictEqual(sentParts, [1, 1]) &&
        stagedFiles.length === 1 &&
        uploads().length === 0,
      { preview: preview._tag === "Success" ? "preview" : String(preview.failure), sentParts, stagedFiles },
    );
    const destination = join(root, "transfer-download.zip");
    const download = await Effect.runPromise(
      downloadTransferInParts(remote, "host", exportInput, destination).pipe(Effect.result),
    );
    const downloaded = existsSync(destination) ? unzipSync(readFileSync(destination)) : {};
    check(
      "the desktop download writes the whole file, checked part by part, and the host removes its copy",
      download._tag === "Success" &&
        downloaded["agents/agent-transfer/workspace/random.bin"]?.length === INSTANCE_TRANSFER_CHUNK_BYTES + 4096 &&
        !existsSync(`${destination}.part`) &&
        uploads().length === 0,
      { download: download._tag === "Success" ? "saved" : String(download.failure), files: Object.keys(downloaded) },
    );
  }

  {
    const capabilities = ["browser-secret-handoff", BROWSER_SECRET_VAULT_CAPABILITY];
    const answer = { requestId: "auth-1", agentId: "agent-ada", secret: VAULT_PASSWORD, decision: "takeover" };
    const before = callsOf("respondToBrowserSecret").length;
    const unsupported = await call("POST", BROWSER_SECRET_VAULT_ROUTES.respond, {
      token: adaToken,
      json: answer,
      capabilities: ["browser-secret-handoff"],
    });
    const noHandoff = await call("POST", BROWSER_SECRET_VAULT_ROUTES.respond, {
      token: adaToken,
      json: answer,
      capabilities: [BROWSER_SECRET_VAULT_CAPABILITY],
    });
    check(
      "a save without either capability gets 400 and does not reach the agent",
      errorIs(unsupported, 400, sourceText("error.team.vaultUnsupported")) &&
        errorIs(noHandoff, 400, sourceText("error.team.secureAuthUnsupported")) &&
        callsOf("respondToBrowserSecret").length === before,
      [summary(unsupported), summary(noHandoff)],
    );
    const member = await call("POST", BROWSER_SECRET_VAULT_ROUTES.respond, {
      token: bobToken,
      json: answer,
      capabilities,
    });
    check(
      "a member submits the password with a save; the answer does not carry it",
      member.status === 200 &&
        !member.text.includes(VAULT_PASSWORD) &&
        callsOf("respondToBrowserSecret").length === before + 1 &&
        isDeepStrictEqual(callsOf("respondToBrowserSecret").at(-1), [
          { requestId: "auth-1", agentId: "agent-ada", decision: "submit", secret: VAULT_PASSWORD, saveToVault: true },
        ]),
      summary(member),
    );
    const saved = await call("POST", BROWSER_SECRET_VAULT_ROUTES.respond, {
      token: adaToken,
      json: answer,
      capabilities,
    });
    check(
      "an admin submits the password with a save; the answer does not carry it",
      saved.status === 200 &&
        isDeepStrictEqual(saved.body, {}) &&
        !saved.text.includes(VAULT_PASSWORD) &&
        callsOf("respondToBrowserSecret").length === before + 2 &&
        isDeepStrictEqual(callsOf("respondToBrowserSecret").at(-1), [
          { requestId: "auth-1", agentId: "agent-ada", decision: "submit", secret: VAULT_PASSWORD, saveToVault: true },
        ]),
      summary(saved),
    );
  }

  {
    const csvPassword = ["vault", "e2e", "csv", "password"].join("-");
    const importCall = (token: string, json: unknown, capabilities = [VAULT_IMPORT_CAPABILITY]) =>
      call("POST", VAULT_IMPORT_ROUTES.import, { token, json, capabilities });
    const csv = [
      "url,username,password",
      `https://mail.example.com,ada,${csvPassword}`,
      `http://router.example.com,ada,${csvPassword}`,
      `ftp://old.example.com,ada,${csvPassword}`,
    ].join("\n");
    const unsupported = await importCall(adaToken, { csv }, [VAULT_CAPABILITY]);
    const member = await importCall(bobToken, { csv });
    check(
      "a CSV import needs vault-import-v1 and an owner or admin",
      errorIs(unsupported, 400, sourceText("error.team.vaultUnsupported")) &&
        errorIs(member, 403, sourceText("error.team.adminRequired")) &&
        vault.state().items.length === 0,
      [summary(unsupported), summary(member)],
    );
    const loggedBefore = logged.length;
    const imported = await importCall(adaToken, { csv });
    const logins = vault.state().items.filter((item) => item.kind === "login");
    check(
      "an admin imports a CSV export: the HTTPS and HTTP logins are added, the FTP row skipped, and only the counts answer",
      imported.status === 200 &&
        isDeepStrictEqual(imported.body, { imported: 2, skipped: 1 }) &&
        logins.length === 2 &&
        logins.every((login) => vault.reveal({ id: login.id, field: "password" }) === csvPassword) &&
        !imported.text.includes(csvPassword) &&
        !logged.slice(loggedBefore).some((line) => line.includes(csvPassword)),
      summary(imported),
    );
    const notCsv = await importCall(adaToken, { csv: "name\nnothing" });
    check(
      "a file that is not a password export gets the Vault's own sentence",
      errorIs(notCsv, 400, sourceText("error.vault.csvInvalid")),
      summary(notCsv),
    );
  }

  {
    const capabilities = [WEBHOOK_AGENT_SECRET_CAPABILITY];
    const json = { id: "routine-hook", owner: { kind: "agent", id: "agent-ada" } };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises webhook-agent-secret-v1 to a protocol 10 peer and not to a protocol 9 peer",
      list(field(compatibility.body, "capabilities")).includes(WEBHOOK_AGENT_SECRET_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(WEBHOOK_AGENT_SECRET_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", WEBHOOK_AGENT_SECRET_ROUTES.give, { token: adaToken, json });
    const member = await call("POST", WEBHOOK_AGENT_SECRET_ROUTES.give, { token: bobToken, json, capabilities });
    check(
      "a peer without the capability gets 400 eventsUnavailable, a member gets 403, and the host gives no secret",
      errorIs(unsupported, 400, sourceText("error.backend.eventsUnavailable")) &&
        member.status === 403 &&
        callsOf("giveSecretToAgent").length === 0,
      [summary(unsupported), summary(member)],
    );
    const given = await call("POST", WEBHOOK_AGENT_SECRET_ROUTES.give, { token: adaToken, json, capabilities });
    check(
      "an admin gives the secret to the agent; the answer has only the key name",
      given.status === 200 &&
        isDeepStrictEqual(given.body, { name: "WEBHOOK_SECRET_ROUTINEHOOK" }) &&
        isDeepStrictEqual(callsOf("giveSecretToAgent"), [[json]]),
      summary(given),
    );
  }

  {
    const capabilities = [WEBHOOK_DOMAIN_CAPABILITY];
    const json = { domain: "hooks.example.com" };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises webhook-domain-v1 to a protocol 10 peer and not to a protocol 9 peer",
      list(field(compatibility.body, "capabilities")).includes(WEBHOOK_DOMAIN_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(WEBHOOK_DOMAIN_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", WEBHOOK_DOMAIN_ROUTES.update, { token: adaToken, json });
    const member = await call("POST", WEBHOOK_DOMAIN_ROUTES.update, { token: bobToken, json, capabilities });
    const memberRead = await call("POST", WEBHOOK_DOMAIN_ROUTES.settings, { token: bobToken, json: {}, capabilities });
    check(
      "a peer without the capability gets 400 eventsUnavailable, a member cannot read or change the domain",
      errorIs(unsupported, 400, sourceText("error.backend.eventsUnavailable")) &&
        member.status === 403 &&
        memberRead.status === 403 &&
        callsOf("setWebhookDomain").length === 0,
      [summary(unsupported), summary(member), summary(memberRead)],
    );
    const malformed = await call("POST", WEBHOOK_DOMAIN_ROUTES.update, {
      token: adaToken,
      json: { domain: 7 },
      capabilities,
    });
    check(
      "a domain that is not a string or null gets 400 and does not reach the host",
      malformed.status === 400 && callsOf("setWebhookDomain").length === 0,
      summary(malformed),
    );
    const saved = await call("POST", WEBHOOK_DOMAIN_ROUTES.update, { token: adaToken, json, capabilities });
    const read = await call("POST", WEBHOOK_DOMAIN_ROUTES.settings, { token: adaToken, json: {}, capabilities });
    const cleared = await call("POST", WEBHOOK_DOMAIN_ROUTES.update, {
      token: adaToken,
      json: { domain: null },
      capabilities,
    });
    check(
      "an admin sets the domain, reads it back, and clears it again",
      saved.status === 200 &&
        isDeepStrictEqual(saved.body, json) &&
        isDeepStrictEqual(read.body, json) &&
        isDeepStrictEqual(cleared.body, { domain: null }) &&
        isDeepStrictEqual(callsOf("setWebhookDomain"), [[json], [{ domain: null }]]),
      [summary(saved), summary(read), summary(cleared)],
    );
  }

  {
    const capabilities = [AGENT_HIDDEN_CAPABILITY, ROUTINE_RUN_PLACE_CAPABILITY];
    const saves = () => [...callsOf("updateRoutine"), ...callsOf("saveRoutineRecord")];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises routine-run-place-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(ROUTINE_RUN_PLACE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(ROUTINE_RUN_PLACE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", runIn: "thread" },
    });
    check(
      "the set route without the capability gets 400 routineRunPlaceUnsupported, and saves nothing",
      errorIs(unsupported, 400, sourceText("error.team.routineRunPlaceUnsupported")) && saves().length === 0,
      summary(unsupported),
    );
    const before = await call("POST", ROUTINE_RUN_PLACE_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    const adminBefore = await call("POST", ROUTINE_RUN_PLACE_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    check(
      "a member reads the places of the schedule routines that the released routes show; an admin also reads the webhook routines; nobody reads a `once` routine",
      before.status === 200 &&
        isDeepStrictEqual(before.body, { routines: [{ routineId: "routine-ada", runIn: "chat" }] }) &&
        isDeepStrictEqual(adminBefore.body, {
          routines: [
            { routineId: "routine-ada", runIn: "chat" },
            { routineId: "routine-hook", runIn: "chat" },
          ],
        }),
      [summary(before), summary(adminBefore)],
    );
    const memberHook = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-hook", runIn: "thread" },
      capabilities,
    });
    const onceSet = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-once", runIn: "thread" },
      capabilities,
    });
    check(
      "a member who changes a webhook routine, and anybody who changes a `once` routine, gets 404 routineGone, and the host saves nothing",
      errorIs(memberHook, 404, sourceText("error.backend.routineGone")) &&
        errorIs(onceSet, 404, sourceText("error.backend.routineGone")) &&
        saves().length === 0,
      [summary(memberHook), summary(onceSet)],
    );
    const schedule = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", runIn: "thread" },
      capabilities,
    });
    const webhook = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-hook", runIn: "thread" },
      capabilities,
    });
    check(
      "a member with manage access moves a schedule routine, and an admin a webhook routine, to their own threads; the host changes only the place, with no routine card in the chat",
      schedule.status === 200 &&
        isDeepStrictEqual(schedule.body, { routineId: "routine-ada", runIn: "thread" }) &&
        webhook.status === 200 &&
        isDeepStrictEqual(webhook.body, { routineId: "routine-hook", runIn: "thread" }) &&
        isDeepStrictEqual(saves(), [
          [{ agentId: "agent-ada", routineId: "routine-ada", runIn: "thread" }, { recordConversationEvent: false }],
          [
            { kind: "agent", id: "agent-ada" },
            "routine-hook",
            {
              name: "Deploy watch",
              instruction: "Check each deploy.",
              active: true,
              timezone: "Europe/Warsaw",
              runIn: "thread",
              trigger: { kind: "webhook", eventType: "deploy", filters: [], secretCiphertext: null },
            },
          ],
        ]),
      [summary(schedule), summary(webhook), saves()],
    );
    const same = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", runIn: "thread" },
      capabilities,
    });
    const after = await call("POST", ROUTINE_RUN_PLACE_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    check(
      "the place that is already saved saves nothing, and the list shows the new places",
      isDeepStrictEqual(same.body, { routineId: "routine-ada", runIn: "thread" }) &&
        saves().length === 2 &&
        isDeepStrictEqual(after.body, {
          routines: [
            { routineId: "routine-ada", runIn: "thread" },
            { routineId: "routine-hook", runIn: "thread" },
          ],
        }),
      [summary(same), summary(after)],
    );
    accessLevels = { revision: 10, everyone: { "agent-ada": "view" }, roles: [] };
    const viewerList = await call("POST", ROUTINE_RUN_PLACE_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    const viewerSet = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", runIn: "chat" },
      capabilities,
    });
    accessLevels = { revision: 11, everyone: {}, roles: [] };
    check(
      "a member who can only view the agent reads the places, gets 403 agentManageDenied on a change, and the host saves nothing",
      viewerList.status === 200 &&
        errorIs(viewerSet, 403, sourceText("error.team.agentManageDenied")) &&
        saves().length === 2,
      [summary(viewerList), summary(viewerSet)],
    );
    const gone = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-none", runIn: "chat" },
      capabilities,
    });
    const badPlace = await call("POST", ROUTINE_RUN_PLACE_ROUTES.set, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", runIn: "side" },
      capabilities,
    });
    const missing = await call("POST", ROUTINE_RUN_PLACE_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-none" },
      capabilities,
    });
    const hiddenAgent = await call("POST", ROUTINE_RUN_PLACE_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-pi" },
      capabilities,
      protocol: 6,
    });
    check(
      "a routine that the agent does not have gets 404 routineGone, a place that the codec does not know gets 400, and an unknown or hidden agent gets 404; the host saves nothing",
      errorIs(gone, 404, sourceText("error.backend.routineGone")) &&
        badPlace.status === 400 &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        saves().length === 2,
      [summary(gone), summary(badPlace), summary(missing), summary(hiddenAgent)],
    );
  }

  {
    const capabilities = [AGENT_HIDDEN_CAPABILITY, ROUTINE_PAUSE_REASONS_CAPABILITY];
    const saves = () => [...callsOf("updateRoutine"), ...callsOf("saveRoutineRecord")];
    const savesBefore = saves().length;
    const unchanged = routineRecords;
    routineRecords = routineRecords.map((routine) => ({
      ...routine,
      active: false,
      pausedByRun: { scheduledFor: `2026-11-15T0${routine.id === "routine-hook" ? 9 : 8}:00:00.000Z` },
    }));
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises routine-pause-reasons-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(ROUTINE_PAUSE_REASONS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(ROUTINE_PAUSE_REASONS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", ROUTINE_PAUSE_REASONS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
    });
    check(
      "the list route without the capability gets 400 routinePauseReasonsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.routinePauseReasonsUnsupported")),
      summary(unsupported),
    );
    const member = await call("POST", ROUTINE_PAUSE_REASONS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    const admin = await call("POST", ROUTINE_PAUSE_REASONS_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    check(
      "a member reads the run that paused each schedule routine that the released routes show; an admin also reads the webhook routines; nobody reads a `once` routine",
      member.status === 200 &&
        isDeepStrictEqual(member.body, {
          routines: [{ routineId: "routine-ada", scheduledFor: "2026-11-15T08:00:00.000Z" }],
        }) &&
        isDeepStrictEqual(admin.body, {
          routines: [
            { routineId: "routine-ada", scheduledFor: "2026-11-15T08:00:00.000Z" },
            { routineId: "routine-hook", scheduledFor: "2026-11-15T09:00:00.000Z" },
          ],
        }),
      [summary(member), summary(admin)],
    );
    accessLevels = { revision: 12, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", ROUTINE_PAUSE_REASONS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    accessLevels = { revision: 13, everyone: {}, roles: [] };
    const missing = await call("POST", ROUTINE_PAUSE_REASONS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-none" },
      capabilities,
    });
    const hiddenAgent = await call("POST", ROUTINE_PAUSE_REASONS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-pi" },
      capabilities,
      protocol: 6,
    });
    routineRecords = unchanged;
    const resumed = await call("POST", ROUTINE_PAUSE_REASONS_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    check(
      "a member who can only view the agent reads the reasons, an unknown or hidden agent gets 404, a routine with no reason is not listed, and the route saves nothing",
      isDeepStrictEqual(viewer.body, member.body) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        isDeepStrictEqual(resumed.body, { routines: [] }) &&
        saves().length === savesBefore,
      [summary(viewer), summary(missing), summary(hiddenAgent), summary(resumed)],
    );
  }

  {
    const capabilities = [AGENT_HIDDEN_CAPABILITY, ROUTINE_CHECK_SCRIPTS_CAPABILITY];
    const unchanged = routineRecords;
    routineRecords = routineRecords.map((routine) =>
      routine.id === "routine-ada" ? { ...routine, checkScript: "feed-check.sh" } : routine,
    );
    const updatesBefore = callsOf("updateRoutine").length;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V10 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises routine-check-scripts-v1 to a protocol 10 peer and not to a protocol 9 peer",
      list(field(compatibility.body, "capabilities")).includes(ROUTINE_CHECK_SCRIPTS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(ROUTINE_CHECK_SCRIPTS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-ada" },
    });
    const member = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    const memberRemove = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.remove, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
      capabilities,
    });
    check(
      "the routes without the capability get 400 routineCheckScriptsUnsupported, and a member who is not an admin gets 403 on list and remove",
      unsupported.status === 400 &&
        member.status === 403 &&
        memberRemove.status === 403 &&
        callsOf("updateRoutine").length === updatesBefore,
      [summary(unsupported), summary(member), summary(memberRemove)],
    );
    const listed = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    check(
      "an admin reads the check script of each routine that has one",
      listed.status === 200 &&
        isDeepStrictEqual(listed.body, { routines: [{ routineId: "routine-ada", checkScript: "feed-check.sh" }] }),
      summary(listed),
    );
    const removed = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.remove, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
      capabilities,
    });
    const removeCalls = callsOf("updateRoutine").slice(updatesBefore);
    const afterRemove = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    const again = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.remove, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
      capabilities,
    });
    check(
      "an admin removes the script with no chat event, the list is then empty, and a second remove saves nothing",
      removed.status === 200 &&
        isDeepStrictEqual(removed.body, { routineId: "routine-ada" }) &&
        isDeepStrictEqual(removeCalls, [
          [{ agentId: "agent-ada", routineId: "routine-ada", checkScript: null }, { recordConversationEvent: false }],
        ]) &&
        isDeepStrictEqual(afterRemove.body, { routines: [] }) &&
        again.status === 200 &&
        callsOf("updateRoutine").length === updatesBefore + 1,
      [summary(removed), summary(afterRemove), summary(again)],
    );
    const gone = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.remove, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-none" },
      capabilities,
    });
    const missing = await call("POST", ROUTINE_CHECK_SCRIPTS_ROUTES.list, {
      token: adaToken,
      json: { agentId: "agent-none" },
      capabilities,
    });
    check(
      "a routine that the agent does not have gets 404 routineGone, and an unknown agent gets 404",
      errorIs(gone, 404, sourceText("error.backend.routineGone")) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")),
      [summary(gone), summary(missing)],
    );
    routineRecords = unchanged;
  }

  {
    const capabilities = [AGENT_HIDDEN_CAPABILITY, AGENT_ACTIVE_QUEUES_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-active-queues-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(AGENT_ACTIVE_QUEUES_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(AGENT_ACTIVE_QUEUES_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, { token: bobToken, json: {} });
    const unknownKey = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
      capabilities,
    });
    check(
      "the list route without the capability gets 400 activeQueuesUnsupported, and a body with another key gets 400",
      errorIs(unsupported, 400, sourceText("error.team.activeQueuesUnsupported")) && unknownKey.status === 400,
      [summary(unsupported), summary(unknownKey)],
    );
    const all = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, { token: bobToken, json: {}, capabilities });
    const visibleIds = list(field(all.body, "queues")).map((queue) => field(queue, "agentId"));
    const firstAttachment = field(list(field(list(field(all.body, "queues"))[0], "deliveries"))[0], "attachments");
    check(
      "a member reads the open work of every agent that the member can see in one read, with no preview URL, and the welcome flag",
      all.status === 200 &&
        visibleIds.length > 0 &&
        visibleIds.includes("agent-ada") &&
        isDeepStrictEqual(field(all.body, "omitted"), []) &&
        list(firstAttachment).every((attachment) => field(attachment, "previewUrl") === null) &&
        list(field(all.body, "queues")).some(
          (queue) => field(queue, "agentId") === "agent-oc" && field(queue, "welcome") === true,
        ),
      summary(all),
    );
    const named = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, {
      token: bobToken,
      json: { agentIds: ["agent-ada", "agent-none"] },
      capabilities,
    });
    const oldClient = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, {
      token: bobToken,
      json: { agentIds: ["agent-ada", "agent-pi"] },
      capabilities,
      protocol: 6,
    });
    accessLevels = { revision: 37, everyone: { "agent-ada": "none" }, roles: [] };
    const noAccess = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, { token: bobToken, json: {}, capabilities });
    accessLevels = { revision: 38, everyone: {}, roles: [] };
    const ids = (reply: Reply) => list(field(reply.body, "queues")).map((queue) => field(queue, "agentId"));
    check(
      "named agents limit the read; an unknown agent, an agent hidden from the client and an agent without access are left out with no error",
      isDeepStrictEqual(ids(named), ["agent-ada"]) &&
        isDeepStrictEqual(ids(oldClient), ["agent-ada"]) &&
        noAccess.status === 200 &&
        !ids(noAccess).includes("agent-ada") &&
        ids(noAccess).length === visibleIds.length - 1,
      [summary(named), summary(oldClient), summary(noAccess)],
    );
    activeQueueText = "x".repeat(90_000);
    activeQueueDeliveries = 20;
    const large = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, { token: bobToken, json: {}, capabilities });
    activeQueueText = "open work";
    activeQueueDeliveries = 1;
    check(
      "an agent whose open work does not fit in one WebRTC frame is named in omitted, and the other agents stay in the answer",
      large.status === 200 &&
        isDeepStrictEqual(field(large.body, "omitted"), ["agent-ada"]) &&
        !ids(large).includes("agent-ada") &&
        ids(large).length === visibleIds.length - 1 &&
        Buffer.byteLength(large.text) <= WEBRTC_FRAME_BODY_BUDGET,
      { status: large.status, bytes: large.text.length, omitted: field(large.body, "omitted"), queues: ids(large) },
    );
    activeQueueDeliveries = AGENT_ACTIVE_QUEUE_DELIVERY_LIMIT + 1;
    const long = await call("POST", AGENT_ACTIVE_QUEUES_ROUTES.list, { token: bobToken, json: {}, capabilities });
    activeQueueDeliveries = 1;
    check(
      "an agent with more open deliveries than one answer carries is named in omitted, not cut",
      long.status === 200 &&
        isDeepStrictEqual(field(long.body, "omitted"), ["agent-ada"]) &&
        !ids(long).includes("agent-ada") &&
        ids(long).length === visibleIds.length - 1,
      { status: long.status, omitted: field(long.body, "omitted"), queues: ids(long) },
    );
  }

  {
    const resultCapabilities = [ROUTINE_RESULTS_CAPABILITY];
    const chosen = { connectionId: "slack-acme", placeId: "C0123", placeName: "general" };
    const unsupported = await call("POST", ROUTINE_RESULTS_ROUTES.options, { token: adaToken, json: {} });
    check(
      "the routine result routes without the capability get 400 routineResultsUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.routineResultsUnsupported")),
      summary(unsupported),
    );
    const memberOptions = await call("POST", ROUTINE_RESULTS_ROUTES.options, {
      token: bobToken,
      json: {},
      capabilities: resultCapabilities,
    });
    const memberSet = await call("POST", ROUTINE_RESULTS_ROUTES.setDestination, {
      token: bobToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", destination: chosen },
      capabilities: resultCapabilities,
    });
    check(
      "a member cannot read the places or set a destination",
      errorIs(memberOptions, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        callsOf("setRoutineResultDestination").length === 0,
      [summary(memberOptions), summary(memberSet)],
    );
    const options = await call("POST", ROUTINE_RESULTS_ROUTES.options, {
      token: adaToken,
      json: {},
      capabilities: resultCapabilities,
    });
    const before = await call("POST", ROUTINE_RESULTS_ROUTES.destination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
      capabilities: resultCapabilities,
    });
    check(
      "an admin reads the connections with their places, without WhatsApp for a client of routine-results-v1 alone, and no destination yet",
      options.status === 200 &&
        isDeepStrictEqual(options.body, {
          connections: routineResultOptions.filter((option) => option.platform !== "whatsapp"),
        }) &&
        before.status === 200 &&
        isDeepStrictEqual(before.body, { destination: null }),
      [summary(options), summary(before)],
    );
    const set = await call("POST", ROUTINE_RESULTS_ROUTES.setDestination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", destination: chosen },
      capabilities: resultCapabilities,
    });
    const after = await call("POST", ROUTINE_RESULTS_ROUTES.destination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
      capabilities: resultCapabilities,
    });
    const saved = { ...chosen, platform: "slack", connectionName: "Acme" };
    check(
      "an admin sets a destination, and the host adds the connection's name and platform",
      set.status === 200 &&
        isDeepStrictEqual(set.body, { destination: saved }) &&
        isDeepStrictEqual(after.body, { destination: saved }) &&
        isDeepStrictEqual(callsOf("setRoutineResultDestination").at(-1), [
          { agentId: "agent-ada", routineId: "routine-ada", destination: chosen },
        ]),
      [summary(set), summary(after)],
    );
    const gone = await call("POST", ROUTINE_RESULTS_ROUTES.destination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-none" },
      capabilities: resultCapabilities,
    });
    const cleared = await call("POST", ROUTINE_RESULTS_ROUTES.setDestination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", destination: null },
      capabilities: resultCapabilities,
    });
    check(
      "a routine that is gone gets 400 routineGone, and a null destination stops sending",
      errorIs(gone, 400, sourceText("error.backend.routineGone")) &&
        cleared.status === 200 &&
        isDeepStrictEqual(cleared.body, { destination: null }),
      [summary(gone), summary(cleared)],
    );
    const whatsAppCapabilities = [ROUTINE_RESULTS_CAPABILITY, ROUTINE_RESULTS_WHATSAPP_CAPABILITY];
    const decoded = (path: string, reply: Reply) =>
      teamSideRouteCodec(path)?.response(path, reply.status, reply.body, {});
    const wideOptions = await call("POST", ROUTINE_RESULTS_ROUTES.options, {
      token: adaToken,
      json: {},
      capabilities: whatsAppCapabilities,
    });
    const family = { connectionId: "whatsapp-ada", placeId: "120363000000000000@g.us", placeName: "Family" };
    const wideSet = await call("POST", ROUTINE_RESULTS_ROUTES.setDestination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", destination: family },
      capabilities: whatsAppCapabilities,
    });
    const wideAfter = await call("POST", ROUTINE_RESULTS_ROUTES.destination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
      capabilities: whatsAppCapabilities,
    });
    const savedFamily = { ...family, platform: "whatsapp", connectionName: "Ada's phone" };
    check(
      "a client of routine-results-whatsapp-v1 reads the WhatsApp numbers and sets a WhatsApp destination",
      wideOptions.status === 200 &&
        isDeepStrictEqual(decoded(ROUTINE_RESULTS_ROUTES.options, wideOptions), {
          connections: routineResultOptions,
        }) &&
        wideSet.status === 200 &&
        isDeepStrictEqual(decoded(ROUTINE_RESULTS_ROUTES.setDestination, wideSet), { destination: savedFamily }) &&
        wideAfter.status === 200 &&
        isDeepStrictEqual(decoded(ROUTINE_RESULTS_ROUTES.destination, wideAfter), { destination: savedFamily }),
      [summary(wideOptions), summary(wideSet), summary(wideAfter)],
    );
    const narrowAfter = await call("POST", ROUTINE_RESULTS_ROUTES.destination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada" },
      capabilities: resultCapabilities,
    });
    check(
      "a client of routine-results-v1 alone reads no destination when it is WhatsApp",
      narrowAfter.status === 200 && isDeepStrictEqual(narrowAfter.body, { destination: null }),
      summary(narrowAfter),
    );
    await call("POST", ROUTINE_RESULTS_ROUTES.setDestination, {
      token: adaToken,
      json: { agentId: "agent-ada", routineId: "routine-ada", destination: null },
      capabilities: whatsAppCapabilities,
    });
  }

  {
    const bobSender = { id: bobId, name: "Bob" };
    const queue = await call("GET", TEAM_API_ROUTES.agent.queue("agent-ada"), { token: bobToken });
    check(
      "the queue route returns the queue of the agent in the path",
      queue.status === 200 &&
        field(queue.body, "botId") === "agent-ada" &&
        field(queue.body, "deliveries", 0, "id") === "delivery-1" &&
        isDeepStrictEqual(callsOf("listQueue").at(-1), ["agent-ada"]),
      summary(queue),
    );
    const acknowledge = await call("POST", TEAM_API_ROUTES.agent.failuresAcknowledge("agent-ada"), {
      token: bobToken,
      json: { turnId: "turn-1" },
    });
    const acknowledgeEmpty = await call("POST", TEAM_API_ROUTES.agent.failuresAcknowledge("agent-ada"), {
      token: bobToken,
      json: {},
    });
    check(
      "acknowledging a failed turn gives 204, and a missing turnId gives 400",
      acknowledge.status === 204 &&
        isDeepStrictEqual(callsOf("acknowledgeFailedTurn"), [["agent-ada", "turn-1"]]) &&
        acknowledgeEmpty.status === 400,
      [summary(acknowledge), summary(acknowledgeEmpty)],
    );
    const cancel = await call("POST", TEAM_API_ROUTES.agent.queueCancel("agent-ada"), {
      token: bobToken,
      json: { deliveryId: "delivery-1" },
    });
    check(
      "cancel gives 204 and names the delivery",
      cancel.status === 204 && isDeepStrictEqual(callsOf("cancelQueuedMessage"), [["agent-ada", "delivery-1"]]),
      summary(cancel),
    );
    const steer = await call("POST", TEAM_API_ROUTES.agent.queueSteer("agent-ada"), {
      token: bobToken,
      json: { deliveryId: "delivery-1", expectedTurnId: "turn-2" },
    });
    const steerGone = await call("POST", TEAM_API_ROUTES.agent.queueSteer("agent-gone"), {
      token: bobToken,
      json: { deliveryId: "delivery-1", expectedTurnId: "turn-2" },
    });
    const steerDeferred = await call("POST", TEAM_API_ROUTES.agent.queueSteer("agent-oc"), {
      token: bobToken,
      json: { deliveryId: "delivery-1", expectedTurnId: "turn-2" },
    });
    check(
      "steer gives 204 for a listed agent, 404 for an agent that is not listed, and 409 with the reason when the provider defers steering",
      steer.status === 204 &&
        errorIs(steerGone, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(steerDeferred, 409, sourceText("error.backend.steerUnsupported")) &&
        isDeepStrictEqual(callsOf("steerQueuedMessage"), [
          [{ agentId: "agent-ada", deliveryId: "delivery-1", expectedTurnId: "turn-2" }],
          [{ agentId: "agent-oc", deliveryId: "delivery-1", expectedTurnId: "turn-2" }],
        ]),
      [summary(steer), summary(steerGone), summary(steerDeferred)],
    );
    const update = await call("POST", TEAM_API_ROUTES.agent.queueUpdate("agent-ada"), {
      token: bobToken,
      json: { deliveryId: "delivery-1", text: "changed text", keepAttachmentIds: ["kept-1"], attachmentDraftIds: [] },
    });
    check(
      "update gives 204 and sends the text with the caller as sender",
      update.status === 204 &&
        isDeepStrictEqual(callsOf("updateQueuedMessage"), [
          [
            {
              agentId: "agent-ada",
              deliveryId: "delivery-1",
              text: "changed text",
              keepAttachmentIds: ["kept-1"],
              attachmentDraftIds: [],
            },
            bobSender,
          ],
        ]),
      { status: update.status, calls: callsOf("updateQueuedMessage") },
    );
    const react = await call("POST", TEAM_API_ROUTES.agent.reactions("agent-ada"), {
      token: bobToken,
      json: { messageId: "message-1", emoji: "👍" },
    });
    const unreact = await call("POST", TEAM_API_ROUTES.agent.reactions("agent-ada"), {
      token: bobToken,
      json: { messageId: "message-1", emoji: null },
    });
    const badEmoji = await call("POST", TEAM_API_ROUTES.agent.reactions("agent-ada"), {
      token: bobToken,
      json: { messageId: "message-1", emoji: "nope" },
    });
    check(
      "a reaction gives 204 and names the caller as sender, a removal too, and an emoji that is not in the list gets 400",
      react.status === 204 &&
        unreact.status === 204 &&
        badEmoji.status === 400 &&
        isDeepStrictEqual(callsOf("setMessageReaction"), [
          [{ agentId: "agent-ada", messageId: "message-1", emoji: "👍" }, bobSender],
          [{ agentId: "agent-ada", messageId: "message-1", emoji: null }, bobSender],
        ]),
      [summary(react), summary(unreact), summary(badEmoji), callsOf("setMessageReaction")],
    );
    const updateTooLong = await call("POST", TEAM_API_ROUTES.agent.queueUpdate("agent-ada"), {
      token: bobToken,
      json: { deliveryId: "delivery-1", text: "x".repeat(INPUT_LIMITS.messageText + 1) },
    });
    check(
      "update with a text over the limit gets 400 and reaches no service",
      updateTooLong.status === 400 && callsOf("updateQueuedMessage").length === 1,
      summary(updateTooLong),
    );
    const reorder = await call("POST", TEAM_API_ROUTES.agent.queueReorder("agent-ada"), {
      token: bobToken,
      json: { deliveryIds: ["delivery-2", "delivery-1"] },
    });
    const reorderBad = await call("POST", TEAM_API_ROUTES.agent.queueReorder("agent-ada"), {
      token: bobToken,
      json: { deliveryIds: "delivery-1" },
    });
    const longQueue = Array.from({ length: 33 }, (_, index) => `delivery-${index + 1}`).toReversed();
    const reorderLong = await call("POST", TEAM_API_ROUTES.agent.queueReorder("agent-ada"), {
      token: bobToken,
      json: { deliveryIds: longQueue },
    });
    const reorderTooLong = await call("POST", TEAM_API_ROUTES.agent.queueReorder("agent-ada"), {
      token: bobToken,
      json: { deliveryIds: Array.from({ length: INPUT_LIMITS.queueReorder + 1 }, (_, index) => `delivery-${index}`) },
    });
    check(
      "reorder gives 204 with the new order, and a non-array order gets 400",
      reorder.status === 204 &&
        isDeepStrictEqual(callsOf("reorderQueue"), [
          [{ agentId: "agent-ada", deliveryIds: ["delivery-2", "delivery-1"] }],
          [{ agentId: "agent-ada", deliveryIds: longQueue }],
        ]) &&
        reorderBad.status === 400 &&
        reorderTooLong.status === 400,
      [summary(reorder), summary(reorderLong), summary(reorderBad), summary(reorderTooLong)],
    );
    const interrupt = await call("POST", TEAM_API_ROUTES.agent.interrupt("agent-ada"), {
      token: bobToken,
      json: { turnId: "turn-3" },
    });
    const interruptGone = await call("POST", TEAM_API_ROUTES.agent.interrupt("agent-gone"), {
      token: bobToken,
      json: { turnId: "turn-3" },
    });
    check(
      "interrupt gives 204 for a listed agent and 404 for an agent that is not listed",
      interrupt.status === 204 &&
        errorIs(interruptGone, 404, sourceText("error.team.agentNotFound")) &&
        isDeepStrictEqual(callsOf("interrupt"), [["agent-ada", "turn-3"]]),
      [summary(interrupt), summary(interruptGone)],
    );

    // Retry-turn routes are not in the merged Team API, so their checks were removed in the 0.88 rebase.

    const unsupported = sourceText("error.team.queueEditUnsupported");
    const begin = { action: "begin", deliveryId: "delivery-1", editId: "edit-1" };
    const noCapability = await call("POST", TEAM_API_ROUTES.agent.queueEdit("agent-ada"), {
      token: bobToken,
      json: begin,
      capabilities: [],
    });
    const oldProtocol = await call("POST", TEAM_API_ROUTES.agent.queueEdit("agent-ada"), {
      token: bobToken,
      json: begin,
      protocol: 2,
    });
    check(
      "queue edit without the capability or below protocol 3 gets 400 queueEditUnsupported",
      errorIs(noCapability, 400, unsupported) &&
        errorIs(oldProtocol, 400, unsupported) &&
        callsOf("editQueuedMessage").length === 0,
      [summary(noCapability), summary(oldProtocol)],
    );
    const edit = await call("POST", TEAM_API_ROUTES.agent.queueEdit("agent-ada"), { token: bobToken, json: begin });
    check(
      "queue edit begin gives 200 with the queue and the caller as sender",
      edit.status === 200 &&
        field(edit.body, "botId") === "agent-ada" &&
        isDeepStrictEqual(callsOf("editQueuedMessage").at(-1), ["agent-ada", begin, bobSender]),
      summary(edit),
    );
    const rejected = await call("POST", TEAM_API_ROUTES.agent.queueEdit("agent-ada"), {
      token: bobToken,
      json: { ...begin, editId: "edit-rejected" },
    });
    check(
      "a queue edit that the queue refuses gets 409 with its reason",
      rejected.status === 409 &&
        field(rejected.body, "error") === "Queue edit rejected: another editor holds this message.",
      summary(rejected),
    );
    const editCalls = callsOf("editQueuedMessage").length;
    const malformed = await call("POST", TEAM_API_ROUTES.agent.queueEdit("agent-ada"), {
      token: bobToken,
      json: { action: "replace", deliveryId: "delivery-1", editId: "edit-2" },
    });
    check(
      "a malformed queue edit on protocol 7 gets 400 and reaches no service",
      malformed.status === 400 && callsOf("editQueuedMessage").length === editCalls,
      summary(malformed),
    );
  }

  {
    const searchCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, THREAD_MESSAGE_SEARCH_CAPABILITY];
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises thread-message-search-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(THREAD_MESSAGE_SEARCH_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(THREAD_MESSAGE_SEARCH_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const searches = callsOf("searchConversationMessages").length;
    const unsupported = await call("POST", THREAD_MESSAGE_SEARCH_ROUTES.search, {
      token: bobToken,
      json: { query: "report", agentId: null, cursor: null },
    });
    const blank = await call("POST", THREAD_MESSAGE_SEARCH_ROUTES.search, {
      token: bobToken,
      capabilities: searchCapabilities,
      json: { query: "   ", agentId: null, cursor: null },
    });
    const extraField = await call("POST", THREAD_MESSAGE_SEARCH_ROUTES.search, {
      token: bobToken,
      capabilities: searchCapabilities,
      json: { query: "report", agentId: null, cursor: null, botId: "agent-ada" },
    });
    const hiddenAgent = await call("POST", THREAD_MESSAGE_SEARCH_ROUTES.search, {
      token: bobToken,
      capabilities: searchCapabilities,
      protocol: 6,
      json: { query: "report", agentId: "agent-pi", cursor: null },
    });
    check(
      "a search without the capability, with a blank query, with an unknown field, or for a hidden agent is refused and reaches no search",
      errorIs(unsupported, 400, sourceText("error.team.threadMessageSearchUnsupported")) &&
        errorIs(blank, 400, sourceText("error.team.searchQueryRequired")) &&
        extraField.status === 400 &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("searchConversationMessages").length === searches,
      [summary(unsupported), summary(blank), summary(extraField), summary(hiddenAgent)],
    );
    const all = await call("POST", THREAD_MESSAGE_SEARCH_ROUTES.search, {
      token: bobToken,
      capabilities: searchCapabilities,
      json: { query: "report", agentId: null, cursor: null, limit: 500 },
    });
    const results = list(field(all.body, "results"));
    check(
      "a member finds messages of the agents' own chats and of their side threads, and each result names its task or null",
      all.status === 200 &&
        isDeepStrictEqual(
          results.map((result) => [
            field(result, "agentId"),
            field(field(result, "message"), "id"),
            field(result, "taskId"),
          ]),
          [
            ["agent-ada", "hit-chat", null],
            ["agent-ada", "hit-thread", "task-1"],
            ["agent-pi", "hit-pi", null],
          ],
        ) &&
        isDeepStrictEqual(callsOf("searchConversationMessages").at(-1), ["report", undefined, undefined, 100, true]),
      [summary(all), callsOf("searchConversationMessages").at(-1)],
    );
    const oneAgent = await call("POST", THREAD_MESSAGE_SEARCH_ROUTES.search, {
      token: bobToken,
      capabilities: searchCapabilities,
      json: { query: "report", agentId: "agent-ada", cursor: "c-1", limit: 10 },
    });
    check(
      "a search of one agent passes the agent, the cursor and the limit to the search, with side threads",
      oneAgent.status === 200 &&
        list(field(oneAgent.body, "results")).length === 2 &&
        isDeepStrictEqual(callsOf("searchConversationMessages").at(-1), ["report", "agent-ada", "c-1", 10, true]),
      [summary(oneAgent), callsOf("searchConversationMessages").at(-1)],
    );
    const olderPeer = await call("POST", THREAD_MESSAGE_SEARCH_ROUTES.search, {
      token: bobToken,
      capabilities: searchCapabilities,
      protocol: 6,
      json: { query: "report", agentId: null, cursor: null },
    });
    check(
      "a client that cannot see an agent gets no result of that agent",
      olderPeer.status === 200 &&
        list(field(olderPeer.body, "results")).every((result) => field(result, "agentId") !== "agent-pi") &&
        list(field(olderPeer.body, "results")).length === 2,
      summary(olderPeer),
    );
    const released = await call("GET", `${TEAM_API_ROUTES.messages.search}?q=report`, { token: bobToken });
    check(
      "the released search route still searches the agents' own chats only, without a task",
      released.status === 200 &&
        isDeepStrictEqual(
          list(field(released.body, "results")).map((result) => field(field(result, "message"), "id")),
          ["hit-chat", "hit-pi"],
        ) &&
        list(field(released.body, "results")).every((result) => field(result, "taskId") === undefined) &&
        isDeepStrictEqual(callsOf("searchConversationMessages").at(-1), ["report", undefined, undefined, 50, false]),
      [summary(released), callsOf("searchConversationMessages").at(-1)],
    );
    // The merged search is synchronous with no deadline or queue, so the slow and busy
    // 503 checks were removed in the 0.88 rebase.
  }

  {
    const sideCapabilities = [AGENT_HIDDEN_CAPABILITY, TEAM_QUEUE_EDIT_CAPABILITY, SIDE_QUESTION_CAPABILITY];
    const callsBefore = calls.length;
    const unsupported = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      json: { agentId: "agent-ada", question: "What file was that?", earlier: [] },
    });
    check(
      "a side question without side-question-v1 gets 400 sideQuestionUnsupported and reaches no agent",
      errorIs(unsupported, 400, sourceText("error.team.sideQuestionUnsupported")) &&
        callsOf("askSideQuestion").length === 0,
      summary(unsupported),
    );
    const empty = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      capabilities: sideCapabilities,
      json: { agentId: "agent-ada", question: "   ", earlier: [] },
    });
    const malformed = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      capabilities: sideCapabilities,
      json: { agentId: "agent-ada", question: "Why?", earlier: "none" },
    });
    check(
      "an empty or malformed side question gets 400 and reaches no agent",
      empty.status === 400 && malformed.status === 400 && callsOf("askSideQuestion").length === 0,
      [summary(empty), summary(malformed)],
    );
    const hiddenAgent = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      capabilities: sideCapabilities,
      protocol: 6,
      json: { agentId: "agent-pi", question: "Hello?", earlier: [] },
    });
    const missingAgent = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      capabilities: sideCapabilities,
      json: { agentId: "agent-gone", question: "Hello?", earlier: [] },
    });
    check(
      "a side question to an agent hidden from the client or not on the host gets 404",
      errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missingAgent, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("askSideQuestion").length === 0,
      [summary(hiddenAgent), summary(missingAgent)],
    );
    const earlier = [{ question: "Which flag?", answer: "The --force flag." }];
    const [first, second] = await Promise.all([
      call("POST", SIDE_QUESTION_ROUTES.ask, {
        token: bobToken,
        capabilities: sideCapabilities,
        json: { agentId: "agent-ada", question: "What does it do?", earlier },
      }),
      call("POST", SIDE_QUESTION_ROUTES.ask, {
        token: adaToken,
        capabilities: sideCapabilities,
        json: { agentId: "agent-ada", question: "Which file?", earlier: [] },
      }),
    ]);
    const asked = callsOf("askSideQuestion");
    check(
      "a member and an admin each get the answer, and the host gets the earlier turns",
      first.status === 200 &&
        field(first.body, "answer") === "Answer to What does it do?" &&
        second.status === 200 &&
        field(second.body, "answer") === "Answer to Which file?" &&
        asked.some((args) =>
          isDeepStrictEqual(args, [{ agentId: "agent-ada", question: "What does it do?", earlier }]),
        ),
      [summary(first), summary(second)],
    );
    const inThread = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      capabilities: [...sideCapabilities, SIDE_QUESTION_THREADS_CAPABILITY],
      json: { agentId: "agent-ada", question: "What did this thread change?", earlier: [], taskId: "task-1" },
    });
    const badThread = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      capabilities: [...sideCapabilities, SIDE_QUESTION_THREADS_CAPABILITY],
      json: { agentId: "agent-ada", question: "Which thread?", earlier: [], taskId: "" },
    });
    check(
      "a side question in a side thread gives the host the thread's task id, and an empty task id gets 400",
      inThread.status === 200 &&
        callsOf("askSideQuestion").some((args) =>
          isDeepStrictEqual(args, [
            { agentId: "agent-ada", question: "What did this thread change?", earlier: [], taskId: "task-1" },
          ]),
        ) &&
        badThread.status === 400 &&
        callsOf("askSideQuestion").every((args) => !JSON.stringify(args).includes("Which thread?")),
      [summary(inThread), summary(badThread)],
    );
    const busy = await call("POST", SIDE_QUESTION_ROUTES.ask, {
      token: bobToken,
      capabilities: sideCapabilities,
      json: { agentId: "agent-ada", question: "busy?", earlier: [] },
    });
    check(
      "a failed side question gets 409 with the sentence for the member",
      errorIs(busy, 409, sourceText("error.agent.sideQuestionBusy")),
      summary(busy),
    );
    check(
      "side questions do not reach the chat, the queue or a turn",
      calls.slice(callsBefore).every((entry) => entry.method === "askSideQuestion"),
      calls.slice(callsBefore).map((entry) => entry.method),
    );
  }

  {
    const capabilities = [LIVE_VOICE_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const starts = () => callsOf("startLiveVoice").length;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises live-voice-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(LIVE_VOICE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(LIVE_VOICE_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );
    const start = { agentId: "agent-ada", sdp: "offer-1", voice: "maple" };
    const unsupported = await call("POST", LIVE_VOICE_ROUTES.start, { token: bobToken, json: start });
    check(
      "a start without live-voice-v1 gets 400 liveVoiceUnsupported and starts no voice",
      errorIs(unsupported, 400, sourceText("error.team.liveVoiceUnsupported")) && starts() === 0,
      summary(unsupported),
    );
    const unknownVoice = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { ...start, voice: "alloy" },
    });
    const hiddenAgent = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { ...start, agentId: "agent-pi" },
    });
    const missingAgent = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { ...start, agentId: "agent-gone" },
    });
    accessLevels = { revision: 12, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", LIVE_VOICE_ROUTES.start, { token: bobToken, ...v9, json: start });
    accessLevels = { revision: 13, everyone: {}, roles: [] };
    const noEvents = await call("POST", LIVE_VOICE_ROUTES.start, { token: bobToken, ...v9, json: start });
    check(
      "a voice outside the contract, a hidden or missing agent, a member who can only view, or a session with no event connection starts no voice",
      unknownVoice.status === 400 &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missingAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewer, 403, sourceText("error.team.agentViewOnly")) &&
        errorIs(noEvents, 409, sourceText("error.voice.live.disconnected")) &&
        starts() === 0,
      [summary(unknownVoice), summary(hiddenAgent), summary(missingAgent), summary(viewer), summary(noEvents)],
    );

    const openVoiceSocket = async (token: string) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const events: LiveVoiceEvent[] = [];
      const waiters = new Set<() => void>();
      let declared = false;
      socket.addEventListener("message", (message) => {
        const value = JSON.parse(String(message.data));
        if (isDynamicRecord(value) && value.type === "chat-colors-changed") declared = true;
        const event = liveVoiceEvent(value);
        if (event) events.push(event);
        for (const wake of waiters) wake();
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      const until = (ready: () => boolean) =>
        new Promise<boolean>((resolveReady) => {
          if (ready()) return resolveReady(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveReady(false);
          }, 5_000);
          const wake = () => {
            if (!ready()) return;
            clearTimeout(timer);
            waiters.delete(wake);
            resolveReady(true);
          };
          waiters.add(wake);
        });
      socket.send(
        JSON.stringify({
          type: "agent-event-scope",
          includeConversations: false,
          capabilities: [CHAT_COLORS_CAPABILITY, LIVE_VOICE_CAPABILITY],
        }),
      );
      const ready = await until(() => declared);
      return { socket, events, ready, until };
    };
    const bobSocket = await openVoiceSocket(bobToken);
    const adaSocket = await openVoiceSocket(adaToken);
    const started = await call("POST", LIVE_VOICE_ROUTES.start, { token: bobToken, ...v9, json: start });
    check(
      "a member who can chat starts live voice and gets the answer, with the member as owner and sender",
      bobSocket.ready &&
        adaSocket.ready &&
        started.status === 200 &&
        isDeepStrictEqual(started.body, { sessionId: "voice-1", sdp: "answer to offer-1" }) &&
        isDeepStrictEqual(callsOf("startLiveVoice"), [
          [{ agentId: "agent-ada", sdp: "offer-1" }, "maple", bobId, bobId],
        ]),
      [summary(started), callsOf("startLiveVoice")],
    );
    const emitVoice = (event: VoiceLiveEvent, memberId: string | null) => {
      for (const listener of liveVoiceListeners) listener(event, memberId);
    };
    emitVoice({ type: "transcript", sessionId: "voice-1", role: "user", text: "Hello Ada", final: true }, bobId);
    emitVoice({ type: "transcript", sessionId: "voice-local", role: "user", text: "Mine", final: true }, null);
    emitVoice({ type: "ended", sessionId: "voice-1", error: null }, bobId);
    const bobHeard = await bobSocket.until(() => bobSocket.events.some((event) => event.kind === "ended"));
    emitVoice({ type: "ended", sessionId: "voice-ada", error: null }, adaId);
    const adaHeard = await adaSocket.until(() => adaSocket.events.length > 0);
    check(
      "the transcript and the end go only to the member who started the voice, and a session of the host computer goes to no member",
      bobHeard &&
        isDeepStrictEqual(bobSocket.events, [
          {
            type: "live-voice",
            kind: "transcript",
            sessionId: "voice-1",
            role: "user",
            text: "Hello Ada",
            final: true,
          },
          { type: "live-voice", kind: "ended", sessionId: "voice-1", error: null },
        ]) &&
        adaHeard &&
        isDeepStrictEqual(adaSocket.events, [
          { type: "live-voice", kind: "ended", sessionId: "voice-ada", error: null },
        ]),
      [bobSocket.events, adaSocket.events],
    );
    const stopped = await call("POST", LIVE_VOICE_ROUTES.stop, {
      token: bobToken,
      ...v9,
      json: { sessionId: "voice-1" },
    });
    check(
      "a member stops a voice as its owner only",
      stopped.status === 200 &&
        isDeepStrictEqual(stopped.body, {}) &&
        isDeepStrictEqual(callsOf("stopLiveVoice"), [["voice-1", bobId]]),
      [summary(stopped), callsOf("stopLiveVoice")],
    );
    const noSignIn = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", sdp: "offer-without-sign-in" },
    });
    check(
      "a host without a Codex sign-in answers 409 with the sentence for the member, and no voice means OpenAI chooses",
      errorIs(noSignIn, 409, sourceText("error.voice.live.signIn")) &&
        isDeepStrictEqual(callsOf("startLiveVoice").at(-1), [
          { agentId: "agent-ada", sdp: "offer-without-sign-in" },
          null,
          bobId,
          bobId,
        ]),
      [summary(noSignIn), callsOf("startLiveVoice").at(-1)],
    );
    const codexFailed = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", sdp: "offer-codex-failed" },
    });
    check(
      "a host whose Codex cannot start the voice answers 409 with the reason and the next step for the member",
      errorIs(codexFailed, 409, "Live voice could not start: realtime session failed."),
      summary(codexFailed),
    );
    const codexNotReady = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", sdp: "offer-codex-not-ready" },
    });
    check(
      "a host whose ChatGPT is not ready answers 409 with that sentence, not a 500 that hides it",
      errorIs(codexNotReady, 409, sourceText("error.provider.cliNotReady", { provider: "ChatGPT" })),
      summary(codexNotReady),
    );
    const crashed = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", sdp: "offer-crashed" },
    });
    check(
      "an unexpected live voice start failure stays a 500 and does not send the raw error to the member",
      errorIs(crashed, 500, sourceText("error.team.requestFailed")),
      summary(crashed),
    );
    const revoked = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", sdp: "offer-revoked" },
    });
    accessLevels = { revision: 14, everyone: { "agent-ada": "view" }, roles: [] };
    for (const listener of accessListeners) listener(store.getIdentity()?.serverId ?? "", accessLevels);
    const stopsAfterRevoke = callsOf("stopLiveVoice").slice(1);
    accessLevels = { revision: 15, everyone: {}, roles: [] };
    for (const listener of accessListeners) listener(store.getIdentity()?.serverId ?? "", accessLevels);
    check(
      "a member who loses chat access to the agent loses the voice, and the host stops it only once",
      revoked.status === 200 &&
        field(revoked.body, "sessionId") === "voice-2" &&
        isDeepStrictEqual(stopsAfterRevoke, [["voice-2", bobId]]) &&
        callsOf("stopLiveVoice").length === 2,
      [summary(revoked), callsOf("stopLiveVoice")],
    );
    const second = await call("POST", LIVE_VOICE_ROUTES.start, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", sdp: "offer-2" },
    });
    const closedStop = new Promise<boolean>((resolveStop) => {
      const timer = setTimeout(() => resolveStop(false), 5_000);
      liveVoiceStopped = () => {
        clearTimeout(timer);
        resolveStop(true);
      };
    });
    bobSocket.socket.close();
    const stoppedOnClose = await closedStop;
    liveVoiceStopped = null;
    adaSocket.socket.close();
    check(
      "the host stops a member's voice when the last event connection of its logical session closes",
      second.status === 200 &&
        field(second.body, "sessionId") === "voice-3" &&
        stoppedOnClose &&
        isDeepStrictEqual(callsOf("stopLiveVoice").at(-1), ["voice-3", bobId]),
      [summary(second), callsOf("stopLiveVoice")],
    );
  }

  {
    const capabilities = [GEMINI_LIVE_VOICE_CAPABILITY];
    const v10 = { capabilities, protocol: TEAM_PROTOCOL_V10 };
    const route = GEMINI_LIVE_VOICE_ROUTES;
    const disconnected = sourceText("error.voice.live.disconnected");
    const unsupported = await call("POST", route.status, {
      token: bobToken,
      json: {},
      capabilities: [],
      protocol: TEAM_PROTOCOL_V10,
    });
    const noKey = await call("POST", route.status, { token: bobToken, json: {}, ...v10 });
    const memberKey = await call("POST", route.key, { token: bobToken, json: { key: "member-key" }, ...v10 });
    check(
      "a client without gemini-live-voice-v1 gets 400, a member reads that the server has no Gemini key, and only an admin can set one",
      errorIs(unsupported, 400, sourceText("error.team.geminiLiveVoiceUnsupported")) &&
        noKey.status === 200 &&
        isDeepStrictEqual(noKey.body, { available: false }) &&
        errorIs(memberKey, 403, sourceText("error.team.adminRequired")) &&
        callsOf("setGeminiLiveKey").length === 0,
      [summary(unsupported), summary(noKey), summary(memberKey)],
    );

    const openGeminiSocket = async (token: string) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const events: GeminiLiveVoiceEvent[] = [];
      const waiters = new Set<() => void>();
      let declared = false;
      socket.addEventListener("message", (message) => {
        const value = JSON.parse(String(message.data));
        if (isDynamicRecord(value) && value.type === "chat-colors-changed") declared = true;
        const event = geminiLiveVoiceEvent(value);
        if (event) events.push(event);
        for (const wake of waiters) wake();
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      const until = (ready: () => boolean) =>
        new Promise<boolean>((resolveReady) => {
          if (ready()) return resolveReady(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveReady(false);
          }, 5_000);
          const wake = () => {
            if (!ready()) return;
            clearTimeout(timer);
            waiters.delete(wake);
            resolveReady(true);
          };
          waiters.add(wake);
        });
      socket.send(
        JSON.stringify({
          type: "agent-event-scope",
          includeConversations: false,
          capabilities: [CHAT_COLORS_CAPABILITY, GEMINI_LIVE_VOICE_CAPABILITY],
        }),
      );
      const ready = await until(() => declared);
      return { socket, events, ready, until };
    };
    const start = { agentId: "agent-ada" };
    const noEvents = await call("POST", route.start, { token: bobToken, ...v10, json: start });
    const bobSocket = await openGeminiSocket(bobToken);
    const keyless = await call("POST", route.start, { token: bobToken, ...v10, json: start });
    check(
      "a start with no event connection gets 409, a server with no Gemini key answers 409 with the next step, and Google gets no request",
      bobSocket.ready &&
        errorIs(noEvents, 409, disconnected) &&
        errorIs(keyless, 409, sourceText("error.voice.geminiLive.serverKeyRequired")) &&
        geminiTokenRequests.length === 0,
      [summary(noEvents), summary(keyless)],
    );
    const savedKey = await call("POST", route.key, { token: adaToken, json: { key: "  gemini-test-key  " }, ...v10 });
    const withKey = await call("POST", route.status, { token: bobToken, json: {}, ...v10 });
    const blankKey = await call("POST", route.key, { token: adaToken, json: { key: "   " }, ...v10 });
    check(
      "a key of only spaces gets 400 and does not remove the saved key",
      blankKey.status === 400 && geminiKey === "gemini-test-key",
      summary(blankKey),
    );
    check(
      "an admin saves the Gemini key without its spaces, and members then read that the server has one",
      savedKey.status === 200 &&
        isDeepStrictEqual(savedKey.body, { available: true }) &&
        geminiKey === "gemini-test-key" &&
        isDeepStrictEqual(withKey.body, { available: true }),
      [summary(savedKey), summary(withKey)],
    );
    const hiddenAgent = await call("POST", route.start, {
      token: bobToken,
      ...v10,
      json: { agentId: "agent-gone" },
    });
    accessLevels = { revision: 16, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", route.start, { token: bobToken, ...v10, json: start });
    accessLevels = { revision: 17, everyone: {}, roles: [] };
    check(
      "a missing agent or a member who can only view gets no Google token",
      errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewer, 403, sourceText("error.team.agentViewOnly")) &&
        geminiTokenRequests.length === 0,
      [summary(hiddenAgent), summary(viewer)],
    );
    const started = await call("POST", route.start, { token: bobToken, ...v10, json: start });
    const tokenRequest = geminiTokenRequests.at(-1);
    const lockedSetup = field(tokenRequest?.body, "bidiGenerateContentSetup");
    const clientSetup: Json = JSON.parse(String(field(started.body, "setup") ?? "null"));
    const functions = list(field(lockedSetup, "tools", 0, "functionDeclarations"));
    check(
      "a member who can chat gets a one-use Google token with the model, prompt and ask_agent tool locked, and the key stays on the host",
      started.status === 200 &&
        field(started.body, "token") === "auth_tokens/token-1" &&
        tokenRequest?.path === "/v1beta/auth_tokens" &&
        tokenRequest.key === "gemini-test-key" &&
        field(tokenRequest.body, "uses") === 1 &&
        field(lockedSetup, "model") === "models/gemini-4-live" &&
        functions.length === 1 &&
        field(functions[0], "name") === "ask_agent" &&
        String(field(lockedSetup, "systemInstruction", "parts", 0, "text")).includes('BINDER agent "Ada"') &&
        isDeepStrictEqual(clientSetup, { setup: lockedSetup }) &&
        !JSON.stringify(started.body).includes("gemini-test-key"),
      [summary(started), tokenRequest?.path, field(tokenRequest?.body, "uses")],
    );
    const sessionId = String(field(started.body, "sessionId"));
    const heard = [
      { role: "user", text: "  What is on my list?  " },
      { role: "assistant", text: "Let me ask." },
    ];
    const asked = await call("POST", route.ask, {
      token: bobToken,
      ...v10,
      json: { sessionId, callId: "call-1", request: "What is on my list?", heard },
    });
    check(
      "an ask sends the member's request to the agent as the member, with the lines heard since the last request",
      asked.status === 200 &&
        isDeepStrictEqual(geminiSends, [
          {
            agentId: "agent-ada",
            relayed: {
              shown: "What is on my list?",
              request: "What is on my list?",
              heard: [
                { role: "user", text: "What is on my list?" },
                { role: "assistant", text: "Let me ask." },
              ],
            },
            senderId: bobId,
          },
        ]),
      [summary(asked), geminiSends],
    );
    const repeated = await call("POST", route.ask, {
      token: bobToken,
      ...v10,
      json: { sessionId, callId: "call-1b", request: "what is on my list", heard: [] },
    });
    const foreign = await call("POST", route.ask, {
      token: adaToken,
      ...v10,
      json: { sessionId, callId: "call-2", request: "Read my mail", heard: [] },
    });
    check(
      "the same request again while the first waits sends nothing new, and another member cannot ask on this voice",
      repeated.status === 200 && errorIs(foreign, 409, disconnected) && geminiSends.length === 1,
      [summary(repeated), summary(foreign), geminiSends.length],
    );
    geminiReplies.set("gemini-delivery-1", { success: true, text: "Milk and secret-in-answer." });
    geminiVoice.observe({ type: "queue-changed", snapshot: queueSnapshot("agent-ada") });
    const answered = await bobSocket.until(
      () => bobSocket.events.filter((event) => event.kind === "answer").length >= 2,
    );
    check(
      "when the agent answers, both waiting calls get the redacted answer, only on the member's event connection",
      answered &&
        isDeepStrictEqual(
          bobSocket.events.filter((event) => event.kind === "answer"),
          ["call-1", "call-1b"].map((callId) => ({
            type: GEMINI_LIVE_VOICE_EVENT,
            kind: "answer",
            sessionId,
            callId,
            success: true,
            text: "Milk and REDACTED.",
          })),
        ),
      bobSocket.events,
    );
    const stopped = await call("POST", route.stop, { token: bobToken, ...v10, json: { sessionId } });
    const afterStop = await call("POST", route.ask, {
      token: bobToken,
      ...v10,
      json: { sessionId, callId: "call-3", request: "Anything new?", heard: [] },
    });
    const ended = await bobSocket.until(() => bobSocket.events.some((event) => event.kind === "ended"));
    check(
      "a member stops the voice, gets its end, and the host takes no more requests for it",
      stopped.status === 200 &&
        isDeepStrictEqual(callsOf("stopGeminiLive").at(-1), [sessionId, bobId]) &&
        ended &&
        errorIs(afterStop, 409, disconnected) &&
        geminiSends.length === 1,
      [summary(stopped), summary(afterStop), bobSocket.events],
    );
    {
      const raceStart = await call("POST", route.start, { token: bobToken, ...v10, json: start });
      const raceSessionId = String(field(raceStart.body, "sessionId"));
      const gate: { open?: () => void } = {};
      geminiSendGate = new Promise<void>((resolveGate) => {
        gate.open = resolveGate;
      });
      const sendsBefore = geminiSends.length;
      const startedBefore = geminiSendsStarted;
      const twin = (callId: string) =>
        call("POST", route.ask, {
          token: bobToken,
          ...v10,
          json: { sessionId: raceSessionId, callId, request: "Book a table for two", heard: [] },
        });
      const firstAsk = twin("call-4");
      const secondAsk = twin("call-5");
      const answeredFirst = await Promise.race([firstAsk, secondAsk]);
      gate.open?.();
      geminiSendGate = null;
      const [one, two] = await Promise.all([firstAsk, secondAsk]);
      geminiReplies.set(`gemini-delivery-${sendsBefore + 1}`, { success: true, text: "Booked." });
      geminiVoice.observe({ type: "queue-changed", snapshot: queueSnapshot("agent-ada") });
      const bothAnswered = await bobSocket.until(
        () => bobSocket.events.filter((event) => event.kind === "answer" && event.text === "Booked.").length >= 2,
      );
      check(
        "two calls with the same request at the same time send it to the agent once, and both get the answer",
        raceStart.status === 200 &&
          answeredFirst.status === 200 &&
          one.status === 200 &&
          two.status === 200 &&
          geminiSendsStarted === startedBefore + 1 &&
          geminiSends.length === sendsBefore + 1 &&
          bothAnswered,
        [summary(raceStart), geminiSendsStarted - startedBefore, geminiSends.length - sendsBefore],
      );
      await call("POST", route.stop, { token: bobToken, ...v10, json: { sessionId: raceSessionId } });
    }
    await call("POST", route.key, { token: adaToken, json: { key: "rejected-key" }, ...v10 });
    const rejected = await call("POST", route.start, { token: bobToken, ...v10, json: start });
    check(
      "a server key that Google refuses answers 409 with the sentence that sends the member to the server owner or admin",
      errorIs(rejected, 409, sourceText("error.voice.geminiLive.serverKeyRejected")),
      summary(rejected),
    );
    await call("POST", route.key, { token: adaToken, json: { key: "gemini-test-key" }, ...v10 });
    const second = await call("POST", route.start, { token: bobToken, ...v10, json: start });
    const foreignStop = await call("POST", route.stop, {
      token: adaToken,
      ...v10,
      json: { sessionId: String(field(second.body, "sessionId")) },
    });
    const closedStop = new Promise<boolean>((resolveStop) => {
      const timer = setTimeout(() => resolveStop(false), 5_000);
      geminiStopped = () => {
        clearTimeout(timer);
        resolveStop(true);
      };
    });
    bobSocket.socket.close();
    const stoppedOnClose = await closedStop;
    geminiStopped = null;
    const removed = await call("POST", route.key, { token: adaToken, json: { key: null }, ...v10 });
    check(
      "a stop from another member leaves the voice running, the host stops it when the member's last event connection closes, and an admin removes the key",
      second.status === 200 &&
        foreignStop.status === 200 &&
        stoppedOnClose &&
        isDeepStrictEqual(callsOf("stopGeminiLive").at(-1), [String(field(second.body, "sessionId")), bobId]) &&
        isDeepStrictEqual(removed.body, { available: false }) &&
        geminiKey === null,
      [summary(second), summary(removed), callsOf("stopGeminiLive")],
    );
    geminiApi.close();
  }

  {
    const nameRequired = sourceText("error.team.attachmentNameRequired");
    const prepareCalls = () => callsOf("prepareImportedAttachments").length;
    const bytes = new TextEncoder().encode("hello attachment");
    const badNames = [
      await call("POST", TEAM_API_ROUTES.attachments, { token: bobToken, bytes }),
      await call("POST", `${TEAM_API_ROUTES.attachments}?name=${encodeURIComponent("../escape.txt")}`, {
        token: bobToken,
        bytes,
      }),
      await call("POST", `${TEAM_API_ROUTES.attachments}?name=${"n".repeat(INPUT_LIMITS.attachmentName + 1)}`, {
        token: bobToken,
        bytes,
      }),
    ];
    const longMime = await call(
      "POST",
      `${TEAM_API_ROUTES.attachments}?name=notes.txt&mime=${"m".repeat(INPUT_LIMITS.mimeType + 1)}`,
      { token: bobToken, bytes },
    );
    const noToken = await call("POST", `${TEAM_API_ROUTES.attachments}?name=notes.txt`, { bytes });
    check(
      "an upload with no name, a path in the name, a long name or a long MIME type gets 400, and one with no token 401",
      badNames.every((reply) => errorIs(reply, 400, nameRequired)) &&
        errorIs(longMime, 400, "The attachment MIME type is too long.") &&
        noToken.status === 401 &&
        prepareCalls() === 0,
      [...badNames, longMime, noToken].map(summary),
    );
    const oversized = await rawCall(
      `${TEAM_API_ROUTES.attachments}?name=big.bin`,
      bobToken,
      ATTACHMENT_LIMITS.fileBytes + 1,
      null,
    );
    check(
      "an upload that declares more than 100 MB gets 413 before its body is read",
      oversized.status === 413 &&
        field(oversized.body, "error") === "Attachment exceeds the 100 MB limit." &&
        prepareCalls() === 0,
      oversized,
    );
    const upload = await call("POST", `${TEAM_API_ROUTES.attachments}?name=notes.txt&mime=text%2Fplain`, {
      token: bobToken,
      bytes,
    });
    const preparedData = uploads[0];
    check(
      "an upload gives 201 with the draft, and the service gets the exact bytes",
      upload.status === 201 &&
        field(upload.body, "id") === "draft-1" &&
        field(upload.body, "size") === bytes.length &&
        preparedData?.name === "notes.txt" &&
        preparedData.mimeType === "text/plain" &&
        Buffer.from(bytes).equals(preparedData.bytes),
      summary(upload),
    );
    const download = await call("GET", TEAM_API_ROUTES.attachment("att-1"), { token: bobToken });
    check(
      "an attachment download gives the bytes, the MIME type and an encoded file name",
      download.status === 200 &&
        download.text === attachmentBytes &&
        download.headers.get("content-type") === "text/plain" &&
        download.headers.get("content-disposition") === "attachment; filename*=UTF-8''report%20one.txt",
      { status: download.status, headers: Object.fromEntries(download.headers) },
    );
    const ranged = await call("GET", attachmentRangePath("att-1", { start: 11, length: 5 }), { token: bobToken });
    check(
      "an attachment range gives only the bytes of that range",
      ranged.status === 200 &&
        ranged.text === attachmentBytes.slice(11, 16) &&
        ranged.headers.get("content-length") === "5" &&
        ranged.headers.get("content-type") === "text/plain",
      { status: ranged.status, text: ranged.text, headers: Object.fromEntries(ranged.headers) },
    );
    const tail = await call("GET", attachmentRangePath("att-1", { start: attachmentBytes.length - 3, length: 100 }), {
      token: bobToken,
    });
    check(
      "an attachment range past the end gives the bytes up to the end",
      tail.status === 200 && tail.text === attachmentBytes.slice(-3),
      { status: tail.status, text: tail.text },
    );
    const badRanges = await Promise.all(
      [
        "offset=0&length=0",
        `offset=0&length=${ATTACHMENT_RANGE_MAX_BYTES + 1}`,
        "offset=-1&length=5",
        "offset=1.5&length=5",
        "offset=3",
      ].map((query) => call("GET", `${TEAM_API_ROUTES.attachment("att-1")}?${query}`, { token: bobToken })),
    );
    check(
      "an invalid attachment range gets 400",
      badRanges.every((response) => response.status === 400),
      badRanges.map((response) => response.status),
    );
    const missing = await call("GET", TEAM_API_ROUTES.attachment("att-missing"), { token: bobToken });
    check(
      "a missing attachment gets 404 attachmentNotFound",
      errorIs(missing, 404, sourceText("error.team.attachmentNotFound")),
      summary(missing),
    );
    const discard = await call("DELETE", TEAM_API_ROUTES.attachment("draft-1"), { token: bobToken });
    check(
      "deleting a draft attachment gives 204 and discards it",
      discard.status === 204 && isDeepStrictEqual(callsOf("discardDraftAttachment"), [["draft-1"]]),
      summary(discard),
    );

    const previewV10 = await call("GET", TEAM_API_ROUTES.compatibility, {
      protocol: TEAM_PROTOCOL_V10,
      headers: teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES),
    });
    const previewV9 = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises attachment-ranges-v1 to a protocol 10 peer only",
      decodeTeamProtocolSupportExpanded(previewV10.body).capabilities.includes(ATTACHMENT_RANGES_CAPABILITY) &&
        !list(field(previewV9.body, "capabilities")).includes(ATTACHMENT_RANGES_CAPABILITY),
      [summary(previewV10), list(field(previewV9.body, "capabilities")).length],
    );
    // Attachment previews are not in the merged Team API, so their checks were removed in the 0.88 rebase.

    const cancelCalls = callsOf("cancelQueuedMessage").length;
    const largeJson = new TextEncoder().encode(JSON.stringify({ deliveryId: "delivery-1", padding: "p".repeat(MIB) }));
    const tooLarge = await rawCall(
      TEAM_API_ROUTES.agent.queueCancel("agent-ada"),
      bobToken,
      largeJson.length,
      largeJson,
    );
    check(
      "a JSON body over 1 MiB gets 413 requestTooLarge and reaches no service",
      tooLarge.status === 413 &&
        field(tooLarge.body, "error") === sourceText("error.team.requestTooLarge") &&
        callsOf("cancelQueuedMessage").length === cancelCalls,
      tooLarge,
    );

    const sharedMissing = await call("GET", TEAM_API_ROUTES.sharedFiles, { token: bobToken });
    const shared = await call("GET", `${TEAM_API_ROUTES.sharedFiles}?path=shared.txt`, { token: bobToken });
    const sharedBig = await call("GET", `${TEAM_API_ROUTES.sharedFiles}?path=big.bin`, { token: bobToken });
    check(
      "shared files: no path gets 400, a file gives its bytes, a file over 100 MB gets 413",
      errorIs(sharedMissing, 400, "A valid shared file path is required.") &&
        shared.status === 200 &&
        shared.text === "shared file bytes\n" &&
        shared.headers.get("content-disposition") === "attachment; filename*=UTF-8''shared.txt" &&
        errorIs(sharedBig, 413, sourceText("error.team.sharedFileTooLarge")),
      [summary(sharedMissing), summary(shared), summary(sharedBig)],
    );
    const sharedAtLine = await call(
      "GET",
      `${TEAM_API_ROUTES.sharedFiles}?path=${encodeURIComponent("shared.txt:26")}`,
      {
        token: bobToken,
      },
    );
    const sharedAtAnchor = await call(
      "GET",
      `${TEAM_API_ROUTES.sharedFiles}?path=${encodeURIComponent("Shared/shared.txt#L26")}`,
      { token: bobToken },
    );
    check(
      "shared files: a link with a line number gives the bytes of the file without the line number",
      [sharedAtLine, sharedAtAnchor].every(
        (response) =>
          response.status === 200 &&
          response.text === "shared file bytes\n" &&
          response.headers.get("content-disposition") === "attachment; filename*=UTF-8''shared.txt",
      ),
      [summary(sharedAtLine), summary(sharedAtAnchor)],
    );
    const sharedFolder = await call("GET", `${TEAM_API_ROUTES.sharedFiles}?path=${folderLinkName}`, {
      token: bobToken,
    });
    const workspaceFolder = await call(
      "GET",
      `${TEAM_API_ROUTES.workspaceFiles}?botId=agent-ada&path=${folderLinkName}`,
      { token: bobToken },
    );
    check(
      "a link to a folder gets 400 with the folder text from the shared-file and workspace-file routes",
      sharedFolder.status === 400 && workspaceFolder.status === 400,
      [summary(sharedFolder), summary(workspaceFolder)],
    );
    const workspaceMissing = await call("GET", `${TEAM_API_ROUTES.workspaceFiles}?path=notes.md`, { token: bobToken });
    const workspace = await call("GET", `${TEAM_API_ROUTES.workspaceFiles}?botId=agent-ada&path=notes.md`, {
      token: bobToken,
    });
    const workspaceBig = await call("GET", `${TEAM_API_ROUTES.workspaceFiles}?botId=agent-ada&path=big.bin`, {
      token: bobToken,
    });
    check(
      "workspace files: no agent gets 400, a file gives its bytes, a file over 100 MB gets 413",
      errorIs(workspaceMissing, 400, "A valid agent id is required.") &&
        workspace.status === 200 &&
        workspace.text === "# workspace notes\n" &&
        errorIs(workspaceBig, 413, sourceText("error.team.workspaceFileTooLarge")),
      [summary(workspaceMissing), summary(workspace), summary(workspaceBig)],
    );
    const outsidePath = `${TEAM_API_ROUTES.workspaceFiles}?botId=agent-ada&path=${encodeURIComponent("~/Desktop/notes.md")}`;
    const localReads = callsOf("resolveLocalWorkspaceFile").length;
    const memberOutside = await call("GET", outsidePath, { token: bobToken });
    const memberLocalReads = callsOf("resolveLocalWorkspaceFile").length - localReads;
    const ownerOutside = await call("GET", outsidePath, { token: adaToken });
    check(
      "workspace files: a member reads with the workspace limit, and the owner reads as the local user does",
      memberOutside.status === 200 &&
        memberLocalReads === 0 &&
        isDeepStrictEqual(callsOf("resolveWorkspaceFile").at(-1), ["agent-ada", "~/Desktop/notes.md"]) &&
        ownerOutside.status === 200 &&
        ownerOutside.text === "# workspace notes\n" &&
        callsOf("resolveLocalWorkspaceFile").length === localReads + 1 &&
        isDeepStrictEqual(callsOf("resolveLocalWorkspaceFile").at(-1), ["agent-ada", "~/Desktop/notes.md", false]),
      [summary(memberOutside), summary(ownerOutside), callsOf("resolveLocalWorkspaceFile")],
    );
    const skillPath = `.claude/skills/pdf/SKILL.md`;
    const ownerExact = await call(
      "GET",
      `${TEAM_API_ROUTES.workspaceFiles}?${new URLSearchParams({ botId: "agent-ada", path: skillPath, [WORKSPACE_FILE_EXACT_PATH_QUERY]: "1" })}`,
      { token: adaToken },
    );
    check(
      "workspace files: exact=1 makes the owner read only the named path, with no file-history match",
      ownerExact.status === 200 &&
        isDeepStrictEqual(callsOf("resolveLocalWorkspaceFile").at(-1), ["agent-ada", skillPath, true]),
      [summary(ownerExact), callsOf("resolveLocalWorkspaceFile").at(-1)],
    );
  }

  {
    const importCapabilities = [AGENT_HIDDEN_CAPABILITY, AGENT_IMPORT_CAPABILITY, AGENT_IMPORT_V2_CAPABILITY];
    const asMember = { token: bobToken, capabilities: importCapabilities, protocol: TEAM_PROTOCOL_V9 };
    const exported = zipSync(
      {
        "grok-export/openbot-import.json": strToU8(
          JSON.stringify({
            format: "openbot-agent-import",
            version: 1,
            source: { app: "grok-bot", exportedAt: "2026-11-09T10:00:00Z" },
            agents: [
              {
                key: "large",
                name: "Large Export",
                title: "",
                description: "You came from a large export.",
                avatar: null,
                skills: [],
                routines: [],
                memories: ["The export is larger than 16 MB."],
                files: "agents/large/files",
              },
            ],
          }),
        ),
        "grok-export/agents/large/files/data.bin": new Uint8Array(randomBytes(2 * AGENT_IMPORT_V2_CHUNK_BYTES + 4096)),
      },
      { level: 0 },
    );
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises agent-import-v2 to a protocol 9 peer only, beside agent-import-v1",
      list(field(compatibility.body, "capabilities")).includes(AGENT_IMPORT_V2_CAPABILITY) &&
        list(field(compatibility.body, "capabilities")).includes(AGENT_IMPORT_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(AGENT_IMPORT_V2_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", AGENT_IMPORT_V2_ROUTES.open, {
      token: bobToken,
      json: { size: exported.length },
    });
    check(
      "open without the capability gets 400 agentImportUnsupported",
      errorIs(unsupported, 400, sourceText("error.team.agentImportUnsupported")),
      summary(unsupported),
    );
    importFreeBytes = exported.length - 1;
    const full = await call("POST", AGENT_IMPORT_V2_ROUTES.open, { ...asMember, json: { size: exported.length } });
    importFreeBytes = null;
    check(
      "open refuses an export that the free disk space cannot hold, with both sizes",
      errorIs(full, 400, sourceText("error.import.uploadDiskSpace", { size: "0.1", free: "0.0" })),
      summary(full),
    );
    const opened = await call("POST", AGENT_IMPORT_V2_ROUTES.open, { ...asMember, json: { size: exported.length } });
    const uploadId = String(field(opened.body, "uploadId"));
    check("open answers an upload id", opened.status === 200 && uploadId.length > 0, summary(opened));
    const send = (offset: number, bytes: Uint8Array<ArrayBuffer>, token = bobToken) =>
      call("POST", agentImportV2ChunkPath(uploadId, offset), { ...asMember, token, bytes });
    const early = await call("POST", AGENT_IMPORT_V2_ROUTES.stage, { ...asMember, json: { uploadId } });
    const skipped = await send(AGENT_IMPORT_V2_CHUNK_BYTES, exported.slice(0, 1024));
    const otherMember = await send(0, exported.slice(0, 1024), adaToken);
    check(
      "stage before the last part, a part at the wrong offset, and a part from another member are refused",
      early.status === 400 &&
        skipped.status === 409 &&
        errorIs(otherMember, 409, sourceText("error.import.exportClosed")),
      [summary(early), summary(skipped), summary(otherMember)],
    );
    const tooLarge = await rawCall(
      agentImportV2ChunkPath(uploadId, 0),
      bobToken,
      AGENT_IMPORT_V2_CHUNK_BYTES + 1,
      null,
      asMember,
    );
    check("a part over 8 MiB gets 413", tooLarge.status === 413, tooLarge);
    const received: unknown[] = [];
    for (let offset = 0; offset < exported.length; offset += AGENT_IMPORT_V2_CHUNK_BYTES) {
      const part = await send(offset, exported.slice(offset, offset + AGENT_IMPORT_V2_CHUNK_BYTES));
      received.push(part.status === 200 ? field(part.body, "received") : summary(part));
    }
    check(
      "three parts arrive in order, and each answer counts the bytes the host has",
      isDeepStrictEqual(received, [AGENT_IMPORT_V2_CHUNK_BYTES, 2 * AGENT_IMPORT_V2_CHUNK_BYTES, exported.length]),
      received,
    );
    const staged = await call("POST", AGENT_IMPORT_V2_ROUTES.stage, { ...asMember, json: { uploadId } });
    const agents = list(field(staged.body, "agents"));
    check(
      "stage answers the v1 preview of the complete export, with the size of its files",
      staged.status === 200 &&
        agents.length === 1 &&
        field(agents[0] ?? null, "name") === "Large Export" &&
        field(agents[0] ?? null, "fileBytes") === 2 * AGENT_IMPORT_V2_CHUNK_BYTES + 4096 &&
        field(agents[0] ?? null, "avatarUrl") === undefined,
      summary(staged),
    );
    const again = await call("POST", AGENT_IMPORT_V2_ROUTES.stage, { ...asMember, json: { uploadId } });
    const discarded = await call("POST", AGENT_IMPORT_ROUTES.discard, {
      ...asMember,
      json: { token: field(staged.body, "token") },
    });
    const applyClosed = await call("POST", AGENT_IMPORT_ROUTES.apply, {
      ...asMember,
      json: { token: field(staged.body, "token"), keys: ["large"], channelKeys: [], timezone: "UTC" },
    });
    check(
      "the upload is spent by stage; the v1 discard releases the token, so apply gets exportClosed",
      errorIs(again, 400, sourceText("error.import.exportClosed")) &&
        discarded.status === 200 &&
        errorIs(applyClosed, 409, sourceText("error.import.exportClosed")),
      [summary(again), summary(discarded), summary(applyClosed)],
    );
    const manyAgentsExport = zipSync({
      "many/openbot-import.json": strToU8(
        JSON.stringify({
          format: "openbot-agent-import",
          version: 1,
          source: { app: "openbot", exportedAt: "2026-11-30T10:00:00Z" },
          agents: Array.from({ length: 101 }, (_, index) => ({
            key: `agent-${index}`,
            name: `Agent ${index}`,
            description: "One of many.",
          })),
        }),
      ),
    });
    const olderMany = await call("POST", AGENT_IMPORT_ROUTES.stage, { ...asMember, bytes: manyAgentsExport });
    const newerMany = await call("POST", AGENT_IMPORT_ROUTES.stage, {
      ...asMember,
      capabilities: [...importCapabilities, LARGE_AGENT_LISTS_CAPABILITY],
      bytes: manyAgentsExport,
    });
    const newerManyDiscarded = await call("POST", AGENT_IMPORT_ROUTES.discard, {
      ...asMember,
      json: { token: field(newerMany.body, "token") },
    });
    check(
      "an export of 101 agents: a client without large-agent-lists-v1 gets the old limit error, and a newer client gets the preview",
      errorIs(olderMany, 400, sourceText("error.import.tooManyAgents", { limit: 100 })) &&
        newerMany.status === 200 &&
        list(field(newerMany.body, "agents")).length === 101 &&
        newerManyDiscarded.status === 200,
      [summary(olderMany), { status: newerMany.status, agents: list(field(newerMany.body, "agents")).length }],
    );
  }

  {
    const capabilities = [AGENT_WAITS_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    const advertised = list(field(compatibility.body, "capabilities"));
    const olderAdvertised = list(field(older.body, "capabilities"));
    check(
      "the host advertises agent-waits-v1, agent-queue-task-v1, background-processes-v1 and routines-once-v1 to a protocol 9 peer only",
      [
        AGENT_WAITS_CAPABILITY,
        AGENT_QUEUE_TASK_CAPABILITY,
        BACKGROUND_PROCESSES_CAPABILITY,
        ROUTINES_ONCE_CAPABILITY,
      ].every((capability) => advertised.includes(capability) && !olderAdvertised.includes(capability)),
      [summary(compatibility), olderAdvertised.length],
    );
    const unsupported = await call("POST", AGENT_WAITS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
    });
    const hiddenAgent = await call("POST", AGENT_WAITS_ROUTES.list, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { agentId: "agent-pi" },
    });
    const missingAgent = await call("POST", AGENT_WAITS_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-gone" },
    });
    accessLevels = { revision: 20, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", AGENT_WAITS_ROUTES.cancel, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", waitId: "wait-open" },
    });
    accessLevels = { revision: 21, everyone: {}, roles: [] };
    check(
      "the waits without the capability, of a hidden or missing agent, or a cancel by a member who can only view are refused",
      errorIs(unsupported, 400, sourceText("error.team.agentWaitsUnsupported")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missingAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewer, 403, sourceText("error.team.agentViewOnly")) &&
        callsOf("listWaits").length === 0 &&
        callsOf("cancelWait").length === 0,
      [summary(unsupported), summary(hiddenAgent), summary(missingAgent), summary(viewer)],
    );
    const listed = await call("POST", AGENT_WAITS_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada" },
    });
    const waits = list(field(listed.body, "waits"));
    check(
      "a member lists the open waits of an agent, and the host cuts each request text to the contract limit",
      listed.status === 200 &&
        field(listed.body, "agentId") === "agent-ada" &&
        waits.length === 1 &&
        field(waits[0], "id") === "wait-open" &&
        String(field(waits[0], "requestText")).length === AGENT_WAITS_REQUEST_TEXT_LIMIT,
      summary(listed),
    );
    const cancelled = await call("POST", AGENT_WAITS_ROUTES.cancel, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", waitId: "wait-open" },
    });
    const closed = await call("POST", AGENT_WAITS_ROUTES.cancel, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", waitId: "wait-closed" },
    });
    check(
      "a member cancels an open wait, and a wait that is already closed is refused with the host's message",
      cancelled.status === 200 &&
        isDeepStrictEqual(cancelled.body, {}) &&
        errorIs(closed, 409, sourceText("error.backend.agentWaitGone")) &&
        isDeepStrictEqual(callsOf("cancelWait"), [
          ["agent-ada", "wait-open"],
          ["agent-ada", "wait-closed"],
        ]),
      [summary(cancelled), summary(closed)],
    );
  }

  {
    const capabilities = [PENDING_APPROVAL_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises pending-approval-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PENDING_APPROVAL_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(PENDING_APPROVAL_CAPABILITY),
      summary(compatibility),
    );
    const unsupported = await call("POST", PENDING_APPROVAL_ROUTES.read, {
      token: bobToken,
      json: { agentId: "agent-ada", requestId: 7 },
    });
    const hiddenAgent = await call("POST", PENDING_APPROVAL_ROUTES.read, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { agentId: "agent-pi", requestId: 7 },
    });
    const missingAgent = await call("POST", PENDING_APPROVAL_ROUTES.read, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-gone", requestId: 7 },
    });
    accessLevels = { revision: 22, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", PENDING_APPROVAL_ROUTES.read, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", requestId: 7 },
    });
    accessLevels = { revision: 23, everyone: {}, roles: [] };
    check(
      "a read without the capability, of a hidden or missing agent, or by a member who can only view is refused",
      errorIs(unsupported, 400, sourceText("error.team.pendingApprovalUnsupported")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missingAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewer, 403, sourceText("error.team.agentViewOnly")) &&
        callsOf("pendingApproval").length === 0,
      [summary(unsupported), summary(hiddenAgent), summary(missingAgent), summary(viewer)],
    );
    const read = await call("POST", PENDING_APPROVAL_ROUTES.read, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", requestId: 7 },
    });
    const command = String(field(read.body, "approval", "command"));
    check(
      "a member reads the whole copy of a pending approval, with the text that a runtime snapshot cuts",
      read.status === 200 &&
        field(read.body, "approval", "requestId") === 7 &&
        field(read.body, "approval", "agentId") === "agent-ada" &&
        command.length > 5_000 &&
        command.endsWith("r".repeat(5_000)),
      { status: read.status, commandLength: command.length },
    );
    const otherAgent = await call("POST", PENDING_APPROVAL_ROUTES.read, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-oc", requestId: 7 },
    });
    const closed = await call("POST", PENDING_APPROVAL_ROUTES.read, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", requestId: "request-closed" },
    });
    check(
      "a request of another agent and a request that no longer waits are refused as closed",
      errorIs(otherAgent, 409, sourceText("error.backend.approvalInactive")) &&
        errorIs(closed, 409, sourceText("error.backend.approvalInactive")) &&
        !JSON.stringify(otherAgent.body).includes("r".repeat(100)),
      [summary(otherAgent), summary(closed)],
    );
  }

  // Pending prompts are not routed in the merged Team API, so their check block was removed in the 0.88 rebase.

  // The attention queue is not routed in the merged Team API, so its check block was removed in the 0.88 rebase.

  {
    const capabilities = [PHONE_FEEDBACK_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const phone = {
      platform: "Android",
      appVersion: "1.4.9 (212) · a1b2c3d4",
      system: "Android 16, Xiaomi 14 (23127PN0CC)",
      network: "Mobile data · VPN: Tailscale",
      log: "2026-11-13T10:00:00.000Z WARN  connection host-1 offline (ice_failed)",
    };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises phone-feedback-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(PHONE_FEEDBACK_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(PHONE_FEEDBACK_CAPABILITY),
      summary(compatibility),
    );
    const answers = () => callsOf("respondToApproval").length;
    const before = answers();
    const unsupported = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: owner.sessionToken,
      json: { requestId: 7, phone },
    });
    const noLog = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: owner.sessionToken,
      ...v9,
      json: { requestId: 7, phone: { ...phone, log: " " } },
    });
    const otherSystem = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: owner.sessionToken,
      ...v9,
      json: { requestId: 7, phone: { ...phone, platform: "macOS" } },
    });
    const noVersion = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: owner.sessionToken,
      ...v9,
      json: {
        requestId: 7,
        phone: { platform: phone.platform, system: phone.system, network: phone.network, log: phone.log },
      },
    });
    const noNetwork = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: owner.sessionToken,
      ...v9,
      json: {
        requestId: 7,
        phone: { platform: phone.platform, appVersion: phone.appVersion, system: phone.system, log: phone.log },
      },
    });
    accessLevels = { revision: 24, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: bobToken,
      ...v9,
      json: { requestId: 7, phone },
    });
    accessLevels = { revision: 25, everyone: {}, roles: [] };
    check(
      "a send without the capability, without a log, a version, a network or a phone system, or by a member who can only view reaches no approval",
      errorIs(unsupported, 400, sourceText("error.team.phoneFeedbackUnsupported")) &&
        noLog.status === 400 &&
        otherSystem.status === 400 &&
        noVersion.status === 400 &&
        noNetwork.status === 400 &&
        errorIs(viewer, 403, sourceText("error.team.agentViewOnly")) &&
        answers() === before,
      [
        summary(unsupported),
        summary(noLog),
        summary(otherSystem),
        summary(noVersion),
        summary(noNetwork),
        summary(viewer),
      ],
    );
    const member = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: bobToken,
      ...v9,
      json: { requestId: 7, phone },
    });
    const closed = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: owner.sessionToken,
      ...v9,
      json: { requestId: "request-closed", phone },
    });
    check(
      "a member who is not the owner is refused, and a request that no longer waits is closed",
      errorIs(member, 403, sourceText("error.backend.approvalOwnerOnly")) &&
        errorIs(closed, 409, sourceText("error.backend.approvalInactive")),
      [summary(member), summary(closed)],
    );
    const sent = await call("POST", PHONE_FEEDBACK_ROUTES.send, {
      token: owner.sessionToken,
      ...v9,
      json: { requestId: 7, phone },
    });
    check(
      "the owner's phone sends the report: the approval is accepted with the phone's system, version, device and log",
      sent.status === 204 &&
        isDeepStrictEqual(callsOf("respondToApproval").at(-1), [
          { requestId: 7, decision: "accept" },
          { owner: true, phone },
        ]),
      { status: sent.status, call: callsOf("respondToApproval").at(-1) },
    );
    const plain = await call("POST", TEAM_API_ROUTES.respond.approval, {
      token: owner.sessionToken,
      ...v9,
      json: { requestId: 7, decision: "accept" },
    });
    const declined = await call("POST", TEAM_API_ROUTES.respond.approval, {
      token: owner.sessionToken,
      ...v9,
      json: { requestId: 7, decision: "decline" },
    });
    check(
      "a plain accept of a report about the phone app is refused, and a decline is taken",
      errorIs(plain, 403, sourceText("error.backend.feedbackNeedsPhone")) && declined.status === 204,
      [summary(plain), summary(declined)],
    );
    const adminAnswer = await call("POST", TEAM_API_ROUTES.respond.approval, {
      token: adaToken,
      ...v9,
      json: { requestId: 7, decision: "accept" },
    });
    check(
      "the approval route tells the agent service that an admin who is not the owner answers, so the admin can let agents use credits",
      isDeepStrictEqual(callsOf("respondToApproval").at(-1), [
        { requestId: 7, decision: "accept" },
        { owner: false, person: { id: adaId, canAdminister: true } },
      ]),
      { status: adminAnswer.status, call: callsOf("respondToApproval").at(-1) },
    );
    const editedAnswers = { action: ["Send"], [UI_CONFIRM_PREVIEW_ANSWER_ID]: ["Hi Ann, see you on Tuesday."] };
    const edited = await call("POST", TEAM_API_ROUTES.respond.prompt, {
      token: owner.sessionToken,
      ...v9,
      json: { requestId: 7, answers: editedAnswers },
    });
    check(
      "the prompt route gives the agent service an edited confirm preview with the answers",
      edited.status === 204 &&
        isDeepStrictEqual(callsOf("respondToPrompt").at(-1)?.[0], { requestId: 7, answers: editedAnswers }),
      { status: edited.status, call: callsOf("respondToPrompt").at(-1) },
    );
  }

  const openEventSocket = async (scope: readonly string[] | null) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
      TEAM_PROTOCOL_V1_WEBSOCKET,
      `openbot-token.${bobToken}`,
    ]);
    const events: DynamicRecord[] = [];
    const waiters = new Set<() => void>();
    socket.addEventListener("message", (message) => {
      const value = JSON.parse(String(message.data));
      if (isDynamicRecord(value)) {
        events.push(value);
        for (const wake of waiters) wake();
      }
    });
    await new Promise<void>((resolveOpen, reject) => {
      socket.addEventListener("open", () => resolveOpen(), { once: true });
      socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
    });
    if (scope)
      socket.send(JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities: scope }));
    const arrived = (matches: (event: DynamicRecord) => boolean, deadlineMs: number) =>
      new Promise<boolean>((resolveArrived) => {
        if (events.some(matches)) return resolveArrived(true);
        const timer = setTimeout(() => {
          waiters.delete(wake);
          resolveArrived(false);
        }, deadlineMs);
        const wake = () => {
          if (!events.some(matches)) return;
          clearTimeout(timer);
          waiters.delete(wake);
          resolveArrived(true);
        };
        waiters.add(wake);
      });
    return { socket, events, arrived };
  };

  {
    const capabilities = [MESSAGE_PINS_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const pinCalls = () => callsOf("listPinnedMessages").length + callsOf("setMessagePinned").length;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises message-pins-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(MESSAGE_PINS_CAPABILITY) &&
        older.status === 200 &&
        !list(field(older.body, "capabilities")).includes(MESSAGE_PINS_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", MESSAGE_PINS_ROUTES.list, {
      token: bobToken,
      json: { agentId: "agent-ada" },
    });
    const hiddenAgent = await call("POST", MESSAGE_PINS_ROUTES.list, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { agentId: "agent-pi" },
    });
    const missingAgent = await call("POST", MESSAGE_PINS_ROUTES.set, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-gone", taskId: null, messageId: "message-1", pinned: true },
    });
    accessLevels = { revision: 22, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", MESSAGE_PINS_ROUTES.set, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: null, messageId: "message-1", pinned: true },
    });
    accessLevels = { revision: 23, everyone: {}, roles: [] };
    check(
      "the pins without the capability, of a hidden or missing agent, or a pin by a member who can only view are refused",
      errorIs(unsupported, 400, sourceText("error.team.messagePinsUnsupported")) &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missingAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewer, 403, sourceText("error.team.agentViewOnly")) &&
        pinCalls() === 0,
      [summary(unsupported), summary(hiddenAgent), summary(missingAgent), summary(viewer)],
    );
    const listed = await call("POST", MESSAGE_PINS_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada" },
    });
    const threadBody = await call("POST", MESSAGE_PINS_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: "task-1" },
    });
    const listedPin = list(field(listed.body, "pins"))[0];
    check(
      "a member lists the pins of all chats of an agent, each with its thread and its pinner, and the host ignores a thread in the list body",
      listed.status === 200 &&
        field(listedPin, "messageId") === "message-pinned" &&
        field(listedPin, "taskId") === "task-1" &&
        field(listedPin, "threadTitle") === "Release checklist" &&
        isDeepStrictEqual(field(listedPin, "pinnedBy"), { kind: "agent", agentId: "agent-ada" }) &&
        threadBody.status === 200 &&
        isDeepStrictEqual(threadBody.body, listed.body) &&
        isDeepStrictEqual(callsOf("listPinnedMessages"), [["agent-ada"], ["agent-ada"]]),
      [summary(listed), summary(threadBody)],
    );
    const pinned = await call("POST", MESSAGE_PINS_ROUTES.set, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: null, messageId: "message-2", pinned: true },
    });
    const unpinned = await call("POST", MESSAGE_PINS_ROUTES.set, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: "task-1", messageId: "message-2", pinned: false },
    });
    check(
      "a member pins and unpins a message as the pinner, and the host answers the pins after the change",
      pinned.status === 200 &&
        field(list(field(pinned.body, "pins"))[0], "messageId") === "message-2" &&
        unpinned.status === 200 &&
        list(field(unpinned.body, "pins")).length === 0 &&
        isDeepStrictEqual(
          callsOf("setMessagePinned").map(([input]) => input),
          [
            { agentId: "agent-ada", messageId: "message-2", pinned: true },
            { agentId: "agent-ada", taskId: "task-1", messageId: "message-2", pinned: false },
          ],
        ) &&
        callsOf("setMessagePinned").every(
          ([, pinner]) =>
            isDynamicRecord(pinner) &&
            pinner.kind === "person" &&
            isDynamicRecord(pinner.sender) &&
            pinner.sender.id === bobId,
        ),
      [summary(pinned), summary(unpinned)],
    );
    const gone = await call("POST", MESSAGE_PINS_ROUTES.set, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: null, messageId: "message-gone", pinned: true },
    });
    const overLimit = await call("POST", MESSAGE_PINS_ROUTES.set, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: null, messageId: "message-over-limit", pinned: true },
    });
    const noFlag = await call("POST", MESSAGE_PINS_ROUTES.set, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: null, messageId: "message-2" },
    });
    check(
      "a message that is not in the chat is refused with 404, a pin over the limit with 409, and a body with no pinned flag with 400",
      errorIs(gone, 404, sourceText("error.backend.messagePinNotFound")) &&
        errorIs(overLimit, 409, sourceText("error.backend.messagePinLimit")) &&
        noFlag.status === 400 &&
        callsOf("setMessagePinned").length === 4,
      [summary(gone), summary(overLimit), summary(noFlag)],
    );

    const around = await call("POST", MESSAGE_PINS_ROUTES.readThread, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: "task-1", messageId: "message-old", limit: 50 },
    });
    const notHeld = await call("POST", MESSAGE_PINS_ROUTES.readThread, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: "task-1", messageId: "message-gone", limit: 50 },
    });
    check(
      "a member reads a side thread around a message, with whether it has more before and after, and a message that the thread does not hold gives no messages",
      around.status === 200 &&
        list(field(field(around.body, "conversation"), "messages")).length === 1 &&
        field(around.body, "hasOlder") === true &&
        field(around.body, "hasNewer") === true &&
        notHeld.status === 200 &&
        list(field(field(notHeld.body, "conversation"), "messages")).length === 0 &&
        field(notHeld.body, "hasNewer") === false &&
        isDeepStrictEqual(callsOf("readTaskAround"), [
          [{ agentId: "agent-ada", taskId: "task-1", messageId: "message-old", limit: 50 }],
          [{ agentId: "agent-ada", taskId: "task-1", messageId: "message-gone", limit: 50 }],
        ]),
      [summary(around), summary(notHeld), callsOf("readTaskAround")],
    );
    const noLimit = await call("POST", MESSAGE_PINS_ROUTES.readThread, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", taskId: "task-1", messageId: "message-old", limit: 101 },
    });
    const noCapability = await call("POST", MESSAGE_PINS_ROUTES.readThread, {
      token: bobToken,
      json: { agentId: "agent-ada", taskId: "task-1", messageId: "message-old", limit: 50 },
    });
    const hiddenRead = await call("POST", MESSAGE_PINS_ROUTES.readThread, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { agentId: "agent-pi", taskId: "task-1", messageId: "message-old", limit: 50 },
    });
    check(
      "a thread read with a limit over 100, without the capability, or of a hidden agent is refused before the host reads",
      noLimit.status === 400 &&
        errorIs(noCapability, 400, sourceText("error.team.messagePinsUnsupported")) &&
        errorIs(hiddenRead, 404, sourceText("error.team.agentNotFound")) &&
        callsOf("readTaskAround").length === 2,
      [summary(noLimit), summary(noCapability), summary(hiddenRead)],
    );

    const isPinsChanged = (event: DynamicRecord) => event.type === "message-pins-changed";
    const emitPins = () => {
      for (const listener of agentEventListeners) listener({ type: "message-pins-changed", agentId: "agent-ada" });
    };
    const withCapability = await openEventSocket(capabilities);
    const withoutCapability = await openEventSocket(null);
    let pinsArrived = false;
    for (let attempt = 0; attempt < 20 && !pinsArrived; attempt += 1) {
      emitPins();
      pinsArrived = await withCapability.arrived(isPinsChanged, 250);
    }
    emitPins();
    for (const listener of agentEventListeners)
      listener({ type: "conversation-invalidated", agentId: "agent-ada", revision: 91_000 });
    const barrier = await withoutCapability.arrived(
      (event) => event.type === "conversation-invalidated" && event.revision === 91_000,
      5_000,
    );
    withCapability.socket.close();
    withoutCapability.socket.close();
    check(
      "a pin change reaches a client with message-pins-v1 with the agent id, and no client without it",
      pinsArrived &&
        withCapability.events.filter(isPinsChanged).every((event) => event.agentId === "agent-ada") &&
        barrier &&
        !withoutCapability.events.some(isPinsChanged),
      {
        with: withCapability.events.filter(isPinsChanged).length,
        without: withoutCapability.events.map((event) => event.type),
      },
    );
  }

  {
    const switchError = {
      type: "model-switch-error" as const,
      agentId: "agent-ada",
      model: "Claude Opus 4.6 (Thinking)",
      reason: "Gemini cannot use this model now. Choose another model, then try again.",
    };
    const isSwitchError = (event: DynamicRecord) => event.type === "model-switch-error";
    const emitSwitchError = () => {
      for (const listener of agentEventListeners) listener(switchError);
    };
    const withCapability = await openEventSocket([MODEL_SWITCH_ERROR_CAPABILITY]);
    const withoutCapability = await openEventSocket(null);
    let switchArrived = false;
    for (let attempt = 0; attempt < 20 && !switchArrived; attempt += 1) {
      emitSwitchError();
      switchArrived = await withCapability.arrived(isSwitchError, 250);
    }
    emitSwitchError();
    for (const listener of agentEventListeners)
      listener({ type: "conversation-invalidated", agentId: "agent-ada", revision: 91_001 });
    const barrier = await withoutCapability.arrived(
      (event) => event.type === "conversation-invalidated" && event.revision === 91_001,
      5_000,
    );
    withCapability.socket.close();
    withoutCapability.socket.close();
    check(
      "a backup model switch with a provider error reaches a client with model-switch-error-v1 with the model and the error, and no client without it",
      switchArrived &&
        withCapability.events.filter(isSwitchError).every((event) => isDeepStrictEqual(event, switchError)) &&
        barrier &&
        !withoutCapability.events.some(isSwitchError),
      {
        with: withCapability.events.filter(isSwitchError),
        without: withoutCapability.events.map((event) => event.type),
      },
    );
  }

  {
    const limitReached = {
      type: "usage-limit-reached" as const,
      agentId: "agent-ada",
      provider: "claude" as const,
      resetsAt: 1_900_000_000,
      agentCount: 2,
    };
    const isLimitReached = (event: DynamicRecord) => event.type === "usage-limit-reached";
    const emitLimitReached = () => {
      for (const listener of agentEventListeners) listener(limitReached);
    };
    const withCapability = await openEventSocket([USAGE_LIMIT_EVENT_CAPABILITY]);
    const withoutCapability = await openEventSocket(null);
    let limitArrived = false;
    for (let attempt = 0; attempt < 20 && !limitArrived; attempt += 1) {
      emitLimitReached();
      limitArrived = await withCapability.arrived(isLimitReached, 250);
    }
    emitLimitReached();
    for (const listener of agentEventListeners)
      listener({ type: "conversation-invalidated", agentId: "agent-ada", revision: 91_002 });
    const barrier = await withoutCapability.arrived(
      (event) => event.type === "conversation-invalidated" && event.revision === 91_002,
      5_000,
    );
    withCapability.socket.close();
    withoutCapability.socket.close();
    check(
      "a provider usage limit reaches a client with usage-limit-event-v1 with the provider, the reset time and the agent count, and no client without it",
      limitArrived &&
        withCapability.events.filter(isLimitReached).every((event) => isDeepStrictEqual(event, limitReached)) &&
        barrier &&
        !withoutCapability.events.some(isLimitReached),
      {
        with: withCapability.events.filter(isLimitReached),
        without: withoutCapability.events.map((event) => event.type),
      },
    );
  }

  {
    const capabilities = [AGENT_QUEUE_TASK_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const body = { agentId: "agent-ada", deliveryId: "delivery-1" };
    const unsupported = await call("POST", AGENT_QUEUE_TASK_ROUTES.run, { token: bobToken, json: body });
    const extraField = await call("POST", AGENT_QUEUE_TASK_ROUTES.run, {
      token: bobToken,
      ...v9,
      json: { ...body, botId: "agent-ada" },
    });
    const hiddenAgent = await call("POST", AGENT_QUEUE_TASK_ROUTES.run, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { ...body, agentId: "agent-pi" },
    });
    accessLevels = { revision: 22, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", AGENT_QUEUE_TASK_ROUTES.run, { token: bobToken, ...v9, json: body });
    accessLevels = { revision: 23, everyone: {}, roles: [] };
    check(
      "a move without the capability, with an unknown field, of a hidden agent, or by a member who can only view is refused",
      errorIs(unsupported, 400, sourceText("error.team.queuedMessageThreadUnsupported")) &&
        extraField.status === 400 &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewer, 403, sourceText("error.team.agentViewOnly")) &&
        callsOf("runQueuedMessageAsTask").length === 0,
      [summary(unsupported), summary(extraField), summary(hiddenAgent), summary(viewer)],
    );
    const moved = await call("POST", AGENT_QUEUE_TASK_ROUTES.run, { token: bobToken, ...v9, json: body });
    const gone = await call("POST", AGENT_QUEUE_TASK_ROUTES.run, {
      token: bobToken,
      ...v9,
      json: { ...body, deliveryId: "delivery-gone" },
    });
    check(
      "a member moves a queued message into a new side thread, and a message that left the queue is refused with the host's message",
      moved.status === 200 &&
        field(moved.body, "id") === "task-from-queue" &&
        field(moved.body, "agentId") === "agent-ada" &&
        errorIs(gone, 409, sourceText("error.backend.queuedMessageUnavailable")) &&
        isDeepStrictEqual(callsOf("runQueuedMessageAsTask"), [[body], [{ ...body, deliveryId: "delivery-gone" }]]),
      [summary(moved), summary(gone)],
    );
    const limit = sourceText("error.backend.threadOpenLimitReached", { count: INPUT_LIMITS.agentTasks });
    const loggedBeforeLimit = logged.length;
    const fullMove = await call("POST", AGENT_QUEUE_TASK_ROUTES.run, {
      token: bobToken,
      ...v9,
      json: { ...body, deliveryId: "delivery-full" },
    });
    const tasksV9 = { capabilities: [AGENT_TASKS_CAPABILITY], protocol: TEAM_PROTOCOL_V9 };
    const fullStart = await call("POST", AGENT_TASKS_ROUTES.start, {
      token: bobToken,
      ...tasksV9,
      json: { agentId: "agent-ada", text: THREAD_LIMIT_START_TEXT },
    });
    const fullFilesStart = await call("POST", AGENT_THREAD_FILES_ROUTES.start, {
      token: bobToken,
      capabilities: [AGENT_THREAD_FILES_CAPABILITY],
      protocol: TEAM_PROTOCOL_V9,
      json: { agentId: "agent-ada", text: THREAD_LIMIT_START_TEXT, attachmentDraftIds: ["draft-limit"] },
    });
    const fullRestore = await call("POST", AGENT_TASKS_ROUTES.reopen, {
      token: bobToken,
      ...tasksV9,
      json: { agentId: "agent-ada", taskId: "task-archived" },
    });
    check(
      "a thread start, a start with files, a move into a new thread and a restore at the open-thread limit tell the member to archive a thread",
      errorIs(fullMove, 409, limit) &&
        errorIs(fullStart, 409, limit) &&
        errorIs(fullFilesStart, 409, limit) &&
        errorIs(fullRestore, 409, limit) &&
        callsOf("startTask").length === 2 &&
        callsOf("reopenTask").length === 1 &&
        logged.slice(loggedBeforeLimit).every((line) => !line.includes("Team API request failed")),
      [summary(fullMove), summary(fullStart), summary(fullFilesStart), summary(fullRestore)],
    );
    const readTaskQuestion = (capabilities: string[]) =>
      call("POST", AGENT_TASKS_ROUTES.read, {
        token: bobToken,
        protocol: TEAM_PROTOCOL_V9,
        capabilities,
        json: { agentId: "agent-ada", taskId: "task-idle" },
      });
    const taskWithMultiSelect = await readTaskQuestion([AGENT_TASKS_CAPABILITY, TEAM_PROMPT_MULTI_SELECT_CAPABILITY]);
    const taskWithoutMultiSelect = await readTaskQuestion([AGENT_TASKS_CAPABILITY]);
    const taskQuestion = (body: Json | undefined) =>
      list(field(list(field(body, "messages"))[0], "questionPrompt", "questions"))[0];
    const taskClientPage = teamSideRouteCodec(AGENT_TASKS_ROUTES.read)?.response(
      AGENT_TASKS_ROUTES.read,
      taskWithMultiSelect.status,
      taskWithMultiSelect.body,
      { agentTaskUiBlocks: true },
    );
    check(
      "a side thread page keeps the multi-select flag of an agent question only with prompt-multi-select-v1, and the client decoder keeps it",
      taskWithMultiSelect.status === 200 &&
        field(taskQuestion(taskWithMultiSelect.body), "multiSelect") === true &&
        taskWithoutMultiSelect.status === 200 &&
        field(taskQuestion(taskWithoutMultiSelect.body), "question") === "Which reports?" &&
        field(taskQuestion(taskWithoutMultiSelect.body), "multiSelect") === undefined &&
        field(taskQuestion(parseJson(JSON.stringify(taskClientPage ?? null))), "multiSelect") === true,
      [summary(taskWithMultiSelect), summary(taskWithoutMultiSelect)],
    );
  }

  {
    const capabilities = [AGENT_THREAD_QUEUE_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const listBody = { agentId: "agent-ada" };
    const order = { agentId: "agent-ada", taskId: "task-queued", deliveryIds: ["delivery-thread"] };
    const reordersBefore = callsOf("reorderQueue").length;
    const unsupported = await call("POST", AGENT_THREAD_QUEUE_ROUTES.list, { token: bobToken, json: listBody });
    const extraField = await call("POST", AGENT_THREAD_QUEUE_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { ...listBody, taskId: "task-queued" },
    });
    const hiddenAgent = await call("POST", AGENT_THREAD_QUEUE_ROUTES.list, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { agentId: "agent-pi" },
    });
    accessLevels = { revision: 24, everyone: { "agent-ada": "view" }, roles: [] };
    const viewerList = await call("POST", AGENT_THREAD_QUEUE_ROUTES.list, { token: bobToken, ...v9, json: listBody });
    const viewerOrder = await call("POST", AGENT_THREAD_QUEUE_ROUTES.reorder, { token: bobToken, ...v9, json: order });
    accessLevels = { revision: 25, everyone: {}, roles: [] };
    check(
      "the thread queue routes without the capability, with an unknown field, of a hidden agent, or for a member who can only view are refused",
      errorIs(unsupported, 400, sourceText("error.team.threadQueueUnsupported")) &&
        extraField.status === 400 &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewerList, 403, sourceText("error.team.agentViewOnly")) &&
        errorIs(viewerOrder, 403, sourceText("error.team.agentViewOnly")) &&
        callsOf("reorderQueue").length === reordersBefore,
      [summary(unsupported), summary(extraField), summary(hiddenAgent), summary(viewerList), summary(viewerOrder)],
    );
    const listed = await call("POST", AGENT_THREAD_QUEUE_ROUTES.list, { token: bobToken, ...v9, json: listBody });
    const threads = field(listed.body, "threads");
    const delivery = field(listed.body, "threads", 0, "deliveries", 0);
    const attachments = field(delivery, "attachments");
    check(
      "a member reads the full queue of each side thread with a waiting message, without the preview URLs of the host",
      listed.status === 200 &&
        Array.isArray(threads) &&
        threads.length === 1 &&
        field(listed.body, "threads", 0, "taskId") === "task-queued" &&
        field(delivery, "id") === "delivery-thread" &&
        field(delivery, "text") === "queued in a thread" &&
        Array.isArray(attachments) &&
        attachments.length === 1 &&
        field(attachments[0], "previewUrl") === null,
      [summary(listed)],
    );
    longThreadQueue = true;
    const long = await call("POST", AGENT_THREAD_QUEUE_ROUTES.list, { token: bobToken, ...v9, json: listBody });
    longThreadQueue = false;
    const longDeliveries = field(long.body, "threads", 0, "deliveries");
    check(
      "a thread queue larger than one WebRTC frame answers with its first messages, in order, inside the frame",
      long.status === 200 &&
        Buffer.byteLength(long.text) <= WEBRTC_FRAME_BODY_BUDGET &&
        Array.isArray(longDeliveries) &&
        longDeliveries.length > 0 &&
        longDeliveries.length < 20 &&
        longDeliveries.every((entry, index) => field(entry, "id") === `delivery-long-${index}`),
      [summary(long)],
    );
    const reordered = await call("POST", AGENT_THREAD_QUEUE_ROUTES.reorder, { token: bobToken, ...v9, json: order });
    const stale = await call("POST", AGENT_THREAD_QUEUE_ROUTES.reorder, {
      token: bobToken,
      ...v9,
      json: { ...order, deliveryIds: ["delivery-stale"] },
    });
    check(
      "a member orders the queue of one side thread, and a stale order is refused with the host's message",
      reordered.status === 200 &&
        errorIs(stale, 409, sourceText("error.backend.queueOrderStale")) &&
        isDeepStrictEqual(callsOf("reorderQueue").slice(reordersBefore), [
          [order],
          [{ ...order, deliveryIds: ["delivery-stale"] }],
        ]),
      [summary(reordered), summary(stale)],
    );
  }

  {
    const unread = { capabilities: [AGENT_THREAD_UNREAD_CAPABILITY], protocol: TEAM_PROTOCOL_V10 };
    const unreadThread = (agentId: string) => ({
      agentId,
      reads: [
        {
          taskId: `${agentId}-task-unread`,
          unreadCount: 3,
          firstUnreadMessageId: "message-2",
          throughMessageId: "message-1",
        },
      ],
    });
    const unsupported = await call("POST", AGENT_THREAD_UNREAD_ROUTE, { token: bobToken, json: {} });
    const listed = await call("POST", AGENT_THREAD_UNREAD_ROUTE, { token: bobToken, ...unread, json: {} });
    accessLevels = { revision: 28, everyone: { "agent-ada": "view" }, roles: [] };
    const viewer = await call("POST", AGENT_THREAD_UNREAD_ROUTE, { token: bobToken, ...unread, json: {} });
    accessLevels = { revision: 29, everyone: {}, roles: [] };
    check(
      "a member reads the unread threads of all agents in one request: only agents with unread threads, only unread threads, and no agent that the member can only view",
      errorIs(unsupported, 400, sourceText("error.backend.threadRemoteUnsupported")) &&
        listed.status === 200 &&
        isDeepStrictEqual(listed.body, { agents: [unreadThread("agent-ada"), unreadThread("agent-pi")] }) &&
        viewer.status === 200 &&
        isDeepStrictEqual(viewer.body, { agents: [unreadThread("agent-pi")] }),
      [summary(unsupported), summary(listed), summary(viewer)],
    );
  }

  {
    const capabilities = [AGENT_THREAD_REQUESTS_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const listBody = { agentId: "agent-ada" };
    const unsupported = await call("POST", AGENT_THREAD_REQUESTS_ROUTES.list, { token: bobToken, json: listBody });
    const extraField = await call("POST", AGENT_THREAD_REQUESTS_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { ...listBody, taskId: "task-idle" },
    });
    const hiddenAgent = await call("POST", AGENT_THREAD_REQUESTS_ROUTES.list, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { agentId: "agent-pi" },
    });
    accessLevels = { revision: 26, everyone: { "agent-ada": "view" }, roles: [] };
    const viewerList = await call("POST", AGENT_THREAD_REQUESTS_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: listBody,
    });
    accessLevels = { revision: 27, everyone: {}, roles: [] };
    check(
      "the thread requests route without the capability, with an unknown field, of a hidden agent, or for a member who can only view is refused",
      errorIs(unsupported, 400, sourceText("error.team.threadRequestsUnsupported")) &&
        extraField.status === 400 &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(viewerList, 403, sourceText("error.team.agentViewOnly")),
      [summary(unsupported), summary(extraField), summary(hiddenAgent), summary(viewerList)],
    );
    const listed = await call("POST", AGENT_THREAD_REQUESTS_ROUTES.list, { token: bobToken, ...v9, json: listBody });
    const tasks = await call("POST", AGENT_TASKS_ROUTES.list, {
      token: bobToken,
      capabilities: [AGENT_TASKS_CAPABILITY],
      protocol: TEAM_PROTOCOL_V9,
      json: listBody,
    });
    check(
      "a member reads the open requests of each side thread, and the frozen task list does not carry them",
      listed.status === 200 &&
        isDeepStrictEqual(listed.body, {
          agentId: "agent-ada",
          threads: [
            {
              taskId: "task-idle",
              requests: [{ messageId: "message-asked", recipientAgentId: "agent-grace", status: "running" }],
            },
          ],
        }) &&
        tasks.status === 200 &&
        field(tasks.body, "tasks", 1, "id") === "task-idle" &&
        field(tasks.body, "tasks", 1, "awaitedReplies") === undefined,
      [summary(listed), summary(tasks)],
    );
    // Task sign-in holds and thread naming flags are not in the merged contracts, so their checks were removed in the 0.88 rebase.
  }

  {
    const capabilities = [AGENT_USAGE_LIMIT_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const move = { agentId: "agent-ada", provider: "claude", model: "claude-opus-4-1", reasoningEffort: "high" };
    const movesBefore = callsOf("updateAgentModel").length;
    const unsupported = await call("POST", AGENT_USAGE_LIMIT_ROUTES.list, { token: bobToken, json: {} });
    const extraField = await call("POST", AGENT_USAGE_LIMIT_ROUTES.switch, {
      token: bobToken,
      ...v9,
      json: { ...move, backupModels: null },
    });
    const hiddenAgent = await call("POST", AGENT_USAGE_LIMIT_ROUTES.switch, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { ...move, agentId: "agent-pi" },
    });
    accessLevels = { revision: 26, everyone: { "agent-ada": "chat" }, roles: [] };
    const chatOnly = await call("POST", AGENT_USAGE_LIMIT_ROUTES.switch, { token: bobToken, ...v9, json: move });
    accessLevels = { revision: 27, everyone: {}, roles: [] };
    const namedAccount = await call("POST", AGENT_USAGE_LIMIT_ROUTES.switch, {
      token: bobToken,
      ...v9,
      json: { ...move, providerAccountId: "a0123456789abcdef" },
    });
    check(
      "the usage limit routes without the capability, with an unknown field, of a hidden agent, for a member with only chat, or to a named account by a member are refused",
      errorIs(unsupported, 400, sourceText("error.team.usageLimitUnsupported")) &&
        extraField.status === 400 &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(chatOnly, 403, sourceText("error.team.agentManageDenied")) &&
        errorIs(namedAccount, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgentModel").length === movesBefore,
      [summary(unsupported), summary(extraField), summary(hiddenAgent), summary(chatOnly), summary(namedAccount)],
    );
    const listed = await call("POST", AGENT_USAGE_LIMIT_ROUTES.list, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: {},
    });
    check(
      "a member reads the usage limits without an agent or a model of a provider that the peer's protocol does not know",
      listed.status === 200 &&
        isDeepStrictEqual(field(listed.body, "usageLimits"), [{ agentId: "agent-ada", resetsAt: 1_900_000_000 }]) &&
        isDeepStrictEqual(field(listed.body, "usageLimitedModels"), [
          { provider: "claude", model: "claude-sonnet-4-5" },
        ]) &&
        isDeepStrictEqual(field(listed.body, "failedModels"), [
          { provider: "codex", model: "gpt-5", providerAccountId: "a0123456789abcdef" },
        ]),
      [summary(listed)],
    );
    const moved = await call("POST", AGENT_USAGE_LIMIT_ROUTES.switch, { token: bobToken, ...v9, json: move });
    const adminMoved = await call("POST", AGENT_USAGE_LIMIT_ROUTES.switch, {
      token: adaToken,
      ...v9,
      json: { ...move, providerAccountId: "a0123456789abcdef" },
    });
    check(
      "a member with manage access moves the agent at a usage limit on its provider's own sign-in, and an admin moves it to a named account",
      moved.status === 200 &&
        adminMoved.status === 200 &&
        isDeepStrictEqual(callsOf("updateAgentModel").slice(movesBefore), [
          [{ ...move, providerAccountId: null, leaveUsageLimit: true }],
          [{ ...move, providerAccountId: "a0123456789abcdef", leaveUsageLimit: true }],
        ]),
      [summary(moved), summary(adminMoved)],
    );
  }

  {
    const capabilities = [AGENT_PENDING_RUNTIME_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const change = { agentId: "agent-ada", provider: "grok", model: "grok-4", reasoningEffort: "high" };
    const changesBefore = callsOf("updateAgentRuntime").length;
    const unsupported = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, { token: bobToken, json: change });
    const hiddenAgent = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, {
      token: bobToken,
      capabilities,
      protocol: 6,
      json: { ...change, agentId: "agent-pi" },
    });
    const empty = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada" },
    });
    accessLevels = { revision: 28, everyone: { "agent-ada": "chat" }, roles: [] };
    const chatOnly = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, { token: bobToken, ...v9, json: change });
    accessLevels = { revision: 29, everyone: {}, roles: [] };
    const namedAccount = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, {
      token: bobToken,
      ...v9,
      json: { ...change, providerAccountId: "a0123456789abcdef" },
    });
    const named = agents.find((item) => item.id === "agent-ada");
    if (named) named.providerAccountId = "a0123456789abcdef";
    const ownSignInOnly = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", providerAccountId: "default" },
    });
    if (named) delete named.providerAccountId;
    check(
      "the runtime change route without the capability, with no change, of a hidden agent, for a member with only chat, or to another account by a member is refused",
      errorIs(unsupported, 400, sourceText("error.team.providersUnsupported")) &&
        empty.status === 400 &&
        errorIs(hiddenAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(chatOnly, 403, sourceText("error.team.agentManageDenied")) &&
        errorIs(namedAccount, 403, sourceText("error.team.adminRequired")) &&
        errorIs(ownSignInOnly, 403, sourceText("error.team.adminRequired")) &&
        callsOf("updateAgentRuntime").length === changesBefore,
      [
        summary(unsupported),
        summary(empty),
        summary(hiddenAgent),
        summary(chatOnly),
        summary(namedAccount),
        summary(ownSignInOnly),
      ],
    );
    const effortOnly = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, {
      token: bobToken,
      ...v9,
      json: { agentId: "agent-ada", reasoningEffort: "low" },
    });
    const ownSignIn = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, {
      token: bobToken,
      ...v9,
      json: { ...change, providerAccountId: "default" },
    });
    const adminChanged = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, {
      token: adaToken,
      ...v9,
      json: { ...change, providerAccountId: "a0123456789abcdef" },
    });
    const changed = await call("POST", AGENT_PENDING_RUNTIME_ROUTES.update, { token: bobToken, ...v9, json: change });
    check(
      "a member with manage access changes the runtime or the effort alone, and an admin names an account; the host may keep each change for the next turn",
      effortOnly.status === 200 &&
        ownSignIn.status === 200 &&
        adminChanged.status === 200 &&
        changed.status === 200 &&
        isDeepStrictEqual(callsOf("updateAgentRuntime").slice(changesBefore), [
          [{ agentId: "agent-ada", reasoningEffort: "low" }, true],
          [{ ...change, providerAccountId: null }, true],
          [{ ...change, providerAccountId: "a0123456789abcdef" }, true],
          [change, true],
        ]),
      [summary(effortOnly), summary(ownSignIn), summary(adminChanged), summary(changed)],
    );
    const pendingOf = (reply: Reply) => list(reply.body).find((item) => field(item, "id") === "agent-ada");
    const withCapability = await call("GET", TEAM_API_ROUTES.agents.all, { token: bobToken, ...v9 });
    const released = await call("GET", TEAM_API_ROUTES.agents.all, { token: bobToken, protocol: TEAM_PROTOCOL_V9 });
    check(
      "the agent list carries the change that waits only for a client with the capability",
      withCapability.status === 200 &&
        isDeepStrictEqual(field(pendingOf(withCapability), "pendingRuntime"), {
          provider: "grok",
          model: "grok-4",
          reasoningEffort: "high",
        }) &&
        released.status === 200 &&
        field(pendingOf(released), "pendingRuntime") === undefined,
      [summary(withCapability), summary(released)],
    );
    const ada = agents.find((item) => item.id === "agent-ada");
    if (ada) delete ada.pendingRuntime;
  }

  // Hermes import is explicit unavailable in the merged host, so its check block was removed in the 0.88 rebase.

  {
    const capabilities = [PROVIDER_DETECTION_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const settings = { enabled: true, addresses: ["http://10.0.0.5:8080/v1"], folders: [], hiddenIds: [] };
    const unsupported = await call("POST", PROVIDER_DETECTION_ROUTES.scanModelServers, { token: adaToken, json: {} });
    const member = await call("POST", PROVIDER_DETECTION_ROUTES.scanAgents, { token: bobToken, ...v9, json: {} });
    const memberSet = await call("POST", PROVIDER_DETECTION_ROUTES.updateSettings, {
      token: bobToken,
      ...v9,
      json: settings,
    });
    const badEntry = await call("POST", PROVIDER_DETECTION_ROUTES.updateSettings, {
      token: adaToken,
      ...v9,
      json: { ...settings, addresses: ["not an address"] },
    });
    check(
      "the detection routes without the capability, for a member who is not an owner or admin, or with an entry that is not valid are refused",
      errorIs(unsupported, 400, sourceText("error.team.providerDetectionUnsupported")) &&
        errorIs(member, 403, sourceText("error.team.adminRequired")) &&
        errorIs(memberSet, 403, sourceText("error.team.adminRequired")) &&
        badEntry.status === 400 &&
        callsOf("scanModelServers").length === 0 &&
        callsOf("scanAgents").length === 0 &&
        callsOf("setDetectionSettings").length === 0,
      [summary(unsupported), summary(member), summary(memberSet), summary(badEntry)],
    );
    const read = await call("POST", PROVIDER_DETECTION_ROUTES.settings, { token: adaToken, ...v9, json: {} });
    const updated = await call("POST", PROVIDER_DETECTION_ROUTES.updateSettings, {
      token: adaToken,
      ...v9,
      json: settings,
    });
    const servers = await call("POST", PROVIDER_DETECTION_ROUTES.scanModelServers, {
      token: adaToken,
      ...v9,
      json: {},
    });
    const found = await call("POST", PROVIDER_DETECTION_ROUTES.scanAgents, { token: adaToken, ...v9, json: {} });
    const discover = {
      baseUrl: "http://127.0.0.1:11434/v1",
      apiKey: "sk-detection-secret",
      headers: [{ name: "X-Team", value: "header-secret" }],
    };
    const models = await call("POST", PROVIDER_DETECTION_ROUTES.discoverModels, {
      token: adaToken,
      ...v9,
      json: discover,
    });
    const answers = JSON.stringify([read.body, updated.body, servers.body, found.body, models.body]);
    check(
      "an admin reads and sets where the host looks, scans its model servers and agents, and lists the models of one address; no answer carries a key or a header value",
      read.status === 200 &&
        isDeepStrictEqual(read.body, { enabled: true, addresses: [], folders: [], hiddenIds: [] }) &&
        updated.status === 200 &&
        isDeepStrictEqual(updated.body, settings) &&
        isDeepStrictEqual(callsOf("setDetectionSettings"), [[settings]]) &&
        servers.status === 200 &&
        isDeepStrictEqual(servers.body, { servers: [DETECTED_SERVER] }) &&
        found.status === 200 &&
        isDeepStrictEqual(found.body, { agents: [DETECTED_AGENT] }) &&
        models.status === 200 &&
        isDeepStrictEqual(models.body, { models: [{ id: "llama3" }] }) &&
        isDeepStrictEqual(callsOf("discoverModels"), [[discover]]) &&
        !answers.includes("sk-detection-secret") &&
        !answers.includes("header-secret"),
      [summary(read), summary(updated), summary(servers), summary(found), summary(models)],
    );
  }

  {
    const capabilities = [BACKGROUND_PROCESSES_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const unsupported = await call("POST", BACKGROUND_PROCESSES_ROUTES.list, { token: adaToken, json: {} });
    const member = await call("POST", BACKGROUND_PROCESSES_ROUTES.list, { token: bobToken, ...v9, json: {} });
    const memberStop = await call("POST", BACKGROUND_PROCESSES_ROUTES.stop, {
      token: bobToken,
      ...v9,
      json: { id: "4242-1700000000" },
    });
    check(
      "the program routes without the capability, and for a member who is not an owner or admin, are refused",
      errorIs(unsupported, 400, sourceText("error.team.backgroundProcessesUnsupported")) &&
        member.status === 403 &&
        memberStop.status === 403 &&
        callsOf("listBackgroundProcesses").length === 0 &&
        callsOf("stopBackgroundProcess").length === 0,
      [summary(unsupported), summary(member), summary(memberStop)],
    );
    const listed = await call("POST", BACKGROUND_PROCESSES_ROUTES.list, { token: adaToken, ...v9, json: {} });
    const programs = list(field(listed.body, "processes"));
    const command = String(field(programs[0], "command"));
    check(
      "an admin lists the programs with the redacted command cut to the contract limit, and no environment",
      listed.status === 200 &&
        programs.length === 1 &&
        command.length === BACKGROUND_PROCESS_COMMAND_LIMIT &&
        command.includes("[redacted]") &&
        isDeepStrictEqual(Object.keys(programs[0] ?? {}).sort(), [
          "agentId",
          "command",
          "id",
          "pid",
          "ports",
          "startedAt",
        ]) &&
        !listed.text.includes(FAKE_SECRET),
      summary(listed),
    );
    const stopped = await call("POST", BACKGROUND_PROCESSES_ROUTES.stop, {
      token: adaToken,
      ...v9,
      json: { id: "4242-1700000000" },
    });
    check(
      "an admin stops one program by its id",
      stopped.status === 200 &&
        isDeepStrictEqual(stopped.body, {}) &&
        isDeepStrictEqual(callsOf("stopBackgroundProcess"), [["4242-1700000000"]]),
      summary(stopped),
    );
  }

  {
    const capabilities = [ROUTINES_ONCE_CAPABILITY, CHANNEL_CHATS_CAPABILITY];
    const v9 = { capabilities, protocol: TEAM_PROTOCOL_V9 };
    const agentOwner = { kind: "agent", id: "agent-ada" };
    const channelOwner = { kind: "channel", id: "channel-once" };
    const launch = { kind: "once", date: "2026-12-05", time: "10:00" };
    const newRoutine = (name: string) => ({
      name,
      instruction: "Check the release.",
      active: true,
      timezone: "Europe/Warsaw",
      schedule: launch,
    });
    const ids = (value: Json | undefined) => list(value).map((routine) => field(routine, "id"));
    const onceIds = (reply: Reply) => ids(field(reply.body, "routines"));
    const saved = (method: string) => parseJson(JSON.stringify(callsOf(method)));

    const unsupported = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      json: { owner: agentOwner },
    });
    const unsupportedCreate = await call("POST", ROUTINES_ONCE_ROUTES.create, {
      token: adaToken,
      protocol: TEAM_PROTOCOL_V9,
      json: { owner: agentOwner, ...newRoutine("No capability") },
    });
    check(
      "the once routes without the capability get 400 routinesOnceUnsupported, and the host saves nothing",
      errorIs(unsupported, 400, sourceText("error.team.routinesOnceUnsupported")) &&
        errorIs(unsupportedCreate, 400, sourceText("error.team.routinesOnceUnsupported")) &&
        callsOf("createRoutine").length === 0,
      [summary(unsupported), summary(unsupportedCreate)],
    );

    const ownerList = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: owner.sessionToken,
      ...v9,
      json: { owner: agentOwner },
    });
    const releasedList = await call("GET", TEAM_API_ROUTES.agent.routines("agent-ada"), { token: owner.sessionToken });
    check(
      "the owner lists only the `once` routine of the agent, with its place, and the released list still leaves it out",
      ownerList.status === 200 &&
        isDeepStrictEqual(onceIds(ownerList), ["routine-once"]) &&
        field(ownerList.body, "routines", 0, "runIn") === "chat" &&
        field(ownerList.body, "routines", 0, "trigger", "schedule", "kind") === "once" &&
        releasedList.status === 200 &&
        isDeepStrictEqual(ids(releasedList.body), ["routine-ada"]),
      [summary(ownerList), summary(releasedList)],
    );

    const created = await call("POST", ROUTINES_ONCE_ROUTES.create, {
      token: adaToken,
      ...v9,
      json: { owner: agentOwner, ...newRoutine("Release check"), runIn: "thread" },
    });
    const releasedCreate = await call("POST", ROUTINES_ONCE_ROUTES.create, {
      token: adaToken,
      ...v9,
      json: { owner: agentOwner, ...newRoutine("Daily check"), schedule: { kind: "daily", time: "08:00" } },
    });
    const createdId = String(field(created.body, "routine", "id"));
    check(
      "an admin creates a `once` routine of the agent in its own thread, and the create route refuses a released schedule",
      created.status === 201 &&
        isDeepStrictEqual(field(created.body, "routine", "trigger", "schedule"), launch) &&
        field(created.body, "routine", "runIn") === "thread" &&
        releasedCreate.status === 400 &&
        isDeepStrictEqual(saved("createRoutine"), [
          [{ agentId: "agent-ada", ...newRoutine("Release check"), runIn: "thread" }],
        ]),
      [summary(created), summary(releasedCreate), saved("createRoutine")],
    );

    const toDaily = await call("POST", ROUTINES_ONCE_ROUTES.update, {
      token: owner.sessionToken,
      ...v9,
      json: { owner: agentOwner, id: createdId, name: "Release report", schedule: { kind: "daily", time: "07:30" } },
    });
    const onceAfterDaily = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: adaToken,
      ...v9,
      json: { owner: agentOwner },
    });
    const releasedAfterDaily = await call("GET", TEAM_API_ROUTES.agent.routines("agent-ada"), { token: adaToken });
    const backToOnce = await call("POST", ROUTINES_ONCE_ROUTES.update, {
      token: adaToken,
      ...v9,
      json: { owner: agentOwner, id: createdId, schedule: { kind: "once", date: "2026-12-06", time: "11:00" } },
    });
    const onceAfterOnce = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: adaToken,
      ...v9,
      json: { owner: agentOwner },
    });
    const missing = await call("POST", ROUTINES_ONCE_ROUTES.update, {
      token: adaToken,
      ...v9,
      json: { owner: agentOwner, id: "routine-none", name: "Gone" },
    });
    check(
      "the owner moves the new routine to a daily schedule and an admin moves it back to `once`; both lists follow, and an unknown routine gets 400 routineGone",
      toDaily.status === 200 &&
        field(toDaily.body, "routine", "name") === "Release report" &&
        field(toDaily.body, "routine", "trigger", "schedule", "kind") === "daily" &&
        isDeepStrictEqual(onceIds(onceAfterDaily), ["routine-once"]) &&
        isDeepStrictEqual(ids(releasedAfterDaily.body), ["routine-ada", createdId]) &&
        backToOnce.status === 200 &&
        field(backToOnce.body, "routine", "name") === "Release report" &&
        isDeepStrictEqual(field(backToOnce.body, "routine", "trigger", "schedule"), {
          kind: "once",
          date: "2026-12-06",
          time: "11:00",
        }) &&
        isDeepStrictEqual(onceIds(onceAfterOnce), ["routine-once", createdId]) &&
        errorIs(missing, 400, sourceText("error.backend.routineGone")),
      [summary(toDaily), summary(releasedAfterDaily), summary(backToOnce), summary(onceAfterOnce), summary(missing)],
    );

    const channels = channelService;
    const channelPort = channelHost?.port;
    assert.ok(channels && channelPort, "The channel host of the channel picture check does not run.");
    channels.store.update(
      channels.store.create("channel-once", {
        name: "once",
        title: "",
        instructions: "",
        members: [{ agentId: "agent-ada" }],
        leadAgentId: null,
      }),
    );
    const onChannels = { ...v9, base: `http://127.0.0.1:${channelPort}` };

    const updatesBefore = callsOf("updateRoutine").length;
    accessLevels = { revision: 30, everyone: { "agent-ada": "view" }, roles: [] };
    const viewerList = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { owner: agentOwner },
    });
    const viewerCreate = await call("POST", ROUTINES_ONCE_ROUTES.create, {
      token: bobToken,
      ...v9,
      json: { owner: agentOwner, ...newRoutine("Viewer check") },
    });
    const viewerUpdate = await call("POST", ROUTINES_ONCE_ROUTES.update, {
      token: bobToken,
      ...v9,
      json: { owner: agentOwner, id: "routine-once", name: "Viewer check" },
    });
    accessLevels = { revision: 31, everyone: { "agent-ada": "none" }, roles: [] };
    const blockedAgent = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: bobToken,
      ...v9,
      json: { owner: agentOwner },
    });
    const blockedChannel = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: bobToken,
      ...onChannels,
      json: { owner: channelOwner },
    });
    accessLevels = { revision: 32, everyone: {}, roles: [] };
    check(
      "a member who can only view the agent reads its `once` routines and gets 403 agentManageDenied on a save; a member without access gets 404 for the agent and for a channel of only that agent",
      viewerList.status === 200 &&
        isDeepStrictEqual(onceIds(viewerList), ["routine-once", createdId]) &&
        errorIs(viewerCreate, 403, sourceText("error.team.agentManageDenied")) &&
        errorIs(viewerUpdate, 403, sourceText("error.team.agentManageDenied")) &&
        errorIs(blockedAgent, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(blockedChannel, 404, sourceText("error.backend.channelNotFound")) &&
        callsOf("createRoutine").length === 1 &&
        callsOf("updateRoutine").length === updatesBefore,
      [
        summary(viewerList),
        summary(viewerCreate),
        summary(viewerUpdate),
        summary(blockedAgent),
        summary(blockedChannel),
      ],
    );

    const noChannels = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: adaToken,
      ...v9,
      json: { owner: channelOwner },
    });
    const noChannelChats = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: adaToken,
      ...onChannels,
      capabilities: [ROUTINES_ONCE_CAPABILITY],
      json: { owner: channelOwner },
    });
    check(
      "a channel on a host without channels, or from a client without channel-chats-v1, gets 400 channelsUnsupported",
      errorIs(noChannels, 400, sourceText("error.team.channelsUnsupported")) &&
        errorIs(noChannelChats, 400, sourceText("error.team.channelsUnsupported")),
      [summary(noChannels), summary(noChannelChats)],
    );

    const channelList = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: owner.sessionToken,
      ...onChannels,
      json: { owner: channelOwner },
    });
    const channelReleased = await call("POST", CHANNEL_ROUTES.routines, {
      token: owner.sessionToken,
      ...onChannels,
      json: { channelId: "channel-once" },
    });
    check(
      "the owner lists only the `once` routine of the channel, and the released channel list still leaves it out",
      channelList.status === 200 &&
        isDeepStrictEqual(onceIds(channelList), ["channel-routine-once"]) &&
        field(channelList.body, "routines", 0, "runIn") === undefined &&
        channelReleased.status === 200 &&
        isDeepStrictEqual(ids(channelReleased.body), ["channel-routine-daily"]),
      [summary(channelList), summary(channelReleased)],
    );

    const channelCreated = await call("POST", ROUTINES_ONCE_ROUTES.create, {
      token: adaToken,
      ...onChannels,
      json: { owner: channelOwner, ...newRoutine("Release post") },
    });
    const memberCreated = await call("POST", ROUTINES_ONCE_ROUTES.create, {
      token: bobToken,
      ...onChannels,
      json: { owner: channelOwner, ...newRoutine("Member post") },
    });
    const channelCreatedId = String(field(channelCreated.body, "routine", "id"));
    const memberCreatedId = String(field(memberCreated.body, "routine", "id"));
    const channelUpdated = await call("POST", ROUTINES_ONCE_ROUTES.update, {
      token: owner.sessionToken,
      ...onChannels,
      json: {
        owner: channelOwner,
        id: channelCreatedId,
        name: "Release notes",
        schedule: { kind: "daily", time: "12:00" },
      },
    });
    const channelMissing = await call("POST", ROUTINES_ONCE_ROUTES.update, {
      token: adaToken,
      ...onChannels,
      json: { owner: channelOwner, id: "channel-routine-none", name: "Gone" },
    });
    const channelOnceAfter = await call("POST", ROUTINES_ONCE_ROUTES.list, {
      token: adaToken,
      ...onChannels,
      json: { owner: channelOwner },
    });
    const channelReleasedAfter = await call("POST", CHANNEL_ROUTES.routines, {
      token: adaToken,
      ...onChannels,
      json: { channelId: "channel-once" },
    });
    check(
      "an admin, and a member who sees the channel, create `once` routines of the channel; the owner moves one to a daily schedule; both lists follow, and an unknown routine gets 400 routineGone",
      channelCreated.status === 201 &&
        isDeepStrictEqual(field(channelCreated.body, "routine", "trigger", "schedule"), launch) &&
        memberCreated.status === 201 &&
        channelUpdated.status === 200 &&
        field(channelUpdated.body, "routine", "name") === "Release notes" &&
        field(channelUpdated.body, "routine", "trigger", "schedule", "kind") === "daily" &&
        errorIs(channelMissing, 400, sourceText("error.backend.routineGone")) &&
        isDeepStrictEqual(onceIds(channelOnceAfter), ["channel-routine-once", memberCreatedId]) &&
        isDeepStrictEqual(ids(channelReleasedAfter.body), ["channel-routine-daily", channelCreatedId]) &&
        isDeepStrictEqual(saved("createChannelRoutine"), [
          [{ channelId: "channel-once", ...newRoutine("Release post") }],
          [{ channelId: "channel-once", ...newRoutine("Member post") }],
        ]),
      [
        summary(channelCreated),
        summary(memberCreated),
        summary(channelUpdated),
        summary(channelMissing),
        summary(channelOnceAfter),
        summary(channelReleasedAfter),
      ],
    );
  }

  {
    const loggedBefore = logged.length;
    const status = await call("GET", TEAM_API_ROUTES.agents.status, { token: bobToken });
    const newLines = logged.slice(loggedBefore);
    check(
      "an unexpected service error gets 500 requestFailed without its detail",
      errorIs(status, 500, sourceText("error.team.requestFailed")) && !status.text.includes(FAKE_SECRET),
      summary(status),
    );
    check(
      "the unexpected error is logged once with the secret redacted",
      newLines.some((line) => line.includes("Team API request failed")) &&
        newLines.every((line) => !line.includes(FAKE_SECRET)) &&
        newLines.some((line) => line.includes("[redacted]")),
      { lines: newLines.length },
    );
  }

  {
    const route = VOICE_TRANSCRIPTION_ROUTES.transcribe;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, {
      protocol: TEAM_PROTOCOL_V10,
      headers: teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES),
    });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises voice-transcription-v1 to a protocol 10 peer only",
      decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(VOICE_TRANSCRIPTION_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(VOICE_TRANSCRIPTION_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const wav = (samples: number) => {
      const bytes = new Uint8Array(44 + samples * 2);
      const view = new DataView(bytes.buffer);
      bytes.set(new TextEncoder().encode("RIFF"), 0);
      view.setUint32(4, bytes.byteLength - 8, true);
      bytes.set(new TextEncoder().encode("WAVEfmt "), 8);
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, 16_000, true);
      view.setUint32(28, 32_000, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      bytes.set(new TextEncoder().encode("data"), 36);
      view.setUint32(40, samples * 2, true);
      return bytes;
    };
    const transcribed = () => callsOf("transcribe").length;
    const options = { token: bobToken, protocol: TEAM_PROTOCOL_V10, capabilities: [VOICE_TRANSCRIPTION_CAPABILITY] };
    const unsupported = await call("POST", route, { token: bobToken, bytes: wav(1_600) });
    const invalid = await call("POST", route, { ...options, bytes: new Uint8Array(100) });
    const tooLong = await rawCall(route, bobToken, VOICE_AUDIO_LIMITS.maximumWavBytes + 1, null, options);
    check(
      "a recording without voice-transcription-v1, one that is not a 16 kHz WAV, or one over 120 s is not transcribed",
      unsupported.status === 400 &&
        invalid.status === 400 &&
        tooLong.status === 413 &&
        typeof field(tooLong.body, "error") === "string" &&
        transcribed() === 0,
      [summary(unsupported), summary(invalid), tooLong],
    );
    const heard = await call("POST", route, { ...options, bytes: wav(1_600) });
    const preparing = await call("POST", route, { ...options, bytes: wav(0) });
    const notSetUp = await call("POST", route, { ...options, bytes: wav(1) });
    check(
      "a member's recording comes back as text, and a host with no model ready or set up answers 409 with the sentence",
      heard.status === 200 &&
        isDeepStrictEqual(heard.body, { text: "heard 3200 bytes" }) &&
        errorIs(preparing, 409, "The voice model is still preparing.") &&
        errorIs(notSetUp, 409, "Voice transcription is not set up on this host.") &&
        isDeepStrictEqual(
          callsOf("transcribe").map((args) => args[0]),
          [3_244, 44, 46],
        ),
      [summary(heard), summary(preparing), summary(notSetUp), callsOf("transcribe")],
    );
  }

  {
    const v10 = { protocol: TEAM_PROTOCOL_V10, capabilities: [CLIENT_BROWSER_CAPABILITY] };
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, {
      protocol: TEAM_PROTOCOL_V10,
      headers: teamCapabilityHeaders(TEAM_PROTOCOL_V10, TEAM_CURRENT_CAPABILITIES),
    });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    check(
      "the host advertises client-browser-v1 to a protocol 10 peer only",
      decodeTeamProtocolSupportExpanded(compatibility.body).capabilities.includes(CLIENT_BROWSER_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(CLIENT_BROWSER_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const tab = { id: "41", url: "https://example.com/", title: "Example", active: true };
    const unsupported = await call("POST", CLIENT_BROWSER_ROUTES.presence, {
      token: bobToken,
      json: { sharing: true, tabs: [tab] },
    });
    const tooMany = await call("POST", CLIENT_BROWSER_ROUTES.presence, {
      token: bobToken,
      ...v10,
      json: { sharing: true, tabs: Array.from({ length: 51 }, (_, index) => ({ ...tab, id: String(index) })) },
    });
    const badTab = await call("POST", CLIENT_BROWSER_ROUTES.presence, {
      token: bobToken,
      ...v10,
      json: { sharing: true, tabs: [{ ...tab, id: "41:x" }] },
    });
    check(
      "a presence without client-browser-v1, with more than 50 tabs, or with a bad tab id shares nothing",
      unsupported.status === 400 &&
        tooMany.status === 400 &&
        badTab.status === 400 &&
        clientBrowser.tabs(bobId) === null,
      [summary(unsupported), summary(tooMany), summary(badTab)],
    );

    const openChromeSocket = async (token: string, capabilities: string[]) => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
        TEAM_PROTOCOL_V1_WEBSOCKET,
        `openbot-token.${token}`,
      ]);
      const events: ClientBrowserCommandEvent[] = [];
      const waiters = new Set<() => void>();
      let declared = false;
      socket.addEventListener("message", (message) => {
        const value = JSON.parse(String(message.data));
        if (isDynamicRecord(value) && value.type === "chat-colors-changed") declared = true;
        const event = clientBrowserCommandEvent(value);
        if (event) events.push(event);
        for (const wake of waiters) wake();
      });
      await new Promise<void>((resolveOpen, reject) => {
        socket.addEventListener("open", () => resolveOpen(), { once: true });
        socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
      });
      const until = (ready: () => boolean) =>
        new Promise<boolean>((resolveReady) => {
          if (ready()) return resolveReady(true);
          const timer = setTimeout(() => {
            waiters.delete(wake);
            resolveReady(false);
          }, 5_000);
          const wake = () => {
            if (!ready()) return;
            clearTimeout(timer);
            waiters.delete(wake);
            resolveReady(true);
          };
          waiters.add(wake);
        });
      socket.send(
        JSON.stringify({
          type: "agent-event-scope",
          includeConversations: false,
          capabilities: [CHAT_COLORS_CAPABILITY, ...capabilities],
        }),
      );
      const ready = await until(() => declared);
      return { socket, events, ready, until };
    };
    const bobSocket = await openChromeSocket(bobToken, [CLIENT_BROWSER_CAPABILITY]);
    const bobOld = await openChromeSocket(bobToken, []);
    const adaSocket = await openChromeSocket(adaToken, [CLIENT_BROWSER_CAPABILITY]);
    const shared = await call("POST", CLIENT_BROWSER_ROUTES.presence, {
      token: bobToken,
      ...v10,
      json: { sharing: true, tabs: [tab] },
    });
    const listed = withClientTabs({ success: true, contentItems: [] }, clientBrowser, [bobId]);
    const groupListed = withClientTabs({ success: true, contentItems: [] }, clientBrowser, [adaId, bobId]);
    const listedText = listed.contentItems[0]?.type === "inputText" ? listed.contentItems[0].text : "";
    const chromeTabs = list(field(parseJson(listedText), "chromeTabs"));
    const chromeTabId = field(chromeTabs[0] ?? null, "id");
    check(
      "a member shares tabs; list_tabs of a turn that only the member requested shows them as chrome: tabs, and a turn of many people shows none",
      bobSocket.ready &&
        bobOld.ready &&
        adaSocket.ready &&
        shared.status === 200 &&
        isDeepStrictEqual(
          clientBrowser.tabs(bobId)?.map((shared) => shared.tabs),
          [[tab]],
        ) &&
        clientBrowser.tabs(adaId) === null &&
        chromeTabs.length === 1 &&
        groupListed.contentItems.length === 0 &&
        typeof chromeTabId === "string" &&
        /^chrome:[0-9a-f]{8}:[0-9a-f]{6}:41$/u.test(chromeTabId),
      [summary(shared), listedText],
    );
    assert.ok(typeof chromeTabId === "string", "The shared tab is not listed.");
    const fromChrome = await call("POST", AGENT_THREAD_REPLIES_ROUTES.send, {
      token: bobToken,
      capabilities: [AGENT_HIDDEN_CAPABILITY, AGENT_THREAD_REPLIES_CAPABILITY],
      json: {
        agentId: "agent-ada",
        taskId: "task-1",
        text: "From my Chrome",
        attachmentDraftIds: [],
        replyToMessageId: "message-7",
        clientMessageId: "client-chrome",
      },
    });
    check(
      "a message from a session that shares Chrome tabs reaches the agent as from Chrome, and the earlier ones did not",
      fromChrome.status === 202 &&
        isDeepStrictEqual(
          callsOf("taskMessageFromChrome").map((args) => args[0]),
          ["agent-ada"],
        ),
      [summary(fromChrome), callsOf("taskMessageFromChrome")],
    );

    const clientUse: string[] = [];
    reportMemberUse = (memberId, client) => clientUse.push(`use:${memberId === bobId ? "bob" : memberId}:${client}`);
    reportClientMessage = (client) => clientUse.push(`message:${client}`);
    const replyFrom = (client: string | null, clientMessageId = `client-kind-${client ?? "none"}`) =>
      call("POST", AGENT_THREAD_REPLIES_ROUTES.send, {
        token: bobToken,
        capabilities: [AGENT_HIDDEN_CAPABILITY, AGENT_THREAD_REPLIES_CAPABILITY],
        ...(client ? { headers: { [TEAM_CLIENT_KIND_HEADER]: client } } : {}),
        json: {
          agentId: "agent-ada",
          taskId: "task-1",
          text: "Which app?",
          attachmentDraftIds: [],
          replyToMessageId: "message-7",
          clientMessageId,
        },
      });
    const clientReplies = [
      await replyFrom("phone"),
      await replyFrom(null),
      await replyFrom("tv"),
      await replyFrom("phone"),
    ];
    reportMemberUse = () => undefined;
    reportClientMessage = () => undefined;
    check(
      "a message counts once for the app that sent it, a resent message does not count again, and a message from an old or unknown app counts as other",
      clientReplies.every((reply) => reply.status === 202) &&
        isDeepStrictEqual(clientUse, [
          "use:bob:phone",
          "message:phone",
          "use:bob:other",
          "message:other",
          "use:bob:other",
          "message:other",
          "use:bob:phone",
        ]),
      [clientReplies.map(summary), clientUse],
    );

    const agent = { id: "agent-ada", name: "Ada" };
    const runTool = (requesters: string[], tool: string, args: unknown) =>
      Effect.runPromise(runClientBrowserTool(clientBrowser, requesters, agent, tool, args));
    const text = (result: { contentItems: { type: string; text?: string }[] }) =>
      result.contentItems.map((item) => item.text ?? "").join("\n");
    const clicked = runTool([bobId], "click", { tabId: chromeTabId, target: { kind: "text", text: "More" } });
    const delivered = await bobSocket.until(() => bobSocket.events.length === 1);
    const command = bobSocket.events[0];
    check(
      "a click on a shared tab reaches only the member's own session that reads client-browser-v1",
      delivered &&
        isDeepStrictEqual(command && { ...command, id: "" }, {
          type: "client-browser-command",
          id: "",
          agentId: "agent-ada",
          agentName: "Ada",
          command: { kind: "click", tabId: "41", target: { text: "More" } },
        }) &&
        bobOld.events.length === 0 &&
        adaSocket.events.length === 0,
      [bobSocket.events, bobOld.events, adaSocket.events],
    );
    assert.ok(command, "The command did not arrive.");
    const answer = { id: command.id, ok: true, result: { text: "clicked", image: null, tab: null } };
    const foreign = await call("POST", CLIENT_BROWSER_ROUTES.result, { token: adaToken, ...v10, json: answer });
    const answered = await call("POST", CLIENT_BROWSER_ROUTES.result, { token: bobToken, ...v10, json: answer });
    const clickResult = await clicked;
    const late = await call("POST", CLIENT_BROWSER_ROUTES.result, { token: bobToken, ...v10, json: answer });
    check(
      "another member cannot answer a command; the member's result ends the tool call, and a late result is refused",
      foreign.status === 404 &&
        answered.status === 200 &&
        clickResult.success &&
        text(clickResult) === "clicked" &&
        late.status === 404,
      [summary(foreign), summary(answered), clickResult, summary(late)],
    );

    const screenshot = runTool([bobId], "screenshot", { tabId: chromeTabId });
    await bobSocket.until(() => bobSocket.events.length === 2);
    const denied = await call("POST", CLIENT_BROWSER_ROUTES.result, {
      token: bobToken,
      ...v10,
      json: { id: bobSocket.events[1]?.id, ok: false, error: "", code: "denied" },
    });
    const deniedResult = await screenshot;
    const unanswered = runTool([bobId], "snapshot", { tabId: chromeTabId });
    await bobSocket.until(() => bobSocket.events.length === 3);
    const askReason = "The person did not answer in time. Ask the person in the chat first.";
    const askTimedOut = await call("POST", CLIENT_BROWSER_ROUTES.result, {
      token: bobToken,
      ...v10,
      json: { id: bobSocket.events[2]?.id, ok: false, error: askReason, code: "timeout" },
    });
    const unansweredResult = await unanswered;
    const queuedTooLong = runTool([bobId], "snapshot", { tabId: chromeTabId });
    await bobSocket.until(() => bobSocket.events.length === 4);
    const extensionLate = await call("POST", CLIENT_BROWSER_ROUTES.result, {
      token: bobToken,
      ...v10,
      json: {
        id: bobSocket.events[3]?.id,
        ok: false,
        error: "The command took too long, and the agent was told that it did not run.",
        code: "timeout",
      },
    });
    const queuedTooLongResult = await queuedTooLong;
    const timedOut = await runTool([bobId], "snapshot", { tabId: chromeTabId });
    check(
      "a denied command, a command whose approval nobody answered, and a command with no answer end the tool call with their own reason",
      denied.status === 200 &&
        !deniedResult.success &&
        text(deniedResult).includes("denied") &&
        askTimedOut.status === 200 &&
        !unansweredResult.success &&
        text(unansweredResult) === askReason &&
        extensionLate.status === 200 &&
        !queuedTooLongResult.success &&
        text(queuedTooLongResult).includes("sent no answer in time") &&
        !timedOut.success &&
        text(timedOut).includes("sent no answer in time") &&
        isDeepStrictEqual(
          bobSocket.events.map((event) => event.command.kind),
          ["click", "screenshot", "snapshot", "snapshot", "snapshot"],
        ),
      [deniedResult, unansweredResult, queuedTooLongResult, timedOut, bobSocket.events.map((event) => event.command)],
    );

    const script = await runTool([bobId], "hover", { tabId: chromeTabId, target: { kind: "text", text: "More" } });
    const role = await runTool([bobId], "click", { tabId: chromeTabId, target: { kind: "role", role: "button" } });
    const notRequester = await runTool([adaId], "snapshot", { tabId: chromeTabId });
    const groupTurn = await runTool([adaId, bobId], "snapshot", { tabId: chromeTabId });
    const otherChrome = await runTool([bobId], "snapshot", {
      tabId: chromeTabId.replace(/:[0-9a-f]{6}:/u, ":000000:"),
    });
    const httpOnly = await runTool([bobId], "open", { url: "file:///etc/hosts", browser: "chrome" });
    check(
      "a tool that Chrome tabs do not take, a role target, a person who did not request the turn, a turn of many people, a Chrome that is not shared, or a file URL sends no command",
      !script.success &&
        text(script).startsWith("On a Chrome tab, use only") &&
        !role.success &&
        !notRequester.success &&
        text(notRequester).startsWith("No Chrome tabs are shared in this turn") &&
        !groupTurn.success &&
        text(groupTurn).startsWith("No Chrome tabs are shared in this turn") &&
        !otherChrome.success &&
        text(otherChrome).startsWith("The tab is not shared now") &&
        !httpOnly.success &&
        bobSocket.events.length === 5,
      [script, role, notRequester, groupTurn, otherChrome, httpOnly],
    );

    const answerCommand = async (
      index: number,
      answer: { ok: true; result: Json } | { ok: false; error: string; code: string },
    ) => {
      await bobSocket.until(() => bobSocket.events.length > index);
      const event = bobSocket.events[index];
      assert.ok(event, `Chrome command ${index} did not arrive.`);
      await call("POST", CLIENT_BROWSER_ROUTES.result, { token: bobToken, ...v10, json: { id: event.id, ...answer } });
      return event.command;
    };
    const page = (pageText: string, pageTab: Json = null) => ({
      ok: true as const,
      result: { text: pageText, image: null, tab: pageTab },
    });
    const navigateFrom = bobSocket.events.length;
    const navigating = runTool([bobId], "navigate", { tabId: chromeTabId, url: "https://example.com/next" });
    const navigateCommands = [
      await answerCommand(navigateFrom, page("Navigated.", tab)),
      await answerCommand(navigateFrom + 1, page('[e1] button "Next page"')),
    ];
    const navigated = await navigating;
    const opening = runTool([bobId], "open", { url: "https://example.com/new", browser: "chrome" });
    const newTab = { id: "42", url: "https://example.com/new", title: "New", active: true };
    const openCommands = [
      await answerCommand(navigateFrom + 2, page("Opened.", newTab)),
      await answerCommand(navigateFrom + 3, page('[e2] link "Docs"')),
    ];
    const opened = await opening;
    check(
      "open and navigate on Chrome return the page snapshot in the same tool call, and open reads its new tab",
      navigated.success &&
        text(navigated).includes('[e1] button "Next page"') &&
        opened.success &&
        text(opened).includes('[e2] link "Docs"') &&
        isDeepStrictEqual(
          [...navigateCommands, ...openCommands].map((sent) => [sent.kind, "tabId" in sent ? sent.tabId : null]),
          [
            ["navigate", "41"],
            ["snapshot", "41"],
            ["open", null],
            ["snapshot", "42"],
          ],
        ),
      [navigated, opened, navigateCommands, openCommands],
    );

    const clickFrom = bobSocket.events.length;
    const clickAndRead = runTool([bobId], "click", {
      tabId: chromeTabId,
      target: { kind: "text", text: "More" },
      snapshot: true,
    });
    await answerCommand(clickFrom, page("Clicked More."));
    await answerCommand(clickFrom + 1, { ok: false, error: "The page did not answer.", code: "failed" });
    const clickedButNoRead = await clickAndRead;
    check(
      "a click whose snapshot fails still reports the click as done, with the snapshot error",
      clickedButNoRead.success &&
        text(clickedButNoRead).includes("Clicked More.") &&
        text(clickedButNoRead).includes("snapshotError"),
      clickedButNoRead,
    );

    const scriptFrom = bobSocket.events.length;
    const scripted = runTool([bobId], "run_script", {
      tabId: chromeTabId,
      script: [
        'await click(text("More"));',
        'await type("#q", "eggs");',
        "const read = await snapshot();",
        "try { await evaluate(() => 1); } catch (error) { log(String(error)); }",
        "return read.length;",
      ].join("\n"),
    });
    const scriptCommands = [
      await answerCommand(scriptFrom, page("Clicked More.")),
      await answerCommand(scriptFrom + 1, page("Typed 4 characters.")),
      await answerCommand(scriptFrom + 2, page('results page [e3] link "Eggs"')),
    ];
    const scriptResult = await scripted;
    const scriptSummary = parseJson(
      scriptResult.contentItems[0]?.type === "inputText" ? scriptResult.contentItems[0].text : "",
    );
    const scriptLog = list(field(scriptSummary, "log")).join(" ");
    check(
      "run_script on a Chrome tab sends each step as a Chrome command, refuses a step Chrome does not take, and reuses its last snapshot as the final read",
      scriptResult.success &&
        field(scriptSummary, "status") === "completed" &&
        field(scriptSummary, "value") === 'results page [e3] link "Eggs"'.length &&
        scriptLog.includes("a script can use") &&
        text(scriptResult).includes('[e3] link "Eggs"') &&
        isDeepStrictEqual(
          scriptCommands.map((sent) => sent.kind),
          ["click", "type", "snapshot"],
        ) &&
        bobSocket.events.length === scriptFrom + 3,
      [scriptResult, scriptCommands],
    );

    const sleepFrom = bobSocket.events.length;
    const sleptScript = runTool([bobId], "run_script", {
      tabId: chromeTabId,
      script: "await snapshot();\nawait sleep(10);\nreturn 1;",
    });
    const sleptCommands = [
      await answerCommand(sleepFrom, page('[e5] button "Before"')),
      await answerCommand(sleepFrom + 1, page('[e6] button "After"')),
    ];
    const sleptResult = await sleptScript;
    check(
      "a Chrome script that sleeps after its last snapshot reads the page again for the final read",
      sleptResult.success &&
        text(sleptResult).includes('[e6] button "After"') &&
        isDeepStrictEqual(
          sleptCommands.map((sent) => sent.kind),
          ["snapshot", "snapshot"],
        ) &&
        bobSocket.events.length === sleepFrom + 2,
      [sleptResult, sleptCommands],
    );

    const lateFrom = bobSocket.events.length;
    const lateScript = runTool([bobId], "run_script", {
      tabId: chromeTabId,
      timeoutMs: 1_000,
      script: 'await click(text("More"));\nreturn "clicked";',
    });
    await bobSocket.until(() => bobSocket.events.length === lateFrom + 1);
    await new Promise((resolveAfterScriptTimeout) => setTimeout(resolveAfterScriptTimeout, 1_200));
    const commandsWhileStepRuns = bobSocket.events.length - lateFrom;
    const lateCommands = [
      await answerCommand(lateFrom, page("Clicked More.")),
      await answerCommand(lateFrom + 1, page('[e4] link "Less"')),
    ];
    const lateResult = await lateScript;
    const lateSummary = parseJson(
      lateResult.contentItems[0]?.type === "inputText" ? lateResult.contentItems[0].text : "",
    );
    check(
      "a Chrome script step that answers after the script time-out runs to its end, and the script reports its result",
      commandsWhileStepRuns === 1 &&
        lateResult.success &&
        field(lateSummary, "status") === "completed" &&
        field(lateSummary, "value") === "clicked" &&
        text(lateResult).includes('[e4] link "Less"') &&
        isDeepStrictEqual(
          lateCommands.map((sent) => sent.kind),
          ["click", "snapshot"],
        ),
      [lateResult, lateCommands, commandsWhileStepRuns],
    );

    const waitingFrom = bobSocket.events.length;
    const waiting = runTool([bobId], "snapshot", { tabId: chromeTabId });
    await bobSocket.until(() => bobSocket.events.length === waitingFrom + 1);
    const stopped = await call("POST", CLIENT_BROWSER_ROUTES.presence, {
      token: bobToken,
      ...v10,
      json: { sharing: false, tabs: [] },
    });
    const stoppedResult = await waiting;
    check(
      "a member who stops sharing ends the waiting command, and the tabs go away",
      stopped.status === 200 &&
        !stoppedResult.success &&
        text(stoppedResult).startsWith("No Chrome tabs are shared in this turn") &&
        clientBrowser.tabs(bobId) === null,
      [summary(stopped), stoppedResult],
    );

    await call("POST", CLIENT_BROWSER_ROUTES.presence, {
      token: bobToken,
      ...v10,
      json: { sharing: true, tabs: [tab] },
    });
    const sharedAgain = clientBrowser.tabs(bobId) !== null;
    const socketClosed = (socket: WebSocket) =>
      new Promise<void>((resolveClosed) => {
        if (socket.readyState === WebSocket.CLOSED) return resolveClosed();
        socket.addEventListener("close", () => resolveClosed(), { once: true });
        socket.close();
      });
    const bobLost = clientBrowser.nextConnectionLost(bobId);
    await Promise.all([socketClosed(bobSocket.socket), socketClosed(bobOld.socket)]);
    const hostSawBobDrop = await bobLost;
    const keptOverDrop = clientBrowser.tabs(bobId) !== null;
    const waitingOverDrop = runTool([bobId], "snapshot", { tabId: chromeTabId });
    const bobBack = await openChromeSocket(bobToken, [CLIENT_BROWSER_CAPABILITY]);
    const redelivered = await bobBack.until(() => bobBack.events.length === 1);
    const answeredOverDrop = await call("POST", CLIENT_BROWSER_ROUTES.result, {
      token: bobToken,
      ...v10,
      json: { id: bobBack.events[0]?.id, ok: true, result: { text: "after the drop", image: null, tab: null } },
    });
    const resultOverDrop = await waitingOverDrop;
    check(
      "a short drop of the member's event connection keeps the shared tabs, and a command waits for the connection to come back",
      hostSawBobDrop &&
        keptOverDrop &&
        bobBack.ready &&
        redelivered &&
        isDeepStrictEqual(
          bobBack.events.map((event) => event.command),
          [{ kind: "snapshot", tabId: "41" }],
        ) &&
        answeredOverDrop.status === 200 &&
        resultOverDrop.success &&
        text(resultOverDrop) === "after the drop",
      [hostSawBobDrop, keptOverDrop, bobBack.events, summary(answeredOverDrop), resultOverDrop],
    );
    const adaChrome = field(
      (
        await call("POST", TEAM_API_ROUTES.auth.login, {
          json: { username: "ada", password: ADA_PASSWORD },
        })
      ).body,
      "sessionToken",
    );
    assert.ok(typeof adaChrome === "string", "ada has no Chrome session.");
    const adaChromeSocket = await openChromeSocket(adaChrome, [CLIENT_BROWSER_CAPABILITY]);
    const adaShared = await call("POST", CLIENT_BROWSER_ROUTES.presence, {
      token: adaChrome,
      ...v10,
      json: { sharing: true, tabs: [tab] },
    });
    const adaLost = clientBrowser.nextConnectionLost(adaId);
    await socketClosed(adaChromeSocket.socket);
    const hostSawAdaDrop = await adaLost;
    const adaKeptOverDrop = clientBrowser.tabs(adaId) !== null;
    const adaLogout = await call("POST", TEAM_API_ROUTES.auth.logout, { token: adaChrome, json: {} });
    const adaSharedAfterLogout = clientBrowser.tabs(adaId) !== null;
    check(
      "a sign-out while the event connection is away ends the shared tabs at once",
      adaChromeSocket.ready &&
        adaShared.status === 200 &&
        hostSawAdaDrop &&
        adaKeptOverDrop &&
        adaLogout.status === 204 &&
        !adaSharedAfterLogout,
      [summary(adaShared), hostSawAdaDrop, adaKeptOverDrop, summary(adaLogout), adaSharedAfterLogout],
    );
    bobBack.socket.close();
    adaSocket.socket.close();
    const closed = await new Promise<boolean>((resolveClosed) => {
      const deadline = setTimeout(() => resolveClosed(false), 5_000);
      const poll = setInterval(() => {
        if (clientBrowser.tabs(bobId) !== null) return;
        clearTimeout(deadline);
        clearInterval(poll);
        resolveClosed(true);
      }, 20);
    });
    check(
      "the shared tabs end when the last event connection of the member's session closes and does not come back",
      sharedAgain && closed,
      {
        sharedAgain,
        closed,
      },
    );
  }

  {
    const capabilities = [HOST_RESTART_CAPABILITY];
    const restarts = () => callsOf("restartHost").length;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises host-restart-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(HOST_RESTART_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(HOST_RESTART_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    assert.ok(channelHost?.port, "The channel host of the server restart check does not run.");
    const without = { base: `http://127.0.0.1:${channelHost.port}` };
    const withoutCompatibility = await call("GET", TEAM_API_ROUTES.compatibility, {
      ...without,
      protocol: TEAM_PROTOCOL_V9,
    });
    const withoutRestart = await call("POST", HOST_RESTART_ROUTES.restart, {
      ...without,
      token: adaToken,
      json: {},
      capabilities,
    });
    const unsupported = await call("POST", HOST_RESTART_ROUTES.restart, { token: owner.sessionToken, json: {} });
    check(
      "a host that is not in server mode does not advertise host-restart-v1, and it and a client without the capability get 400 hostRestartUnsupported",
      withoutCompatibility.status === 200 &&
        !list(field(withoutCompatibility.body, "capabilities")).includes(HOST_RESTART_CAPABILITY) &&
        errorIs(withoutRestart, 400, sourceText("error.team.hostRestartUnsupported")) &&
        errorIs(unsupported, 400, sourceText("error.team.hostRestartUnsupported")) &&
        restarts() === 0,
      [summary(withoutCompatibility), summary(withoutRestart), summary(unsupported)],
    );
    const memberRestart = await call("POST", HOST_RESTART_ROUTES.restart, { token: bobToken, json: {}, capabilities });
    const wrongMethod = await call("GET", HOST_RESTART_ROUTES.restart, { token: adaToken, capabilities });
    check(
      "a member cannot restart the server, only POST restarts it, and the host does not restart",
      errorIs(memberRestart, 403, sourceText("error.team.adminRequired")) &&
        wrongMethod.status === 404 &&
        restarts() === 0,
      [summary(memberRestart), summary(wrongMethod)],
    );
    const adminRestart = await call("POST", HOST_RESTART_ROUTES.restart, { token: adaToken, json: {}, capabilities });
    const ownerRestart = await call("POST", HOST_RESTART_ROUTES.restart, {
      token: owner.sessionToken,
      json: {},
      capabilities,
    });
    check(
      "an admin and the owner each restart the server once, the host knows who asked, and the reply is empty",
      adminRestart.status === 200 &&
        isDeepStrictEqual(adminRestart.body, {}) &&
        ownerRestart.status === 200 &&
        isDeepStrictEqual(ownerRestart.body, {}) &&
        restarts() === 2 &&
        callsOf("restartHost")[0]?.[0] === adaId &&
        typeof callsOf("restartHost")[1]?.[0] === "string" &&
        callsOf("restartHost")[1]?.[0] !== adaId,
      [summary(adminRestart), summary(ownerRestart), callsOf("restartHost")],
    );
  }

  {
    const capabilities = [HOST_APPEARANCE_CAPABILITY];
    const identityUpdates = () => callsOf("updateIdentity").length;
    const storedAppearance = () => store.getIdentity()?.appearance;
    const set = (token: string, json: Json, use: { capabilities?: string[] } = { capabilities }) =>
      call("POST", HOST_APPEARANCE_ROUTES.appearance, { ...use, token, json });
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises host-appearance-v1 to a protocol 9 peer and not to a protocol 8 peer",
      list(field(compatibility.body, "capabilities")).includes(HOST_APPEARANCE_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(HOST_APPEARANCE_CAPABILITY),
      [summary(compatibility), summary(older)],
    );

    const socket = new WebSocket(`ws://127.0.0.1:${port}${TEAM_API_ROUTES.events}`, [
      TEAM_PROTOCOL_V1_WEBSOCKET,
      `openbot-token.${bobToken}`,
    ]);
    const looks: Array<ServerAppearance | null> = [];
    const waiters = new Set<() => void>();
    socket.addEventListener("message", (message) => {
      const value = JSON.parse(String(message.data));
      if (!isDynamicRecord(value) || value.type !== HOST_APPEARANCE_EVENT || value.serverId !== serverId) return;
      looks.push(value.appearance === null ? null : serverAppearanceOrNull(value.appearance));
      for (const wake of waiters) wake();
    });
    await new Promise<void>((resolveOpen, reject) => {
      socket.addEventListener("open", () => resolveOpen(), { once: true });
      socket.addEventListener("error", () => reject(new Error("The event socket did not open.")), { once: true });
    });
    const until = (count: number) =>
      new Promise<boolean>((resolveReady) => {
        if (looks.length >= count) return resolveReady(true);
        const timer = setTimeout(() => {
          waiters.delete(wake);
          resolveReady(false);
        }, 5_000);
        const wake = () => {
          if (looks.length < count) return;
          clearTimeout(timer);
          waiters.delete(wake);
          resolveReady(true);
        };
        waiters.add(wake);
      });
    socket.send(JSON.stringify({ type: "agent-event-scope", includeConversations: false, capabilities }));
    const atConnect = await until(1);
    check(
      "a member's event socket that declares host-appearance-v1 gets the automatic look at once",
      atConnect && looks.length === 1 && looks[0] === null && storedAppearance() === null,
      looks,
    );

    const look: ServerAppearance = { shape: "hexagone", color: "#3b82f6" };
    const sent: Json = { shape: "hexagone", color: "#3b82f6" };
    const member = await set(bobToken, { appearance: sent });
    const noCapability = await set(adaToken, { appearance: sent }, {});
    const invalid = await set(adaToken, { appearance: { shape: "star", color: "#3b82f6" } });
    const badColor = await set(adaToken, { appearance: { shape: "hexagone", color: "blue" } });
    check(
      "a member gets 403, a client without the capability gets 400, a bad look gets 400, and the look does not change",
      errorIs(member, 403, sourceText("error.team.adminRequired")) &&
        errorIs(noCapability, 400, sourceText("error.team.hostIdentityUnsupported")) &&
        invalid.status === 400 &&
        badColor.status === 400 &&
        identityUpdates() === 0 &&
        storedAppearance() === null,
      [summary(member), summary(noCapability), summary(invalid), summary(badColor)],
    );

    const admin = await set(adaToken, { appearance: sent });
    const changed = await until(2);
    check(
      "an admin sets the look: 200, the store keeps it, and the member's socket gets it",
      admin.status === 200 &&
        isDeepStrictEqual(admin.body, {}) &&
        isDeepStrictEqual(storedAppearance(), look) &&
        changed &&
        isDeepStrictEqual(looks[1], look),
      [summary(admin), storedAppearance(), looks],
    );

    const reset = await set(owner.sessionToken, { appearance: null });
    const resetSent = await until(3);
    check(
      "the owner sends null: the server has the automatic look again, and the socket gets null",
      reset.status === 200 &&
        storedAppearance() === null &&
        resetSent &&
        looks[2] === null &&
        isDeepStrictEqual(
          callsOf("updateIdentity").map(([input]) => input),
          [{ appearance: look }, { appearance: null }],
        ),
      [summary(reset), storedAppearance(), looks, callsOf("updateIdentity")],
    );
    socket.close();
  }

  {
    const use = { protocol: TEAM_PROTOCOL_V9, capabilities: [LIBRARY_FOLDERS_CAPABILITY] };
    const read = (token: string) => call("POST", LIBRARY_FOLDERS_ROUTES.read, { ...use, token, json: {} });
    const act = (token: string, json: Json | LibraryFolderAction) =>
      call("POST", LIBRARY_FOLDERS_ROUTES.actions, { ...use, token, json });
    const folderIds = (reply: Reply) => list(field(reply.body, "folders")).map((folder) => field(folder, "id"));
    const scans = () => callsOf("libraryScan").length;
    const invalidations = () => callsOf("libraryInvalidate").length;
    const stored = () => libraryStore.getSnapshot();

    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises library-folders-v1 to a protocol 9 peer only",
      list(field(compatibility.body, "capabilities")).includes(LIBRARY_FOLDERS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(LIBRARY_FOLDERS_CAPABILITY),
      [summary(compatibility), list(field(older.body, "capabilities")).length],
    );

    assert.ok(channelHost?.port, "The channel host of the Library folders check does not run.");
    const without = { base: `http://127.0.0.1:${channelHost.port}` };
    const withoutCompatibility = await call("GET", TEAM_API_ROUTES.compatibility, {
      ...without,
      protocol: TEAM_PROTOCOL_V9,
    });
    const withoutRead = await call("POST", LIBRARY_FOLDERS_ROUTES.read, {
      ...without,
      ...use,
      token: adaToken,
      json: {},
    });
    const noCapability = await call("POST", LIBRARY_FOLDERS_ROUTES.read, { token: bobToken, json: {} });
    const noCapabilityAction = await call("POST", LIBRARY_FOLDERS_ROUTES.actions, {
      token: bobToken,
      json: { type: "create", id: "folder-refused", agentId: "agent-ada", name: "Refused" },
    });
    check(
      "a host without the Library folders service does not advertise them, and it and a client without the capability get 400 libraryFoldersUnsupported",
      withoutCompatibility.status === 200 &&
        !list(field(withoutCompatibility.body, "capabilities")).includes(LIBRARY_FOLDERS_CAPABILITY) &&
        errorIs(withoutRead, 400, sourceText("error.team.libraryFoldersUnsupported")) &&
        errorIs(noCapability, 400, sourceText("error.team.libraryFoldersUnsupported")) &&
        errorIs(noCapabilityAction, 400, sourceText("error.team.libraryFoldersUnsupported")) &&
        stored().revision === 0,
      [summary(withoutCompatibility), summary(withoutRead), summary(noCapability), summary(noCapabilityAction)],
    );

    const empty = await read(bobToken);
    const wrongMethod = await call("GET", LIBRARY_FOLDERS_ROUTES.read, { ...use, token: bobToken });
    check(
      "a member reads the empty Library folders, and only POST reads them",
      empty.status === 200 &&
        isDeepStrictEqual(empty.body, { revision: 0, folders: [], placement: {} }) &&
        wrongMethod.status === 404,
      [summary(empty), summary(wrongMethod)],
    );

    const created = await act(bobToken, {
      type: "create",
      id: "folder-campaign",
      agentId: "agent-ada",
      name: "Campaign",
      fileIds: ["file-ada-1"],
    });
    check(
      "a member makes a folder with a file in it, and the host reads the agent of the file from one scan",
      created.status === 200 &&
        isDeepStrictEqual(created.body, {
          revision: 1,
          folders: [{ id: "folder-campaign", agentId: "agent-ada", name: "Campaign" }],
          placement: { "file-ada-1": "folder-campaign" },
        }) &&
        scans() === 1 &&
        invalidations() === 0,
      summary(created),
    );

    const nested = await act(bobToken, {
      type: "create",
      id: "folder-images",
      agentId: "agent-ada",
      name: "Images",
      parentId: "folder-campaign",
    });
    const renamed = await act(adaToken, { type: "rename", folderId: "folder-images", name: "Pictures" });
    check(
      "a folder in a folder and a new name need no scan",
      nested.status === 200 &&
        isDeepStrictEqual(field(nested.body, "folders", 1), {
          id: "folder-images",
          agentId: "agent-ada",
          name: "Images",
          parentId: "folder-campaign",
        }) &&
        renamed.status === 200 &&
        field(renamed.body, "folders", 1, "name") === "Pictures" &&
        field(renamed.body, "revision") === 3 &&
        scans() === 1,
      [summary(nested), summary(renamed)],
    );

    await act(bobToken, { type: "create", id: "folder-drafts", agentId: "agent-ada", name: "Drafts" });
    const first = await act(bobToken, {
      type: "move",
      folderId: "folder-drafts",
      parentId: null,
      beforeFolderId: "folder-campaign",
    });
    const into = await act(bobToken, {
      type: "move",
      folderId: "folder-drafts",
      parentId: "folder-campaign",
      beforeFolderId: null,
    });
    const intoItself = await act(bobToken, {
      type: "move",
      folderId: "folder-campaign",
      parentId: "folder-drafts",
      beforeFolderId: null,
    });
    check(
      "a move puts a folder before a sibling and into a parent; a move into its own folder gets 400 libraryFolderMoveInvalid",
      first.status === 200 &&
        isDeepStrictEqual(folderIds(first), ["folder-drafts", "folder-campaign", "folder-images"]) &&
        into.status === 200 &&
        isDeepStrictEqual(
          list(field(into.body, "folders")).find((folder) => field(folder, "id") === "folder-drafts"),
          { id: "folder-drafts", agentId: "agent-ada", name: "Drafts", parentId: "folder-campaign" },
        ) &&
        errorIs(intoItself, 400, sourceText("error.backend.libraryFolderMoveInvalid")) &&
        stored().revision === field(into.body, "revision"),
      [summary(first), summary(into), summary(intoItself)],
    );

    const placed = await act(bobToken, { type: "place", fileIds: ["file-ada-2"], folderId: "folder-images" });
    const scansAfterPlace = scans();
    const takenOut = await act(bobToken, { type: "place", fileIds: ["file-ada-1"], folderId: null });
    check(
      "a place puts a file into a folder with one scan, and takes a file out of its folder with none",
      placed.status === 200 &&
        isDeepStrictEqual(field(placed.body, "placement"), {
          "file-ada-1": "folder-campaign",
          "file-ada-2": "folder-images",
        }) &&
        scansAfterPlace === 2 &&
        takenOut.status === 200 &&
        isDeepStrictEqual(field(takenOut.body, "placement"), { "file-ada-2": "folder-images" }) &&
        scans() === 2,
      [summary(placed), summary(takenOut)],
    );

    const beforeRefusals = stored();
    const otherAgent = await act(bobToken, { type: "place", fileIds: ["file-oc-1"], folderId: "folder-campaign" });
    const unknownFolder = await act(bobToken, { type: "place", fileIds: ["file-ada-1"], folderId: "folder-missing" });
    const scansBeforeUnknown = scans();
    const unknownFile = await act(bobToken, { type: "place", fileIds: ["file-missing"], folderId: "folder-campaign" });
    const unknownAgent = await act(bobToken, {
      type: "create",
      id: "folder-nobody",
      agentId: "agent-missing",
      name: "Nobody",
    });
    const longName = await act(bobToken, { type: "rename", folderId: "folder-campaign", name: "n".repeat(81) });
    const extraKey = await act(bobToken, { type: "delete", folderId: "folder-campaign", files: true });
    const unknownType = await act(bobToken, { type: "copy", folderId: "folder-campaign" });
    check(
      "the host refuses a file of a different agent (400), an unknown folder, file or agent (404) and a request that the contract does not permit (400), and changes nothing",
      errorIs(otherAgent, 400, sourceText("error.backend.libraryFolderOtherAgent")) &&
        errorIs(unknownFolder, 404, sourceText("error.backend.libraryFolderGone")) &&
        errorIs(unknownFile, 404, sourceText("error.backend.fileGone")) &&
        errorIs(unknownAgent, 404, sourceText("error.team.agentNotFound")) &&
        longName.status === 400 &&
        extraKey.status === 400 &&
        unknownType.status === 400 &&
        isDeepStrictEqual(stored(), beforeRefusals),
      [
        summary(otherAgent),
        summary(unknownFolder),
        summary(unknownFile),
        summary(unknownAgent),
        summary(longName),
        summary(extraKey),
        summary(unknownType),
      ],
    );
    check(
      "a file that the kept scan result does not have makes the host scan one more time before it refuses the file",
      scans() === scansBeforeUnknown + 2 && invalidations() === 1,
      { scans: scans() - scansBeforeUnknown, invalidations: invalidations() },
    );

    libraryHostFiles.set("file-ada-3", "agent-ada");
    const scansBeforeNew = scans();
    const newFile = await act(bobToken, { type: "place", fileIds: ["file-ada-3"], folderId: "folder-campaign" });
    check(
      "a file that is newer than the kept scan result goes into a folder after one new scan",
      newFile.status === 200 &&
        field(newFile.body, "placement", "file-ada-3") === "folder-campaign" &&
        scans() === scansBeforeNew + 2 &&
        invalidations() === 2,
      summary(newFile),
    );

    const beforeDelete = stored();
    const deleted = await act(bobToken, { type: "delete", folderId: "folder-campaign" });
    const restored = await act(bobToken, {
      type: "restore",
      folders: beforeDelete.folders.map((folder, index) => ({ index, folder })),
      placement: beforeDelete.placement,
    });
    check(
      "a delete removes the folder and the folders in it and leaves the files with the agent; a restore puts the folders and the files back",
      deleted.status === 200 &&
        isDeepStrictEqual(field(deleted.body, "folders"), []) &&
        isDeepStrictEqual(field(deleted.body, "placement"), {}) &&
        libraryHostFiles.size === 4 &&
        callsOf("deleteStoredFile").length === 0 &&
        restored.status === 200 &&
        isDeepStrictEqual(field(restored.body, "folders"), beforeDelete.folders) &&
        isDeepStrictEqual(field(restored.body, "placement"), beforeDelete.placement) &&
        field(restored.body, "revision") === beforeDelete.revision + 2,
      [summary(deleted), summary(restored)],
    );

    const fileDelete = { protocol: TEAM_PROTOCOL_V9, capabilities: [STORAGE_CAPABILITY] };
    const memberDelete = await call("POST", STORAGE_ROUTES.deleteFile, {
      ...fileDelete,
      token: bobToken,
      json: { fileId: "file-ada-2" },
    });
    const keptPlacement = stored().placement["file-ada-2"];
    const adminDelete = await call("POST", STORAGE_ROUTES.deleteFile, {
      ...fileDelete,
      token: adaToken,
      json: { fileId: "file-ada-2" },
    });
    const afterFileDelete = await read(bobToken);
    check(
      "a file that an admin deletes leaves its folder, and the refused delete of a member changes nothing",
      memberDelete.status === 403 &&
        keptPlacement === "folder-images" &&
        adminDelete.status === 200 &&
        isDeepStrictEqual(callsOf("deleteStoredFile"), [["file-ada-2"]]) &&
        afterFileDelete.status === 200 &&
        isDeepStrictEqual(field(afterFileDelete.body, "placement"), { "file-ada-3": "folder-campaign" }),
      [summary(memberDelete), summary(adminDelete), summary(afterFileDelete)],
    );

    const oscar = await act(adaToken, {
      type: "create",
      id: "folder-oscar",
      agentId: "agent-oc",
      name: "Oscar files",
      fileIds: ["file-oc-1"],
    });
    const beforeHidden = stored();
    accessLevels = { revision: 33, everyone: { "agent-ada": "none" }, roles: [] };
    const hiddenRead = await read(bobToken);
    const hiddenCreate = await act(bobToken, {
      type: "create",
      id: "folder-hidden",
      agentId: "agent-ada",
      name: "Hidden",
    });
    const hiddenRename = await act(bobToken, { type: "rename", folderId: "folder-campaign", name: "Seen" });
    const hiddenDelete = await act(bobToken, { type: "delete", folderId: "folder-images" });
    const hiddenMove = await act(bobToken, {
      type: "move",
      folderId: "folder-oscar",
      parentId: "folder-campaign",
      beforeFolderId: null,
    });
    const hiddenTakeOut = await act(bobToken, { type: "place", fileIds: ["file-ada-3"], folderId: null });
    const hiddenRestore = await act(bobToken, {
      type: "restore",
      folders: [{ index: 0, folder: { id: "folder-back", agentId: "agent-ada", name: "Back" } }],
      placement: {},
    });
    const visibleRename = await act(bobToken, { type: "rename", folderId: "folder-oscar", name: "Oscar" });
    const ownerRead = await read(adaToken);
    accessLevels = { revision: 34, everyone: {}, roles: [] };
    const openRead = await read(bobToken);
    const hiddenReplies = [hiddenCreate, hiddenRename, hiddenDelete, hiddenMove, hiddenTakeOut, hiddenRestore];
    check(
      "a member without access to an agent reads no folder and no file of it, and gets 404 agentNotFound for each action that names it, a folder of it or a file in one",
      oscar.status === 200 &&
        hiddenRead.status === 200 &&
        isDeepStrictEqual(hiddenRead.body, {
          revision: beforeHidden.revision,
          folders: [{ id: "folder-oscar", agentId: "agent-oc", name: "Oscar files" }],
          placement: { "file-oc-1": "folder-oscar" },
        }) &&
        hiddenReplies.every((reply) => errorIs(reply, 404, sourceText("error.team.agentNotFound"))) &&
        visibleRename.status === 200 &&
        isDeepStrictEqual(visibleRename.body, {
          revision: beforeHidden.revision + 1,
          folders: [{ id: "folder-oscar", agentId: "agent-oc", name: "Oscar" }],
          placement: { "file-oc-1": "folder-oscar" },
        }) &&
        ownerRead.status === 200 &&
        isDeepStrictEqual(ownerRead.body, stored()) &&
        isDeepStrictEqual(
          stored().folders.filter((folder) => folder.agentId === "agent-ada"),
          beforeHidden.folders.filter((folder) => folder.agentId === "agent-ada"),
        ) &&
        stored().placement["file-ada-3"] === "folder-campaign" &&
        isDeepStrictEqual(openRead.body, stored()),
      [summary(oscar), summary(hiddenRead), ...hiddenReplies.map(summary), summary(visibleRename), summary(ownerRead)],
    );

    const beforeViewOnly = stored();
    accessLevels = { revision: 35, everyone: { "agent-oc": "view" }, roles: [] };
    const viewRead = await read(bobToken);
    const viewRename = await act(bobToken, { type: "rename", folderId: "folder-oscar", name: "Seen" });
    const viewCreate = await act(bobToken, {
      type: "create",
      id: "folder-viewer",
      agentId: "agent-oc",
      name: "Viewer",
    });
    const viewTakeOut = await act(bobToken, { type: "place", fileIds: ["file-oc-1"], folderId: null });
    const viewDelete = await act(bobToken, { type: "delete", folderId: "folder-oscar" });
    const unchangedByViewer = stored();
    const adminRename = await act(adaToken, { type: "rename", folderId: "folder-oscar", name: "Oscar files" });
    accessLevels = { revision: 36, everyone: {}, roles: [] };
    const viewReplies = [viewRename, viewCreate, viewTakeOut, viewDelete];
    check(
      "a member with view access reads the folders of the agent, gets 403 agentViewOnly for each change of them, and an admin still changes them",
      viewRead.status === 200 &&
        isDeepStrictEqual(viewRead.body, beforeViewOnly) &&
        viewReplies.every((reply) => errorIs(reply, 403, sourceText("error.team.agentViewOnly"))) &&
        isDeepStrictEqual(unchangedByViewer, beforeViewOnly) &&
        adminRename.status === 200 &&
        field(adminRename.body, "revision") === beforeViewOnly.revision + 1,
      [summary(viewRead), ...viewReplies.map(summary), summary(adminRename)],
    );

    libraryHostFiles.set("file-gone-1", "agent-deleted");
    libraryHostFiles.set("file-loose-1", null);
    const beforeOrphans = stored();
    const memberOrphan = await act(bobToken, { type: "place", fileIds: ["file-gone-1"], folderId: "folder-oscar" });
    const adminOrphan = await act(adaToken, { type: "place", fileIds: ["file-gone-1"], folderId: "folder-oscar" });
    const looseFile = await act(adaToken, {
      type: "create",
      id: "folder-loose",
      agentId: "agent-oc",
      name: "Loose",
      fileIds: ["file-loose-1"],
    });
    const orphanReplies = [memberOrphan, adminOrphan, looseFile];
    check(
      "a file of a deleted agent or of no agent goes into no folder: each member and each admin gets 404 fileGone",
      orphanReplies.every((reply) => errorIs(reply, 404, sourceText("error.backend.fileGone"))) &&
        isDeepStrictEqual(stored(), beforeOrphans),
      orphanReplies.map(summary),
    );

    await Effect.runPromise(
      libraryStore.mutate(
        { type: "create", id: "folder-gone", agentId: "agent-deleted", name: "Gone", fileIds: ["file-gone-1"] },
        { agentIds: new Set(["agent-deleted"]), fileAgent: (fileId) => libraryHostFiles.get(fileId) ?? undefined },
      ),
    );
    const memberGoneRead = await read(bobToken);
    const adminGoneRead = await read(adaToken);
    check(
      "a member reads no folder of a deleted agent and no file in one; an admin reads them",
      memberGoneRead.status === 200 &&
        isDeepStrictEqual(memberGoneRead.body, {
          ...stored(),
          folders: stored().folders.filter((folder) => folder.agentId !== "agent-deleted"),
          placement: Object.fromEntries(
            Object.entries(stored().placement).filter(([fileId]) => fileId !== "file-gone-1"),
          ),
        }) &&
        adminGoneRead.status === 200 &&
        isDeepStrictEqual(adminGoneRead.body, stored()) &&
        stored().placement["file-gone-1"] === "folder-gone",
      [summary(memberGoneRead), summary(adminGoneRead)],
    );
    await Effect.runPromise(libraryStore.removeAgent("agent-deleted"));

    const storageUse = { protocol: TEAM_PROTOCOL_V9, capabilities: [STORAGE_CAPABILITY] };
    const fileIdsOf = (reply: Reply) => list(field(reply.body, "files")).map((file) => field(file, "id"));
    const memberUsage = await call("POST", STORAGE_ROUTES.usage, {
      ...storageUse,
      token: bobToken,
      json: { scope: "host" },
    });
    const adminUsage = await call("POST", STORAGE_ROUTES.usage, {
      ...storageUse,
      token: adaToken,
      json: { scope: "host" },
    });
    check(
      "a member gets no stored file of a deleted agent and no file without an agent; an admin gets them",
      memberUsage.status === 200 &&
        isDeepStrictEqual(fileIdsOf(memberUsage), ["file-ada-1", "file-oc-1", "file-ada-3"]) &&
        adminUsage.status === 200 &&
        isDeepStrictEqual(fileIdsOf(adminUsage), [
          "file-ada-1",
          "file-oc-1",
          "file-ada-3",
          "file-gone-1",
          "file-loose-1",
        ]),
      [summary(memberUsage), summary(adminUsage)],
    );
    libraryHostFiles.delete("file-gone-1");
    libraryHostFiles.delete("file-loose-1");

    const onDisk: Json = JSON.parse(readFileSync(libraryStorePath, "utf8"));
    const reopened = new LibraryFoldersStore(libraryStorePath);
    await Effect.runPromise(reopened.initialize());
    check(
      "the host keeps the folders in its file with version 1, and a new start reads the same folders",
      field(onDisk, "version") === 1 &&
        isDeepStrictEqual(field(onDisk, "folders"), stored().folders) &&
        isDeepStrictEqual(field(onDisk, "placement"), stored().placement) &&
        isDeepStrictEqual(reopened.getSnapshot(), stored()) &&
        stored().folders.length === 4,
      { revision: stored().revision, folders: stored().folders.length },
    );

    const v9Compatibility = list(field(compatibility.body, "capabilities"));
    const isFoldersChanged = (event: DynamicRecord) => event.type === "library-folders-changed";
    const withEvents = await openEventSocket([LIBRARY_FOLDERS_EVENTS_CAPABILITY]);
    const withoutEvents = await openEventSocket(null);
    let changeArrived = false;
    let eventFolders = 0;
    for (let attempt = 0; attempt < 20 && !changeArrived; attempt += 1) {
      const id = `folder-event-${attempt}`;
      await act(bobToken, { type: "create", id, agentId: "agent-ada", name: `Event ${attempt}` });
      eventFolders += 1;
      changeArrived = await withEvents.arrived(isFoldersChanged, 250);
    }
    const eventsBeforeDelete = withEvents.events.filter(isFoldersChanged).length;
    for (let attempt = 0; attempt < eventFolders; attempt += 1)
      await act(bobToken, { type: "delete", folderId: `folder-event-${attempt}` });
    const deleteArrived = await withEvents.arrived(
      () => withEvents.events.filter(isFoldersChanged).length >= eventsBeforeDelete + eventFolders,
      5_000,
    );
    for (const listener of agentEventListeners)
      listener({ type: "conversation-invalidated", agentId: "agent-ada", revision: 92_000 });
    const foldersBarrier = await withoutEvents.arrived(
      (event) => event.type === "conversation-invalidated" && event.revision === 92_000,
      5_000,
    );
    withEvents.socket.close();
    withoutEvents.socket.close();
    check(
      "a folder change reaches a client with library-folders-events-v1 with no data, and no client without it",
      v9Compatibility.includes(LIBRARY_FOLDERS_EVENTS_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(LIBRARY_FOLDERS_EVENTS_CAPABILITY) &&
        changeArrived &&
        deleteArrived &&
        withEvents.events.filter(isFoldersChanged).every((event) => isDeepStrictEqual(Object.keys(event), ["type"])) &&
        foldersBarrier &&
        !withoutEvents.events.some(isFoldersChanged) &&
        stored().folders.length === 4,
      {
        with: withEvents.events.filter(isFoldersChanged).length,
        without: withoutEvents.events.map((event) => event.type),
        folders: stored().folders.length,
      },
    );
  }

  // The dashboard is not in the merged Team API (dashboard capability false), so the dashboard check block was removed in the 0.88 rebase.

  {
    const capabilities = [FEEDBACK_WITHDRAW_CAPABILITY];
    const ownerToken = owner.sessionToken;
    const compatibility = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: TEAM_PROTOCOL_V9 });
    const older = await call("GET", TEAM_API_ROUTES.compatibility, { protocol: 8 });
    check(
      "the host advertises feedback-withdraw-v1 on protocol 9 only",
      list(field(compatibility.body, "capabilities")).includes(FEEDBACK_WITHDRAW_CAPABILITY) &&
        !list(field(older.body, "capabilities")).includes(FEEDBACK_WITHDRAW_CAPABILITY),
      [summary(compatibility), summary(older)],
    );
    const unsupported = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: ownerToken,
      json: { agentId: "agent-ada", messageId: "feedback-card-1" },
    });
    const malformed = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: ownerToken,
      json: { agentId: "agent-ada", messageId: "" },
      capabilities,
    });
    const hidden = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: ownerToken,
      protocol: 6,
      json: { agentId: "agent-pi", messageId: "feedback-card-1" },
      capabilities,
    });
    const missing = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: ownerToken,
      json: { agentId: "agent-gone", messageId: "feedback-card-1" },
      capabilities,
    });
    const member = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: bobToken,
      json: { agentId: "agent-ada", messageId: "feedback-card-1" },
      capabilities,
    });
    const admin = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: adaToken,
      json: { agentId: "agent-ada", messageId: "feedback-card-1" },
      capabilities,
    });
    check(
      "a feedback removal without the capability, with a bad body, to a hidden or missing agent, or from a member or an admin reaches no agent",
      errorIs(unsupported, 400, sourceText("error.backend.feedbackWithdrawRemoteUnsupported")) &&
        malformed.status === 400 &&
        errorIs(hidden, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(missing, 404, sourceText("error.team.agentNotFound")) &&
        errorIs(member, 403, sourceText("error.team.ownerRequired")) &&
        errorIs(admin, 403, sourceText("error.team.ownerRequired")) &&
        callsOf("withdrawFeedback").length === 0,
      [summary(unsupported), summary(malformed), summary(hidden), summary(missing), summary(member), summary(admin)],
    );
    const removed = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: ownerToken,
      json: { agentId: "agent-ada", messageId: "feedback-card-1" },
      capabilities,
    });
    const refused = await call("POST", FEEDBACK_WITHDRAW_ROUTES.withdraw, {
      token: ownerToken,
      json: { agentId: "agent-ada", messageId: "feedback-card-2" },
      capabilities,
    });
    check(
      "the owner removes a report; the host gets the agent and card, and the client decodes each result",
      removed.status === 200 &&
        isDeepStrictEqual(decodeFeedbackWithdrawResult(removed.body), { status: "withdrawn" }) &&
        refused.status === 200 &&
        isDeepStrictEqual(decodeFeedbackWithdrawResult(refused.body), { status: "notYours" }) &&
        isDeepStrictEqual(callsOf("withdrawFeedback"), [
          [{ agentId: "agent-ada", messageId: "feedback-card-1" }],
          [{ agentId: "agent-ada", messageId: "feedback-card-2" }],
        ]),
      [summary(removed), summary(refused)],
    );
  }

  {
    await Effect.runPromise(store.updateMember(adaId, { disabled: true }));
    const loggedBefore = logged.length;
    const toDisabled = await call("POST", TEAM_API_ROUTES.direct.messages, {
      token: bobToken,
      json: { memberId: adaId, text: "hello disabled", clientMessageId: "client-message-4" },
    });
    const threadsAfter = await call("GET", TEAM_API_ROUTES.direct.threads, { token: bobToken });
    check(
      "a direct message to a disabled member gets 404, is not stored and writes no error log line",
      errorIs(toDisabled, 404, sourceText("error.team.directRecipientUnavailable")) &&
        threadsAfter.status === 200 &&
        list(threadsAfter.body).length === 0 &&
        logged.slice(loggedBefore).every((line) => !line.includes("Team API request failed")),
      { toDisabled: summary(toDisabled), threadsAfter: summary(threadsAfter) },
    );
  }
  check(
    "no log line holds a session token, an invitation token or the fake secret",
    logged.every(
      (line) =>
        !line.includes(FAKE_SECRET) &&
        !line.includes(owner.sessionToken) &&
        !line.includes(adaToken) &&
        !line.includes(bobToken) &&
        !line.includes(adminInvite.token),
    ),
    { lines: logged.length },
  );
} finally {
  if (channelHost) await Effect.runPromise(channelHost.stop());
  if (channelService) await Effect.runPromise(channelService.stop());
  if (server) await Effect.runPromise(server.stop());
  database.close();
  rmSync(root, { recursive: true, force: true });
}

const failed = checks.filter((item) => !item.passed);
writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed: failed.length === 0, checks }, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "ok" : "FAILED"} ${item.name}\n`);
assert.equal(
  failed.length,
  0,
  `${failed.length} checks failed: ${failed.map((item) => item.name).join("; ")}; see ${join(OUT, "report.json")}`,
);
