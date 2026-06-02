import { useEffect, useState } from "react";
import { Calendar, Trophy, Target, ChevronRight, Loader2 } from "lucide-react";
import HistoryDetail from "./HistoryDetail";
import { getCurrentUser } from "@/lib/authService";
import { fetchUserArgumentHistory } from "@/lib/debateService";
import { toast } from "sonner";

interface ArgumentWithScores {
  messageId: string;
  argumentText: string;
  submittedAt: string;
  votes: number;
  debateId: string;
  debateTitle: string;
  logicScore: number;
  evidenceScore: number;
  toneScore: number;
  persuasivenessScore: number;
  overallScore: number;
  feedback: string;
}

interface DebateHistory {
  id: string;
  topic: string;
  date: string;
  result: "Won" | "Lost" | "Practice";
  opponent: string;
  finalScore: number;
  rounds: {
    name: string;
    scoreA: number;
    scoreB: number;
  }[];
  aiScores: {
    logic: number;
    evidence: number;
    tone: number;
    persuasiveness: number;
  };
  feedback: string;
  userEmail?: string;
}

const HistoryList = () => {
  const [selectedDebate, setSelectedDebate] = useState<DebateHistory | null>(
    null
  );
  const [history, setHistory] = useState<DebateHistory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const currentUser = getCurrentUser();
  const userId = currentUser?.userId;
  const userEmail = currentUser?.email || "";

  useEffect(() => {
    const loadHistory = async () => {
      if (!userId) {
        setError('User not authenticated');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        // Fetch user's argument history from API
        const argumentsData = await fetchUserArgumentHistory(userId, 1, 50);

        // Transform API data to DebateHistory format
        const debateMap = new Map<string, DebateHistory>();

        argumentsData.forEach((arg: ArgumentWithScores) => {
          const debateId = arg.debateId;

          if (!debateMap.has(debateId)) {
            debateMap.set(debateId, {
              id: debateId,
              topic: arg.debateTitle,
              date: arg.submittedAt,
              result: "Practice",
              opponent: "Debater",
              finalScore: arg.overallScore,
              rounds: [],
              aiScores: {
                logic: arg.logicScore,
                evidence: arg.evidenceScore,
                tone: arg.toneScore,
                persuasiveness: arg.persuasivenessScore,
              },
              feedback: arg.feedback,
              userEmail,
            });
          }
        });

        const historyArray = Array.from(debateMap.values())
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        setHistory(historyArray);
      } catch (err: any) {
        console.error('Failed to load history:', err);
        setError(err.message || 'Failed to load debate history');
        toast.error('Could not load debate history');
      } finally {
        setIsLoading(false);
      }
    };

    loadHistory();
  }, [userId, userEmail]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-muted-foreground">Loading your debate history...</p>
        </div>
      </div>
    );
  }

  if (selectedDebate) {
    return (
      <HistoryDetail
        debate={selectedDebate}
        onBack={() => setSelectedDebate(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold">Your Debate History</h1>
          <p className="text-muted-foreground mt-2">
            Review your past debates and AI-generated scores
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-red-700">
            {error}
          </div>
        )}

        {history.length === 0 ? (
          <div className="card-base p-12 text-center">
            <Calendar className="w-16 h-16 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No debates yet</h3>
            <p className="text-muted-foreground">
              Create a debate and submit arguments to see your history here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {history.map((debate, index) => (
              <div
                key={`${debate.id}-${index}`}
                onClick={() => setSelectedDebate(debate)}
                className="card-base p-4 sm:p-6 hover:shadow-md hover:border-primary/50 transition-all cursor-pointer group"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  {/* Left Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-3">
                      <div className="mt-1">
                        <Target className="w-5 h-5 text-primary flex-shrink-0" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                          {debate.topic}
                        </h3>
                        <div className="flex flex-wrap gap-2 mt-2 text-sm text-muted-foreground">
                          <span>{new Date(debate.date).toLocaleDateString()}</span>
                          <span>•</span>
                          <span>vs {debate.opponent}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Scores */}
                  <div className="flex items-center gap-6 sm:gap-4 flex-wrap sm:flex-nowrap">
                    <div className="text-center">
                      <div className="text-xs text-muted-foreground uppercase font-semibold">Overall</div>
                      <div className={`text-2xl font-bold ${
                        debate.finalScore >= 80 ? 'text-green-600' :
                        debate.finalScore >= 60 ? 'text-blue-600' :
                        debate.finalScore >= 40 ? 'text-yellow-600' :
                        'text-red-600'
                      }`}>
                        {debate.finalScore.toFixed(0)}
                      </div>
                    </div>

                    <div className="hidden sm:flex items-center text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                      <ChevronRight className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Score Badges */}
                <div className="mt-4 pt-4 border-t flex flex-wrap gap-2">
                  <span className="badge badge-secondary text-xs">
                    Logic: {debate.aiScores.logic}
                  </span>
                  <span className="badge badge-secondary text-xs">
                    Evidence: {debate.aiScores.evidence}
                  </span>
                  <span className="badge badge-secondary text-xs">
                    Tone: {debate.aiScores.tone}
                  </span>
                  <span className="badge badge-secondary text-xs">
                    Persuasiveness: {debate.aiScores.persuasiveness}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoryList;