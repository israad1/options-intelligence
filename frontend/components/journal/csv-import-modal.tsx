"use client";
/**
 * CSV Import Modal.
 * Allows users to upload broker CSV files to import trade history.
 * Supports TastyTrade, TD Ameritrade, Schwab, IBKR.
 */
import { useState, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload, X, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

interface ImportJob {
  job_id: string;
  status: string;
  broker_format: string | null;
  rows_total: number;
  rows_imported: number;
  rows_failed: number;
  error_message: string | null;
  import_summary: Record<string, unknown>;
  completed_at: string | null;
}

const BROKER_LABELS: Record<string, string> = {
  tastytrade: "TastyTrade",
  td_ameritrade: "TD Ameritrade",
  schwab: "Charles Schwab",
  ibkr: "Interactive Brokers",
  unknown: "Unknown Broker",
};

interface CSVImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function CSVImportModal({ open, onClose }: CSVImportModalProps) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);

  const { data: jobStatus } = useQuery<ImportJob>({
    queryKey: ["csv-import", currentJobId],
    queryFn: () => apiClient.get(`/journal/import/${currentJobId}`).then((r) => r.data),
    enabled: !!currentJobId,
    refetchInterval: (query) => {
      const data = query.state.data as ImportJob | undefined;
      return data?.status === "processing" || data?.status === "pending" ? 2000 : false;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return apiClient.post("/journal/import", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }).then((r) => r.data as ImportJob);
    },
    onSuccess: (data) => {
      setCurrentJobId(data.job_id);
      if (data.status === "completed") {
        qc.invalidateQueries({ queryKey: ["journal"] });
        toast.success(`Imported ${data.rows_imported} trades from ${BROKER_LABELS[data.broker_format || "unknown"] || "CSV"}`);
      }
    },
    onError: () => toast.error("Upload failed — check your file format"),
  });

  const handleFile = (file: File) => {
    if (!file.name.endsWith(".csv")) {
      toast.error("Only .csv files are supported");
      return;
    }
    setCurrentJobId(null);
    uploadMutation.mutate(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const isProcessing = uploadMutation.isPending ||
    jobStatus?.status === "processing" ||
    jobStatus?.status === "pending";
  const isComplete = jobStatus?.status === "completed";
  const isFailed = jobStatus?.status === "failed" || uploadMutation.isError;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-md bg-background border-2 border-border shadow-[6px_6px_0px_0px_#000] mx-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-accent-electric" />
            <span className="text-sm font-bold font-mono uppercase tracking-widest">
              Import Trades from CSV
            </span>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Supported brokers */}
          <div className="flex flex-wrap gap-1.5">
            {Object.values(BROKER_LABELS).slice(0, -1).map((label) => (
              <span key={label} className="text-2xs font-mono border border-border px-2 py-0.5 text-muted-foreground">
                {label}
              </span>
            ))}
          </div>

          {/* Drop zone */}
          {!isComplete && (
            <div
              className={cn(
                "border-2 border-dashed p-8 text-center cursor-pointer transition-colors",
                dragOver ? "border-accent-electric bg-accent-electric/5" : "border-border hover:border-accent-electric/50",
                isProcessing && "opacity-50 pointer-events-none"
              )}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              {isProcessing ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 text-accent-electric animate-spin" />
                  <p className="text-xs font-mono text-muted-foreground">Processing trades...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="w-6 h-6 text-muted-foreground" />
                  <p className="text-xs font-mono text-muted-foreground">
                    Drop your CSV here or click to browse
                  </p>
                  <p className="text-2xs font-mono text-muted-foreground/50">Max 5MB</p>
                </div>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFileInput}
          />

          {/* Results */}
          {jobStatus && (
            <div className={cn(
              "border p-4 space-y-2",
              isComplete ? "border-bull bg-bull/5" : isFailed ? "border-bear bg-bear/5" : "border-border"
            )}>
              <div className="flex items-center gap-2">
                {isComplete ? <CheckCircle className="w-4 h-4 text-bull" /> :
                  isFailed ? <AlertCircle className="w-4 h-4 text-bear" /> :
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                <span className="text-xs font-mono font-bold">
                  {isComplete ? "Import Complete" : isFailed ? "Import Failed" : "Processing..."}
                </span>
              </div>

              {jobStatus.broker_format && (
                <p className="text-2xs font-mono text-muted-foreground">
                  Detected: {BROKER_LABELS[jobStatus.broker_format] || jobStatus.broker_format}
                </p>
              )}

              {isComplete && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="text-center">
                    <div className="text-sm font-mono font-bold text-bull">{jobStatus.rows_imported}</div>
                    <div className="text-2xs font-mono text-muted-foreground">Imported</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-mono font-bold text-bear">{jobStatus.rows_failed}</div>
                    <div className="text-2xs font-mono text-muted-foreground">Skipped</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-mono font-bold">{jobStatus.rows_total}</div>
                    <div className="text-2xs font-mono text-muted-foreground">Total</div>
                  </div>
                </div>
              )}

              {isFailed && (
                <p className="text-2xs font-mono text-bear">{jobStatus.error_message || "Unknown error"}</p>
              )}
            </div>
          )}

          {/* Footer actions */}
          <div className="flex justify-between items-center pt-1">
            <p className="text-2xs font-mono text-muted-foreground/50">
              Imports create new journal entries — existing entries are not affected
            </p>
            {isComplete && (
              <button
                onClick={() => { qc.invalidateQueries({ queryKey: ["journal"] }); onClose(); }}
                className="px-4 py-1.5 bg-accent-electric text-black text-2xs font-mono font-bold border-2 border-black shadow-[2px_2px_0px_0px_#000] hover:shadow-none hover:translate-x-0.5 hover:translate-y-0.5 transition-all"
              >
                View Trades
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
