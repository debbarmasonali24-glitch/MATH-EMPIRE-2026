import axios from "axios";

const envBackend = (process.env.REACT_APP_BACKEND_URL || "").trim().replace(/\/+$/, "");
export const BACKEND =
  envBackend ||
  (typeof window !== "undefined" &&
  (window.location.protocol === "file:" ||
    (window.location.port && !["8000", "3000"].includes(window.location.port)))
    ? "http://127.0.0.1:8000"
    : "");
export const api = axios.create({ baseURL: `${BACKEND}/api` });
export const getToken = () => localStorage.getItem("me_token");

api.interceptors.request.use((c) => {
  const t = getToken();
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

api.interceptors.response.use(
  (r) => r,
  (e) => {
    const url = e.config?.url || "";
    if (e.response?.status === 401 && getToken() && !url.includes("/auth/")) {
      const adminToken = localStorage.getItem("me_admin_token");
      if (adminToken) {
        localStorage.setItem("me_token", adminToken);
        localStorage.removeItem("me_admin_token");
        window.location.hash = "#/dashboard?master-access-expired=1";
      } else {
        localStorage.removeItem("me_token");
        if (!window.location.hash.startsWith("#/login")) window.location.hash = "#/login?expired=1";
      }
    }
    return Promise.reject(e);
  }
);

export function errMsg(e) {
  const d = e?.response?.data?.detail;
  if (d == null) return e?.message || "Something went wrong. Please try again.";
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => x?.msg || JSON.stringify(x)).join(" ");
  return d.msg || String(d);
}

export const fileUrl = (u) => {
  if (!u) return "";
  if (u.startsWith("/api/")) return `${BACKEND}${u}`;
  if (u.startsWith("/brand/") || u.startsWith("/toppers/")) return `.${u}`;
  return u;
};
export const privateUrl = (u) => (!u ? "" : u.startsWith("/api/") ? `${BACKEND}${u}?auth=${getToken()}` : u);

export function ytId(url = "") {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}
export const ytThumb = (url) => (ytId(url) ? `https://img.youtube.com/vi/${ytId(url)}/hqdefault.jpg` : "");

export async function uploadFile(file, { isPrivate = false, publicApplicant = false, onProgress } = {}) {
  const fd = new FormData();
  fd.append("file", file);
  const path = publicApplicant ? "/public/upload" : `/files/upload?private=${isPrivate}`;
  const { data } = await api.post(path, fd, {
    timeout: 300000,
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        onProgress(Math.min(99, Math.round((evt.loaded * 100) / evt.total)));
      }
    },
  });
  if (onProgress) onProgress(100);
  return data;
}

export const waLink = (phone, text) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 10) d = `91${d}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
};

export const fmtDate = (s) => (s ? new Date(s).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

