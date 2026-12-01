import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/lib/get-api-error-message";

/**
 * Triggers a browser download for an authenticated `Blob` (e.g. CSV from export endpoints).
 */
export function downloadBlobFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** With `responseType: "blob"` the error body is a Blob; read the server message out of it. */
export async function getBlobErrorMessage(
  error: unknown,
  fallback: string,
): Promise<string> {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body: unknown = JSON.parse(await error.response.data.text());
      if (body && typeof body === "object" && "message" in body) {
        const { message } = body as { message?: unknown };
        if (typeof message === "string" && message.trim()) return message;
        if (Array.isArray(message) && typeof message[0] === "string") {
          return message[0];
        }
      }
    } catch {
      // Not JSON; fall through to the generic message.
    }
  }
  return getApiErrorMessage(error, fallback);
}
