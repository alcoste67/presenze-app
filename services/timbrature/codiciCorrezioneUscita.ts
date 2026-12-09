import { createHash, randomInt, timingSafeEqual } from "crypto";

export function generaCodiceCorrezione(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

// Legato al dipendente: lo stesso codice di due dipendenti dà hash diversi.
export function hashCodiceCorrezione(dipendenteId: string, codice: string): string {
  return createHash("sha256").update(`${dipendenteId}:${codice}`).digest("hex");
}

export function codiceCorrezioneValido(dipendenteId: string, codice: string, hashSalvato: string): boolean {
  const atteso = Buffer.from(hashCodiceCorrezione(dipendenteId, codice), "hex");
  const salvato = Buffer.from(hashSalvato, "hex");
  return atteso.length === salvato.length && timingSafeEqual(atteso, salvato);
}

// "mario.rossi@gmail.com" → "m***@gmail.com": conferma la casella senza esporla.
export function mascheraEmail(email: string): string {
  const [utente, dominio] = email.split("@");
  if (!utente || !dominio) return email;
  return `${utente[0]}***@${dominio}`;
}
