import React from 'react';

interface CountryFlagProps {
  code: string;
  size?: 'sm' | 'md' | 'lg';
  title?: string;
}

/**
 * 零外部依赖的跨平台矢量国旗微章（彻底解决 Windows Chromium 不渲染 Unicode 国旗 Emoji 的问题）
 */
export const CountryFlag: React.FC<CountryFlagProps> = ({ code, size = 'sm', title }) => {
  const c = (code || '').trim().toUpperCase();
  const dims =
    size === 'lg' ? { w: 68, h: 46 } : size === 'md' ? { w: 22, h: 15 } : { w: 18, h: 12 };

  const renderFlag = () => {
    switch (c) {
      case 'CN':
      case 'TW':
        return (
          <>
            <rect width="30" height="20" fill="#de2910" />
            <polygon points="5.5,2.6 6.4,5.3 9.2,5.3 6.9,7 7.8,9.7 5.5,8 3.2,9.7 4.1,7 1.8,5.3 4.6,5.3" fill="#ffde00" />
            <circle cx="11.2" cy="3" r="0.85" fill="#ffde00" />
            <circle cx="12.6" cy="4.8" r="0.85" fill="#ffde00" />
            <circle cx="12.6" cy="7.2" r="0.85" fill="#ffde00" />
            <circle cx="11.2" cy="9" r="0.85" fill="#ffde00" />
          </>
        );
      case 'KR':
        return (
          <>
            <rect width="30" height="20" fill="#ffffff" />
            <circle cx="15" cy="10" r="4.6" fill="#cd2e3a" />
            <path d="M10.4,10 A4.6,4.6 0 0,0 19.6,10 A2.3,2.3 0 0,0 15,10 A2.3,2.3 0 0,1 10.4,10 Z" fill="#0047a0" />
            <g stroke="#111" strokeWidth="0.9">
              <line x1="5" y1="5.5" x2="8.2" y2="3.2" />
              <line x1="6" y1="6.8" x2="9.2" y2="4.5" />
              <line x1="21.8" y1="3.2" x2="25" y2="5.5" />
              <line x1="20.8" y1="4.5" x2="24" y2="6.8" />
              <line x1="5" y1="14.5" x2="8.2" y2="16.8" />
              <line x1="6" y1="13.2" x2="9.2" y2="15.5" />
              <line x1="21.8" y1="16.8" x2="25" y2="14.5" />
              <line x1="20.8" y1="15.5" x2="24" y2="13.2" />
            </g>
          </>
        );
      case 'UA':
        return (
          <>
            <rect width="30" height="10" fill="#0057b7" />
            <rect y="10" width="30" height="10" fill="#ffd700" />
          </>
        );
      case 'FR':
        return (
          <>
            <rect width="10" height="20" fill="#002395" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ed2939" />
          </>
        );
      case 'RU':
        return (
          <>
            <rect width="30" height="6.7" fill="#ffffff" />
            <rect y="6.7" width="30" height="6.7" fill="#0039a6" />
            <rect y="13.3" width="30" height="6.7" fill="#d52b1e" />
          </>
        );
      case 'DK':
        return (
          <>
            <rect width="30" height="20" fill="#c60c30" />
            <rect x="9" width="3.4" height="20" fill="#ffffff" />
            <rect y="8.3" width="30" height="3.4" fill="#ffffff" />
          </>
        );
      case 'SE':
        return (
          <>
            <rect width="30" height="20" fill="#006aa7" />
            <rect x="9" width="3.6" height="20" fill="#fecc00" />
            <rect y="8.2" width="30" height="3.6" fill="#fecc00" />
          </>
        );
      case 'FI':
        return (
          <>
            <rect width="30" height="20" fill="#ffffff" />
            <rect x="8.5" width="4.2" height="20" fill="#003580" />
            <rect y="7.9" width="30" height="4.2" fill="#003580" />
          </>
        );
      case 'BR':
        return (
          <>
            <rect width="30" height="20" fill="#009c3b" />
            <polygon points="15,2.5 27,10 15,17.5 3,10" fill="#ffdf00" />
            <circle cx="15" cy="10" r="4.1" fill="#002776" />
            <path d="M11.2,9.5 Q15,8.2 18.9,10.5" fill="none" stroke="#ffffff" strokeWidth="0.9" />
          </>
        );
      case 'US':
        return (
          <>
            <rect width="30" height="20" fill="#b22234" />
            {[2.8, 5.7, 8.6, 11.4, 14.3, 17.1].map((y) => (
              <rect key={y} y={y} width="30" height="1.5" fill="#ffffff" />
            ))}
            <rect width="13.5" height="10.8" fill="#3c3b6e" />
          </>
        );
      case 'JP':
        return (
          <>
            <rect width="30" height="20" fill="#ffffff" />
            <circle cx="15" cy="10" r="5.5" fill="#bc002d" />
          </>
        );
      case 'DE':
        return (
          <>
            <rect width="30" height="6.7" fill="#111111" />
            <rect y="6.7" width="30" height="6.7" fill="#dd0000" />
            <rect y="13.3" width="30" height="6.7" fill="#ffce00" />
          </>
        );
      case 'NL':
        return (
          <>
            <rect width="30" height="6.7" fill="#ae1c28" />
            <rect y="6.7" width="30" height="6.7" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#21468b" />
          </>
        );
      case 'EE':
        return (
          <>
            <rect width="30" height="6.7" fill="#0072ce" />
            <rect y="6.7" width="30" height="6.7" fill="#111111" />
            <rect y="13.3" width="30" height="6.7" fill="#ffffff" />
          </>
        );
      case 'CA':
        return (
          <>
            <rect width="7.5" height="20" fill="#d80621" />
            <rect x="7.5" width="15" height="20" fill="#ffffff" />
            <rect x="22.5" width="7.5" height="20" fill="#d80621" />
            <polygon points="15,4.5 16.5,8.5 19.8,8.2 17.2,10.6 18,14 15,12.2 12,14 12.8,10.6 10.2,8.2 13.5,8.5" fill="#d80621" />
          </>
        );
      case 'AU':
        return (
          <>
            <rect width="30" height="20" fill="#00008b" />
            <rect width="13" height="9" fill="#012169" />
            <path d="M0,0 L13,9 M13,0 L0,9" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M6.5,0 V9 M0,4.5 H13" stroke="#ffffff" strokeWidth="2.4" />
            <path d="M6.5,0 V9 M0,4.5 H13" stroke="#c8102e" strokeWidth="1.2" />
            <circle cx="22" cy="6" r="1.2" fill="#ffffff" />
            <circle cx="25" cy="10" r="1.1" fill="#ffffff" />
            <circle cx="21" cy="14" r="1.3" fill="#ffffff" />
            <circle cx="7" cy="14.5" r="1.8" fill="#ffffff" />
          </>
        );
      case 'BA':
        return (
          <>
            <rect width="30" height="20" fill="#002395" />
            <polygon points="9,0 24,0 24,20" fill="#fecb00" />
            {[2.5, 6.5, 10.5, 14.5, 18].map((y, idx) => (
              <circle key={y} cx={7.5 + idx * 3} cy={y} r="0.9" fill="#ffffff" />
            ))}
          </>
        );
      case 'JO':
        return (
          <>
            <rect width="30" height="6.7" fill="#111111" />
            <rect y="6.7" width="30" height="6.7" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#007a3d" />
            <polygon points="0,0 13,10 0,20" fill="#ce1126" />
            <circle cx="4.5" cy="10" r="1.2" fill="#ffffff" />
          </>
        );
      case 'TH':
        return (
          <>
            <rect width="30" height="3.3" fill="#a51931" />
            <rect y="3.3" width="30" height="3.3" fill="#f4f5f8" />
            <rect y="6.6" width="30" height="6.8" fill="#2d2a4a" />
            <rect y="13.4" width="30" height="3.3" fill="#f4f5f8" />
            <rect y="16.7" width="30" height="3.3" fill="#a51931" />
          </>
        );
      case 'PL':
        return (
          <>
            <rect width="30" height="10" fill="#ffffff" />
            <rect y="10" width="30" height="10" fill="#dc143c" />
          </>
        );
      case 'GB':
        return (
          <>
            <rect width="30" height="20" fill="#012169" />
            <path d="M0,0 L30,20 M30,0 L0,20" stroke="#ffffff" strokeWidth="3.6" />
            <path d="M0,0 L30,20 M30,0 L0,20" stroke="#c8102e" strokeWidth="1.6" />
            <path d="M15,0 V20 M0,10 H30" stroke="#ffffff" strokeWidth="5.4" />
            <path d="M15,0 V20 M0,10 H30" stroke="#c8102e" strokeWidth="3" />
          </>
        );
      case 'NO':
        return (
          <>
            <rect width="30" height="20" fill="#ba0c2f" />
            <rect x="8" width="5" height="20" fill="#ffffff" />
            <rect y="7.5" width="30" height="5" fill="#ffffff" />
            <rect x="9.3" width="2.4" height="20" fill="#00205b" />
            <rect y="8.8" width="30" height="2.4" fill="#00205b" />
          </>
        );
      case 'ES':
        return (
          <>
            <rect width="30" height="5" fill="#aa151b" />
            <rect y="5" width="30" height="10" fill="#f1bf00" />
            <rect y="15" width="30" height="5" fill="#aa151b" />
          </>
        );
      case 'PT':
        return (
          <>
            <rect width="12" height="20" fill="#006600" />
            <rect x="12" width="18" height="20" fill="#ff0000" />
            <circle cx="12" cy="10" r="3.4" fill="#ffdf00" />
          </>
        );
      case 'IT':
        return (
          <>
            <rect width="10" height="20" fill="#009246" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ce2b37" />
          </>
        );
      case 'BE':
        return (
          <>
            <rect width="10" height="20" fill="#111111" />
            <rect x="10" width="10" height="20" fill="#fae042" />
            <rect x="20" width="10" height="20" fill="#ed2939" />
          </>
        );
      case 'TR':
        return (
          <>
            <rect width="30" height="20" fill="#e30a17" />
            <circle cx="12.5" cy="10" r="4.8" fill="#ffffff" />
            <circle cx="13.8" cy="10" r="3.8" fill="#e30a17" />
            <polygon points="18.2,10 20.6,9.2 19.2,11.2 19.2,8.8 20.6,10.8" fill="#ffffff" />
          </>
        );
      case 'CZ':
        return (
          <>
            <rect width="30" height="10" fill="#ffffff" />
            <rect y="10" width="30" height="10" fill="#d7141a" />
            <polygon points="0,0 14,10 0,20" fill="#11457e" />
          </>
        );
      case 'SK':
        return (
          <>
            <rect width="30" height="6.7" fill="#ffffff" />
            <rect y="6.7" width="30" height="6.7" fill="#0b4ea2" />
            <rect y="13.3" width="30" height="6.7" fill="#ee1c25" />
          </>
        );
      case 'RS':
        return (
          <>
            <rect width="30" height="6.7" fill="#c6363c" />
            <rect y="6.7" width="30" height="6.7" fill="#0c4076" />
            <rect y="13.3" width="30" height="6.7" fill="#ffffff" />
          </>
        );
      case 'BG':
        return (
          <>
            <rect width="30" height="6.7" fill="#ffffff" />
            <rect y="6.7" width="30" height="6.7" fill="#00966e" />
            <rect y="13.3" width="30" height="6.7" fill="#d62612" />
          </>
        );
      case 'RO':
        return (
          <>
            <rect width="10" height="20" fill="#002b7f" />
            <rect x="10" width="10" height="20" fill="#fcd116" />
            <rect x="20" width="10" height="20" fill="#ce1126" />
          </>
        );
      case 'HU':
        return (
          <>
            <rect width="30" height="6.7" fill="#cd2a3e" />
            <rect y="6.7" width="30" height="6.7" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#436f4d" />
          </>
        );
      case 'LT':
        return (
          <>
            <rect width="30" height="6.7" fill="#fdb913" />
            <rect y="6.7" width="30" height="6.7" fill="#006a44" />
            <rect y="13.3" width="30" height="6.7" fill="#c1272d" />
          </>
        );
      case 'LV':
        return (
          <>
            <rect width="30" height="20" fill="#9e3039" />
            <rect y="8" width="30" height="4" fill="#ffffff" />
          </>
        );
      case 'BY':
        return (
          <>
            <rect width="30" height="13.3" fill="#c8313e" />
            <rect y="13.3" width="30" height="6.7" fill="#4aa657" />
            <rect width="4.2" height="20" fill="#ffffff" />
          </>
        );
      case 'KZ':
        return (
          <>
            <rect width="30" height="20" fill="#00afca" />
            <circle cx="15" cy="10" r="4" fill="#fec50c" />
          </>
        );
      case 'MN':
        return (
          <>
            <rect width="10" height="20" fill="#da2032" />
            <rect x="10" width="10" height="20" fill="#0066b3" />
            <rect x="20" width="10" height="20" fill="#da2032" />
            <circle cx="5" cy="10" r="2.2" fill="#ffd900" />
          </>
        );
      case 'IL':
        return (
          <>
            <rect width="30" height="20" fill="#ffffff" />
            <rect y="2.2" width="30" height="2.4" fill="#0038b8" />
            <rect y="15.4" width="30" height="2.4" fill="#0038b8" />
            <polygon points="15,6.4 18.2,12 11.8,12" fill="none" stroke="#0038b8" strokeWidth="1" />
            <polygon points="15,13.6 18.2,8 11.8,8" fill="none" stroke="#0038b8" strokeWidth="1" />
          </>
        );
      case 'VN':
        return (
          <>
            <rect width="30" height="20" fill="#da251d" />
            <polygon points="15,4.2 16.5,8.7 21.2,8.7 17.4,11.4 18.9,15.8 15,13.1 11.1,15.8 12.6,11.4 8.8,8.7 13.5,8.7" fill="#ffff00" />
          </>
        );
      case 'PH':
        return (
          <>
            <rect width="30" height="10" fill="#0038a8" />
            <rect y="10" width="30" height="10" fill="#ce1126" />
            <polygon points="0,0 13,10 0,20" fill="#ffffff" />
            <circle cx="4.8" cy="10" r="2.1" fill="#fcd116" />
          </>
        );
      case 'ID':
        return (
          <>
            <rect width="30" height="10" fill="#ce1126" />
            <rect y="10" width="30" height="10" fill="#ffffff" />
          </>
        );
      case 'SG':
        return (
          <>
            <rect width="30" height="10" fill="#ef3340" />
            <rect y="10" width="30" height="10" fill="#ffffff" />
            <circle cx="6.5" cy="5" r="2.8" fill="#ffffff" />
            <circle cx="7.6" cy="5" r="2.3" fill="#ef3340" />
          </>
        );
      case 'MY':
        return (
          <>
            <rect width="30" height="20" fill="#cc0001" />
            {[2.8, 5.7, 8.6, 11.4, 14.3, 17.1].map((y) => (
              <rect key={y} y={y} width="30" height="1.4" fill="#ffffff" />
            ))}
            <rect width="14" height="10.8" fill="#010066" />
            <circle cx="6.2" cy="5.4" r="2.7" fill="#ffcc00" />
            <circle cx="7.2" cy="5.4" r="2.1" fill="#010066" />
          </>
        );
      case 'AR':
        return (
          <>
            <rect width="30" height="6.7" fill="#74acdf" />
            <rect y="6.7" width="30" height="6.7" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#74acdf" />
            <circle cx="15" cy="10" r="2" fill="#f6b40e" />
          </>
        );
      case 'CL':
        return (
          <>
            <rect width="30" height="10" fill="#ffffff" />
            <rect y="10" width="30" height="10" fill="#d52b1e" />
            <rect width="10" height="10" fill="#0039a6" />
            <circle cx="5" cy="5" r="1.8" fill="#ffffff" />
          </>
        );
      case 'PE':
        return (
          <>
            <rect width="10" height="20" fill="#d91023" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#d91023" />
          </>
        );
      case 'MX':
        return (
          <>
            <rect width="10" height="20" fill="#006847" />
            <rect x="10" width="10" height="20" fill="#ffffff" />
            <rect x="20" width="10" height="20" fill="#ce1126" />
            <circle cx="15" cy="10" r="2" fill="#7c5024" />
          </>
        );
      case 'CH':
        return (
          <>
            <rect width="30" height="20" fill="#ff0000" />
            <rect x="13" y="4.5" width="4" height="11" fill="#ffffff" />
            <rect x="9.5" y="8" width="11" height="4" fill="#ffffff" />
          </>
        );
      case 'AT':
        return (
          <>
            <rect width="30" height="6.7" fill="#ed2939" />
            <rect y="6.7" width="30" height="6.7" fill="#ffffff" />
            <rect y="13.3" width="30" height="6.7" fill="#ed2939" />
          </>
        );
      case 'HK':
        return (
          <>
            <rect width="30" height="20" fill="#de2910" />
            <circle cx="15" cy="10" r="3.6" fill="#ffffff" />
          </>
        );
      case 'MO':
        return (
          <>
            <rect width="30" height="20" fill="#00785e" />
            <circle cx="15" cy="11" r="3.4" fill="#ffffff" />
          </>
        );
      default:
        return (
          <>
            <rect width="30" height="20" fill="#1f2937" />
            <text x="15" y="13.5" textAnchor="middle" fontSize="9" fontWeight="700" fill="#f5c84c">
              {c || 'GL'}
            </text>
          </>
        );
    }
  };

  return (
    <svg
      className={`ec-svg-flag size-${size}`}
      width={dims.w}
      height={dims.h}
      viewBox="0 0 30 20"
      role="img"
      aria-label={title || c}
    >
      <title>{title || c}</title>
      {renderFlag()}
    </svg>
  );
};
