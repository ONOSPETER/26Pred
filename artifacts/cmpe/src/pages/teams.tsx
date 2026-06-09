import { useListTeams } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Database, TrendingUp, AlertCircle, Shield } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Teams() {
  const { data: teams, isLoading } = useListTeams();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono uppercase">Team Entities</h1>
        <p className="text-muted-foreground font-mono text-sm">MEMORY STATE & SIGNALS</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1,2,3,4,5,6,7,8].map(i => <Skeleton key={i} className="h-64 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {teams?.map(team => (
            <Card key={team.id} className="border-border bg-card/40 hover:bg-card/60 transition-colors relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-2">
                <Badge variant="outline" className="font-mono text-[10px] bg-sidebar border-border">
                  <Database className="w-3 h-3 mr-1 text-primary"/> {team.memoryCount}
                </Badge>
              </div>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-3">
                  {team.flag?.startsWith('http')
                    ? <img src={team.flag} alt={team.name} className="w-8 h-8 object-contain" />
                    : <span className="text-3xl">{team.flag || '🏳️'}</span>}
                  <div>
                    <CardTitle className="text-lg font-bold">{team.name}</CardTitle>
                    <p className="text-xs text-muted-foreground font-mono">{team.shortName} {team.group ? `• GRP ${team.group}` : ''}</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <SignalBar label="ELO" value={team.elo} max={2500} color="bg-blue-500" />
                  <SignalBar label="FORM" value={team.form} max={1} color="bg-green-500" />
                  <SignalBar label="MOMENTUM" value={team.momentum} max={1} color="bg-primary" />
                  <SignalBar label="FATIGUE" value={team.fatigue} max={1} color="bg-destructive" />
                </div>
                
                {team.tacticalTags?.length > 0 && (
                  <div className="pt-2 border-t border-border/50">
                    <div className="flex flex-wrap gap-1">
                      {team.tacticalTags.map(tag => (
                        <Badge key={tag} variant="secondary" className="text-[9px] font-mono uppercase bg-secondary/50 hover:bg-secondary">
                          <Shield className="w-2 h-2 mr-1"/> {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                
                {(team.injuries ?? []).length > 0 && (
                  <div className="pt-2 border-t border-border/50">
                    <div className="flex items-center gap-1 text-xs text-accent font-mono mb-1">
                      <AlertCircle className="w-3 h-3" /> KEY INJURIES
                    </div>
                    <div className="text-xs text-muted-foreground line-clamp-2">
                      {(team.injuries ?? []).join(", ")}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function SignalBar({ label, value, max, color }: any) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
        <span>{label}</span>
        <span>{value.toFixed(2)}</span>
      </div>
      <div className="h-1.5 w-full bg-secondary overflow-hidden rounded-full">
        <div className={`h-full ${color}`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}
