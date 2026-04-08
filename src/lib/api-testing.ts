export interface ApiPreset {
  id: string;
  label: string;
  desc: string;
  method: string;
  url: string;
  headers: string;
  body: string;
}

export const API_PRESETS: ApiPreset[] = [
  {
    id: "jp-get-posts",
    label: "Get Posts",
    desc: "JSONPlaceholder",
    method: "GET",
    url: "https://jsonplaceholder.typicode.com/posts",
    headers: "",
    body: "",
  },
  {
    id: "jp-create-post",
    label: "Create Post",
    desc: "JSONPlaceholder",
    method: "POST",
    url: "https://jsonplaceholder.typicode.com/posts",
    headers: "Content-Type: application/json",
    body: JSON.stringify({ title: "Test Post", body: "This is a test", userId: 1 }, null, 2),
  },
  {
    id: "reqres-users",
    label: "List Users",
    desc: "Reqres",
    method: "GET",
    url: "https://reqres.in/api/users?page=1",
    headers: "",
    body: "",
  },
  {
    id: "reqres-register",
    label: "Register User",
    desc: "Reqres",
    method: "POST",
    url: "https://reqres.in/api/register",
    headers: "Content-Type: application/json",
    body: JSON.stringify({ email: "eve.holt@reqres.in", password: "pistol" }, null, 2),
  },
];

// Only allow proxying to these domains
export const ALLOWED_DOMAINS = [
  "jsonplaceholder.typicode.com",
  "reqres.in",
];

export function isDomainAllowed(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ALLOWED_DOMAINS.some((d) => parsed.hostname === d);
  } catch {
    return false;
  }
}

export const API_TEST_SYSTEM_PROMPT = `You are a Senior QA Engineer specializing in API testing. Given an HTTP request specification, generate comprehensive test cases.

Output a JSON array of test case objects. Each object must have:
- "id": string (TC-001, TC-002, etc.)
- "name": string (short descriptive name)
- "category": string (one of: "happy-path", "validation", "security", "edge-case", "error-handling")
- "method": string (HTTP method)
- "url": string (full URL, may modify path/query from original)
- "headers": object (key-value pairs, or empty object)
- "body": string or null (JSON string for request body)
- "expectedStatus": number (expected HTTP status code)
- "description": string (what this test verifies)

Rules:
- Generate 8-12 test cases covering: happy path (2-3), validation (2-3), security (1-2), edge cases (2-3), error handling (1-2).
- Use realistic test data, not placeholders.
- For the original request, include the exact happy-path test.
- Vary inputs: missing fields, invalid types, boundary values, injection attempts.
- Only output the JSON array, no markdown fences, no explanation.`;
