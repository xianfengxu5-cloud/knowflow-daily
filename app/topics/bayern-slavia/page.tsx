import { redirect } from 'next/navigation'
import { featuredTopic } from '../../featured-topic'

export default function BayernTopicPage() {
  redirect(featuredTopic.path)
}
