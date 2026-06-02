import { useEffect, useState } from "react";
import { Trophy, Medal, Award, ChevronDown, Loader2 } from "lucide-react";
import { fetchLeaderboard } from "@/lib/debateService";
import { toast } from "sonner";

interface LeaderboardEntry {
  id: number;
  name: string;
  email: string;
  total_debates: number;
  debates_won: number;
  win_rate: number;
  total_points: number;
  average_score: number;
  rank?: number;
}

const Leaderboard = () => {
  const [filter, setFilter] = useState<'all' | 'week' | 'month'>('all');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadLeaderboard = async () => {
      setIsLoading(true);
      setError(null);
      
      try {
        const data = await fetchLeaderboard(filter);
        
        // Add rank to each entry
        const ranked = data.map((entry: LeaderboardEntry, index: number) => ({
          ...entry,
          rank: index + 1
        }));
        
        setLeaderboard(ranked);
      } catch (err: any) {
        console.error('Failed to load leaderboard:', err);
        setError(err.message || 'Failed to load leaderboard');
        toast.error('Could not load leaderboard');
      } finally {
        setIsLoading(false);
      }
    };

    loadLeaderboard();
  }, [filter]);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className="w-5 h-5 text-yellow-500" />;
      case 2:
        return <Medal className="w-5 h-5 text-gray-400" />;
      case 3:
        return <Award className="w-5 h-5 text-amber-600" />;
      default:
        return (
          <span className="w-5 h-5 flex items-center justify-center text-sm font-semibold text-muted-foreground">
            {rank}
          </span>
        );
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-50 to-amber-50 border-yellow-200';
      case 2:
        return 'bg-gradient-to-r from-gray-50 to-slate-50 border-gray-200';
      case 3:
        return 'bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200';
      default:
        return 'bg-card border-border';
    }
  };

  const topFirst = leaderboard[0];
  const topSecond = leaderboard[1];
  const topThird = leaderboard[2];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-muted-foreground">Loading leaderboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div className="animate-fade-in">
            <h1 className="font-display text-3xl font-bold">Leaderboard</h1>
            <p className="text-muted-foreground mt-1">
              Top debaters ranked by AI score performance
            </p>
          </div>

          {/* Filter */}
          <div className="relative">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as 'all' | 'week' | 'month')}
              className="input-base pr-10 appearance-none cursor-pointer"
            >
              <option value="all">All Time</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-red-700">
            {error}
          </div>
        )}

        {leaderboard.length === 0 ? (
          <div className="card-base p-8 text-center text-muted-foreground">
            <p className="mb-2">No users on the leaderboard yet.</p>
            <p className="text-sm">Create a debate and submit arguments with AI scoring to appear here!</p>
          </div>
        ) : (
          <>
            {/* Top 3 Podium */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              {/* 2nd Place */}
              <div
                className="card-base p-4 text-center mt-8 animate-slide-up"
                style={{ animationDelay: '0.1s' }}
              >
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center mx-auto mb-2">
                  <Medal className="w-6 h-6 text-gray-600" />
                </div>
                <h3 className="font-semibold truncate text-sm">
                  {topSecond ? topSecond.name : '-'}
                </h3>
                <p className="text-xs text-muted-foreground mb-2">
                  {topSecond ? topSecond.email : ''}
                </p>
                <p className="text-2xl font-display font-bold">
                  {topSecond ? topSecond.total_points.toLocaleString() : '0'}
                </p>
                <p className="text-xs text-muted-foreground">points</p>
              </div>

              {/* 1st Place */}
              <div
                className={`card-base p-6 text-center border-2 animate-slide-up ${getRankStyle(1)}`}
                style={{ animationDelay: '0s' }}
              >
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-300 to-amber-400 flex items-center justify-center mx-auto mb-3">
                  <Trophy className="w-8 h-8 text-white" />
                </div>
                <h3 className="font-semibold text-lg truncate">
                  {topFirst ? topFirst.name : '-'}
                </h3>
                <p className="text-xs text-muted-foreground mb-3">
                  {topFirst ? topFirst.email : ''}
                </p>
                <p className="text-4xl font-display font-bold">
                  {topFirst ? topFirst.total_points.toLocaleString() : '0'}
                </p>
                <p className="text-sm text-muted-foreground font-semibold">points</p>
                <div className="mt-3 pt-3 border-t border-yellow-200">
                  <p className="text-xs">
                    Avg Score: <span className="font-bold">{topFirst?.average_score.toFixed(1)}</span>
                  </p>
                </div>
              </div>

              {/* 3rd Place */}
              <div
                className="card-base p-4 text-center mt-8 animate-slide-up"
                style={{ animationDelay: '0.2s' }}
              >
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-200 to-orange-300 flex items-center justify-center mx-auto mb-2">
                  <Award className="w-6 h-6 text-amber-900" />
                </div>
                <h3 className="font-semibold truncate text-sm">
                  {topThird ? topThird.name : '-'}
                </h3>
                <p className="text-xs text-muted-foreground mb-2">
                  {topThird ? topThird.email : ''}
                </p>
                <p className="text-2xl font-display font-bold">
                  {topThird ? topThird.total_points.toLocaleString() : '0'}
                </p>
                <p className="text-xs text-muted-foreground">points</p>
              </div>
            </div>

            {/* Full Leaderboard Table */}
            <div className="card-base overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Rank</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold">Name</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold">Debates</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold">Won</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold">Win Rate</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold">Avg Score</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {leaderboard.map((entry, index) => (
                      <tr
                        key={entry.id}
                        className={`hover:bg-muted/50 transition-colors ${getRankStyle(entry.rank || index + 1)}`}
                      >
                        <td className="px-4 py-3 font-semibold flex items-center gap-2">
                          {getRankIcon(entry.rank || index + 1)}
                          <span className="hidden sm:inline">{entry.rank || index + 1}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium">{entry.name}</p>
                            <p className="text-xs text-muted-foreground">{entry.email}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-block bg-primary/10 text-primary px-2 py-1 rounded text-sm font-medium">
                            {entry.total_debates}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-semibold text-green-600">{entry.debates_won}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-semibold">{entry.win_rate}%</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-semibold">{entry.average_score.toFixed(1)}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-lg">
                          {entry.total_points.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Leaderboard;