import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Вид серверов",
  "company.menu.layoutRail": "Панель",
  "company.menu.layoutMenu": "Меню",
  "company.rail.moved": "Сервер перемещён на позицию {position} из {total}.",
  "company.rail.thisComputer": "на этом компьютере",
  "company.rail.unmute": "Включить уведомления",
  "company.rail.mute": "Отключить уведомления",
  "company.rail.notificationSettings": "Настройки уведомлений",
  "company.rail.remove": "Удалить сервер",
  "company.rail.restart": "Перезапустить сервер",
  "company.rail.leave": "Покинуть сервер",
  "company.rail.delete": "Удалить сервер",
  "company.rail.hide": "Скрыть сервер",
  "company.select.failedTitle": "Не удалось выбрать сервер",
  "company.select.failedDescription": "Не удалось переключить сервер. Повторите попытку.",
} as const satisfies PartialTranslation<typeof source>;
