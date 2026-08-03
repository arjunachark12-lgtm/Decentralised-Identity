export const rpcCache = new Map<string, { data: any; timestamp: number }>();
export const CACHE_TTL_MS = 15000; // 15 seconds

export async function retryWithBackoff<T>(
  fetcher: () => Promise<T>,
  retries = 3,
  delay = 1000
): Promise<T> {
  for (let i = 0; i < retries; i++) {
    try {
      const data = await fetcher();
      return data;
    } catch (err: any) {
      if (i === retries - 1) throw err;
      const msg = (err.message || "").toLowerCase();
      // Only retry on rate limits or network issues
      if (
        msg.includes('too many errors') ||
        msg.includes('429') ||
        msg.includes('failed to fetch') ||
        msg.includes('rate limit')
      ) {
        await new Promise((resolve) => setTimeout(resolve, delay * (i + 1))); // Exponential backoff
      } else {
        throw err; // Do not retry contract reverts or bad parameters
      }
    }
  }
  throw new Error("RPC Retry failed");
}

export async function withRpcCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = CACHE_TTL_MS
): Promise<T> {
  const cached = rpcCache.get(key);
  if (cached && Date.now() - cached.timestamp < ttl) {
    return cached.data;
  }
  
  const data = await retryWithBackoff(fetcher);
  rpcCache.set(key, { data, timestamp: Date.now() });
  return data;
}
