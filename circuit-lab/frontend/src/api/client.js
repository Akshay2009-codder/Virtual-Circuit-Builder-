import axios from "axios";

const apiBase = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/+$/, "")}/api`
  : "/api";

const client = axios.create({
  baseURL: apiBase,
  timeout: 15000,
});

client.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("cl_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err?.config?.url || "";
    if (err?.response?.status === 401 && !url.includes("/login") && !url.includes("/register")) {
      localStorage.removeItem("cl_token");
      localStorage.removeItem("cl_user");
    }
    return Promise.reject(err);
  }
);

// Fast in-memory + sessionStorage cache for the static component catalog
// so Components and Builder palette load in 0ms on repeat visits.
const COMPONENTS_CACHE_KEY = "cl_components_cache_v1";
const COMPONENTS_CACHE_TTL_MS = 10 * 60 * 1000;
let memoryComponents = null;
let componentsInFlight = null;

export function getCachedComponents() {
  if (memoryComponents) return memoryComponents;
  try {
    const raw = sessionStorage.getItem(COMPONENTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.data && Date.now() - parsed.ts < COMPONENTS_CACHE_TTL_MS) {
      memoryComponents = parsed.data;
      return memoryComponents;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function fetchComponentsCached({ force = false } = {}) {
  if (!force) {
    const cached = getCachedComponents();
    if (cached) return Promise.resolve(cached);
  }
  if (componentsInFlight) return componentsInFlight;
  componentsInFlight = client
    .get("/components")
    .then((res) => {
      const list = res.data?.components || [];
      memoryComponents = list;
      try {
        sessionStorage.setItem(COMPONENTS_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: list }));
      } catch {
        // ignore quota errors
      }
      return list;
    })
    .finally(() => {
      componentsInFlight = null;
    });
  return componentsInFlight;
}

export function invalidateComponentsCache() {
  memoryComponents = null;
  try {
    sessionStorage.removeItem(COMPONENTS_CACHE_KEY);
  } catch {
    // ignore
  }
}

export default client;
