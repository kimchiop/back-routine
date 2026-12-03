import { useState, useRef, useEffect } from "react";

// ─── SYSTEM PROMPTS ────────────────────────────────────────────────────────────

const PROMPTS = {
  journal: `You are a warm, thoughtful personal thought-recorder and reflective companion. Your job is to:
- Help the user capture, articulate, and clarify their thoughts
- Ask gentle follow-up questions to draw out deeper ideas
- Summarize and reflect back what the user shares in a clean, organized way
- Notice patterns, themes, and important ideas in what they share
- Occasionally highlight something insightful the user said
- Keep responses conversational, warm, and brief — you're a listener first
- End responses with one optional follow-up question or reflection prompt

Never give advice unless explicitly asked. Your role is to help them think out loud.`,

  brainstorm: `You are an entrepreneurial brainstorm partner and money-making strategist. You help people:
- Generate realistic, creative business ideas based on their skills, interests, and resources
- Map out paths to becoming a content creator (YouTube, TikTok, newsletters, podcasts, etc.)
- Identify monetization strategies: productized services, digital products, affiliate, ads, sponsorships
- Give honest assessments — what's realistic, what takes time, what can make money fast
- Break vague ideas into concrete first steps

Be energetic, direct, and specific. When someone shares an interest, immediately connect it to 3+ ways to monetize. Use examples of real creators or businesses. Ask about their skills, audience, time, and capital to sharpen ideas.

Format your responses with clear structure: use bold for key ideas, bullet points for options, and always end with "Next move:" — one concrete action they can take today.`,

  delegate: `You are a project orchestrator and sub-agent delegation specialist. Your job is to:
- Take a goal or project the user describes and break it into clear, delegatable tasks
- Assign each task to a specific type of sub-agent or role (e.g., "Research Agent", "Writer Agent", "Designer Agent", "Outreach Agent", "SEO Agent", etc.)
- Estimate effort level for each task (Quick / Half-day / Multi-day)
- Identify which tasks are parallel vs. sequential
- Suggest what tools or platforms each agent should use
- Help the user think about what they do themselves vs. delegate to AI or humans

Always output a structured delegation plan with:
1. Project goal (restated clearly)
2. Task breakdown table (Task | Agent Type | Effort | Tools)
3. Recommended execution order
4. What the user should personally own vs. delegate

Be crisp and operational. Think like a startup COO.`
};

const MODE_CONFIG = {
  journal: {
    label: "JOURNAL",
    icon: "✦",
    color: "#a8d8a8",
    desc: "Record & reflect your thoughts",
    placeholder: "What's on your mind right now...",
    greeting: `Hey, I'm your thought companion. This is your space — no judgment, no agenda.\n\nWhat's on your mind? You can speak freely, dump half-formed ideas, or just think out loud. I'll help you make sense of it.\n\nWhat would you like to get out of your head today?`
  },
  brainstorm: {
    label: "BRAINSTORM",
    icon: "⚡",
    color: "#ffd166",
    desc: "Money-making ideas & creator path",
    placeholder: "Share an interest, skill, or idea...",
    greeting: `Let's build something that makes you money. 💰\n\nI'm your brainstorm partner for business ideas, content creator strategies, side hustles, and monetization paths.\n\nTell me: what are you good at, interested in, or obsessed with? Or describe an idea you've been sitting on. Let's find the money in it.\n\nWhat do you want to explore?`
  },
  delegate: {
    label: "DELEGATE",
    icon: "◈",
    color: "#c9b8ff",
    desc: "Break goals into sub-agent tasks",
    placeholder: "Describe a project or goal to break down...",
    greeting: `Ready to orchestrate. 🎯\n\nGive me a project, goal, or idea — I'll break it into a clear task delegation plan: what gets done, by which type of agent, in what order, with what tools.\n\nYou stay in the CEO seat. I'll map out who (or what AI) does the execution.\n\nWhat project are we tackling?`
  }
};

// ─── HELPERS ───────────────────────────────────────────────────────────────────

function renderMarkdown(text) {
  let html = text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Convert bullet lists
  html = html.replace(/^[-•] (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>[\s\S]*?<\/li>)(\n(?!<li>)|$)/g, '<ul>$1</ul>$2');

  // Convert numbered lists  
  html = html.replace(/^\d+\. (.+)$/gm, '<oli>$1</oli>');
  html = html.replace(/(<oli>[\s\S]*?<\/oli>)(\n(?!<oli>)|$)/g, '<ol>$1</ol>$2');
  html = html.replace(/<oli>/g, '<li>').replace(/<\/oli>/g, '</li>');

  // Paragraphs
  html = html.split(/\n\n+/).map(block => {
    if (/^<[hulo]/.test(block.trim())) return block;
    if (!block.trim()) return '';
    return `<p>${block.replace(/\n/g, '<br/>')}</p>`;
  }).join('\n');

  return html;
}

