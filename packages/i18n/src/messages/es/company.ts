import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Vista de servidores",
  "company.menu.layoutRail": "Barra",
  "company.menu.layoutMenu": "Menú",
  "company.rail.moved": "Servidor movido a la posición {position} de {total}.",
  "company.rail.thisComputer": "en este equipo",
  "company.rail.unmute": "Dejar de silenciar",
  "company.rail.mute": "Silenciar",
  "company.rail.notificationSettings": "Ajustes de notificaciones",
  "company.rail.remove": "Eliminar servidor",
  "company.rail.restart": "Reiniciar servidor",
  "company.rail.leave": "Abandonar servidor",
  "company.rail.delete": "Eliminar servidor",
  "company.rail.hide": "Ocultar servidor",
  "company.select.failedTitle": "No se pudo seleccionar el servidor",
  "company.select.failedDescription": "No se pudo cambiar de servidor. Inténtalo de nuevo.",
} as const satisfies PartialTranslation<typeof source>;
