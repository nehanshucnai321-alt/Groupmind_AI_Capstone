/**
 * Argument Score Feedback Component
 * Displays AI-generated scores and feedback for submitted arguments
 * Features: Score bars, progress indicators, and constructive feedback
 */

import { useState } from "react";
import { CheckCircle2, AlertCircle, TrendingUp, Award } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
}

/**
 * Get score interpretation and color based on numeric value
 */
const getScoreInterpretation = (score: number) => {
  if (score >= 85) return { label: 'Excellent', color: 'bg-green-500', textColor: 'text-green-700 dark:text-green-400' };
  if (score >= 70) return { label: 'Good', color: 'bg-blue-500', textColor: 'text-blue-700 dark:text-blue-400' };
  if (score >= 55) return { label: 'Fair', color: 'bg-yellow-500', textColor: 'text-yellow-700 dark:text-yellow-400' };
  return { label: 'Needs Improvement', color: 'bg-red-500', textColor: 'text-red-700 dark:text-red-400' };
};

export const ArgumentScoreFeedback = ({
  scores,
  isLoading = false,
  argumentText,
  timestamp
}: ArgumentScoreFeedbackProps) => {
  const [expandedSection, setExpandedSection] = useState<string | null>('overview');

  if (!scores) {
    return null;
  }

  const overallInterpretation = getScoreInterpretation(scores.overall_score);
  
  const scoreCategories = [
    {
      name: 'Logic',
      icon: '🧠',
      score: scores.logic_score,
      description: 'Clarity and coherence of reasoning',
      tips: [
        'Structure your argument with clear logical steps',
        'Ensure each premise supports your conclusion',
        'Avoid logical fallacies and contradictions'
      ]
    },
    {
      name: 'Evidence',
      icon: '📊',
      score: scores.evidence_score,
      description: 'Quality and relevance of supporting data',
      tips: [
        'Use specific, verifiable examples or data',
        'Cite credible sources for your claims',
        'Include recent and relevant information'
      ]
    },
    {
      name: 'Tone',
      icon: '💬',
      score: scores.tone_score,
      description: 'Professionalism and respectfulness',
      tips: [
        'Maintain a professional tone throughout',
        'Avoid personal attacks or dismissive language',
        'Be respectful to opposing viewpoints'
      ]
    },
    {
      name: 'Persuasiveness',
      icon: '✨',
      score: scores.persuasiveness_score,
      description: 'Overall compelling nature of argument',
      tips: [
        'Make your core argument clear and memorable',
        'Address counterarguments proactively',
        'End with a strong, compelling conclusion'
      ]
    }
  ];

  return (
    <div className="w-full space-y-4">
      {/* Overall Score Card */}
      <Card className="border-2">
        <CardHeader className="bg-gradient-to-r from-primary/10 to-primary/5">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5" />
                AI Scoring Results
              </CardTitle>
              <CardDescription>
                {timestamp && `Scored on ${new Date(timestamp).toLocaleDateString()}`}
              </CardDescription>
            </div>
            <div className="text-right">
              <div className="text-4xl font-bold text-primary">{scores.overall_score}</div>
              <Badge className={`${overallInterpretation.color} text-white`}>
                {overallInterpretation.label}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          {/* Overall Score Progress */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">Overall Quality Score</span>
              <span className="text-xs text-muted-foreground">{scores.overall_score}%</span>
            </div>
            <Progress value={scores.overall_score} className="h-3" />
          </div>

          {/* Feedback Section */}
          <div className="p-4 bg-muted rounded-lg border-l-4 border-primary">
            <p className="text-sm font-medium text-muted-foreground mb-2">💡 Feedback from AI Judge</p>
            <p className="text-sm leading-relaxed text-foreground">
              {scores.feedback}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Scores */}
      <Tabs defaultValue="breakdown" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="breakdown">Score Breakdown</TabsTrigger>
          <TabsTrigger value="improvements">Improvement Tips</TabsTrigger>
        </TabsList>

        <TabsContent value="breakdown" className="space-y-4 mt-4">
          <div className="grid gap-4">
            {scoreCategories.map((category, index) => (
              <Card key={index}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <span className="text-2xl">{category.icon}</span>
                      {category.name}
                    </CardTitle>
                    <div className={`text-lg font-bold ${getScoreInterpretation(category.score).textColor}`}>
                      {category.score}%
                    </div>
                  </div>
                  <CardDescription className="text-xs">
                    {category.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Progress value={category.score} className="h-2" />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{getScoreInterpretation(category.score).label}</span>
                      <span>{category.score}/100</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Score Distribution Info */}
          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <p className="text-xs text-muted-foreground">
                <strong>Scoring Weights:</strong> Logic (30%), Evidence (30%), Tone (20%), Persuasiveness (20%)
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="improvements" className="space-y-4 mt-4">
          {scoreCategories.map((category, index) => (
            <Card key={index}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <span className="text-2xl">{category.icon}</span>
                  Improve Your {category.name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {category.tips.map((tip, tipIndex) => (
                    <li key={tipIndex} className="flex gap-3 text-sm">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-green-600 dark:text-green-400" />
                      <span className="text-foreground">{tip}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}

          {/* General Tips */}
          <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
            <CardHeader>
              <CardTitle className="text-base text-blue-900 dark:text-blue-100">
                🎯 General Best Practices
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-blue-900 dark:text-blue-100">
                <li className="flex gap-2">
                  <span>•</span>
                  <span>Start with a clear, compelling thesis statement</span>
                </li>
                <li className="flex gap-2">
                  <span>•</span>
                  <span>Organize your argument into logical paragraphs</span>
                </li>
                <li className="flex gap-2">
                  <span>•</span>
                  <span>Support each claim with evidence or examples</span>
                </li>
                <li className="flex gap-2">
                  <span>•</span>
                  <span>Anticipate and address counterarguments</span>
                </li>
                <li className="flex gap-2">
                  <span>•</span>
                  <span>Conclude with a strong summary and call to action</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Argument Preview (if provided) */}
      {argumentText && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your Submitted Argument</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="p-3 bg-muted rounded text-sm max-h-40 overflow-y-auto whitespace-pre-wrap">
              {argumentText}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Loading State */}
      {isLoading && (
        <Card className="bg-muted/50">
          <CardContent className="pt-6 text-center">
            <div className="inline-flex items-center gap-2 text-sm">
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span>Scoring your argument...</span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ArgumentScoreFeedback;
