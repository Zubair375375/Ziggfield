export interface StudioModel {
  id: string;
  name: string;
  resolutions: readonly string[];
}

export interface CostEstimate {
  modelId: string;
  resolution: string;
  estimatedUsd: number;
  bufferedUsd: number;
  maxUsd: number;
}

export interface GenerationJob {
  id: string;
  modelId: string;
  resolution: string;
  prompt: string;
  status: "queued" | "in_progress" | "completed" | "failed";
  cost: CostEstimate;
  createdAt: string;
  outputUrls?: string[];
  error?: string;
}
