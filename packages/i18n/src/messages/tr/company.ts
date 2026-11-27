import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "Sunucu düzeni",
  "company.menu.layoutRail": "Sunucu çubuğu",
  "company.menu.layoutMenu": "Sunucu menüsü",
  "company.rail.moved": "Sunucu {position}/{total} konumuna taşındı.",
  "company.rail.thisComputer": "bu bilgisayarda",
  "company.rail.unmute": "Sunucunun sesini aç",
  "company.rail.mute": "Sunucuyu sessize al",
  "company.rail.notificationSettings": "Bildirim ayarları",
  "company.rail.remove": "Sunucuyu kaldır",
  "company.rail.restart": "Sunucuyu yeniden başlat",
  "company.rail.leave": "Sunucudan ayrıl",
  "company.rail.delete": "Sunucuyu sil",
  "company.rail.hide": "Sunucuyu gizle",
  "company.select.failedTitle": "Sunucu seçilemedi",
  "company.select.failedDescription": "Sunucular arasında geçiş yapılamadı. Tekrar deneyin.",
} as const satisfies PartialTranslation<typeof source>;
