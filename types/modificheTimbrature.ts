export type EntrataDichiarata = {
  id: string;
  tipo: "ENTRATA" | "RIENTRO";
  timbraturaId: string;
  dipendente: string;
  orarioDichiarato: string;
  orarioAttuale: string;
  dichiarazioneResaIl: string | null;
  testo: string | null;
};

/** Tipi che l'admin può aggiungere a mano (non il cambio cantiere). */
export type TipoTimbraturaAggiungibile = "ENTRATA" | "PAUSA" | "RIENTRO" | "USCITA";
