import { useState } from "react";
import { useListPredictions, useListTeams, useCreatePrediction } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Target, Plus, Database, Activity } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export default function Predictions() {
  const { data: predictions, isLoading } = useListPredictions();
  const { data: teams } = useListTeams();
  const createPrediction = useCreatePrediction();
  const [open, setOpen] = useState(false);
  
  const [homeTeamId, setHomeTeamId] = useState("");
  const [awayTeamId, setAwayTeamId] = useState("");

  const handleCreate = () => {
    if (!homeTeamId || !awayTeamId) return;
    createPrediction.mutate({ data: { homeTeamId, awayTeamId, matchId: `temp-${Date.now()}` } }, {
      onSuccess: () => {
        setOpen(false);
        // Toast logic would go here
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono uppercase">Predictions</h1>
          <p className="text-muted-foreground font-mono text-sm">ALL GENERATED MATCH OUTCOMES</p>
        </div>
        
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono uppercase tracking-wider text-xs bg-primary hover:bg-primary/90 text-primary-foreground">
              <Plus className="mr-2 h-4 w-4" /> Generate Prediction
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-border sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="font-mono uppercase tracking-wider">New Prediction</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <label className="text-xs font-mono text-muted-foreground uppercase">Home Team</label>
                <Select value={homeTeamId} onValueChange={setHomeTeamId}>
                  <SelectTrigger className="border-border bg-background">
                    <SelectValue placeholder="Select team..." />
                  </SelectTrigger>
                  <SelectContent>
                    {teams?.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-mono text-muted-foreground uppercase">Away Team</label>
                <Select value={awayTeamId} onValueChange={setAwayTeamId}>
                  <SelectTrigger className="border-border bg-background">
                    <SelectValue placeholder="Select team..." />
                  </SelectTrigger>
                  <SelectContent>
                    {teams?.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleCreate} disabled={!homeTeamId || !awayTeamId || createPrediction.isPending} className="mt-4 font-mono bg-primary text-primary-foreground hover:bg-primary/90">
                {createPrediction.isPending ? "GENERATING..." : "RUN PIPELINE"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="border-border bg-card/50">
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-sidebar">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="font-mono text-xs text-muted-foreground">MATCH</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">DAY</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">PREDICTION</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">CONFIDENCE</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">SIGNALS</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground text-right">MEMORIES</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground font-mono">LOADING...</TableCell></TableRow>
              ) : predictions?.length ? (
                predictions.map((p) => (
                  <TableRow key={p.id} className="border-border border-b hover:bg-sidebar-accent/30 transition-colors">
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span className="w-24 text-right">{p.homeTeam}</span>
                        <span className="text-muted-foreground text-xs font-mono px-2 bg-secondary rounded">VS</span>
                        <span className="w-24">{p.awayTeam}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{p.tournamentDay}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`font-mono text-[10px] ${p.predictedOutcome === 'HOME_WIN' ? 'border-primary text-primary bg-primary/10' : p.predictedOutcome === 'AWAY_WIN' ? 'border-accent text-accent bg-accent/10' : 'border-muted-foreground text-muted-foreground'}`}>
                        {p.predictedOutcome.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress value={p.confidence * 100} className="w-16 h-2" />
                        <span className="font-mono text-xs">{(p.confidence * 100).toFixed(0)}%</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 text-[10px] font-mono">
                        <span className="px-1.5 py-0.5 rounded bg-secondary text-muted-foreground" title="Elo">E:{(p.signals.elo * 100).toFixed(0)}</span>
                        <span className="px-1.5 py-0.5 rounded bg-secondary text-primary" title="Momentum">M:{(p.signals.momentum * 100).toFixed(0)}</span>
                        <span className="px-1.5 py-0.5 rounded bg-secondary text-accent" title="Knowledge">K:{(p.signals.knowledge * 100).toFixed(0)}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="secondary" className="font-mono"><Database className="w-3 h-3 mr-1"/> {p.memoriesUsed}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground font-mono">NO PREDICTIONS FOUND</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
