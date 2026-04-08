import { isDomainAllowed } from "@/lib/api-testing";

export async function POST(request: Request) {
  const { method, url, headers, body } = await request.json();

  if (!url || typeof url !== "string") {
    return Response.json({ error: "URL required" }, { status: 400 });
  }

  if (!isDomainAllowed(url)) {
    return Response.json(
      { error: "Domain not allowed. Only jsonplaceholder.typicode.com and reqres.in are supported." },
      { status: 403 }
    );
  }

  const validMethods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
  const reqMethod = (method || "GET").toUpperCase();
  if (!validMethods.includes(reqMethod)) {
    return Response.json({ error: "Invalid HTTP method" }, { status: 400 });
  }

  // Build request headers, stripping sensitive ones
  const reqHeaders: Record<string, string> = {};
  if (headers && typeof headers === "object") {
    const forbidden = ["authorization", "cookie", "set-cookie"];
    for (const [key, value] of Object.entries(headers)) {
      if (!forbidden.includes(key.toLowerCase()) && typeof value === "string") {
        reqHeaders[key] = value;
      }
    }
  }

  const start = Date.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    const fetchOptions: RequestInit = {
      method: reqMethod,
      headers: reqHeaders,
      signal: controller.signal,
      redirect: "follow",
    };

    if (body && reqMethod !== "GET" && reqMethod !== "DELETE") {
      fetchOptions.body = typeof body === "string" ? body : JSON.stringify(body);
    }

    const res = await fetch(url, fetchOptions);
    clearTimeout(timeout);

    const duration = Date.now() - start;

    // Read response body, truncate if too large
    const resText = await res.text();
    const truncated = resText.length > 50_000
      ? resText.slice(0, 50_000) + "\n...[truncated]"
      : resText;

    // Collect response headers
    const resHeaders: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      resHeaders[key] = value;
    });

    return Response.json({
      status: res.status,
      statusText: res.statusText,
      headers: resHeaders,
      body: truncated,
      duration,
    });
  } catch (err) {
    const duration = Date.now() - start;
    const message = err instanceof Error ? err.message : "Request failed";

    return Response.json({
      status: 0,
      statusText: "Error",
      headers: {},
      body: message.includes("abort") ? "Request timed out (10s)" : message,
      duration,
    });
  }
}
