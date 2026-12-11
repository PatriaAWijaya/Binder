#!/usr/bin/env python3
"""Agen suara Pipecat (R48, Tahap 2) — CRM Studio.

Dua mode dalam satu berkas (impor Pipecat HANYA di jalur bot, supaya
mode server bisa jalan dengan python3 sistem/stdlib saja):
  --server [--port 3407]  : server HTTP loopback. POST /panggil menerima
                            satu panggilan (satu-per-satu, konkurensi 1
                            pilot), menyalakan bot sebagai subprocess,
                            meng-originate via Asterisk CLI, menunggu hasil,
                            menyalin rekaman, mengembalikan JSON hasil.
                            GET /health -> {"ok": true, "sibuk": bool}.
  --bot --konteks K --hasil H --log L
                          : satu proses bot Pipecat untuk SATU panggilan
                            (pola Fase 0: satu proses per panggilan, karena
                            PipelineTask Pipecat melayani satu sesi; proses
                            baru per panggilan lebih andal daripada
                            memakai ulang task). Keluar 0 bila hasil
                            tertulis (hasil apapun, termasuk menolak /
                            tidak_dijawab — itu HASIL, bukan galat).

Jalur audio (terbukti spike Fase 0, logs/fase0-fonoster-spike.md):
  Asterisk 20.6.0 (loopback 127.0.0.1:5060, PJSIP) --SIP/ulaw--> baresip
  Bot sebagai extension 1001 (trunk mode, reg_interval=0, kontak statis).
  Pipeline: SIPTransport -> VAD Silero -> Whisper tiny (id) -> LLM
  (qwen2.5:3b via Ollama terowongan, timeout 8 dtk, think:false;
   mati/timeout -> balasan berbasis aturan) -> Piper
  (id_ID-news_tts-medium) -> transport.output().
  Tiga perbaikan Fase 0 dipertahankan: push_frame eksplisit,
  audio_in/out_enabled=True, VADProcessor wajib untuk STT.

Batasan yang dicatat jujur (bukan disembunyikan):
- Bot <-> PBX TANPA auth (anomali digest baresip-python 0.7.0, Fase 0
  §2.1): endpoint 1001 loopback-only, tanpa kredensial — HARUS
  diselesaikan sebelum dipakai di luar lab loopback.
- Shim UDP (code/suara/udp_shim.so, LD_PRELOAD) WAJIB di VM ini
  (sandbox memblokir sendto UDP); di host normal JANGAN dipakai.
- Barge-in untuk pesan pertama (pengungkapan AI) tidak bisa dimatikan
  per-pesan di Pipecat 1.18 — sapaan diucapkan segera saat tersambung.
- Venv Pipecat dipakai ulang dari logs/spike-pipecat/venv (793 MB,
  terbukti 7 Des 2026) — belum dipindah ke lokasi produksi; pemindahan
  dicatat sebagai utang, bukan dikerjakan diam-diam di tahap ini.

Jalankan server (sebagai hatch, dari code/):
  CRM_VOICE_PORT=3407 python3 agen_suara.py --server
Jalankan satu panggilan (uji, dari code/):
  python3 agen_suara.py --sekali --konteks /tmp/konteks-uji.json
"""
import argparse
import asyncio
import json
import os
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from zoneinfo import ZoneInfo

# no_proxy merusak httpx/klien HTTP (temuan Tahap 0) — bersihkan sebelum
# impor layanan apa pun (bot memanggil Ollama via urllib).
for _k in ("no_proxy", "NO_PROXY"):
    os.environ.pop(_k, None)

BASE = Path(__file__).resolve().parent
SUARA_DIR = BASE / "suara"
VENV_PY = BASE.parent / "logs" / "spike-pipecat" / "venv" / "bin" / "python"
SHIM = SUARA_DIR / "udp_shim.so"
AST_CONF = SUARA_DIR / "asterisk" / "asterisk.conf"
SPOOL_DIR = SUARA_DIR / "asterisk" / "spool"
REKAMAN_DIR = BASE / "data" / "rekaman-suara"
ASTERISK_BIN = "/usr/sbin/asterisk"

