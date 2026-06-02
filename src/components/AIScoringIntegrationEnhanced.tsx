/**
 * AI Scoring Integration Component - Phase 6
 * 
 * Complete integration of argument submission and scoring system
 * Combines ArgumentSubmission and ArgumentScoreFeedback components
 * Manages state and communication between components
 */

import { useState, useCallback, useEffect } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArgumentSubmissionEnhanced } from "./ArgumentSubmissionEnhanced";
import { ArgumentScoreFeedbackEnhanced } from "./ArgumentScoreFeedbackEnhanced";
import { useToast } from "@/hooks/use-toast";

interface ScoringResult {
  messageId: string;
  debateId: string;
  userId: number;
  argumentText: string;
  scores: {
    logic_score: number;
    evidence_score: number;
    tone_score: number;
    persuasiveness_score: number;
    overall_score: number;
    feedback: string;
  };
  aiProvider: string;
  timestamp: string;
}

interface AIScoringIntegrationProps {
  debateId: string;
  debateTopic: string;
  userId?: number;
  onScoreReceived?: (result: ScoringResult) => void;
  showHistory?: boolean;
}

export const AIScoringIntegration = ({
  debateId,
  debateTopic,
  userId,
  onScoreReceived,
  showHistory = false
}: AIScoringIntegrationProps) => {
  const [scoringResult, setScoringResult] = useState<ScoringResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submissionHistory, setSubmissionHistory] = useState<ScoringResult[]>([]);
  const [activeTab, setActiveTab] = useState<string>("submit");
  const { toast } = useToast();

  // Handle new score received
  const handleArgumentSubmitted = useCallback((result: ScoringResult) => {
    setScoringResult(result);
    setSubmissionHistory(prev => [result, ...prev]);
    setError(null);
    setActiveTab("feedback");

    // Call parent callback
    if (onScoreReceived) {
      onScoreReceived(result);
    }

    // Add to local history for display
    toast({
      title: "Argument Scored",
      description: `Score: ${result.scores.overall_score}/100`,
    });
  }, [onScoreReceived, toast]);

  const handleLoadingChange = useCallback((isSubmitting: boolean) => {
    setIsLoading(isSubmitting);
  }, []);

  const handleClearFeedback = useCallback(() => {
    setScoringResult(null);
    setActiveTab("submit");
  }, []);

  return (
    <div className="w-full space-y-4">
      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="submit" disabled={isLoading}>
            <span>Submit Argument</span>
            {isLoading && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
          </TabsTrigger>
          <TabsTrigger value="feedback" disabled={!scoringResult}>
            Results
            {scoringResult && (
              <span className="ml-2 px-2 py-0.5 bg-green-500/20 text-green-700 dark:text-green-400 text-xs rounded-full">
                {scoringResult.scores.overall_score}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Submit Tab */}
        <TabsContent value="submit" className="mt-6">
          <ArgumentSubmissionEnhanced
            debateId={debateId}
            debateTopic={debateTopic}
            onArgumentSubmitted={handleArgumentSubmitted}
            onLoadingChange={handleLoadingChange}
          />
        </TabsContent>

        {/* Feedback Tab */}
        <TabsContent value="feedback" className="mt-6">
          {scoringResult ? (
            <div className="space-y-4">
              <ArgumentScoreFeedbackEnhanced
                scores={scoringResult.scores}
                argumentText={scoringResult.argumentText}
                timestamp={scoringResult.timestamp}
              />

              {/* Navigation */}
              <div className="flex gap-3 justify-center">
                <button
                  onClick={handleClearFeedback}
                  className="px-4 py-2 text-sm font-medium text-primary hover:bg-primary/10 rounded-lg transition-colors"
                >
                  ← Back to Submit
                </button>
              </div>
            </div>
          ) : (
            <Card>
              <CardContent className="py-12">
                <div className="text-center">
                  <p className="text-muted-foreground">No results yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Submit an argument to see AI feedback
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* History Section */}
      {showHistory && submissionHistory.length > 0 && (
        <Card className="mt-6 border-border/50">
          <CardHeader>
            <CardTitle className="text-lg">Submission History</CardTitle>
            <CardDescription>Your recent arguments and scores</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {submissionHistory.map((submission, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-border/50 hover:bg-muted/50 transition-colors cursor-pointer"
                  onClick={() => {
                    setScoringResult(submission);
                    setActiveTab("feedback");
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {submission.argumentText}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(submission.timestamp).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-lg font-bold text-primary">
                        {submission.scores.overall_score}
                      </p>
                      <p className="text-xs text-muted-foreground">/100</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AIScoringIntegration;
