import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Activity, Brain, Database, LayoutDashboard, LineChart, Settings, ShieldAlert, Target } from "lucide-react";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/predictions", label: "Predictions", icon: Target },
    { href: "/teams", label: "Teams", icon: ShieldAlert },
    { href: "/memory", label: "Memory Center", icon: Brain },
    { href: "/agents", label: "Agents", icon: Activity },
    { href: "/calibration", label: "Calibration", icon: LineChart },
    { href: "/admin", label: "Admin", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen bg-background text-foreground dark selection:bg-primary selection:text-primary-foreground">
      <aside className="w-64 border-r border-border bg-sidebar flex-shrink-0 flex flex-col">
        <div className="p-6 border-b border-border flex flex-col gap-2">
          <h1 className="text-xl font-bold font-mono tracking-tight text-primary">CMPE</h1>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse"></span>
            <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Walrus Memory</span>
          </div>
        </div>
        <nav className="flex-1 py-4 flex flex-col gap-1 px-3">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-sidebar-accent text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50'}`}>
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-border text-xs text-muted-foreground font-mono">
          SYS_STATUS: ONLINE<br/>
          LATENCY: 12ms
        </div>
      </aside>
      <main className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-auto p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
