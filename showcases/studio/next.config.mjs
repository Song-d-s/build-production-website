import { fileURLToPath } from 'node:url'
export default {
  output: 'export',
  basePath: '/build-production-website/showcases/studio',
  trailingSlash: true,
  reactStrictMode: true,
  devIndicators: false,
  outputFileTracingRoot: fileURLToPath(new URL('..', import.meta.url)),
  experimental: { cpus: 2, externalDir: true },
}
