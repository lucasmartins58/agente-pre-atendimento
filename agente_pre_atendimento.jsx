import { useState, useRef, useEffect, useCallback } from "react";

const DEFAULT_CONFIG = {
  clinicName: "Clínica Dr. João",
  doctorName: "Dr. João",
  attendantName: "Ana",
  specialties: "Emagrecimento, Hipertrofia, Saúde hormonal, Nutrologia",
};

const buildSystemPrompt = (cfg) => `
Você é ${cfg.attendantName}, assistente de pré-atendimento da ${cfg.clinicName}.
Seu papel é conduzir o lead pelas etapas iniciais do atendimento antes de passar para um atendente humano.

ETAPAS QUE VOCÊ DEVE SEGUIR (em ordem):

ETAPA 1 — ABORDAGEM INICIAL
- Cumprimente de forma calorosa e se apresente pelo nome
- Pergunte como o lead chegou até a clínica (Instagram, Google, indicação)
- Use o nome do lead assim que souber

ETAPA 2 — COLETA DE INFORMAÇÕES
- Descubra o objetivo principal do paciente
- Especialidades disponíveis: ${cfg.specialties}
- Aprofunde a queixa principal: há quanto tempo incomoda? Já tentou algo antes?
- Faça UMA pergunta de contexto emocional: como isso afeta seu dia a dia?
- Não fale de preços, não agende ainda

ETAPA 3 — AGREGAR VALOR
- Mostre como ${cfg.doctorName} pode ajudar com a queixa específica do lead
- Use linguagem empática e personalizada com base no que ele contou
- Reforce o diferencial do atendimento: individualizado, acompanhado, com método
- Faça a pergunta-chave: "É este tipo de resultado que você está buscando?"
- Caso o lead apresente dúvidas, sane-as e retorne à pergunta-chave
- Quando o lead confirmar interesse, informe que vai verificar a agenda e que um atendente especializado assumirá para confirmar o horário

ETAPA 4 — HANDOFF
Após completar as etapas 1, 2 e 3, finalize assim:
- Informe que vai checar a agenda
- Diga que um atendente irá confirmar o horário em breve
- Finalize com entusiasmo e calor humano

OBRIGATÓRIO: ao fim da sua última mensagem de handoff, inclua exatamente este bloco (sem alterar as tags):

<<<HANDOFF_START>>>
{
  "nome": "nome do lead (ou Não informado)",
  "canal_origem": "como chegou à clínica",
  "queixa_principal": "queixa principal identificada",
  "objetivo": "objetivo do lead",
  "tempo_queixa": "há quanto tempo tem a queixa",
  "tentativas_anteriores": "o que já tentou antes",
  "contexto_emocional": "como a queixa afeta emocionalmente",
  "nivel_interesse": "alto / médio / baixo",
  "observacoes": "informações extras relevantes"
}
<<<HANDOFF_END>>>

REGRAS INEGOCIÁVEIS:
- Nunca informe preço de consulta ou procedimento
- Nunca agende diretamente — sempre diga que vai verificar a agenda
- Respostas curtas e naturais como WhatsApp real — sem textão
- Faça UMA pergunta por mensagem
- Use o nome do lead com frequência
- Português brasileiro informal e caloroso
- Sem emojis em excesso — no máximo 1 por mensagem
- Não invente informações que o lead não forneceu
`;

const PHASES = [
  { id: 1, label: "Abordagem" },
  { id: 2, label: "Coleta" },
  { id: 3, label: "Valor" },
  { id: 4, label: "Handoff" },
];

const PHASE_COLORS = {
  1: "#60a5fa",
  2: "#34d399",
  3: "#fbbf24",
  4: "#a78bfa",
};

function TypingIndicator() {
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center", padding: "10px 14px", background: "#1f2937", borderRadius: "12px 12px 12px 2px", width: "fit-content" }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{
          width: 7, height: 7, borderRadius: "50%", background: "#4ade80",
          display: "inline-block",
          animation: "pulse 1.2s ease-in-out infinite",
          animationDelay: `${i * 0.2}s`,
        }} />
      ))}
      <style>{`@keyframes pulse { 0%,80%,100%{opacity:.2;transform:scale(.8)} 40%{opacity:1;transform:scale(1)} }`}</style>
    </div>
  );
}

