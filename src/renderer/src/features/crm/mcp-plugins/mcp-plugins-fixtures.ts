// Fixtures for the MCP plugins panel test and stories. Synthetic data only.

import type { CrmMcpPluginsStatus, CrmMcpPluginsText, McpPluginsPort } from "./mcp-plugins-port";

export const mcpPluginsFixtureText: CrmMcpPluginsText = {
  title: "Plugin MCP",
  description: "Lihat plugin mana yang sedang berjalan dan berapa banyak alat yang disediakan masing masing plugin.",
  loading: "Memuat plugin",
  refresh: "Segarkan",
  column: {
    plugin: "Plugin",
    status: "Status",
    tools: "Alat",
  },
  stateLabel: {
    inactive: "Belum aktif",
    starting: "Sedang dimulai",
    active: "Aktif",
    failed: "Gagal",
  },
  reasonLabel: {
    "component-missing": "Ada komponen yang dibutuhkan tidak ditemukan.",
    "gateway-disconnected": "Gateway terputus.",
    "health-mismatch": "Hasil pemeriksaan kesehatan tidak sesuai yang diharapkan.",
    "license-expired": "Lisensi sudah kedaluwarsa.",
    unknown: "Alasan tidak diketahui.",
  },
  pluginLabel: {
    "crm-scrape": "Pengumpulan prospek",
    "crm-segment": "Segmen",
    "crm-followup": "Tindak lanjut",
    "crm-channels": "Kanal",
    "crm-memory": "Memori",
    "crm-dashboard": "Dasbor",
  },
  totalTools: (count) => `${count} alat siap digunakan sekarang`,
};

const PLUGINS = [
  { id: "crm-scrape", toolCount: 23 },
  { id: "crm-segment", toolCount: 3 },
  { id: "crm-followup", toolCount: 3 },
  { id: "crm-channels", toolCount: 4 },
  { id: "crm-memory", toolCount: 2 },
  { id: "crm-dashboard", toolCount: 4 },
] as const;

export const INACTIVE_PLUGINS: CrmMcpPluginsStatus = {
  plugins: PLUGINS.map((plugin) => ({ ...plugin, state: "inactive" as const, reason: null })),
  totalTools: 0,
};

export const ACTIVE_PLUGINS: CrmMcpPluginsStatus = {
  plugins: PLUGINS.map((plugin) => ({ ...plugin, state: "active" as const, reason: null })),
  totalTools: 39,
};

export function createFakeMcpPluginsPort(status: CrmMcpPluginsStatus = ACTIVE_PLUGINS): McpPluginsPort {
  return { getPlugins: async () => status };
}
