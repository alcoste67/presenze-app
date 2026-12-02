"use client";

import { useState } from "react";

interface Props {
  rapportoId: string;
  stato: "bozza" | "firmato" | "inviato";
  clienteEmail?: string;
  clienteNome?: string;
  onInviato?: () => void;
}

export function TastoInviaRapporto({
  rapportoId,
  stato,
  clienteEmail,
  clienteNome,
  onInviato,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (stato === "bozza") {
    return (
      <div className="p-3 bg-gray-100 text-gray-700 rounded-lg text-sm">
        Firma il rapporto prima di inviare
      </div>
    );
  }

  if (stato === "inviato") {
    return (
      <div className="p-3 bg-green-50 text-green-700 border border-green-200 rounded-lg text-sm font-medium">
        ✓ Rapporto inviato
      </div>
    );
  }

  if (stato !== "firmato") {
    return null;
  }

  if (!clienteEmail) {
    return (
      <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg text-sm">
        Il cliente non ha un'email in anagrafica. Aggiornarla prima di inviare.
      </div>
    );
  }

  const handleInvia = async () => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetch(`/api/rapporti/${rapportoId}/invia`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Errore invio rapporto");
      }

      setSuccess(true);
      onInviato?.();

      // Reset success message dopo 3 secondi
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Errore sconosciuto"
      );
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="p-3 bg-green-50 text-green-700 border border-green-200 rounded-lg text-sm font-medium">
        ✓ Rapporto inviato a {clienteNome || clienteEmail}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg text-sm space-y-2">
        <div>✗ Errore: {error}</div>
        <button
          onClick={handleInvia}
          disabled={loading}
          className="text-red-600 hover:underline font-medium"
        >
          Riprova
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleInvia}
      disabled={loading}
      className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium transition"
    >
      {loading
        ? "Invio in corso..."
        : `Invia a ${clienteNome || clienteEmail}`}
    </button>
  );
}
