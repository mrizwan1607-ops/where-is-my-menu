import type { Route } from "./+types/upload";
import { requireAuth } from "~/lib/auth";
import {
  createMedia,
  incrementTenantStorage,
  getTenantStorageUsage,
} from "~/lib/db";
import {
  validateFile,
  getMediaType,
  uploadToR2,
  generateObjectKey,
} from "~/lib/r2";

export async function action({ request, context }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const jwtSecret = context.cloudflare.env.JWT_SECRET;
  if (!jwtSecret) {
    return Response.json(
      { error: "Server configuration error" },
      { status: 500 }
    );
  }

  let tenantId: string;
  try {
    const { user } = await requireAuth(request, jwtSecret);
    tenantId = user.tenantId;
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return Response.json({ error: "No file provided" }, { status: 400 });
  }

  // Validate file
  const validation = validateFile({ size: file.size, type: file.type });
  if (!validation.valid) {
    return Response.json({ error: validation.error }, { status: 400 });
  }

  const mediaType = getMediaType(file.type);
  if (!mediaType) {
    return Response.json({ error: "Invalid file type" }, { status: 400 });
  }

  // Check storage quota
  const db = context.cloudflare.env.DB;
  const { storage_used_bytes, storage_limit_bytes } =
    await getTenantStorageUsage(db, tenantId);

  const newUsage = storage_used_bytes + file.size;
  const usagePercent = (newUsage / storage_limit_bytes) * 100;

  let storageWarning: string | null = null;
  if (usagePercent > 100) {
    storageWarning = "over_limit";
  } else if (usagePercent > 80) {
    storageWarning = "approaching_limit";
  }

  // Generate unique key with tenant prefix and upload to R2
  const objectKey = `${tenantId}/${generateObjectKey(file.name)}`;
  const bucket = context.cloudflare.env.MEDIA_BUCKET;

  try {
    await uploadToR2(bucket, objectKey, await file.arrayBuffer(), file.type);
  } catch (error) {
    console.error("R2 upload error:", error);
    return Response.json({ error: "Failed to upload file" }, { status: 500 });
  }

  // Create database record
  const mediaId = crypto.randomUUID();

  try {
    const media = await createMedia(db, {
      id: mediaId,
      tenant_id: tenantId,
      r2_object_key: objectKey,
      filename: file.name,
      type: mediaType,
      size_bytes: file.size,
    });

    // Update tenant storage counter
    await incrementTenantStorage(db, tenantId, file.size);

    // Return response with storage warning header if applicable
    const headers: HeadersInit = {};
    if (storageWarning) {
      headers["X-Storage-Warning"] = storageWarning;
    }

    return Response.json({ media }, { status: 201, headers });
  } catch (error) {
    console.error("Database error:", error);
    // Try to clean up the uploaded file
    try {
      await bucket.delete(objectKey);
    } catch {}
    return Response.json(
      { error: "Failed to create media record" },
      { status: 500 }
    );
  }
}