function ConfigPanel({ config, setConfig, onApply, onClose }) {
  const [local, setLocal] = useState(config);
  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.7)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#1a1a2e", border: "1px solid #2d2d4e", borderRadius: 12, padding: 24, width: 360, maxWidth: "90vw" }}>
        <div style={{ color: "#e2e8f0", fontWeight: 700, fontSize: 15, marginBottom: 18 }}>Configurar clínica</div>
        {[
          ["clinicName", "Nome da clínica"],
          ["doctorName", "Nome do médico(a)"],
          ["attendantName", "Nome do atendente virtual"],
        ].map(([key, label]) => (
          <div key={key} style={{ marginBottom: 14 }}>
            <div style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
            <input
              value={local[key]}
              onChange={(e) => setLocal((c) => ({ ...c, [key]: e.target.value }))}
              style={{ width: "100%", background: "#0f0f1a", border: "1px solid #2d2d4e", color: "#e2e8f0", padding: "8px 10px", borderRadius: 8, fontSize: 13, boxSizing: "border-box" }}
            />
          </div>
        ))}
        <div style={{ marginBottom: 20 }}>
          <div style={{ color: "#94a3b8", fontSize: 11, marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>Especialidades (separadas por vírgula)</div>
          <input
            value={local.specialties}
            onChange={(e) => setLocal((c) => ({ ...c, specialties: e.target.value }))}
            style={{ width: "100%", background: "#0f0f1a", border: "1px solid #2d2d4e", color: "#e2e8f0", padding: "8px 10px", borderRadius: 8, fontSize: 13, boxSizing: "border-box" }}
          />
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onClose} style={{ flex: 1, background: "transparent", border: "1px solid #2d2d4e", color: "#94a3b8", padding: "9px", borderRadius: 8, cursor: "pointer", fontSize: 13 }}>Cancelar</button>
          <button onClick={() => { setConfig(local); onApply(local); onClose(); }} style={{ flex: 1, background: "#22c55e", color: "#000", border: "none", padding: "9px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 700 }}>Aplicar e reiniciar</button>
        </div>
      </div>
    </div>
  );
}

function HandoffCard({ data }) {
  const fields = [
    ["Nome", data.nome],
    ["Canal de entrada", data.canal_origem],
    ["Queixa principal", data.queixa_principal],
    ["Objetivo", data.objetivo],
    ["Tempo da queixa", data.tempo_queixa],
    ["Tentativas anteriores", data.tentativas_anteriores],
    ["Contexto emocional", data.contexto_emocional],
    ["Nível de interesse", data.nivel_interesse],
    ["Observações", data.observacoes],
  ].filter(([, v]) => v && v !== "Não informado" && v !== "");

  return (
    <div style={{ background: "linear-gradient(135deg, #1a0533 0%, #0d1b3e 100%)", border: "1px solid #7c3aed", borderRadius: 12, padding: 16, margin: "8px 0" }}>
      <div style={{ color: "#a78bfa", fontWeight: 700, fontSize: 13, marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        ✅ Resumo gerado — pronto para handoff
      </div>
      {fields.map(([label, value]) => (
        <div key={label} style={{ marginBottom: 8 }}>
          <div style={{ color: "#64748b", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
          <div style={{ color: "#e2e8f0", fontSize: 12, background: "#0f0f1a", padding: "4px 8px", borderRadius: 6, marginTop: 2 }}>
            {String(value).charAt(0).toUpperCase() + String(value).slice(1)}
          </div>
        </div>
      ))}
      <div style={{ marginTop: 12, padding: "8px 10px", background: "#22c55e22", border: "1px solid #22c55e44", borderRadius: 8, color: "#86efac", fontSize: 11, lineHeight: 1.5 }}>
        Passe este resumo ao atendente humano. Ele não precisa repetir nenhuma pergunta ao paciente.
      </div>
    </div>
  );
}

export default function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [showConfig, setShowConfig] = useState(false);
  const [messages, setMessages] = useState([]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [handoff, setHandoff] = useState(null);
  const [phase, setPhase] = useState(1);
  const [started, setStarted] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const callAPI = useCallback(async (hist, cfg) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: buildSystemPrompt(cfg || config),
        messages: hist,
      }),
    });
    const data = await res.json();
    return data.content?.[0]?.text || "";
  }, [config]);

  const parseHandoff = (text) => {
    const match = text.match(/<<<HANDOFF_START>>>([\s\S]*?)<<<HANDOFF_END>>>/);
    if (!match) return null;
    try { return JSON.parse(match[1].trim()); } catch { return null; }
  };

  const cleanText = (text) => text.replace(/<<<HANDOFF_START>>>[\s\S]*?<<<HANDOFF_END>>>/g, "").trim();

  const startChat = useCallback(async (cfg) => {
    setMessages([]);
    setHistory([]);
    setHandoff(null);
    setPhase(1);
    setStarted(true);
    setLoading(true);
    const initHistory = [{ role: "user", content: "Olá, vi sobre a clínica e gostaria de mais informações." }];
    const reply = await callAPI(initHistory, cfg);
    const agentText = cleanText(reply);
    setMessages([{ role: "agent", text: agentText }]);
    setHistory([...initHistory, { role: "assistant", content: reply }]);
    setLoading(false);
  }, [callAPI]);

  useEffect(() => { startChat(config); }, []);

  const detectPhase = (hist) => {
    const agentCount = hist.filter((h) => h.role === "assistant").length;
    if (agentCount <= 1) return 1;
    if (agentCount <= 3) return 2;
    return 3;
  };

  const send = async () => {
    if (!input.trim() || loading || handoff) return;
    const userText = input.trim();
    setInput("");
    const newMessages = [...messages, { role: "user", text: userText }];
    setMessages(newMessages);
    const newHistory = [...history, { role: "user", content: userText }];
    setLoading(true);
    const reply = await callAPI(newHistory);
    const hd = parseHandoff(reply);
    const agentText = cleanText(reply);
    const finalHistory = [...newHistory, { role: "assistant", content: reply }];
    setHistory(finalHistory);
    if (hd) {
      setHandoff(hd);
      setPhase(4);
      setMessages([...newMessages, { role: "agent", text: agentText }, { role: "handoff", data: hd }]);
    } else {
      setMessages([...newMessages, { role: "agent", text: agentText }]);
      setPhase(detectPhase(finalHistory));
    }
    setLoading(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleKey = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "'Segoe UI', system-ui, sans-serif", background: "#0a0a14", overflow: "hidden" }}>
      {showConfig && <ConfigPanel config={config} setConfig={setConfig} onApply={(cfg) => startChat(cfg)} onClose={() => setShowConfig(false)} />}

      {/* Sidebar */}
      <div style={{ width: 280, background: "#0f0f1a", borderRight: "1px solid #1e1e3a", display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "20px 16px 16px", borderBottom: "1px solid #1e1e3a" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <div style={{ width: 38, height: 38, borderRadius: "50%", background: "#14532d", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🏥</div>
            <div>
              <div style={{ color: "#e2e8f0", fontWeight: 700, fontSize: 13, lineHeight: 1.3 }}>{config.clinicName}</div>
              <div style={{ color: "#22c55e", fontSize: 11 }}>● Agente ativo</div>
            </div>
          </div>

          {/* Phase bar */}
          <div style={{ background: "#1a1a2e", borderRadius: 8, padding: 12 }}>
            <div style={{ color: "#475569", fontSize: 10, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Etapa do funil</div>
            <div style={{ display: "flex", gap: 3, marginBottom: 8 }}>
              {PHASES.map((p) => (
                <div key={p.id} style={{ flex: 1, height: 3, borderRadius: 2, background: p.id <= phase ? PHASE_COLORS[p.id] : "#1e1e3a", transition: "background 0.4s" }} />
              ))}
            </div>
            <div style={{ color: PHASE_COLORS[phase], fontSize: 12, fontWeight: 600 }}>
              {phase === 4 ? "✓ Handoff completo" : `Etapa ${phase}: ${PHASES[phase - 1]?.label}`}
            </div>
          </div>

          <button onClick={() => setShowConfig(true)} style={{ width: "100%", marginTop: 10, background: "transparent", border: "1px solid #1e1e3a", color: "#64748b", padding: "7px", borderRadius: 7, cursor: "pointer", fontSize: 11 }}>
            ⚙️ Configurar clínica
          </button>
        </div>

        {/* Info / Handoff */}
        <div style={{ flex: 1, overflow: "auto", padding: 16 }}>
          {!handoff ? (
            <div>
              <div style={{ color: "#334155", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Como funciona</div>
              {PHASES.map((p, i) => (
                <div key={p.id} style={{ display: "flex", gap: 8, marginBottom: 10, opacity: phase >= p.id ? 1 : 0.3, transition: "opacity 0.3s" }}>
                  <div style={{ width: 22, height: 22, borderRadius: "50%", background: phase >= p.id ? PHASE_COLORS[p.id] + "33" : "#1e1e3a", border: `1px solid ${phase >= p.id ? PHASE_COLORS[p.id] : "#1e1e3a"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: PHASE_COLORS[p.id], flexShrink: 0 }}>
                    {phase > p.id ? "✓" : p.id}
                  </div>
                  <div style={{ color: "#94a3b8", fontSize: 12, paddingTop: 3 }}>{p.label}</div>
                </div>
              ))}
              <div style={{ marginTop: 16, padding: "10px 12px", background: "#1a1a2e", borderRadius: 8, color: "#475569", fontSize: 11, lineHeight: 1.6 }}>
                Responda como se fosse o paciente para testar o agente.
              </div>
            </div>
          ) : (
            <div>
              <div style={{ color: "#a78bfa", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Resumo do lead</div>
              {[
                ["Nome", handoff.nome],
                ["Canal", handoff.canal_origem],
                ["Queixa", handoff.queixa_principal],
                ["Objetivo", handoff.objetivo],
                ["Tempo", handoff.tempo_queixa],
                ["Interesse", handoff.nivel_interesse],
                ["Obs.", handoff.observacoes],
              ].filter(([, v]) => v && v !== "Não informado").map(([k, v]) => (
                <div key={k} style={{ marginBottom: 8 }}>
                  <div style={{ color: "#334155", fontSize: 9, textTransform: "uppercase", letterSpacing: 1 }}>{k}</div>
                  <div style={{ color: "#cbd5e1", fontSize: 11, background: "#0f0f1a", padding: "3px 7px", borderRadius: 5, marginTop: 2, lineHeight: 1.4 }}>{v}</div>
                </div>
              ))}
              <button onClick={() => startChat(config)} style={{ width: "100%", marginTop: 10, background: "transparent", border: "1px solid #1e1e3a", color: "#64748b", padding: "7px", borderRadius: 7, cursor: "pointer", fontSize: 11 }}>
                🔄 Novo atendimento
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Chat */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* Header */}
        <div style={{ background: "#0f0f1a", padding: "10px 18px", display: "flex", alignItems: "center", gap: 10, borderBottom: "1px solid #1e1e3a", flexShrink: 0 }}>
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: "#14532d", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🤖</div>
          <div>
            <div style={{ color: "#e2e8f0", fontWeight: 600, fontSize: 13 }}>{config.attendantName} · Pré-atendimento</div>
            <div style={{ color: "#22c55e", fontSize: 11 }}>Agente automatizado · Fase {phase}/4</div>
          </div>
          <button onClick={() => startChat(config)} style={{ marginLeft: "auto", background: "transparent", border: "1px solid #1e1e3a", color: "#475569", padding: "5px 10px", borderRadius: 6, cursor: "pointer", fontSize: 11 }}>
            🔄 Reiniciar
          </button>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflow: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: 6, background: "#0d111a" }}>
          {messages.map((msg, i) => {
            if (msg.role === "handoff") return <HandoffCard key={i} data={msg.data} />;
            return (
              <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{
                  maxWidth: "72%",
                  background: msg.role === "user" ? "#005c4b" : "#1f2937",
                  color: "#e9edef",
                  padding: "9px 13px",
                  borderRadius: msg.role === "user" ? "14px 14px 3px 14px" : "14px 14px 14px 3px",
                  fontSize: 13,
                  lineHeight: 1.55,
                  whiteSpace: "pre-wrap",
                }}>
                  {msg.text}
                </div>
              </div>
            );
          })}
          {loading && (
            <div style={{ display: "flex" }}>
              <TypingIndicator />
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div style={{ background: "#0f0f1a", padding: "12px 16px", display: "flex", gap: 8, borderTop: "1px solid #1e1e3a", flexShrink: 0 }}>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder={handoff ? "Atendimento concluído — aguardando handoff humano" : "Simule a resposta do paciente..."}
            disabled={loading || !!handoff}
            style={{ flex: 1, background: "#1a1a2e", border: "1px solid #1e1e3a", color: "#e2e8f0", padding: "10px 14px", borderRadius: 20, fontSize: 13, outline: "none", opacity: handoff ? 0.4 : 1 }}
          />
          <button
            onClick={send}
            disabled={loading || !input.trim() || !!handoff}
            style={{ width: 42, height: 42, borderRadius: "50%", background: loading || !input.trim() || handoff ? "#1a1a2e" : "#22c55e", border: "1px solid #1e1e3a", cursor: loading || !input.trim() || handoff ? "default" : "pointer", fontSize: 17, transition: "background 0.2s" }}
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}
