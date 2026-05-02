import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Eye, FileText, Plus, Share2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Invoice,
  formatDate,
  formatMoney,
  grandTotal,
  listInvoices,
  removeInvoice,
  sanitizePhone,
} from "@/lib/invoice";

const History = () => {
  const [list, setList] = useState<Invoice[]>([]);

  useEffect(() => {
    void refresh();
  }, []);

  const refresh = async () => {
    try {
      setList(await listInvoices());
    } catch {
      setList([]);
    }
  };

  const handleWhatsApp = (inv: Invoice) => {
    const text = `Bonjour ${inv.client.name || ""}, voici votre facture ${inv.number} d'un montant de ${formatMoney(grandTotal(inv), inv.currency)}.`;
    const phone = sanitizePhone(inv.client.whatsapp);
    const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  const handleDelete = (id: string) => {
    if (!confirm("Supprimer cette facture ?")) return;
    void (async () => {
      await removeInvoice(id);
      await refresh();
    })();
  };

  const statusLabel = (status: Invoice["status"]) =>
    ({
      BROUILLON: "Brouillon",
      ENVOYEE: "Envoyee",
      PAYEE: "Payee",
      EN_RETARD: "En retard",
    })[status];

  return (
    <div className="min-h-screen bg-gradient-soft pb-24">
      <header className="sticky top-0 z-30 backdrop-blur bg-background/80 border-b border-border">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Accueil
          </Link>
          <div className="font-semibold text-sm">Historique</div>
          <Button asChild size="sm" variant="brand">
            <Link to="/nouvelle"><Plus className="h-4 w-4" /> Nouvelle</Link>
          </Button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6">
        {list.length === 0 ? (
          <div className="text-center py-20">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-accent grid place-items-center text-accent-foreground">
              <FileText className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">Aucune facture</h2>
            <p className="text-muted-foreground mt-1">Créez votre première facture en quelques secondes.</p>
            <Button asChild variant="brand" className="mt-6">
              <Link to="/nouvelle"><Plus className="h-4 w-4" /> Créer une facture</Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {list.map((inv) => (
              <li key={inv.id} className="rounded-2xl bg-card border border-border shadow-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{inv.client.name || "Client sans nom"}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {inv.number} · {formatDate(inv.date)}
                    </div>
                    <Badge variant="secondary" className="mt-1.5">{statusLabel(inv.status)}</Badge>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-primary">{formatMoney(grandTotal(inv), inv.currency)}</div>
                    <div className="text-[11px] text-muted-foreground">{inv.products.length} article(s)</div>
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link to={`/facture/${inv.id}`}><Eye className="h-4 w-4" /> Ouvrir</Link>
                  </Button>
                  <Button size="sm" variant="whatsapp" className="flex-1" onClick={() => handleWhatsApp(inv)}>
                    <Share2 className="h-4 w-4" /> WhatsApp
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(inv.id)} aria-label="Supprimer">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
};

export default History;
