import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Download, Plus, Share2, Trash2, Upload } from "lucide-react";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { InvoicePreview } from "@/components/InvoicePreview";
import {
  Invoice,
  InvoiceStatus,
  Product,
  formatMoney,
  getInvoice,
  grandTotal,
  isSupabaseConfigured,
  nextInvoiceNumber,
  sanitizePhone,
  saveInvoice,
  subTotal,
  uid,
} from "@/lib/invoice";
import { downloadInvoicePdf } from "@/lib/pdf";

const blank = (number: string): Invoice => ({
  id: uid(),
  number,
  date: new Date().toISOString(),
  dueDate: undefined,
  status: "BROUILLON",
  company: { name: "", phone: "", address: "", registration: "", logo: undefined },
  client: { name: "", whatsapp: "", phone: "", address: "" },
  products: [{ id: uid(), name: "", qty: 1, price: 0 }],
  discount: 0,
  currency: "FCFA",
  notes: "",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

const NewInvoice = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const init = async () => {
      try {
        if (id) {
          const found = await getInvoice(id);
          if (found) {
            setInvoice(found);
            return;
          }
        }
        const number = await nextInvoiceNumber();
        setInvoice(blank(number));
      } catch (e) {
        toast.error("Impossible de charger la facture");
      } finally {
        setBooting(false);
      }
    };
    void init();
  }, [id]);

  useEffect(() => {
    if (!invoice || booting) return;
    const t = setTimeout(() => {
      void saveInvoice(invoice);
    }, 700);
    return () => clearTimeout(t);
  }, [invoice, booting]);

  if (!invoice) {
    return (
      <div className="min-h-screen grid place-items-center bg-gradient-soft">
        <div className="text-muted-foreground">Chargement...</div>
      </div>
    );
  }

  const sub = useMemo(() => subTotal(invoice), [invoice]);
  const total = useMemo(() => grandTotal(invoice), [invoice]);

  const update = (patch: Partial<Invoice>) => setInvoice((i) => ({ ...i, ...patch }));
  const updateCompany = (patch: Partial<Invoice["company"]>) =>
    setInvoice((i) => ({ ...i, company: { ...i.company, ...patch } }));
  const updateClient = (patch: Partial<Invoice["client"]>) =>
    setInvoice((i) => ({ ...i, client: { ...i.client, ...patch } }));

  const addProduct = () =>
    setInvoice((i) => ({
      ...i,
      products: [...i.products, { id: uid(), name: "", qty: 1, price: 0 }],
    }));

  const updateProduct = (pid: string, patch: Partial<Product>) =>
    setInvoice((i) => ({
      ...i,
      products: i.products.map((p) => (p.id === pid ? { ...p, ...patch } : p)),
    }));

  const removeProduct = (pid: string) =>
    setInvoice((i) => ({ ...i, products: i.products.filter((p) => p.id !== pid) }));

  const onLogo = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateCompany({ logo: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const generatePng = async (): Promise<string | null> => {
    if (!previewRef.current) return null;
    const dataUrl = await toPng(previewRef.current, {
      cacheBust: true,
      pixelRatio: 1, // already 1080px wide
      backgroundColor: "#ffffff",
    });
    return dataUrl;
  };

  const dataUrlToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

  const handleDownloadImage = async () => {
    try {
      setBusy(true);
      const dataUrl = await generatePng();
      if (!dataUrl) return;
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${invoice.number}.png`;
      a.click();
      toast.success("Facture téléchargée");
    } catch (e) {
      toast.error("Erreur lors de la génération");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setBusy(true);
      await downloadInvoicePdf(invoice);
      toast.success("PDF téléchargé");
    } catch {
      toast.error("Erreur PDF (réseau ou image d'en-tête)");
    } finally {
      setBusy(false);
    }
  };

  const statusLabel = (status: InvoiceStatus) =>
    ({
      BROUILLON: "Brouillon",
      ENVOYEE: "Envoyee",
      PAYEE: "Payee",
      EN_RETARD: "En retard",
    })[status];

  const handleWhatsApp = async () => {
    try {
      setBusy(true);
      const dataUrl = await generatePng();
      if (!dataUrl) return;
      const blob = await dataUrlToBlob(dataUrl);
      const file = new File([blob], `${invoice.number}.png`, { type: "image/png" });
      const text = `Bonjour ${invoice.client.name || ""}, voici votre facture ${invoice.number} d'un montant de ${formatMoney(total, invoice.currency)}.`;

      // Mobile native share with file (best UX, opens WhatsApp option)
      const navAny = navigator as any;
      if (navAny.canShare && navAny.canShare({ files: [file] })) {
        try {
          await navAny.share({ files: [file], text, title: `Facture ${invoice.number}` });
          toast.success("Partage ouvert");
          return;
        } catch {
          // user cancelled — fall through
        }
      }

      // Fallback: download image + open wa.me with prefilled text
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${invoice.number}.png`;
      a.click();

      const phone = sanitizePhone(invoice.client.whatsapp);
      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank");
      toast.success("Image téléchargée — joignez-la dans WhatsApp");
    } catch (e) {
      toast.error("Erreur lors du partage");
    } finally {
      setBusy(false);
    }
  };

  const saveAndExit = () => {
    void (async () => {
      try {
        await saveInvoice(invoice);
        toast.success("Facture enregistrée");
        navigate("/historique");
      } catch {
        toast.error("Erreur de sauvegarde");
      }
    })();
  };

  return (
    <div className="min-h-screen bg-gradient-soft pb-32">
      <header className="sticky top-0 z-30 backdrop-blur bg-background/80 border-b border-border">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" /> Accueil
          </Link>
          <div className="font-semibold text-sm">{invoice.number}</div>
          <Button size="sm" variant="ghost" onClick={saveAndExit}>
            Enregistrer
          </Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6 grid lg:grid-cols-2 gap-8">
        {/* FORM */}
        <section className="space-y-6">
          <Card title="🧾 Entreprise">
            <Field label="Nom de l'entreprise">
              <Input
                value={invoice.company.name}
                onChange={(e) => updateCompany({ name: e.target.value })}
                placeholder="Ex : WELMA Electronic"
              />
            </Field>
            <Field label="Téléphone">
              <Input
                value={invoice.company.phone}
                onChange={(e) => updateCompany({ phone: e.target.value })}
                placeholder="+221 77 650 80 80"
              />
            </Field>
            <Field label="Adresse">
              <Input
                value={invoice.company.address}
                onChange={(e) => updateCompany({ address: e.target.value })}
                placeholder="Ouest Foire, Dakar"
              />
            </Field>
            <Field label="NINEA / RCCM (optionnel)">
              <Input
                value={invoice.company.registration}
                onChange={(e) => updateCompany({ registration: e.target.value })}
                placeholder="SN-DKR-XXXX"
              />
            </Field>
            <Field label="Logo (optionnel)">
              <div className="flex items-center gap-3">
                {invoice.company.logo ? (
                  <img src={invoice.company.logo} alt="logo" className="h-14 w-14 rounded-xl object-cover border border-border" />
                ) : (
                  <div className="h-14 w-14 rounded-xl bg-muted grid place-items-center text-muted-foreground">
                    <Upload className="h-5 w-5" />
                  </div>
                )}
                <label className="inline-flex items-center gap-2 px-3 h-10 rounded-lg border border-input bg-background text-sm cursor-pointer hover:bg-accent">
                  <Upload className="h-4 w-4" />
                  {invoice.company.logo ? "Changer" : "Téléverser"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => onLogo(e.target.files?.[0])}
                  />
                </label>
                {invoice.company.logo && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => updateCompany({ logo: undefined })}>
                    Retirer
                  </Button>
                )}
              </div>
            </Field>
          </Card>

          <Card title="👤 Client">
            <Field label="Nom du client">
              <Input
                value={invoice.client.name}
                onChange={(e) => updateClient({ name: e.target.value })}
                placeholder="Ex : Amadou Diallo"
              />
            </Field>
            <Field label="WhatsApp du client">
              <Input
                inputMode="tel"
                value={invoice.client.whatsapp}
                onChange={(e) => updateClient({ whatsapp: e.target.value })}
                placeholder="+221 77 000 00 00"
              />
            </Field>
            <Field label="Téléphone (optionnel)">
              <Input
                inputMode="tel"
                value={invoice.client.phone}
                onChange={(e) => updateClient({ phone: e.target.value })}
                placeholder="+221 77 000 00 00"
              />
            </Field>
            <Field label="Adresse client (optionnel)">
              <Input
                value={invoice.client.address}
                onChange={(e) => updateClient({ address: e.target.value })}
                placeholder="Adresse client"
              />
            </Field>
          </Card>

          <Card
            title="📦 Produits"
            action={
              <Button size="sm" variant="secondary" onClick={addProduct}>
                <Plus className="h-4 w-4" /> Ajouter
              </Button>
            }
          >
            <div className="space-y-3">
              {invoice.products.map((p, idx) => (
                <div key={p.id} className="rounded-xl border border-border p-3 bg-background">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-muted-foreground">Produit {idx + 1}</div>
                    {invoice.products.length > 1 && (
                      <button
                        onClick={() => removeProduct(p.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <Input
                    value={p.name}
                    onChange={(e) => updateProduct(p.id, { name: e.target.value })}
                    placeholder="Nom du produit"
                    className="mb-2"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Quantité</Label>
                      <Input
                        type="number"
                        min={1}
                        value={p.qty}
                        onChange={(e) => updateProduct(p.id, { qty: Math.max(1, +e.target.value || 0) })}
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Prix unitaire</Label>
                      <Input
                        type="number"
                        min={0}
                        value={p.price}
                        onChange={(e) => updateProduct(p.id, { price: Math.max(0, +e.target.value || 0) })}
                      />
                    </div>
                  </div>
                  <div className="text-right text-sm text-muted-foreground mt-2">
                    Sous-total : <span className="font-semibold text-foreground">{formatMoney(p.qty * p.price, invoice.currency)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="💰 Total et statut">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Remise">
                <Input
                  type="number"
                  min={0}
                  value={invoice.discount}
                  onChange={(e) => update({ discount: Math.max(0, +e.target.value || 0) })}
                />
              </Field>
              <Field label="Devise">
                <Input value={invoice.currency} onChange={(e) => update({ currency: e.target.value })} />
              </Field>
              <Field label="Date d'échéance">
                <Input
                  type="date"
                  value={invoice.dueDate ? invoice.dueDate.slice(0, 10) : ""}
                  onChange={(e) => update({ dueDate: e.target.value ? new Date(e.target.value).toISOString() : undefined })}
                />
              </Field>
              <Field label="Statut">
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={invoice.status}
                  onChange={(e) => update({ status: e.target.value as InvoiceStatus })}
                >
                  <option value="BROUILLON">Brouillon</option>
                  <option value="ENVOYEE">Envoyee</option>
                  <option value="PAYEE">Payee</option>
                  <option value="EN_RETARD">En retard</option>
                </select>
              </Field>
            </div>
            <div className="mt-4 rounded-xl bg-accent p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-accent-foreground/70 uppercase tracking-wider">Total à payer</div>
                <div className="text-2xl font-bold text-accent-foreground">{formatMoney(total, invoice.currency)}</div>
                <Badge className="mt-2" variant="secondary">{statusLabel(invoice.status)}</Badge>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                Sous-total<br />
                <span className="text-foreground font-medium">{formatMoney(sub, invoice.currency)}</span>
              </div>
            </div>
          </Card>

          <Card title="📝 Notes (optionnel)">
            <Textarea
              value={invoice.notes}
              onChange={(e) => update({ notes: e.target.value })}
              placeholder="Conditions de paiement, remerciements…"
              rows={3}
            />
          </Card>
        </section>

        {/* PREVIEW */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Aperçu en direct</div>
          {!isSupabaseConfigured && (
            <div className="mb-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2">
              Mode local actif. Configure Supabase dans `.env` pour une vraie base partagée.
            </div>
          )}
          <div className="rounded-2xl bg-card shadow-card border border-border overflow-hidden">
            <div className="overflow-hidden">
              {/* Scale 1080px-wide invoice down to fit */}
              <div className="origin-top-left" style={{ transform: "scale(var(--s, 0.32))", transformOrigin: "top left" }} ref={(el) => {
                if (!el) return;
                const fit = () => {
                  const parent = el.parentElement!;
                  const scale = parent.clientWidth / 1080;
                  el.style.setProperty("--s", String(scale));
                  el.style.transform = `scale(${scale})`;
                  el.style.height = `${1350 * scale}px`;
                };
                fit();
                const ro = new ResizeObserver(fit);
                ro.observe(el.parentElement!);
              }}>
                <InvoicePreview ref={previewRef} invoice={invoice} />
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* Sticky action bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={handleDownloadImage} disabled={busy}>
            <Download className="h-4 w-4" /> PNG
          </Button>
          <Button variant="outline" className="flex-1" onClick={handleDownloadPdf}>
            <Download className="h-4 w-4" /> PDF
          </Button>
          <Button variant="whatsapp" className="flex-[2]" onClick={handleWhatsApp} disabled={busy}>
            <Share2 className="h-4 w-4" /> Envoyer sur WhatsApp
          </Button>
        </div>
      </div>
    </div>
  );
};

const Card = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <div className="rounded-2xl bg-card border border-border shadow-card p-5">
    <div className="flex items-center justify-between mb-4">
      <h2 className="font-semibold">{title}</h2>
      {action}
    </div>
    <div className="space-y-3">{children}</div>
  </div>
);

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="text-sm">{label}</Label>
    {children}
  </div>
);

export default NewInvoice;
