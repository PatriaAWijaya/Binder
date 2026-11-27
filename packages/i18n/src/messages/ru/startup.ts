import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/startup";

export const messages = {
  "startup.failedTitle": "BINDER не удалось запустить",
  "startup.failedBody":
    "{message}\n\nЛокальные данные не сброшены и не перезаписаны. Шаги восстановления — в руководстве по устранению неполадок.",
  "startup.archiveChangedTitle": "Файлы BINDER изменены",
  "startup.archiveChangedBody":
    "Другая программа изменила файл BINDER app.asar. Сейчас BINDER работает, но после выхода он больше не запустится.\n\nЧтобы исправить это, установите BINDER заново. Ваши локальные данные сохранятся.",
  "startup.archiveChangedDownload": "Скачать BINDER",
  "startup.filesDamagedBody":
    "Некоторые файлы BINDER повреждены или отсутствуют.\n\nЧтобы исправить это, установите BINDER заново. Ваши локальные данные сохранятся.",
  "startup.newerDataUpdatingTitle": "Обновление BINDER",
  "startup.newerDataUpdatingBody":
    "Более новая версия BINDER сохранила ваши данные. BINDER устанавливает последнюю версию и затем откроется снова.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.newerDataTitle": "Установите последнюю версию BINDER",
  "startup.newerDataBody":
    "Более новая версия BINDER сохранила ваши данные, и эта версия ({version}) не может их открыть. Установите последнюю версию, чтобы открыть данные.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.newerDataDownload": "Скачать BINDER",
  "startup.newerDataGuide": "Открыть руководство",
  "startup.newerDataQuit": "Выйти",
  "startup.newerDataLoopTitle": "Последняя версия BINDER не открылась",
  "startup.newerDataLoopBody":
    "Более новая версия BINDER сохранила ваши данные, и эта версия ({version}) не может их открыть. BINDER {loopVersion} несколько раз подряд останавливался до открытия, поэтому он не будет установлен снова.\n\nУстановите версию новее {loopVersion}, когда она появится. Чтобы получить помощь, откройте руководство.\n\nВаши локальные данные не были сброшены или перезаписаны.",
  "startup.newerDataReleases": "Показать версии",
  "startup.recoveryWindowTitle": "Восстановление BINDER",
  "startup.recoveryTitle": "BINDER не открылся",
  "startup.recoveryBody": {
    one: "BINDER {version} остановился до открытия {count} раз подряд. Ваши локальные данные не сброшены и не перезаписаны.",
    few: "BINDER {version} остановился до открытия {count} раза подряд. Ваши локальные данные не сброшены и не перезаписаны.",
    many: "BINDER {version} остановился до открытия {count} раз подряд. Ваши локальные данные не сброшены и не перезаписаны.",
    other:
      "BINDER {version} остановился до открытия {count} раза подряд. Ваши локальные данные не сброшены и не перезаписаны.",
  },
  "startup.recoveryHint":
    "Попробуйте снова или установите последнюю версию, которая открывалась. Чтобы получить помощь, экспортируйте диагностику и отправьте файл вместе с отчётом.",
  "startup.recoveryHintLatest":
    "BINDER не нашёл более раннюю версию, которая может открыть ваши данные. Попробуйте снова или установите последнюю версию. Чтобы получить помощь, экспортируйте диагностику и отправьте файл вместе с отчётом.",
  "startup.recoveryRetry": "Повторить",
  "startup.recoveryPreviousVersion": "Скачать прошлую версию",
  "startup.recoveryLatestVersion": "Скачать последнюю версию",
  "startup.recoveryExportDiagnostics": "Экспорт диагностики",
  "startup.recoveryOpenDataFolder": "Открыть папку данных",
  "startup.recoveryQuit": "Выйти",
  "startup.recoveryDiagnosticsSaved": "Файл диагностики сохранён.",
  "startup.recoveryActionFailed": "BINDER не удалось выполнить это действие.",
} as const satisfies PartialTranslation<typeof source>;
