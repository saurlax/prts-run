export function loginDestination(value: string | string[] | undefined | null) {
  if (typeof value !== "string" || !value.startsWith("/") || /^(\/\/)|[\\\x00-\x20]/.test(value)) return undefined;
  const url = new URL(value, "https://prts.run");
  if (url.pathname.startsWith("//") || /^\/(login|register)\/?$/.test(url.pathname)) return undefined;
  return url.pathname + url.search + url.hash;
}
