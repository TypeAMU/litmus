"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2, X } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function CopilotChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage() {
    const content = input.trim();
    if (!content || isLoading) return;

    const userMessage: Message = { role: "user", content };
    const allMessages = [...messages, userMessage];
    setMessages(allMessages);
    setInput("");
    setIsLoading(true);
    setExpanded(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: allMessages,
          sectionId: "__copilot__",
        }),
      });

      if (!res.ok) throw new Error("Request failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";

      setMessages([...allMessages, { role: "assistant", content: "" }]);

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        assistantContent += decoder.decode(value, { stream: true });
        setMessages([
          ...allMessages,
          { role: "assistant", content: assistantContent },
        ]);
      }
    } catch {
      setMessages([
        ...allMessages,
        { role: "assistant", content: "Something went wrong. Please try again." },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div>
      {/* Expanded conversation */}
      {expanded && messages.length > 0 && (
        <>
          {/* Header with close */}
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#12122a]">
            <span className="text-[11px] font-medium text-[#48485e] uppercase tracking-wider">
              Conversation
            </span>
            <button
              onClick={() => setExpanded(false)}
              className="text-[10px] text-[#33334a] px-2 py-1 border border-[#1a1a2e] rounded-[5px] hover:text-[#d0d0e0] transition-colors flex items-center gap-1"
            >
              <X className="h-3 w-3" /> Close
            </button>
          </div>

          {/* Messages */}
          <div className="space-y-3.5 mb-4 max-h-[60vh] overflow-y-auto">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={msg.role === "user" ? "flex justify-end" : "flex justify-start"}
              >
                {msg.role === "user" ? (
                  <div className="bg-[#14142e] border border-[#22224a] rounded-[10px_10px_4px_10px] px-3.5 py-2.5 max-w-[80%] text-[12px] text-[#c8c8dc] leading-relaxed">
                    {msg.content}
                  </div>
                ) : (
                  <div className="bg-[#0e0e1a] border border-[#1a1a2e] rounded-[10px_10px_10px_4px] px-3.5 py-2.5 max-w-[85%] text-[12px] text-[#9a9ab0] leading-relaxed [&_p]:my-1 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                    {isLoading && i === messages.length - 1 && (
                      <span className="inline-block w-1.5 h-3.5 bg-[#b8960c] animate-pulse ml-0.5 opacity-50" />
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </>
      )}

      {/* Input bar */}
      <div className="flex items-center gap-2.5 bg-[#08080f] border border-[#1a1a2e] rounded-lg px-3.5 py-2.5">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about your PRDs, logs, APIs..."
          className="flex-1 bg-transparent text-[12px] text-[#d0d0e0] placeholder:text-[#33334a] outline-none"
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim() || isLoading}
          className="w-7 h-7 flex items-center justify-center rounded-md bg-gradient-to-br from-[#b8960c] to-[#9a7d0a] text-[#08080f] font-bold text-[12px] disabled:opacity-20 transition-opacity"
        >
          {isLoading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M5 8V2M2 5l3-3 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
