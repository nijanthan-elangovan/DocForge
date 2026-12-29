"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Toaster } from "react-hot-toast";
import toast from "react-hot-toast";
import { Wand2, Square, Eye, Bot } from "lucide-react";
import Header from "@/components/Header";
import SettingsModal from "@/components/SettingsModal";
import HistoryPanel from "@/components/HistoryPanel";
import InputArea from "@/components/InputArea";
import OutputOptions from "@/components/OutputOptions";
import ApiKeyPrompt from "@/components/ApiKeyPrompt";
import PreviewPanel from "@/components/PreviewPanel";
import ChatPanel from "@/components/ChatPanel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DocSettings,
  ChatMessage,
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_LABELS,
  OPENROUTER_MODEL_LABELS,
  STYLE_GUIDE_LABELS,
  AUDIENCE_LABELS,
  SURFACE_LABELS,
} from "@/lib/types";
import { runCompletion, generateRequest } from "@/lib/llm";

const DEFAULT_SETTINGS: DocSettings = {
  styleGuide: "google",
  audience: "developer",
  surface: "api-doc",
  provider: "openrouter",
  geminiModel: DEFAULT_GEMINI_MODEL,
  openrouterModel: DEFAULT_OPENROUTER_MODEL,
};

const SETTINGS_STORAGE = "docforge-settings";
const GEMINI_KEY_STORAGE = "docforge-gemini-key";
const OPENROUTER_KEY_STORAGE = "docforge-openrouter-key";

