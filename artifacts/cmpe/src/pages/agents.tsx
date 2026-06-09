import { useGetAgentsStatus, getGetAgentsStatusQueryKey, useGetAgentActivity, getGetAgentActivityQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, Brain, Server, ShieldAlert, Cpu } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Agents() {
  const { data: statuses, isLoading: loadingStatus } = useGetAgentsStatus({ query: { refetchInterval: 10000, queryKey: getGetAgentsStatusQueryKey() } });
  const { data: activities, isLoading: loadingActivity } = useGetAgentActivity({ query: { refetchInterval: 10000, queryKey: getGetAgentActivityQueryKey() } });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono uppercase">Agent Swarm</h1>
        <p className="text-muted-foreground font-mono text-sm">AUTONOMOUS ANALYST NETWORK STATUS</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {loadingStatus ? [1,2,3,4].map(i => <Skeleton key={i} className="h-48" />) : 
          statuses?.map(agent => (
            <Card key={agent.name} className="border-border bg-card/40 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-3">
                <Badge variant={agent.status === 'idle' ? 'outline' : agent.status === 'running' ? 'default' : 'destructive'} 
                  className={`font-mono text-[10px] uppercase ${agent.status === 'running' ? 'bg-primary text-primary-foreground animate-pulse' : 'text-muted-foreground'}`}>
                  {agent.status}
                </Badge>
              </div>
              <CardHeader>
                <CardTitle className="text-lg font-mono uppercase tracking-wider flex items-center gap-2">
                  <Cpu className={`w-5 h-5 ${agent.status === 'running' ? 'text-primary' : 'text-muted-foreground'}`} />
                  {agent.name}
                </CardTitle>
                <div className="text-xs font-mono text-muted-foreground">TYPE: {agent.type}</div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono text-muted-foreground">TOTAL RUNS</div>
                    <div className="font-mono text-xl">{agent.totalRuns}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono text-muted-foreground">SUCCESS RATE</div>
                    <div className="font-mono text-xl text-primary">{(agent.successRate * 100).toFixed(1)}%</div>
                  </div>
                </div>
                <div className="pt-3 border-t border-border/50">
                  <div className="text-[10px] font-mono text-muted-foreground mb-1">LAST OUTPUT</div>
                  <div className="text-xs font-mono text-foreground/80 line-clamp-2 bg-sidebar p-2 rounded border border-border/50">
                    {agent.lastOutput || 'No output recorded'}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        }
      </div>

      <Card className="border-border bg-card/40 mt-8">
        <CardHeader>
          <CardTitle className="text-sm font-mono uppercase text-muted-foreground flex items-center gap-2">
            <Activity className="w-4 h-4"/> Swarm Activity Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingActivity ? <Skeleton className="h-64" /> : (
            <div className="space-y-0 pl-4 border-l-2 border-border/30 relative">
              {activities?.map((act, i) => (
                <div key={act.id} className="relative pl-6 pb-6 last:pb-0">
                  <div className="absolute left-[-5px] top-1 w-2 h-2 rounded-full bg-primary ring-4 ring-background" />
                  <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4 mb-1">
                    <Badge variant="outline" className="w-fit font-mono text-[10px] uppercase bg-secondary/50 border-border">
                      {act.agentType}
                    </Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {new Date(act.createdAt).toISOString().replace('T', ' ').substring(0, 19)}
                    </span>
                    <Badge variant="outline" className="w-fit font-mono text-[10px] bg-transparent border-border text-foreground/50">
                      ID: {act.entityId.substring(0, 8)}...
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground/90 font-mono mt-1">{act.summary}</p>
                  <div className="text-xs font-mono text-primary mt-1 uppercase tracking-wider">{act.action.replace('_', ' ')}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
