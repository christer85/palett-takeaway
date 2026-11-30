# Oppsett: innlogging og publisering (fase 10)

Innlogging skjer med **e-post og passord**. Første gang (og ved glemt passord) logger man inn med en **engangskode på e-post**, og må da lage et passord før man kommer videre. Tilgang gis på e-postadresse under *Innstillinger → Tilgang*. Den som logger inn får tilgang først når e-postadressen er bekreftet med koden.

Supabase-prosjekt: `rhxbbmbifgaumicfkzto`

---

## 1. Supabase → Authentication → URL Configuration

- **Site URL:** `https://backoffice.palett.no`
- **Redirect URLs** (legg til begge):
  - `https://backoffice.palett.no/auth/callback`
  - `http://localhost:3000/auth/callback`

## 2. Supabase → Authentication → Sign In / Providers → Email

- Email: **på**
- Confirm email: **på**
- Email OTP length: **6**
- Email OTP expiration: **600** sekunder (10 min)

## 3. Supabase → Authentication → Email Templates

Bytt både **Magic link** og **Confirm signup** til dette (så e-posten inneholder koden):

**Emne:** `Din innloggingskode til Palett`

```html
<h2>Logg inn på Palett Backoffice</h2>
<p>Koden din er:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
<p>Koden gjelder i 10 minutter. Du kan også <a href="{{ .ConfirmationURL }}">trykke her for å logge inn</a>.</p>
<p>Har du ikke bedt om denne koden, kan du se bort fra e-posten.</p>
```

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

## 6. Telefon (valgfritt)

Testnummeret 4799999999 / 123456 kan beholdes for testing lokalt. Sett `NEXT_PUBLIC_PHONE_LOGIN=true` i `.env.local` for å vise «Logg inn med mobilnummer (test)». **Ikke** sett den i Vercel. Slå av Phone-provideren i Supabase når dere ikke trenger den lenger.

## 7. Vercel

Vercel-kontoen er på **Hobby**, som bare er lov for ikke-kommersiell bruk. Palett er en bedrift, så oppgrader til **Pro** (ca. 20 USD/mnd) før dere tar det i bruk.

1. vercel.com → Add New → Project → importer `christer85/palett-takeaway`.
2. Environment Variables (Production og Preview):
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://rhxbbmbifgaumicfkzto.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_6OTi50h46FB7DQgcGfgXbw_YbIhb0AR`
   - Push-varsler (satt opp 30. nov): `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_DISPATCH_SECRET` (= `push_dispatch_secret` i Supabase Vault)
   - Valgfritt: `TRIPLETEX_CONSUMER_TOKEN`, `TRIPLETEX_EMPLOYEE_TOKEN`, `TRIPLETEX_BASE_URL` (marker de hemmelige som *Sensitive*)
3. Settings → Functions → **Function Region**: Stockholm (`arn1`) – samme sted som databasen.
4. Settings → Domains → legg til `backoffice.palett.no`. Legg inn DNS-posten Vercel viser (CNAME `backoffice` → `cname.vercel-dns.com`) hos domeneleverandøren.

## 8. Sjekk etter publisering

- [ ] `https://backoffice.palett.no` sender til innlogging
- [ ] Kode på e-post kommer fram og virker
- [ ] Første innlogging med kode sender til «Lag et passord», og passordet virker neste gang
- [ ] En person uten tilgang får «Du har ikke tilgang ennå»
- [ ] Gi en kollega tilgang under Innstillinger → Tilgang og test

## Varsler og app

- Varsler lagres i `public.notifications`. Databasen sender push videre til `https://backoffice.palett.no/api/varsler/send` med pg_net (adresse og hemmelighet i Supabase → Vault).
- Daglig sjekk: pg_cron-jobben `ik-daglig-sjekk` kjører hver time og sjekker hvert sted én gang per dag ved valgt klokkeslett (Internkontroll → Innstillinger).
- Appen installeres fra nettleseren: iPhone/iPad via Safari → Del → «Legg til på Hjem-skjerm»; Chrome/Edge via installer-ikonet i adresselinjen.
