import { useState } from "react";
import { useGetPredictionEvolution, useGetMemoryStats, useListKnowledge } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Database, GitCompare, Share2, ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";

export default function MemoryCenter() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const { data: evolutions } = useGetPredictionEvolution();
  const { data: stats } = useGetMemoryStats();
  const { data: knowledge } = useListKnowledge();

  const evolution = evolutions?.[selectedIdx];
  const total = evolutions?.length ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono uppercase">Memory Center</h1>
        <p className="text-muted-foreground font-mono text-sm">PREDICTION EVOLUTION & KNOWLEDGE GRAPH</p>
      </div>

      {evolution ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="border-primary text-primary bg-primary/10 font-mono text-sm py-1 px-3">
                WALRUS MEMORY ACTIVE
              </Badge>
              <span className="font-mono text-sm text-muted-foreground">{evolution.homeTeam} vs {evolution.awayTeam}</span>
            </div>
            {total > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0 border-border"
                  onClick={() => setSelectedIdx(i => Math.max(0, i - 1))}
                  disabled={selectedIdx === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="font-mono text-xs text-muted-foreground">{selectedIdx + 1} / {total}</span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0 border-border"
                  onClick={() => setSelectedIdx(i => Math.min(total - 1, i + 1))}
                  disabled={selectedIdx === total - 1}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="border-border bg-card/40 relative">
              <div className="absolute top-0 right-0 p-3">
                <Badge variant="secondary" className="font-mono">DAY 1</Badge>
              </div>
              <CardHeader>
                <CardTitle className="text-sm font-mono text-muted-foreground uppercase">Initial State</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="text-4xl font-mono font-bold">{evolution.day1.predictedOutcome.replace('_', ' ')}</div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-sm font-mono text-muted-foreground">CONFIDENCE</span>
                    <Progress value={evolution.day1.confidence * 100} className="w-24 h-2" />
                    <span className="text-sm font-mono">{(evolution.day1.confidence * 100).toFixed(1)}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-background/50 rounded p-2 border border-border/50">
                    <div className="text-xs text-muted-foreground font-mono">HOME</div>
                    <div className="text-lg font-mono font-bold text-blue-400">{(evolution.day1.homeWinProb * 100).toFixed(0)}%</div>
                  </div>
                  <div className="bg-background/50 rounded p-2 border border-border/50">
                    <div className="text-xs text-muted-foreground font-mono">DRAW</div>
                    <div className="text-lg font-mono font-bold text-yellow-400">{(evolution.day1.drawProb * 100).toFixed(0)}%</div>
                  </div>
                  <div className="bg-background/50 rounded p-2 border border-border/50">
                    <div className="text-xs text-muted-foreground font-mono">AWAY</div>
                    <div className="text-lg font-mono font-bold text-red-400">{(evolution.day1.awayWinProb * 100).toFixed(0)}%</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono text-muted-foreground">MEMORIES UTILIZED</div>
                  <div className="text-2xl font-mono">{evolution.day1.memoriesUsed}</div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono text-muted-foreground">KEY FACTORS</div>
                  <div className="flex flex-wrap gap-2">
                    {evolution.day1.keyFactors.map(f => (
                      <Badge key={f} variant="outline" className="text-[10px] font-mono bg-background text-foreground border-border">{f}</Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-primary/50 bg-primary/5 relative shadow-[0_0_30px_rgba(34,197,94,0.1)]">
              <div className="absolute top-0 right-0 p-3">
                <Badge variant="default" className="font-mono bg-primary text-primary-foreground">DAY 15</Badge>
              </div>
              <CardHeader>
                <CardTitle className="text-sm font-mono text-primary uppercase">Evolved State</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div className="text-4xl font-mono font-bold text-primary">{evolution.day15.predictedOutcome.replace('_', ' ')}</div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-sm font-mono text-muted-foreground">CONFIDENCE</span>
                    <Progress value={evolution.day15.confidence * 100} className="w-24 h-2 bg-primary/20 [&>div]:bg-primary" />
                    <span className="text-sm font-mono text-primary">{(evolution.day15.confidence * 100).toFixed(1)}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-background/50 rounded p-2 border border-primary/20">
                    <div className="text-xs text-muted-foreground font-mono">HOME</div>
                    <div className="text-lg font-mono font-bold text-blue-400">{(evolution.day15.homeWinProb * 100).toFixed(0)}%</div>
                  </div>
                  <div className="bg-background/50 rounded p-2 border border-primary/20">
                    <div className="text-xs text-muted-foreground font-mono">DRAW</div>
                    <div className="text-lg font-mono font-bold text-yellow-400">{(evolution.day15.drawProb * 100).toFixed(0)}%</div>
                  </div>
                  <div className="bg-background/50 rounded p-2 border border-primary/20">
                    <div className="text-xs text-muted-foreground font-mono">AWAY</div>
                    <div className="text-lg font-mono font-bold text-red-400">{(evolution.day15.awayWinProb * 100).toFixed(0)}%</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono text-muted-foreground">MEMORIES UTILIZED</div>
                  <div className="text-2xl font-mono text-primary flex items-center gap-2">
                    {evolution.day15.memoriesUsed}
                    <Badge variant="outline" className="text-[10px] border-primary text-primary">+{evolution.memoryDelta} NEW</Badge>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono text-muted-foreground">KEY FACTORS</div>
                  <div className="flex flex-wrap gap-2">
                    {evolution.day15.keyFactors.map(f => (
                      <Badge key={f} variant="outline" className="text-[10px] font-mono border-primary/50 text-primary bg-primary/10">{f}</Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {evolution.day1.predictedOutcome !== evolution.day15.predictedOutcome && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-accent/10 border border-accent/30">
              <ArrowRight className="w-4 h-4 text-accent flex-shrink-0" />
              <span className="text-sm font-mono text-accent">
                PREDICTION SHIFTED: {evolution.day1.predictedOutcome.replace('_', ' ')} → {evolution.day15.predictedOutcome.replace('_', ' ')}
              </span>
            </div>
          )}

          <Card className="border-border bg-card/40">
            <CardHeader>
              <CardTitle className="text-sm font-mono uppercase text-muted-foreground flex items-center gap-2">
                <GitCompare className="w-4 h-4"/> Reason Delta
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg leading-relaxed font-serif text-foreground/90">{evolution.reasoning}</p>
            </CardContent>
          </Card>

          <Card className="border-border bg-card/40">
            <CardHeader>
              <CardTitle className="text-sm font-mono uppercase text-muted-foreground flex items-center gap-2">
                <LineChart className="w-4 h-4"/> Signal Weight Evolution
              </CardTitle>
            </CardHeader>
            <CardContent className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={evolution.weightEvolution} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="day" stroke="#ffffff50" tickFormatter={(v) => `D${v}`} />
                  <YAxis stroke="#ffffff50" domain={[0, 0.5]} tickFormatter={(v) => `${(v*100).toFixed(0)}%`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0a0e1a', borderColor: '#ffffff20', fontFamily: 'monospace' }}
                    formatter={(v: number) => `${(v * 100).toFixed(1)}%`}
                    labelFormatter={(l) => `Day ${l}`}
                  />
                  <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: '12px' }} />
                  <Line type="monotone" dataKey="weights.elo" name="Elo" stroke="#3b82f6" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="weights.form" name="Form" stroke="#22c55e" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="weights.fatigue" name="Fatigue" stroke="#ef4444" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="weights.momentum" name="Momentum" stroke="#eab308" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="weights.headToHead" name="H2H" stroke="#a855f7" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="border-dashed border-border bg-transparent p-12 text-center">
          <div className="text-muted-foreground font-mono">RUN PREDICTION EVOLUTION PIPELINE TO VIEW COMPARISON</div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-6 border-t border-border">
        <Card className="col-span-1 lg:col-span-2 border-border bg-card/40">
          <CardHeader>
             <CardTitle className="text-sm font-mono uppercase text-muted-foreground flex items-center gap-2">
              <Database className="w-4 h-4"/> Memory Growth
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {stats && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.growth} margin={{ top: 5, right: 0, bottom: 5, left: 0 }}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="day" stroke="#ffffff50" tickFormatter={(v) => `D${v}`} />
                  <YAxis stroke="#ffffff50" />
                  <Tooltip contentStyle={{ backgroundColor: '#0a0e1a', borderColor: '#ffffff20', fontFamily: 'monospace' }} />
                  <Area type="monotone" dataKey="count" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card/40">
          <CardHeader>
             <CardTitle className="text-sm font-mono uppercase text-muted-foreground flex items-center gap-2">
              <Share2 className="w-4 h-4 text-accent"/> Extracted Knowledge
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {knowledge?.slice(0, 5).map(k => (
                <div key={k.id} className="p-3 bg-secondary/30 rounded border border-border/50">
                  <p className="text-sm mb-2">{k.belief}</p>
                  <div className="flex items-center justify-between mt-2">
                    <Badge variant="outline" className="text-[10px] font-mono bg-background border-border text-muted-foreground">EVID: {k.evidenceCount}</Badge>
                    <div className="flex items-center gap-2">
                      <Progress value={k.confidence * 100} className="w-12 h-1.5" />
                      <span className="text-[10px] font-mono text-accent">{(k.confidence * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                </div>
              ))}
              {(!knowledge || knowledge.length === 0) && (
                <div className="text-center p-4 text-muted-foreground font-mono text-xs border border-dashed border-border rounded">
                  RESOLVE PREDICTIONS TO EXTRACT KNOWLEDGE
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
