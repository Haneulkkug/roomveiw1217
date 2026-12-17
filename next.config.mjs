const basePath = process.env.PAGES_BASE_PATH ?? '';

if (basePath && basePath !== '/roomveiw1217') {
  throw new Error('PAGES_BASE_PATH must be /roomveiw1217 for this repository.');
}

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  basePath,
  trailingSlash: true,
  devIndicators: false,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_PAGES_BASE_PATH: basePath },
};

export default config;
