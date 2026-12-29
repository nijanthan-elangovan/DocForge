"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, Loader2, Bot, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ChatMessage, DocSettings } from "@/lib/types";
import { runCompletion, chatRequest } from "@/lib/llm";

interface ChatPanelProps {
  sourceContext: string;
  settings: DocSettings;
  apiKey: string;
  /** Owned by the parent so the conversation survives switching tabs. */
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  sessionId: string | null;
  onSessionIdChange: (id: string | null) => void;
}

export default function ChatPanel({
  sourceContext,
  settings,
  apiKey,
  messages,
  onMessagesChange,
  sessionId,
  onSessionIdChange,
}: ChatPanelProps) {
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const hasSource = sourceContext.trim().length > 0;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const saveSession = async (msgs: ChatMessage[]) => {
    try {
      const res = await fetch("/api/chat-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          title: msgs[0]?.content.slice(0, 60) || "Chat Session",
          messages: msgs,
          sourcePreview: sourceContext.slice(0, 200),
        }),
      });
      const data = await res.json();
      if (data.id) onSessionIdChange(data.id);
    } catch {
      // silent — the conversation stays in memory even if saving fails
    }
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isLoading || !hasSource) return;
    if (!apiKey) {
      toast.error("Add your API key first");
      return;
    }

    const asked = [...messages, { role: "user" as const, content: text }];
    onMessagesChange(asked);
    setInput("");
    setIsLoading(true);

    try {
      const reply = await runCompletion(
        chatRequest({ apiKey, settings, sourceContext, messages: asked }),
        (soFar) => onMessagesChange([...asked, { role: "assistant", content: soFar }])
      );
      const final = [...asked, { role: "assistant" as const, content: reply }];
      onMessagesChange(final);
      saveSession(final);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
      onMessagesChange(messages);
      setInput(text);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleClear = () => {
    onMessagesChange([]);
    onSessionIdChange(null);
  };

  const lastIsStreamingReply =
    isLoading && messages[messages.length - 1]?.role === "assistant";

  return (
    <Card className="flex flex-col flex-1 min-h-0">
      <CardHeader className="pb-3 space-y-0">
        <div className="flex items-center justify-between h-7">
          <h2 className="text-sm font-medium">
            {messages.length > 0 ? `${messages.length} messages` : "Ask about your source"}
          </h2>
          {messages.length > 0 && !isLoading && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={handleClear}
                  aria-label="Clear chat"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Clear chat</TooltipContent>
            </Tooltip>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-1 min-h-0 flex flex-col pt-0 gap-3">
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1"
          aria-live="polite"
        >
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-8 px-6">
              <Bot className="h-8 w-8 text-muted-foreground/40 mb-3" aria-hidden />
              {hasSource ? (
                <>
                  <p className="text-sm text-foreground/90">
                    Ask anything about the loaded source
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    e.g. &quot;What does this project do?&quot; or &quot;Explain the auth
                    flow&quot;
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm text-foreground/90">No source loaded</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Paste text, upload a file, or fetch a GitHub repo on the left, then ask
                    questions about it here.
                  </p>
                </>
              )}
            </div>
          ) : (
            messages.map((msg, i) => (
              <div
                key={i}
                className={`flex gap-2.5 ${msg.role === "user" ? "justify-end" : ""}`}
              >
                {msg.role === "assistant" && (
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 mt-0.5">
                    <Bot className="h-3.5 w-3.5 text-primary" aria-hidden />
                  </div>
                )}
                <div
                  className={`rounded-lg px-3 py-2 text-sm max-w-[85%] ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/50 border"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <div className="prose-forge prose-chat max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
              </div>
            ))
          )}
          {isLoading && !lastIsStreamingReply && (
            <div className="flex gap-2.5" role="status">
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 mt-0.5">
                <Bot className="h-3.5 w-3.5 text-primary" aria-hidden />
              </div>
              <div className="rounded-lg px-3 py-2 bg-muted/50 border">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Thinking" />
              </div>
            </div>
          )}
        </div>

        <form
          className="flex gap-2 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            disabled={!hasSource}
            placeholder={hasSource ? "Ask about the source… (Shift+Enter for a new line)" : "Load source first"}
            rows={1}
            className="flex-1 resize-none rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 min-h-[36px] max-h-[100px]"
            style={{ fieldSizing: "content" } as React.CSSProperties}
          />
          <Button
            type="submit"
            size="icon"
            className="h-9 w-9 shrink-0"
            disabled={!input.trim() || isLoading || !hasSource}
            aria-label="Send message"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
