void (async () => {
  const cfg = await chrome.storage.local.get(["platform", "accountId", "daemon", "pairingToken"]);
  if (!cfg.platform || !cfg.accountId || !cfg.pairingToken) return;
  const text = document.body?.innerText?.toLowerCase() ?? "";
  const halted =
    /captcha|checkpoint|verify your identity|verifikasi identitas|unusual activity|aktivitas tidak biasa/.test(text);
  await fetch(`${cfg.daemon || "http://127.0.0.1:38471"}/v1/extension/${cfg.platform}/event`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      accountId: cfg.accountId,
      pairingToken: cfg.pairingToken,
      event: halted ? "captcha" : "heartbeat",
      detail: halted ? "Captcha atau checkpoint terlihat, otomasi berhenti." : "Extension terhubung.",
    }),
  }).catch(() => {});
})();
