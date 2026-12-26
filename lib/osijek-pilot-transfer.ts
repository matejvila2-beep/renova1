const KEY = "renova.osijek-pilot-brief.v1";
const TTL = 60 * 60 * 1000;
const TOKEN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function savePilotDescription(text: string): string | null {
  if (!text || text.length > 3000) return null;
  try {
    const token = crypto.randomUUID();
    sessionStorage.setItem(KEY, JSON.stringify({ token, text, expires: Date.now() + TTL }));
    return token;
  } catch {
    return null;
  }
}

export function readPilotDescription(token: string | null): string | null {
  if (!token || !TOKEN.test(token)) return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw || raw.length > 7000) return null;
    const record = JSON.parse(raw);
    if (record?.token !== token || !Number.isSafeInteger(record.expires) ||
        record.expires <= Date.now() || record.expires > Date.now() + TTL ||
        typeof record.text !== "string" || !record.text || record.text.length > 3000) return null;
    return record.text;
  } catch {
    return null;
  }
}
