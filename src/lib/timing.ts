// Set TIMING_LOGS=1 in Vercel to log every Supabase call as "[timing] METHOD /path 23ms ..." in the runtime logs.
// Vercel tags each log line with its request, so adding the lines of one request gives that page's database time.
export const timedFetch: typeof fetch = async (input, init) => {
  if (process.env.TIMING_LOGS !== "1") return fetch(input, init);
  const start = performance.now();
  const res = await fetch(input, init);
  const url = new URL(input instanceof Request ? input.url : String(input));
  console.log(`[timing] ${init?.method ?? "GET"} ${url.pathname}${url.search.slice(0, 60)} ${Math.round(performance.now() - start)}ms`);
  return res;
};
