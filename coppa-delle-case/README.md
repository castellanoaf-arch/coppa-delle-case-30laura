# La Coppa delle Case

Web app React + Vite + Supabase. La pagina pubblica mostra la classifica e il registro; l'organizzatore accede con Supabase Auth.

## 1. Crea il database

1. Crea un progetto su [Supabase](https://supabase.com/).
2. Apri **SQL Editor → New query**.
3. Incolla ed esegui tutto il contenuto di `supabase/schema.sql`.
4. In **Authentication → Users**, crea un utente con la tua email e una password robusta. Disattiva la registrazione pubblica in Authentication → Providers / Email, se non serve ad altri utenti.
5. Conserva URL del progetto e chiave pubblicabile (Publishable key, oppure anon legacy).

## 2. Configura il progetto

Installa Node.js (versione LTS), poi nella cartella del progetto:

```bash
npm install
```

Copia `.env.example` in `.env` e inserisci i valori:

```env
VITE_SUPABASE_URL=https://TUO-PROGETTO.supabase.co
VITE_SUPABASE_ANON_KEY=LA-TUA-CHIAVE-PUBBLICABILE
```

Non usare mai `service_role` o una secret key nel browser. Non pubblicare il file `.env`.

Avvia in locale:

```bash
npm run dev
```

Apri l'indirizzo locale mostrato da Vite. Per generare la build:

```bash
npm run build
```

## 3. Pubblica su Vercel

1. Crea un repository Git privato su GitHub e carica il contenuto del progetto (non caricare `.env`).
2. Su [Vercel](https://vercel.com/), importa il repository.
3. Aggiungi le variabili `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` nelle Environment Variables del progetto Vercel.
4. Avvia il deploy. Vercel assegnerà un URL `*.vercel.app` che puoi condividere con i partecipanti.
5. Dopo il deploy, controlla che la classifica sia visibile senza login e che il pannello richieda l'accesso.

## Sicurezza e note

- La chiave nel frontend deve essere la chiave pubblicabile/anon; la protezione è affidata alle policy RLS e alle funzioni SQL.
- Le tabelle sono leggibili pubblicamente, ma non accettano scritture dirette dal browser.
- Le funzioni di modifica richiedono una sessione Supabase autenticata.
- Per limitare l'organizzazione a una sola persona, crea un solo utente e disattiva la registrazione pubblica. Non condividere quell'account.
- Il reset elimina tutta la cronologia: è irreversibile.
- Il progetto è una base pronta per il deploy; URL pubblico e database effettivi si attivano dopo aver configurato i tuoi account.
