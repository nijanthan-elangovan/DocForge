"use client";

import { useState } from "react";
import { KeyRound, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Provider } from "@/lib/types";

interface ApiKeyPromptProps {
  provider: Provider;
  onApiKeyChange: (key: string) => void;
  onOpenSettings: () => void;
}

const PROVIDER_INFO: Record<Provider, { name: string; url: string; placeholder: string }> = {
  openrouter: {
    name: "OpenRouter",
    url: "https://openrouter.ai/keys",
    placeholder: "sk-or-...",
  },
  gemini: {
    name: "Google Gemini",
    url: "https://aistudio.google.com/apikey",
    placeholder: "AIza...",
  },
};

/** Shown on the main screen until the current provider has a key. */
export default function ApiKeyPrompt({
  provider,
  onApiKeyChange,
  onOpenSettings,
}: ApiKeyPromptProps) {
  const [draft, setDraft] = useState("");
  const info = PROVIDER_INFO[provider];

  const save = () => {
    if (draft.trim()) onApiKeyChange(draft.trim());
  };

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardContent className="py-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <KeyRound className="h-4 w-4 text-primary mt-0.5 shrink-0" aria-hidden />
          <div className="space-y-1">
            <p className="text-sm font-medium">Connect a model to start</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Paste your {info.name} API key. It is saved in this browser and passed to{" "}
              {info.name} with each request.{" "}
              {provider === "openrouter" && "Free models need no credit."}
            </p>
          </div>
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label htmlFor="inline-api-key" className="sr-only">
            {info.name} API key
          </label>
          <input
            id="inline-api-key"
            type="password"
            autoComplete="off"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={info.placeholder}
            className="flex h-9 flex-1 min-w-0 rounded-md border border-input bg-background px-3 py-1 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <Button type="submit" size="sm" className="h-9" disabled={!draft.trim()}>
            Save key
          </Button>
        </form>

        <div className="flex items-center justify-between text-xs">
          <a
            href={info.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline underline-offset-2"
          >
            Get a {info.name} key
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
          >
            Use a different provider
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
