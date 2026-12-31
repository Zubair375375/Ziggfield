import "server-only";

import { createFalClient } from "@fal-ai/client";
import type { CostEstimate } from "../../types/studio";

const MICRODOLLARS_PER_DOLLAR = 1_000_000;

// Only this exact, single-output configuration is priced and sent to fal.
const pricing = new Map([
  ["fal-ai/flux-2-pro", new Map([["1024x1024", 30_000]])],
]);

export interface FalGenerationRequest {
  modelId: string;
  resolution: string;
  prompt: string;
}

function readMaxCostMicrodollars(): number {
  const value = process.env.MAX_COST_PER_REQUEST;
  if (!value || !/^\d+(?:\.\d{1,6})?$/.test(value)) {
    throw new Error("MAX_COST_PER_REQUEST must be a positive USD amount with at most six decimal places");
  }

  const [whole, fraction = ""] = value.split(".");
  const amount = Number(whole) * MICRODOLLARS_PER_DOLLAR + Number(fraction.padEnd(6, "0"));
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("MAX_COST_PER_REQUEST must be a positive USD amount");
  }
  return amount;
}

export function estimateFalCost(modelId: string, resolution: string): CostEstimate {
  const price = pricing.get(modelId)?.get(resolution);
  if (price === undefined) {
    throw new Error("Unpriced model or resolution");
  }

  const max = readMaxCostMicrodollars();
  const buffered = Math.ceil((price * 6) / 5);
  if (buffered > max) {
    throw new Error("Buffered generation cost exceeds MAX_COST_PER_REQUEST");
  }

  return {
    modelId,
    resolution,
    estimatedUsd: price / MICRODOLLARS_PER_DOLLAR,
    bufferedUsd: buffered / MICRODOLLARS_PER_DOLLAR,
    maxUsd: max / MICRODOLLARS_PER_DOLLAR,
  };
}

export async function generateWithFal(request: FalGenerationRequest) {
  const { modelId, resolution, prompt } = request;
  const cost = estimateFalCost(modelId, resolution);
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("A prompt is required");
  }
  const credentials = process.env.FAL_KEY;
  if (!credentials) {
    throw new Error("FAL_KEY is required");
  }

  const client = createFalClient({ credentials });
  const result = await client.subscribe(modelId, {
    input: { prompt, image_size: { width: 1024, height: 1024 } },
  });
  return { ...result, cost };
}
