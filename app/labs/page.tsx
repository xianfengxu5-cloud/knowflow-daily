import Link from 'next/link'
import { InteractiveLabsSuite } from './interactive-tools'

export const metadata = {
  title: '趣味互动知识实验室 · KnowFlow',
  description:
    '零基础大学生也能玩懂世界运行规律：AI Token 透视镜、复利与通胀钱包模拟器，边调参数边涨姿势。',
}

export default function LabsPage() {
  return (
    <main className="shell detail">
      <Link className="back-link" href="/">
        返回昨日一手日刊
      </Link>
      <div className="home-intro">
        <p className="home-edition-badge">🧪 趣味 × 严谨 · 零基础互动实验室</p>
        <h1>动手调参数，30 秒看懂底层规律</h1>
        <p className="home-lead">
          不用背枯燥公式——亲手试一试 AI 是怎么把你的话切成 Token
          的，或者算一算通胀和复利怎么悄悄改变你的钱包。
        </p>
      </div>
      <InteractiveLabsSuite />
    </main>
  )
}
