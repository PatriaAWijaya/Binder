import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/orgchart";

export const messages = {
  "orgchart.title": "组织架构图",
  "orgchart.description": "谁向谁汇报，分为两张独立的图。人员与助手绝不共用一张图。",
  "orgchart.humansTitle": "人员",
  "orgchart.agentsTitle": "助手",
  "orgchart.listView": "列表",
  "orgchart.graphView": "图表",
  "orgchart.emptyHumans": "组织中暂无人员。",
  "orgchart.emptyAgents": "组织中暂无助手。",
  "orgchart.unplacedTitle": "未放置",
  "orgchart.unplacedHumansDescription": "这些人员处于循环汇报中，因此汇报线无法到达顶层。更改一位上级即可放置他们。",
  "orgchart.unplacedAgentsDescription": "这些助手处于循环汇报中，因此汇报线无法到达顶层。更改一位上级即可放置他们。",
  "orgchart.reportsTo": "汇报给",
  "orgchart.noManager": "无上级（顶层）",
  "orgchart.division": "部门",
  "orgchart.team": "团队",
  "orgchart.editAgentTitle": "编辑{name}的归属",
  "orgchart.agentActive": "在职",
  "orgchart.agentIdle": "空闲",
  "orgchart.zoomIn": "放大",
  "orgchart.zoomOut": "缩小",
  "orgchart.zoomFit": "适应屏幕",
  "orgchart.saveFailed": "无法保存助手归属。",
} as const satisfies PartialTranslation<typeof source>;
