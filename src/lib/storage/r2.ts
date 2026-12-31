import "server-only";

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export interface R2Upload {
  key: string;
  body: string | Uint8Array;
  contentType: string;
}

export async function uploadToR2({ key, body, contentType }: R2Upload) {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL;
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) {
    throw new Error("All R2 environment variables are required");
  }
  if (!/^[a-zA-Z0-9]+$/.test(accountId)) {
    throw new Error("Invalid R2_ACCOUNT_ID");
  }
  const segments = key.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..") || !contentType) {
    throw new Error("A valid R2 key and content type are required");
  }

  const base = new URL(publicUrl);
  if (!["http:", "https:"].includes(base.protocol) || base.search || base.hash || base.username || base.password) {
    throw new Error("R2_PUBLIC_URL must be an HTTP(S) base URL without credentials, query, or fragment");
  }
  const url = `${base.href.replace(/\/+$/, "")}/${segments.map(encodeURIComponent).join("/")}`;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
  }));
  return { key, url };
}
