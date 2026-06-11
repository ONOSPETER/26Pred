import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Zap } from "lucide-react";

interface Team {
  id: string;
  name: string;
  shortName: string;
  flag: string;
  group: string | null;
  elo: number;
}

async function fetchTeams(): Promise<Team[]> {
  const r = await fetch("/api/teams");
  if (!r.ok) throw new Error("Failed to fetch teams");
  return r.json();
}

async function createTab(homeTeamId: string, awayTeamId: string): Promise<{ id: number }> {
  const r = await fetch("/api/tabs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ homeTeamId, awayTeamId }),
  });
  if (!r.ok) throw new Error("Failed to create tab");
  return r.json();
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (id: number) => void;
}

export function NewTabModal({ open, onClose, onCreated }: Props) {
  const [search, setSearch] = useState("");
  const [homeId, setHomeId] = useState<string | null>(null);
  const [awayId, setAwayId] = useState<string | null>(null);
  const qc = useQueryClient();

  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: fetchTeams, enabled: open });

  const filtered = useMemo(() => {
    if (!search.trim()) return teams.slice(0, 32);
    const q = search.toLowerCase();
    return teams.filter(t => t.name.toLowerCase().includes(q) || t.shortName.toLowerCase().includes(q)).slice(0, 32);
  }, [teams, search]);

  const { mutate: create, isPending } = useMutation({
    mutationFn: () => createTab(homeId!, awayId!),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["tabs"] });
      setHomeId(null);
      setAwayId(null);
      setSearch("");
      onCreated(data.id);
    },
  });

  const homeTeam = teams.find(t => t.id === homeId);
  const awayTeam = teams.find(t => t.id === awayId);

  function selectTeam(id: string) {
    if (!homeId) { setHomeId(id); return; }
    if (!awayId && id !== homeId) { setAwayId(id); return; }
    if (id === homeId) { setHomeId(awayId); setAwayId(null); return; }
    setAwayId(id);
  }

  function isSelected(id: string) { return id === homeId || id === awayId; }
  function selectionLabel(id: string) {
    if (id === homeId) return "Home";
    if (id === awayId) return "Away";
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) { setHomeId(null); setAwayId(null); setSearch(""); onClose(); } }}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <div className="w-6 h-6 rounded-md bg-brand-gradient flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-white" />
            </div>
            New Match Tab
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Pick two teams for a focused prediction chat.
          </DialogDescription>
        </DialogHeader>

        {/* Selected teams preview */}
        <div className="px-6 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <TeamSlot team={homeTeam} label="Home" />
            <div className="text-muted-foreground font-bold text-sm">VS</div>
            <TeamSlot team={awayTeam} label="Away" />
          </div>
        </div>

        <div className="px-6 py-3 border-b border-border flex-shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9 h-9 text-sm"
              placeholder="Search teams…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {!homeId && <p className="text-xs text-muted-foreground mt-2">Click a team to set as <span className="font-medium text-primary">Home</span></p>}
          {homeId && !awayId && <p className="text-xs text-muted-foreground mt-2">Click a team to set as <span className="font-medium text-orange-500 dark:text-orange-400">Away</span></p>}
          {homeId && awayId && <p className="text-xs text-primary mt-2 font-medium">Ready! Hit Start to open the chat.</p>}
        </div>

        {/* Team grid */}
        <div className="overflow-y-auto flex-1 px-4 py-3">
          <div className="grid grid-cols-2 gap-2">
            {filtered.map(team => {
              const sel = isSelected(team.id);
              const label = selectionLabel(team.id);
              return (
                <button
                  key={team.id}
                  onClick={() => selectTeam(team.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left text-sm transition-all ${
                    sel
                      ? label === "Home"
                        ? "border-primary bg-primary/10 text-primary font-medium"
                        : "border-orange-400 bg-orange-400/10 text-orange-600 dark:text-orange-400 font-medium"
                      : "border-border hover:border-primary/50 hover:bg-accent"
                  }`}
                >
                  <span className="text-lg leading-none">{team.flag}</span>
                  <div className="flex-1 min-w-0">
                    <div className="truncate font-medium text-xs">{team.name}</div>
                    <div className="text-[10px] text-muted-foreground">{team.group ? `Grp ${team.group}` : team.shortName}</div>
                  </div>
                  {label && (
                    <span className={`text-[9px] font-bold uppercase rounded px-1 py-0.5 flex-shrink-0 ${
                      label === "Home" ? "bg-primary/20 text-primary" : "bg-orange-400/20 text-orange-600 dark:text-orange-400"
                    }`}>{label}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border flex gap-3 flex-shrink-0">
          <Button variant="outline" className="flex-1" onClick={() => { setHomeId(null); setAwayId(null); setSearch(""); onClose(); }}>
            Cancel
          </Button>
          <Button
            className="flex-1 bg-brand-gradient hover:opacity-90 text-white gap-2"
            disabled={!homeId || !awayId || isPending}
            onClick={() => create()}
          >
            {isPending ? "Creating…" : "Start Chat"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TeamSlot({ team, label }: { team?: Team; label: string }) {
  return (
    <div className={`flex-1 flex items-center gap-2 rounded-lg border px-3 py-2.5 min-h-[52px] ${team ? (label === "Home" ? "border-primary bg-primary/5" : "border-orange-400 bg-orange-400/5") : "border-dashed border-border"}`}>
      {team ? (
        <>
          <span className="text-2xl">{team.flag}</span>
          <div>
            <div className="text-xs font-semibold leading-tight">{team.name}</div>
            <div className={`text-[9px] font-bold uppercase ${label === "Home" ? "text-primary" : "text-orange-500"}`}>{label}</div>
          </div>
        </>
      ) : (
        <div className="text-xs text-muted-foreground">{label} team…</div>
      )}
    </div>
  );
}
