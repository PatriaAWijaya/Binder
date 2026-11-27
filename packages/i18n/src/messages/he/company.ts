import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "פריסת השרתים",
  "company.menu.layoutRail": "פס שרתים",
  "company.menu.layoutMenu": "תפריט שרתים",
  "company.rail.moved": "השרת הועבר למיקום {position} מתוך {total}.",
  "company.rail.thisComputer": "במחשב הזה",
  "company.rail.unmute": "ביטול השתקת השרת",
  "company.rail.mute": "השתקת השרת",
  "company.rail.notificationSettings": "הגדרות התראות",
  "company.rail.remove": "הסרת השרת",
  "company.rail.restart": "הפעלת השרת מחדש",
  "company.rail.leave": "עזיבת השרת",
  "company.rail.delete": "מחיקת השרת",
  "company.rail.hide": "הסתרת השרת",
  "company.select.failedTitle": "לא ניתן לבחור את השרת",
  "company.select.failedDescription": "לא ניתן להחליף שרתים. אפשר לנסות שוב.",
} as const satisfies PartialTranslation<typeof source>;
