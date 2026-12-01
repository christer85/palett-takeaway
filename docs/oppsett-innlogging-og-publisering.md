# Oppsett: innlogging og publisering (fase 10)

Innlogging skjer med **e-post og passord**. Ingen kan registrere seg selv: når en med Full tilgang gir tilgang (Innstillinger → Tilgang, eller «Gi innlogging» på en medarbeider), sender appen en **invitasjon på e-post** med lenke for å lage passord. «Glemt passord?» på innloggingssiden sender lenke for nytt passord.

Supabase-prosjekt: `rhxbbmbifgaumicfkzto`

---

## 1. Supabase → Authentication → URL Configuration

- **Site URL:** `https://backoffice.palett.no`
- **Redirect URLs** (legg til begge):
  - `https://backoffice.palett.no/auth/callback`
  - `http://localhost:3000/auth/callback`

## 2. Supabase → Authentication → Sign In / Providers

- **Allow new users to sign up: AV** (bare invitasjoner)
- Email: **på**, Confirm email: **på**
- Phone, Google og Azure: **av**

## 3. Supabase → Authentication → Email Templates

Lenkene må gå via `/auth/callback` med `token_hash`, ellers virker de ikke med innloggingen i appen.

**Invite user** – emne: `Du er invitert til Palett Backoffice`

```html
<h2>Velkommen til Palett Backoffice</h2>
<p>Du har fått tilgang til Palett Backoffice. Trykk på knappen for å lage passordet ditt.</p>
<p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite&neste=%2Fsett-passord" style="display:inline-block;background:#0f3b2c;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">Lag passord</a></p>
<p>Lenken gjelder i 24 timer. Har den gått ut, be den som inviterte deg om å sende en ny.</p>
<p>Hilsen Palett</p>
```

**Reset password** – emne: `Lag nytt passord til Palett Backoffice`

```html
<h2>Lag nytt passord</h2>
<p>Vi har fått en forespørsel om nytt passord til Palett Backoffice. Trykk på knappen for å lage et nytt.</p>
<p><a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&neste=%2Fsett-passord%3Fnytt%3D1" style="display:inline-block;background:#0f3b2c;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">Lag nytt passord</a></p>
<p>Lenken gjelder i 1 time. Har du ikke bedt om dette, kan du se bort fra e-posten.</p>
<p>Hilsen Palett</p>
```

**Site URL** (Authentication → URL Configuration) må være `https://backoffice.palett.no`.

## 4. E-postutsending (SMTP) – må på før andre enn deg kan logge inn

Supabase sin innebygde e-post sender bare til medlemmer av Supabase-organisasjonen, og bare noen få i timen. Bruk f.eks. **Resend** (gratis opptil 3 000 e-poster/mnd):

1. Lag konto på resend.com og legg til domenet `palett.no` (tre DNS-poster hos domeneleverandøren).
2. Lag en API-nøkkel.
3. Supabase → Authentication → **Emails → SMTP Settings**: slå på *Custom SMTP*
   - Host `smtp.resend.com`, port `465`, brukernavn `resend`, passord = API-nøkkelen
   - Avsender: `noreply@palett.no`, navn: `Palett`
4. Authentication → **Rate Limits**: sett «Emails sent per hour» til f.eks. 100.

## 5. Passordkrav (Authentication → Sign In / Providers → Email)

- **Minimum password length:** 8
- **Password Requirements:** *Letters and digits*
- **Secure password change:** av (appen krever at man er nylig innlogget uansett)
- Google og Azure (Microsoft) skal stå **av**.

Appen sjekker de samme kravene, men innstillingen i Supabase er det som faktisk stopper svake passord.

## 6. Vercel

Vercel-kontoen er på **Hobby**, som bare er lov for ikke-kommersiell bruk. Palett er en bedrift, så oppgrader til **Pro** (ca. 20 USD/mnd) før dere tar det i bruk.

1. vercel.com → Add New → Project → importer `christer85/palett-takeaway`.
2. Environment Variables (Production og Preview):
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://rhxbbmbifgaumicfkzto.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_6OTi50h46FB7DQgcGfgXbw_YbIhb0AR`
   - `SUPABASE_SECRET_KEY` (Sensitive) – hemmelig nøkkel fra Supabase → Project Settings → API Keys. Brukes bare til å sende invitasjoner
   - Push-varsler (satt opp 30. nov): `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_DISPATCH_SECRET` (= `push_dispatch_secret` i Supabase Vault)
   - Valgfritt: `TRIPLETEX_CONSUMER_TOKEN`, `TRIPLETEX_EMPLOYEE_TOKEN`, `TRIPLETEX_BASE_URL` (marker de hemmelige som *Sensitive*)
3. Settings → Functions → **Function Region**: Stockholm (`arn1`) – samme sted som databasen.
4. Settings → Domains → legg til `backoffice.palett.no`. Legg inn DNS-posten Vercel viser (CNAME `backoffice` → `cname.vercel-dns.com`) hos domeneleverandøren.

## 7. Sjekk etter publisering

- [ ] `https://backoffice.palett.no` sender til innlogging
- [ ] Kode på e-post kommer fram og virker
- [ ] Invitasjon kommer fram, lenken åpner «Lag et passord», og passordet virker
- [ ] «Glemt passord?» sender lenke, og nytt passord virker
- [ ] En e-post uten tilgang kan ikke lage bruker
- [ ] En person uten tilgang får «Du har ikke tilgang ennå»
- [ ] Gi en kollega tilgang under Innstillinger → Tilgang og test

## Varsler og app

- Varsler lagres i `public.notifications`. Databasen sender push videre til `https://backoffice.palett.no/api/varsler/send` med pg_net (adresse og hemmelighet i Supabase → Vault).
- Daglig sjekk: pg_cron-jobben `ik-daglig-sjekk` kjører hver time og sjekker hvert sted én gang per dag ved valgt klokkeslett (Internkontroll → Innstillinger).
- Appen installeres fra nettleseren: iPhone/iPad via Safari → Del → «Legg til på Hjem-skjerm»; Chrome/Edge via installer-ikonet i adresselinjen.
