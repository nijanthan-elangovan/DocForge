"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DocSettings,
  StyleGuide,
  Audience,
  Surface,
  STYLE_GUIDE_LABELS,
  AUDIENCE_LABELS,
  SURFACE_LABELS,
} from "@/lib/types";

interface OutputOptionsProps {
  settings: DocSettings;
  onSettingsChange: (settings: DocSettings) => void;
  userPrompt: string;
  onUserPromptChange: (prompt: string) => void;
}

function OptionSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-1.5 min-w-0">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger id={id} className="h-8 text-xs w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.entries(options) as [T, string][]).map(([val, text]) => (
            <SelectItem key={val} value={val} className="text-xs">
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function OutputOptions({
  settings,
  onSettingsChange,
  userPrompt,
  onUserPromptChange,
}: OutputOptionsProps) {
  return (
    <Card>
      <CardHeader className="pb-3 space-y-0">
        <CardTitle className="text-sm font-medium">Output</CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <OptionSelect
            id="opt-style"
            label="Style guide"
            value={settings.styleGuide}
            options={STYLE_GUIDE_LABELS}
            onChange={(v: StyleGuide) => onSettingsChange({ ...settings, styleGuide: v })}
          />
          <OptionSelect
            id="opt-audience"
            label="Audience"
            value={settings.audience}
            options={AUDIENCE_LABELS}
            onChange={(v: Audience) => onSettingsChange({ ...settings, audience: v })}
          />
          <OptionSelect
            id="opt-surface"
            label="Format"
            value={settings.surface}
            options={SURFACE_LABELS}
            onChange={(v: Surface) => onSettingsChange({ ...settings, surface: v })}
          />
        </div>

        {settings.styleGuide === "custom" && (
          <div className="space-y-1.5">
            <Label htmlFor="opt-custom-style" className="text-xs text-muted-foreground">
              Custom style rules
            </Label>
            <Textarea
              id="opt-custom-style"
              value={settings.customStyleGuidePrompt || ""}
              onChange={(e) =>
                onSettingsChange({ ...settings, customStyleGuidePrompt: e.target.value })
              }
              placeholder="e.g. Use second person, sentence-case headings, no exclamation marks"
              className="resize-none h-16 text-sm"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="opt-instructions" className="text-xs text-muted-foreground">
            Instructions <span className="font-normal">(optional)</span>
          </Label>
          <Textarea
            id="opt-instructions"
            value={userPrompt}
            onChange={(e) => onUserPromptChange(e.target.value)}
            placeholder='e.g. "Only document the auth module" or "Focus on REST endpoints"'
            className="resize-none h-[68px] text-sm"
          />
        </div>
      </CardContent>
    </Card>
  );
}
