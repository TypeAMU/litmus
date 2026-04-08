import Anthropic from "@anthropic-ai/sdk";
import { TEST_AGENT_SYSTEM_PROMPT, AppSnapshot } from "@/lib/test-automation";

const client = new Anthropic();

export async function POST(request: Request) {
  const { prompt, snapshot } = await request.json();

  if (!prompt || typeof prompt !== "string") {
    return Response.json({ error: "Prompt is required and must be a string" }, { status: 400 });
  }

  let systemPrompt = TEST_AGENT_SYSTEM_PROMPT;

  if (snapshot) {
    const snap = snapshot as AppSnapshot;
    const errorsText = snap.errors && snap.errors.length > 0 ? snap.errors.join(", ") : "none";
    systemPrompt += `\n\nCurrent app state:
Screen: ${snap.screen}
URL: ${snap.url}
Visible elements:
${JSON.stringify(snap.elements, null, 2)}
Errors on screen: ${errorsText}`;
  }

  const stream = await client.messages.stream({
    model: "claude-opus-4-20250514",
    max_tokens: 8192,
    system: systemPrompt,
    messages: [{ role: "user", content: prompt }],
  });

  const encoder = new TextEncoder();

  const readableStream = new ReadableStream({
    async start(controller) {
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          controller.enqueue(encoder.encode(event.delta.text));
        }
      }
      controller.close();
    },
  });

  return new Response(readableStream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
    },
  });
}
