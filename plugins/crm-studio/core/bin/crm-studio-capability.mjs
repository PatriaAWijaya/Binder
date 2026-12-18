#!/usr/bin/env node
// Same capability catalog as UI and MCP. Local estimate only, no network.
import { capabilityCatalog, estimateCapability } from "../src/capability.mjs";

const [command, capabilityId, count] = process.argv.slice(2);
if (command === "list" || !command) {
  for (const cap of capabilityCatalog())
    console.log(`${cap.id}\t${cap.name}\t${cap.creditPerFound} kredit per ${cap.unit}`);
} else if (command === "estimate" && capabilityId) {
  console.log(estimateCapability(capabilityId, Number(count) || 1).verdict);
} else {
  console.error("Pakai: crm-studio-capability list | estimate <capabilityId> <jumlah>");
  process.exit(2);
}
