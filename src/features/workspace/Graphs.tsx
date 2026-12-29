"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
} from "recharts";
import type { Plot, Slice } from "./analytics";
import type { ReactNode } from "react";
const colors = ["#0956a3", "#ff942e", "#fa3843"];
const pale = "#84acd0";
export default function Graphs({
  plot,
  slices,
  title,
  status,
  keys,
  filter,
}: {
  plot: Plot[];
  slices: Slice[];
  title: string;
  status: string;
  keys: [string, string];
  filter: ReactNode;
}) {
  const total = slices.reduce((n, x) => n + x.value, 0);
  const pieces = slices.map((row, i) => ({ ...row, fill: colors[i] }));
  return (
    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-[14px] border border-stroke bg-white p-4 xl:min-h-[283px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>{title}</h2>
          {filter}
        </div>
        <div className="my-3 flex justify-end gap-4 text-caption [&_span]:flex [&_span]:items-center [&_span]:gap-2 [&_i]:size-2.5">
          {keys.map((name, i) => (
            <span key={name}>
              <i className={i ? "bg-primary/50" : "bg-primary"} />
              {name}
            </span>
          ))}
        </div>
        <div className="max-w-full overflow-x-auto">
          <div
            className={
              "grid h-48 grid-cols-1 grid-rows-1 place-items-center text-xs xl:h-[192px]" +
              (plot.length > 12
                ? " min-w-[1600px]"
                : plot.length > 6
                  ? " min-w-[900px]"
                  : plot.length > 4
                    ? " min-w-[515px]"
                    : " min-w-0")
            }
          >
            {plot.length ? (
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <BarChart
                  data={plot}
                  margin={{ top: 6, right: 6, bottom: 4, left: 0 }}
                  barGap="6%"
                  barCategoryGap="19%"
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="var(--color-stroke)"
                    strokeDasharray="3 4"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={10}
                    tick={{ fontSize: 11 }}
                    interval={0}
                    tickFormatter={(v) =>
                      String(v).length > 11
                        ? String(v).slice(0, 10) + "…"
                        : String(v)
                    }
                  />
                  <YAxis
                    width={44}
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(n) =>
                      Intl.NumberFormat("en", { notation: "compact" }).format(n)
                    }
                  />
                  <Tooltip labelFormatter={(label,points)=>String(label)+" "+(points[0]?.payload?.range??"")} cursor={{ fill: "var(--color-primary-soft)" }} />
                  {(["incoming", "outgoing"] as const).map((key, i) => (
                    <Bar
                      key={key}
                      dataKey={key}
                      name={keys[i]}
                      fill={i ? pale : colors[0]}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={46}
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <span>No movement data available</span>
            )}
          </div>
        </div>
        <ul className="sr-only">
          {plot.map((x, i) => (
            <li key={i}>
              {x.label} · {keys[0]} {x.incoming} · {keys[1]} {x.outgoing}
            </li>
          ))}
        </ul>
      </section>
      <section className="min-w-0 rounded-[14px] border border-stroke bg-white p-4 xl:min-h-[283px]">
        <h2>{status}</h2>
        <div className="mt-3 grid items-center gap-4 sm:grid-cols-[minmax(0,45%)_minmax(0,1fr)] max-xl:mx-auto max-xl:max-w-xl">
          <div className="grid h-48 min-w-0 grid-cols-1 grid-rows-1 place-items-center xl:h-[216px]">
            {total ? (
              <ResponsiveContainer width="100%" height="100%" debounce={50}>
                <PieChart>
                  <Pie
                    data={pieces}
                    nameKey="label"
                    dataKey="value"
                    innerRadius="59%"
                    outerRadius="98%"
                    startAngle={36}
                    endAngle={396}
                    stroke="none"
                    isAnimationActive={false}
                  />
                  <Tooltip allowEscapeViewBox={{ x: true, y: true }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid aspect-square w-full max-w-[216px] place-items-center rounded-full border-[30px] border-stroke text-center text-secondary"><span className="text-xs">{slices.length ? "No stock" : "No data"}</span></div>
            )}
          </div>
          <div className="[&>div]:grid [&>div]:grid-cols-[auto_1fr_auto_auto] [&>div]:items-center [&>div]:gap-2 [&>div]:border-b [&>div]:border-stroke [&>div]:py-3 [&_i]:size-3 [&_small]:min-w-0 [&_small]:whitespace-nowrap [&_small]:text-right">
            {pieces.map((x, i) => (
              <div key={x.label}>
                <i
                  className={["bg-primary", "bg-orange-400", "bg-red-500"][i]}
                />
                {x.label}
                <b>{x.value.toLocaleString("en-IN")}</b>
                <small>
                  {total ? ((100 * x.value) / total).toFixed(1) + "%" : "—"}
                </small>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
