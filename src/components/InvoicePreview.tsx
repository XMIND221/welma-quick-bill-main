import { forwardRef } from "react";
import { INVOICE_HEADER_BANNER_SRC } from "@/lib/invoiceBrand";
import { Invoice, formatDate, formatMoney, grandTotal, subTotal } from "@/lib/invoice";

type Props = { invoice: Invoice };

/**
 * The invoice preview is rendered at a fixed 1080x1350 (WhatsApp portrait friendly)
 * so html-to-image captures a clean, share-ready PNG.
 * On screen it is scaled down responsively via the wrapper.
 */
export const InvoicePreview = forwardRef<HTMLDivElement, Props>(({ invoice }, ref) => {
  const sub = subTotal(invoice);
  const total = grandTotal(invoice);
  const statusLabel =
    {
      BROUILLON: "Brouillon",
      ENVOYEE: "Envoyee",
      PAYEE: "Payee",
      EN_RETARD: "En retard",
    }[invoice.status] || "Brouillon";

  return (
    <div
      ref={ref}
      className="bg-white text-slate-900 font-[Inter] mx-auto"
      style={{
        width: 1080,
        minHeight: 1350,
        padding: 64,
        boxSizing: "border-box",
      }}
    >
      {/* Bannière WELMA (même fichier que PDF) + bandeau infos facture */}
      <div className="rounded-3xl overflow-hidden border border-slate-100 shadow-sm bg-white">
        <img
          src={INVOICE_HEADER_BANNER_SRC}
          alt=""
          width={952}
          height={200}
          className="w-full h-auto max-h-[260px] object-cover object-center block"
        />
      </div>
      <div
        className="mt-4 rounded-2xl px-8 py-6 text-white flex flex-wrap items-center justify-between gap-6"
        style={{ background: "linear-gradient(135deg,#0E3B86,#2A86F4)" }}
      >
        <div className="flex items-center gap-4 min-w-0 flex-1">
          {invoice.company.logo ? (
            <img
              src={invoice.company.logo}
              alt=""
              className="h-16 w-16 rounded-xl object-cover bg-white p-1.5 shrink-0"
            />
          ) : null}
          <div className="min-w-0">
            <div className="text-2xl font-bold tracking-tight truncate" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              {invoice.company.name || "WELMA Electronic"}
            </div>
            {invoice.company.phone && (
              <div className="text-sm opacity-90 mt-0.5">Tél : {invoice.company.phone}</div>
            )}
            {invoice.company.address && (
              <div className="text-xs opacity-85 mt-0.5 max-w-[420px] break-words">{invoice.company.address}</div>
            )}
            {invoice.company.registration && (
              <div className="text-xs opacity-85 mt-0.5">NINEA/RCCM : {invoice.company.registration}</div>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs uppercase tracking-[0.25em] opacity-80">Facture</div>
          <div className="text-2xl font-bold mt-0.5">{invoice.number}</div>
          <div className="text-sm opacity-90 mt-1">{formatDate(invoice.date)}</div>
          {invoice.dueDate && (
            <div className="text-xs opacity-85 mt-0.5">Échéance : {formatDate(invoice.dueDate)}</div>
          )}
          <div className="text-xs opacity-90 mt-1">Statut : {statusLabel}</div>
        </div>
      </div>

      {/* Client */}
      <div className="mt-10 grid grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 p-6">
          <div className="text-xs uppercase tracking-widest text-slate-500">Facturé à</div>
          <div className="text-2xl font-semibold mt-2">{invoice.client.name || "Client"}</div>
          {invoice.client.whatsapp && (
            <div className="text-slate-600 mt-1">WhatsApp : {invoice.client.whatsapp}</div>
          )}
          {invoice.client.phone && <div className="text-slate-600 mt-1">Tel : {invoice.client.phone}</div>}
          {invoice.client.address && <div className="text-slate-600 mt-1">{invoice.client.address}</div>}
        </div>
        <div className="rounded-2xl bg-slate-50 p-6">
          <div className="text-xs uppercase tracking-widest text-slate-500">Total à payer</div>
          <div className="text-4xl font-bold mt-2" style={{ color: "#0E3B86" }}>
            {formatMoney(total, invoice.currency)}
          </div>
        </div>
      </div>

      {/* Products table */}
      <div className="mt-10 rounded-2xl overflow-hidden border border-slate-200">
        <div
          className="grid text-white text-sm font-semibold uppercase tracking-wider"
          style={{ gridTemplateColumns: "1fr 120px 200px 220px", background: "#0E3B86" }}
        >
          <div className="px-6 py-4">Désignation</div>
          <div className="px-6 py-4 text-center">Qté</div>
          <div className="px-6 py-4 text-right">Prix unit.</div>
          <div className="px-6 py-4 text-right">Montant</div>
        </div>
        {invoice.products.length === 0 && (
          <div className="px-6 py-10 text-center text-slate-400 text-lg">
            Aucun produit ajouté
          </div>
        )}
        {invoice.products.map((p, i) => (
          <div
            key={p.id}
            className="grid text-lg"
            style={{
              gridTemplateColumns: "1fr 120px 200px 220px",
              background: i % 2 ? "#F8FAFC" : "white",
            }}
          >
            <div className="px-6 py-4">{p.name || "—"}</div>
            <div className="px-6 py-4 text-center">{p.qty}</div>
            <div className="px-6 py-4 text-right">{formatMoney(p.price, invoice.currency)}</div>
            <div className="px-6 py-4 text-right font-semibold">
              {formatMoney(p.qty * p.price, invoice.currency)}
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="mt-8 flex justify-end">
        <div className="w-[420px] space-y-3 text-lg">
          <div className="flex justify-between text-slate-600">
            <span>Sous-total</span>
            <span>{formatMoney(sub, invoice.currency)}</span>
          </div>
          {invoice.discount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Remise</span>
              <span>− {formatMoney(invoice.discount, invoice.currency)}</span>
            </div>
          )}
          <div
            className="flex justify-between text-2xl font-bold pt-3 border-t-2"
            style={{ borderColor: "#0E3B86", color: "#0E3B86" }}
          >
            <span>Total</span>
            <span>{formatMoney(total, invoice.currency)}</span>
          </div>
        </div>
      </div>

      {invoice.notes && (
        <div className="mt-10 rounded-2xl bg-slate-50 p-6">
          <div className="text-xs uppercase tracking-widest text-slate-500 mb-2">Notes</div>
          <div className="text-slate-700 whitespace-pre-wrap">{invoice.notes}</div>
        </div>
      )}

      {/* Footer */}
      <div className="mt-12 pt-6 border-t border-slate-200 flex items-center justify-between text-slate-500 text-sm">
        <div>Merci pour votre confiance 🙏</div>
        <div className="font-semibold" style={{ color: "#0E3B86" }}>WELMA FACTURE</div>
      </div>
    </div>
  );
});

InvoicePreview.displayName = "InvoicePreview";
