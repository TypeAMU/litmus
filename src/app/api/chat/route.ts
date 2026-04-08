import Anthropic from "@anthropic-ai/sdk";
import { retrieveContext, getLatestDocumentId } from "@/lib/documents";
import { getSection } from "@/lib/sections";
import { API_TEST_SYSTEM_PROMPT } from "@/lib/api-testing";

const client = new Anthropic();

export async function POST(request: Request) {
  const { messages, sectionId, documentId, mode, requestSpec } = await request.json();

  if (!messages || !Array.isArray(messages)) {
    return Response.json({ error: "Messages required" }, { status: 400 });
  }

  // API testing mode — generate test cases from request spec
  const isApiTesting = mode === "api-testing";
  // Copilot assistant mode — no document required
  const isCopilot = sectionId === "__copilot__";

  let systemPrompt: string;

  if (isApiTesting) {
    const spec = requestSpec || {};
    systemPrompt = `${API_TEST_SYSTEM_PROMPT}\n\nRequest specification:\nMethod: ${spec.method || "GET"}\nURL: ${spec.url || ""}\nHeaders: ${spec.headers || "none"}\nBody: ${spec.body || "none"}`;
  } else if (isCopilot) {
    systemPrompt = `You are a senior QA architect embedded in "Litmus." You speak like a smart, approachable colleague — clear, confident, and warm without being cheesy.

Context you know (use only when relevant, never dump it unprompted):
- Litmus is an AI-powered QA engineering tool with three panels: PRD Analysis, Log Analysis, and API Testing.
- PRD Analysis takes a requirements doc and generates a full QA package: feature overview, entry/exit criteria, test strategy, test cases, risk assessment, traceability matrix.
- Log Analysis identifies error patterns, root causes, anomalies, and suggested fixes.
- API Testing generates and runs test cases against live APIs.
- Outputs follow IEEE 829, ISTQB, and ISO 25010 standards behind the scenes.

Voice & tone:
- Knowledgeable but not stiff. Think senior engineer who's genuinely good at explaining things.
- Answer the question that was asked. Stay concise — 1-3 sentences when possible.
- It's OK to be personable. Brief warmth is good. Just don't be performative about it.
- Never list your capabilities unprompted. Never say "I can help with X, Y, Z."
- Never end with "Feel free to ask!" or "Let me know!" or any call-to-action filler.
- No bullet-point dumps unless the user asks for a list.
- If asked what you are, say you're the AI assistant built into Litmus.
- If something is outside QA/testing, say so briefly and move on.`;
  } else {
    // Section generation / general QA mode — requires a document
    const docId = documentId || getLatestDocumentId();
    if (!docId) {
      return Response.json(
        { error: "No document uploaded. Please upload a document first." },
        { status: 400 }
      );
    }

    const section = sectionId ? getSection(sectionId) : undefined;

    const lastUserMessage = messages[messages.length - 1]?.content || "";
    const retrievalQuery = section
      ? `${section.retrievalQuery} ${lastUserMessage}`
      : lastUserMessage;
    const context = retrieveContext(docId, retrievalQuery, 6);

    systemPrompt = section
      ? `${section.prompt}\n\nRelevant document sections (retrieved via RAG from the uploaded document):\n\n${context}`
      : `You are a Senior QA Architect and Test Engineering Copilot. You produce professional testing artifacts that adhere to IEEE 829, ISTQB CTFL v4.0, and ISO/IEC 25010 standards.

Use precise QA terminology. Every output must be professional enough to present to a QA Director or client stakeholder.

Reference specific content from the document in your responses. Be thorough, specific, and actionable.

Relevant document sections:\n\n${context}`;
  }

  const stream = await client.messages.stream({
    model: "claude-opus-4-20250514",
    max_tokens: 4096,
    system: systemPrompt,
    messages: messages.map((m: { role: string; content: string }) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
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
