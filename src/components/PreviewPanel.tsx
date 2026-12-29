"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  FileText,
  Code,
  Copy,
  Check,
  Share2,
  Download,
  Loader2,
  Undo2,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface PreviewPanelProps {
  markdown: string;
  isGenerating: boolean;
  title: string;
  canUndo: boolean;
  onUndo: () => void;
  canRefine: boolean;
  onRefine: (instruction: string) => void;
}

function IconAction({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Safe file name from a document title. */
const fileName = (title: string) =>
  (title.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "document") + ".md";

export default function PreviewPanel({
  markdown,
  isGenerating,
  title,
  canUndo,
  onUndo,
  canRefine,
  onRefine,
}: PreviewPanelProps) {
  const [viewMode, setViewMode] = useState<"rendered" | "markdown">("rendered");
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [refineText, setRefineText] = useState("");

  const hasDoc = markdown.length > 0;
  const isDone = hasDoc && !isGenerating;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't access the clipboard");
    }
  };

  const handleShare = async () => {
    setSharing(true);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown, title }),
      });
      const data = await res.json();
      if (!res.ok || !data.id) throw new Error(data.error || "Failed to create share link");
      const shareUrl = `${window.location.origin}/shared/${data.id}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Share link copied");
      } catch {
        toast.success(`Share link: ${shareUrl}`, { duration: 10000 });
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to create share link");
    } finally {
      setSharing(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName(title);
    a.click();
    URL.revokeObjectURL(url);
  };

  const submitRefine = () => {
    const text = refineText.trim();
    if (!text || !canRefine) return;
    onRefine(text);
    setRefineText("");
  };

  return (
    <Card className="flex flex-col flex-1 min-h-0">
      <CardHeader className="pb-3 space-y-0">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium truncate min-w-0">
            {hasDoc ? title : "No document yet"}
          </h2>

          <div className="flex items-center gap-1 shrink-0">
            {hasDoc && (
              <div className="flex items-center gap-0.5 mr-1">
                {canUndo && (
                  <IconAction label="Undo to previous version" onClick={onUndo}>
                    <Undo2 className="h-3.5 w-3.5" />
                  </IconAction>
                )}
                <IconAction label="Copy Markdown" onClick={handleCopy} disabled={!isDone}>
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </IconAction>
                <IconAction label="Download .md" onClick={handleDownload} disabled={!isDone}>
                  <Download className="h-3.5 w-3.5" />
                </IconAction>
                <IconAction
                  label="Copy share link"
                  onClick={handleShare}
                  disabled={!isDone || sharing}
                >
                  {sharing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                </IconAction>
              </div>
            )}

            <Tabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as "rendered" | "markdown")}
            >
              <TabsList className="h-7">
                <TabsTrigger value="rendered" className="text-xs px-2.5 h-5 gap-1">
                  <FileText className="h-3 w-3" aria-hidden />
                  Rendered
                </TabsTrigger>
                <TabsTrigger value="markdown" className="text-xs px-2.5 h-5 gap-1">
                  <Code className="h-3 w-3" aria-hidden />
                  Markdown
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 min-h-0 overflow-y-auto pt-0" aria-live="polite" aria-busy={isGenerating}>
        {hasDoc ? (
          viewMode === "rendered" ? (
            <div className="prose-forge max-w-3xl">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
            </div>
          ) : (
            <pre className="text-sm text-foreground/85 font-mono leading-relaxed whitespace-pre-wrap break-words">
              {markdown}
            </pre>
          )
        ) : isGenerating ? (
          <div className="py-6 space-y-3 max-w-xl" role="status">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
              Waiting for the model to start writing…
            </p>
            <div className="h-5 w-3/4 shimmer" />
            <div className="h-4 w-full shimmer" />
            <div className="h-4 w-5/6 shimmer" />
            <div className="h-4 w-2/3 shimmer" />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center py-16 px-6">
            <FileText className="h-8 w-8 text-muted-foreground/40 mb-3" aria-hidden />
            <p className="text-sm text-foreground/90">Your document will appear here</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              Add source on the left, pick the output, and press Generate. Text appears as it
              is written.
            </p>
          </div>
        )}
      </CardContent>

      {isDone && (
        <form
          className="flex gap-2 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault();
            submitRefine();
          }}
        >
          <label htmlFor="refine-input" className="sr-only">
            Describe how to revise the document
          </label>
          <input
            id="refine-input"
            value={refineText}
            onChange={(e) => setRefineText(e.target.value)}
            placeholder="Revise: make it shorter, add a troubleshooting section…"
            className="flex h-9 flex-1 min-w-0 rounded-md border border-input bg-background px-3 py-1 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <Button
            type="submit"
            size="sm"
            className="h-9"
            disabled={!refineText.trim() || !canRefine}
          >
            <Sparkles className="h-3.5 w-3.5 mr-1.5" aria-hidden />
            Revise
          </Button>
        </form>
      )}
    </Card>
  );
}