WIB = ZoneInfo("Asia/Jakarta")
PORT_DEFAULT = 3407
BATAS_DURASI_DETIK = 300      # rencana 2.1: maks 300 detik per panggilan
BATAS_TUNGGU_BOT_DETIK = 60   # bot siap (model termuat) sebelum originate
BATAS_TUNGGU_SAMBUNG_DETIK = 20  # tersambung sesudah originate
BATAS_TUNGGU_HASIL_DETIK = 330   # 300 detik panggilan + margin 30 detik
MODEL_TIMEOUT_DETIK = 8       # rencana 2.1: fallback berjenjang ~8 detik

sys.path.insert(0, str(BASE))
import suara_naskah as naskah  # noqa: E402  (stdlib saja)


def _wib() -> str:
    return datetime.now(WIB).strftime("%H:%M:%S")


def _tulis_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")


# ======================================================================
# MODE BOT — Pipecat (hanya dijalankan dengan python venv)
# ======================================================================

def jalankan_bot(konteks_path: Path, hasil_path: Path, log_path: Path) -> int:
    """Satu proses bot untuk satu panggilan. Return 0 bila hasil tertulis."""
    konteks = json.loads(konteks_path.read_text(encoding="utf-8"))
    log_path.parent.mkdir(parents=True, exist_ok=True)
    hasil_path.parent.mkdir(parents=True, exist_ok=True)

    def catat(jenis: str, isi: str = "") -> None:
        baris = {"jenis": jenis, "isi": isi, "wib": _wib()}
        with open(log_path, "a", encoding="utf-8") as fh:
            fh.write(json.dumps(baris, ensure_ascii=False) + "\n")
        print(f"[{baris['wib']}] {jenis}: {isi}", flush=True)

    # Impor Pipecat HANYA di sini (mode server tidak boleh membutuhkannya).
    from pipecat.frames.frames import (
        EndFrame,
        LLMContextFrame,
        LLMFullResponseEndFrame,
        LLMFullResponseStartFrame,
        OutputAudioRawFrame,
        TextFrame,
    )
    from pipecat.pipeline.pipeline import Pipeline
    from pipecat.pipeline.task import PipelineParams, PipelineTask
    from pipecat.audio.vad.silero import SileroVADAnalyzer
    from pipecat.processors.audio.vad_processor import VADProcessor
    from pipecat.processors.aggregators.llm_context import LLMContext
    from pipecat.processors.aggregators.llm_response_universal import (
        LLMContextAggregatorPair,
    )
    from pipecat.processors.frame_processor import FrameProcessor
    from pipecat.services.piper.tts import PiperTTSService
    from pipecat.services.whisper.stt import WhisperSTTService
    from pipecat.transcriptions.language import Language
    from pipecat.transports.sip.connection import SIPConnection
    from pipecat.transports.sip.transport import SIPParams, SIPTransport
    from pipecat.workers.runner import WorkerRunner

    from draft_followup import OLLAMA_BASE, OLLAMA_MODEL

    _OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def panggil_model(prompt_sistem: str, riwayat: list[dict]) -> str | None:
        """Satu panggilan /api/chat (timeout 8 dtk). Gagal apa pun -> None
        (fallback aturan, bukan galat — jalur cadangan 1.0)."""
        pesan = [{"role": "system", "content": prompt_sistem}]
        pesan.extend(riwayat[-6:])  # 3 giliran terakhir saja (hemat konteks)
        body = json.dumps({
            "model": OLLAMA_MODEL, "stream": False, "think": False,
            "messages": pesan,
            "options": {"temperature": 0.3},
        }).encode()
        req = urllib.request.Request(
            OLLAMA_BASE + "/api/chat", data=body,
            headers={"Content-Type": "application/json"}, method="POST")
        try:
            with _OPENER.open(req, timeout=MODEL_TIMEOUT_DETIK) as resp:
                data = json.loads(resp.read().decode())
            isi = (data.get("message") or {}).get("content") or ""
            import re as _re
            isi = _re.sub(r"<think>.*?</think>", "", isi, flags=_re.S).strip()
            if not isi:
                return None
            # Maks 2 kalimat per giliran (naskah) + cap 400 karakter.
            kalimat = _re.split(r"(?<=[.!?])\s+", isi)
            isi = " ".join(kalimat[:2])[:400].strip()
            return isi or None
        except Exception as e:  # noqa: BLE001 — model mati = fallback
            catat("model_gagal", str(e)[:200])
            return None

    class LLMSuara(FrameProcessor):
        """LLM suara: aturan dulu (aksi deterministik), model untuk isi.

        Aturan TIDAK PERNAH dibalik model (pola jalur cadangan 1.0):
        tolak/transfer/tutup/janji/callback diputuskan aturan dari
        transkrip; model hanya menyusun kalimat jawaban biasa. Bila model
        mati/timeout -> balasan aturan (JAWABAN_UMUM).
        """

        def __init__(self, transport, tugas_ref):
            super().__init__()
            self._transport = transport
            self._tugas_ref = tugas_ref  # dict {"tugas": PipelineTask|None}
            self._transfer_diminta = False
            self._tutup_diminta = False
            self.transkrip: list[dict] = []
            self.hasil = "minat"  # default: lead terlibat -> minat (Warm)
            self.waktu_janji = None
            self.waktu_callback = None
            self._menunggu_waktu_untuk = None  # 'janji' | 'callback' | None
            self._waktu_transkrip = None
            self._waktu_mulai = None

        async def process_frame(self, frame, direction):
            await super().process_frame(frame, direction)
            if not isinstance(frame, LLMContextFrame):
                await self.push_frame(frame, direction)
                return
            pesan_user = ""
            for m in frame.context.messages:
                if m.get("role") == "user":
                    pesan_user = m.get("content", "")
            teks = (pesan_user or "").strip()
            if not teks:
                await self.push_frame(frame, direction)
                return
            self.transkrip.append({"arah": "lead", "teks": teks, "wib": _wib()})
            catat("transkrip_final", teks)
            self._waktu_transkrip = time.monotonic()
            # Bila giliran sebelumnya meminta waktu janji/callback, parse
            # jawaban ini sebagai waktu (konservatif: None bila ragu).
            if self._menunggu_waktu_untuk:
                waktu = naskah.parse_waktu_janji(
                    teks, datetime.now(WIB).replace(tzinfo=None))
                if waktu is not None:
                    if self._menunggu_waktu_untuk == "janji":
                        self.waktu_janji = waktu.isoformat()
                        self.hasil = "janji_temu"
                        balasan = ("Baik, saya catat janji temunya. "
                                   "Tim kami akan menghubungi Bapak atau Ibu "
                                   "untuk konfirmasi. Terima kasih.")
                        aksi = "tutup"
                    else:
                        self.waktu_callback = waktu.isoformat()
                        self.hasil = "minta_telepon_balik"
                        balasan = ("Baik, saya catat. Kami akan menelepon "
                                   "kembali di waktu itu. Terima kasih.")
                        aksi = "tutup"
                    self._menunggu_waktu_untuk = None
                    await self._ucap(balasan, aksi)
                    return
                # Waktu tidak terparse -> tanya ulang sekali, lalu serahkan.
                self._menunggu_waktu_untuk = None
                balasan = ("Maaf, saya belum menangkap waktunya. Boleh "
                           "diulangi hari dan jamnya?")
                await self._ucap(balasan, "jawab")
                return
            balasan, aksi = naskah.balasan_aturan(teks)
            if aksi == "transfer":
                self.hasil = "transfer"
            elif aksi == "tolak":
                self.hasil = "menolak"
            elif aksi == "janji":
                self._menunggu_waktu_untuk = "janji"
            elif aksi == "callback":
                self._menunggu_waktu_untuk = "callback"
            if aksi in ("jawab", "janji", "callback") and aksi != "jawab":
                # janji/callback: balasan aturan sudah berupa pertanyaan waktu.
                await self._ucap(balasan, aksi)
                return
            if aksi == "jawab":
                # Model menyusun jawaban biasa; gagal -> aturan umum.
                riwayat = [
                    {"role": "user" if t["arah"] == "lead" else "assistant",
                     "content": t["teks"]}
                    for t in self.transkrip
                ]
                prompt_sistem = naskah.susun_prompt_sistem(
                    konteks.get("nama") or "", konteks.get("kategori") or "",
                    konteks.get("kota") or "",
                    konteks.get("ringkasan_thread") or "",
                    konteks.get("alasan_pemicu") or "")
                jawaban = await asyncio.to_thread(
                    panggil_model, prompt_sistem, riwayat)
                if jawaban:
                    balasan = jawaban
                    # Model tidak boleh membalik aksi aturan: bila model
                    # mengucapkan transfer/tolak, tetap pakai aksi aturan.
                    catat("balasan_model", balasan)
                else:
                    catat("balasan_fallback_aturan", balasan)
            await self._ucap(balasan, aksi)

        async def _ucap(self, balasan: str, aksi: str) -> None:
            self.transkrip.append({"arah": "bot", "teks": balasan, "wib": _wib()})
            catat("balasan", balasan + f" [aksi={aksi}]")
            await self.push_frame(LLMFullResponseStartFrame())
            await self.push_frame(TextFrame(balasan))
            await self.push_frame(LLMFullResponseEndFrame())
            if aksi == "transfer" and not self._transfer_diminta:
                self._transfer_diminta = True
                asyncio.create_task(self._lakukan_transfer())
            elif aksi in ("tutup", "tolak"):
                asyncio.create_task(self._tutup_panggilan())

        async def _lakukan_transfer(self) -> None:
            await asyncio.sleep(6)  # kalimat sambung selesai diucapkan
            catat("transfer_refer", "sip:1003@127.0.0.1:5060")
            galat = await self._transport.sip_refer(
                {"toEndPoint": "sip:1003@127.0.0.1:5060"})
            catat("transfer_hasil",
                  "galat: " + str(galat) if galat else "REFER terkirim")

        async def _tutup_panggilan(self) -> None:
            await asyncio.sleep(6)
            catat("tutup_panggilan", "task.cancel()")
            tugas = self._tugas_ref.get("tugas")
            if tugas is not None:
                await tugas.cancel()

    class MeterAudio(FrameProcessor):
        """Mencatat latensi giliran (transkrip final -> audio TTS pertama)."""

        def __init__(self, llm):
            super().__init__()
            self._llm = llm
            self._menunggu_audio = False

        async def process_frame(self, frame, direction):
            await super().process_frame(frame, direction)
            if isinstance(frame, LLMFullResponseStartFrame):
                self._menunggu_audio = True
            elif isinstance(frame, OutputAudioRawFrame) and self._menunggu_audio:
                self._menunggu_audio = False
                t0 = getattr(self._llm, "_waktu_transkrip", None)
                if t0 is not None:
                    catat("latensi_giliran_detik", f"{time.monotonic() - t0:.2f}")
            await self.push_frame(frame, direction)

    async def main() -> None:
        stt = WhisperSTTService(
            settings=WhisperSTTService.Settings(model="tiny", language=Language.ID))
        tts = PiperTTSService(
            settings=PiperTTSService.Settings(voice="id_ID-news_tts-medium"))
        koneksi = SIPConnection(
            user="1001",
            domain="127.0.0.1",
            password="spike-bot-1001",  # kata sandi UJI LOKAL saja (auth 1001 dicabut)
            registrar="sip:127.0.0.1:5060;transport=tcp",
            transport="udp",
            sip_port=5062,
            net_interface="127.0.0.1",
            reg_interval=0,  # trunk mode: tanpa REGISTER, kontak statis
        )
        transport = SIPTransport(
            koneksi,
            params=SIPParams(auto_answer=True, audio_in_enabled=True,
                             audio_out_enabled=True),
        )
        tugas_ref: dict = {"tugas": None}
        llm = LLMSuara(transport, tugas_ref)
        meter = MeterAudio(llm)
        konteks_llm = LLMContext(
            [{"role": "system",
              "content": naskah.susun_prompt_sistem(
                  konteks.get("nama") or "", konteks.get("kategori") or "",
                  konteks.get("kota") or "",
                  konteks.get("ringkasan_thread") or "",
                  konteks.get("alasan_pemicu") or "")}])
        agregator = LLMContextAggregatorPair(konteks_llm)
        vad = VADProcessor(vad_analyzer=SileroVADAnalyzer())
        pipeline = Pipeline([
            transport.input(), vad, stt, agregator.user(), llm, tts, meter,
            agregator.assistant(), transport.output(),
        ])
        tugas = PipelineTask(
            pipeline, params=PipelineParams(allow_interruptions=True),
            start_timeout_secs=900)
        tugas_ref["tugas"] = tugas
        llm._waktu_mulai = time.monotonic()

        def tulis_hasil(status: str, galat: str | None = None) -> None:
            durasi = None
            if llm._waktu_mulai is not None:
                durasi = round(time.monotonic() - llm._waktu_mulai)
            hasil = {
                "id_panggilan": konteks.get("id_panggilan"),
                "lead_id": konteks.get("lead_id"),
                "status": status,
                "hasil": llm.hasil if llm.transkrip else "gagal_teknis",
                "durasi_detik": durasi,
                "ringkasan": _ringkas(llm),
                "transkrip": llm.transkrip,
                "waktu_janji": llm.waktu_janji,
                "waktu_callback": llm.waktu_callback,
                "galat": galat,
            }
            if not llm.transkrip and status == "selesai":
                hasil["galat"] = "tidak ada transkrip (audio tidak masuk)"
            _tulis_json(hasil_path, hasil)
            catat("hasil_ditulis", hasil["hasil"])

        def _ringkas(llm_obj) -> str:
            lead_kata = [t["teks"] for t in llm_obj.transkrip if t["arah"] == "lead"]
            if not lead_kata:
                return "Panggilan tersambung, lead tidak berbicara."
            inti = lead_kata[-1][:160]
            peta = {
                "janji_temu": "Lead setuju janji temu.",
                "minat": "Lead bertanya tentang paket dan terlibat.",
                "minta_telepon_balik": "Lead minta ditelepon kembali.",
                "menolak": "Lead menolak.",
                "transfer": "Lead minta bicara dengan manusia, diteruskan.",
                "tidak_dijawab": "Lead tidak menjawab.",
                "gagal_teknis": "Panggilan gagal teknis.",
            }
            return f"{peta.get(llm_obj.hasil, '')} Terakhir lead berkata: {inti}"

        @transport.event_handler("on_client_connected")
        async def on_client_connected(transport_, client):
            catat("panggilan_tersambung", str(client))
            llm._waktu_mulai = time.monotonic()
            await tugas.queue_frames([
                LLMFullResponseStartFrame(),
                TextFrame(naskah.SAPAAN),
                LLMFullResponseEndFrame(),
            ])

        @transport.event_handler("on_client_disconnected")
        async def on_client_disconnected(transport_, client):
            catat("panggilan_berakhir", str(client))
            tulis_hasil("selesai")
            await tugas.cancel()

        async def _pengawas_durasi() -> None:
            # Batas 300 detik: tutup sopan, bukan diputus paksa di tengah kalimat.
            await asyncio.sleep(BATAS_DURASI_DETIK)
            catat("batas_durasi", "300 detik tercapai, menutup")
            try:
                await tugas.queue_frames([
                    LLMFullResponseStartFrame(),
                    TextFrame("Maaf, waktu panggilan kita sudah hampir habis. "
                              "Tim kami akan menghubungi Bapak atau Ibu lagi. "
                              "Terima kasih."),
                    LLMFullResponseEndFrame(),
                ])
                await asyncio.sleep(8)
            except Exception:  # noqa: BLE001 — penutup gagal, tetap tutup
                pass
            tulis_hasil("selesai", galat="batas durasi 300 detik")
            await tugas.cancel()

        asyncio.create_task(_pengawas_durasi())
        # Pemanasan model SEBELUM bot_mulai (server hanya originate sesudah
        # baris itu): panggilan /api/chat pertama sesudah idle bisa 10-20
        # detik (model dimuat ulang); tanpa pemanasan, giliran pertama
        # telat dan penelepon uji sudah menutup sebelum balasan terucap
        # (uji 2.1 pertama, 8 Des 2026: transkrip 10:58:23, tutup 10:58:29,
        # balasan model tidak sempat keluar). Gagal pemanasan = lanjut
        # dengan fallback aturan (bukan galat).
        try:
            await asyncio.to_thread(
                panggil_model,
                "Kamu asisten suara AI. Jawab SATU kata saja.",
                [{"role": "user", "content": "siap?"}])
            catat("model_hangat", OLLAMA_MODEL)
        except Exception as e:  # noqa: BLE001 — pemanasan gagal = lanjut
            catat("model_dingin", str(e)[:200])
        catat("bot_mulai", "menunggu panggilan di 1001")
        runner = WorkerRunner()
        try:
            await runner.run(tugas)
        finally:
            if not hasil_path.exists():
                tulis_hasil("gagal", galat="bot berakhir tanpa hasil")

    asyncio.run(main())
    return 0


