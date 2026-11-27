import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Serverindeling",
  "company.menu.layoutRail": "Serverbalk",
  "company.menu.layoutMenu": "Servermenu",
  "company.rail.moved": "Server verplaatst naar positie {position} van {total}.",
  "company.rail.thisComputer": "op deze computer",
  "company.rail.unmute": "Server niet meer dempen",
  "company.rail.mute": "Server dempen",
  "company.rail.notificationSettings": "Meldingsinstellingen",
  "company.rail.remove": "Server verwijderen",
  "company.rail.restart": "Server herstarten",
  "company.rail.leave": "Server verlaten",
  "company.rail.delete": "Server wissen",
  "company.rail.hide": "Server verbergen",
  "company.select.failedTitle": "Kan de server niet kiezen",
  "company.select.failedDescription": "Kan niet van server wisselen. Probeer het opnieuw.",
} as const satisfies PartialTranslation<typeof source>;
