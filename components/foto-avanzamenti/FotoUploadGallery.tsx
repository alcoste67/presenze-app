"use client";

import { useRef, useState, useCallback } from "react";

interface Foto {
  id: string;
  storage_path: string;
  nota?: string;
  caricata_il: string;
}

interface Props {
  avanzamentoId: string;
  initialFotos?: Foto[];
  onFotoUpload?: (foto: Foto) => void;
}

async function compressImage(file: File): Promise<Blob> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;

        const maxWidth = 1920;
        const maxHeight = 1920;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => resolve(blob!),
          "image/jpeg",
          0.8
        );
      };
    };
  });
}

export function FotoUploadGallery({
  avanzamentoId,
  initialFotos = [],
  onFotoUpload,
}: Props) {
  const [fotos, setFotos] = useState<Foto[]>(initialFotos);
  const [uploading, setUploading] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<
    Array<{ file: File; nota: string; status: "pending" | "uploading" | "done" | "error" }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewMode, setPreviewMode] = useState(false);

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      const newQueue = files.map((file) => ({
        file,
        nota: "",
        status: "pending" as const,
      }));
      setUploadQueue((prev) => [...prev, ...newQueue]);
    },
    []
  );

  const uploadFoto = async (
    file: File,
    nota: string,
    queueIndex: number
  ) => {
    try {
      setUploadQueue((prev) => {
        const updated = [...prev];
        updated[queueIndex].status = "uploading";
        return updated;
      });

      const compressed = await compressImage(file);
      const formData = new FormData();
      formData.append("file", compressed, file.name);
      formData.append("avanzamento_id", avanzamentoId);
      if (nota) formData.append("nota", nota);

      const res = await fetch("/api/foto-avanzamenti/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error(await res.text());
      }

      const foto = await res.json();
      setFotos((prev) => [...prev, foto]);
      onFotoUpload?.(foto);

      setUploadQueue((prev) => {
        const updated = [...prev];
        updated[queueIndex].status = "done";
        return updated;
      });
    } catch (err) {
      console.error("Errore upload:", err);
      setUploadQueue((prev) => {
        const updated = [...prev];
        updated[queueIndex].status = "error";
        return updated;
      });
    }
  };

  const handleUploadAll = async () => {
    setUploading(true);
    for (let i = 0; i < uploadQueue.length; i++) {
      const { file, nota } = uploadQueue[i];
      await uploadFoto(file, nota, i);
    }
    setUploading(false);
    setUploadQueue([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold">Foto avanzamento</h3>
        <button
          type="button"
          onClick={() => setPreviewMode(!previewMode)}
          className="text-xs text-blue-600 underline"
        >
          {previewMode ? "Nascondi" : "Mostra"} ({fotos.length})
        </button>
      </div>

      {previewMode && fotos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {fotos.map((foto) => (
            <div key={foto.id} className="bg-white p-2 rounded border">
              <img
                src={`/api/foto-avanzamenti/preview?path=${encodeURIComponent(foto.storage_path)}`}
                alt="foto"
                className="w-full h-24 object-cover rounded"
              />
              {foto.nota && (
                <div className="text-xs text-gray-600 mt-1 truncate">
                  {foto.nota}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-2">
          Allega foto
        </label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          capture="environment"
          onChange={handleFileSelect}
          disabled={uploading}
          className="block w-full text-sm"
        />
        <div className="text-xs text-gray-600 mt-1">
          Verranno compresse automaticamente (max 1920px, qualità 80%)
        </div>
      </div>

      {uploadQueue.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-medium">
            In coda: {uploadQueue.length} file
          </div>
          {uploadQueue.map((item, idx) => (
            <div
              key={idx}
              className="p-2 bg-white border border-gray-200 rounded text-sm space-y-1"
            >
              <div className="flex justify-between items-center">
                <span className="truncate font-medium">
                  {item.file.name}
                </span>
                <span
                  className={`text-xs px-2 py-1 rounded ${
                    item.status === "done"
                      ? "bg-green-100 text-green-700"
                      : item.status === "error"
                      ? "bg-red-100 text-red-700"
                      : item.status === "uploading"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {item.status === "pending"
                    ? "In attesa"
                    : item.status === "uploading"
                    ? "Upload..."
                    : item.status === "done"
                    ? "✓ Caricata"
                    : "✗ Errore"}
                </span>
              </div>
              <input
                type="text"
                placeholder="Nota (opzionale)"
                value={item.nota}
                onChange={(e) => {
                  setUploadQueue((prev) => {
                    const updated = [...prev];
                    updated[idx].nota = e.target.value;
                    return updated;
                  });
                }}
                disabled={uploading}
                className="w-full px-2 py-1 border border-gray-300 rounded text-xs"
              />
            </div>
          ))}

          <button
            type="button"
            onClick={handleUploadAll}
            disabled={uploading}
            className="w-full px-3 py-2 bg-blue-600 text-white rounded disabled:bg-gray-400 hover:bg-blue-700 font-medium"
          >
            {uploading ? "Upload in corso..." : "Carica tutto"}
          </button>
        </div>
      )}
    </div>
  );
}
