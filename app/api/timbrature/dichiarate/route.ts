import type { NextRequest } from "next/server";

import { HTTP_STATUS } from "@/constants/api";
import { MODIFICHE_TIMBRATURE_TESTI } from "@/constants/modificheTimbrature";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { autenticaAdminRichiesta } from "@/services/timbrature/autenticaAdminRichiesta";
import type { EntrataDichiarata } from "@/types/modificheTimbrature";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const MAX_ELEMENTI = 100;

function jsonErrore(errore: string, status: number) {
  return Response.json({ errore }, { status, headers: NO_STORE });
}

/** Entrate e fine pausa dichiarate dai dipendenti dell'azienda non ancora verificate dall'admin. */
export async function GET(request: NextRequest): Promise<Response> {
  const admin = await autenticaAdminRichiesta(request);
  if (!admin) {
    return jsonErrore(MODIFICHE_TIMBRATURE_TESTI.ERRORI.NON_AUTORIZZATO, HTTP_STATUS.FORBIDDEN);
  }

  const { data: autocorrezioni, error } = await supabaseAdmin
    .from("timbrature_autocorrezioni")
    .select("id, tipo, dipendente_id, timbratura_id, orario_dichiarato, dichiarazione_testo, dichiarazione_accettata_il")
    .eq("azienda_id", admin.azienda_id)
    .in("tipo", ["ENTRATA", "RIENTRO"])
    .not("dichiarazione_testo", "is", null)
    .is("verificata_il", null)
    .order("dichiarazione_accettata_il", { ascending: false })
    .limit(MAX_ELEMENTI);

  if (error) {
    console.error("Errore caricamento entrate dichiarate", error);
    return jsonErrore(MODIFICHE_TIMBRATURE_TESTI.ERRORI.CARICAMENTO, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  const righe = autocorrezioni ?? [];
  const dipendenteIds = [...new Set(righe.map((r) => r.dipendente_id))];
  const timbraturaIds = righe.map((r) => r.timbratura_id);

  const [{ data: dipendenti }, { data: timbrature }] = await Promise.all([
    dipendenteIds.length
      ? supabaseAdmin.from("dipendenti").select("id, nome, cognome").eq("azienda_id", admin.azienda_id).in("id", dipendenteIds)
      : Promise.resolve({ data: [] as { id: string; nome: string | null; cognome: string | null }[] }),
    timbraturaIds.length
      ? supabaseAdmin.from("timbrature").select("id, created_at").eq("azienda_id", admin.azienda_id).in("id", timbraturaIds)
      : Promise.resolve({ data: [] as { id: string; created_at: string }[] }),
  ]);

  const nomi = new Map((dipendenti ?? []).map((d) => [d.id, `${d.nome ?? ""} ${d.cognome ?? ""}`.trim()]));
  const orari = new Map((timbrature ?? []).map((t) => [t.id, t.created_at]));

  const entrate: EntrataDichiarata[] = righe
    .filter((r) => orari.has(r.timbratura_id))
    .map((r) => ({
      id: r.id,
      tipo: r.tipo === "RIENTRO" ? "RIENTRO" : "ENTRATA",
      timbraturaId: r.timbratura_id,
      dipendente: nomi.get(r.dipendente_id) || "—",
      orarioDichiarato: r.orario_dichiarato,
      orarioAttuale: orari.get(r.timbratura_id) as string,
      dichiarazioneResaIl: r.dichiarazione_accettata_il,
      testo: r.dichiarazione_testo,
    }));

  return Response.json({ entrate }, { headers: NO_STORE });
}
