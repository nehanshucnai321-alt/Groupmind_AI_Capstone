/**
 * Argument Submission Component
 * Allows users to write and submit debate arguments
 * Includes argument length counter and AI provider selection
 */

import { useEffect, useState } from "react";
import { Loader2, Send, AlertCircle } from "lucide-react";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

const MIN_ARGUMENT_LENGTH = 10;
const MAX_ARGUMENT_LENGTH = 5000;
const PROVIDERS = [
  { value: 'mock', label: 'Mock AI (Testing)', description: 'Fast testing with synthetic scores' },
  { value: 'openai', label: 'OpenAI GPT-4', description: 'High-quality scoring via OpenAI' },
  { value: 'claude', label: 'Claude 3', description: 'Scoring via Anthropic Claude' },
  { value: 'ollama', label: 'Local Ollama', description: 'Run locally for privacy' }
];

interface ArgumentSubmissionProps {
  debateId: string;
  debateTopic: string;
  onArgumentSubmitted?: (argumentData: any) => void;
  isLoading?: boolean;
}

export const ArgumentSubmission = ({
  debateId,
  debateTopic,
  onArgumentSubmitted,
  isLoading = false
}: ArgumentSubmissionProps) => {
  const [argumentText, setArgumentText] = useState("");
  const [aiProvider, setAiProvider] = useState("mock");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [charCount, setCharCount] = useState(0);
  const { toast } = useToast();

  const isValid = charCount >= MIN_ARGUMENT_LENGTH && charCount <= MAX_ARGUMENT_LENGTH;
  const charPercentage = (charCount / MAX_ARGUMENT_LENGTH) * 100;

  const handleArgumentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setArgumentText(text);
    setCharCount(text.length);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValid) {
      setError(`Argument must be between ${MIN_ARGUMENT_LENGTH} and ${MAX_ARGUMENT_LENGTH} characters`);
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const token = localStorage.getItem('authToken');
      if (!token) {
        throw new Error('Not authenticated');
      }

      toast({
        title: "Submitting argument...",
        description: "Your argument is being scored by AI. This may take a moment.",
      });

      const response = await fetch(`${API_BASE_URL}/arguments/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          debateId,
          argumentText,
          debateTopic: debateTopic || 'General Debate',
          aiProvider
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to submit argument');
      }

      toast({
        title: "Success!",
        description: "Your argument has been scored by AI.",
      });

      // Clear form
      setArgumentText("");
      setCharCount(0);

      // Call callback if provided
      if (onArgumentSubmitted) {
        onArgumentSubmitted(data.data);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="w-5 h-5" />
          Submit Your Argument
        </CardTitle>
        <CardDescription>
          Make your argument compelling and well-reasoned. The AI will score it on logic, evidence, tone, and persuasiveness.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Topic reminder */}
          <div className="p-3 bg-muted rounded-lg">
            <p className="text-sm font-medium text-muted-foreground">
              Topic: <span className="text-foreground font-semibold">{debateTopic || 'General Debate'}</span>
            </p>
          </div>

          {/* Argument text area */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Your Argument *</label>
            <Textarea
              value={argumentText}
              onChange={handleArgumentChange}
              placeholder="Enter your debate argument here. Be clear, logical, and evidence-based..."
              className="min-h-40 resize-none"
              disabled={isSubmitting || isLoading}
            />
            
            {/* Character counter */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {charCount} / {MAX_ARGUMENT_LENGTH} characters
              </span>
              <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    charCount < MIN_ARGUMENT_LENGTH ? 'bg-red-500' :
                    charCount > MAX_ARGUMENT_LENGTH ? 'bg-red-500' :
                    charPercentage > 90 ? 'bg-yellow-500' : 'bg-green-500'
                  }`}
                  style={{ width: `${Math.min(charPercentage, 100)}%` }}
                />
              </div>
            </div>

            {/* Validation messages */}
            {charCount < MIN_ARGUMENT_LENGTH && charCount > 0 && (
              <p className="text-xs text-amber-600">
                Minimum {MIN_ARGUMENT_LENGTH} characters required
              </p>
            )}
            {charCount > MAX_ARGUMENT_LENGTH && (
              <p className="text-xs text-red-600">
                Exceeded maximum {MAX_ARGUMENT_LENGTH} characters
              </p>
            )}
          </div>

          {/* AI Provider selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium">AI Scoring Engine *</label>
            <Select value={aiProvider} onValueChange={setAiProvider} disabled={isSubmitting || isLoading}>
              <SelectTrigger>
                <SelectValue placeholder="Select AI provider" />
              </SelectTrigger>
              <SelectContent>
                {PROVIDERS.map(provider => (
                  <SelectItem key={provider.value} value={provider.value}>
                    <div className="flex flex-col">
                      <span className="font-medium">{provider.label}</span>
                      <span className="text-xs text-muted-foreground">{provider.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Choose which AI model to use for scoring. Mock is instant for testing.
            </p>
          </div>

          {/* Error message */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Submit button */}
          <Button
            type="submit"
            disabled={!isValid || isSubmitting || isLoading}
            className="w-full"
            size="lg"
          >
            {isSubmitting || isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Submitting & Scoring...
              </>
            ) : (
              <>
                <Send className="w-4 h-4 mr-2" />
                Submit for AI Scoring
              </>
            )}
          </Button>

          {/* Tips */}
          <div className="p-3 bg-blue-50 dark:bg-blue-950 rounded-lg text-xs text-blue-900 dark:text-blue-100 space-y-1">
            <p className="font-medium">Tips for a stronger argument:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Use specific examples and data to support your points</li>
              <li>Structure your argument with clear logical progression</li>
              <li>Address potential counterarguments</li>
              <li>Maintain a professional and respectful tone</li>
            </ul>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default ArgumentSubmission;
