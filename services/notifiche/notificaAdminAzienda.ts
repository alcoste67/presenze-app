import { Resend } from "resend";
import type { SupabaseClient } from "@supabase/supabase-js";

import { inviaPush } from "@/lib/webPush";

const MITTENTE = "Cantivo <notifiche@cantivo.it>";

/**
 * Push + email ai dipendenti attivi di UNA azienda con uno dei ruoli
 * indicati (di solito ADMIN/SUPERADMIN). Best-effort: un errore di invio
 * non deve mai bloccare chi chiama. Restituisce le push consegnate.
 */
export async function notificaAdminAzienda(
  supabaseAdmin: SupabaseClient,
  params: {
    aziendaId: string;
    ruoli: readonly string[];
    escludiDipendenteId?: string;
    titolo: string;
    corpoPush: string;
    urlPush: string;
    oggettoMail: string;
    testoMail: string[];
  }
): Promise<number> {
  const { data: admin } = await supabaseAdmin
    .from("dipendenti")
    .select("id, email")
    .eq("azienda_id", params.aziendaId)
    .in("ruolo", [...params.ruoli])
    .eq("attivo", true);

  const destinatari = (admin || []).filter((a) => a.id !== params.escludiDipendenteId);
  if (destinatari.length === 0) return 0;

  let inviate = 0;

  const { data: subscriptions } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in(
      "dipendente_id",
      destinatari.map((a) => a.id)
    );

  for (const subscription of subscriptions || []) {
    const esito = await inviaPush(
      { endpoint: subscription.endpoint, p256dh: subscription.p256dh, auth: subscription.auth },
      { titolo: params.titolo, corpo: params.corpoPush, url: params.urlPush }
    );
    if (esito.ok) {
      inviate += 1;
    } else if (esito.scaduta) {
      await supabaseAdmin.from("push_subscriptions").delete().eq("id", subscription.id);
    }
  }

  const apiKey = process.env.RESEND_API_KEY;
  const email = destinatari.map((a) => a.email).filter(Boolean) as string[];
  if (apiKey && email.length > 0) {
    try {
      await new Resend(apiKey).emails.send({
        from: MITTENTE,
        to: email,
        subject: params.oggettoMail,
        text: [...params.testoMail, "", "Email generata automaticamente da Cantivo (cantivo.it)."].join("\n"),
      });
    } catch (errore) {
      console.error("Errore mail di notifica agli admin", errore);
    }
  }

  return inviate;
}
