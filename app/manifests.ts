import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'canon v.3',
    short_name: 'canon v.3',
    description: 'website where you can see how canon sees you',
    start_url: '/canon/v.3',
    icons: [
      {"src":"/android-chrome-192x192.png","sizes":"192x192","type":"image/png"},
      {"src":"/android-chrome-512x512.png","sizes":"512x512","type":"image/png"}
    ],
  }
}
