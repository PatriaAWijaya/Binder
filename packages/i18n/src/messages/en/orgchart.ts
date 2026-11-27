import { defineMessages } from "../../message";

export const messages = defineMessages("orgchart", {
  "orgchart.title": "Organisation chart",
  "orgchart.description": "Who reports to whom, as two separate charts. People and agents never share one chart.",
  "orgchart.humansTitle": "People",
  "orgchart.agentsTitle": "Agents",
  "orgchart.listView": "List",
  "orgchart.graphView": "Chart",
  "orgchart.emptyHumans": "No people in the organisation yet.",
  "orgchart.emptyAgents": "No agents in the organisation yet.",
  "orgchart.unplacedTitle": "Not placed",
  "orgchart.unplacedHumansDescription":
    "These people report in a circle, so no reporting line reaches the top. Change one manager to place them.",
  "orgchart.unplacedAgentsDescription":
    "These agents report in a circle, so no reporting line reaches the top. Change one manager to place them.",
  "orgchart.reportsTo": "Reports to",
  "orgchart.noManager": "No manager (top level)",
  "orgchart.division": "Division",
  "orgchart.team": "Team",
  "orgchart.editAgentTitle": "Edit {name}’s placement",
  "orgchart.agentActive": "Active",
  "orgchart.agentIdle": "Idle",
  "orgchart.zoomIn": "Zoom in",
  "orgchart.zoomOut": "Zoom out",
  "orgchart.zoomFit": "Fit to screen",
  "orgchart.saveFailed": "Could not save the agent placement.",
});
