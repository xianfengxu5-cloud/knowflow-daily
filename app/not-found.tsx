import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="shell detail">
      <h1>没有找到这个页面</h1>
      <p>
        <Link href="/">返回 KnowFlow 首页</Link>
      </p>
    </main>
  )
}
