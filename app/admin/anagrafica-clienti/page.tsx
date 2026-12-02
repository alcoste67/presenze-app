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
}

export default function AnagraticaClientiPage() {
  const [clienti, setClienti] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<Cliente>>({});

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
                  <td className="p-3 space-x-2">
                    <button
                      onClick={() => handleEdit(cliente)}
                      className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                    >
                      Modifica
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
    </div>
  );
}
