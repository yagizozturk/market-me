"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatValue } from "@/lib/format";
import type { MetricType } from "@/lib/metrics/catalog";
import { cn } from "@/lib/utils";

export interface Point {
  label: string;
  note?: string | null;
  [key: string]: string | number | null | undefined;
}

/** Tooltip label that also shows the day's note, if any. */
function noteLabel(label: unknown, payload: readonly { payload?: Point }[] | undefined) {
  const note = payload?.[0]?.payload?.note;
  return (
    <div className="grid max-w-64 gap-1">
      <span>{String(label)}</span>
      {note && <span className="font-normal whitespace-normal text-muted-foreground">📝 {note}</span>}
    </div>
  );
}

function NoteLines({ data }: { data: Point[] }) {
  return (
    <>
      {data
        .filter((d) => d.note)
        .map((d) => (
          <ReferenceLine
            key={d.label}
            x={d.label}
            stroke="var(--muted-foreground)"
            strokeDasharray="3 3"
            strokeOpacity={0.6}
            label={{ value: "📝", position: "top", fontSize: 11 }}
          />
        ))}
    </>
  );
}

// ------------------------------------------------------------------ sparkline

export function Sparkline({ data, className }: { data: (number | null)[]; className?: string }) {
  const points = data.map((v, i) => ({ i, v }));
  if (data.filter((v) => v !== null).length < 2) {
    return <div className={cn("h-10", className)} />;
  }
  return (
    <ChartContainer config={{ v: { label: "Value", color: "var(--chart-1)" } }} className={cn("aspect-auto h-10 w-full", className)}>
      <LineChart data={points} margin={{ top: 4, bottom: 4, left: 2, right: 2 }}>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Line dataKey="v" type="monotone" stroke="var(--color-v)" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
      </LineChart>
    </ChartContainer>
  );
}

// ------------------------------------------------------------------ focus metric trend

export function FocusTrendChart({ data, type }: { data: Point[]; type: MetricType }) {
  const config = { value: { label: "Weekly value", color: "var(--chart-1)" } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-32 w-full">
      <AreaChart data={data} margin={{ top: 8, left: 0, right: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="focusFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} minTickGap={24} />
        <YAxis hide domain={["auto", "auto"]} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="line"
              formatter={(v) => (
                <span className="font-mono font-medium tabular-nums">{formatValue(Number(v), type)}</span>
              )}
            />
          }
        />
        <Area
          dataKey="value"
          type="monotone"
          stroke="var(--color-value)"
          strokeWidth={2}
          fill="url(#focusFill)"
          connectNulls
          dot={{ r: 0 }}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ChartContainer>
  );
}

// ------------------------------------------------------------------ funnel

export function FunnelChart({ steps }: { steps: { name: string; value: number; rate: string | null }[] }) {
  const config = { value: { label: "Users (7 days)", color: "var(--chart-1)" } } satisfies ChartConfig;
  const data = steps.map((s) => ({ ...s, display: `${s.value.toLocaleString()}${s.rate ? ` · ${s.rate}` : ""}` }));
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full">
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 96, top: 4, bottom: 4 }} barCategoryGap={10}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={120} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
        <Bar dataKey="value" radius={4} fill="var(--color-value)">
          {data.map((_, i) => (
            <Cell key={i} fillOpacity={1 - i * 0.18} />
          ))}
          <LabelList dataKey="display" position="right" className="fill-foreground" fontSize={12} />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

// ------------------------------------------------------------------ new vs returning

export function NewReturningChart({ data }: { data: Point[] }) {
  const config = {
    newUsers: { label: "New users", color: "var(--chart-1)" },
    returningUsers: { label: "Returning users", color: "var(--chart-2)" },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      <AreaChart data={data} margin={{ top: 20, left: -12, right: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} width={40} />
        <ChartTooltip content={<ChartTooltipContent indicator="dot" labelFormatter={noteLabel} />} />
        <NoteLines data={data} />
        <Area dataKey="returningUsers" stackId="a" type="monotone" stroke="var(--color-returningUsers)" strokeWidth={2} fill="var(--color-returningUsers)" fillOpacity={0.25} />
        <Area dataKey="newUsers" stackId="a" type="monotone" stroke="var(--color-newUsers)" strokeWidth={2} fill="var(--color-newUsers)" fillOpacity={0.25} />
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  );
}

// ------------------------------------------------------------------ channels

export function ChannelChart({ data, channels }: { data: Point[]; channels: { key: string; label: string; color: string }[] }) {
  const config = Object.fromEntries(channels.map((c) => [c.key, { label: c.label, color: c.color }])) satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-80 w-full">
      <BarChart data={data} margin={{ top: 20, left: -12, right: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
        <YAxis tickLine={false} axisLine={false} width={40} />
        <ChartTooltip content={<ChartTooltipContent indicator="dot" labelFormatter={noteLabel} />} />
        <NoteLines data={data} />
        {channels.map((c, i) => (
          <Bar
            key={c.key}
            dataKey={c.key}
            stackId="a"
            fill={`var(--color-${c.key})`}
            stroke="var(--card)"
            strokeWidth={1}
            radius={i === channels.length - 1 ? [4, 4, 0, 0] : 0}
          />
        ))}
        <ChartLegend content={<ChartLegendContent className="flex-wrap" />} />
      </BarChart>
    </ChartContainer>
  );
}

// ------------------------------------------------------------------ simple weekly line

export function WeeklyLineChart({ data, label, type }: { data: Point[]; label: string; type: MetricType }) {
  const config = { value: { label, color: "var(--chart-1)" } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-48 w-full">
      <LineChart data={data} margin={{ top: 8, left: -8, right: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v) => formatValue(Number(v), type)} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              indicator="line"
              formatter={(v) => <span className="font-mono font-medium tabular-nums">{formatValue(Number(v), type)}</span>}
            />
          }
        />
        <Line dataKey="value" type="monotone" stroke="var(--color-value)" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls />
      </LineChart>
    </ChartContainer>
  );
}

// ------------------------------------------------------------------ Semrush position distribution

export function PositionDistributionChart({ data }: { data: Point[] }) {
  // Ordinal one-hue ramp: darker = better position.
  const config = {
    top3: { label: "Top 3", theme: { light: "#1757ac", dark: "#84b9f3" } },
    top4to10: { label: "4–10", theme: { light: "#338ced", dark: "#338ced" } },
    top11to20: { label: "11–20 (striking distance)", theme: { light: "#84b9f3", dark: "#1757ac" } },
  } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ top: 8, left: -12, right: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={40} />
        <ChartTooltip content={<ChartTooltipContent indicator="dot" />} />
        <Bar dataKey="top3" stackId="a" fill="var(--color-top3)" stroke="var(--card)" strokeWidth={1} />
        <Bar dataKey="top4to10" stackId="a" fill="var(--color-top4to10)" stroke="var(--card)" strokeWidth={1} />
        <Bar dataKey="top11to20" stackId="a" fill="var(--color-top11to20)" stroke="var(--card)" strokeWidth={1} radius={[4, 4, 0, 0]} />
        <ChartLegend content={<ChartLegendContent />} />
      </BarChart>
    </ChartContainer>
  );
}
