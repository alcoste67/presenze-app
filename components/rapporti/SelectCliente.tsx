"use client";

import { useState, useCallback, useMemo } from "react";

interface Cliente {
  id: string;
  ragione_sociale: string;
  email?: string;
  telefono?: string;
}

interface Props {
  value: string | null;
  onChange: (clienteId: string | null) => void;
  defaultEmail?: string;
  onCreateNew?: (cliente: Partial<Cliente>) => Promise<Cliente>;
}

export function SelectCliente({
  value,
  onChange,
  defaultEmail,
  onCreateNew,
}: Props) {
  const [clienti, setClienti] = useState<Cliente[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newClienteForm, setNewClienteForm] = useState({
    ragione_sociale: "",
    email: defaultEmail || "",
  });
  const [creating, setCreating] = useState(false);

  // Ricerca clienti
  const handleSearch = useCallback(async (q: string) => {
    setQuery(q);
    if (q.length < 2) {
      setClienti([]);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/clienti/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setClienti(data.results || []);
    } catch (err) {
      console.error("Errore ricerca clienti:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const selectedCliente = useMemo(
    () => clienti.find((c) => c.id === value),
    [value, clienti]
  );

  const handleCreateNew = async () => {
    if (!newClienteForm.ragione_sociale.trim()) return;
    if (!onCreateNew) return;

    setCreating(true);
    try {
      const created = await onCreateNew({
        ragione_sociale: newClienteForm.ragione_sociale,
        email: newClienteForm.email || undefined,
      });
      onChange(created.id);
      setShowCreate(false);
      setNewClienteForm({ ragione_sociale: "", email: defaultEmail || "" });
    } catch (err) {
      console.error("Errore creazione cliente:", err);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium">Cliente</label>

      {selectedCliente && !showCreate ? (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex justify-between items-center">
          <div>
            <div className="font-medium">{selectedCliente.ragione_sociale}</div>
            {selectedCliente.email && (
              <div className="text-xs text-gray-600">{selectedCliente.email}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="text-xs text-blue-600 underline hover:text-blue-800"
          >
            Cambia
          </button>
        </div>
      ) : (
        <>
          <input
            type="text"
            placeholder="Digita nome cliente..."
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            disabled={showCreate}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
          />

          {loading && <div className="text-sm text-gray-600">Ricerca...</div>}

          {!showCreate && clienti.length > 0 && (
            <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
              {clienti.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onChange(c.id);
                    setQuery("");
                    setClienti([]);
                  }}
                  className="w-full text-left p-3 hover:bg-gray-100 border-b border-gray-200 last:border-b-0"
                >
                  <div className="font-medium">{c.ragione_sociale}</div>
                  {c.email && <div className="text-xs text-gray-600">{c.email}</div>}
                </button>
              ))}
            </div>
          )}

          {!showCreate && query.length >= 2 && clienti.length === 0 && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="w-full p-2 text-sm text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-50"
            >
              + Crea nuovo cliente: "{query}"
            </button>
          )}

          {showCreate && (
            <div className="space-y-3 p-3 bg-gray-50 border border-gray-200 rounded-lg">
              <input
                type="text"
                placeholder="Ragione sociale *"
                value={newClienteForm.ragione_sociale}
                onChange={(e) =>
                  setNewClienteForm({
                    ...newClienteForm,
                    ragione_sociale: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                disabled={creating}
              />
              <input
                type="email"
                placeholder="Email (opzionale)"
                value={newClienteForm.email}
                onChange={(e) =>
                  setNewClienteForm({
                    ...newClienteForm,
                    email: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                disabled={creating}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCreateNew}
                  disabled={!newClienteForm.ragione_sociale.trim() || creating}
                  className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg disabled:bg-gray-300 hover:bg-blue-700"
                >
                  {creating ? "Creazione..." : "Crea"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setNewClienteForm({
                      ragione_sociale: "",
                      email: defaultEmail || "",
                    });
                  }}
                  disabled={creating}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:bg-gray-100"
                >
                  Annulla
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
