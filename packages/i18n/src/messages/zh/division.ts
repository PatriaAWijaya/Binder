import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/division";

export const messages = {
  "division.structureTitle": "部门和团队",
  "division.structureDescription": "创建部门和团队，并查看各自的成员。",
  "division.create": "新建部门",
  "division.createTitle": "创建部门",
  "division.editTitle": "编辑部门",
  "division.deleteTitle": "删除部门",
  "division.deleteConfirm": "归档{name}？其团队和成员将保留；该部门将不再出现在新的归属中。",
  "division.fieldName": "名称",
  "division.fieldDescription": "描述",
  "division.fieldModel": "模型",
  "division.noModel": "不关联模型",
  "division.headCreateAgentFirst": "请先用其他模型创建一个助手。",
  "division.headLabel": "部门负责人",
  "division.headNeedAnotherModel": "请先连接另一个模型。",
  "division.headNone": "不设负责人",
  "division.headUsedByCeo": "CEO 在用",
  "division.noDivisions": "暂无部门。",
  "division.members": "成员",
  "division.teams": "团队",
  "division.edit": "编辑",
  "division.delete": "删除",
  "division.archived": "已归档",
  "division.nameRequired": "请输入部门名称。",
} as const satisfies PartialTranslation<typeof source>;
