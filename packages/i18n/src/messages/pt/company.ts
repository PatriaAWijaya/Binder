import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Exibição",
  "company.menu.layoutRail": "Barra",
  "company.menu.layoutMenu": "Menu",
  "company.rail.moved": "Servidor movido para a posição {position} de {total}.",
  "company.rail.thisComputer": "neste computador",
  "company.rail.unmute": "Reativar notificações",
  "company.rail.mute": "Silenciar servidor",
  "company.rail.notificationSettings": "Configurações de notificações",
  "company.rail.remove": "Remover servidor",
  "company.rail.restart": "Reiniciar servidor",
  "company.rail.leave": "Sair do servidor",
  "company.rail.delete": "Excluir servidor",
  "company.rail.hide": "Ocultar servidor",
  "company.select.failedTitle": "Não foi possível selecionar o servidor",
  "company.select.failedDescription": "Não foi possível trocar de servidor. Tente novamente.",
} as const satisfies PartialTranslation<typeof source>;
