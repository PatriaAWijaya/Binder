import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Impossibile scaricare il modello vocale. Riprova.",
  "error.voice.downloadStopped": "Il download del modello vocale è stato interrotto.",
  "error.voice.removeBusy": "Attendi la fine della trascrizione vocale, poi rimuovi il modello.",
  "error.voice.removeFailed": "Impossibile rimuovere il modello vocale. Riprova.",
  "error.voice.runtimeUnavailable": "La trascrizione vocale locale non è disponibile su questa piattaforma.",
  "error.voice.modelUnavailable": "Il modello vocale non è disponibile.",
  "error.voice.transcriptionTimedOut": "La trascrizione vocale è scaduta.",
  "error.voice.prepareRequired":
    "La trascrizione vocale locale non è disponibile. Esegui `bun run voice:prepare` e riavvia BINDER.",
  "error.voice.transcriptionFailed": "BINDER non è riuscito a trascrivere questa registrazione.",
  "error.voice.videoModelMissing":
    "Nessun modello di riconoscimento vocale per le registrazioni è configurato in Impostazioni → Voce.",
  "error.voice.cloud.keyRequired": "Aggiungi la tua chiave API di {provider} in Impostazioni → Voce.",
  "error.voice.cloud.keyRejected":
    "{provider} non ha accettato la chiave API. Controlla la chiave in Impostazioni → Voce.",
  "error.voice.cloud.quotaExceeded": "La tua quota di {provider} è esaurita.",
  "error.voice.cloud.rateLimited": "{provider} è occupato. Riprova tra poco.",
  "error.voice.cloud.termsRequired": "Accetta i termini di ElevenLabs nel tuo account ElevenLabs, poi riprova.",
  "error.voice.cloud.streamEnded": "Lo stream della dettatura è terminato. Registra di nuovo.",
  "error.voice.cloud.tooLong": "La registrazione è troppo lunga.",
  "error.voice.cloud.keySaveFailed": "Impossibile salvare la chiave API di {provider}.",
  "error.voice.speech.runtimeUnavailable": "La sintesi vocale locale non è disponibile su questa piattaforma.",
  "error.voice.speech.modelRequired": "Scarica il modello di sintesi vocale in Impostazioni → Voce.",
  "error.voice.speech.timedOut": "La lettura ad alta voce della risposta è scaduta.",
  "error.voice.speech.failed": "BINDER non è riuscito a leggere la risposta ad alta voce.",
  "error.voice.recordingNotKept": "BINDER non è riuscito a conservare la registrazione vocale.",
  "error.voice.live.timedOut": "La voce dal vivo di Codex non si è avviata in tempo. Riprova.",
  "error.voice.live.failed": "La voce dal vivo si è interrotta: {reason}",
  "error.voice.live.disconnected": "La voce dal vivo si è disconnessa.",
  "error.voice.live.hostFailed":
    "Codex sul server non è riuscito ad avviare la voce dal vivo. Chiedi al proprietario di aggiornare Codex su quel computer e di accedere con ChatGPT, poi riprova.",
  "error.voice.live.signIn": "Accedi a Codex con il tuo account ChatGPT per usare la voce dal vivo.",
  "error.voice.live.unavailable":
    "OpenAI non è riuscita ad avviare la voce dal vivo. Il problema è di OpenAI. Riprova più tardi.",
  "error.voice.live.refused":
    "OpenAI ha rifiutato di avviare la voce dal vivo. Riprova più tardi, oppure disattiva la voce dal vivo in Impostazioni per parlare a voce.",
  "error.voice.live.off": "La voce dal vivo di Codex è disattivata. Attivala in Impostazioni → Voce.",
  "error.voice.geminiLive.off": "La voce dal vivo di Gemini è disattivata. Attivala in Impostazioni → Voce.",
  "error.voice.geminiLive.serverKeyRequired":
    "Questo server non ha una chiave API di Gemini. Il proprietario o un amministratore la aggiunge in Impostazioni server → Predefiniti degli agenti.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google non ha accettato la chiave API di Gemini di questo server. Il proprietario o un amministratore la cambia in Impostazioni server → Predefiniti degli agenti.",
  "error.voice.geminiLive.unavailable": "Questa chiave API di Gemini non può usare Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Non è stato possibile avviare la voce dal vivo di Gemini: {reason}",
  "error.voice.geminiLive.badAnswer": "Google ha inviato una risposta che BINDER non riesce a leggere. Riprova.",
  "error.voice.geminiLive.connectionLost":
    "La voce dal vivo di Gemini ha perso la connessione. Riattiva il microfono per avviarla di nuovo.",
  "error.voice.server.modelUnsupported":
    "{host} non può trascrivere con {model}. In Impostazioni → Voce, scegli un altro modello di dettatura per il server vocale.",
} as const satisfies PartialTranslation<typeof source>;
