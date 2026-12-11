import { secrets } from "base44:runtime";

// VEED Fabric 1.0: an image and a speech recording in, a lip-synced talking video out.
const API = "https://api.veed.io/v1/fabric-1.0";

// VEED's result links can't be renewed, so ask for the longest it allows: 30 days.
export const MEDIA_SECONDS = 2592000;

export const veedKey = () => secrets.get("VEED_API_KEY");

async function request(path, init = {}) {
  // VEED reads the expiry header per request, so every call asks for the same window.
  const headers = { ...init.headers, Authorization: `Bearer ${veedKey()}`, "X-Veed-Media-Expiration-Seconds": String(MEDIA_SECONDS) };
  const res = await fetch(API + path, { ...init, headers });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, job: body.data, message: body.error?.message ?? `VEED answered ${res.status}.` };
}

// Starts a render and returns its job. VEED bills a job only if it completes.
export const submitTalkingVideo = ({ image_url, audio_url }) =>
  request("", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image_url, audio_url, resolution: "480p" }),
  });

export const getTalkingVideo = (job_id) => request(`/${encodeURIComponent(job_id)}`);