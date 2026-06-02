import { ArrowLeft, Check } from "lucide-react";
import { Progress } from "@/components/ui/progress";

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

interface HistoryDetailProps {
  debate: DebateHistory;
  onBack: () => void;
}

const HistoryDetail = ({ debate, onBack }: HistoryDetailProps) => {
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-blue-600";
    if (score >= 40) return "text-yellow-600";
    return "text-red-600";
  };

  const getScoreBarColor = (score: number) => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-blue-500";
    if (score >= 40) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getScoreInterpretation = (score: number) => {
    if (score >= 80) return "Excellent";
    if (score >= 60) return "Good";
    if (score >= 40) return "Satisfactory";
    return "Needs Improvement";
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header with Back Button */}
        <div className="flex items-center gap-3 mb-8">
          <button
            onClick={onBack}
            className="hover:bg-muted p-2 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-3xl font-bold">{debate.topic}</h1>
        </div>

        {/* Debate Info Card */}
        <div className="card-base p-6 mb-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-muted-foreground uppercase">Date</p>
              <p className="font-semibold">{new Date(debate.date).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground uppercase">Opponent</p>
              <p className="font-semibold">{debate.opponent}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground uppercase">Result</p>
              <p className="font-semibold">{debate.result}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground uppercase">Overall Score</p>
              <p className={`font-bold text-xl ${getScoreColor(debate.finalScore)}`}>
                {debate.finalScore.toFixed(1)}/100
              </p>
            </div>
          </div>
        </div>

        {/* AI Scoring Breakdown */}
        <div className="card-base p-6 mb-6">
          <h2 className="font-display text-2xl font-bold mb-6">AI Scoring Analysis</h2>

          <div className="space-y-6">
            {/* Logic Score */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="font-semibold">Logic & Clarity</label>
                <span className={`font-bold text-lg ${getScoreColor(debate.aiScores.logic)}`}>
                  {debate.aiScores.logic}/100
                </span>
              </div>
              <Progress
                value={debate.aiScores.logic}
                className="h-2"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {getScoreInterpretation(debate.aiScores.logic)}
              </p>
            </div>

            {/* Evidence Score */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="font-semibold">Evidence Quality</label>
                <span className={`font-bold text-lg ${getScoreColor(debate.aiScores.evidence)}`}>
                  {debate.aiScores.evidence}/100
                </span>
              </div>
              <Progress
                value={debate.aiScores.evidence}
                className="h-2"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {getScoreInterpretation(debate.aiScores.evidence)}
              </p>
            </div>

            {/* Tone Score */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="font-semibold">Tone & Professionalism</label>
                <span className={`font-bold text-lg ${getScoreColor(debate.aiScores.tone)}`}>
                  {debate.aiScores.tone}/100
                </span>
              </div>
              <Progress
                value={debate.aiScores.tone}
                className="h-2"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {getScoreInterpretation(debate.aiScores.tone)}
              </p>
            </div>

            {/* Persuasiveness Score */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="font-semibold">Persuasiveness</label>
                <span className={`font-bold text-lg ${getScoreColor(debate.aiScores.persuasiveness)}`}>
                  {debate.aiScores.persuasiveness}/100
                </span>
              </div>
              <Progress
                value={debate.aiScores.persuasiveness}
                className="h-2"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {getScoreInterpretation(debate.aiScores.persuasiveness)}
              </p>
            </div>
          </div>
        </div>

        {/* AI Feedback */}
        {debate.feedback && (
          <div className="card-base p-6 bg-blue-50 border border-blue-200">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Check className="w-5 h-5 text-blue-600" />
              AI Feedback
            </h3>
            <p className="text-sm text-gray-700 leading-relaxed">
              {debate.feedback}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoryDetail;
