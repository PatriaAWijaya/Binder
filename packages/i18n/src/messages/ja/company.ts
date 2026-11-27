import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "サーバーの表示",
  "company.menu.layoutRail": "サーバーバー",
  "company.menu.layoutMenu": "サーバーメニュー",
  "company.rail.moved": "サーバーを {total} 件中 {position} 番目に移動しました。",
  "company.rail.thisComputer": "このコンピューター上",
  "company.rail.unmute": "サーバーのミュートを解除",
  "company.rail.mute": "サーバーをミュート",
  "company.rail.notificationSettings": "通知の設定",
  "company.rail.remove": "サーバーを削除",
  "company.rail.restart": "サーバーを再起動",
  "company.rail.leave": "サーバーから退出",
  "company.rail.delete": "サーバーを削除",
  "company.rail.hide": "サーバーを非表示",
  "company.select.failedTitle": "サーバーを選択できませんでした",
  "company.select.failedDescription": "サーバーを切り替えられませんでした。もう一度お試しください。",
} as const satisfies PartialTranslation<typeof source>;
