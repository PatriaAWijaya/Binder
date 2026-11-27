import type { CompanyAgentOrgNode, CompanyHumanOrgNode } from "@openbot/contracts/ipc";

/**
 * The forest layout of the org chart (D22), reimplemented from the Paperclip OrgChart math:
 * a subtree is as wide as its children side by side, a parent sits centred above its children,
 * and roots sit side by side. The service already marks cycle nodes `unplaced`; only placed
 * nodes reach this layout, and the unplaced ones are listed below the chart instead.
 */
export const ORG_CARD_WIDTH = 200;
export const ORG_CARD_HEIGHT = 100;
export const ORG_GAP_X = 32;
export const ORG_GAP_Y = 80;
export const ORG_CHART_PAD = 60;

export interface OrgForestNode<T> {
  node: T;
  children: OrgForestNode<T>[];
}

export interface OrgChartPosition {
  x: number;
  y: number;
}

export interface OrgChartLayout {
  /** The top-left of each placed node, keyed by node id. */
  positions: Map<string, OrgChartPosition>;
  /** The parent of each placed node, keyed by node id, for drawing edges. */
  parents: Map<string, string>;
  width: number;
  height: number;
}

export type OrgHumanNode = CompanyHumanOrgNode;
export type OrgAgentNode = CompanyAgentOrgNode;

/** Builds the forest of the placed nodes: a node whose parent is missing becomes a root. */
export function buildOrgForest<T>(
  nodes: readonly T[],
  idOf: (node: T) => string,
  parentOf: (node: T) => string | null,
): OrgForestNode<T>[] {
  const ids = new Set(nodes.map((node) => idOf(node)));
  const byId = new Map<string, OrgForestNode<T>>();
  for (const node of nodes) {
    const wrapped: OrgForestNode<T> = { node, children: [] };
    byId.set(idOf(node), wrapped);
  }
  const roots: OrgForestNode<T>[] = [];
  for (const node of nodes) {
    const parent = parentOf(node);
    const wrapped = byId.get(idOf(node));
    if (!wrapped) continue;
    if (parent !== null && parent !== idOf(node) && ids.has(parent)) {
      byId.get(parent)?.children.push(wrapped);
    } else {
      roots.push(wrapped);
    }
  }
  return roots;
}

function subtreeWidth<T>(node: OrgForestNode<T>): number {
  if (node.children.length === 0) return ORG_CARD_WIDTH;
  return node.children.reduce((sum, child) => sum + subtreeWidth(child), 0) + ORG_GAP_X * (node.children.length - 1);
}

function layoutTree<T>(
  node: OrgForestNode<T>,
  idOf: (node: T) => string,
  left: number,
  top: number,
  positions: Map<string, OrgChartPosition>,
  parents: Map<string, string>,
  parentId: string | null,
): void {
  const width = subtreeWidth(node);
  const id = idOf(node.node);
  positions.set(id, { x: left + (width - ORG_CARD_WIDTH) / 2, y: top });
  if (parentId !== null) parents.set(id, parentId);
  let childLeft = left;
  for (const child of node.children) {
    const childWidth = subtreeWidth(child);
    layoutTree(child, idOf, childLeft, top + ORG_CARD_HEIGHT + ORG_GAP_Y, positions, parents, id);
    childLeft += childWidth + ORG_GAP_X;
  }
}

/** Lays the forest out left to right, roots side by side, and returns the canvas size. */
export function layoutOrgForest<T>(roots: readonly OrgForestNode<T>[], idOf: (node: T) => string): OrgChartLayout {
  const positions = new Map<string, OrgChartPosition>();
  const parents = new Map<string, string>();
  let left = ORG_CHART_PAD;
  let width = ORG_CHART_PAD * 2;
  let height = ORG_CHART_PAD * 2;
  for (const root of roots) {
    const rootWidth = subtreeWidth(root);
    layoutTree(root, idOf, left, ORG_CHART_PAD, positions, parents, null);
    left += rootWidth + ORG_GAP_X;
    width = left + ORG_CHART_PAD - ORG_GAP_X;
    height = Math.max(height, ORG_CHART_PAD + ORG_CARD_HEIGHT + ORG_CHART_PAD);
  }
  for (const position of positions.values()) {
    height = Math.max(height, position.y + ORG_CARD_HEIGHT + ORG_CHART_PAD);
  }
  if (roots.length === 0) {
    width = ORG_CHART_PAD * 2 + ORG_CARD_WIDTH;
    height = ORG_CHART_PAD * 2 + ORG_CARD_HEIGHT;
  }
  return { positions, parents, width, height };
}

/** The elbow edge of one parent to one child, as an SVG path: down, across, down. */
export function orgChartEdgePath(parent: OrgChartPosition, child: OrgChartPosition): string {
  const x1 = parent.x + ORG_CARD_WIDTH / 2;
  const y1 = parent.y + ORG_CARD_HEIGHT;
  const x2 = child.x + ORG_CARD_WIDTH / 2;
  const y2 = child.y;
  const midY = y1 + (y2 - y1) / 2;
  return `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;
}
