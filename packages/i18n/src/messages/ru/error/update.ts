import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/update";

export const messages = {
  "error.update.unsupported": "Обновления доступны в установленных сборках для компьютера.",
  "error.update.notReady": "Обновление не готово к установке.",
  "error.update.restartFailed": "BINDER не смог перезапуститься для установки обновления.",
  "error.update.downloadStalled": "Загрузка обновления перестала отвечать. Повторите попытку.",
  "error.update.installFailed":
    "Не удалось установить обновление. Закройте и снова откройте BINDER, затем повторите попытку.",
  "error.update.downloadFailed": "Не удалось загрузить обновление. Повторите попытку.",
  "error.update.checkFailed": "Не удалось проверить обновления. Повторите попытку.",
  "error.update.checkStalled": "Проверка обновлений перестала отвечать. Повторите попытку.",
  "error.update.checkOffline":
    "Не удалось связаться со службой обновлений. Проверьте подключение к интернету и повторите попытку.",
  "error.update.checkUnavailable": "Служба обновлений не ответила. BINDER сам повторит попытку через несколько минут.",
  "error.update.checkNoRelease":
    "Для этой платформы не найдено опубликованных обновлений. BINDER сам повторит попытку через несколько минут.",
  "error.update.managedByNix": "Обновления этой копии BINDER устанавливает Nix. Обновите её через Nix.",
  "error.update.managedByHost":
    "Обновления на этом Mac устанавливает хост. Обновление остаётся готовым до начала обслуживания хоста.",
  "error.update.siblingSession":
    "Из этого приложения всё ещё запущена другая сессия BINDER. Сначала закройте BINDER во всех других учётных записях macOS, затем установите обновление снова.",
  "error.update.siblingSessionSameAccount":
    "В этой учётной записи всё ещё работает другой процесс BINDER. Завершите его, затем установите обновление снова.",
  "error.update.siblingCheckFailed": "Не удалось проверить другие сессии BINDER. Повторите попытку перед установкой.",
  "error.update.readOnlyLocation":
    "BINDER не может устанавливать обновления из этого места. Закройте BINDER. В Finder перетащите BINDER в папку «Программы» (если он уже там, перетащите его наружу и обратно). Затем откройте BINDER и установите обновление снова.",
  "error.update.appImageMissing":
    "BINDER не может установить обновление, потому что его файл AppImage был перемещён, переименован или заменён. Закройте BINDER, затем снова откройте файл AppImage.",
  "error.update.appImageReadOnly":
    "BINDER не может устанавливать обновления в папку своего файла AppImage. Закройте BINDER, переместите файл AppImage в папку внутри домашней папки, затем откройте его и снова установите обновление.",
  "error.update.remoteDisabled": "Обновления от администраторов сервера отключены на этом компьютере.",
  "error.update.restartStarted": "BINDER уже перезапускается для установки обновления.",
  "error.update.alreadyRestarting": "BINDER уже перезапускается.",
} as const satisfies PartialTranslation<typeof source>;
