import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Układ serwerów",
  "company.menu.layoutRail": "Pasek serwerów",
  "company.menu.layoutMenu": "Menu serwerów",
  "company.rail.moved": "Przeniesiono serwer na pozycję {position} z {total}.",
  "company.rail.thisComputer": "na tym komputerze",
  "company.rail.unmute": "Wyłącz wyciszenie",
  "company.rail.mute": "Wycisz serwer",
  "company.rail.notificationSettings": "Ustawienia powiadomień",
  "company.rail.remove": "Usuń serwer",
  "company.rail.restart": "Uruchom ponownie serwer",
  "company.rail.leave": "Opuść serwer",
  "company.rail.delete": "Skasuj serwer",
  "company.rail.hide": "Ukryj serwer",
  "company.select.failedTitle": "Nie udało się wybrać serwera",
  "company.select.failedDescription": "Nie udało się przełączyć serwera. Spróbuj ponownie.",
} as const satisfies PartialTranslation<typeof source>;
