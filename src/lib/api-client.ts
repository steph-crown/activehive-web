import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { API_BASE_URL } from "@/lib/env";
import { tokenStorage } from "@/lib/token-storage";
import { useAuthStore } from "@/store/auth.store";

const REQUEST_TIMEOUT_MS = 40_000;
/** File uploads on slow connections need far longer than a JSON request. */
const UPLOAD_TIMEOUT_MS = 180_000;

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosInstance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStorage.getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData && config.timeout === REQUEST_TIMEOUT_MS) {
      config.timeout = UPLOAD_TIMEOUT_MS;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let refreshInFlight: Promise<boolean> | null = null;

const rotateTokens = async (failedToken: string): Promise<boolean> => {
  // Another tab may already have rotated the pair while we waited. Replaying a
  // used refresh token revokes every session, so re-read storage first.
  const currentToken = tokenStorage.getAccessToken();
  if (currentToken && currentToken !== failedToken) return true;

  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return false;

  try {
    const { data } = await axios.post<{ accessToken: string; refreshToken: string }>(
      `${API_BASE_URL}/api/auth/refresh`,
      { refreshToken },
      { timeout: REQUEST_TIMEOUT_MS },
    );
    useAuthStore.getState().setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch (error) {
    // A network failure says nothing about the session, so keep it.
    if (axios.isAxiosError(error) && !error.response) throw error;
    return false;
  }
};

const refreshSession = (failedToken: string): Promise<boolean> => {
  refreshInFlight ??= (async () => {
    if (navigator.locks) {
      return await navigator.locks.request("activehive-token-refresh", () =>
        rotateTokens(failedToken),
      );
    }
    return rotateTokens(failedToken);
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
};

const handleApiErrorResponse = async (error: AxiosError) => {
  const config = error.config as RetriableConfig | undefined;
  const sentToken = String(config?.headers?.Authorization ?? "").replace(
    /^Bearer /,
    "",
  );

  // A 401 from /api/auth/* (wrong password, inactive account) belongs to the form
  // that made the request. Without a token there is no session to expire.
  const isSessionExpiry =
    error.response?.status === 401 &&
    Boolean(sentToken) &&
    !config?.url?.startsWith("/api/auth/");

  if (!isSessionExpiry || !config) {
    return Promise.reject(error);
  }

  if (!config._retried && (await refreshSession(sentToken))) {
    config._retried = true;
    return axiosInstance(config);
  }

  // Route guards react to the cleared session and redirect to /login.
  useAuthStore.getState().expireSession(sentToken);
  return Promise.reject(error);
};

axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => response.data,
  (error: AxiosError) => handleApiErrorResponse(error)
);

export const apiClient = {
  get: <T>(url: string, config = {}): Promise<T> =>
    axiosInstance.get(url, config),
  /** CSV / binary downloads; response body is returned as a `Blob` (auth headers apply). */
  getBlob: (url: string, config: AxiosRequestConfig = {}): Promise<Blob> =>
    axiosInstance.get(url, { ...config, responseType: "blob" }) as Promise<Blob>,
  post: <T>(url: string, data = {}, config = {}): Promise<T> =>
    axiosInstance.post(url, data, config),
  put: <T>(url: string, data = {}, config = {}): Promise<T> =>
    axiosInstance.put(url, data, config),
  patch: <T>(url: string, data = {}, config = {}): Promise<T> =>
    axiosInstance.patch(url, data, config),
  delete: <T>(url: string, config = {}): Promise<T> =>
    axiosInstance.delete(url, config),
};
