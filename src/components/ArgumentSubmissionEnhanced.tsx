/**
 * Enhanced Argument Submission Component - Phase 6
 * 
 * Features:
 * - Character count with visual feedback
 * - AI provider selection with descriptions
 * - Real-time validation
 * - Loading state with progress indicator
 * - Error handling with recovery options
 * - Accessibility features
 */

import { useEffect, useState, useCallback } from "react";
import { Loader2, Send, AlertCircle, CheckCircle2, Info, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { submitArgument, ScoringError } from "@/lib/scoringService";

const MIN_ARGUMENT_LENGTH = 10;
const MAX_ARGUMENT_LENGTH = 5000;

const PROVIDERS = [
  {
    value: "mock",
    label: "Mock AI (Testing)",
    description: "Fast testing with synthetic scores",
    badge: "Dev",
    speed: "Fast"
  },
  {
    value: "openai",
    label: "OpenAI GPT-4",
    description: "High-quality scoring via OpenAI API",
    badge: "Premium",
    speed: "Moderate"
  },
  {
    value: "claude",
    label: "Claude 3 (Anthropic)",
    description: "Advanced scoring via Claude API",
    badge: "Premium",
    speed: "Moderate"
  },
  {
    value: "ollama",
    label: "Local Ollama",
    description: "Run locally for maximum privacy",
    badge: "Local",
    speed: "Slow"
  }
];

interface ArgumentSubmissionProps {
  debateId: string;
  debateTopic: string;
  onArgumentSubmitted?: (argumentData: any) => void;
  onLoadingChange?: (isLoading: boolean) => void;
}

export const ArgumentSubmission = ({
  debateId,
  debateTopic,
  onArgumentSubmitted,
  onLoadingChange
}: ArgumentSubmissionProps) => {
  const [argumentText, setArgumentText] = useState("");
  const [aiProvider, setAiProvider] = useState("mock");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [charCount, setCharCount] = useState(0);
  const [isValid, setIsValid] = useState(false);
  const [submitAttempts, setSubmitAttempts] = useState(0);
  const { toast } = useToast();

  const charPercentage = (charCount / MAX_ARGUMENT_LENGTH) * 100;

  // Validate on every change
  useEffect(() => {
    const isTextValid = charCount >= MIN_ARGUMENT_LENGTH && charCount <= MAX_ARGUMENT_LENGTH;
    setIsValid(isTextValid);
  }, [charCount]);

  // Notify parent of loading state
  useEffect(() => {
    onLoadingChange?.(isSubmitting);
  }, [isSubmitting, onLoadingChange]);

  const handleArgumentChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setArgumentText(text);
    setCharCount(text.length);
    setError(null);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValid) {
      setError(
        charCount < MIN_ARGUMENT_LENGTH
          ? `Argument must be at least ${MIN_ARGUMENT_LENGTH} characters (${MIN_ARGUMENT_LENGTH - charCount} more needed)`
          : `Argument exceeds maximum length by ${charCount - MAX_ARGUMENT_LENGTH} characters`
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Show processing toast
      toast({
        title: "Processing argument...",
        description: `Your argument is being analyzed using ${PROVIDERS.find(p => p.value === aiProvider)?.label}. This may take a moment.`,
      });

      // Submit argument
      const result = await submitArgument(
        debateId,
        argumentText,
        debateTopic,
        aiProvider
      );

      // Show success toast
      toast({
        title: "Success!",
        description: `Your argument scored ${result.scores.overall_score}/100. Great work!`,
        variant: "default"
      });

      // Clear form
      setArgumentText("");
      setCharCount(0);
      setSubmitAttempts(0);

      // Call callback
      if (onArgumentSubmitted) {
        onArgumentSubmitted(result);
      }
    } catch (err) {
      const errorMessage = err instanceof ScoringError 
        ? err.message 
        : err instanceof Error 
          ? err.message 
          : 'An error occurred';

      setError(errorMessage);
      setSubmitAttempts(prev => prev + 1);

      // Show error toast with suggestions
      toast({
        title: "Scoring failed",
        description: errorMessage,
        variant: "destructive"
      });

      // Log error for monitoring
      console.error('Argument submission error:', {
        error: errorMessage,
        provider: aiProvider,
        argumentLength: charCount,
        attempt: submitAttempts + 1
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const charLengthStatus = charCount < MIN_ARGUMENT_LENGTH 
    ? 'text-red-500 font-semibold'
    : charCount > MAX_ARGUMENT_LENGTH * 0.9
      ? 'text-amber-500'
      : 'text-green-500';

  const selectedProvider = PROVIDERS.find(p => p.value === aiProvider);

  return (
    <Card className="w-full border-border/50">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Send className="w-5 h-5 text-primary" />
              Submit Your Argument
            </CardTitle>
            <CardDescription>
              Make your argument clear, evidence-based, and persuasive. The AI will provide detailed feedback.
            </CardDescription>
          </div>
          {submitAttempts > 0 && (
            <Badge variant="outline" className="text-xs">
              Attempt {submitAttempts + 1}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Debate Topic Info */}
        <div className="p-4 bg-muted/50 rounded-lg border border-border/50">
          <p className="text-sm text-muted-foreground mb-1">Debate Topic</p>
          <p className="text-base font-semibold text-foreground">{debateTopic || "General Debate"}</p>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Submission Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Text Area */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="argument-textarea" className="text-sm font-semibold">
                Your Argument
              </label>
              <span className={`text-xs ${charLengthStatus}`}>
                {charCount} / {MAX_ARGUMENT_LENGTH}
              </span>
            </div>
            
            <Textarea
              id="argument-textarea"
              placeholder="Enter your well-reasoned argument here. Consider including evidence, logical structure, and compelling points. Minimum 10 characters, maximum 5000."
              value={argumentText}
              onChange={handleArgumentChange}
              disabled={isSubmitting}
              className="min-h-[200px] resize-none font-mono text-sm"
              aria-label="Argument text"
              aria-describedby="char-count"
            />

            {/* Character Progress */}
            <div className="space-y-2">
              <Progress 
                value={charPercentage} 
                className="h-2"
                aria-valuenow={charCount}
                aria-valuemin={0}
                aria-valuemax={MAX_ARGUMENT_LENGTH}
              />
              <p className="text-xs text-muted-foreground">
                {charCount >= MIN_ARGUMENT_LENGTH && charCount <= MAX_ARGUMENT_LENGTH
                  ? "✓ Length is valid"
                  : charCount < MIN_ARGUMENT_LENGTH
                    ? `Add ${MIN_ARGUMENT_LENGTH - charCount} more characters`
                    : `Remove ${charCount - MAX_ARGUMENT_LENGTH} characters`
                }
              </p>
            </div>
          </div>

          {/* AI Provider Selection */}
          <div className="space-y-3">
            <label className="text-sm font-semibold">AI Scoring Provider</label>
            
            <Select value={aiProvider} onValueChange={setAiProvider} disabled={isSubmitting}>
              <SelectTrigger className="w-full" aria-label="Select AI provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROVIDERS.map((provider) => (
                  <SelectItem key={provider.value} value={provider.value}>
                    <div className="flex items-center gap-2">
                      <span>{provider.label}</span>
                      <Badge variant="outline" className="text-xs">
                        {provider.speed}
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Provider Info */}
            {selectedProvider && (
              <div className="p-3 bg-secondary/30 rounded-lg border border-border/50 space-y-2">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">{selectedProvider.description}</p>
                </div>
                {selectedProvider.value === 'mock' && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    🏗️ Perfect for testing and development. Generates realistic sample scores.
                  </p>
                )}
                {['openai', 'claude'].includes(selectedProvider.value) && (
                  <p className="text-xs text-blue-600 dark:text-blue-400">
                    ⚙️ Requires API key configured in backend environment.
                  </p>
                )}
                {selectedProvider.value === 'ollama' && (
                  <p className="text-xs text-green-600 dark:text-green-400">
                    🔒 Runs locally for maximum privacy. Requires Ollama service running.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={!isValid || isSubmitting}
            className="w-full"
            size="lg"
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                <span>Scoring with AI...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                <span>Submit & Score with AI</span>
              </>
            )}
          </Button>

          {/* Helpful Tips */}
          <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
            <p className="text-xs font-semibold text-blue-900 dark:text-blue-100 mb-2">💡 Tips for better scores:</p>
            <ul className="text-xs text-blue-800 dark:text-blue-200 space-y-1">
              <li>• Include specific evidence and examples</li>
              <li>• Use clear logical structure with reasoning</li>
              <li>• Maintain a respectful and professional tone</li>
              <li>• Address potential counterarguments</li>
            </ul>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default ArgumentSubmission;
