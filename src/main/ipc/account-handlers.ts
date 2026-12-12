// The cloud account: email sign-in, profile, and the mobile devices connected to it.

import {
  EXTENSION_SIGN_IN_SNOOZES,
  type ExtensionSignInAnswerInput,
  type ExtensionSignInDenyInput,
} from "@openbot/contracts/extension-sign-in";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { LOCAL_SERVER_ID, type TestCompanySignInInput } from "@openbot/contracts/ipc";
import { isOneOf } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { CentralAuthManager } from "../central-auth-manager";
import type { HostService } from "../host-service";
import { createHostedMobileConnect, createHostedMobileConnectLink } from "../mobile-connect-host";
import { parseChatColor, parseEmailCodeVerification, parseProfileName } from "./app-inputs";
import { parseAvatarImage } from "./avatar-inputs";
import { handler, type IpcGroupHandlers, payloadHandler } from "./define-ipc-group";
import { isObject, requireString, stringPayload } from "./validation";

export interface AccountIpcDependencies {
  centralAuth: CentralAuthManager;
  host: Pick<HostService, "configure" | "getStatus" | "start" | "getMobileConnectHost" | "refreshRegistration">;
}

export function accountIpcHandlers({ centralAuth, host }: AccountIpcDependencies): Pick<IpcGroupHandlers, "auth"> {
  // The account service knows this computer's server by its host id, which is set once it is registered.
  const hostId = (serverId: string): string => {
    if (serverId !== LOCAL_SERVER_ID) return serverId;
    const local = host.getStatus().serverId;
    if (!local) throw new Error(sourceText("error.auth.companySignInNoServer"));
    return local;
  };
  return {
    auth: {
      getState: handler(() => centralAuth.getState()),
      retry: handler(() => runCauseEffect(centralAuth.retry())),
      requestEmailCode: payloadHandler(stringPayload("email", INPUT_LIMITS.email), (email) =>
        runCauseEffect(centralAuth.requestEmailCode(email)),
      ),
      verifyEmailCode: payloadHandler(parseEmailCodeVerification, (verification) =>
        runCauseEffect(centralAuth.verifyEmailCode(verification.challengeId, verification.code)),
      ),
      updateName: payloadHandler(parseProfileName, (name) => runCauseEffect(centralAuth.updateName(name))),
      updateAvatar: payloadHandler(parseAvatarImage, (parsed) => runCauseEffect(centralAuth.updateAvatar(parsed))),
      updateChatColor: payloadHandler(parseChatColor, (chatColor) =>
        runCauseEffect(centralAuth.updateChatColor(chatColor)),
      ),
      createMobileConnect: handler(() => runCauseEffect(createHostedMobileConnect({ centralAuth, host }))),
      cancelMobileConnect: handler(() => runCauseEffect(centralAuth.cancelMobileConnect(host.getMobileConnectHost()))),
      getMobileConnectLink: handler(() => centralAuth.getMobileConnectLink(host.getMobileConnectHost())),
      createMobileConnectLink: handler(() => runCauseEffect(createHostedMobileConnectLink({ centralAuth, host }))),
      revokeMobileConnectLink: handler(() =>
        runCauseEffect(centralAuth.revokeMobileConnectLink(host.getMobileConnectHost())),
      ),
      listMobileConnectedDevices: handler(() =>
        runCauseEffect(centralAuth.listMobileConnectedDevices(host.getMobileConnectHost())),
      ),
      listAccountSessions: handler(() => runCauseEffect(centralAuth.listAccountSessions())),
      revokeAccountSession: payloadHandler(stringPayload("sessionId", INPUT_LIMITS.identifier), (sessionId) =>
        runCauseEffect(centralAuth.revokeAccountSession(sessionId)),
      ),
      getAccountDeletion: handler(() => runCauseEffect(centralAuth.accountDeletion("GET"))),
      scheduleAccountDeletion: handler(() => runCauseEffect(centralAuth.accountDeletion("POST"))),
      cancelAccountDeletion: handler(() => runCauseEffect(centralAuth.accountDeletion("DELETE"))),
      revokeMobileConnectedDevice: payloadHandler(stringPayload("sessionId", INPUT_LIMITS.identifier), (sessionId) =>
        runCauseEffect(centralAuth.revokeMobileConnectedDevice(sessionId)),
      ),
      logout: handler(() => runCauseEffect(centralAuth.logout())),
      openCompanySignIn: handler(() => runCauseEffect(centralAuth.openCompanySignIn())),
      getCompanySignIn: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.companySignInSettings(hostId(serverId))),
      ),
      testCompanySignIn: payloadHandler(parseTestCompanySignIn, ({ serverId, ...input }) =>
        runCauseEffect(centralAuth.testCompanySignIn(hostId(serverId), input)),
      ),
      cancelCompanySignInTest: handler(() => runCauseEffect(centralAuth.cancelCompanySignInTest())),
      setCompanySignInEnabled: payloadHandler(parseSetCompanySignInEnabled, ({ serverId, enabled }) =>
        runCauseEffect(centralAuth.setCompanySignInEnabled(hostId(serverId), enabled)),
      ),
      removeCompanySignIn: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.removeCompanySignIn(hostId(serverId))),
      ),
      createCompanySignInScimToken: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.createCompanySignInScimToken(hostId(serverId))),
      ),
      revokeCompanySignInScimToken: payloadHandler(stringPayload("serverId"), (serverId) =>
        runCauseEffect(centralAuth.revokeCompanySignInScimToken(hostId(serverId))),
      ),
      // Owner transfer and extension sign-in have no foundation in this build yet.
      listOwnerTransfers: handler(() => []),
      acceptOwnerTransfer: payloadHandler(stringPayload("transferId", INPUT_LIMITS.identifier), () => {
        throw new Error("Owner transfer is not available in this build.");
      }),
      declineOwnerTransfer: payloadHandler(stringPayload("transferId", INPUT_LIMITS.identifier), () => {
        throw new Error("Owner transfer is not available in this build.");
      }),
      listExtensionSignInRequests: handler(() => ({ requests: [], snoozedUntil: null })),
      answerExtensionSignInRequest: payloadHandler(parseExtensionSignInAnswer, () => {
        throw new Error("Extension sign-in is not available in this build.");
      }),
      denyExtensionSignInRequest: payloadHandler(parseExtensionSignInDeny, () => {
        throw new Error("Extension sign-in is not available in this build.");
      }),
      unsnoozeExtensionSignIn: handler(() => {
        throw new Error("Extension sign-in is not available in this build.");
      }),
    },
  };
}

