"use client";

import { useState } from "react";

interface LavoroExtra {
  id: string;
  descrizione: string;
  ore?: number;
  note?: string;
}

interface Props {
  rapportoId: string;
  onLavoroAdded?: (lavoro: LavoroExtra) => void;
}

export function LavoriExtraForm({ rapportoId, onLavoroAdded }: Props) {
  const [lavori, setLavori] = useState<LavoroExtra[]>([]);
  const [form, setForm] = useState({
    descrizione: "",
    ore: "",
    note: "",
  });
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const handleAddLavoro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.descrizione.trim()) return;

    setLoading(true);
    try {
      const res = await fetch("/api/rapporto-lavori-extra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rapporto_id: rapportoId,
          descrizione: form.descrizione,
          ore: form.ore ? parseFloat(form.ore) : null,
          note: form.note,
        }),
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const lavoro = await res.json();
      setLavori((prev) => [...prev, lavoro]);
      onLavoroAdded?.(lavoro);

      setForm({ descrizione: "", ore: "", note: "" });
      setShowForm(false);
    } catch (err) {
      console.error("Errore aggiunta lavoro extra:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (lavoroId: string) => {
    try {
      await fetch(`/api/rapporto-lavori-extra/${lavoroId}`, {
        method: "DELETE",
      });
      setLavori((prev) => prev.filter((l) => l.id !== lavoroId));
    } catch (err) {
      console.error("Errore rimozione:", err);
    }
  };

  return (
    <div className="space-y-3 p-4 bg-gray-50 border border-gray-200 rounded-lg">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold">Lavori extra</h3>
        {lavori.length > 0 && (
          <span className="text-xs bg-gray-200 px-2 py-1 rounded">
            {lavori.length}
          </span>
        )}
      </div>

      {lavori.length > 0 && (
        <div className="space-y-2">
          {lavori.map((lavoro) => (
            <div
              key={lavoro.id}
              className="p-3 bg-white border border-gray-200 rounded-lg flex justify-between items-start"
            >
              <div className="flex-1">
                <div className="font-medium">{lavoro.descrizione}</div>
                {lavoro.ore && (
                  <div className="text-sm text-gray-600">{lavoro.ore} ore</div>
                )}
                {lavoro.note && (
                  <div className="text-xs text-gray-600 mt-1">{lavoro.note}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleRemove(lavoro.id)}
                className="ml-2 text-red-600 hover:text-red-800 text-sm"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {showForm ? (
        <form onSubmit={handleAddLavoro} className="space-y-2">
          <input
            type="text"
            placeholder="Descrizione lavoro *"
            value={form.descrizione}
            onChange={(e) => setForm({ ...form, descrizione: e.target.value })}
            disabled={loading}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
          />
          <input
            type="number"
            placeholder="Ore (opzionale)"
            step="0.5"
            value={form.ore}
            onChange={(e) => setForm({ ...form, ore: e.target.value })}
            disabled={loading}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
          />
          <textarea
            placeholder="Note (opzionale)"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            disabled={loading}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
            rows={2}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={loading || !form.descrizione.trim()}
              className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg disabled:bg-gray-400 hover:bg-blue-700 font-medium"
            >
              {loading ? "Aggiunta..." : "Aggiungi"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100"
            >
              Annulla
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="w-full px-3 py-2 text-sm text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-50 font-medium"
        >
          + Aggiungi lavoro extra
        </button>
      )}
    </div>
  );
}
