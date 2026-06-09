import { useGetWeights, useGetPredictionAccuracy, useRunRecalibration } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Settings2, AlertTriangle, CheckCircle2, RotateCw } from "lucide-react";

export default function Calibration() {
  const { data: weights, isLoading: loadingWeights } = useGetWeights();
  const { data: accuracy, isLoading: loadingAccuracy } = useGetPredictionAccuracy();
  const recalibrate = useRunRecalibration();

  const handleRecalibrate = () => {
    recalibrate.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono uppercase">Calibration Lab</h1>
          <p className="text-muted-foreground font-mono text-sm">SIGNAL WEIGHT TUNING & BIAS DETECTION</p>
        </div>
        <Button 
          onClick={handleRecalibrate} 
          disabled={recalibrate.isPending}
          className="font-mono uppercase tracking-wider text-xs bg-accent hover:bg-accent/90 text-accent-foreground"
        >
          {recalibrate.isPending ? <RotateCw className="mr-2 h-4 w-4 animate-spin" /> : <Settings2 className="mr-2 h-4 w-4" />}
          {recalibrate.isPending ? "TUNING..." : "RUN RECALIBRATION"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-1 border-border bg-card/40">
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase text-muted-foreground">Current State</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="text-[10px] font-mono text-muted-foreground mb-2">CALIBRATION SCORE</div>
              <div className="text-4xl font-mono font-bold text-accent">{accuracy ? (accuracy.calibrationScore * 100).toFixed(1) : '--'}%</div>
            </div>

            <div className="space-y-3">
              <div className="text-[10px] font-mono text-muted-foreground uppercase border-b border-border/50 pb-1">Current Weights</div>
              {weights?.current && Object.entries(weights.current).map(([key, val]) => (
                <div key={key} className="flex justify-between items-center text-sm font-mono">
                  <span className="uppercase text-muted-foreground">{key}</span>
                  <span className="text-foreground">{(val as number).toFixed(3)}</span>
                </div>
              ))}
            </div>

            {accuracy?.biasDetected && accuracy.biasDetected.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-border/50">
                <div className="text-[10px] font-mono text-accent uppercase flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3"/> Bias Detected
                </div>
                {accuracy.biasDetected.map(b => (
                  <Badge key={b} variant="outline" className="w-full justify-start text-[10px] font-mono border-accent/50 text-accent bg-accent/10">
                    {b}
                  </Badge>
                ))}
              </div>
            )}
            
            {accuracy?.biasDetected && accuracy.biasDetected.length === 0 && (
              <div className="pt-4 border-t border-border/50 flex items-center gap-2 text-xs font-mono text-primary">
                <CheckCircle2 className="w-4 h-4"/> NO SYSTEMIC BIAS DETECTED
              </div>
            )}
          </CardContent>
        </Card>

        <div className="col-span-1 lg:col-span-2 space-y-6">
          <Card className="border-border bg-card/40">
            <CardHeader>
              <CardTitle className="text-sm font-mono uppercase text-muted-foreground">System Accuracy by Day</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              {accuracy && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={accuracy.byDay} margin={{ top: 5, right: 0, bottom: 5, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                    <XAxis dataKey="day" stroke="#ffffff50" tickFormatter={(v) => `D${v}`} axisLine={false} tickLine={false} />
                    <YAxis stroke="#ffffff50" tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0a0e1a', borderColor: '#ffffff20', fontFamily: 'monospace' }} formatter={(val: number) => [`${(val * 100).toFixed(1)}%`, 'Accuracy']} />
                    <Bar dataKey="accuracy" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card className="border-border bg-card/40">
            <CardHeader>
              <CardTitle className="text-sm font-mono uppercase text-muted-foreground">Global Weight Adjustments</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              {weights && (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weights.history} margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                    <XAxis dataKey="day" stroke="#ffffff50" tickFormatter={(v) => `D${v}`} />
                    <YAxis stroke="#ffffff50" />
                    <Tooltip contentStyle={{ backgroundColor: '#0a0e1a', borderColor: '#ffffff20', fontFamily: 'monospace' }} />
                    <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: '12px' }} />
                    <Line type="stepAfter" dataKey="weights.elo" name="Elo" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    <Line type="stepAfter" dataKey="weights.form" name="Form" stroke="#22c55e" strokeWidth={2} dot={false} />
                    <Line type="stepAfter" dataKey="weights.fatigue" name="Fatigue" stroke="#ef4444" strokeWidth={2} dot={false} />
                    <Line type="stepAfter" dataKey="weights.momentum" name="Momentum" stroke="#eab308" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
