/**
 * Enhanced AI Score Feedback Component - Phase 6
 * 
 * Features:
 * - Visual score display with progress bars
 * - Color-coded score interpretation
 * - Constructive feedback with actionable tips
 * - Score breakdown and analysis
 * - Comparison indicators
 * - Dark mode support
 */

import { useState, useMemo } from "react";
import {
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Award,
  Brain,
  FileText,
  Heart,
  Target,
  Lightbulb,
  Clock,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ScoreData {
  logic_score: number;
  evidence_score: number;
  tone_score: number;
  persuasiveness_score: number;
  overall_score: number;
  feedback: string;
}

interface ArgumentScoreFeedbackProps {
  scores: ScoreData;
  isLoading?: boolean;
  argumentText?: string;
  timestamp?: string;
  onClose?: () => void;
}

// Score interpretation helper
const getScoreInterpretation = (score: number) => {
  if (score >= 85)
    return {
      label: "Excellent",
      color: "bg-green-500",
      textColor: "text-green-700 dark:text-green-400",
      bgColor: "bg-green-50 dark:bg-green-950/30",
      borderColor: "border-green-200 dark:border-green-800",
      description: "Outstanding argument with strong reasoning and evidence"
    };
  if (score >= 70)
    return {
      label: "Good",
      color: "bg-blue-500",
      textColor: "text-blue-700 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/30",
      borderColor: "border-blue-200 dark:border-blue-800",
      description: "Well-constructed argument with solid support"
    };
  if (score >= 55)
    return {
      label: "Fair",
      color: "bg-yellow-500",
      textColor: "text-yellow-700 dark:text-yellow-400",
      bgColor: "bg-yellow-50 dark:bg-yellow-950/30",
      borderColor: "border-yellow-200 dark:border-yellow-800",
      description: "Adequate argument with room for improvement"
    };
  return {
    label: "Needs Improvement",
    color: "bg-red-500",
    textColor: "text-red-700 dark:text-red-400",
    bgColor: "bg-red-50 dark:bg-red-950/30",
    borderColor: "border-red-200 dark:border-red-800",
    description: "Argument could be significantly strengthened"
  };
};

// Score categories with metadata
const scoreCategories = [
  {
    key: "logic_score",
    name: "Logic",
    icon: Brain,
    description: "Clarity and coherence of reasoning",
    color: "from-blue-500 to-blue-600",
    tips: [
      "Structure your argument with clear logical steps",
      "Ensure each premise supports your conclusion",
      "Avoid logical fallacies and contradictions",
      "Use consistent terminology throughout"
    ]
  },
  {
    key: "evidence_score",
    name: "Evidence",
    icon: FileText,
    description: "Quality and relevance of supporting data",
    color: "from-emerald-500 to-emerald-600",
    tips: [
      "Use specific, verifiable examples or data",
      "Cite credible sources for your claims",
      "Include recent and relevant information",
      "Provide multiple lines of evidence"
    ]
  },
  {
    key: "tone_score",
    name: "Tone",
    icon: Heart,
    description: "Professionalism and respectfulness",
    color: "from-pink-500 to-pink-600",
    tips: [
      "Maintain a professional and respectful tone",
      "Avoid personal attacks or dismissive language",
      "Acknowledge the validity of opposing viewpoints",
      "Use inclusive and accessible language"
    ]
  },
  {
    key: "persuasiveness_score",
    name: "Persuasiveness",
    icon: Target,
    description: "Overall compelling nature of argument",
    color: "from-amber-500 to-amber-600",
    tips: [
      "Make your core argument clear and memorable",
      "Address counterarguments proactively",
      "End with a strong, compelling conclusion",
      "Create emotional resonance (when appropriate)"
    ]
  }
];

export const ArgumentScoreFeedback = ({
  scores,
  isLoading = false,
  argumentText,
  timestamp,
  onClose
}: ArgumentScoreFeedbackProps) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  if (!scores || isLoading) {
    return (
      <Card className="w-full">
        <CardContent className="py-12">
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <div className="space-y-2 text-center">
              <p className="font-semibold text-foreground">Analyzing your argument...</p>
              <p className="text-sm text-muted-foreground">This may take a moment</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const overallInterpretation = getScoreInterpretation(scores.overall_score);

  // Calculate score distribution
  const scoreStats = useMemo(() => {
    const allScores = [
      scores.logic_score,
      scores.evidence_score,
      scores.tone_score,
      scores.persuasiveness_score
    ];
    return {
      highest: Math.max(...allScores),
      lowest: Math.min(...allScores),
      average: Math.round(allScores.reduce((a, b) => a + b) / allScores.length)
    };
  }, [scores]);

  return (
    <Tabs defaultValue="overview" className="w-full">
      <Card className="w-full border-border/50">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Award className="w-6 h-6 text-yellow-500" />
                AI Scoring Results
              </CardTitle>
              <CardDescription>
                {timestamp && (
                  <div className="flex items-center gap-1 text-xs mt-2">
                    <Clock className="w-3 h-3" />
                    {new Date(timestamp).toLocaleString()}
                  </div>
                )}
              </CardDescription>
            </div>
            <div className="text-right">
              <div className={`text-4xl font-bold ${overallInterpretation.textColor}`}>
                {scores.overall_score}
              </div>
              <div className="text-sm text-muted-foreground">/ 100</div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Overall Score Alert */}
          <Alert className={`border ${overallInterpretation.borderColor} ${overallInterpretation.bgColor}`}>
            <CheckCircle2 className={`h-4 w-4 ${overallInterpretation.textColor.split(' ')[0]}`} />
            <AlertDescription className={overallInterpretation.textColor}>
              <p className="font-semibold">{overallInterpretation.label}</p>
              <p className="text-sm mt-1">{overallInterpretation.description}</p>
            </AlertDescription>
          </Alert>

          {/* Score Tabs */}
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Score Bars */}
            <div className="space-y-4">
              {scoreCategories.map((category) => {
                const Icon = category.icon;
                const score = scores[category.key as keyof ScoreData];
                const interpretation = getScoreInterpretation(score);

                return (
                  <div key={category.key} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <div>
                          <p className="text-sm font-semibold">{category.name}</p>
                          <p className="text-xs text-muted-foreground">{category.description}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-lg font-bold ${interpretation.textColor}`}>
                          {score}
                        </div>
                        <Badge variant="outline" className="text-xs mt-1">
                          {interpretation.label}
                        </Badge>
                      </div>
                    </div>
                    <Progress
                      value={score}
                      className="h-3"
                      aria-label={`${category.name} score`}
                    />
                  </div>
                );
              })}
            </div>

            {/* AI Feedback */}
            <div className="p-4 bg-secondary/40 rounded-lg border border-border/50 space-y-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                <p className="font-semibold text-sm">AI Feedback</p>
              </div>
              <p className="text-sm leading-relaxed text-foreground">{scores.feedback}</p>
            </div>
          </TabsContent>

          {/* Details Tab */}
          <TabsContent value="details" className="space-y-6">
            {/* Score Statistics */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="border border-border/50">
                <CardContent className="pt-4">
                  <p className="text-xs text-muted-foreground">Highest</p>
                  <p className="text-2xl font-bold text-green-600">{scoreStats.highest}</p>
                </CardContent>
              </Card>
              <Card className="border border-border/50">
                <CardContent className="pt-4">
                  <p className="text-xs text-muted-foreground">Average</p>
                  <p className="text-2xl font-bold text-blue-600">{scoreStats.average}</p>
                </CardContent>
              </Card>
              <Card className="border border-border/50">
                <CardContent className="pt-4">
                  <p className="text-xs text-muted-foreground">Lowest</p>
                  <p className="text-2xl font-bold text-orange-600">{scoreStats.lowest}</p>
                </CardContent>
              </Card>
            </div>

            {/* Category Details with Tips */}
            <div className="space-y-3">
              {scoreCategories.map((category) => {
                const Icon = category.icon;
                const score = scores[category.key as keyof ScoreData];
                const isExpanded = expandedCategory === category.key;

                return (
                  <div
                    key={category.key}
                    className="border border-border/50 rounded-lg p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() =>
                      setExpandedCategory(isExpanded ? null : category.key)
                    }
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 text-muted-foreground" />
                        <p className="font-semibold text-sm">{category.name}</p>
                      </div>
                      <p className="font-bold text-sm">{score}/100</p>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-border/50 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground mb-2">
                            Tips to improve:
                          </p>
                          <ul className="space-y-2">
                            {category.tips.map((tip, idx) => (
                              <li key={idx} className="text-xs text-foreground flex gap-2">
                                <span className="text-primary font-bold flex-shrink-0">•</span>
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Argument Info */}
            {argumentText && (
              <div className="p-3 bg-muted/30 rounded-lg border border-border/50">
                <p className="text-xs font-semibold text-muted-foreground mb-2">Argument Preview</p>
                <p className="text-sm text-foreground line-clamp-3">{argumentText}</p>
              </div>
            )}
          </TabsContent>
        </CardContent>
      </Card>
    </Tabs>
  );
};

export default ArgumentScoreFeedback;
