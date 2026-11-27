import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/team";

export const messages = {
  "team.create": "新建团队",
  "team.createTitle": "创建团队",
  "team.editTitle": "编辑团队",
  "team.deleteTitle": "删除团队",
  "team.deleteConfirm": "归档{name}？其成员将保留；该团队将不再出现在新的归属中。",
  "team.fieldName": "名称",
  "team.fieldDescription": "描述",
  "team.fieldDivision": "部门",
  "team.noDivision": "无部门",
  "team.noTeams": "暂无团队。",
  "team.members": "成员",
  "team.edit": "编辑",
  "team.delete": "删除",
  "team.archived": "已归档",
  "team.nameRequired": "请输入团队名称。",
} as const satisfies PartialTranslation<typeof source>;
