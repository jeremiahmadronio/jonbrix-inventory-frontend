import { useState } from 'react';

export default function WelcomeBanner({ name }: { name: string }) {
  const [hour] = useState(() => new Date().getHours());
  const greeting =
    hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1500 260"
      className="block h-auto w-full"
      role="img"
      aria-label={`${greeting}, ${name}`}
    >
      <clipPath id="jonbrix-banner-clip">
        <rect width="1500" height="260" rx="18" />
      </clipPath>
      <g clipPath="url(#jonbrix-banner-clip)">
        <rect width="1500" height="260" className="fill-zinc-950 dark:fill-zinc-900" />
        <rect
          width="1498"
          height="258"
          x="1"
          y="1"
          rx="17"
          fill="none"
          className="stroke-transparent dark:stroke-zinc-700"
          strokeWidth="2"
        />
        <path d="M880 0H1010L900 260H770Z" fill="#fff" opacity=".05" />
        <path d="M1040 0H1340L1230 260H930Z" fill="#fff" />
        <path d="M1360 0H1385L1275 260H1250Z" fill="#fff" opacity=".35" />
        <rect x="1356" y="0" width="24" height="24" fill="#fff" opacity="0.15" />
        <rect x="1356" y="48" width="24" height="24" fill="#fff" opacity="0.15" />
        <rect x="1380" y="24" width="24" height="24" fill="#fff" opacity="0.30" />
        <rect x="1380" y="72" width="24" height="24" fill="#fff" opacity="0.30" />
        <rect x="1404" y="0" width="24" height="24" fill="#fff" opacity="0.45" />
        <rect x="1404" y="48" width="24" height="24" fill="#fff" opacity="0.45" />
        <rect x="1428" y="24" width="24" height="24" fill="#fff" opacity="0.60" />
        <rect x="1428" y="72" width="24" height="24" fill="#fff" opacity="0.60" />
        <rect x="1452" y="0" width="24" height="24" fill="#fff" opacity="0.75" />
        <rect x="1452" y="48" width="24" height="24" fill="#fff" opacity="0.75" />
        <rect x="1476" y="24" width="24" height="24" fill="#fff" opacity="0.90" />
        <rect x="1476" y="72" width="24" height="24" fill="#fff" opacity="0.90" />
        <path
          d="M760 110H920M700 150H890M780 190H900"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
          opacity=".55"
        />
        <circle
          cx="990"
          cy="190"
          r="56"
          fill="#000"
          stroke="#fff"
          strokeWidth="3"
        />
        <circle
          cx="990"
          cy="190"
          r="39"
          fill="none"
          stroke="#fff"
          strokeWidth="6"
        />
        <path
          d="M954 190H1026M972 159L1008 221M1008 159L972 221"
          stroke="#d4d4d8"
          strokeWidth="6"
        />
        <circle cx="990" cy="190" r="11" fill="#fff" />
        <circle
          cx="1225"
          cy="190"
          r="56"
          fill="#000"
          stroke="#fff"
          strokeWidth="3"
        />
        <circle
          cx="1225"
          cy="190"
          r="39"
          fill="none"
          stroke="#fff"
          strokeWidth="6"
        />
        <path
          d="M1189 190H1261M1207 159L1243 221M1243 159L1207 221"
          stroke="#d4d4d8"
          strokeWidth="6"
        />
        <circle cx="1225" cy="190" r="11" fill="#fff" />
        <path
          d="M990 190L1085 180"
          stroke="#18181b"
          strokeWidth="15"
          strokeLinecap="round"
        />
        <path
          d="M1060 140L1170 135L1180 185L1140 212L1075 205Z"
          fill="#27272a"
          stroke="#fff"
          strokeWidth="3"
        />
        <circle
          cx="1115"
          cy="178"
          r="22"
          fill="#000"
          stroke="#d4d4d8"
          strokeWidth="5"
        />
        <path
          d="M1095 205L1040 196L945 158L950 144L1050 172Z"
          fill="#3f3f46"
          stroke="#fff"
          strokeWidth="3"
        />
        <path
          d="M940 98L1045 123Q1080 80 1140 87L1180 72L1245 118L1232 135L1195 130L1160 180L1122 140L1060 147L1012 124Z"
          fill="#09090b"
          stroke="#fff"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M1180 72L1188 48L1215 88Z" fill="#a1a1aa" />
        <path
          d="M975 111L1045 132L1090 118L1168 108"
          fill="none"
          stroke="#fff"
          strokeWidth="5"
        />
        <path
          d="M1225 190L1185 100"
          stroke="#a1a1aa"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path d="M1218 103L1240 118L1222 123Z" fill="#fff" />
        <path
          d="M860 247H1330"
          stroke="#71717a"
          strokeWidth="4"
          strokeDasharray="60 18"
        />
        <g fill="#fff">
          <g transform="translate(1346 165) rotate(35)">
            <path
              d="M-8 -28V55A8 8 0 0 0 8 55V-28A24 24 0 0 0 9 -71V-50H-9V-71A24 24 0 0 0 -8 -28Z"
              stroke="#09090b"
              strokeWidth="3"
            />
          </g>
          <path d="M1388 162L1402 148V136H1424V148L1432 156V238H1388Z" />
          <rect x="1400" y="126" width="26" height="10" fill="#a1a1aa" />
          <rect x="1394" y="178" width="32" height="34" fill="#09090b" />
          <path d="M1410 184Q1422 200 1410 204Q1398 200 1410 184Z" />
          <rect x="1440" y="188" width="50" height="50" rx="4" fill="#d4d4d8" />
          <rect x="1457" y="188" width="16" height="20" fill="#09090b" />
        </g>
        <g
          fontFamily="'Arial Black', Inter, Arial, sans-serif"
          fill="#fff"
          fontStyle="italic"
        >
          <text x="56" y="80" fontSize="26">
            {greeting},
          </text>
          <text
            x="52"
            y="144"
            fontSize="50"
            fontWeight="900"
            textLength={name.length > 17 ? 640 : undefined}
            lengthAdjust="spacingAndGlyphs"
          >
            {name.toUpperCase()}
          </text>
          <path d="M58 164H258L250 174H50Z" />
          <text
            x="56"
            y="212"
            fontSize="20"
            fontFamily="Inter, Arial"
            fill="#d4d4d8"
          >
            Motorcycle repair, parts, and accessories.
          </text>
        </g>
      </g>
    </svg>
  );
}