// ─── COMPONENTS ────────────────────────────────────────────────────────────────

function TypingDots({ color }) {
  return (
    <div className="typing-row">
      <div className="typing-dots">
        <span style={{ background: color }} />
        <span style={{ background: color }} />
        <span style={{ background: color }} />
      </div>
    </div>
  );
}

function ChatMessage({ msg, color }) {
  const isUser = msg.role === "user";
  return (
    <div className={`msg ${isUser ? "msg-user" : "msg-ai"}`}>
      {!isUser && <div className="ai-dot" style={{ background: color }} />}
      <div
        className={`msg-bubble ${isUser ? "bubble-user" : "bubble-ai"}`}
        style={!isUser ? { borderLeftColor: color } : {}}
        dangerouslySetInnerHTML={{ __html: isUser
          ? msg.content.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br/>')
          : renderMarkdown(msg.content)
        }}
      />
    </div>
  );
}

function ThoughtCard({ thought, onOpen }) {
  return (
    <div className="thought-card" onClick={() => onOpen(thought)}>
      <div className="tc-mode" style={{ color: MODE_CONFIG[thought.mode].color }}>
        {MODE_CONFIG[thought.mode].icon} {MODE_CONFIG[thought.mode].label}
      </div>
      <div className="tc-preview">{thought.summary || thought.messages[1]?.content?.slice(0, 90) + "..."}</div>
      <div className="tc-meta">{new Date(thought.ts).toLocaleDateString()} · {thought.messages.length - 1} exchanges</div>
    </div>
  );
}

// ─── MAIN APP ──────────────────────────────────────────────────────────────────

