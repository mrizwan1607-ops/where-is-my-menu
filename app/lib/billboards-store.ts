import type { Billboard } from "~/lib/bidding-data";

const STORAGE_KEY = "cms_user_billboards";

export function loadUserBillboards(): Billboard[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Billboard[]) : [];
  } catch {
    return [];
  }
}

export function findUserBillboard(id: string): Billboard | undefined {
  return loadUserBillboards().find((billboard) => billboard.id === id);
}

export function addUserBillboard(input: Omit<Billboard, "id">): Billboard {
  const billboard: Billboard = { ...input, id: `bb-${Date.now()}` };
  const current = loadUserBillboards();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...current, billboard]));
  return billboard;
}

export function updateUserBillboard(
  id: string,
  input: Omit<Billboard, "id">,
): Billboard | undefined {
  const current = loadUserBillboards();
  const index = current.findIndex((billboard) => billboard.id === id);
  if (index === -1) return undefined;
  const updated: Billboard = { ...input, id };
  const next = [...current];
  next[index] = updated;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return updated;
}

export function removeUserBillboard(id: string): boolean {
  const current = loadUserBillboards();
  const next = current.filter((billboard) => billboard.id !== id);
  if (next.length === current.length) return false;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return true;
}
