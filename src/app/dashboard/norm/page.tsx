'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { normApi, farmsApi } from '@/lib/api';
import type { NormMessage, Farm } from '@/types';
import { Send, BrainCircuit, Leaf, RefreshCw, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const SUGGESTIONS = [
  'What are signs of maize stem borer infestation?',
  'Best fertilizer schedule for rice in wet season?',
  'How do I interpret NDVI readings for my farm?',
  'When should I plant cassava in Benue State?',
  'What pests affect tomato in the dry season?',
  'How can I improve soil fertility naturally?',
];

export default function NormPage() {
  const [messages, setMessages] = useState<NormMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string>('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    farmsApi.list({ pageSize: 20 }).then(({ data }) => {
      if (data.success) setFarms(data.data.items);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = useCallback(async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;

    const userMsg: NormMessage = { role: 'user', content: msg, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const { data } = await normApi.chat(msg, selectedFarmId || undefined, conversationId);
      if (data.success) {
        setConversationId(data.data.conversationId);
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: data.data.reply,
          timestamp: new Date().toISOString(),
        }]);
      }
    } catch {
      toast.error('Norm is unavailable right now');
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please check that the API is running and your ANTHROPIC_API_KEY is configured.",
        timestamp: new Date().toISOString(),
      }]);
    }
    setLoading(false);
  }, [input, loading, selectedFarmId, conversationId]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const reset = () => {
    setMessages([]);
    setConversationId(undefined);
  };

  return (
    <div className="flex flex-col h-full max-h-screen" style={{ background: 'var(--bg-primary)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(45,110,45,0.2)', border: '1px solid rgba(45,110,45,0.4)' }}>
            <BrainCircuit className="w-5 h-5" style={{ color: 'var(--accent-green)' }} />
          </div>
          <div>
            <h1 className="font-display font-semibold text-base" style={{ color: 'var(--text-primary)' }}>
              Norm — AI Agronomist
            </h1>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Expert agronomic advice for Nigerian farmers
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Farm selector */}
          <div className="relative">
            <select
              className="input text-xs pr-7 appearance-none"
              value={selectedFarmId}
              onChange={e => setSelectedFarmId(e.target.value)}
              style={{ paddingRight: '1.75rem' }}
            >
              <option value="">No farm context</option>
              {farms.map(f => (
                <option key={f.id} value={f.id}>{f.name} ({f.cropType})</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none"
              style={{ color: 'var(--text-muted)' }} />
          </div>
          <button onClick={reset} className="btn-ghost text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> New chat
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-16">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
              <Leaf className="w-8 h-8" style={{ color: 'var(--accent-green)' }} />
            </div>
            <h2 className="font-display text-xl font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
              Ask Norm anything
            </h2>
            <p className="text-sm mb-6 max-w-sm" style={{ color: 'var(--text-muted)' }}>
              Get expert agronomic advice tailored to Nigerian farming conditions, pests, soil types, and weather patterns.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg w-full">
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => send(s)}
                  className="text-left text-xs px-3 py-2.5 rounded-lg border transition-all duration-150
                             hover:border-forest-600/60 hover:bg-forest-900/20"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)', background: 'var(--bg-card)' }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, i) => (
              <div key={i} className={clsx('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-1"
                    style={{ background: 'rgba(45,110,45,0.2)', border: '1px solid rgba(45,110,45,0.4)' }}>
                    <BrainCircuit className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
                  </div>
                )}
                <div className={clsx(
                  'max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed',
                  msg.role === 'user'
                    ? 'rounded-tr-sm text-white'
                    : 'rounded-tl-sm'
                )}
                  style={msg.role === 'user'
                    ? { background: '#2d6e2d' }
                    : { background: 'var(--bg-card)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }
                  }>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.timestamp && (
                    <p className="text-xs mt-1.5 opacity-50">
                      {new Date(msg.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1 text-xs font-medium"
                    style={{ background: '#2d6e2d', color: 'white' }}>
                    U
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-3 justify-start">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(45,110,45,0.2)', border: '1px solid rgba(45,110,45,0.4)' }}>
                  <BrainCircuit className="w-3.5 h-3.5" style={{ color: 'var(--accent-green)' }} />
                </div>
                <div className="px-4 py-3 rounded-2xl rounded-tl-sm"
                  style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                  <div className="flex gap-1 items-center h-4">
                    {[0, 1, 2].map(i => (
                      <div key={i} className="w-1.5 h-1.5 rounded-full animate-bounce"
                        style={{ background: 'var(--accent-green)', animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-6 py-4 border-t flex-shrink-0"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
        <div className="flex gap-3 items-end">
          <textarea
            ref={textareaRef}
            className="input flex-1 resize-none min-h-[44px] max-h-32"
            placeholder="Ask Norm about pests, fertilizers, planting schedules…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            rows={1}
            style={{ lineHeight: '1.5' }}
          />
          <button
            onClick={() => send()}
            disabled={!input.trim() || loading}
            className="btn-primary px-3 py-2.5 flex-shrink-0 disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
          Press Enter to send · Shift+Enter for new line
          {selectedFarmId && (
            <span className="ml-2 text-forest-500">
              · Using farm context
            </span>
          )}
        </p>
      </div>
    </div>
  );
}
