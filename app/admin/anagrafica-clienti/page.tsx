"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface Cliente {
  id: string;
  ragione_sociale: string;
  email?: string;
  telefono?: string;
  indirizzo?: string;
  note?: string;
  creato_il: string;
  attivo?: boolean;
  creato_da_profile?: { full_name: string } | null;
}

export default function AnagraticaClientiPage() {
  const [clienti, setClienti] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Cliente>>({});
  const [mergeSource, setMergeSource] = useState<string | null>(null);
  const [mergeTarget, setMergeTarget] = useState<string | null>(null);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergeLoading, setMergeLoading] = useState(false);

  useEffect(() => {
    loadClienti();
  }, []);

  const loadClienti = async () => {
    try {
      const res = await fetch("/api/clienti");
      const data = await res.json();
      setClienti(data || []);
    } catch (err) {
      console.error("Errore caricamento clienti:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (cliente: Cliente) => {
    setEditing(cliente.id);
    setFormData(cliente);
  };

  const handleSave = async () => {
    if (!editing) return;

    try {
      const res = await fetch(`/api/clienti/${editing}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ragione_sociale: formData.ragione_sociale,
          email: formData.email,
          telefono: formData.telefono,
          indirizzo: formData.indirizzo,
          note: formData.note,
        }),
      });

      if (res.ok) {
        await loadClienti();
        setEditing(null);
      }
    } catch (err) {
      console.error("Errore salvataggio:", err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Confermi cancellazione?")) return;

    try {
      const res = await fetch(`/api/clienti/${id}`, { method: "DELETE" });
      if (res.ok) {
        await loadClienti();
      }
    } catch (err) {
      console.error("Errore cancellazione:", err);
    }
  };

  const startMerge = (clienteId: string) => {
    setMergeSource(clienteId);
    setMergeTarget(null);
    setShowMergeModal(true);
  };

  const handleMerge = async () => {
    if (!mergeSource || !mergeTarget) {
      alert("Seleziona entrambi i clienti");
      return;
    }

    setMergeLoading(true);
    try {
      const res = await fetch(`/api/clienti/${mergeSource}/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ principalId: mergeTarget }),
      });

      if (res.ok) {
        alert("Merge completato con successo");
        await loadClienti();
        setShowMergeModal(false);
        setMergeSource(null);
        setMergeTarget(null);
      } else {
        const err = await res.json();
        alert(`Errore: ${err.error}`);
      }
    } catch (err) {
      console.error("Errore merge:", err);
      alert("Errore durante il merge");
    } finally {
      setMergeLoading(false);
    }
  };

  if (loading) return <div className="p-4">Caricamento...</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Anagrafica Clienti</h1>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-100 border-b">
              <th className="text-left p-3 font-semibold">Ragione Sociale</th>
              <th className="text-left p-3 font-semibold">Email</th>
              <th className="text-left p-3 font-semibold">Telefono</th>
              <th className="text-left p-3 font-semibold">Creato da</th>
              <th className="text-left p-3 font-semibold">Azioni</th>
            </tr>
          </thead>
          <tbody>
            {clienti.map((cliente) =>
              editing === cliente.id ? (
                <tr key={cliente.id} className="border-b bg-blue-50">
                  <td className="p-3">
                    <input
                      type="text"
                      value={formData.ragione_sociale || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          ragione_sociale: e.target.value,
                        })
                      }
                      className="w-full px-2 py-1 border rounded"
                    />
                  </td>
                  <td className="p-3">
                    <input
                      type="email"
                      value={formData.email || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, email: e.target.value })
                      }
                      className="w-full px-2 py-1 border rounded"
                    />
                  </td>
                  <td className="p-3">
                    <input
                      type="tel"
                      value={formData.telefono || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, telefono: e.target.value })
                      }
                      className="w-full px-2 py-1 border rounded"
                    />
                  </td>
                  <td className="p-3 space-x-2">
                    <button
                      onClick={handleSave}
                      className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
                    >
                      Salva
                    </button>
                    <button
                      onClick={() => setEditing(null)}
                      className="px-3 py-1 bg-gray-400 text-white rounded text-sm hover:bg-gray-500"
                    >
                      Annulla
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={cliente.id} className="border-b hover:bg-gray-50">
                  <td className="p-3 font-medium">{cliente.ragione_sociale}</td>
                  <td className="p-3 text-sm">{cliente.email || "-"}</td>
                  <td className="p-3 text-sm">{cliente.telefono || "-"}</td>
                  <td className="p-3 text-xs text-gray-600">
                    {cliente.creato_da_profile?.full_name || "-"}
                  </td>
                  <td className="p-3 space-x-2">
                    <button
                      onClick={() => handleEdit(cliente)}
                      className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                    >
                      Modifica
                    </button>
                    <button
                      onClick={() => startMerge(cliente.id)}
                      className="px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700"
                    >
                      Merge
                    </button>
                    <button
                      onClick={() => handleDelete(cliente.id)}
                      className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
                    >
                      Elimina
                    </button>
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>

      {clienti.length === 0 && (
        <div className="text-center p-6 text-gray-600">
          Nessun cliente. Creane uno durante la compilazione del rapporto.
        </div>
      )}

      {/* Merge Modal */}
      {showMergeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6">
            <h2 className="text-xl font-bold mb-4">Merge Clienti</h2>

            <div className="mb-4">
              <label className="block text-sm font-semibold mb-2">
                Cliente da eliminare (duplicato)
              </label>
              <div className="p-3 bg-gray-100 rounded border border-gray-300">
                {mergeSource
                  ? clienti.find((c) => c.id === mergeSource)?.ragione_sociale
                  : "Non selezionato"}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-semibold mb-2">
                Client principale (mantenere)
              </label>
              <select
                value={mergeTarget || ""}
                onChange={(e) => setMergeTarget(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded"
              >
                <option value="">Seleziona cliente...</option>
                {clienti
                  .filter((c) => c.id !== mergeSource)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ragione_sociale}
                    </option>
                  ))}
              </select>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded p-3 mb-4 text-sm text-yellow-800">
              ⚠️ Tutti i cantieri e rapporti del cliente duplicato verranno ricollegati al cliente principale. Il duplicato sarà disattivato.
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowMergeModal(false)}
                className="flex-1 px-4 py-2 bg-gray-400 text-white rounded hover:bg-gray-500"
                disabled={mergeLoading}
              >
                Annulla
              </button>
              <button
                onClick={handleMerge}
                className="flex-1 px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:bg-gray-400"
                disabled={mergeLoading || !mergeTarget}
              >
                {mergeLoading ? "Merge in corso..." : "Conferma Merge"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
