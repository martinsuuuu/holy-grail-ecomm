// Photos and videos live in an R2 bucket whose shared r2.dev address is blocked by some internet
// providers, so every stored link is served through this site's own /media path instead
// (see rewrites in next.config.js). Anything still pointing at r2.dev is converted here.
const R2_DEV = /^https?:\/\/[^/]+\.r2\.dev\//i;

export function toMediaUrl<T extends string | null | undefined>(url: T): T {
  if (typeof url !== 'string') return url;
  return url.replace(R2_DEV, '/media/') as T;
}
