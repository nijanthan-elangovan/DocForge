"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  DocSettings,
  Provider,
  GeminiModel,
  OpenRouterModel,
  GEMINI_MODEL_LABELS,
  OPENROUTER_MODEL_LABELS,
} from "@/lib/types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: DocSettings;
  onSettingsChange: (settings: DocSettings) => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
}

export default function SettingsModal({
  open,
  onClose,
  settings,
  onSettingsChange,
  apiKey,
  onApiKeyChange,
}: SettingsModalProps) {
  const [showKey, setShowKey] = useState(false);
  const isGemini = settings.provider === "gemini";

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle>Model settings</DialogTitle>
          <DialogDescription>
            Choose which AI provider writes your docs. Output options are on the main screen.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pb-6 space-y-5">
          <div className="space-y-2">
            <Label className="text-sm">Provider</Label>
            <Tabs
              value={settings.provider}
              onValueChange={(v) => onSettingsChange({ ...settings, provider: v as Provider })}
            >
              <TabsList className="w-full">
                <TabsTrigger value="openrouter" className="flex-1">
                  OpenRouter
                </TabsTrigger>
                <TabsTrigger value="gemini" className="flex-1">
                  Google Gemini
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="space-y-2">
            <Label htmlFor="settings-api-key" className="text-sm">
              {isGemini ? "Gemini API key" : "OpenRouter API key"}
            </Label>
            <div className="relative">
              <input
                id="settings-api-key"
                type={showKey ? "text" : "password"}
                autoComplete="off"
                value={apiKey}
                onChange={(e) => onApiKeyChange(e.target.value)}
                placeholder={isGemini ? "AIza..." : "sk-or-..."}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 pr-9 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              {isGemini ? (
                <>
                  Get a key from{" "}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline underline-offset-2"
                  >
                    Google AI Studio
                  </a>
                  . Saved in this browser only.
                </>
              ) : (
                <>
                  Get a key from{" "}
                  <a
                    href="https://openrouter.ai/keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline underline-offset-2"
                  >
                    openrouter.ai/keys
                  </a>
                  . Free models need no credit. Saved in this browser only.
                </>
              )}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="settings-model" className="text-sm">
              Model
            </Label>
            {isGemini ? (
              <Select
                value={settings.geminiModel}
                onValueChange={(v) =>
                  onSettingsChange({ ...settings, geminiModel: v as GeminiModel })
                }
              >
                <SelectTrigger id="settings-model" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(GEMINI_MODEL_LABELS).map(([val, label]) => (
                    <SelectItem key={val} value={val}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Select
                value={settings.openrouterModel}
                onValueChange={(v) =>
                  onSettingsChange({ ...settings, openrouterModel: v as OpenRouterModel })
                }
              >
                <SelectTrigger id="settings-model" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(OPENROUTER_MODEL_LABELS).map(([val, label]) => (
                    <SelectItem key={val} value={val}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <p className="text-xs text-muted-foreground">
              Free models can be slow or busy. If one fails, try another.
            </p>
          </div>
        </div>

        <div className="border-t px-6 py-4">
          <Button onClick={onClose} className="w-full">
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
