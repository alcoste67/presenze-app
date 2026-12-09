import type { NextRequest } from "next/server";

import { RUOLI_DIPENDENTE } from "@/constants/ruoliDipendente";
import { estraiBearerToken } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export type AdminRichiesta = {
  id: string;
  azienda_id: string;
  nome: string | null;
  cognome: string | null;
};

const RUOLI_ADMIN: string[] = [RUOLI_DIPENDENTE.ADMIN, RUOLI_DIPENDENTE.SUPERADMIN];

/** Dipendente ADMIN/SUPERADMIN attivo che ha fatto la richiesta, oppure null. */
export async function autenticaAdminRichiesta(request: NextRequest): Promise<AdminRichiesta | null> {
  const accessToken = estraiBearerToken(request);
  if (!accessToken) return null;

  const {
    data: { user },
    error,
  } = await supabaseAdmin.auth.getUser(accessToken);
  if (error || !user) return null;

  const { data: dipendente } = await supabaseAdmin
    .from("dipendenti")
    .select("id, azienda_id, nome, cognome, ruolo")
    .eq("auth_user_id", user.id)
    .eq("attivo", true)
    .maybeSingle();

  if (!dipendente?.azienda_id || !RUOLI_ADMIN.includes(dipendente.ruolo)) return null;

  return {
    id: dipendente.id,
    azienda_id: dipendente.azienda_id,
    nome: dipendente.nome,
    cognome: dipendente.cognome,
  };
}
