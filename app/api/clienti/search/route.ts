import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";

    const authUser = await supabase.auth.getUser();
    if (!authUser.data.user) {
      return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    if (q.length < 2) {
      // Se query troppo breve, ritorna lista recente
      const { data, error } = await supabase
        .from("clienti")
        .select("id, ragione_sociale, email")
        .eq("azienda_id", aziendaId)
        .order("creato_il", { ascending: false })
        .limit(10);

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({ results: data, fuzzy: false });
    }

    // Ricerca fuzzy + exact match combo
    const { data, error } = await supabase
      .rpc("cerca_clienti_fuzzy", {
        p_azienda_id: aziendaId,
        p_query: q,
      });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ results: data, fuzzy: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
