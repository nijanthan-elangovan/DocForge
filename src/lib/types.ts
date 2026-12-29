export type StyleGuide =
  | "google"
  | "microsoft"
  | "apple"
  | "stripe"
  | "custom";

export type Audience =
  | "developer"
  | "end-user"
  | "pm"
  | "executive"
  | "mixed";

export type Surface =
  | "help-center"
  | "api-doc"
  | "chatbot"
  | "readme"
  | "internal-wiki";

export type Provider = "gemini" | "openrouter";

export const PROVIDER_LABELS: Record<Provider, string> = {
  gemini: "Google Gemini",
  openrouter: "OpenRouter",
};

// The "-latest" aliases follow Google's current release, so they don't go stale.
export type GeminiModel =
  | "gemini-flash-lite-latest"
  | "gemini-flash-latest"
  | "gemini-pro-latest"
  | "gemini-3.8-flash"
  | "gemini-2.5-flash";

export const DEFAULT_GEMINI_MODEL: GeminiModel = "gemini-flash-lite-latest";

export const GEMINI_MODEL_LABELS: Record<GeminiModel, string> = {
  "gemini-flash-lite-latest": "Gemini Flash Lite (latest)",
  "gemini-flash-latest": "Gemini Flash (latest)",
  "gemini-pro-latest": "Gemini Pro (latest)",
  "gemini-3.8-flash": "Gemini 3.8 Flash",
  "gemini-2.5-flash": "Gemini 2.5 Flash",
};

export type OpenRouterModel =
  | "nvidia/nemotron-3.5-lightning:free"
  | "nvidia/nemotron-3.5-super-vl:free"
  | "z-ai/glm-5.3:free"
  | "prime-intellect/intellect-4:free"
  | "google/gemma-4-31b-it:free";

export const DEFAULT_OPENROUTER_MODEL: OpenRouterModel = "nvidia/nemotron-3.5-lightning:free";

/** In fallback order: when the chosen free model is busy, OpenRouter tries the next ones listed here. */
export const OPENROUTER_MODEL_LABELS: Record<OpenRouterModel, string> = {
  "nvidia/nemotron-3.5-lightning:free": "NVIDIA Nemotron 3.5 Lightning (Free)",
  "nvidia/nemotron-3.5-super-vl:free": "NVIDIA Nemotron 3.5 Super VL (Free)",
  "z-ai/glm-5.3:free": "Z.ai GLM 5.3 (Free)",
  "prime-intellect/intellect-4:free": "Prime Intellect INTELLECT-4 (Free)",
  "google/gemma-4-31b-it:free": "Google Gemma 4 31B (Free)",
};

export interface DocSettings {
  styleGuide: StyleGuide;
  audience: Audience;
  surface: Surface;
  provider: Provider;
  geminiModel: GeminiModel;
  openrouterModel: OpenRouterModel;
  customStyleGuidePrompt?: string;
}

export interface GeneratedDoc {
  id: string;
  title: string;
  markdown: string;
  settings: DocSettings;
  createdAt: number;
  sourcePreview: string;
}

export const STYLE_GUIDE_LABELS: Record<StyleGuide, string> = {
  google: "Google Developer Docs",
  microsoft: "Microsoft Style Guide",
  apple: "Apple Style Guide",
  stripe: "Stripe Docs Style",
  custom: "Custom Style Guide",
};

export const AUDIENCE_LABELS: Record<Audience, string> = {
  developer: "Developers",
  "end-user": "End Users",
  pm: "Product Managers",
  executive: "Executives",
  mixed: "Mixed / General",
};

export const SURFACE_LABELS: Record<Surface, string> = {
  "help-center": "Help Center Article",
  "api-doc": "API Documentation",
  chatbot: "Chatbot Knowledge Base",
  readme: "README / Guide",
  "internal-wiki": "Internal Wiki",
};

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
