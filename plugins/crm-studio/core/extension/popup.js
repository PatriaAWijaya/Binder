const fields = ["platform", "accountId", "daemon", "pairingToken"];
chrome.storage.local.get(fields, (v) =>
  fields.forEach((f) => {
    if (v[f]) document.getElementById(f).value = v[f];
  }),
);
document.getElementById("save").onclick = () => {
  const value = Object.fromEntries(fields.map((f) => [f, document.getElementById(f).value.trim()]));
  chrome.storage.local.set(value, () => {
    document.getElementById("msg").textContent = "Pairing tersimpan di browser ini.";
  });
};
