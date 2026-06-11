import { ReactNode, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Moon, Sun, Plus, Trash2, Menu, X, Zap, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { NewTabModal } from "@/components/new-tab-modal";

interface Tab {
  id: number;
  title: string;
  homeTeamName: string;
  awayTeamName: string;
  homeTeamFlag: string;
  awayTeamFlag: string;
  messageCount: number;
  lastMessageAt: string | null;
}

async function fetchTabs(): Promise<Tab[]> {
  const r = await fetch("/api/tabs");
  if (!r.ok) throw new Error("Failed to fetch tabs");
  return r.json();
}

async function deleteTab(id: number): Promise<void> {
  await fetch(`/api/tabs/${id}`, { method: "DELETE" });
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNewTab, setShowNewTab] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [location, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: tabs = [] } = useQuery({ queryKey: ["tabs"], queryFn: fetchTabs, refetchInterval: 10_000 });

  const { mutate: removeTab } = useMutation({
    mutationFn: deleteTab,
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["tabs"] });
      if (location === `/tabs/${id}`) navigate("/");
    },
  });

  // Close sidebar on navigation (mobile)
  useEffect(() => { setSidebarOpen(false); }, [location]);

  const activeTabId = location.startsWith("/tabs/") ? parseInt(location.split("/tabs/")[1], 10) : null;

  function handleDelete(e: React.MouseEvent, id: number) {
    e.preventDefault();
    e.stopPropagation();
    setDeletingId(id);
    removeTab(id, { onSettled: () => setDeletingId(null) });
  }

  const Sidebar = (
    <div className="flex flex-col h-full bg-sidebar border-r border-sidebar-border">
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-sidebar-border flex-shrink-0">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-brand-gradient flex items-center justify-center flex-shrink-0">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight text-brand-gradient select-none">26pred</span>
        </Link>
        <button
          className="lg:hidden p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
          onClick={() => setSidebarOpen(false)}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* New Tab button */}
      <div className="px-3 py-3 flex-shrink-0">
        <Button
          className="w-full bg-brand-gradient hover:opacity-90 text-white font-medium gap-2 h-9 text-sm shadow-sm"
          onClick={() => setShowNewTab(true)}
        >
          <Plus className="w-4 h-4" />
          New Match Tab
        </Button>
      </div>

      {/* Tab list */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5 min-h-0">
        {tabs.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            <MessageCircle className="w-6 h-6 mx-auto mb-2 opacity-40" />
            No tabs yet.<br />Create one above.
          </div>
        ) : (
          tabs.map(tab => {
            const isActive = activeTabId === tab.id;
            return (
              <Link
                key={tab.id}
                href={`/tabs/${tab.id}`}
                className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-all cursor-pointer ${
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                }`}
              >
                <span className="text-base flex-shrink-0">{tab.homeTeamFlag}</span>
                <div className="flex-1 min-w-0">
                  <div className="truncate text-xs font-medium leading-tight">
                    {tab.homeTeamName}
                    <span className="text-muted-foreground mx-1 font-light">vs</span>
                    {tab.awayTeamName}
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    {tab.messageCount > 0 ? `${tab.messageCount} messages` : "No messages yet"}
                  </div>
                </div>
                <span className="text-base flex-shrink-0">{tab.awayTeamFlag}</span>
                <button
                  className="opacity-0 group-hover:opacity-100 flex-shrink-0 p-0.5 rounded text-muted-foreground hover:text-destructive transition-all"
                  onClick={(e) => handleDelete(e, tab.id)}
                  disabled={deletingId === tab.id}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </Link>
            );
          })
        )}
      </div>

      {/* Bottom bar */}
      <div className="px-3 py-3 border-t border-sidebar-border flex items-center justify-between flex-shrink-0">
        <span className="text-[10px] text-muted-foreground font-mono">WC2026 • Powered by Walrus</span>
        <button
          onClick={toggle}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors"
          title="Toggle theme"
        >
          {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 flex-shrink-0 flex-col">
        {Sidebar}
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 flex flex-col shadow-2xl z-10">
            {Sidebar}
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-background flex-shrink-0">
          <button
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-brand-gradient flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-base text-brand-gradient">26pred</span>
          </div>
          <div className="flex-1" />
          <button onClick={toggle} className="p-1.5 rounded-md text-muted-foreground hover:text-foreground transition-colors">
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex-1 overflow-hidden">
          {children}
        </div>
      </main>

      <NewTabModal open={showNewTab} onClose={() => setShowNewTab(false)} onCreated={(id) => { setShowNewTab(false); navigate(`/tabs/${id}`); }} />
    </div>
  );
}
