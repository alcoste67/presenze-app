import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import { MODIFICHE_TIMBRATURE_TESTI } from "@/constants/modificheTimbrature";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isRecord } from "@/lib/typeGuards";
import { autenticaAdminRichiesta } from "@/services/timbrature/autenticaAdminRichiesta";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

/** L'admin conferma che l'orario di un'entrata dichiarata è corretto. */
export async function POST(request: NextRequest): Promise<Response> {
  const admin = await autenticaAdminRichiesta(request);
  if (!admin) {
    return jsonErrore(MODIFICHE_TIMBRATURE_TESTI.ERRORI.NON_AUTORIZZATO, HTTP_STATUS.FORBIDDEN);
  }

  const body = (await request.json().catch(() => null)) as unknown;
  if (!isRecord(body) || typeof body.autocorrezioneId !== "string" || !body.autocorrezioneId) {
    return jsonErrore(MODIFICHE_TIMBRATURE_TESTI.ERRORI.DATI_NON_VALIDI, HTTP_STATUS.BAD_REQUEST);
  }

  const { data: verificata, error } = await supabaseAdmin
    .from("timbrature_autocorrezioni")
    .update({ verificata_il: new Date().toISOString(), verificata_da: admin.id })
    .eq("id", body.autocorrezioneId)
    .eq("azienda_id", admin.azienda_id)
    .in("tipo", ["ENTRATA", "RIENTRO"])
    .is("verificata_il", null)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Errore verifica entrata dichiarata", error);
    return jsonErrore(MODIFICHE_TIMBRATURE_TESTI.ERRORI.GENERICO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }
  if (!verificata) {
    return jsonErrore(MODIFICHE_TIMBRATURE_TESTI.ERRORI.TIMBRATURA_NON_TROVATA, HTTP_STATUS.NOT_FOUND);
  }

  return Response.json({ ok: true }, { headers: NO_STORE });
}
