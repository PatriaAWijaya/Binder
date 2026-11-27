import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Disposition",
  "company.menu.layoutRail": "Barre des serveurs",
  "company.menu.layoutMenu": "Menu des serveurs",
  "company.rail.moved": "Serveur déplacé en position {position} sur {total}.",
  "company.rail.thisComputer": "sur cet ordinateur",
  "company.rail.unmute": "Réactiver le son",
  "company.rail.mute": "Mettre en sourdine",
  "company.rail.notificationSettings": "Réglages des notifications",
  "company.rail.remove": "Supprimer le serveur",
  "company.rail.restart": "Redémarrer le serveur",
  "company.rail.leave": "Quitter le serveur",
  "company.rail.delete": "Supprimer le serveur",
  "company.rail.hide": "Masquer le serveur",
  "company.select.failedTitle": "Impossible de sélectionner le serveur",
  "company.select.failedDescription": "Impossible de changer de serveur. Réessayez.",
} as const satisfies PartialTranslation<typeof source>;
