import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Serveranordnung",
  "company.menu.layoutRail": "Serverleiste",
  "company.menu.layoutMenu": "Servermenü",
  "company.rail.moved": "Server an Position {position} von {total} verschoben.",
  "company.rail.thisComputer": "auf diesem Computer",
  "company.rail.unmute": "Stummschaltung aufheben",
  "company.rail.mute": "Server stummschalten",
  "company.rail.notificationSettings": "Benachrichtigungseinstellungen",
  "company.rail.remove": "Server entfernen",
  "company.rail.restart": "Server neu starten",
  "company.rail.leave": "Server verlassen",
  "company.rail.delete": "Server löschen",
  "company.rail.hide": "Server ausblenden",
  "company.select.failedTitle": "Server konnte nicht ausgewählt werden",
  "company.select.failedDescription": "Der Server konnte nicht gewechselt werden. Versuche es erneut.",
} as const satisfies PartialTranslation<typeof source>;
