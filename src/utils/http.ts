export async function safeReadJson<T = Record<string, unknown>>(
  res: Response
): Promise<T & { error?: string }> {
  const raw = await res.text();
  const trimmed = raw.trim();
  if (!trimmed) {
    return {} as T & { error?: string };
  }
  if (trimmed.startsWith('<')) {
    throw new Error(`Service returned an unexpected page (${res.status}). Please retry.`);
  }
  try {
    return JSON.parse(trimmed) as T & { error?: string };
  } catch {
    throw new Error(`Unable to read server response (${res.status}). Please retry.`);
  }
}
