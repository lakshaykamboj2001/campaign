"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiConstants } from "@/lib/api";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const compactCurrencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
  notation: "compact",
});

const numberFormatter = new Intl.NumberFormat("en-US");

function formatPercent(value) {
  return `${value.toFixed(2)}%`;
}

// Consistent date formatting to avoid hydration mismatches
function formatDate(dateString) {
  const date = new Date(dateString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}/${day}/${year}`;
}

function formatDateTime(dateString) {
  const date = new Date(dateString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const ampm = date.getHours() >= 12 ? "PM" : "AM";
  const hours12 = date.getHours() % 12 || 12;
  return `${month}/${day}/${year}, ${hours12}:${minutes} ${ampm}`;
}

function formatTime(dateString) {
  const date = new Date(dateString);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

const statusPillStyles = {
  active: "bg-emerald-100 text-emerald-800 border border-emerald-200",
  paused: "bg-amber-100 text-amber-800 border border-amber-200",
  completed: "bg-slate-200 text-slate-800 border border-slate-300",
};

function buildStreamUrl(campaignId) {
  return `${apiConstants.baseUrl}/campaigns/${campaignId}/insights/stream`;
}

async function fetchCampaignDetail(campaignId) {
  const [campaignRes, insightsRes] = await Promise.all([
    fetch(`${apiConstants.baseUrl}/campaigns/${campaignId}`, {
      headers: { accept: "application/json" },
    }).then((res) => res.json()),
    fetch(`${apiConstants.baseUrl}/campaigns/${campaignId}/insights`, {
      headers: { accept: "application/json" },
    }).then((res) => res.json()),
  ]);

  return {
    campaign: campaignRes.campaign,
    insights: insightsRes.insights,
  };
}

export function Dashboard({
  campaigns,
  aggregateInsights,
  initialCampaign,
  initialCampaignInsights,
}) {
  const [selectedCampaignId, setSelectedCampaignId] = useState(
    initialCampaign.id,
  );
  const [campaignDetail, setCampaignDetail] = useState(initialCampaign);
  const [campaignInsights, setCampaignInsights] = useState(
    initialCampaignInsights,
  );
  const [realtimePoints, setRealtimePoints] = useState(
    initialCampaignInsights ? [initialCampaignInsights] : [],
  );
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [error, setError] = useState(null);
  const isFirstLoadRef = useRef(true);

  useEffect(() => {
    let ignore = false;

    async function loadDetail() {
      if (isFirstLoadRef.current) {
        isFirstLoadRef.current = false;
        return;
      }
      try {
        setIsDetailLoading(true);
        setError(null);
        const detail = await fetchCampaignDetail(selectedCampaignId);
        if (ignore) return;
        if (detail && detail.campaign) {
          setCampaignDetail(detail.campaign);
        }
        if (detail && detail.insights) {
          setCampaignInsights(detail.insights);
          setRealtimePoints([detail.insights]);
        }
      } catch (err) {
        if (ignore) return;
        setError("Unable to load campaign details. Please try again.");
        console.error(err);
      } finally {
        if (!ignore) {
          setIsDetailLoading(false);
        }
      }
    }

    loadDetail();
    return () => {
      ignore = true;
    };
  }, [selectedCampaignId]);

  useEffect(() => {
    const streamUrl = buildStreamUrl(selectedCampaignId);
    const source = new EventSource(streamUrl);

    source.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data && data.timestamp) {
          setRealtimePoints((prev) => {
            const next = [...prev, data];
            return next.slice(-20);
          });
        }
      } catch (err) {
        console.error("Failed to parse SSE payload", err);
      }
    };

    source.onerror = () => {
      source.close();
    };

    return () => {
      source.close();
    };
  }, [selectedCampaignId]);

  const detailMetrics = useMemo(
    () => {
      if (!campaignInsights) {
        return [
          { label: "Impressions", value: "0" },
          { label: "Clicks", value: "0" },
          { label: "Conversions", value: "0" },
          { label: "Spend", value: "$0" },
          { label: "CTR", value: "0.00%" },
          { label: "CPC", value: "$0" },
          { label: "CVR", value: "0.00%" },
        ];
      }
      return [
        {
          label: "Impressions",
          value: numberFormatter.format(campaignInsights.impressions || 0),
        },
        {
          label: "Clicks",
          value: numberFormatter.format(campaignInsights.clicks || 0),
        },
        {
          label: "Conversions",
          value: numberFormatter.format(campaignInsights.conversions || 0),
        },
        {
          label: "Spend",
          value: currencyFormatter.format(campaignInsights.spend || 0),
        },
        {
          label: "CTR",
          value: formatPercent(campaignInsights.ctr || 0),
        },
        {
          label: "CPC",
          value: currencyFormatter.format(campaignInsights.cpc || 0),
        },
        {
          label: "CVR",
          value: formatPercent(campaignInsights.conversion_rate || 0),
        },
      ];
    },
    [campaignInsights],
  );

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Performance Monitoring
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold text-slate-900">
            Campaign Intelligence
          </h1>
          <span className="text-sm text-slate-500">
            Last refresh: {formatDateTime(aggregateInsights.timestamp)}
          </span>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Campaigns"
          value={aggregateInsights.total_campaigns}
          helper={`${aggregateInsights.active_campaigns} active`}
        />
        <MetricCard
          label="Total Impressions"
          value={numberFormatter.format(aggregateInsights.total_impressions)}
          helper={`${numberFormatter.format(aggregateInsights.total_clicks)} clicks`}
        />
        <MetricCard
          label="Total Conversions"
          value={numberFormatter.format(aggregateInsights.total_conversions)}
          helper={compactCurrencyFormatter.format(
            aggregateInsights.total_spend,
          )}
        />
        <MetricCard
          label="Avg. CTR"
          value={formatPercent(aggregateInsights.avg_ctr)}
          helper={`Avg. CPC ${currencyFormatter.format(aggregateInsights.avg_cpc)}`}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-white/70 shadow-sm backdrop-blur lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Campaigns
              </h2>
              <p className="text-sm text-slate-500">
                Tap a row to inspect detailed performance.
              </p>
            </div>
            <span className="text-sm text-slate-500">
              {campaigns.length} campaigns
            </span>
          </div>

          <div className="max-h-[420px] overflow-auto">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
              <thead className="bg-slate-50 sticky top-0 z-10">
                <tr>
                  <th className="px-6 py-3 text-left font-semibold text-slate-500">
                    Name
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-500">
                    Brand
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-500">
                    Budget
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-500">
                    Platforms
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {campaigns.map((campaign) => (
                  <tr
                    key={campaign.id}
                    className={`cursor-pointer transition hover:bg-slate-50 ${
                      campaign.id === selectedCampaignId
                        ? "bg-slate-100/80"
                        : ""
                    }`}
                    onClick={() => setSelectedCampaignId(campaign.id)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="font-medium text-slate-900">
                          {campaign.name}
                        </span>
                        <span className="text-xs text-slate-500">
                          Created {formatDate(campaign.created_at)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {campaign.brand_id.replace("brand_", "Brand ")}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusPillStyles[campaign.status]}`}
                      >
                        {campaign.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      <div className="flex flex-col">
                        <span>{currencyFormatter.format(campaign.budget)}</span>
                        <span className="text-xs text-slate-500">
                          Daily {currencyFormatter.format(campaign.daily_budget)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      <div className="flex flex-wrap gap-1">
                        {campaign.platforms.map((platform) => (
                          <span
                            key={platform}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600"
                          >
                            {platform}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-slate-100 bg-white/80 p-6 shadow-sm backdrop-blur">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {campaignDetail.name}
            </h2>
            <p className="text-sm text-slate-500">
              {campaignDetail.brand_id} ·{" "}
              {campaignDetail.platforms.map((platform) => platform).join(", ")}
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {detailMetrics.map((metric) => (
              <div
                key={metric.label}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {metric.label}
                </p>
                <p className="text-lg font-semibold text-slate-900">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <p>
              Status{" "}
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${statusPillStyles[campaignDetail.status]}`}
              >
                {campaignDetail.status}
              </span>
            </p>
            <p className="mt-1">
              Budget {currencyFormatter.format(campaignDetail.budget)} · Daily{" "}
              {currencyFormatter.format(campaignDetail.daily_budget)}
            </p>
            <p className="mt-1">
              Updated {campaignInsights?.timestamp ? formatDateTime(campaignInsights.timestamp) : "N/A"}
            </p>
          </div>
          {isDetailLoading && (
            <p className="text-center text-sm text-slate-500">
              Loading campaign data…
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white/80 p-6 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Real-time signal
            </h2>
            <p className="text-sm text-slate-500">
              Live SSE feed: impressions, clicks, conversions (last 20 points)
            </p>
          </div>
          <span className="text-xs uppercase tracking-wide text-slate-500">
            {campaignDetail.name}
          </span>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={realtimePoints
                .filter((point) => point && point.timestamp)
                .map((point) => ({
                  ...point,
                  label: formatTime(point.timestamp),
                }))}
              margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" hide={realtimePoints.length <= 12} />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="impressions"
                stroke="#2563eb"
                dot={false}
                yAxisId="left"
              />
              <Line
                type="monotone"
                dataKey="clicks"
                stroke="#16a34a"
                dot={false}
                yAxisId="left"
              />
              <Line
                type="monotone"
                dataKey="conversions"
                stroke="#f97316"
                dot={false}
                yAxisId="right"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

function MetricCard({ label, value, helper }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white/80 p-4 shadow-sm backdrop-blur">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
      {helper ? (
        <p className="mt-1 text-sm text-slate-500">{helper}</p>
      ) : null}
    </div>
  );
}

