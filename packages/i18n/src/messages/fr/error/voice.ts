import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/voice";

export const messages = {
  "error.voice.downloadFailed": "Impossible de télécharger le modèle vocal. Réessayez.",
  "error.voice.downloadStopped": "Le téléchargement du modèle vocal a été arrêté.",
  "error.voice.removeBusy": "Attendez la fin de la transcription vocale, puis retirez le modèle.",
  "error.voice.removeFailed": "Impossible de retirer le modèle vocal. Réessayez.",
  "error.voice.runtimeUnavailable": "La transcription vocale locale n’est pas disponible sur cette plateforme.",
  "error.voice.modelUnavailable": "Le modèle vocal est indisponible.",
  "error.voice.transcriptionTimedOut": "La transcription vocale a expiré.",
  "error.voice.prepareRequired":
    "La transcription vocale locale est indisponible. Exécutez `bun run voice:prepare` et redémarrez BINDER.",
  "error.voice.transcriptionFailed": "BINDER n’a pas pu transcrire cet enregistrement.",
  "error.voice.videoModelMissing":
    "Aucun modèle de reconnaissance vocale pour les enregistrements n’est configuré dans Réglages → Voix.",
  "error.voice.cloud.keyRequired": "Ajoutez votre clé API {provider} dans Réglages → Voix.",
  "error.voice.cloud.keyRejected": "{provider} n’a pas accepté la clé API. Vérifiez la clé dans Réglages → Voix.",
  "error.voice.cloud.quotaExceeded": "Votre quota {provider} est épuisé.",
  "error.voice.cloud.rateLimited": "{provider} est occupé. Réessayez dans un instant.",
  "error.voice.cloud.termsRequired":
    "Acceptez les conditions d’ElevenLabs dans votre compte ElevenLabs, puis réessayez.",
  "error.voice.cloud.streamEnded": "Le flux de dictée s’est arrêté. Enregistrez à nouveau.",
  "error.voice.cloud.tooLong": "L’enregistrement est trop long.",
  "error.voice.cloud.keySaveFailed": "Impossible d’enregistrer la clé API {provider}.",
  "error.voice.speech.runtimeUnavailable": "La synthèse vocale locale n’est pas disponible sur cette plateforme.",
  "error.voice.speech.modelRequired": "Téléchargez le modèle de synthèse vocale dans Réglages → Voix.",
  "error.voice.speech.timedOut": "La lecture à voix haute de la réponse a expiré.",
  "error.voice.speech.failed": "BINDER n’a pas pu lire la réponse à voix haute.",
  "error.voice.recordingNotKept": "BINDER n’a pas pu conserver l’enregistrement vocal.",
  "error.voice.live.timedOut": "La voix en direct Codex n’a pas démarré à temps. Réessayez.",
  "error.voice.live.failed": "La voix en direct s’est arrêtée : {reason}",
  "error.voice.live.disconnected": "La voix en direct est déconnectée.",
  "error.voice.live.hostFailed":
    "Codex sur le serveur n’a pas pu démarrer la voix en direct. Demandez à son propriétaire de mettre à jour Codex sur cet ordinateur et de se connecter avec ChatGPT, puis réessayez.",
  "error.voice.live.signIn": "Connectez-vous à Codex avec votre compte ChatGPT pour utiliser la voix en direct.",
  "error.voice.live.unavailable":
    "OpenAI n'a pas pu démarrer la voix en direct. Le problème vient d'OpenAI. Réessayez plus tard.",
  "error.voice.live.refused":
    "OpenAI a refusé de démarrer la voix en direct. Réessayez plus tard, ou désactivez la voix en direct dans Réglages pour parler à la voix.",
  "error.voice.live.off": "La voix en direct Codex est désactivée. Activez-la dans Réglages → Voix.",
  "error.voice.geminiLive.off": "La voix en direct Gemini est désactivée. Activez-la dans Réglages → Voix.",
  "error.voice.geminiLive.serverKeyRequired":
    "Ce serveur n’a pas de clé d’API Gemini. Son propriétaire ou un administrateur l’ajoute dans Réglages du serveur → Valeurs par défaut des agents.",
  "error.voice.geminiLive.serverKeyRejected":
    "Google n’a pas accepté la clé d’API Gemini de ce serveur. Son propriétaire ou un administrateur la modifie dans Réglages du serveur → Valeurs par défaut des agents.",
  "error.voice.geminiLive.unavailable": "Cette clé d’API Gemini ne peut pas utiliser Gemini 4 Live.",
  "error.voice.geminiLive.failed": "La voix en direct Gemini n’a pas pu démarrer : {reason}",
  "error.voice.geminiLive.badAnswer": "Google a envoyé une réponse qu’BINDER ne peut pas lire. Réessayez.",
  "error.voice.geminiLive.connectionLost":
    "La voix en direct Gemini a perdu la connexion. Réactivez le micro pour la relancer.",
  "error.voice.server.modelUnsupported":
    "{host} ne peut pas transcrire avec {model}. Dans Réglages → Voix, choisissez un autre modèle de dictée pour le serveur vocal.",
} as const satisfies PartialTranslation<typeof source>;
