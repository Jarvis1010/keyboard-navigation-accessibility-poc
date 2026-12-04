export function hostPermissionForPage(pageUrl: string): string {
  const url = new URL(pageUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Open an HTTP or HTTPS page to review its keyboard navigation.");
  }

  return `${url.protocol}//${url.hostname}/*`;
}
