import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Nie udało się pobrać modelu głosowego. Spróbuj ponownie.",
  "error.voice.downloadStopped": "Pobieranie modelu głosowego zostało zatrzymane.",
  "error.voice.removeBusy": "Poczekaj na koniec transkrypcji głosu, a potem usuń model.",
  "error.voice.removeFailed": "Nie udało się usunąć modelu głosowego. Spróbuj ponownie.",
  "error.voice.runtimeUnavailable": "Lokalna transkrypcja głosu nie jest dostępna na tej platformie.",
  "error.voice.modelUnavailable": "Model głosowy jest niedostępny.",
  "error.voice.transcriptionTimedOut": "Przekroczono limit czasu transkrypcji głosu.",
  "error.voice.prepareRequired":
    "Lokalna transkrypcja głosu jest niedostępna. Uruchom `bun run voice:prepare` i uruchom ponownie BINDER.",
  "error.voice.transcriptionFailed": "Nie udało się przetranskrybować tego nagrania.",
  "error.voice.videoModelMissing":
    "W sekcji Ustawienia → Głos nie skonfigurowano modelu rozpoznawania mowy dla nagrań.",
  "error.voice.cloud.keyRequired": "Dodaj klucz API {provider} w sekcji Ustawienia → Głos.",
  "error.voice.cloud.keyRejected": "{provider} nie zaakceptował klucza API. Sprawdź klucz w sekcji Ustawienia → Głos.",
  "error.voice.cloud.quotaExceeded": "Limit {provider} został wyczerpany.",
  "error.voice.cloud.rateLimited": "{provider} jest zajęty. Spróbuj ponownie za chwilę.",
  "error.voice.cloud.termsRequired": "Zaakceptuj warunki ElevenLabs na swoim koncie ElevenLabs i spróbuj ponownie.",
  "error.voice.cloud.streamEnded": "Przesyłanie dyktowania zostało przerwane. Nagraj ponownie.",
  "error.voice.cloud.tooLong": "Nagranie jest za długie.",
  "error.voice.cloud.keySaveFailed": "Nie udało się zapisać klucza API {provider}.",
  "error.voice.speech.runtimeUnavailable": "Lokalna synteza mowy nie jest dostępna na tej platformie.",
  "error.voice.speech.modelRequired": "Pobierz model syntezy mowy w Ustawienia → Głos.",
  "error.voice.speech.timedOut": "Czytanie odpowiedzi na głos trwało zbyt długo.",
  "error.voice.speech.failed": "BINDER nie mógł przeczytać odpowiedzi na głos.",
  "error.voice.recordingNotKept": "BINDER nie mógł zachować nagrania głosowego.",
  "error.voice.live.timedOut": "Głos na żywo Codex nie uruchomił się na czas. Spróbuj ponownie.",
  "error.voice.live.failed": "Głos na żywo zatrzymał się: {reason}",
  "error.voice.live.disconnected": "Głos na żywo został rozłączony.",
  "error.voice.live.hostFailed":
    "Codex na serwerze nie mógł uruchomić głosu na żywo. Poproś właściciela, aby zaktualizował Codex na tym komputerze i zalogował się przez ChatGPT, a potem spróbuj ponownie.",
  "error.voice.live.signIn": "Zaloguj się do Codex kontem ChatGPT, aby używać głosu na żywo.",
  "error.voice.live.unavailable":
    "OpenAI nie mogło uruchomić głosu na żywo. Problem leży po stronie OpenAI. Spróbuj ponownie później.",
  "error.voice.live.refused":
    "OpenAI odmówiło uruchomienia głosu na żywo. Spróbuj ponownie później albo wyłącz głos na żywo w Ustawieniach, aby rozmawiać głosem.",
  "error.voice.live.off": "Głos na żywo Codex jest wyłączony. Włącz go w Ustawienia → Głos.",
  "error.voice.geminiLive.off": "Głos na żywo Gemini jest wyłączony. Włącz go w Ustawienia → Głos.",
  "error.voice.geminiLive.serverKeyRequired":
    "Ten serwer nie ma klucza API Gemini. Właściciel lub administrator dodaje go w Ustawienia serwera → Ustawienia domyślne agentów.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google nie zaakceptował klucza API Gemini tego serwera. Właściciel lub administrator zmienia go w Ustawienia serwera → Ustawienia domyślne agentów.",
  "error.voice.geminiLive.unavailable": "Ten klucz API Gemini nie może używać Gemini 4 Live.",
  "error.voice.geminiLive.failed": "Nie udało się uruchomić głosu na żywo Gemini: {reason}",
  "error.voice.geminiLive.badAnswer": "Google wysłał odpowiedź, której BINDER nie może odczytać. Spróbuj ponownie.",
  "error.voice.geminiLive.connectionLost":
    "Głos na żywo Gemini utracił połączenie. Wyłącz wyciszenie mikrofonu, aby uruchomić go ponownie.",
  "error.voice.server.modelUnsupported":
    "{host} nie może transkrybować za pomocą {model}. W Ustawienia → Głos wybierz inny model dyktowania dla serwera głosowego.",
} as const satisfies PartialTranslation<typeof source>;
