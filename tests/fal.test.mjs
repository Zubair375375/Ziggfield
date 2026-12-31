import assert from "node:assert/strict";
import { after, test } from "node:test";

import { estimateFalCost, generateWithFal } from "../src/lib/ai/fal.ts";

const originalCap = process.env.MAX_COST_PER_REQUEST;
const originalKey = process.env.FAL_KEY;
after(() => {
  if (originalCap === undefined) delete process.env.MAX_COST_PER_REQUEST;
  else process.env.MAX_COST_PER_REQUEST = originalCap;
  if (originalKey === undefined) delete process.env.FAL_KEY;
  else process.env.FAL_KEY = originalKey;
});

const model = "fal-ai/flux-2-pro";
const resolution = "1024x1024";

test("applies the 20% buffer and allows an exact cap", () => {
  process.env.MAX_COST_PER_REQUEST = "0.036";
  assert.deepEqual(estimateFalCost(model, resolution), {
    modelId: model,
    resolution,
    estimatedUsd: 0.03,
    bufferedUsd: 0.036,
    maxUsd: 0.036,
  });
});

test("rejects costs over the cap and invalid cap values", () => {
  for (const cap of ["0.035999", "0", "-1", "NaN", "1e2", "0.0000001", ""]) {
    process.env.MAX_COST_PER_REQUEST = cap;
    assert.throws(() => estimateFalCost(model, resolution));
  }
  delete process.env.MAX_COST_PER_REQUEST;
  assert.throws(() => estimateFalCost(model, resolution), /MAX_COST_PER_REQUEST/);
});

test("blocks unpriced requests before requiring credentials", async () => {
  process.env.MAX_COST_PER_REQUEST = "2.50";
  delete process.env.FAL_KEY;
  for (const [modelId, size] of [[model, "2048x2048"], ["unknown", resolution]]) {
    await assert.rejects(generateWithFal({ modelId, resolution: size, prompt: "test" }), /Unpriced/);
  }
  await assert.rejects(generateWithFal({ modelId: model, resolution, prompt: "test" }), /FAL_KEY/);
});

test("sends only the priced provider configuration", async () => {
  process.env.MAX_COST_PER_REQUEST = "2.50";
  process.env.FAL_KEY = "test-key";
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), ...options });
    const body = options.method === "POST"
      ? { request_id: "request-1" }
      : String(url).includes("/status")
        ? { status: "COMPLETED" }
        : { images: [{ url: "https://example.com/image.jpg" }] };
    return new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json", "x-fal-request-id": "request-1" },
    });
  };
  try {
    const result = await generateWithFal({
      modelId: model,
      resolution,
      prompt: "test",
      num_images: 10,
      image_url: "https://example.com/input.jpg",
    });
    assert.equal(calls.length, 3);
    assert.equal(calls[0].url, "https://queue.fal.run/fal-ai/flux-2-pro");
    assert.deepEqual(JSON.parse(calls[0].body), {
      prompt: "test",
      image_size: { width: 1024, height: 1024 },
    });
    assert.equal(result.cost.bufferedUsd, 0.036);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
