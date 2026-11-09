import { env } from "../config/env.js";
import type { createLogger } from "@oneminutelogs/express";
import { imageKit } from "../config/imageKit.js";
import { ApiError } from "./api-error.js";

type Document = {
  fileId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
};

export const deleteDocuments = (
  documents: Array<{ fileId: string } | string> = [],
) =>
  Promise.allSettled(
    documents.map((document) =>
      imageKit.files.delete(
        typeof document === "string" ? document : document.fileId,
      ),
    ),
  );

export const uploadDocuments = async <T extends Document>(
  userId: string,
  documents: T[],
  logger: ReturnType<typeof createLogger>,
) => {
  const uploaded: T[] = [];
  const uploadedIds: string[] = [];

  try {
    for (const document of documents) {
      if (!document.fileUrl.startsWith("data:")) {
        uploaded.push(document);
        continue;
      }

      if (!env.imageKitPrivateKey) {
        throw new ApiError(503, "Document uploads are not configured.");
      }

      let file;
      try {
        file = await imageKit.files.upload({
          file: document.fileUrl,
          fileName: document.fileName,
          folder: userId,
        });
      } catch (error) {
        await logger.error({
          message: "Object store failed",
          eventName: "storage.failed",
          attributes: {
            "storage.bucket": "imagekit",
            "error.type": error instanceof Error ? error.name : "unknown",
            "user.id": userId,
          },
        });
        throw error;
      }

      if (!file.fileId || !file.url) {
        const error = new ApiError(502, "Document upload failed.");
        await logger.error({
          message: "Object store failed",
          eventName: "storage.failed",
          attributes: {
            "storage.bucket": "imagekit",
            "error.type": error.name,
            "user.id": userId,
          },
        });
        throw error;
      }

      uploaded.push({ ...document, fileId: file.fileId, fileUrl: file.url });
      uploadedIds.push(file.fileId);
      await logger.info({
        message: "Upload completed",
        eventName: "upload.succeeded",
        attributes: {
          "file.id": file.fileId,
          "file.size_bytes": document.fileSize,
          "file.content_type": document.fileType,
          "user.id": userId,
        },
      });
    }

    return { documents: uploaded, uploadedIds };
  } catch (error) {
    await deleteDocuments(uploadedIds);
    throw error;
  }
};