# ======================================================================
# MODE SERVER — HTTP loopback (stdlib saja)
# ======================================================================

def _asterisk_jalan() -> bool:
    # -C WAJIB: tanpa itu asterisk -rx mencari .ctl di /var/run/asterisk
    # (default sistem), bukan di astrundir konfigurasi ini.
    r = subprocess.run([ASTERISK_BIN, "-C", str(AST_CONF), "-rx",
                        "core show version"],
                       capture_output=True, text=True, timeout=15)
    return r.returncode == 0 and "Asterisk" in (r.stdout + r.stderr)


def _originate(target: str) -> tuple[bool, str]:
    """Originate via Asterisk CLI. Return (ok, keluaran)."""
    cmd = f"channel originate {target} extension 1001@spike-bot"
    r = subprocess.run([ASTERISK_BIN, "-C", str(AST_CONF), "-rx", cmd],
                       capture_output=True, text=True, timeout=30)
    keluar = (r.stdout + r.stderr).strip()
    return r.returncode == 0, keluar


def _dial(konteks: dict, kerja_dir: Path) -> dict:
    """Satu panggilan penuh: nyalakan bot -> originate -> tunggu hasil.

    Return dict hasil (selalu ada kunci hasil/status; gagal teknis bila
    Asterisk mati / bot tidak siap / tidak tersambung).
    """
    id_panggilan = konteks.get("id_panggilan") or "tanpa-id"
    hasil_path = kerja_dir / f"hasil-{id_panggilan}.json"
    log_path = kerja_dir / f"bot-{id_panggilan}.jsonl"
    konteks_path = kerja_dir / f"konteks-{id_panggilan}.json"
    # HAPUS berkas run lama dengan id yang sama — kalau tidak, pengecekan
    # "bot siap" (baris bot_mulai) dan "hasil ada" langsung lolos dari
    # berkas basi dan panggilan tidak pernah terjadi (bug 8 Des 2026:
    # --sekali kedua kembali dalam 0,3 detik dengan hasil run pertama).
    for _p in (hasil_path, log_path):
        _p.unlink(missing_ok=True)
    _tulis_json(konteks_path, konteks)

    if not _asterisk_jalan():
        return {"id_panggilan": id_panggilan,
                "lead_id": konteks.get("lead_id"),
                "status": "gagal", "hasil": "gagal_teknis",
                "durasi_detik": None, "ringkasan": "",
                "transkrip": [], "waktu_janji": None,
                "waktu_callback": None,
                "galat": "Asterisk tidak jalan (cek code/suara/asterisk)"}
    if not VENV_PY.exists():
        return {"id_panggilan": id_panggilan,
                "lead_id": konteks.get("lead_id"),
                "status": "gagal", "hasil": "gagal_teknis",
                "durasi_detik": None, "ringkasan": "",
                "transkrip": [], "waktu_janji": None,
                "waktu_callback": None,
                "galat": f"venv Pipecat tidak ada: {VENV_PY}"}

    # Snapshot spool (rekaman dicari dari berkas BARU sesudah panggilan).
    sebelum = {p.name: p.stat().st_mtime for p in SPOOL_DIR.glob("*.wav")} \
        if SPOOL_DIR.exists() else {}

    env = dict(os.environ)
    if SHIM.exists():
        env["LD_PRELOAD"] = str(SHIM)
    env.pop("no_proxy", None)
    env.pop("NO_PROXY", None)
    bot = subprocess.Popen(
        [str(VENV_PY), str(BASE / "agen_suara.py"), "--bot",
         "--konteks", str(konteks_path), "--hasil", str(hasil_path),
         "--log", str(log_path)],
        env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        # Tunggu bot siap (baris bot_mulai di log) sebelum originate.
        siap = False
        for _ in range(BATAS_TUNGGU_BOT_DETIK * 2):
            if log_path.exists() and "bot_mulai" in log_path.read_text(
                    encoding="utf-8", errors="replace"):
                siap = True
                break
            if bot.poll() is not None:
                break
            time.sleep(0.5)
        if not siap:
            bot.kill()
            return {"id_panggilan": id_panggilan,
                    "lead_id": konteks.get("lead_id"),
                    "status": "gagal", "hasil": "gagal_teknis",
                    "durasi_detik": None, "ringkasan": "",
                    "transkrip": [], "waktu_janji": None,
                    "waktu_callback": None,
                    "galat": "bot tidak siap dalam 60 detik (cek log bot)"}
        ok, keluar = _originate(konteks["target"])
        if not ok:
            bot.kill()
            return {"id_panggilan": id_panggilan,
                    "lead_id": konteks.get("lead_id"),
                    "status": "gagal", "hasil": "gagal_teknis",
                    "durasi_detik": None, "ringkasan": "",
                    "transkrip": [], "waktu_janji": None,
                    "waktu_callback": None,
                    "galat": f"originate gagal: {keluar[:300]}"}
        # Tunggu tersambung (baris panggilan_tersambung di log bot).
        tersambung = False
        for _ in range(BATAS_TUNGGU_SAMBUNG_DETIK * 2):
            if log_path.exists() and "panggilan_tersambung" in log_path.read_text(
                    encoding="utf-8", errors="replace"):
                tersambung = True
                break
            if bot.poll() is not None:
                break
            time.sleep(0.5)
        if not tersambung:
            bot.kill()
            return {"id_panggilan": id_panggilan,
                    "lead_id": konteks.get("lead_id"),
                    "status": "tidak_dijawab", "hasil": "tidak_dijawab",
                    "durasi_detik": 0, "ringkasan": "Lead tidak menjawab.",
                    "transkrip": [], "waktu_janji": None,
                    "waktu_callback": None,
                    "galat": f"originate: {keluar[:300]}"}
        # Tunggu hasil (bot menulis berkas hasil saat panggilan berakhir).
        for _ in range(BATAS_TUNGGU_HASIL_DETIK):
            if hasil_path.exists():
                break
            if bot.poll() is not None and not hasil_path.exists():
                break
            time.sleep(1)
        if bot.poll() is None:
            bot.kill()
        if not hasil_path.exists():
            return {"id_panggilan": id_panggilan,
                    "lead_id": konteks.get("lead_id"),
                    "status": "gagal", "hasil": "gagal_teknis",
                    "durasi_detik": None, "ringkasan": "",
                    "transkrip": [], "waktu_janji": None,
                    "waktu_callback": None,
                    "galat": "bot berakhir tanpa menulis hasil"}
        hasil = json.loads(hasil_path.read_text(encoding="utf-8"))
    finally:
        if bot.poll() is None:
            bot.kill()
    # Salin rekaman (berkas spool BARU selama panggilan) ke data/.
    try:
        REKAMAN_DIR.mkdir(parents=True, exist_ok=True)
        baru = []
        if SPOOL_DIR.exists():
            for p in SPOOL_DIR.glob("*.wav"):
                if p.name not in sebelum:
                    baru.append(p)
        for p in sorted(baru):
            if p.name.startswith("spike-call-"):
                tujuan = REKAMAN_DIR / f"{id_panggilan}.wav"
            elif p.name.startswith("spike-bot-"):
                tujuan = REKAMAN_DIR / f"{id_panggilan}_bot.wav"
            else:
                continue
            tujuan.write_bytes(p.read_bytes())
            if p.name.startswith("spike-call-"):
                hasil["rekaman_path"] = str(tujuan)
        _tulis_json(hasil_path, hasil)
    except OSError:
        pass  # rekaman gagal disalin bukan alasan menggagalkan hasil
    return hasil


class _Handler(BaseHTTPRequestHandler):
    server_ref = None  # diisi jalankan_server (akses kunci sibuk)

    def log_message(self, fmt, *args):  # noqa: D102 — diamkan log HTTP
        pass

    def _kirim(self, kode: int, data: dict) -> None:
        isi = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(isi)))
        self.end_headers()
        self.wfile.write(isi)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self._kirim(200, {"ok": True,
                              "sibuk": self.server_ref.sibuk.locked()})
        else:
            self._kirim(404, {"ok": False, "galat": "tidak dikenal"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/panggil":
            self._kirim(404, {"ok": False, "galat": "tidak dikenal"})
            return
        panjang = int(self.headers.get("Content-Length") or 0)
        try:
            konteks = json.loads(self.rfile.read(panjang).decode())
        except (ValueError, UnicodeDecodeError):
            self._kirim(400, {"ok": False, "galat": "JSON tidak valid"})
            return
        if not konteks.get("id_panggilan") or not konteks.get("target"):
            self._kirim(400, {"ok": False,
                              "galat": "id_panggilan + target wajib"})
            return
        if not self.server_ref.sibuk.acquire(blocking=False):
            self._kirim(503, {"ok": False, "galat": "server sedang menelepon"})
            return
        try:
            hasil = _dial(konteks, self.server_ref.kerja_dir)
            self._kirim(200, {"ok": True, "hasil": hasil})
        finally:
            self.server_ref.sibuk.release()


def jalankan_server(port: int) -> int:
    kerja_dir = BASE / "data" / "suara-kerja"
    kerja_dir.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", port), _Handler)
    server.sibuk = threading.Lock()
    server.kerja_dir = kerja_dir
    _Handler.server_ref = server
    print(f"[{_wib()}] server agen suara jalan di 127.0.0.1:{port} "
          f"(satu panggilan sekali jalan)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Agen suara Pipecat Tahap 2")
    ap.add_argument("--server", action="store_true", help="mode server HTTP")
    ap.add_argument("--port", type=int, default=PORT_DEFAULT)
    ap.add_argument("--bot", action="store_true", help="mode bot satu panggilan")
    ap.add_argument("--sekali", action="store_true",
                    help="satu panggilan langsung (uji)")
    ap.add_argument("--konteks", help="berkas JSON konteks panggilan")
    ap.add_argument("--hasil", help="berkas JSON hasil (mode bot)")
    ap.add_argument("--log", help="berkas JSONL log bot (mode bot)")
    args = ap.parse_args()
    if args.server:
        return jalankan_server(args.port)
    if args.bot:
        if not args.konteks or not args.hasil or not args.log:
            print("--bot butuh --konteks + --hasil + --log", file=sys.stderr)
            return 2
        return jalankan_bot(Path(args.konteks), Path(args.hasil), Path(args.log))
    if args.sekali:
        if not args.konteks:
            print("--sekali butuh --konteks", file=sys.stderr)
            return 2
        konteks = json.loads(Path(args.konteks).read_text(encoding="utf-8"))
        kerja_dir = BASE / "data" / "suara-kerja"
        kerja_dir.mkdir(parents=True, exist_ok=True)
        hasil = _dial(konteks, kerja_dir)
        print(json.dumps(hasil, ensure_ascii=False, indent=2))
        return 0 if hasil.get("status") in ("selesai", "tidak_dijawab") else 1
    ap.print_help()
    return 2


if __name__ == "__main__":
    sys.exit(main())
