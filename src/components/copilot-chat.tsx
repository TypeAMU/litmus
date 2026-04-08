"use client";

import { useState, useRef, useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUp, Loader2, X } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function CopilotChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (messages.length > 0) setShowMessages(true);
  }, [messages.length]);

  async function sendMessage() {
    const content = input.trim();
    if (!content || isLoading) return;

    const userMessage: Message = { role: "user", content };
    const allMessages = [...messages, userMessage];
    setMessages(allMessages);
    setInput("");
    setIsLoading(true);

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

  const hasMessages = messages.length > 0;

  return (
    <div className="w-full relative">
      {/* Input */}
      <div className="relative">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Litmus anything..."
          className="min-h-[40px] max-h-28 resize-none rounded-xl bg-background/40 backdrop-blur-xl border-border/15 pr-12 py-2.5 text-sm placeholder:text-muted-foreground/30 focus:border-border/30 transition-colors leading-[18px]"
          rows={1}
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim() || isLoading}
          className="absolute right-2.5 bottom-1.5 h-7 w-7 flex items-center justify-center rounded-lg bg-foreground/80 text-background disabled:opacity-15 disabled:bg-muted disabled:text-muted-foreground transition-all hover:bg-foreground"
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArrowUp className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Conversation dropdown */}
      {hasMessages && showMessages && (
        <div className="absolute left-0 right-0 top-full mt-2 max-h-[50vh] overflow-y-auto rounded-xl bg-card/95 backdrop-blur-2xl border border-border shadow-2xl shadow-black/30 z-50">
          <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-border/50">
            <span className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider">
              Conversation
            </span>
            <button
              onClick={() => setShowMessages(false)}
              className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground/40 hover:text-foreground/60 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <div className="p-4 space-y-4">
            {messages.map((msg, i) => (
              <div key={i}>
                {msg.role === "user" ? (
                  <p className="text-sm font-medium">{msg.content}</p>
                ) : (
                  <div className="text-sm text-muted-foreground [&_p]:my-1 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                    {isLoading && i === messages.length - 1 && (
                      <span className="inline-block w-1.5 h-3.5 bg-muted-foreground/30 animate-pulse ml-0.5" />
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>
      )}
    </div>
  );
}
