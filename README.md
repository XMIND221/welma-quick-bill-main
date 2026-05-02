# Welma Quick Bill

Application de facturation (Sénégal, sans TVA par défaut) avec:
- création/édition de factures
- statuts (Brouillon, Envoyée, Payée, En retard)
- génération PNG + PDF
- stockage cloud Supabase (fallback local si variables absentes)

## 1) Configuration Supabase

1. Crée un projet Supabase.
2. Exécute le SQL de `supabase-schema.sql`.
3. Copie `.env.example` vers `.env` et renseigne:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

## 2) Lancer en local

```bash
npm install
npm run dev
```

## 3) Déploiement Vercel

Ajoute les variables d'environnement `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans le projet Vercel, puis redéploie.
