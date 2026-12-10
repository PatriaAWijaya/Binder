# Lapisan suara Tahap 2 (R48) — CRM Studio
#
# Isi:
#   asterisk/        — konfigurasi Asterisk 20.6.0 HANYA loopback lokal
#                      (salinan produksi dari spike Fase 0). TIDAK ADA
#                      trunk aktif di sini: trunk Telnyx + WhatsApp tetap
#                      di logs/fonoster-spike/asterisk/trunk-*.conf sebagai
#                      konfigurasi DISIAPKAN (placeholder) — aktif hanya
#                      sesudah Patria memberi akun/kredensial.
#   audio/           — prompt penelepon simulasi (Piper, 8 kHz mono):
#                      q1 (tanya paket), q2 (minta manusia), tolak, janji,
#                      operator.
#   udp_shim.c/.so   — shim LD_PRELOAD (spike Fase 0 §2.1): sandbox VM ini
#                      memblokir sendto()/sendmsg() UDP (EPERM); shim
#                      mengarahkan kiriman lewat connect() socket asli.
#                      HANYA dibutuhkan di VM ini; di host normal (MacBook/
#                      VPS) JANGAN dipakai. Bukan bagian logika produk.
#
# Cara kerja loopback (pilot): worker crm_voice.py -> server agen suara
# (agen_suara.py, port 3407) -> bot Pipecat (extension 1001) + Asterisk
# originate Local/<skenario>@spike-caller -> bot berbicara dengan
# penelepon simulasi. TIDAK ADA panggilan ke nomor nyata di jalur ini.
#
# Jalur live (WA Business Calling API / PSTN Telnyx) BELUM ADA:
# butuh onboarding Cloud API + izin panggil Meta (Patria) atau akun
# Telnyx (Patria). Sampai jalur itu ada, daemon worker MENOLAK dial
# untuk pemicu nyata; uji loopback hanya lewat --uji-panggilan.
