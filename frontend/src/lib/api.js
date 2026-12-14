export const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:3000/api";
export const API_BASE_URL = API_URL.replace(/\/api\/?$/, "");

let refreshRequest;

const authExpiredMessage = "Sesi Anda berakhir. Silakan login kembali.";
const authEndpoints = new Set([
  "/auth/login",
  "/auth/google",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
]);

async function refreshAccessToken() {
  if (!refreshRequest) {
    refreshRequest = (async () => {
      const refreshToken = localStorage.getItem("alint.refresh_token");
      if (!refreshToken) {
        throw new Error(authExpiredMessage);
      }

      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      const payload = await response.json().catch(() => ({}));
      const session = payload.data;
      if (
        !response.ok
        || payload.success === false
        || !session?.access_token
        || !session?.refresh_token
      ) {
        throw new Error(payload.message || authExpiredMessage);
      }

      localStorage.setItem("alint.access_token", session.access_token);
      localStorage.setItem("alint.refresh_token", session.refresh_token);
      return session;
    })().finally(() => {
      refreshRequest = undefined;
    });
  }

  return refreshRequest;
}

export function expireSession() {
  clearStoredSession();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("alint:auth-expired"));
  }
}

export async function api(path, config = {}) {
  const {
    method = "GET",
    body,
    token,
    _retry = false,
    ...options
  } = config;
  const isAuthEndpoint = authEndpoints.has(path);
  const accessToken = isAuthEndpoint
    ? null
    : token === undefined
      ? localStorage.getItem("alint.access_token")
      : token;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = {
    ...(body !== undefined && !isFormData
      ? { "Content-Type": "application/json" }
      : {}),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...options.headers,
    ...(_retry && accessToken
      ? { Authorization: `Bearer ${accessToken}` }
      : {}),
  };
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    method,
    headers,
    ...(body !== undefined
      ? { body: isFormData ? body : JSON.stringify(body) }
      : {}),
  });

  if (response.status === 401 && accessToken && !isAuthEndpoint) {
    if (_retry) {
      expireSession();
      throw new Error(authExpiredMessage);
    }

    let session;
    try {
      const latestAccessToken = localStorage.getItem("alint.access_token");
      session = latestAccessToken && latestAccessToken !== accessToken
        ? { access_token: latestAccessToken }
        : await refreshAccessToken();
    } catch {
      expireSession();
      throw new Error(authExpiredMessage);
    }

    return api(path, {
      ...config,
      token: session.access_token,
      _retry: true,
    });
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const requestError = new Error(
      payload.message || "Permintaan gagal. Silakan coba lagi.",
    );
    requestError.response = { status: response.status, data: payload };
    throw requestError;
  }
  return payload.data;
}

export const clearStoredSession = () => {
  localStorage.removeItem("alint.access_token");
  localStorage.removeItem("alint.refresh_token");
};
