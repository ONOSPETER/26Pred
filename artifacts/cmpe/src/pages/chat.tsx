import { useState, useRef, useEffect, useCallback } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Send, RefreshCw, Zap, BarChart2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface Tab {
  id: number;
  title: string;
  homeTeamName: string;
  awayTeamName: string;
  homeTeamFlag: string;
  awayTeamFlag: string;
  messageCount: number;
  contextCSummary: string | null;
}

interface Message {
  id: number;
  tabId: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

async function fetchMessages(id: number): Promise<{ tab: Tab; messages: Message[] }> {
  const r = await fetch(`/api/tabs/${id}/messages`);
  if (!r.ok) throw new Error("Failed to fetch");
  return r.json();
}

async function sendMessage(tabId: number, content: string): Promise<{ message: Message }> {
  const r = await fetch(`/api/tabs/${tabId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
  if (!r.ok) throw new Error("Failed to send message");
  return r.json();
}

async function refreshContext(tabId: number): Promise<void> {
  await fetch(`/api/tabs/${tabId}/context/refresh`, { method: "POST" });
}

const STARTERS = [
  "Who will win this match?",
  "What are the key tactical differences?",
  "Which players should I watch?",
  "What's the historical head-to-head record?",
  "How do injury concerns affect the prediction?",
];

export function ChatPage() {
  const [, params] = useRoute("/tabs/:id");
  const tabId = params?.id ? parseInt(params.id, 10) : null;

  const [input, setInput] = useState("");
  const [optimisticMessages, setOptimisticMessages] = useState<Message[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["tab-messages", tabId],
    queryFn: () => fetchMessages(tabId!),
    enabled: !!tabId,
    refetchInterval: false,
  });

  const { mutate: doRefreshContext, isPending: refreshing } = useMutation({
    mutationFn: () => refreshContext(tabId!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tab-messages", tabId] }),
  });

  const allMessages = [...(data?.messages ?? []), ...optimisticMessages];
  const tab = data?.tab;

  const scrollToBottom = useCallback((smooth = true) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "instant" });
  }, []);

  useEffect(() => {
    if (allMessages.length > 0) scrollToBottom(false);
  }, [data?.messages.length]);

  useEffect(() => {
    const el = messagesRef.current;
    if (!el) return;
    const handler = () => {
      const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
      setShowScrollBtn(!isNearBottom);
    };
    el.addEventListener("scroll", handler);
    return () => el.removeEventListener("scroll", handler);
  }, []);

  // Reset optimistic messages when server data updates
  useEffect(() => {
    setOptimisticMessages([]);
  }, [data?.messages.length]);

  async function handleSend() {
    const content = input.trim();
    if (!content || !tabId || isSending) return;

    setInput("");
    setIsSending(true);

    const optimisticUser: Message = {
      id: Date.now(),
      tabId: tabId,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };
    const optimisticAi: Message = {
      id: Date.now() + 1,
      tabId: tabId,
      role: "assistant",
      content: "…",
      createdAt: new Date().toISOString(),
    };

    setOptimisticMessages([optimisticUser, optimisticAi]);
    setTimeout(() => scrollToBottom(true), 50);

    try {
      const { message } = await sendMessage(tabId, content);
      setOptimisticMessages([]);
      await qc.invalidateQueries({ queryKey: ["tab-messages", tabId] });
      await qc.invalidateQueries({ queryKey: ["tabs"] });
      setTimeout(() => scrollToBottom(true), 100);
    } catch {
      setOptimisticMessages([]);
      setInput(content);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  }

  if (!tabId) return null;

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex items-center gap-2 text-muted-foreground">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Tab header */}
      <div className="flex-shrink-0 px-4 py-3 border-b border-border bg-background flex items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-2xl leading-none">{tab?.homeTeamFlag}</span>
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-sm truncate">
              {tab?.homeTeamName} <span className="text-muted-foreground font-normal">vs</span> {tab?.awayTeamName}
            </h2>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] text-muted-foreground">
                Walrus memory active · {tab?.messageCount ?? 0} messages
                {tab?.contextCSummary && " · context compressed"}
              </span>
            </div>
          </div>
          <span className="text-2xl leading-none">{tab?.awayTeamFlag}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="flex-shrink-0 gap-1.5 text-xs text-muted-foreground hover:text-foreground h-8"
          onClick={() => doRefreshContext()}
          disabled={refreshing}
          title="Refresh team context from football API"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">Refresh context</span>
        </Button>
      </div>

      {/* Messages */}
      <div ref={messagesRef} className="flex-1 overflow-y-auto px-4 py-6 space-y-6 min-h-0 relative">
        {allMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-6 pb-12">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center mx-auto shadow-md shadow-primary/20">
                <BarChart2 className="w-6 h-6 text-white" />
              </div>
              <p className="text-sm font-semibold text-foreground mt-4">
                {tab?.homeTeamName} vs {tab?.awayTeamName}
              </p>
              <p className="text-xs text-muted-foreground max-w-xs">
                Ask anything about this match. The AI has full access to both teams' stats, form, and tournament context.
              </p>
            </div>
            <div className="w-full max-w-sm space-y-2">
              <p className="text-[10px] text-muted-foreground text-center uppercase tracking-wide font-medium mb-3">Suggested questions</p>
              {STARTERS.map(q => (
                <button
                  key={q}
                  className="w-full text-left text-xs px-3 py-2.5 rounded-lg border border-border hover:border-primary/50 hover:bg-accent transition-all text-foreground/80 hover:text-foreground"
                  onClick={() => { setInput(q); textareaRef.current?.focus(); }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          allMessages.map((msg, i) => (
            <MessageBubble key={msg.id} message={msg} isLatest={i === allMessages.length - 1} isSending={isSending && msg.content === "…"} />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Scroll to bottom */}
      {showScrollBtn && (
        <div className="absolute bottom-24 right-6 z-10">
          <button
            className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg hover:opacity-90 transition-opacity"
            onClick={() => scrollToBottom(true)}
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Input */}
      <div className="flex-shrink-0 px-4 py-4 border-t border-border bg-background">
        <div className="flex gap-3 items-end max-w-3xl mx-auto">
          <div className="flex-1 relative">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ask about ${tab?.homeTeamName ?? "Home"} vs ${tab?.awayTeamName ?? "Away"}…`}
              className="resize-none min-h-[44px] max-h-[160px] text-sm pr-2 py-2.5 leading-relaxed"
              rows={1}
              disabled={isSending}
              style={{ height: "auto" }}
              onInput={e => {
                const el = e.target as HTMLTextAreaElement;
                el.style.height = "auto";
                el.style.height = Math.min(el.scrollHeight, 160) + "px";
              }}
            />
          </div>
          <Button
            className="h-11 w-11 p-0 bg-brand-gradient hover:opacity-90 text-white flex-shrink-0 shadow-sm shadow-primary/20"
            onClick={handleSend}
            disabled={!input.trim() || isSending}
          >
            {isSending ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground text-center mt-2">
          Press <kbd className="font-mono bg-muted px-1 py-0.5 rounded text-[9px]">Enter</kbd> to send · <kbd className="font-mono bg-muted px-1 py-0.5 rounded text-[9px]">Shift+Enter</kbd> for new line
        </p>
      </div>
    </div>
  );
}

function MessageBubble({ message, isLatest, isSending }: { message: Message; isLatest: boolean; isSending: boolean }) {
  const isUser = message.role === "user";
  const isTyping = isSending && message.content === "…";

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-lg bg-brand-gradient flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
          <Zap className="w-3.5 h-3.5 text-white" />
        </div>
      )}
      <div className={`max-w-[80%] sm:max-w-[72%] flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-primary text-primary-foreground rounded-tr-md"
              : "bg-card border border-border chat-bubble-ai rounded-tl-md"
          } ${isTyping ? "opacity-60" : ""}`}
        >
          {isTyping ? (
            <div className="flex gap-1 items-center py-1">
              <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "0ms" }} />
              <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "150ms" }} />
              <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          ) : (
            <MessageContent content={message.content} />
          )}
        </div>
        <span className="text-[10px] text-muted-foreground px-1">
          {new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
      {isUser && (
        <div className="w-7 h-7 rounded-lg bg-secondary border border-border flex items-center justify-center flex-shrink-0 mt-0.5">
          <span className="text-[10px] font-semibold text-muted-foreground">You</span>
        </div>
      )}
    </div>
  );
}

function MessageContent({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        if (line.startsWith("**") && line.endsWith("**")) {
          return <p key={i} className="font-semibold">{line.slice(2, -2)}</p>;
        }
        if (line.startsWith("• ") || line.startsWith("- ")) {
          return <p key={i} className="pl-3 border-l-2 border-primary/30">{line.slice(2)}</p>;
        }
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}
