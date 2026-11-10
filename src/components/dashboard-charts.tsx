"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { DistributionPoint, TrendPoint } from "@/lib/dashboard";

const tooltipStyle = {
  background: "#111318",
  border: "1px solid rgba(255,255,255,.09)",
  borderRadius: 10,
  color: "#e4e4e7",
  fontSize: 12,
};

export function SubmissionTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Submissions and unique matches over time">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: -22, right: 6, top: 8 }}>
          <defs>
            <linearGradient id="submissions" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.32} />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,.055)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#71717a", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis tick={{ fill: "#71717a", fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "rgba(34,211,238,.2)" }} />
          <Area
            type="monotone"
            dataKey="submissions"
            stroke="#22d3ee"
            strokeWidth={2}
            fill="url(#submissions)"
            name="Submissions"
          />
          <Area
            type="monotone"
            dataKey="uniqueMatches"
            stroke="#a78bfa"
            strokeWidth={1.5}
            fill="transparent"
            name="Unique matches"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryChart({ data }: { data: DistributionPoint[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Evidence by incident category">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 2, right: 8 }}>
          <CartesianGrid stroke="rgba(255,255,255,.05)" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: "#71717a", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={88}
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(255,255,255,.03)" }} />
          <Bar dataKey="value" name="Submissions" fill="#22d3ee" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RegionChart({ data }: { data: DistributionPoint[] }) {
  const colors = ["#22d3ee", "#a78bfa", "#34d399", "#71717a"];
  return (
    <div className="h-64 w-full" role="img" aria-label="Regional distribution">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={58}
            outerRadius={86}
            paddingAngle={3}
            stroke="transparent"
          >
            {data.map((entry, index) => (
              <Cell key={entry.name} fill={colors[index]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
        </PieChart>
      </ResponsiveContainer>
      <div className="-mt-8 flex flex-wrap justify-center gap-4">
        {data.map((region, index) => (
          <span key={region.name} className="flex items-center gap-1.5 text-xs text-zinc-500">
            <span className="size-2 rounded-full" style={{ backgroundColor: colors[index] }} />
            {region.name} {region.value}
          </span>
        ))}
      </div>
    </div>
  );
}

