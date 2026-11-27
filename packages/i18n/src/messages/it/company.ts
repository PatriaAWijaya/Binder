import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Layout dei server",
  "company.menu.layoutRail": "Barra dei server",
  "company.menu.layoutMenu": "Menu del server",
  "company.rail.moved": "Server spostato in posizione {position} di {total}.",
  "company.rail.thisComputer": "su questo computer",
  "company.rail.unmute": "Riattiva le notifiche",
  "company.rail.mute": "Silenzia server",
  "company.rail.notificationSettings": "Impostazioni delle notifiche",
  "company.rail.remove": "Rimuovi il server",
  "company.rail.restart": "Riavvia il server",
  "company.rail.leave": "Esci dal server",
  "company.rail.delete": "Elimina il server",
  "company.rail.hide": "Nascondi il server",
  "company.select.failedTitle": "Impossibile selezionare il server",
  "company.select.failedDescription": "Impossibile cambiare server. Riprova.",
} as const satisfies PartialTranslation<typeof source>;
