import { useGetDashboardSummary, getGetDashboardSummaryQueryKey, useGetAgentActivity, getGetAgentActivityQueryKey, useListMatches, useGetMomentumRankings, useGetPredictionAccuracy } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowUpRight, ArrowDownRight, ArrowRight, Brain, Target, Activity, Database, Trophy, Zap, AlertTriangle } from "lucide-react";

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetDashboardSummary({ query: { refetchInterval: 30000, queryKey: getGetDashboardSummaryQueryKey() } });
  const { data: activity, isLoading: loadingActivity } = useGetAgentActivity({ query: { refetchInterval: 30000, queryKey: getGetAgentActivityQueryKey() } });
  const { data: matches, isLoading: loadingMatches } = useListMatches({ status: "live", limit: 5 });
  const { data: momentum, isLoading: loadingMomentum } = useGetMomentumRankings();
  const { data: accuracy, isLoading: loadingAccuracy } = useGetPredictionAccuracy();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono uppercase">System Overview</h1>
        <p className="text-muted-foreground font-mono text-sm">REAL-TIME TOURNAMENT INTELLIGENCE | DAY {summary?.tournamentDay || '--'}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Predictions" value={summary?.totalPredictions} icon={Target} loading={loadingSummary} />
        <StatCard title="Accuracy" value={summary ? `${(summary.accuracy * 100).toFixed(1)}%` : undefined} icon={Trophy} loading={loadingSummary} valueClass={summary && summary.accuracy > 0.6 ? 'text-primary' : 'text-accent'} />
        <StatCard title="Memories Stored" value={summary?.memoriesStored} icon={Database} loading={loadingSummary} />
        <StatCard title="Active Agents" value={summary?.activeAgents} icon={Brain} loading={loadingSummary} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-1 lg:col-span-2 border-border bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-muted-foreground">
              <Zap className="h-4 w-4 text-primary" />
              Live & Upcoming Matches
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingMatches ? <Skeleton className="h-48" /> : (
              <div className="space-y-4">
                {matches?.length ? matches.map(match => (
                  <div key={match.id} className="flex items-center justify-between p-4 border border-border rounded-lg bg-background/50 relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
                    <div className="flex items-center gap-6">
                      <div className="text-right w-32 font-medium">{match.homeTeam}</div>
                      <div className="flex flex-col items-center justify-center bg-sidebar px-4 py-2 rounded border border-border">
                        <span className="font-mono font-bold text-lg">{match.homeScore ?? '-'} : {match.awayScore ?? '-'}</span>
                        <Badge variant="outline" className="mt-1 text-[10px] bg-primary/10 text-primary border-primary/20">LIVE</Badge>
                      </div>
                      <div className="w-32 font-medium">{match.awayTeam}</div>
                    </div>
                    {match.hasPrediction && <Badge variant="secondary" className="bg-sidebar-accent font-mono text-xs"><Target className="w-3 h-3 mr-1"/> PREDICTED</Badge>}
                  </div>
                )) : <div className="text-center p-8 text-muted-foreground font-mono text-sm border border-dashed border-border rounded-lg">NO ACTIVE MATCHES</div>}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-muted-foreground">
              <Activity className="h-4 w-4 text-accent" />
              Momentum Leaders
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingMomentum ? <Skeleton className="h-48" /> : (
              <div className="space-y-3">
                {momentum?.slice(0, 5).map(team => (
                  <div key={team.teamId} className="flex items-center justify-between p-2 rounded hover:bg-sidebar-accent/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-muted-foreground w-4 text-right">{team.rank}</span>
                      {team.flag?.startsWith('http') 
                        ? <img src={team.flag} alt={team.teamName} className="w-6 h-6 object-contain" />
                        : <span className="text-xl">{team.flag || '🏳️'}</span>}
                      <span className="font-medium">{team.teamName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm text-primary">{team.momentum.toFixed(1)}</span>
                      {team.trend === 'rising' ? <ArrowUpRight className="h-4 w-4 text-primary" /> : 
                       team.trend === 'falling' ? <ArrowDownRight className="h-4 w-4 text-destructive" /> : 
                       <ArrowRight className="h-4 w-4 text-muted-foreground" />}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1 lg:col-span-3 border-border bg-card/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-mono text-sm uppercase tracking-wider text-muted-foreground">
              <Brain className="h-4 w-4" />
              Recent Agent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingActivity ? <Skeleton className="h-32" /> : (
              <div className="space-y-4">
                {activity?.slice(0, 5).map(act => (
                  <div key={act.id} className="flex gap-4 items-start border-b border-border/50 pb-4 last:border-0 last:pb-0">
                    <div className="mt-1">
                      <Badge variant="outline" className="font-mono text-[10px] uppercase bg-secondary/50">{act.agentType}</Badge>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-foreground">{act.summary}</p>
                      <p className="text-xs text-muted-foreground font-mono mt-1">{new Date(act.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, loading, valueClass = "" }: any) {
  return (
    <Card className="border-border bg-card/50 relative overflow-hidden">
      <div className="absolute right-0 top-0 p-4 opacity-10">
        <Icon className="h-16 w-16" />
      </div>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-mono uppercase tracking-wider text-muted-foreground z-10 relative">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-8 w-24" /> : (
          <div className={`text-3xl font-bold font-mono tracking-tight z-10 relative ${valueClass}`}>
            {value !== undefined ? value : '--'}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
