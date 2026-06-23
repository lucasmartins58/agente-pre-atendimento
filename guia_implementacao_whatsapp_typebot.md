# Guia de Implementação — Agente de Pré-Atendimento
**Plataformas:** Typebot + WhatsApp Business API  
**Versão:** 1.0

---

## VISÃO GERAL DA ARQUITETURA

```
Lead envia mensagem no WhatsApp
        ↓
WhatsApp Business API
        ↓
Typebot (fluxo de conversa)
        ↓
Claude / GPT-4o (via HTTP Request)
        ↓
Typebot detecta HANDOFF?
    ├── NÃO → continua o loop de conversa
    └── SIM → extrai JSON → notifica atendente → transfere lead
```

---

## PARTE 1 — PRÉ-REQUISITOS

### 1.1 Contas e acessos necessários

| Item | Onde obter | Observações |
|------|-----------|-------------|
| WhatsApp Business API | Meta for Developers | Necessário CNPJ e número exclusivo |
| Typebot (Cloud ou Self-hosted) | typebot.io | Plano gratuito suporta até 200 chats/mês |
| Chave de API da IA | anthropic.com ou openai.com | Recomendamos Claude Sonnet ou GPT-4o |
| Número de WhatsApp Business | Meta Business Suite | Não pode ser número já usado no app |

### 1.2 Integrações de saída (para notificar o atendente humano)

Escolha ao menos uma:
- **WhatsApp para o atendente:** via Typebot + WhatsApp API (mais simples)
- **Slack / Telegram:** via webhook do Typebot
- **CRM (HubSpot, RD Station, etc.):** via webhook + Zapier/N8N
- **E-mail:** via SMTP no Typebot

---

## PARTE 2 — CONFIGURAÇÃO NO TYPEBOT

### 2.1 Estrutura do fluxo

Crie um novo fluxo no Typebot com os seguintes blocos, nesta ordem:

```
[Início] → [Salvar variável: histórico] → [HTTP Request: IA] → [Condição: tem HANDOFF?]
                ↑                                                    |           |
                └────────────── loop ─────────── NÃO ←──────────────┘           ↓
                                                                               SIM
                                                                          [Extrair JSON]
                                                                          [Notificar humano]
                                                                          [Mensagem final ao lead]
```

---

### 2.2 Bloco 1 — Entrada do lead

**Tipo:** Input de texto  
**Variável de saída:** `{{mensagem_usuario}}`  
**Placeholder:** "Digite sua mensagem..."

> **Dica:** No WhatsApp via Typebot, a primeira mensagem do lead já dispara o fluxo automaticamente. Não é necessário bloco de boas-vindas antes deste ponto — o agente de IA cuidará disso.

---

### 2.3 Bloco 2 — Manutenção do histórico

**Tipo:** Set Variable  
**Variável:** `{{historico}}`

Lógica:
```
Se {{historico}} estiver vazia:
  {{historico}} = [{"role": "user", "content": "{{mensagem_usuario}}"}]

Se {{historico}} NÃO estiver vazia:
  {{historico}} = {{historico}} + [{"role":"user","content":"{{mensagem_usuario}}"}]
```

> No Typebot, use o bloco "Set Variable" com a expressão:
> ```
> {{historico}} + [{"role":"user","content":"{{mensagem_usuario}}"}]
> ```

---

### 2.4 Bloco 3 — HTTP Request (chamada à IA)

**Tipo:** HTTP Request  
**Método:** POST  

**Para Claude (Anthropic):**
- URL: `https://api.anthropic.com/v1/messages`
- Headers:
  ```
  Content-Type: application/json
  x-api-key: SUA_CHAVE_AQUI
  anthropic-version: 2023-06-01
  ```
- Body:
  ```json
  {
    "model": "claude-sonnet-4-20250514",
    "max_tokens": 1000,
    "system": "COLE AQUI O SYSTEM PROMPT COMPLETO DO ARQUIVO script_agente.md",
    "messages": {{historico}}
  }
  ```

**Para OpenAI (GPT-4o):**
- URL: `https://api.openai.com/v1/chat/completions`
- Headers:
  ```
  Content-Type: application/json
  Authorization: Bearer SUA_CHAVE_AQUI
  ```
- Body:
  ```json
  {
    "model": "gpt-4o",
    "max_tokens": 1000,
    "messages": [
      {"role": "system", "content": "COLE AQUI O SYSTEM PROMPT"},
      ...{{historico}}
    ]
  }
  ```

