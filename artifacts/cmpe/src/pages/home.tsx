import { useState } from "react";
import { Zap, MessageCircle, TrendingUp, Brain, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NewTabModal } from "@/components/new-tab-modal";
import { useLocation } from "wouter";

export function HomePage() {
  const [showModal, setShowModal] = useState(false);
  const [, navigate] = useLocation();

  return (
    <div className="h-full flex flex-col items-center justify-center px-6 py-12 select-none">
      <div className="max-w-md w-full text-center space-y-8">
        {/* Logo mark */}
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-primary/20">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-brand-gradient tracking-tight">26pred</h1>
            <p className="text-muted-foreground text-sm mt-1">AI-powered World Cup 2026 predictions</p>
          </div>
        </div>

        {/* CTA */}
        <div className="space-y-3">
          <Button
            className="w-full h-11 bg-brand-gradient hover:opacity-90 text-white font-semibold text-base gap-2 shadow-md shadow-primary/20"
            onClick={() => setShowModal(true)}
          >
            <MessageCircle className="w-4 h-4" />
            Create a Match Tab
          </Button>
          <p className="text-xs text-muted-foreground">
            Pick any two World Cup teams and ask anything
          </p>
        </div>

        {/* Feature grid */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: TrendingUp, label: "Live Stats", desc: "ELO, form & momentum" },
            { icon: Brain, label: "AI Analysis", desc: "Gemini-powered" },
            { icon: Database, label: "Walrus Memory", desc: "Context persists" },
          ].map(({ icon: Icon, label, desc }) => (
            <div key={label} className="flex flex-col items-center gap-2 p-3 rounded-xl border border-border bg-card text-center">
              <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
                <Icon className="w-4 h-4 text-accent-foreground" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">{label}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">{desc}</div>
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-muted-foreground/60">
          Each tab has full context: team stats, player data & chat history — stored on Walrus
        </p>
      </div>

      <NewTabModal
        open={showModal}
        onClose={() => setShowModal(false)}
        onCreated={(id) => { setShowModal(false); navigate(`/tabs/${id}`); }}
      />
    </div>
  );
}
