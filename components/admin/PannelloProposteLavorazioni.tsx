"use client";

import { useEffect, useState } from "react";

interface Proposta {
  id: string;
  nome: string;
  nota_proposta?: string;
  proposta_da_user?: { nome: string };
  simili?: Array<{ id: string; nome: string; stato: string }>;
}

interface Props {
  aziendaId?: string;
}

export function PannelloProposteLavorazioni({ aziendaId }: Props) {
  const [proposte, setProposte] = useState<Proposta[]>([]);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState<string | null>(null);

  useEffect(() => {
    loadProposte();
  }, []);

  const loadProposte = async () => {
    try {
      const res = await fetch("/api/lavorazioni?stato=proposta");
      const data = await res.json();
      setProposte(data || []);
    } catch (err) {
      console.error("Errore caricamento proposte:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprova = async (id: string, mergeWithId?: string) => {
    setApproving(id);
    try {
      const res = await fetch(`/api/lavorazioni/${id}/approva`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mergeWithId }),
      });

      if (res.ok) {
        await loadProposte();
      }
    } catch (err) {
      console.error("Errore approvazione:", err);
    } finally {
      setApproving(null);
    }
  };

  if (loading) {
    return <div className="p-4">Caricamento proposte...</div>;
  }

  if (proposte.length === 0) {
    return (
      <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg text-center text-gray-600">
        Nessuna proposta di lavorazione in attesa di approvazione.
      </div>
    );
  }

  return (
    <div className="space-y-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
      <div className="flex items-center gap-2">
        <h3 className="font-semibold">Proposte in attesa</h3>
        <span className="bg-blue-600 text-white text-xs px-2 py-1 rounded-full">
          {proposte.length}
        </span>
      </div>

      <div className="space-y-2">
        {proposte.map((proposta) => (
          <div
            key={proposta.id}
            className="p-3 bg-white border border-blue-200 rounded-lg space-y-2"
          >
            <div className="font-medium">{proposta.nome}</div>
            {proposta.nota_proposta && (
              <div className="text-sm text-gray-600">
                Nota: {proposta.nota_proposta}
              </div>
            )}

            {proposta.simili && proposta.simili.length > 0 && (
              <div className="text-xs bg-yellow-50 p-2 rounded border border-yellow-200">
                <strong>Possibili unioni:</strong>
                {proposta.simili.map((sim) => (
                  <div key={sim.id}>
                    <button
                      onClick={() => handleApprova(proposta.id, sim.id)}
                      disabled={approving === proposta.id}
                      className="text-blue-600 hover:underline"
                    >
                      {sim.nome}
                    </button>
                    <span className="text-gray-500 text-xs ml-1">
                      ({sim.stato})
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => handleApprova(proposta.id)}
                disabled={approving === proposta.id}
                className="flex-1 px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:bg-gray-400"
              >
                {approving === proposta.id ? "..." : "Approva come nuova"}
              </button>
              <button
                onClick={() => {
                  /* TODO: rifiuta */
                }}
                className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
              >
                Rifiuta
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
