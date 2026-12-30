export default function Workspace() {
  return (
    <svg
      className="mt-auto block h-auto w-full"
      viewBox="0 0 1000 630"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="glow">
          <stop stopColor="#00edff" />
          <stop offset="1" stopColor="#0985ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sales" x2="0" y2="1">
          <stop stopColor="#91baff" />
          <stop offset="1" stopColor="#eef5ff" />
        </linearGradient>
        <linearGradient id="desk" x2="0" y2="1">
          <stop stopColor="#419efa" />
          <stop offset=".12" stopColor="#2168dd" />
          <stop offset=".96" stopColor="#003392" />
          <stop offset="1" stopColor="#040e2a" />
        </linearGradient>
        <linearGradient id="metal">
          <stop stopColor="#020519" />
          <stop offset=".65" stopColor="#142955" />
          <stop offset="1" stopColor="#030b29" />
        </linearGradient>
        <linearGradient id="leaf" x2="1" y2="1">
          <stop stopColor="#020617" />
          <stop offset=".6" stopColor="#041032" />
          <stop offset=".62" stopColor="#082862" />
          <stop offset="1" stopColor="#030b25" />
        </linearGradient>
        <radialGradient id="shade">
          <stop stopColor="#000419" />
          <stop offset="1" stopColor="#020923" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mouse" cx=".6" cy="0" r=".85">
          <stop stopColor="#526fac" />
          <stop offset=".65" stopColor="#0c1e40" />
          <stop offset="1" stopColor="#020419" />
        </radialGradient>
      </defs>
      <ellipse cx="510" cy="499" rx="680" ry="395" fill="url(#glow)" />
      <path fill="#02061a" d="M0 480H1000V630H0Z" />
      <path fill="url(#desk)" d="M0 480H1000V544H0Z" />
      <ellipse cx="500" cy="491" rx="275" ry="22" fill="url(#shade)" />
      <path fill="url(#metal)" d="M472 396H566L579 484H458Z" />
      <path fill="#061331" d="M403 493L448 481H591L633 493V498H403Z" />
      <path fill="#183361" d="M403 493L448 481H591L633 493Z" />
      <rect
        x="214"
        y="41"
        width="610"
        height="377"
        rx="6"
        stroke="#203464"
        strokeWidth="2"
        fill="#050816"
      />
      <g transform="translate(225 52)">
        <rect width="588" height="347" rx="5" fill="#eef5ff" />
        <g transform="translate(230 96)">
          <rect width="128" height="128" rx="29" fill="#0956a3" />
          <path
            d="M0 32H60V0 M26 128V48H102V128 M48 128V80H128"
            fill="none"
            stroke="white"
            strokeWidth="4"
          />
        </g>
        <text
          x="294"
          y="278"
          textAnchor="middle"
          fontSize="36"
          fontWeight="600"
          fill="#0956a3"
        >
          IMS
        </text>
      </g>
      <circle cx="519" cy="412" r="1.7" fill="#75beff" />
      <g stroke="#030b22" strokeWidth="5" fill="none">
        <path d="M44 404Q37 268 -19 187M47 397Q57 263 155 205M29 396Q21 327 -24 290M57 407Q81 267 173 267" />
      </g>
      <g fill="url(#leaf)">
        <path d="M35 280Q32 162 -61 155Q-25 218 35 280M63 290Q81 188 173 195Q111 215 63 290M84 321Q125 192 196 275Q144 252 84 321M29 365Q-8 271 -78 269Q-5 255 29 365M79 267Q10 226 -33 243Q15 189 79 267" />
      </g>
      <ellipse cx="44" cy="511" rx="142" ry="13" fill="url(#shade)" />
      <path fill="url(#metal)" d="M-31 377H91L82 505Q49 514 -12 505Z" />
      <ellipse cx="31" cy="377" rx="60" ry="5" fill="#020617" />
      <path fill="#060f2e" d="M127 484L237 477L271 485V492L137 495Z" />
      <path fill="#3053a4" d="M127 484L237 477L271 485L137 490Z" />
      <ellipse cx="485" cy="519" rx="228" ry="14" fill="url(#shade)" />
      <path fill="#020717" d="M343 495H628L651 514V521H319V514Z" />
      {Array.from({ length: 5 }, (_, i) => (
        <path
          key={i}
          d={`M${345 - i * 4} ${496 + i * 4}h${280 + i * 8}`}
          stroke="#345590"
          strokeWidth="2.6"
          strokeDasharray="12 3"
        />
      ))}
      <ellipse cx="748" cy="520" rx="78" ry="10" fill="url(#shade)" />
      <path
        d="M699 509C705 486 778 484 788 509Q788 523 744 522T699 509"
        fill="url(#mouse)"
      />
    </svg>
  );
}
