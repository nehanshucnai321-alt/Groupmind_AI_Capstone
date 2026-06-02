/**
 * AI Scoring Integration Page
 * Complete interface for submitting arguments and viewing AI-generated scores
 * Integrates ArgumentSubmission and ArgumentScoreFeedback components
 */

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowRight, Trophy, Clock } from "lucide-react";
import ArgumentSubmission from "./ArgumentSubmission";
import ArgumentScoreFeedback from "./ArgumentScoreFeedback";

interface ScoreRecord {
  messageId: string;
  userId: number;
  userName: string;
  argumentText: string;
  scores: {
    logic_score: number;
    evidence_score: number;
    tone_score: number;
    persuasiveness_score: number;
    overall_score: number;
    feedback: string;
  };
  createdAt: string;
  scoredAt: string;
}

interface AIScoringIntegrationProps {
  debateId: string;
  debateTopic: string;
  userId?: number;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

export const AIScoringIntegration = ({
  debateId,
  debateTopic,
  userId
}: AIScoringIntegrationProps) => {
  const [currentScore, setCurrentScore] = useState<any>(null);
  const [debateScores, setDebateScores] = useState<ScoreRecord[]>([]);
  const [isLoadingScores, setIsLoadingScores] = useState(false);
  const [activeTab, setActiveTab] = useState("submit");

  // Fetch all scores for this debate
  const loadDebateScores = async () => {
    try {
      setIsLoadingScores(true);
      const response = await fetch(`${API_BASE_URL}/arguments/debate/${debateId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setDebateScores(data.data);
      }
    } catch (error) {
      console.error('Failed to load debate scores:', error);
    } finally {
      setIsLoadingScores(false);
    }
  };

  // Load scores on component mount
  useEffect(() => {
    loadDebateScores();
    // Refresh scores every 5 seconds while debate is active
    const interval = setInterval(loadDebateScores, 5000);
    return () => clearInterval(interval);
  }, [debateId]);

  const handleArgumentSubmitted = (argumentData: any) => {
    // Update current score
    setCurrentScore(argumentData);
    // Reload debate scores
    loadDebateScores();
    // Switch to results tab
    setTimeout(() => setActiveTab("results"), 500);
  };

  // Get top scores for this debate
  const topScores = debateScores
    .filter(record => record.scores)
    .sort((a, b) => b.scores.overall_score - a.scores.overall_score)
    .slice(0, 5);

  return (
    <div className="w-full space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="submit">Submit Argument</TabsTrigger>
          <TabsTrigger value="results">
            Scores
            {currentScore && <Badge className="ml-2 bg-green-500">New</Badge>}
          </TabsTrigger>
          <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
        </TabsList>

        {/* Tab 1: Submit Argument */}
        <TabsContent value="submit" className="mt-4">
          <ArgumentSubmission
            debateId={debateId}
            debateTopic={debateTopic}
            onArgumentSubmitted={handleArgumentSubmitted}
          />
        </TabsContent>

        {/* Tab 2: View Scores */}
        <TabsContent value="results" className="mt-4 space-y-4">
          {currentScore ? (
            <div className="space-y-4">
              <Card className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
                <CardContent className="pt-6">
                  <p className="text-sm text-green-700 dark:text-green-200">
                    ✅ Your argument has been scored! Here are the results.
                  </p>
                </CardContent>
              </Card>

              <ArgumentScoreFeedback
                scores={currentScore.scores}
                argumentText={currentScore.argumentText}
                timestamp={currentScore.timestamp}
              />
            </div>
          ) : (
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-muted-foreground">
                  Submit an argument first to see your AI scores here.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Recent scores in this debate */}
          {debateScores.length > 0 && (
            <div className="mt-6 space-y-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Clock className="w-5 h-5" />
                All Arguments in This Debate
              </h3>

              <div className="grid gap-3">
                {debateScores.map((record, index) => (
                  record.scores && (
                    <Card key={record.messageId} className="hover:bg-muted/50 transition-colors">
                      <CardContent className="pt-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">
                              {record.userName}
                            </p>
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                              "{record.argumentText}"
                            </p>
                          </div>
                          <div className="flex-shrink-0 text-right">
                            <div className="text-xl font-bold text-primary">
                              {record.scores.overall_score}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {new Date(record.scoredAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Tab 3: Leaderboard */}
        <TabsContent value="leaderboard" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="w-5 h-5" />
                Top Arguments
              </CardTitle>
              <CardDescription>
                Highest-scoring arguments in this debate
              </CardDescription>
            </CardHeader>

            <CardContent>
              {isLoadingScores ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : topScores.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No scores yet. Submit an argument to get started!
                </p>
              ) : (
                <div className="space-y-2">
                  {topScores.map((record, index) => (
                    <div
                      key={record.messageId}
                      className="flex items-center gap-4 p-4 rounded-lg border hover:bg-muted/50 transition-colors"
                    >
                      {/* Rank Badge */}
                      <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold">
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                      </div>

                      {/* Argument Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">
                          {record.userName}
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          "{record.argumentText}"
                        </p>
                      </div>

                      {/* Score */}
                      <div className="flex-shrink-0 text-right">
                        <div className="text-lg font-bold text-primary">
                          {record.scores.overall_score}%
                        </div>
                        <div className="text-xs text-muted-foreground space-y-0.5 mt-1">
                          <div>L: {record.scores.logic_score}%</div>
                          <div>E: {record.scores.evidence_score}%</div>
                          <div>T: {record.scores.tone_score}%</div>
                          <div>P: {record.scores.persuasiveness_score}%</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Leaderboard Legend */}
              <div className="mt-6 p-4 bg-muted rounded-lg text-xs space-y-1">
                <p className="font-medium text-muted-foreground">Score Abbreviations:</p>
                <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                  <span>L: Logic</span>
                  <span>E: Evidence</span>
                  <span>T: Tone</span>
                  <span>P: Persuasiveness</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Statistics */}
      {debateScores.length > 0 && (
        <Card className="bg-muted/50">
          <CardHeader>
            <CardTitle className="text-base">Debate Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">
                  {debateScores.length}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Total Arguments</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-blue-500">
                  {debateScores.filter(r => r.scores).length}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Scored</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-green-500">
                  {Math.round(
                    debateScores
                      .filter(r => r.scores)
                      .reduce((sum, r) => sum + r.scores.overall_score, 0) /
                    (debateScores.filter(r => r.scores).length || 1)
                  )}%
                </p>
                <p className="text-xs text-muted-foreground mt-1">Average Score</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-amber-500">
                  {Math.max(
                    ...debateScores
                      .filter(r => r.scores)
                      .map(r => r.scores.overall_score),
                    0
                  )}%
                </p>
                <p className="text-xs text-muted-foreground mt-1">Highest Score</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AIScoringIntegration;
