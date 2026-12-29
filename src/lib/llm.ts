/**
 * Model calls run in the browser, straight to the provider (both allow CORS).
 * Free models can take over a minute to write a long document; going direct
 * avoids the hosting platform's serverless time limit, and the user's API key
 * never passes through our server.
 */
import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildSystemPrompt } from "./prompts";
import {
  ChatMessage,
  DocSettings,
  Provider,
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_GEMINI_MODEL,
  OPENROUTER_MODEL_LABELS,
} from "./types";

export interface CompletionRequest {
  provider: Provider;
  apiKey: string;
  model: string;
  system: string;
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
  signal?: AbortSignal;
}

/** Yields text chunks from the chosen provider as they arrive. */
export async function* streamCompletion(
  req: CompletionRequest
): AsyncGenerator<string> {
  if (req.provider === "openrouter") {
    yield* streamOpenRouter(req);
  } else {
    yield* streamGemini(req);
  }
}

/**
 * Streams a completion, calling onText with the full text so far. Resolves with
 * the final text; throws on provider errors or an empty reply.
 */
export async function runCompletion(
  req: CompletionRequest,
  onText: (textSoFar: string) => void
): Promise<string> {
  let text = "";
  for await (const chunk of streamCompletion(req)) {
    text += chunk;
    onText(text);
  }
  if (!text.trim()) {
    throw new Error("The model returned an empty response. Try another model.");
  }
  return text;
}

// ~30K chars (~8K tokens) keeps free-tier models within quota and context.
const MAX_GENERATE_INPUT = 30_000;
const MAX_CHAT_SOURCE = 60_000;

const truncate = (text: string, max: number) =>
  text.length > max ? text.slice(0, max) + "\n\n[... content truncated for length ...]" : text;

const modelFor = (settings: DocSettings) =>
  settings.provider === "openrouter" ? settings.openrouterModel : settings.geminiModel;

/** Request for a new document, or a revision of `previous` when refineInstruction is given. */
export function generateRequest(opts: {
  apiKey: string;
  settings: DocSettings;
  rawInput: string;
  userPrompt?: string;
  previous?: string;
  refineInstruction?: string;
  signal?: AbortSignal;
}): CompletionRequest {
  const instructions = opts.userPrompt?.trim()
    ? `## User Instructions\n\n${opts.userPrompt.trim()}\n\n---\n\n`
    : "";

  const messages: ChatMessage[] = [
    {
      role: "user",
      content: `${instructions}## Source Material\n\n${truncate(opts.rawInput, MAX_GENERATE_INPUT)}`,
    },
  ];

  if (opts.previous?.trim() && opts.refineInstruction?.trim()) {
    messages.push(
      { role: "assistant", content: opts.previous },
      {
        role: "user",
        content: `Revise the document above: ${opts.refineInstruction.trim()}\n\nReturn the complete revised document in Markdown, with no commentary before or after it.`,
      }
    );
  }

  return {
    provider: opts.settings.provider,
    apiKey: opts.apiKey,
    model: modelFor(opts.settings),
    system: buildSystemPrompt(opts.settings),
    messages,
    temperature: 0.3,
    maxTokens: 8192,
    signal: opts.signal,
  };
}

const CHAT_SYSTEM_PROMPT = `You are DocForge Assistant — an expert code analyst and technical writer embedded inside a documentation tool.

The user has loaded source code or project content. Your job is to answer questions about that codebase: explain how things work, identify features, clarify architecture, suggest improvements, or help with anything related to the loaded content.

Rules:
- Be concise and direct. Use code snippets when helpful.
- Reference specific files and functions from the loaded source when answering.
- If the user asks something unrelated to the loaded content, politely redirect.
- Use markdown formatting for readability.`;

export function chatRequest(opts: {
  apiKey: string;
  settings: DocSettings;
  sourceContext: string;
  messages: ChatMessage[];
}): CompletionRequest {
  return {
    provider: opts.settings.provider,
    apiKey: opts.apiKey,
    model: modelFor(opts.settings),
    system: `${CHAT_SYSTEM_PROMPT}\n\n## Loaded Source Content\n\n${truncate(opts.sourceContext, MAX_CHAT_SOURCE)}`,
    messages: opts.messages,
    temperature: 0.4,
    maxTokens: 4096,
  };
}

async function* streamGemini(req: CompletionRequest): AsyncGenerator<string> {
  const genAI = new GoogleGenerativeAI(req.apiKey);
  const model = genAI.getGenerativeModel({
    model: req.model || DEFAULT_GEMINI_MODEL,
    systemInstruction: req.system,
  });

  let result;
  try {
    result = await model.generateContentStream(
      {
        contents: req.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: req.temperature,
          maxOutputTokens: req.maxTokens,
        },
      },
      { signal: req.signal }
    );
  } catch (error) {
    throw new Error(geminiErrorMessage(error));
  }

  for await (const chunk of result.stream) {
    const text = chunk.text();
    if (text) yield text;
  }
}

/** The SDK prefixes errors with the full request URL; keep the useful part. */
function geminiErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (/API key not valid|API_KEY_INVALID/i.test(raw)) {
    return "Gemini rejected the API key. Check it in Settings.";
  }
  const match = raw.match(/\[\d{3}[^\]]*\]\s*(.*)/);
  return match ? `Gemini: ${match[1].split(". ")[0]}.` : raw;
}

/**
 * Free models are often rate-limited upstream, so send the chosen model plus
 * fallbacks; OpenRouter uses the first that answers. It accepts at most 3.
 */
function openRouterModels(chosen: string): string[] {
  const primary = chosen || DEFAULT_OPENROUTER_MODEL;
  const fallbacks = Object.keys(OPENROUTER_MODEL_LABELS).filter((m) => m !== primary);
  return [primary, ...fallbacks].slice(0, 3);
}

async function* streamOpenRouter(
  req: CompletionRequest
): AsyncGenerator<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    signal: req.signal,
    headers: {
      Authorization: `Bearer ${req.apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "DocForge",
    },
    body: JSON.stringify({
      models: openRouterModels(req.model),
      // Some free models can't turn reasoning off; low keeps it short so text starts sooner.
      reasoning: { effort: "low" },
      messages: [
        { role: "system", content: req.system },
        ...req.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      temperature: req.temperature,
      max_tokens: req.maxTokens,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    if (res.status === 401) {
      throw new Error("OpenRouter rejected the API key. Check it in Settings.");
    }
    const err = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new Error(
        "All free models tried are busy right now. Wait a minute or pick another model in Settings."
      );
    }
    throw new Error(err?.error?.message || `OpenRouter error: ${res.status} ${res.statusText}`);
  }

  // Server-sent events: "data: {json}" lines, ": comment" keep-alives, "data: [DONE]".
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      let parsed;
      try {
        parsed = JSON.parse(data);
      } catch {
        continue;
      }
      if (parsed.error) {
        throw new Error(parsed.error.message || "OpenRouter stream error");
      }
      const text = parsed.choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
}
