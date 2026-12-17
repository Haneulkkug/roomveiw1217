const basePath = process.env.NEXT_PUBLIC_PAGES_BASE_PATH ?? '';

export function exhibitionAsset(path: `/${string}`) {
  return `${basePath}${path}`;
}
