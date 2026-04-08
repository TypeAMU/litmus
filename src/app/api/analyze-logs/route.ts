import Anthropic from "@anthropic-ai/sdk";
import { getLogCategory } from "@/lib/log-analysis";
import { preprocessLogcat } from "@/lib/logcat-parser";

const client = new Anthropic();

export async function POST(request: Request) {
  const { logs, categoryId, messages } = await request.json();

  if (!logs || typeof logs !== "string") {
    return Response.json({ error: "Logs content required" }, { status: 400 });
  }

  const category = getLogCategory(categoryId);
  if (!category) {
    return Response.json({ error: "Invalid category" }, { status: 400 });
  }

  // Truncate logs to ~100KB to stay within context limits
  const truncatedLogs = logs.length > 100_000
    ? logs.slice(-100_000)
    : logs;

  // Preprocess logcat: parse, filter noise, prioritize crashes
  const { isLogcatFormat, preprocessed } = preprocessLogcat(truncatedLogs);

  const logContent = isLogcatFormat ? preprocessed : truncatedLogs;
  const logcatNote = isLogcatFormat
    ? "\n\nNote: These logs are ADB logcat output. Noise tags (Choreographer, GC, InputDispatcher, etc.) have been filtered. Crashes and ANRs are highlighted at the top. Focus your analysis on the meaningful entries.\n"
    : "";

  const systemPrompt = `${category.prompt}${logcatNote}\n\n--- LOGS START ---\n${logContent}\n--- LOGS END ---`;

  const chatMessages = messages && Array.isArray(messages) && messages.length > 0
    ? messages.map((m: { role: string; content: string }) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }))
    : [{ role: "user" as const, content: "Analyze the provided logs for this category." }];

  const stream = await client.messages.stream({
    model: "claude-opus-4-20250514",
    max_tokens: 4096,
    system: systemPrompt,
    messages: chatMessages,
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
