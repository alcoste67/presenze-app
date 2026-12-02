"use client";

import { useState } from "react";

interface Lavorazione {
  id: string;
  nome: string;
  stato: string;
}

interface Props {
  cantiereId: string;
  onPropostaCreated?: (lavorazione: Lavorazione) => void;
  onClose?: () => void;
}

export function PropostaLavorazioneForm({
  cantiereId,
  onPropostaCreated,
  onClose,
}: Props) {
  const [nome, setNome] = useState("");
  const [nota, setNota] = useState("");
  const [simili, setSimili] = useState<Lavorazione[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;

    setLoading(true);
    try {
      const res = await fetch("/api/lavorazioni/proponi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cantiere_id: cantiereId,
          nome,
          nota_proposta: nota,
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const { lavorazione, simili: suggerimenti } = await res.json();
      setSubmitted(true);
      setSimili(suggerimenti || []);
      onPropostaCreated?.(lavorazione);

      // Reset form dopo 2 secondi
      setTimeout(() => {
        setNome("");
        setNota("");
        setSubmitted(false);
      }, 2000);
    } catch (err) {
      console.error("Errore proposta:", err);
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-center">
        <div className="text-green-700 font-medium mb-2">✓ Proposta creata!</div>
        <div className="text-sm text-gray-600 mb-3">
          In attesa di approvazione da parte dell'admin.
        </div>
        {simili.length > 0 && (
          <div className="text-xs text-gray-600 mt-2">
            <strong>Possibile unione con:</strong>
            {simili.map((l) => (
              <div key={l.id}>{l.nome}</div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 p-4 bg-gray-50 rounded-lg">
      <h3 className="font-semibold">Proponi nuova lavorazione</h3>

      <input
        type="text"
        placeholder="Nome lavorazione *"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        disabled={loading}
        required
        className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
      />

      <textarea
        placeholder="Nota (opzionale)"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        disabled={loading}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
        rows={2}
      />

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={loading || !nome.trim()}
          className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg disabled:bg-gray-400 hover:bg-blue-700 font-medium"
        >
          {loading ? "Invio..." : "Proponi"}
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100"
          >
            Annulla
          </button>
        )}
      </div>
    </form>
  );
}