/** Reads saved settings, dropping any value no longer offered (models get retired). */
function loadSettings(): DocSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE) || "{}");
    const pick = <T extends string>(value: unknown, allowed: Record<T, string>, fallback: T): T =>
      typeof value === "string" && value in allowed ? (value as T) : fallback;
    return {
      ...DEFAULT_SETTINGS,
      provider: saved.provider === "gemini" ? "gemini" : "openrouter",
      styleGuide: pick(saved.styleGuide, STYLE_GUIDE_LABELS, DEFAULT_SETTINGS.styleGuide),
      audience: pick(saved.audience, AUDIENCE_LABELS, DEFAULT_SETTINGS.audience),
      surface: pick(saved.surface, SURFACE_LABELS, DEFAULT_SETTINGS.surface),
      geminiModel: pick(saved.geminiModel, GEMINI_MODEL_LABELS, DEFAULT_SETTINGS.geminiModel),
      openrouterModel: pick(saved.openrouterModel, OPENROUTER_MODEL_LABELS, DEFAULT_SETTINGS.openrouterModel),
      customStyleGuidePrompt:
        typeof saved.customStyleGuidePrompt === "string" ? saved.customStyleGuidePrompt : undefined,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const docTitle = (md: string) => md.match(/^#\s+(.+)$/m)?.[1]?.trim() || "Untitled Document";

export default function Home() {
  const [settings, setSettings] = useState<DocSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [geminiKey, setGeminiKey] = useState("");
  const [openrouterKey, setOpenrouterKey] = useState("");
  const [rawInput, setRawInput] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [markdown, setMarkdown] = useState("");
  // Earlier versions of the document, newest last, for undo.
  const [versions, setVersions] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [rightTab, setRightTab] = useState<"preview" | "chat">("preview");
  const abortRef = useRef<AbortController | null>(null);

  // Chat state lives here so it survives switching tabs.
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);

  const apiKey = settings.provider === "gemini" ? geminiKey : openrouterKey;

  useEffect(() => {
    setGeminiKey(localStorage.getItem(GEMINI_KEY_STORAGE) || "");
    setOpenrouterKey(localStorage.getItem(OPENROUTER_KEY_STORAGE) || "");
    setSettings(loadSettings());
    setSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (settingsLoaded) localStorage.setItem(SETTINGS_STORAGE, JSON.stringify(settings));
  }, [settings, settingsLoaded]);

  const handleApiKeyChange = (key: string) => {
    if (settings.provider === "gemini") {
      setGeminiKey(key);
      localStorage.setItem(GEMINI_KEY_STORAGE, key);
    } else {
      setOpenrouterKey(key);
      localStorage.setItem(OPENROUTER_KEY_STORAGE, key);
    }
  };

  const saveArticle = useCallback(
    async (md: string) => {
      try {
        await fetch("/api/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: docTitle(md),
            markdown: md,
            sourcePreview: rawInput.slice(0, 200),
            settings,
          }),
        });
      } catch {
        // silent — don't block UX for save failures
      }
    },
    [rawInput, settings]
  );

  /** Generates a new document, or revises the current one when refineInstruction is given. */
  const generate = async (refineInstruction?: string) => {
    if (!apiKey.trim() || !rawInput.trim() || isGenerating) return;

    const previous = markdown;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    setRightTab("preview");
    if (previous) setVersions((v) => [...v, previous]);
    setMarkdown("");
    let partial = "";

    try {
      const final = await runCompletion(
        generateRequest({
          apiKey,
          settings,
          rawInput,
          userPrompt,
          ...(refineInstruction ? { previous, refineInstruction } : {}),
          signal: controller.signal,
        }),
        (text) => {
          partial = text;
          setMarkdown(text);
        }
      );
      toast.success(refineInstruction ? "Document revised" : "Documentation generated");
      saveArticle(final);
    } catch (error: unknown) {
      if (controller.signal.aborted) {
        toast("Generation stopped");
      } else {
        toast.error(error instanceof Error ? error.message : "Something went wrong");
      }
      // Keep partial output if any arrived; otherwise restore the previous document.
      if (!partial.trim()) {
        setMarkdown(previous);
        if (previous) setVersions((v) => v.slice(0, -1));
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
    }
  };

  const handleUndo = () => {
    const prev = versions[versions.length - 1];
    if (prev === undefined) return;
    setVersions((v) => v.slice(0, -1));
    setMarkdown(prev);
  };

  const handleLoadArticle = async (id: string) => {
    try {
      const res = await fetch(`/api/history?id=${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load article");
      if (markdown) setVersions((v) => [...v, markdown]);
      setMarkdown(data.article.markdown);
      setRightTab("preview");
      toast.success("Article loaded from history");
    } catch {
      toast.error("Failed to load article");
    }
  };

  const handleLoadChat = async (id: string) => {
    try {
      const res = await fetch(`/api/chat-session?id=${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load chat");
      setChatMessages(data.session.messages || []);
      setChatSessionId(data.session.id);
      setRightTab("chat");
      toast.success("Chat session restored");
    } catch {
      toast.error("Failed to load chat session");
    }
  };

  const generateDisabledReason = !apiKey.trim()
    ? "Add an API key first"
    : !rawInput.trim()
      ? "Add source input first"
      : null;

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: "hsl(0 0% 9%)",
            color: "hsl(0 0% 95%)",
            border: "1px solid hsl(0 0% 16%)",
            fontSize: "13px",
          },
        }}
      />

      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onSettingsChange={setSettings}
        apiKey={apiKey}
        onApiKeyChange={handleApiKeyChange}
      />

      <HistoryPanel
        open={showHistory}
        onClose={() => setShowHistory(false)}
        onLoadArticle={handleLoadArticle}
        onLoadChat={handleLoadChat}
      />

      <div className="flex flex-col h-dvh">
        <Header
          onSettingsClick={() => setShowSettings(true)}
          onHistoryClick={() => setShowHistory(true)}
        />

        <main className="flex-1 flex flex-col lg:flex-row gap-4 p-4 min-h-0 overflow-y-auto lg:overflow-hidden">
          {/* Left — input and options */}
          <div className="flex flex-col gap-3 w-full lg:w-[460px] shrink-0 lg:overflow-y-auto">
            {settingsLoaded && !apiKey.trim() && (
              <ApiKeyPrompt
                provider={settings.provider}
                onApiKeyChange={handleApiKeyChange}
                onOpenSettings={() => setShowSettings(true)}
              />
            )}

            <InputArea rawInput={rawInput} onInputChange={setRawInput} />

            <OutputOptions
              settings={settings}
              onSettingsChange={setSettings}
              userPrompt={userPrompt}
              onUserPromptChange={setUserPrompt}
            />

            {isGenerating ? (
              <Button
                onClick={() => abortRef.current?.abort()}
                size="lg"
                variant="secondary"
                className="w-full"
              >
                <Square className="h-3.5 w-3.5 mr-2 fill-current" />
                Stop generating
              </Button>
            ) : (
              <div className="space-y-1.5">
                <Button
                  onClick={() => generate()}
                  disabled={!!generateDisabledReason}
                  size="lg"
                  className="w-full"
                >
                  <Wand2 className="h-4 w-4 mr-2" />
                  {markdown ? "Regenerate Documentation" : "Generate Documentation"}
                </Button>
                {generateDisabledReason && (
                  <p className="text-xs text-muted-foreground text-center">
                    {generateDisabledReason}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right — preview / chat */}
          <div className="flex-1 flex flex-col min-w-0 gap-2 min-h-[75vh] lg:min-h-0">
            <Tabs value={rightTab} onValueChange={(v) => setRightTab(v as "preview" | "chat")}>
              <TabsList className="h-8 w-fit">
                <TabsTrigger value="preview" className="text-xs px-3 h-6 gap-1.5">
                  <Eye className="h-3 w-3" />
                  Document
                </TabsTrigger>
                <TabsTrigger value="chat" className="text-xs px-3 h-6 gap-1.5">
                  <Bot className="h-3 w-3" />
                  Chat with Source
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex-1 flex flex-col min-h-0">
              {rightTab === "preview" ? (
                <PreviewPanel
                  markdown={markdown}
                  isGenerating={isGenerating}
                  title={docTitle(markdown)}
                  canUndo={versions.length > 0 && !isGenerating}
                  onUndo={handleUndo}
                  onRefine={(instruction) => generate(instruction)}
                  canRefine={!generateDisabledReason}
                />
              ) : (
                <ChatPanel
                  sourceContext={rawInput}
                  settings={settings}
                  apiKey={apiKey}
                  messages={chatMessages}
                  onMessagesChange={setChatMessages}
                  sessionId={chatSessionId}
                  onSessionIdChange={setChatSessionId}
                />
              )}
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
