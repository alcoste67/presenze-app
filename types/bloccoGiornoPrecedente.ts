export type BloccoGiornoPrecedente =
  | {
      tipo: "TURNO_APERTO";
      apertoDalle: string;
      oreNette: number;
      // Il turno è rimasto in pausa: per chiuderlo serve anche la fine pausa.
      inPausaDalle: string | null;
    }
  | {
      tipo: "GIORNATA_VUOTA";
      data: string;
    };
