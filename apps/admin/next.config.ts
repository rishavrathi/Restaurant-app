import type { NextConfig } from 'next'

const config: NextConfig = {
  output: 'export',
  transpilePackages: ['@resto/domain', '@resto/core'],
  images: { unoptimized: true },
}

export default config