const COMPANY_SIGN_IN_FIELD = 1_024;
const COMPANY_SIGN_IN_DOMAINS = 20;

function parseTestCompanySignIn(input: unknown): TestCompanySignInInput {
  if (!isObject(input)) throw new Error("Company sign-in details are required.");
  const { clientSecret, domains } = input;
  if (typeof clientSecret !== "string" || clientSecret.length > COMPANY_SIGN_IN_FIELD) {
    throw new Error("clientSecret must be a string.");
  }
  if (!Array.isArray(domains) || domains.length > COMPANY_SIGN_IN_DOMAINS) {
    throw new Error("domains must be a list of at most 20 domains.");
  }
  return {
    serverId: requireString(input.serverId, "serverId"),
    issuer: requireString(input.issuer, "issuer", INPUT_LIMITS.browserUrl),
    clientId: requireString(input.clientId, "clientId", COMPANY_SIGN_IN_FIELD),
    clientSecret,
    domains: domains.map((domain) => requireString(domain, "domain", INPUT_LIMITS.hostname)),
  };
}

function parseSetCompanySignInEnabled(input: unknown): { serverId: string; enabled: boolean } {
  if (!isObject(input) || typeof input.enabled !== "boolean") throw new Error("enabled must be a boolean.");
  return { serverId: requireString(input.serverId, "serverId"), enabled: input.enabled };
}

function parseExtensionSignInAnswer(input: unknown): ExtensionSignInAnswerInput {
  if (!isObject(input) || typeof input.number !== "number" || !Number.isSafeInteger(input.number))
    throw new Error("Extension sign-in answer is required.");
  return { id: requireString(input.id, "id", INPUT_LIMITS.identifier), number: input.number };
}

function parseExtensionSignInDeny(input: unknown): ExtensionSignInDenyInput {
  if (!isObject(input) || (input.snooze !== null && !isOneOf(EXTENSION_SIGN_IN_SNOOZES, input.snooze)))
    throw new Error("Extension sign-in denial is required.");
  return {
    id: requireString(input.id, "id", INPUT_LIMITS.identifier),
    snooze: input.snooze,
  };
}
