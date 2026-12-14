export function normalizePath(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts.length ? `/${parts.join("/")}` : "/";
}

export function resolveRoutePath(parentPath: string, routePath?: string): string {
  if (!routePath) return normalizePath(parentPath);
  if (routePath.startsWith("/")) return normalizePath(routePath);
  return normalizePath(`${parentPath}/${routePath}`);
}

export function getRelativeRoutePath(parentPath: string, fullPath: string): string {
  const parent = normalizePath(parentPath);
  const full = normalizePath(fullPath);
  if (parent === "/") return full.slice(1);
  if (full === parent) return "";
  return full.startsWith(`${parent}/`) ? full.slice(parent.length + 1) : full.replace(/^\//, "");
}

export function toMenuName(path: string): string {
  return path.replaceAll("/", "") || "root";
}

export function capitalize(value: string): string {
  return value ? value[0]!.toUpperCase() + value.slice(1) : value;
}

export function normalizeMenuPath(path: string): string {
  const segments = path.split("/").filter(Boolean);
  return segments.length ? `/${segments.join("/")}` : "/";
}