import { PDFDocument, rgb, degrees } from "pdf-lib";
import type { RapportoLavoro } from "@/types/rapportiLavoro";

interface DatiPdf {
  rapporto: RapportoLavoro;
  cantiere?: { nome: string; indirizzo?: string };
  cliente?: { ragione_sociale: string; email?: string };
  lavorazioni?: Array<{ nome: string; percentuale_completamento: number }>;
  lavoriExtra?: Array<{ descrizione: string; ore?: number; note?: string }>;
  foto?: string[]; // URL foto
  operaio?: { nome: string; email: string };
  admin?: { nome: string; email: string };
}

export async function generaPdfRapporto(dati: DatiPdf): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]); // 8.5" x 11"
  const { width, height } = page.getSize();

  let yPosition = height - 50;
  const leftMargin = 50;
  const lineHeight = 15;

  // Helper: draw text
  const drawText = (
    text: string,
    size: number = 12,
    bold: boolean = false
  ) => {
    page.drawText(text, {
      x: leftMargin,
      y: yPosition,
      size,
      color: rgb(0, 0, 0),
      maxWidth: width - 100,
    });
    yPosition -= lineHeight + (bold ? 5 : 0);
  };

  // Header
  drawText("RAPPORTO DI LAVORO", 18, true);
  drawText(`ID: ${dati.rapporto.id}`, 10);
  drawText(`Data: ${dati.rapporto.data_rapporto}`, 10);
  yPosition -= 10;

  // Cliente
  if (dati.cliente) {
    drawText("CLIENTE", 12, true);
    drawText(dati.cliente.ragione_sociale, 11);
    if (dati.cliente.email) drawText(`Email: ${dati.cliente.email}`, 10);
    yPosition -= 10;
  }

  // Cantiere
  if (dati.cantiere) {
    drawText("CANTIERE", 12, true);
    drawText(dati.cantiere.nome, 11);
    if (dati.cantiere.indirizzo)
      drawText(`Indirizzo: ${dati.cantiere.indirizzo}`, 10);
    yPosition -= 10;
  }

  // Lavorazioni
  if (dati.lavorazioni && dati.lavorazioni.length > 0) {
    drawText("LAVORAZIONI", 12, true);
    for (const lav of dati.lavorazioni) {
      drawText(`${lav.nome}: ${lav.percentuale_completamento}%`, 10);
    }
    yPosition -= 10;
  }

  // Lavori extra
  if (dati.lavoriExtra && dati.lavoriExtra.length > 0) {
    drawText("LAVORI EXTRA", 12, true);
    for (const extra of dati.lavoriExtra) {
      let extraText = extra.descrizione;
      if (extra.ore) extraText += ` (${extra.ore}h)`;
      drawText(extraText, 10);
      if (extra.note) drawText(`  Note: ${extra.note}`, 9);
    }
    yPosition -= 10;
  }

  // Firma
  if (dati.rapporto.firma_path) {
    drawText("FIRMA", 12, true);
    drawText(`Firmato il: ${dati.rapporto.firmato_il}`, 10);
    // Nota: l'immagine firma richiederebbe ulteriore logica di download
    yPosition -= 10;
  }

  // Footer
  yPosition = 40;
  drawText(
    `Generato il: ${new Date().toISOString()}`,
    9
  );
  drawText("Documento generato da Cantivo", 8);

  return await pdfDoc.save();
}
