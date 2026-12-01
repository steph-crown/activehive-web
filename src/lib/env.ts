const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

// Without this, requests go to the app's own origin and the SPA rewrite answers
// 200 with index.html, which then looks like valid data.
if (!apiBaseUrl) {
  throw new Error(
    "VITE_API_BASE_URL is not set. Copy .env.example to .env and set the API URL.",
  );
}

export const API_BASE_URL: string = apiBaseUrl;