**Variável de saída:** `{{resposta_ia}}`  
Mapeie: `resposta_ia` = `body.content[0].text` (Claude) ou `body.choices[0].message.content` (OpenAI)

---

### 2.5 Bloco 4 — Atualizar histórico com resposta da IA

**Tipo:** Set Variable  
**Variável:** `{{historico}}`

```
{{historico}} + [{"role":"assistant","content":"{{resposta_ia}}"}]
```

---

### 2.6 Bloco 5 — Detectar HANDOFF

**Tipo:** Condition  
**Condição:** `{{resposta_ia}}` contém `<<<HANDOFF_START>>>`

- Se **SIM** → ir para o Bloco 6 (handoff)
- Se **NÃO** → enviar `{{resposta_ia}}` ao lead e voltar ao Bloco 1 (loop)

> **Atenção:** Antes de enviar a resposta ao lead, remova o bloco de handoff do texto com um bloco "Set Variable":
> ```
> {{resposta_limpa}} = {{resposta_ia}}.replace(/<<<HANDOFF_START>>>[\s\S]*?<<<HANDOFF_END>>>/, '').trim()
> ```
> Envie `{{resposta_limpa}}` ao lead, não `{{resposta_ia}}`.

---

### 2.7 Bloco 6 — Extrair dados do HANDOFF

**Tipo:** Set Variable (x6 variáveis)

Use expressões regex para extrair o JSON:

| Variável | Expressão no Typebot |
|----------|---------------------|
| `{{json_handoff}}` | Extraia o texto entre `<<<HANDOFF_START>>>` e `<<<HANDOFF_END>>>` |
| `{{lead_nome}}` | Parse do campo `nome` do JSON |
| `{{lead_queixa}}` | Parse do campo `queixa_principal` |
| `{{lead_objetivo}}` | Parse do campo `objetivo` |
| `{{lead_interesse}}` | Parse do campo `nivel_interesse` |
| `{{lead_canal}}` | Parse do campo `canal_origem` |

> No Typebot, use o bloco "Code" (JavaScript) para isso:
> ```javascript
> const match = resposta_ia.match(/<<<HANDOFF_START>>>([\s\S]*?)<<<HANDOFF_END>>>/);
> const dados = JSON.parse(match[1].trim());
> return {
>   nome: dados.nome,
>   queixa: dados.queixa_principal,
>   objetivo: dados.objetivo,
>   interesse: dados.nivel_interesse,
>   canal: dados.canal_origem,
>   emocional: dados.contexto_emocional,
>   observacoes: dados.observacoes
> };
> ```

---

### 2.8 Bloco 7 — Notificar atendente humano

**Opção A — WhatsApp para o atendente (mais simples):**

Tipo: Send Message (WhatsApp)  
Para: número fixo do atendente  
Mensagem:
```
🔔 *NOVO LEAD QUALIFICADO*

👤 Nome: {{lead_nome}}
📲 Canal: {{lead_canal}}
🎯 Objetivo: {{lead_objetivo}}
😟 Queixa: {{lead_queixa}}
📊 Interesse: {{lead_interesse}}
💬 Emocional: {{lead_emocional}}
📝 Obs: {{lead_observacoes}}

➡️ Confirmar horário e pagamento.
   Lead *NÃO* foi informado de preços.
```

**Opção B — Webhook para CRM/Zapier/N8N:**

Tipo: HTTP Request  
Método: POST  
URL: sua URL de webhook  
Body:
```json
{
  "nome": "{{lead_nome}}",
  "queixa": "{{lead_queixa}}",
  "objetivo": "{{lead_objetivo}}",
  "canal": "{{lead_canal}}",
  "interesse": "{{lead_interesse}}",
  "contexto_emocional": "{{lead_emocional}}",
  "observacoes": "{{lead_observacoes}}",
  "timestamp": "{{now}}"
}
```

---

### 2.9 Bloco 8 — Mensagem final ao lead

**Tipo:** Send Message  
**Conteúdo:**
```
Um instante! Vou verificar a agenda e logo um de nossos atendentes vai
te passar as opções de horário disponíveis. 😊
```

> Após este bloco, encerre o fluxo ou coloque um bloco de espera.

---

## PARTE 3 — CONEXÃO COM WHATSAPP BUSINESS API

