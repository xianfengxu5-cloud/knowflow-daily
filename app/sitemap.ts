import type { MetadataRoute } from 'next'
import { douyinTopics } from '../lib/discovery/douyin-snapshot'
import { siteUrl } from './site-url'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl}/` },
    ...[douyinTopics[1], douyinTopics[4]].map(({ topicId }) => ({
      url: `${siteUrl}/topics/${topicId}`,
    })),
  ]
}
