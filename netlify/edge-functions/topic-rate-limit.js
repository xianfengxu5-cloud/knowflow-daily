// Requests below the limit continue to the application.
export default function topicRateLimit() {}

export const config = {
  path: '/api/topics/*',
  method: 'POST',
  rateLimit: {
    windowLimit: 30,
    windowSize: 60,
    aggregateBy: ['ip', 'domain'],
  },
}
