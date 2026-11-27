import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "تخطيط الخوادم",
  "company.menu.layoutRail": "شريط الخوادم",
  "company.menu.layoutMenu": "قائمة الخوادم",
  "company.rail.moved": "نُقل الخادم إلى الموضع {position} من {total}.",
  "company.rail.thisComputer": "على هذا الحاسوب",
  "company.rail.unmute": "إلغاء كتم الخادم",
  "company.rail.mute": "كتم الخادم",
  "company.rail.notificationSettings": "إعدادات الإشعارات",
  "company.rail.remove": "إزالة الخادم",
  "company.rail.restart": "إعادة تشغيل الخادم",
  "company.rail.leave": "مغادرة الخادم",
  "company.rail.delete": "حذف الخادم",
  "company.rail.hide": "إخفاء الخادم",
  "company.select.failedTitle": "تعذّر اختيار الخادم",
  "company.select.failedDescription": "تعذّر التبديل بين الخوادم. أعد المحاولة.",
} as const satisfies PartialTranslation<typeof source>;
