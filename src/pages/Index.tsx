import { Link } from "react-router-dom";
import { ArrowRight, FileText, Share2, Zap, History } from "lucide-react";
import { Button } from "@/components/ui/button";

const Index = () => {
  return (
    <div className="min-h-screen bg-gradient-soft">
      <header className="px-5 pt-6 pb-4 flex items-center justify-between max-w-5xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-gradient-brand grid place-items-center text-primary-foreground font-bold shadow-elegant">
            W
          </div>
          <div className="leading-tight">
            <div className="font-bold tracking-tight" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              WELMA
            </div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground -mt-0.5">
              Facture
            </div>
          </div>
        </div>
        <Link to="/historique" className="text-sm text-muted-foreground hover:text-primary inline-flex items-center gap-1.5">
          <History className="h-4 w-4" /> Historique
        </Link>
      </header>

      <main className="px-5 pt-8 pb-16 max-w-5xl mx-auto">
        <section className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 rounded-full bg-accent text-accent-foreground px-3 py-1 text-xs font-medium">
            <Zap className="h-3.5 w-3.5" /> Facture en 30 secondes
          </div>
          <h1
            className="mt-5 text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground"
            style={{ fontFamily: "'Space Grotesk', sans-serif" }}
          >
            Vos factures pro,
            <br />
            <span className="bg-gradient-brand bg-clip-text text-transparent">
              partagées sur WhatsApp.
            </span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-muted-foreground">
            Créez vos factures en quelques secondes et partagez-les directement à vos clients sur WhatsApp.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild variant="brand" size="xl">
              <Link to="/nouvelle">
                Créer une facture <ArrowRight className="ml-1.5 h-5 w-5" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="xl">
              <Link to="/historique">Voir l'historique</Link>
            </Button>
          </div>
        </section>

        <section className="mt-16 grid sm:grid-cols-3 gap-4">
          {[
            { icon: FileText, title: "Aperçu en direct", desc: "Voyez votre facture se construire en temps réel." },
            { icon: Share2, title: "WhatsApp en 1 clic", desc: "Image PNG optimisée + envoi direct au client." },
            { icon: History, title: "Historique cloud", desc: "Factures sauvegardees dans Supabase pour usage reel." },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl bg-card p-5 shadow-card border border-border">
              <div className="h-10 w-10 rounded-xl bg-accent text-accent-foreground grid place-items-center">
                <f.icon className="h-5 w-5" />
              </div>
              <div className="mt-3 font-semibold">{f.title}</div>
              <div className="text-sm text-muted-foreground mt-1">{f.desc}</div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};

export default Index;
