import { supabase } from "@/lib/supabase";
import { getAziendaIdFromAuthUser } from "@/lib/multiTenant";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const stato = searchParams.get("stato");
    const cantiere_id = searchParams.get("cantiere_id");

    const authUser = await supabase.auth.getUser();
    if (!authUser.data.user) {
      return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
    }

    const aziendaId = await getAziendaIdFromAuthUser(
      supabase,
      authUser.data.user.id
    );

    let query = supabase
      .from("lavorazioni")
      .select("*")
      .eq("azienda_id", aziendaId);

    if (stato) {
      query = query.eq("stato", stato);
    }

    if (cantiere_id) {
      query = query.eq("cantiere_id", cantiere_id);
    }

    const { data, error } = await query.order("creato_il", {
      ascending: false,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
