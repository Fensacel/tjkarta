"use client";

import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

interface IncidentActionButtonsProps {
  busy: boolean;
  hasNote: boolean;
  onVerify: () => void;
  onReject: () => void;
  onSetStatus: () => void;
  onSetSeverity: () => void;
  onAssign: () => void;
  onResolve: () => void;
  onNote: () => void;
}

/** Pure button row; validation lives in the parent panel. */
export function IncidentActionButtons({
  busy,
  hasNote,
  onVerify,
  onReject,
  onSetStatus,
  onSetSeverity,
  onAssign,
  onResolve,
  onNote,
}: IncidentActionButtonsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={busy} onClick={onVerify}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : null} Verifikasi
      </Button>
      <Button size="sm" variant="outline" disabled={busy || !hasNote} onClick={onReject}>
        Tolak
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={onSetStatus}>
        Simpan status
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={onSetSeverity}>
        Simpan keparahan
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={onAssign}>
        Tugaskan
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={onResolve}>
        Selesaikan
      </Button>
      <Button size="sm" variant="ghost" disabled={busy || !hasNote} onClick={onNote}>
        <Send className="size-4" /> Tambah catatan
      </Button>
    </div>
  );
}