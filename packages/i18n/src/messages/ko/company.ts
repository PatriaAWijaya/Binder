import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/company";

export const messages = {
  "company.menu.layout": "서버 레이아웃",
  "company.menu.layoutRail": "서버 레일",
  "company.menu.layoutMenu": "서버 메뉴",
  "company.rail.moved": "서버를 {total}개 중 {position}번째로 옮겼어요.",
  "company.rail.thisComputer": "이 컴퓨터",
  "company.rail.unmute": "서버 음소거 해제",
  "company.rail.mute": "서버 음소거",
  "company.rail.notificationSettings": "알림 설정",
  // The last items of the server menu. Leave is for a joined server; restart and delete are for a hosted server that the user owns.
  "company.rail.remove": "서버 제거",
  "company.rail.restart": "서버 다시 시작",
  "company.rail.leave": "서버 나가기",
  "company.rail.delete": "서버 삭제",
  "company.rail.hide": "서버 숨기기",
  "company.select.failedTitle": "서버를 선택할 수 없어요",
  "company.select.failedDescription": "서버를 전환할 수 없었어요. 다시 시도해 주세요.",
} as const satisfies PartialTranslation<typeof source>;
