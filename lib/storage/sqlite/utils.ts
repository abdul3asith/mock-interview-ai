export function serialize(value: unknown) {
  return value === undefined ? null : JSON.stringify(value);
}

export function deserialize<T = unknown>(value: string | null | undefined): T | null {
  if (!value) return null;

  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function toIsoString(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export function nowIso() {
  return new Date().toISOString();
}
