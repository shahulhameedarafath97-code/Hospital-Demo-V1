import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Settings, Sparkles, Trash2, X, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../api';

const QUICK_PROMPTS = [
  'Check bed availability',
  'Low stock & expiry alerts',
  'Pending bills & insurance claims',
  'Show patient Aarav Sharma',
  'ER, OPD & Lab queues',
  'Triage chest pain patient'
];

function FormattedText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {lines.map((line, i) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <div key={i} style={{ minHeight: line ? undefined : 6 }}>
            {parts.map((p, idx) =>
              p.startsWith('**') && p.endsWith('**') ? (
                <strong key={idx}>{p.slice(2, -2)}</strong>
              ) : (
                <span key={idx}>{p}</span>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AiChatbot({ open, onToggle, activeModule, actorRole, onNavigate, onToast }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [cfg, setCfg] = useState({ provider: 'builtin', model: 'hms-local-copilot', api_key: '', base_url: '', temperature: 0.3, has_api_key: false, api_key_masked: '' });
  const listRef = useRef(null);

  const loadInitial = async () => {
    try {
      const [hist, c] = await Promise.all([api.aiHistory(), api.aiConfig()]);
      setMessages(hist);
      setCfg((prev) => ({ ...prev, ...c }));
    } catch (err) {
      onToast?.(err.message, 'error');
    }
  };

  useEffect(() => {
    if (open) loadInitial();
  }, [open]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, sending, showSettings]);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!textOverride) setInput('');

    const optimisticUser = { id: `u-${Date.now()}`, role: 'user', content: text };
    setMessages((m) => [...m, optimisticUser]);
    setSending(true);
    try {
      const res = await api.aiChat({ message: text, activeModule, actorRole });
      setMessages((m) => [...m, res]);
    } catch (err) {
      onToast?.(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      const saved = await api.saveAiConfig(cfg);
      setCfg((prev) => ({ ...prev, ...saved, api_key: '' }));
      onToast?.(`AI provider saved: ${saved.provider} (${saved.model})`);
      setShowSettings(false);
    } catch (err) {
      onToast?.(err.message, 'error');
    }
  };

  const handleTestConnection = async () => {
    try {
      const res = await api.testAi();
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err.message, 'error');
    }
  };

  const handleClear = async () => {
    try {
      await api.clearAiHistory();
      setMessages([]);
      onToast?.('AI chat history cleared');
    } catch (err) {
      onToast?.(err.message, 'error');
    }
  };

  const PROVIDER_DEFAULTS = {
    builtin: { model: 'hms-local-copilot', base_url: '' },
    gemini: { model: 'gemini-2.5-flash', base_url: '' },
    openai: { model: 'gpt-4o-mini', base_url: 'https://api.openai.com/v1' },
    custom: { model: 'llama3.2', base_url: 'http://localhost:11434/v1' }
  };

  return (
    <>
      {!open && (
        <button type="button" className="ai-fab no-print" onClick={() => onToggle(true)} title="Open Aurelia AI Assistant">
          <Sparkles size={18} />
          <span>AI Assistant</span>
        </button>
      )}

      {open && (
        <div className="ai-drawer no-print">
          <div className="ai-drawer-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div className="ai-avatar">
                <Bot size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Aurelia AI Assistant</div>
                <div style={{ fontSize: 11, color: '#ccfbf1' }}>
                  {cfg.provider === 'builtin' ? 'Built-in HMS AI (Live DB)' : `Connected: ${cfg.provider} (${cfg.model})`}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}
                onClick={() => setShowSettings((s) => !s)}
                title="Connect External AI (Gemini / OpenAI / Ollama)"
              >
                <Settings size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}
                onClick={handleClear}
                title="Clear Chat"
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}
                onClick={() => onToggle(false)}
                title="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {showSettings ? (
            <form className="ai-settings-panel" onSubmit={handleSaveConfig}>
              <h4 style={{ margin: '0 0 8px' }}>Connect AI Provider</h4>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--text-muted)' }}>
                Use the built-in live HMS AI out-of-the-box, or connect Google Gemini, OpenAI, or local Ollama with hospital database grounding.
              </p>

              <div className="form-field" style={{ marginBottom: 10 }}>
                <label>AI Provider</label>
                <select
                  className="select"
                  value={cfg.provider}
                  onChange={(e) => {
                    const p = e.target.value;
                    setCfg((c) => ({ ...c, provider: p, ...PROVIDER_DEFAULTS[p] }));
                  }}
                >
                  <option value="builtin">Built-in HMS AI (No Key Required)</option>
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI API</option>
                  <option value="custom">Ollama / Local OpenAI-Compatible</option>
                </select>
              </div>

              <div className="form-field" style={{ marginBottom: 10 }}>
                <label>Model Name</label>
                <input
                  className="input"
                  value={cfg.model || ''}
                  onChange={(e) => setCfg((c) => ({ ...c, model: e.target.value }))}
                  placeholder="e.g. gemini-2.5-flash / gpt-4o-mini / llama3.2"
                />
              </div>

              {cfg.provider !== 'builtin' && (
                <>
                  {(cfg.provider === 'openai' || cfg.provider === 'custom') && (
                    <div className="form-field" style={{ marginBottom: 10 }}>
                      <label>Base URL</label>
                      <input
                        className="input"
                        value={cfg.base_url || ''}
                        onChange={(e) => setCfg((c) => ({ ...c, base_url: e.target.value }))}
                        placeholder="http://localhost:11434/v1"
                      />
                    </div>
                  )}
                  <div className="form-field" style={{ marginBottom: 12 }}>
                    <label>
                      API Key {cfg.has_api_key ? `(Saved: ${cfg.api_key_masked})` : ''}
                    </label>
                    <input
                      className="input"
                      type="password"
                      value={cfg.api_key || ''}
                      onChange={(e) => setCfg((c) => ({ ...c, api_key: e.target.value }))}
                      placeholder={cfg.has_api_key ? 'Leave blank to keep saved key' : 'Enter API key...'}
                    />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleTestConnection}>
                  <CheckCircle2 size={13} /> Test
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save & Connect
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="ai-messages" ref={listRef}>
                {messages.length === 0 && (
                  <div className="ai-welcome">
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>How can I help across Aurelia HMS?</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
                      Ask about patients, bed occupancy, pharmacy stock/expiry, pending bills, lab/ER queues, blood bank, or clinical triage routing.
                    </div>
                    <div className="ai-chips">
                      {QUICK_PROMPTS.map((q) => (
                        <button key={q} type="button" className="ai-chip" onClick={() => sendMessage(q)}>
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((m) => (
                  <div key={m.id} className={`ai-msg ${m.role === 'user' ? 'user' : 'assistant'}`}>
                    <div className="ai-bubble">
                      <FormattedText text={m.content} />
                      {m.provider_used && (
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6 }}>
                          via {m.provider_used}
                        </div>
                      )}
                      {Array.isArray(m.actions) && m.actions.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          {m.actions.map((act) => (
                            <button
                              key={act.module}
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => onNavigate?.(act.module)}
                            >
                              {act.label} <ArrowRight size={12} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {sending && (
                  <div className="ai-msg assistant">
                    <div className="ai-bubble" style={{ color: 'var(--text-muted)' }}>
                      Analyzing live hospital records...
                    </div>
                  </div>
                )}
              </div>

              {messages.length > 0 && (
                <div className="ai-quick-strip">
                  {QUICK_PROMPTS.slice(0, 4).map((q) => (
                    <button key={q} type="button" className="ai-chip" onClick={() => sendMessage(q)}>
                      {q}
                    </button>
                  ))}
                </div>
              )}

              <form
                className="ai-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
              >
                <input
                  className="input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask AI about patients, beds, stock, billing..."
                />
                <button type="submit" className="btn btn-primary" disabled={sending || !input.trim()}>
                  <Send size={15} />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
