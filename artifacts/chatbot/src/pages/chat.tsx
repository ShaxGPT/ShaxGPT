import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Terminal, Plus, ArrowUpRight, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { ChatMessage, ChatMessageRole } from "@workspace/api-client-react/src/generated/api.schemas";

const SUGGESTED_PROMPTS = [
  "Kvant hisoblashni oddiy tilda tushuntiring",
  "Ishga yollash bo'yicha rad etish xatini yozing",
  "React ilovasini qanday optimallashtirish mumkin?",
  "Ilmiy-fantastik roman uchun nomlar toping",
];

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Adjust textarea height automatically
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const handleSend = async (text: string = input) => {
    if (!text.trim() || isStreaming) return;

    const userMessage: ChatMessage = { role: "user", content: text.trim() };
    const newMessages = [...messages, userMessage];
    
    setMessages(newMessages);
    setInput("");
    setIsStreaming(true);
    setError(null);
    
    // Add placeholder for assistant message
    setMessages(prev => [...prev, { role: "assistant", content: "" }]);

    try {
      const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${BASE}/api/chat/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages }),
      });

      if (!res.ok) {
        throw new Error("Failed to send message");
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      
      if (!reader) throw new Error("No reader available");

      let currentAssistantMessage = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            if (!dataStr.trim()) continue;
            
            try {
              const data = JSON.parse(dataStr);
              if (data.error) {
                setError(data.error);
                break;
              } else if (data.done) {
                // Stream complete
                break;
              } else if (data.content) {
                currentAssistantMessage += data.content;
                setMessages(prev => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    content: currentAssistantMessage
                  };
                  return updated;
                });
              }
            } catch (e) {
              console.error("Failed to parse SSE data", e);
            }
          }
        }
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred while connecting to the assistant.");
      // Remove the empty assistant message if it failed completely
      setMessages(prev => {
        if (prev.length > 0 && prev[prev.length - 1].role === "assistant" && prev[prev.length - 1].content === "") {
          return prev.slice(0, -1);
        }
        return prev;
      });
    } finally {
      setIsStreaming(false);
      // Refocus input
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    if (isStreaming) return;
    setMessages([]);
    setError(null);
    setInput("");
  };

  return (
    <div className="flex flex-col h-screen bg-background text-foreground overflow-hidden font-sans">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border/40 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center glow-box text-primary">
            <Terminal size={18} className="text-primary" />
          </div>
          <div>
            <h1 className="font-mono font-bold text-sm tracking-tight glow-text">ShaxGPT</h1>
            <p className="text-xs text-muted-foreground font-mono">v1.0.4 _ onlayn</p>
          </div>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={clearChat}
          disabled={isStreaming}
          data-testid="button-new-chat"
          className="border-primary/20 hover:border-primary/50 hover:bg-primary/5 font-mono text-xs text-primary transition-all duration-300"
        >
          <Plus size={14} className="mr-2" />
          YANGI SESSIYA
        </Button>
      </header>

      {/* Main Chat Area */}
      <div className="flex-1 overflow-y-auto" ref={scrollAreaRef}>
        <div className="max-w-3xl mx-auto w-full px-4 py-8 flex flex-col min-h-full">
          
          {/* Empty State */}
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="flex-1 flex flex-col items-center justify-center py-20"
            >
              <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center glow-box-strong mb-8 border border-primary/20">
                <Sparkles size={32} className="text-primary" />
              </div>
              <h2 className="text-2xl font-light mb-2">Bugun sizga qanday yordam bera olaman?</h2>
              <p className="text-muted-foreground text-center max-w-md mb-12 font-mono text-sm">
                Tizim tayyor. Quyida buyruq kiriting yoki tezkor so'rovlardan birini tanlang.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {SUGGESTED_PROMPTS.map((prompt, i) => (
                  <motion.button
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.1 }}
                    key={i}
                    onClick={() => handleSend(prompt)}
                    className="p-4 rounded-xl border border-border bg-secondary/30 hover:bg-secondary hover:border-primary/40 text-left transition-all group flex items-start justify-between gap-4"
                  >
                    <span className="text-sm font-medium leading-relaxed">{prompt}</span>
                    <ArrowUpRight size={16} className="text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0 mt-0.5" />
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Messages */}
          <div className="flex flex-col gap-6 w-full">
            <AnimatePresence initial={false}>
              {messages.map((message, i) => {
                const isUser = message.role === "user";
                const isLastAssistant = !isUser && i === messages.length - 1;
                const isTyping = isLastAssistant && isStreaming;

                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className={cn(
                      "flex w-full group",
                      isUser ? "justify-end" : "justify-start"
                    )}
                    data-testid={`message-bubble-${message.role}`}
                  >
                    <div className={cn(
                      "flex gap-4 max-w-[85%]",
                      isUser ? "flex-row-reverse" : "flex-row"
                    )}>
                      
                      {/* Avatar */}
                      <div className="flex-shrink-0 mt-1">
                        <Avatar className={cn(
                          "w-8 h-8 rounded-md border",
                          isUser ? "border-border bg-secondary" : "border-primary/30 bg-primary/10 glow-box"
                        )}>
                          <AvatarFallback className="font-mono text-xs bg-transparent">
                            {isUser ? "USR" : "AI"}
                          </AvatarFallback>
                        </Avatar>
                      </div>

                      {/* Message Bubble */}
                      <div className={cn(
                        "rounded-2xl px-5 py-3.5 text-[15px] leading-relaxed relative",
                        isUser 
                          ? "bg-secondary text-foreground rounded-tr-sm border border-border" 
                          : "bg-transparent text-foreground border border-transparent"
                      )}>
                        {message.content ? (
                          <div className="whitespace-pre-wrap font-sans">
                            {message.content}
                            {isTyping && (
                              <span className="inline-block w-2 h-4 ml-1 bg-primary align-middle animate-blink" />
                            )}
                          </div>
                        ) : (
                          isTyping ? (
                            <div className="flex items-center h-6 gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                              <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                              <span className="w-1.5 h-1.5 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                          ) : null
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {error && (
              <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm"
              >
                Xato: {error}
              </motion.div>
            )}

            <div ref={messagesEndRef} className="h-4 w-full" />
          </div>
        </div>
      </div>

      {/* Input Area */}
      <div className="p-4 bg-background/80 backdrop-blur-xl border-t border-border/40 pb-safe">
        <div className="max-w-3xl mx-auto relative flex items-end gap-3">
          <div className="relative flex-1 bg-secondary/50 border border-border rounded-xl focus-within:border-primary/50 focus-within:bg-secondary transition-all duration-300 shadow-sm focus-within:shadow-[0_0_15px_rgba(0,255,255,0.05)] group">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="ShaxGPT ga xabar yozing..."
              disabled={isStreaming}
              className="min-h-[56px] max-h-[200px] w-full resize-none border-0 bg-transparent py-4 pl-4 pr-12 text-sm focus-visible:ring-0 focus-visible:ring-offset-0 disabled:opacity-50"
              data-testid="input-message"
              rows={1}
            />
            <Button
              onClick={() => handleSend()}
              disabled={!input.trim() || isStreaming}
              size="icon"
              data-testid="button-send"
              className={cn(
                "absolute right-2 bottom-2 h-10 w-10 rounded-lg transition-all duration-300",
                input.trim() && !isStreaming
                  ? "bg-primary text-primary-foreground hover:bg-primary/90 glow-box"
                  : "bg-secondary text-muted-foreground hover:bg-secondary hover:text-muted-foreground"
              )}
            >
              {isStreaming ? (
                <Loader2 size={18} className="animate-spin text-primary" />
              ) : (
                <Send size={18} className={cn(input.trim() && "translate-x-0.5 -translate-y-0.5 transition-transform")} />
              )}
            </Button>
          </div>
        </div>
        <div className="text-center mt-3">
          <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest opacity-50">
            Tizim noto'g'ri ma'lumot yaratishi mumkin. Natijalarni tekshiring.
          </p>
        </div>
      </div>
    </div>
  );
}
