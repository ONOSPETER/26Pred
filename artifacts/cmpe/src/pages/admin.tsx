import { useListWalrusRecords, useRefreshMatches, useRebuildMemory } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, DatabaseZap, HardDrive, ShieldCheck } from "lucide-react";

export default function Admin() {
  const { data: records, isLoading } = useListWalrusRecords();
  const refresh = useRefreshMatches();
  const rebuild = useRebuildMemory();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono uppercase">System Admin</h1>
        <p className="text-muted-foreground font-mono text-sm">WALRUS STORAGE & PIPELINE CONTROL</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-border bg-card/40">
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase text-muted-foreground">Data Operations</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-4">
            <Button 
              variant="outline" 
              onClick={() => refresh.mutate()} 
              disabled={refresh.isPending}
              className="font-mono text-xs border-border hover:bg-secondary"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${refresh.isPending ? 'animate-spin' : ''}`} /> 
              SYNC MATCH DATA
            </Button>
            <Button 
              variant="outline" 
              onClick={() => rebuild.mutate()} 
              disabled={rebuild.isPending}
              className="font-mono text-xs border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <DatabaseZap className={`mr-2 h-4 w-4 ${rebuild.isPending ? 'animate-pulse' : ''}`} /> 
              REBUILD ALL MEMORY
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border bg-card/40">
          <CardHeader>
            <CardTitle className="text-sm font-mono uppercase text-muted-foreground">Walrus Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
               <div className="p-3 bg-primary/10 rounded border border-primary/20">
                 <ShieldCheck className="h-6 w-6 text-primary" />
               </div>
               <div>
                 <div className="text-xs font-mono text-muted-foreground">CONNECTION</div>
                 <div className="font-mono font-bold text-primary">SECURE</div>
               </div>
               <div className="ml-8">
                 <div className="text-xs font-mono text-muted-foreground">TOTAL BLOBS</div>
                 <div className="font-mono font-bold">{records?.length || 0}</div>
               </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border bg-card/40">
        <CardHeader>
          <CardTitle className="text-sm font-mono uppercase text-muted-foreground flex items-center gap-2">
            <HardDrive className="h-4 w-4" /> Walrus Storage Records
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-sidebar">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="font-mono text-xs text-muted-foreground">LAYER</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">ENTITY ID</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">BLOB ID</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">SIZE</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground">SUI TX</TableHead>
                <TableHead className="font-mono text-xs text-muted-foreground text-right">CREATED</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground font-mono">LOADING RECORDS...</TableCell></TableRow>
              ) : records?.length ? (
                records.map((r) => (
                  <TableRow key={r.id} className="border-border border-b hover:bg-sidebar-accent/30">
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px] uppercase bg-secondary/50">
                        {r.layer}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.entityId}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{r.blobId}</TableCell>
                    <TableCell className="font-mono text-xs">{r.size}B</TableCell>
                    <TableCell className="font-mono text-xs">
                      {r.suiTxDigest ? (
                         <span className="text-primary truncate block w-24" title={r.suiTxDigest}>{r.suiTxDigest}</span>
                      ) : (
                        <span className="text-muted-foreground">--</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">
                      {new Date(r.createdAt).toISOString().substring(0, 19).replace('T', ' ')}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground font-mono">NO WALRUS RECORDS FOUND</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
