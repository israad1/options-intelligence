import { apiClient } from "./client";

export interface ImportJob {
  job_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  broker_format: string | null;
  rows_total: number;
  rows_imported: number;
  rows_failed: number;
  error_message: string | null;
  import_summary: Record<string, unknown>;
  created_at: string;
  completed_at: string | null;
}

export const csvImportApi = {
  upload: async (file: File): Promise<ImportJob> => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.post("/journal/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then((r) => r.data);
  },

  getStatus: (jobId: string): Promise<ImportJob> =>
    apiClient.get(`/journal/import/${jobId}`).then((r) => r.data),

  listJobs: (): Promise<ImportJob[]> =>
    apiClient.get("/journal/import").then((r) => r.data),
};