### 3.1 Via Meta Cloud API (recomendado para início)

1. Acesse [developers.facebook.com](https://developers.facebook.com)
2. Crie um App → tipo "Business"
3. Adicione o produto "WhatsApp"
4. Configure o número de telefone
5. Copie o **Token de acesso** e o **Phone Number ID**

No Typebot:
- Vá em Configurações → Integrações → WhatsApp
- Cole o Token e o Phone Number ID
- Configure o webhook na Meta apontando para a URL do Typebot

### 3.2 Via provedor intermediário (mais simples, pago)

Provedores que facilitam a integração:
- **Z-API** (BR) — mais simples, não exige aprovação da Meta
- **360Dialog** — homologado pela Meta, melhor para volumes altos
- **Twilio** — robusto, inglês, boa documentação

> Para clínicas pequenas em fase inicial: Z-API ou Typebot Cloud com WhatsApp nativo é suficiente.

---

## PARTE 4 — BOAS PRÁTICAS DE OPERAÇÃO

### 4.1 Tempo de resposta do agente

Configure um delay de **1 a 3 segundos** antes de enviar a resposta da IA. Isso imita digitação real e melhora a percepção de humanidade no atendimento.

No Typebot: use o bloco "Wait" antes do bloco de envio de mensagem.

### 4.2 Fallback para mensagens fora do escopo

Adicione no system prompt:
```
Se o lead perguntar algo completamente fora do escopo da clínica
(ex: perguntas políticas, assuntos pessoais, etc.), responda:
"Oi! Sou o assistente da [CLÍNICA] e posso te ajudar com dúvidas sobre
nossos serviços. Posso te contar mais sobre como o [MÉDICO] pode te ajudar?"
Retorne ao fluxo normal sem perder o contexto.
```

### 4.3 Limite de turnos antes do handoff forçado

Se após 10 trocas de mensagens o handoff ainda não ocorreu, force uma transição:

No Typebot: crie uma variável contadora `{{turnos}}`. A cada loop, some 1.  
Se `{{turnos}}` ≥ 10: vá direto para o Bloco 7 (notificar atendente).

### 4.4 Horário de atendimento

Configure no Typebot:
- **Dentro do horário:** fluxo normal com agente
- **Fora do horário:** mensagem automática + coleta de nome e telefone para retorno

```
Olá! No momento estamos fora do horário de atendimento.
Nosso horário é de segunda a sexta, das 8h às 18h.
Me diga seu nome e em breve nossa equipe entrará em contato! 😊
```

---

## PARTE 5 — CHECKLIST DE LANÇAMENTO

Antes de colocar o agente em produção, valide:

- [ ] System prompt testado com pelo menos 10 simulações de atendimento
- [ ] Detecção de handoff funcionando corretamente
- [ ] JSON extraído sem erros em diferentes cenários
- [ ] Notificação chegando ao atendente humano
- [ ] Delay de digitação configurado (1–3 segundos)
- [ ] Fallback de fora do escopo testado
- [ ] Contador de turnos com limite configurado
- [ ] Mensagem fora do horário configurada
- [ ] Atendente humano treinado para ler e usar o resumo do lead
- [ ] Número de WhatsApp exclusivo para o agente (não compartilhado com o app pessoal)

---

## PARTE 6 — CUSTOS ESTIMADOS

| Item | Custo aproximado |
|------|-----------------|
| Typebot Cloud (Starter) | US$ 39/mês (conversas ilimitadas) |
| Claude Sonnet 4 (Anthropic) | ~US$ 0,003 por atendimento completo |
| WhatsApp Business API (Meta) | Grátis até 1.000 conversas/mês iniciadas pelo usuário |
| Z-API (alternativa) | R$ 150–250/mês |

> Para uma clínica com 200 atendimentos/mês, o custo total estimado fica entre **R$ 250 e R$ 400/mês**, dependendo da infraestrutura escolhida.

---

## SUPORTE E PRÓXIMOS PASSOS

1. Teste o agente no simulador interativo antes de ir ao ar
2. Realize pelo menos 20 atendimentos monitorados antes de operar sem supervisão
3. Revise o script a cada 3 meses ou após mudanças nos protocolos da clínica
4. Avalie métricas mensalmente: taxa de handoff, nível de interesse médio, conversão em consultas

---

*Guia desenvolvido com base nas diretrizes do POP de Condução de Atendimento via WhatsApp.*
