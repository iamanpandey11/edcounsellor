export async function apiFetch(url, options) {
  const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...options?.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.error || "Something went wrong. Please try again."); error.status = response.status; error.fields = data.fields; throw error; }
  return data;
}
