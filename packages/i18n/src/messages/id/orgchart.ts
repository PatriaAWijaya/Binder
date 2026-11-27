import type { PartialTranslation } from "../../message";
import type { messages as source } from "../en/orgchart";

export const messages = {
  "orgchart.title": "Bagan organisasi",
  "orgchart.description":
    "Siapa melapor ke siapa, dalam dua bagan terpisah. Orang dan agen tidak pernah berbagi satu bagan.",
  "orgchart.humansTitle": "Orang",
  "orgchart.agentsTitle": "Agen",
  "orgchart.listView": "Daftar",
  "orgchart.graphView": "Bagan",
  "orgchart.emptyHumans": "Belum ada orang di organisasi.",
  "orgchart.emptyAgents": "Belum ada agen di organisasi.",
  "orgchart.unplacedTitle": "Belum ditempatkan",
  "orgchart.unplacedHumansDescription":
    "Orang ini melapor melingkar, sehingga tidak ada jalur pelaporan yang sampai ke atas. Ubah satu atasan untuk menempatkan mereka.",
  "orgchart.unplacedAgentsDescription":
    "Agen ini melapor melingkar, sehingga tidak ada jalur pelaporan yang sampai ke atas. Ubah satu atasan untuk menempatkan mereka.",
  "orgchart.reportsTo": "Melapor ke",
  "orgchart.noManager": "Tanpa atasan (tingkat teratas)",
  "orgchart.division": "Divisi",
  "orgchart.team": "Tim",
  "orgchart.editAgentTitle": "Ubah penempatan {name}",
  "orgchart.agentActive": "Aktif",
  "orgchart.agentIdle": "Siaga",
  "orgchart.zoomIn": "Perbesar",
  "orgchart.zoomOut": "Perkecil",
  "orgchart.zoomFit": "Sesuaikan ke layar",
  "orgchart.saveFailed": "Penempatan agen tidak bisa disimpan.",
} as const satisfies PartialTranslation<typeof source>;
