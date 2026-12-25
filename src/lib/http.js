export async function readJSON(request) {
  if (Number(request.headers.get("content-length") || 0) > 32_768) {
    const error = new Error("Request is too large."); error.status = 413; throw error;
  }
  const text = await request.text();
  if (text.length > 32_768) { const error = new Error("Request is too large."); error.status = 413; throw error; }
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid body");
    return value;
  }
  catch { const error = new Error("Please send valid JSON."); error.status = 400; throw error; }
}

export function apiError(error, fallback = "Something went wrong. Please try again.") {
  const status = error.status || 500;
  if (status >= 500) console.error("api_failure", { type: error.name || "Error", code: error.code || "unknown" });
  return privateJSON({ error: status < 500 ? error.message : fallback }, { status });
}

export const privateJSON = (data, init = {}) => Response.json(data, { ...init, headers: { "Cache-Control": "private, no-store", ...init.headers } });
