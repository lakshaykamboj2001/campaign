import { Dashboard } from "@/components/dashboard/Dashboard";
import {
  getAggregateInsights,
  getCampaign,
  getCampaignInsights,
  getCampaigns,
} from "@/lib/api";

export default async function Home() {
  let campaigns = [];
  let aggregateInsights = null;
  let initialCampaign = null;
  let initialCampaignInsights = null;

  try {
    campaigns = await getCampaigns();
  } catch (error) {
    console.error("Failed to fetch campaigns:", error);
  }

  if (!campaigns.length) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
          <p className="text-lg font-semibold text-slate-900">
            Unable to load campaigns
          </p>
          <p className="mt-2 text-sm text-slate-500">
            The API may be temporarily unavailable. Please try refreshing the page.
          </p>
        </div>
      </main>
    );
  }

  const initialCampaignId = campaigns[0].id;

  try {
    const results = await Promise.allSettled([
      getAggregateInsights(),
      getCampaign(initialCampaignId),
      getCampaignInsights(initialCampaignId),
    ]);

    if (results[0].status === "fulfilled") {
      aggregateInsights = results[0].value;
    } else {
      console.error("Failed to fetch aggregate insights:", results[0].reason);
    }

    if (results[1].status === "fulfilled") {
      initialCampaign = results[1].value;
    } else {
      console.error("Failed to fetch initial campaign:", results[1].reason);
    }

    if (results[2].status === "fulfilled") {
      initialCampaignInsights = results[2].value;
    } else {
      console.error("Failed to fetch initial campaign insights:", results[2].reason);
    }
  } catch (error) {
    console.error("Error loading dashboard data:", error);
  }

  // If we have campaigns but missing critical data, show partial UI
  if (!initialCampaign || !initialCampaignInsights) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100">
        <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <p className="text-lg font-semibold text-amber-900">
              Partial data available
            </p>
            <p className="mt-2 text-sm text-amber-700">
              Some data could not be loaded. The dashboard may show limited information.
            </p>
          </div>
          {campaigns.length > 0 && (
            <Dashboard
              campaigns={campaigns}
              aggregateInsights={
                aggregateInsights || {
                  timestamp: new Date().toISOString(),
                  total_campaigns: campaigns.length,
                  active_campaigns: campaigns.filter((c) => c.status === "active").length,
                  paused_campaigns: campaigns.filter((c) => c.status === "paused").length,
                  completed_campaigns: campaigns.filter((c) => c.status === "completed").length,
                  total_impressions: 0,
                  total_clicks: 0,
                  total_conversions: 0,
                  total_spend: 0,
                  avg_ctr: 0,
                  avg_cpc: 0,
                  avg_conversion_rate: 0,
                }
              }
              initialCampaign={initialCampaign || campaigns[0]}
              initialCampaignInsights={
                initialCampaignInsights || {
                  campaign_id: initialCampaignId,
                  timestamp: new Date().toISOString(),
                  impressions: 0,
                  clicks: 0,
                  conversions: 0,
                  spend: 0,
                  ctr: 0,
                  cpc: 0,
                  conversion_rate: 0,
                }
              }
            />
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100">
      <Dashboard
        campaigns={campaigns}
        aggregateInsights={aggregateInsights}
        initialCampaign={initialCampaign}
        initialCampaignInsights={initialCampaignInsights}
      />
    </main>
  );
}

