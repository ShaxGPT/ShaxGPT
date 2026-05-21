import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Terminal, Plus, ArrowUpRight, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { ChatMessage } from "@workspace/api-client-react/src/generated/api.schemas";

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
    <div className="flex flex-col h-screen text-foreground overflow-hidden font-sans">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 glass border-x-0 border-t-0 border-b-border/40 sticky top-0 z-10 shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full gradient-bg flex items-center justify-center animate-glow-pulse text-white">
            <Sparkles size={16} className="text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-[15px] tracking-tight gradient-text">ShaxGPT</h1>
            <p className="text-[11px] text-muted-foreground font-mono">v1.0.4 _ onlayn</p>
          </div>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={clearChat}
          disabled={isStreaming}
          data-testid="button-new-chat"
          className="glass hover:gradient-bg border-primary/40 hover:border-transparent text-primary hover:text-white font-mono text-xs transition-all duration-300 rounded-full px-5 h-8"
        >
          <Plus size={14} className="mr-1.5" />
          YANGI SESSIYA
        </Button>
      </header>

      {/* Main Chat Area */}
      <div className="flex-1 overflow-y-auto" ref={scrollAreaRef}>
        <div className="max-w-3xl mx-auto w-full px-4 py-12 flex flex-col min-h-full">
          
          {/* Empty State */}
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="flex-1 flex flex-col items-center justify-center py-20"
            >
              <motion.div 
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="w-16 h-16 rounded-2xl glass-strong flex items-center justify-center mb-8 border border-primary/30 relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-primary/20 blur-xl"></div>
                <Terminal size={28} className="text-primary relative z-10" />
              </motion.div>
              <h2 className="text-3xl font-light mb-3 gradient-text tracking-tight text-center">Bugun sizga qanday yordam bera olaman?</h2>
              <p className="text-muted-foreground text-center max-w-md mb-12 font-mono text-[13px] opacity-80">
                Tizim tayyor. Quyida buyruq kiriting yoki tezkor so'rovlardan birini tanlang.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl">
                {SUGGESTED_PROMPTS.map((prompt, i) => (
                  <motion.button
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.1, duration: 0.5, ease: "easeOut" }}
                    key={i}
                    onClick={() => handleSend(prompt)}
                    className="p-5 rounded-2xl glass hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_8px_30px_rgba(139,92,246,0.15)] text-left transition-all duration-300 group flex items-start justify-between gap-4"
                  >
                    <span className="text-[14px] font-medium leading-relaxed text-foreground/90">{prompt}</span>
                    <ArrowUpRight size={18} className="text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0 mt-0.5" />
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Messages */}
          <div className="flex flex-col gap-8 w-full pb-10">
            <AnimatePresence initial={false}>
              {messages.map((message, i) => {
                const isUser = message.role === "user";
                const isLastAssistant = !isUser && i === messages.length - 1;
                const isTyping = isLastAssistant && isStreaming;

                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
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
                        <div className={cn(
                          "w-7 h-7 rounded flex items-center justify-center font-mono text-[10px] tracking-wider",
                          isUser ? "bg-secondary text-secondary-foreground border border-white/10" : "gradient-bg text-white shadow-[0_0_15px_rgba(139,92,246,0.3)]"
                        )}>
                          {isUser ? "SIZ" : "AI"}
                        </div>
                      </div>

                      {/* Message Bubble */}
                      <div className={cn(
                        "px-5 py-4 text-[15px] leading-relaxed relative",
                        isUser 
                          ? "gradient-bg text-white rounded-2xl rounded-tr-sm shadow-[0_4px_20px_rgba(0,0,0,0.2)]" 
                          : "glass rounded-2xl rounded-tl-sm text-foreground/95"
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
                            <div className="flex items-center h-6 gap-1.5 px-2">
                              <span className="w-2 h-2 rounded-full bg-primary/80 animate-bounce" style={{ animationDelay: '0ms' }} />
                              <span className="w-2 h-2 rounded-full bg-primary/80 animate-bounce" style={{ animationDelay: '150ms' }} />
                              <span className="w-2 h-2 rounded-full bg-primary/80 animate-bounce" style={{ animationDelay: '300ms' }} />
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
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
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
      <div className="p-5 glass-strong border-t border-white/10 pb-safe relative z-20">
        <div className="max-w-3xl mx-auto relative flex flex-col gap-3">
          <div className="relative flex-1 glass rounded-2xl focus-within:border-primary/50 focus-within:bg-white/5 transition-all duration-300 group shadow-[0_8px_30px_rgba(0,0,0,0.2)] focus-within:shadow-[0_8px_30px_rgba(139,92,246,0.15)]">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="ShaxGPT ga xabar yozing..."
              disabled={isStreaming}
              className="min-h-[60px] max-h-[200px] w-full resize-none border-0 bg-transparent py-4 pl-5 pr-14 text-[15px] focus-visible:ring-0 focus-visible:ring-offset-0 disabled:opacity-50 font-sans text-foreground/90 placeholder:text-muted-foreground/50"
              data-testid="input-message"
              rows={1}
            />
            <motion.div whileTap={{ scale: 0.95 }} className="absolute right-2 bottom-2">
              <Button
                onClick={() => handleSend()}
                disabled={!input.trim() || isStreaming}
                size="icon"
                data-testid="button-send"
                className={cn(
                  "h-10 w-10 rounded-xl transition-all duration-300",
                  input.trim() && !isStreaming
                    ? "gradient-bg text-white shadow-[0_0_20px_rgba(139,92,246,0.4)] hover:shadow-[0_0_25px_rgba(139,92,246,0.6)] hover:opacity-90"
                    : "glass text-muted-foreground/50 hover:bg-transparent"
                )}
              >
                {isStreaming ? (
                  <Loader2 size={18} className="animate-spin text-white" />
                ) : (
                  <Send size={18} className={cn(input.trim() && "translate-x-0.5 -translate-y-0.5")} />
                )}
              </Button>
            </motion.div>
          </div>
          <div className="text-center">
            <p className="text-[11px] text-muted-foreground/50 font-mono tracking-wide">
              Tizim noto'g'ri ma'lumot yaratishi mumkin. Natijalarni tekshiring.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
