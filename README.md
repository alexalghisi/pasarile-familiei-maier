# Păsările Familiei Maier

Site de prezentare și comenzi pentru o crescătorie de găini de rasă din Gilău, Cluj: ouă pentru incubat, pui, ouă de consum și păsări mature.

**Site live:** https://alexalghisi.github.io/pasarile-familiei-maier/
**Administrare:** https://alexalghisi.github.io/pasarile-familiei-maier/admin.html

![Site pe desktop](docs/preview-desktop.png)

| Telefon | Administrare pe telefon |
| --- | --- |
| ![Site pe telefon](docs/preview-mobile.png) | ![Dashboard](docs/preview-admin.png) |

## Funcționalități

- Catalog pe categorii (ouă pentru incubat, pui, ouă de consum, păsări mature), căutare, pagină de produs cu galerie
- Coș pentru cumpărare sau rezervare, cu trimitere pe WhatsApp, e-mail sau telefon
- Formular de contact, buton WhatsApp, date de contact și program
- Dashboard de administrare, utilizabil de pe telefon:
  - produse: adăugare, editare, duplicare, ștergere, ordonare, poze multiple (direct din camera telefonului), preț, unitate, rasă, disponibilitate, recomandat, ascuns
  - categorii: adăugare, editare, imagine, ordonare
  - texte și contact: titluri, descrieri, anunț, telefon, WhatsApp, e-mail, adresă, program, Facebook
  - aspect: culori, teme predefinite, fonturi, imagine principală, imagine „Despre noi”, logo
- Complet responsive, fără build, găzduit gratuit pe GitHub Pages

## Cum funcționează administrarea

Conținutul site-ului se află în `data/site.json`, iar pozele încărcate în `images/uploads/`. Dashboard-ul salvează direct în acest depozit prin GitHub API, folosind un token fine-grained cu drept **Contents: Read and write** doar pentru acest depozit. Modificările apar pe site în aproximativ un minut.

## Rulare locală

```bash
python3 -m http.server 8000
```

apoi deschideți http://localhost:8000
