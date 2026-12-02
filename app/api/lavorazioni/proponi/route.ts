import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const {
      cantiere_id,
      nome,
      nota_proposta,
      percentuale_completamento,
    } = await request.json();

    const authUser = await supabase.auth.getUser();
    if (!authUser.data.user) {
      return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    // Verifica cantiere esista
    const { data: cantiere } = await supabase
      .from("cantieri")
      .select("id")
      .eq("id", cantiere_id)
      .eq("azienda_id", aziendaId)
      .single();

    if (!cantiere) {
      return NextResponse.json(
        { error: "Cantiere non trovato" },
        { status: 404 }
      );
    }

    // Ricerca fuzzy: verifica se simile a esistente
    const { data: simili } = await supabase
      .rpc("cerca_lavorazioni_fuzzy", {
        p_azienda_id: aziendaId,
        p_query: nome,
        p_min_similarity: 0.6,
      });

    // Crea proposta di lavorazione
    const { data, error } = await supabase
      .from("lavorazioni")
      .insert({
        azienda_id: aziendaId,
        cantiere_id,
        nome,
        stato: "proposta",
        nota_proposta,
        proposta_da: authUser.data.user.id,
        percentuale_completamento: percentuale_completamento || 0,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        lavorazione: data,
        simili: simili || [], // Suggerimenti di possibili unioni
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
