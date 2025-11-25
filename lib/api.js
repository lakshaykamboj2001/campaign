const API_BASE_URL = "https://mixo-fe-backend-task.vercel.app";

async function fetchJson(path, init, retries = 3) {
  const isRetryableError = (status) => status >= 500 && status < 600;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers: {
          accept: "application/json",
          ...(init?.headers ?? {}),
        },
        next: {
          revalidate: 60,
          ...(init?.next ?? {}),
        },
      });

      if (!res.ok) {
        // Retry on 5xx errors
        if (isRetryableError(res.status) && attempt < retries) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new Error(
          `Request to ${path} failed with ${res.status} ${res.statusText}`,
        );
      }

      return res.json();
    } catch (error) {
      // If it's the last attempt or not a retryable error, throw
      if (attempt === retries || !(error instanceof Error)) {
        throw error;
      }
      // For network errors, retry with exponential backoff
      const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw new Error(`Request to ${path} failed after ${retries + 1} attempts`);
}

export async function getCampaigns() {
  const data = await fetchJson("/campaigns");
  return data.campaigns;
}

export async function getCampaign(id) {
  const data = await fetchJson(`/campaigns/${id}`);
  return data.campaign;
}

export async function getAggregateInsights() {
  const data = await fetchJson("/campaigns/insights");
  return data.insights;
}

export async function getCampaignInsights(id) {
  const data = await fetchJson(`/campaigns/${id}/insights`, {
    next: { revalidate: 15 },
  });
  return data.insights;
}

export const apiConstants = {
  baseUrl: API_BASE_URL,
};

