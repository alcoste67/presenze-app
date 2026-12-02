"use client";

import { BLOCCO_SEQUENZA_TESTI } from "@/constants/bloccoSequenza";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export function BloccoDurantaGiornata({
  messaggio,
  onChiudi,
}: {
  messaggio: string;
  onChiudi: () => void;
}) {
  return (
    <Card className="border-error-500/40 bg-error-50 p-5">
      <h2 className="font-heading text-lg font-medium text-text-primary">
        {BLOCCO_SEQUENZA_TESTI.TITOLO}
      </h2>
      <p className="mt-2 text-sm text-text-muted">
        {messaggio}
      </p>
      <div className="mt-4 flex gap-3">
        <Button
          variant="secondary"
          className="flex-1"
          onClick={onChiudi}
        >
          {BLOCCO_SEQUENZA_TESTI.BOTTONE_CHIUDI}
        </Button>
      </div>
    </Card>
  );
}
