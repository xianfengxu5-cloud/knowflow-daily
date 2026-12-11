import type { TopicDomain } from '../lib/discovery/categories'

export function FrontpageCoverArt() {
  return (
    <div className="frontpage-art" aria-hidden="true">
      <svg
        viewBox="0 0 360 116"
        className="frontpage-art-svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="kf-line" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.15" />
            <stop offset="50%" stopColor="#c6e9fc" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        <path
          d="M12 88 C 66 40, 128 98, 184 54 C 236 14, 294 74, 348 30"
          fill="none"
          stroke="url(#kf-line)"
          strokeWidth="2.2"
        />
        <path
          d="M12 102 C 88 76, 152 34, 224 72 C 276 98, 316 58, 348 48"
          fill="none"
          stroke="#7dd3fc"
          strokeOpacity="0.22"
          strokeWidth="1.4"
          strokeDasharray="4 5"
        />
        <line
          x1="78"
          y1="62"
          x2="184"
          y2="54"
          stroke="#c6e9fc"
          strokeOpacity="0.32"
          strokeWidth="1"
        />
        <line
          x1="184"
          y1="54"
          x2="274"
          y2="46"
          stroke="#c6e9fc"
          strokeOpacity="0.32"
          strokeWidth="1"
        />
        <circle cx="78" cy="62" r="5" fill="#7dd3fc" fillOpacity="0.75" />
        <circle cx="184" cy="54" r="7.5" fill="#c6e9fc" />
        <circle
          cx="184"
          cy="54"
          r="14"
          fill="none"
          stroke="#c6e9fc"
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        <circle cx="274" cy="46" r="5.5" fill="#38bdf8" fillOpacity="0.85" />
        <circle cx="332" cy="34" r="4" fill="#e0f2fe" fillOpacity="0.7" />
        <rect
          x="16"
          y="16"
          width="74"
          height="22"
          rx="11"
          fill="#ffffff"
          fillOpacity="0.1"
        />
        <text
          x="53"
          y="30"
          textAnchor="middle"
          fill="#c6e9fc"
          fontSize="9.5"
          fontWeight="700"
        >
          全球一手核对
        </text>
        <rect
          x="248"
          y="78"
          width="94"
          height="22"
          rx="11"
          fill="#ffffff"
          fillOpacity="0.1"
        />
        <text
          x="295"
          y="92"
          textAnchor="middle"
          fill="#c6e9fc"
          fontSize="9.5"
          fontWeight="700"
        >
          四大风向精选
        </text>
      </svg>
    </div>
  )
}

export function LabMiniChart({
  kind,
}: {
  kind: 'phone-cost' | 'powerbank-safety' | 'ucl-points'
}) {
  if (kind === 'phone-cost') {
    return (
      <div className="lab-spot-visual" aria-hidden="true">
        <svg viewBox="0 0 240 88" className="lab-spot-svg" aria-hidden="true">
          <rect x="0" y="0" width="240" height="88" rx="10" fill="#eef6fb" />
          <line
            x1="20"
            y1="68"
            x2="220"
            y2="68"
            stroke="#bfd5e2"
            strokeWidth="1.2"
          />
          <rect x="36" y="48" width="28" height="20" rx="4" fill="#9bc2d6" />
          <rect x="82" y="38" width="28" height="30" rx="4" fill="#5e9ab8" />
          <rect x="128" y="24" width="28" height="44" rx="4" fill="#236687" />
          <rect x="174" y="12" width="28" height="56" rx="4" fill="#c84b1d" />
          <text x="50" y="81" textAnchor="middle" fill="#50636e" fontSize="9">
            1.0x
          </text>
          <text x="96" y="81" textAnchor="middle" fill="#50636e" fontSize="9">
            2.0x
          </text>
          <text x="142" y="81" textAnchor="middle" fill="#50636e" fontSize="9">
            3.0x
          </text>
          <text
            x="188"
            y="81"
            textAnchor="middle"
            fill="#ad4119"
            fontSize="9"
            fontWeight="700"
          >
            4.0x
          </text>
          <text x="24" y="20" fill="#13384d" fontSize="9.5" fontWeight="700">
            内存成本涨幅
          </text>
        </svg>
      </div>
    )
  }

  if (kind === 'powerbank-safety') {
    return (
      <div className="lab-spot-visual" aria-hidden="true">
        <svg viewBox="0 0 240 88" className="lab-spot-svg" aria-hidden="true">
          <rect x="0" y="0" width="240" height="88" rx="10" fill="#eef7f3" />
          <path
            d="M 54 72 A 66 66 0 0 1 186 72"
            fill="none"
            stroke="#d4e6df"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 54 72 A 66 66 0 0 1 138 10"
            fill="none"
            stroke="#1c7c54"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 146 13 A 66 66 0 0 1 186 72"
            fill="none"
            stroke="#c84b1d"
            strokeWidth="12"
            strokeLinecap="round"
            strokeOpacity="0.78"
          />
          <text
            x="120"
            y="56"
            textAnchor="middle"
            fill="#13384d"
            fontSize="14"
            fontWeight="800"
          >
            74 Wh
          </text>
          <text
            x="120"
            y="72"
            textAnchor="middle"
            fill="#1c7c54"
            fontSize="9.5"
            fontWeight="700"
          >
            ≤ 100 Wh 合规直带
          </text>
        </svg>
      </div>
    )
  }

  return (
    <div className="lab-spot-visual" aria-hidden="true">
      <svg viewBox="0 0 240 88" className="lab-spot-svg" aria-hidden="true">
        <rect x="0" y="0" width="240" height="88" rx="10" fill="#f2f5fb" />
        <text x="18" y="24" fill="#13384d" fontSize="9.5" fontWeight="700">
          欧冠积分推演线
        </text>
        <rect x="18" y="38" width="204" height="14" rx="7" fill="#d8e3f0" />
        <rect x="18" y="38" width="136" height="14" rx="7" fill="#1c5d80" />
        <line
          x1="186"
          y1="32"
          x2="186"
          y2="58"
          stroke="#c84b1d"
          strokeWidth="2.5"
        />
        <text x="18" y="72" fill="#50636e" fontSize="9">
          当前 8 分
        </text>
        <text
          x="130"
          y="72"
          textAnchor="middle"
          fill="#13384d"
          fontSize="9"
          fontWeight="700"
        >
          预测 12–14 分
        </text>
        <text
          x="222"
          y="72"
          textAnchor="end"
          fill="#ad4119"
          fontSize="9"
          fontWeight="700"
        >
          16分线
        </text>
      </svg>
    </div>
  )
}

export function domainAccentIcon(domain: TopicDomain) {
  switch (domain) {
    case '科技·产品风向':
      return '🔧'
    case 'AI·学术一手':
      return '🤖'
    case '官方·财经数据':
      return '📊'
    case '趋势·深挖工具':
      return '📈'
    case '趣味通识':
      return '🌱'
  }
}
