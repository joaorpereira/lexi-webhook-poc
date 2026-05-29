# Lexi Webhook PoC

Prova de conceito de uma API **não-bloqueante** para receber webhooks do WhatsApp (Meta), desacoplar o processamento do LLM e simular o envio da resposta final ao usuário.

Contexto: a **Arbitralis** opera a plataforma de resolução extrajudicial de conflitos. A **Lexi** é um agente de negociação por IA que atua via WhatsApp. Quando o LLM fica lento, um fluxo síncrono faz a Meta encerrar a conexão HTTP — e mensagens se perdem no meio de negociações sensíveis.

Esta PoC mostra o padrão correto: **responder ao webhook imediatamente** e processar o LLM em background.

---

## Por que não-bloqueante?

```
WhatsApp (Meta)          API Fastify              Fila (memória)           Mock LLM
      |                       |                         |                      |
      |---- POST /webhook --->|                         |                      |
      |                       |--- enfileira job ------>|                      |
      |<---- 200 OK ----------|   (< 200ms)             |                      |
      |   (conexão fecha)     |                         |--- processa -------->|
      |                       |                         |<---- resposta -------|
      |                       |                         |--- envia resposta -->| (mock WhatsApp)
```

A Meta não espera o LLM terminar. O trabalho pesado roda depois, fora da requisição HTTP.

---

## Requisitos

- Node.js 20+
- npm

---

## Como rodar

```bash
# Instalar dependências
npm install

# Copiar variáveis de ambiente (opcional)
cp .env.example .env

# Modo desenvolvimento (hot reload)
npm run dev

# Build + produção
npm run build
npm start

# Testes
npm test
```

O servidor sobe em `http://localhost:3000` (configurável via `PORT`).

---

## Testar manualmente

Enviar um webhook simulado:

```bash
curl -s -X POST http://localhost:3000/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "object": "whatsapp_business_account",
    "entry": [{
      "id": "WABA_ID",
      "changes": [{
        "value": {
          "messaging_product": "whatsapp",
          "messages": [{
            "from": "5511999999999",
            "id": "wamid.test-manual",
            "timestamp": "1717000000",
            "type": "text",
            "text": { "body": "Quero negociar minha dívida" }
          }]
        }
      }]
    }]
  }'
```

Resposta esperada (imediata):

```json
{ "status": "accepted", "jobId": "..." }
```

Nos logs do servidor, após alguns segundos, você verá eventos como:

- `job_enqueued` — job aceito
- `job_processing` — LLM iniciado em background
- `whatsapp_outbound_sent` — resposta simulada enviada ao usuário

Em `NODE_ENV=development`, endpoints de debug:

```bash
# Mensagens enviadas (sem PII em claro)
curl http://localhost:3000/debug/sent

# Status de um job
curl http://localhost:3000/debug/jobs/<jobId>
```

---

## Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/webhook` | Recebe payload simulado do WhatsApp e enfileira processamento |
| GET | `/debug/sent` | Lista mensagens enviadas (somente em development) |
| GET | `/debug/jobs/:jobId` | Consulta status do job (somente em development) |

---

## Escolhas técnicas

| Decisão | Motivo |
|---------|--------|
| **Node.js + TypeScript + Fastify** | Async nativo, tipagem forte, respostas HTTP rápidas |
| **Fila em memória** (`Map` + `EventEmitter`) | Simples para PoC; sem Redis ou banco |
| **Zod** | Validação do payload do webhook com erros claros (400) |
| **Mock LLM** | `setTimeout` + taxa de falha configurável simula lentidão e erros |
| **Mock WhatsApp outbound** | Log estruturado + array in-memory para verificar envio |
| **Vitest** | Testes rápidos com suporte a timers fake |

---

## Proteção de PII

Tratamos de dívidas e conflitos — dados sensíveis **não aparecem em logs em texto claro**:

- Telefone: hash SHA-256 truncado (`recipientHash`) + máscara (`***9999`)
- Corpo da mensagem: apenas hash (`messageBodyHash`)
- Logs estruturados via Fastify serializers

Em produção, isso seria complementado com scrubbing no observability stack (Datadog, etc.) e criptografia em repouso.

---

## O que ficou de fora (de propósito)

- Redis / BullMQ / SQS — fila persistente
- Banco de dados — persistência de jobs e histórico
- Idempotência real por `messageId` (deduplicação)
- Verificação de assinatura HMAC da Meta
- Rate limiting e autenticação
- OpenTelemetry / métricas / alertas
- Deploy (Docker, CI/CD)
- Integração real com WhatsApp Cloud API

---

## Próximos passos em produção

1. Trocar fila in-memory por **SQS, RabbitMQ ou Redis (BullMQ)**
2. Dead-letter queue para jobs que falham após N tentativas
3. Idempotency key por `messageId` para evitar processamento duplicado
4. Verificar assinatura `X-Hub-Signature-256` da Meta no webhook
5. Retry com backoff exponencial e circuit breaker no cliente LLM
6. Observabilidade: traces do webhook até o envio outbound

---

## Estrutura do projeto

```
src/
├── index.ts              # Bootstrap do servidor
├── app.ts                # Factory Fastify (testável)
├── config.ts             # Variáveis de ambiente
├── routes/webhook.ts     # POST /webhook
├── services/
│   ├── jobQueue.ts       # Fila + worker async
│   ├── mockLlm.ts        # Simula LLM (delay + falha)
│   ├── whatsappOutbound.ts
│   └── piiSanitizer.ts
└── types/webhook.ts      # Schemas Zod

tests/
├── webhook.test.ts
├── llmSlow.test.ts
└── llmFailure.test.ts
```

---

## Licença

MIT
