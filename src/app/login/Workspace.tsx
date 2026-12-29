import {
  Boxes,
  LayoutDashboard,
  Building2,
  Users,
  ChartNoAxesCombined,
  Settings,
  Package,
  ShoppingBag,
  Layers,
  Search,
  Sun,
} from "lucide-react";
import s from "./login.module.css";

// Decorative sample data only. The public login never reads inventory records.
const menu = [
  ["Dashboard", LayoutDashboard],
  ["Branches", Building2],
  ["People", Users],
  ["Inventory", Package],
  ["Analytics", ChartNoAxesCombined],
  ["Settings", Settings],
] as const;
const metrics = [
  ["Total users", "2,543", Users],
  ["Stock items", "9,428", Package],
  ["Branches", "20", Building2],
  ["Total sales", "2.8M", ShoppingBag],
] as const;
const stock = [
  ["Electronics", 35, "#165dea"],
  ["Furniture", 25, "#00b9b2"],
  ["Accessories", 20, "#fd8b38"],
  ["Materials", 12, "#835dec"],
  ["Other", 8, "#94c95d"],
] as const;

function Dashboard() {
  return (
    <g
      transform="translate(225 52)"
      fill="#152644"
      fontSize="8"
      fontWeight="550"
    >
      <rect width="588" height="354" rx="3" fill="#eff4fb" />
      <path d="M0 0H588V32H103V354H0Z" fill="#fff" />
      <Boxes x={10} y={8} size={15} color="#1659dd" />
      <text x="30" y="20" fontWeight="800" fontSize="10">
        AthraTech
      </text>
      <Search x={119} y={11} size={10} />
      <text x="135" y="19" fill="#71809a">
        Search
      </text>
      <Sun x={472} y={10} size={12} />
      <circle cx="507" cy="16" r="10" fill="#163880" />
      <text x="501" y="19" fill="white">
        AK
      </text>
      <text x="523" y="15">
        Aarav Kumar
      </text>
      <text x="523" y="24" fontSize="6" fill="#6b7c97">
        Super Admin
      </text>
      {menu.map(([label, Icon], i) => (
        <g
          key={label}
          transform={`translate(7 ${42 + i * 27})`}
          color={i ? "#586783" : "#1253cc"}
        >
          {!i && <rect width="89" height="23" rx="5" fill="#e7f0ff" />}
          <Icon x={7} y={6} size={11} />
          <text x="24" y="14" fill="currentColor">
            {label}
          </text>
        </g>
      ))}
      {metrics.map(([label, value, Icon], i) => (
        <g key={label} transform={`translate(${113 + i * 117} 41)`}>
          <rect width="110" height="62" fill="white" rx="6" />
          <rect x="8" y="6" width="18" height="18" rx="5" fill="#eaf2ff" />
          <Icon x={11} y={9} size={12} color="#155ae0" />
          <text x="9" y="35" fill="#6d7a90">
            {label}
          </text>
          <text x="9" y="53" fontSize="14" fontWeight="750">
            {value}
          </text>
          <text x="72" y="52" fill="#0a9977" fontSize="7">
            ↗ +12%
          </text>
        </g>
      ))}
      <rect x="113" y="111" width="225" height="117" rx="6" fill="white" />
      <text x="123" y="127" fontWeight="750" fontSize="9">
        Sales &amp; purchase analytics
      </text>
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M125 ${142 + i * 21}h200`} stroke="#e4ebf6" />
      ))}
      <path
        d="M125 193C143 194 145 178 160 190S184 201 194 176S222 191 236 167S257 138 270 160S309 143 326 142V206H125Z"
        fill="url(#sales)"
      />
      <path
        d="M125 193C143 194 145 178 160 190S184 201 194 176S222 191 236 167S257 138 270 160S309 143 326 142"
        stroke="#2866f6"
        fill="none"
        strokeWidth="2"
      />
      <path
        d="M125 182Q144 179 164 185T193 181T230 189T267 180T299 165T326 157"
        stroke="#fe8255"
        strokeWidth="1.7"
        fill="none"
      />
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((v, i) => (
        <text key={v} x={123 + i * 31} y="218" fontSize="6.5">
          {v}
        </text>
      ))}
      <rect x="345" y="111" width="229" height="117" fill="white" rx="6" />
      <text x="355" y="127" fontWeight="750" fontSize="9">
        Stock distribution
      </text>
      {stock.map(([name, n, color], i) => (
        <g key={name}>
          <circle
            cx="401"
            cy="176"
            r="32"
            transform="rotate(-90 401 176)"
            pathLength="100"
            stroke={color}
            strokeWidth="15"
            fill="none"
            strokeDasharray={`${n - 1} 100`}
            strokeDashoffset={
              -stock.slice(0, i).reduce<number>((sum, item) => sum + item[1], 0)
            }
          />
          <circle cx="461" cy={146 + i * 15} r="3" fill={color} />
          <text x="471" y={149 + i * 15}>
            {name}
          </text>
          <text x="541" y={149 + i * 15}>
            {n}%
          </text>
        </g>
      ))}
      <Layers x={391} y={166} color="#90a0b8" size={20} />
      <rect x="113" y="236" width="461" height="108" fill="white" rx="6" />
      <text x="123" y="252" fontSize="9" fontWeight="750">
        Branch overview
      </text>
      {[
        "Branch",
        "Stock items",
        "Purchased",
        "Sold",
        "Stock in",
        "Stock out",
        "Status",
      ].map((v, i) => (
        <text key={v} x={123 + i * 65} y="269" fill="#627792" fontSize="7">
          {v}
        </text>
      ))}
      {["Mumbai", "Gurugram", "Delhi", "Patna"].map((v, i) => (
        <g key={v} transform={`translate(123 ${286 + i * 16})`}>
          <path d="M0 -11H440" stroke="#edf2fa" />
          <text>{v}</text>
          {[1250, 805, 480, 210, 100].map((n, j) => (
            <text key={n} x={65 * (j + 1)}>
              {n - 21 * i}
            </text>
          ))}
          <text x="390" fill="#07936c">
            Active
          </text>
        </g>
      ))}
    </g>
  );
}

export default function Workspace() {
  return (
    <svg
      className={s.art}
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
      <Dashboard />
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