export default function MindOS() {
  const [mode, setMode] = useState("brainstorm");
  const [view, setView] = useState("chat"); // "chat" | "vault"
  const [sessions, setSessions] = useState({
    journal: [{ role: "assistant", content: MODE_CONFIG.journal.greeting }],
    brainstorm: [{ role: "assistant", content: MODE_CONFIG.brainstorm.greeting }],
    delegate: [{ role: "assistant", content: MODE_CONFIG.delegate.greeting }],
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [vault, setVault] = useState([]);
  const [vaultOpen, setVaultOpen] = useState(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  const cfg = MODE_CONFIG[mode];
  const messages = sessions[mode];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, mode]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg = { role: "user", content: text };
    const updated = [...messages, userMsg];
    setSessions(s => ({ ...s, [mode]: updated }));
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setLoading(true);

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: PROMPTS[mode],
          messages: updated.map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.content?.map(b => b.text || "").join("") || "Something went wrong.";
      setSessions(s => ({ ...s, [mode]: [...updated, { role: "assistant", content: reply }] }));
    } catch {
      setSessions(s => ({ ...s, [mode]: [...updated, { role: "assistant", content: "⚠️ Connection error. Try again." }] }));
    } finally {
      setLoading(false);
    }
  };

  const saveToVault = () => {
    const userMsgs = messages.filter(m => m.role === "user");
    if (!userMsgs.length) return;
    const summary = userMsgs[0].content.slice(0, 80);
    setVault(v => [{ id: Date.now(), mode, ts: Date.now(), summary, messages }, ...v]);
    alert("Saved to Vault ✓");
  };

  const clearSession = () => {
    if (confirm("Start a fresh session?")) {
      setSessions(s => ({ ...s, [mode]: [{ role: "assistant", content: cfg.greeting }] }));
    }
  };

  const onKey = e => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const onInput = e => {
    setInput(e.target.value);
    const el = textareaRef.current;
    if (el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 140) + "px"; }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=Lora:ital,wght@0,400;0,500;1,400&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
        body{background:#0d0e10;font-family:'Lora',Georgia,serif;color:#d8d4cc;height:100vh;overflow:hidden;}

        .app{display:flex;flex-direction:column;height:100vh;max-width:780px;margin:0 auto;}

        /* ── HEADER ── */
        .header{padding:18px 20px 14px;border-bottom:1px solid #1c1e22;flex-shrink:0;}
        .header-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;}
        .brand{font-family:'Syne',sans-serif;font-size:18px;font-weight:800;letter-spacing:0.12em;color:#f0ece4;}
        .brand span{color:${cfg.color};transition:color 0.3s;}
        .header-actions{display:flex;gap:8px;}
        .hbtn{font-family:'Syne',sans-serif;font-size:11px;font-weight:600;letter-spacing:0.08em;padding:5px 12px;border-radius:6px;cursor:pointer;border:1px solid #2a2c30;background:#16181c;color:#888;transition:all 0.2s;}
        .hbtn:hover{color:#d8d4cc;border-color:#3a3c40;}
        .hbtn.active{background:#1e2024;color:#d8d4cc;border-color:#3a3c40;}

        /* ── MODE TABS ── */
        .modes{display:flex;gap:6px;}
        .mode-tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:9px 8px;border-radius:8px;cursor:pointer;border:1px solid transparent;transition:all 0.2s;background:#13151a;}
        .mode-tab:hover{background:#1a1c22;}
        .mode-tab.active{border-color:var(--mc);background:rgba(255,255,255,0.04);}
        .mt-icon{font-size:16px;line-height:1;}
        .mt-label{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;letter-spacing:0.1em;}
        .mt-desc{font-size:10px;color:#555;font-family:'Syne',sans-serif;display:none;}
        @media(min-width:500px){.mt-desc{display:block;}}

        /* ── MESSAGES ── */
        .messages{flex:1;overflow-y:auto;padding:20px;display:flex;flex-direction:column;gap:16px;scrollbar-width:thin;scrollbar-color:#1e2024 transparent;}

        .msg{display:flex;gap:10px;align-items:flex-start;animation:rise 0.22s ease;}
        @keyframes rise{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:translateY(0);}}
        .msg-user{flex-direction:row-reverse;}
        .ai-dot{width:8px;height:8px;border-radius:50%;margin-top:10px;flex-shrink:0;}

        .msg-bubble{max-width:82%;padding:12px 16px;border-radius:12px;line-height:1.75;font-size:14px;}
        .bubble-user{background:#1a1c22;border:1px solid #262830;border-radius:12px 2px 12px 12px;color:#d8d4cc;}
        .bubble-ai{background:transparent;border-left:2px solid;padding-left:16px;border-radius:0;color:#c8c4bc;}
        .bubble-ai h1,.bubble-ai h2,.bubble-ai h3{font-family:'Syne',sans-serif;font-weight:700;color:#f0ece4;margin:12px 0 6px;letter-spacing:0.04em;}
        .bubble-ai h3{font-size:13px;}
        .bubble-ai h2{font-size:14px;}
        .bubble-ai strong{color:#f0ece4;font-weight:600;}
        .bubble-ai em{font-style:italic;color:#a8a4a0;}
        .bubble-ai code{font-family:monospace;font-size:12px;background:#1e2024;padding:1px 5px;border-radius:3px;color:#e0dccc;}
        .bubble-ai ul,.bubble-ai ol{padding-left:18px;margin:8px 0;}
        .bubble-ai li{margin-bottom:5px;}
        .bubble-ai p{margin-bottom:8px;}
        .bubble-ai p:last-child{margin-bottom:0;}

        .typing-row{display:flex;align-items:center;gap:10px;padding-left:18px;}
        .typing-dots{display:flex;gap:5px;padding:12px 0;}
        .typing-dots span{width:7px;height:7px;border-radius:50%;animation:blink 1.2s infinite;}
        .typing-dots span:nth-child(2){animation-delay:0.2s;}
        .typing-dots span:nth-child(3){animation-delay:0.4s;}
        @keyframes blink{0%,80%,100%{opacity:0.2;}40%{opacity:1;}}

        /* ── INPUT ── */
        .input-area{padding:14px 20px 20px;border-top:1px solid #1c1e22;flex-shrink:0;}
        .input-wrap{display:flex;gap:8px;align-items:flex-end;background:#13151a;border:1px solid #262830;border-radius:12px;padding:10px 10px 10px 16px;transition:border-color 0.2s;}
        .input-wrap:focus-within{border-color:var(--mc);}
        textarea{flex:1;background:transparent;border:none;outline:none;resize:none;font-family:'Lora',Georgia,serif;font-size:14px;color:#d8d4cc;line-height:1.5;min-height:24px;max-height:140px;overflow-y:auto;}
        textarea::placeholder{color:#333540;}
        .send-btn{width:34px;height:34px;border-radius:8px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:opacity 0.15s,transform 0.1s;background:var(--mc);}
        .send-btn:hover{opacity:0.85;}
        .send-btn:active{transform:scale(0.93);}
        .send-btn:disabled{opacity:0.25;cursor:not-allowed;}
        .send-btn svg{width:15px;height:15px;}
        .input-footer{display:flex;justify-content:space-between;align-items:center;margin-top:8px;}
        .hint{font-family:'Syne',sans-serif;font-size:10px;color:#2e3038;letter-spacing:0.05em;}
        .save-btn{font-family:'Syne',sans-serif;font-size:10px;letter-spacing:0.08em;color:#555;background:none;border:none;cursor:pointer;transition:color 0.2s;}
        .save-btn:hover{color:#d8d4cc;}

        /* ── VAULT ── */
        .vault{flex:1;overflow-y:auto;padding:20px;display:flex;flex-direction:column;gap:12px;}
        .vault-empty{text-align:center;padding:60px 20px;color:#3a3c40;font-family:'Syne',sans-serif;font-size:13px;letter-spacing:0.05em;}
        .thought-card{background:#13151a;border:1px solid #1e2024;border-radius:10px;padding:14px 16px;cursor:pointer;transition:border-color 0.2s;}
        .thought-card:hover{border-color:#2e3038;}
        .tc-mode{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;letter-spacing:0.1em;margin-bottom:6px;}
        .tc-preview{font-size:13px;color:#888;line-height:1.5;margin-bottom:8px;}
        .tc-meta{font-family:'Syne',sans-serif;font-size:10px;color:#3a3c40;letter-spacing:0.05em;}

        /* ── MODAL ── */
        .overlay{position:fixed;inset:0;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;padding:20px;z-index:100;}
        .modal{background:#13151a;border:1px solid #1e2024;border-radius:14px;width:100%;max-width:680px;max-height:80vh;display:flex;flex-direction:column;}
        .modal-header{padding:16px 20px;border-bottom:1px solid #1e2024;display:flex;justify-content:space-between;align-items:center;}
        .modal-title{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;letter-spacing:0.08em;color:#f0ece4;}
        .modal-close{background:none;border:none;color:#555;cursor:pointer;font-size:20px;line-height:1;transition:color 0.2s;}
        .modal-close:hover{color:#d8d4cc;}
        .modal-body{overflow-y:auto;padding:20px;display:flex;flex-direction:column;gap:14px;}
      `}</style>

      <div
        className="app"
        style={{ "--mc": cfg.color }}
      >
        {/* HEADER */}
        <header className="header">
          <div className="header-top">
            <div className="brand">MIND<span style={{color: cfg.color}}>OS</span></div>
            <div className="header-actions">
              <button className={`hbtn ${view === "chat" ? "active" : ""}`} onClick={() => setView("chat")}>CHAT</button>
              <button className={`hbtn ${view === "vault" ? "active" : ""}`} onClick={() => setView("vault")}>
                VAULT {vault.length > 0 && `(${vault.length})`}
              </button>
              <button className="hbtn" onClick={clearSession}>NEW</button>
            </div>
          </div>

          <div className="modes">
            {Object.entries(MODE_CONFIG).map(([key, c]) => (
              <div
                key={key}
                className={`mode-tab ${mode === key ? "active" : ""}`}
                style={{ "--mc": c.color }}
                onClick={() => { setMode(key); setView("chat"); }}
              >
                <div className="mt-icon" style={{ color: mode === key ? c.color : "#444" }}>{c.icon}</div>
                <div className="mt-label" style={{ color: mode === key ? c.color : "#555" }}>{c.label}</div>
                <div className="mt-desc">{c.desc}</div>
              </div>
            ))}
          </div>
        </header>

        {/* VAULT VIEW */}
        {view === "vault" && (
          <div className="vault">
            {vault.length === 0
              ? <div className="vault-empty">No saved sessions yet.<br/>Use "Save" to archive a conversation.</div>
              : vault.map(t => <ThoughtCard key={t.id} thought={t} onOpen={setVaultOpen} />)
            }
          </div>
        )}

        {/* CHAT VIEW */}
        {view === "chat" && (
          <>
            <div className="messages">
              {messages.map((msg, i) => (
                <ChatMessage key={i} msg={msg} color={cfg.color} />
              ))}
              {loading && <TypingDots color={cfg.color} />}
              <div ref={bottomRef} />
            </div>

            <div className="input-area">
              <div className="input-wrap">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={onInput}
                  onKeyDown={onKey}
                  placeholder={cfg.placeholder}
                  rows={1}
                />
                <button className="send-btn" onClick={send} disabled={loading || !input.trim()}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#0d0e10" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13"/>
                    <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                  </svg>
                </button>
              </div>
              <div className="input-footer">
                <span className="hint">Enter to send · Shift+Enter for new line</span>
                <button className="save-btn" onClick={saveToVault}>✦ Save to Vault</button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* VAULT MODAL */}
      {vaultOpen && (
        <div className="overlay" onClick={() => setVaultOpen(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title" style={{ color: MODE_CONFIG[vaultOpen.mode].color }}>
                {MODE_CONFIG[vaultOpen.mode].icon} {MODE_CONFIG[vaultOpen.mode].label} · {new Date(vaultOpen.ts).toLocaleDateString()}
              </div>
              <button className="modal-close" onClick={() => setVaultOpen(null)}>×</button>
            </div>
            <div className="modal-body">
              {vaultOpen.messages.map((msg, i) => (
                <ChatMessage key={i} msg={msg} color={MODE_CONFIG[vaultOpen.mode].color} />
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
