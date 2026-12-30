"use client";

import React from "react";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatCompactIDR,
  formatExactIDR,
  formatPercentID,
  type ComputedBranchMetric,
} from "@/lib/owner-overview";

interface OwnerRevenueChartsProps {
  branches: ComputedBranchMetric[];
  totalRevenue: number;
}

interface PieLabelProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  percent?: number;
}

const RADIAN = Math.PI / 180;

function renderInnerPercentLabel({
  cx = 0,
  cy = 0,
  midAngle = 0,
  innerRadius = 0,
  outerRadius = 0,
  percent = 0,
}: PieLabelProps) {
  if (percent < 0.08) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  const labelText =
    percent >= 0.995
      ? "100%"
      : percent >= 0.14
        ? formatPercentID(percent * 100)
        : `${Math.round(percent * 100)}%`;

  return (
    <text
      x={x}
      y={y}
      fill="#FFFFFF"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={10}
      fontWeight={700}
      pointerEvents="none"
    >
      {labelText}
    </text>
  );
}

export function OwnerRevenueCharts({
  branches,
  totalRevenue,
}: OwnerRevenueChartsProps) {
  const activePositiveCount = branches.filter((b) => b.revenue > 0).length;
  const hasRevenue = totalRevenue > 0 && activePositiveCount > 0;

  const pieData = hasRevenue
    ? branches.map((b) => ({
        name: b.branchName,
        value: b.revenue,
        contributionPct: b.contributionPct,
        color: b.color,
      }))
    : [{ name: "Belum ada pendapatan", value: 1, contributionPct: 0, color: "#E2E8F0" }];

  const barData = [...branches]
    .sort((a, b) => b.revenue - a.revenue)
    .map((b) => ({
      name: b.branchName,
      revenue: b.revenue,
      label: formatCompactIDR(b.revenue),
      color: b.color,
    }));

  const maxRevenue = Math.max(...barData.map((d) => d.revenue), 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
      {/* Kartu Kiri: Proporsi Pendapatan per Cabang (Donut Chart) */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col min-w-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Proporsi Pendapatan per Cabang
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Distribusi kontribusi omzet antar cabang
          </p>
        </div>

        <div className="flex-1 flex flex-col sm:flex-row items-center gap-5 sm:gap-6 mt-4">
          {/* Donut Chart */}
          <div className="relative w-[172px] h-[172px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={38}
                  outerRadius={82}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={activePositiveCount > 1 ? 2 : 0}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  labelLine={false}
                  label={hasRevenue ? renderInnerPercentLabel : undefined}
                  isAnimationActive={false}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                {hasRevenue ? (
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => {
                      const num = Number(value ?? 0);
                      const pct =
                        totalRevenue > 0
                          ? ` (${formatPercentID((num / totalRevenue) * 100)})`
                          : "";
                      return [`${formatExactIDR(num)}${pct}`, String(name ?? "")];
                    }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                      fontSize: "12px",
                      color: "#0F172A",
                    }}
                  />
                ) : null}
              </PieChart>
            </ResponsiveContainer>
            {!hasRevenue ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="text-sm font-semibold text-slate-400 tabular-nums">
                  0%
                </span>
              </div>
            ) : null}
          </div>

          {/* Legenda Nominal */}
          <div className="flex-1 w-full min-w-0">
            <ul className="space-y-3">
              {branches.map((branch) => (
                <li
                  key={branch.branchId}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span className="inline-flex items-center gap-2 text-slate-700 font-medium whitespace-nowrap">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: branch.color }}
                      aria-hidden="true"
                    />
                    <span>{branch.branchName}</span>
                  </span>
                  <span className="text-slate-900 font-semibold tabular-nums whitespace-nowrap">
                    {formatCompactIDR(branch.revenue)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="border-t border-slate-100 pt-3 mt-3 flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-500 whitespace-nowrap">
                Total Omzet
              </span>
              <span className="font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                {formatCompactIDR(totalRevenue)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Kartu Kanan: Perbandingan Pendapatan per Cabang (Horizontal Bar Chart) */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)] flex flex-col min-w-0">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Perbandingan Pendapatan per Cabang
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Urutan cabang dari omzet tertinggi
          </p>
        </div>

        <div className="flex-1 flex items-center mt-4">
          <div
            className="w-full"
            style={{ height: Math.max(168, barData.length * 52) }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                layout="vertical"
                margin={{ top: 4, right: 96, bottom: 4, left: 0 }}
                barCategoryGap="28%"
              >
                <XAxis
                  type="number"
                  hide
                  domain={[0, Math.max(maxRevenue, 1)]}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={112}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#475569", fontSize: 12, fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: "#F8FAFC" }}
                  formatter={(value: unknown) => [
                    formatExactIDR(Number(value ?? 0)),
                    "Pendapatan",
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                    fontSize: "12px",
                    color: "#0F172A",
                  }}
                />
                <Bar
                  dataKey="revenue"
                  radius={[0, 8, 8, 0]}
                  barSize={24}
                  background={{ fill: "#F8FAFC", radius: 8 }}
                  isAnimationActive={false}
                >
                  {barData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                  <LabelList
                    dataKey="label"
                    position="right"
                    offset={10}
                    style={{
                      fill: "#0F172A",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
