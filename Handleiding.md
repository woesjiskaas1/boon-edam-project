# Handleiding: Project installeren op een andere server

## 1. Inleiding

Deze handleiding beschrijft hoe je het Stichting Praktijkleren-project overzet van de huidige hostingomgeving naar een server van een andere hostingprovider.

Het project bestaat uit een PHP-backend die gebruikmaakt van het Slim Framework en een MySQL-database. De backend stelt verschillende API-endpoints beschikbaar waarmee gegevens uit de database kunnen worden opgevraagd en beheerd.

Bij het overzetten moeten de projectbestanden, database en serverconfiguratie opnieuw worden ingesteld.

### Gebruikte technologieën

- PHP 8.0 of hoger (PHP 8.3 wordt aanbevolen).
- Slim Framework 4.
- Composer voor PHP-dependencies.
- MySQL voor databasebeheer.
- PDO voor databaseverbindingen.
- Apache of een andere webserver die PHP ondersteunt.

---

## 2. Benodigdheden

Voordat je begint, heb je het volgende nodig:

- Toegang tot de nieuwe hostingprovider.
- FTP- of SFTP-inloggegevens om bestanden te uploaden.
- SSH-toegang (aanbevolen).
- Toegang tot een MySQL-database.
- Een export van de huidige database (`database.sql`).
- De volledige projectbestanden.
- Composer op de server, of de mogelijkheid om lokaal Composer te gebruiken.

Controleer bij de hostingprovider of PHP en de benodigde PHP-extensies beschikbaar zijn.

Benodigde PHP-extensies:
- PDO
- pdo_mysql
- JSON
- OpenSSL

---

## 3. Database exporteren

Voordat je de bestanden overzet, moet je eerst een export maken van de huidige database.

1. Log in op phpMyAdmin van de huidige hostingprovider.
2. Selecteer de database die door het project wordt gebruikt.
3. Ga naar het tabblad **Exporteren**.
4. Selecteer de exportmethode **Snel**.
5. Kies het formaat **SQL**.
6. Klik op **Exporteren**.

Er wordt nu een `.sql`-bestand gedownload.

Dit bestand bevat de database-tabellen en de gegevens die nodig zijn om het project op de nieuwe server te laten werken.

Bewaar dit bestand veilig. Je hebt het later nodig om de database op de nieuwe server te herstellen.

---

## 4. Projectbestanden overzetten

Download of verzamel de volledige projectbestanden van de huidige server.

Upload vervolgens de benodigde bestanden naar de nieuwe hostingomgeving.

Een mogelijke serverstructuur is:

```text
/
├── db-config.php
│
└── httpdocs/
    ├── index.php
    ├── index.html
    ├── .htaccess
    ├── database.sql
    │
    └── backend/
        ├── composer.json
        ├── composer.lock
        │
        ├── public/
        │   └── index.php
        │
        ├── src/
        │   ├── config/
        │   │   └── db.php
        │   │
        │   └── ...
        │
        └── vendor/
```

**Let op:** De exacte mappenstructuur kan afhankelijk zijn van de hostingprovider.

Het is belangrijk dat de bestanden op de juiste locatie terechtkomen. De publieke webmap is bij veel hostingproviders bijvoorbeeld `httpdocs`, `public_html` of `www`.

Upload ook de verborgen bestanden, zoals `.htaccess`. Deze kunnen noodzakelijk zijn voor de werking van de API.

Upload bij voorkeur geen ontwikkelbestanden zoals `node_modules`, omdat deze niet nodig zijn voor de PHP-backend.

---

## 5. Nieuwe MySQL-database aanmaken

Op de nieuwe hostingprovider moet je een nieuwe MySQL-database aanmaken.

1. Open het controlepaneel van de hostingprovider.
2. Ga naar het onderdeel databases.
3. Maak een nieuwe MySQL-database aan.
4. Maak een databasegebruiker aan.
5. Geef deze gebruiker voldoende rechten op de nieuwe database.
6. Noteer de volgende gegevens:

| Gegeven | Beschrijving |
|---|---|
| DB_HOST | De databasehost |
| DB_NAME | De naam van de database |
| DB_USER | De databasegebruiker |
| DB_PASS | Het wachtwoord van de databasegebruiker |

De databasehost is niet altijd `localhost`. Controleer daarom de juiste waarde bij de hostingprovider.

### Database importeren

Nadat de database is aangemaakt:

1. Open phpMyAdmin van de nieuwe hostingprovider.
2. Selecteer de zojuist aangemaakte database.
3. Open het tabblad **Importeren**.
4. Selecteer het eerder geëxporteerde `database.sql`-bestand.
5. Controleer of het formaat op SQL staat.
6. Klik op **Importeren**.

Na een succesvolle import zijn de tabellen en gegevens beschikbaar op de nieuwe server.

---

## 6. Databaseconfiguratie instellen

De backend moet weten hoe deze verbinding moet maken met de nieuwe database.

Hiervoor wordt het bestand `db-config.php` gebruikt.

Maak dit bestand aan buiten de publieke webmap, zodat bezoekers het niet rechtstreeks via de browser kunnen openen.

Bijvoorbeeld:

```text
/
├── db-config.php
└── httpdocs/
    └── backend/
```

Plaats de volgende configuratie in `db-config.php`:

```php
<?php

return [
    'host' => 'DATABASE_HOST',
    'name' => 'DATABASE_NAME',
    'user' => 'DATABASE_USER',
    'pass' => 'DATABASE_PASSWORD'
];
```

Vervang de voorbeeldwaarden door de gegevens van de nieuwe hostingprovider.

### Databaseverbinding aanpassen

Open vervolgens:

`backend/src/config/db.php`

Controleer of de configuratie naar het juiste `db-config.php`-bestand verwijst.

De databaseverbinding moet ongeveer als volgt werken:

```php
<?php

class db {
    public function connect() {
        $config = require '/db-config.php';

        $host = $config['host'];
        $name = $config['name'];
        $user = $config['user'];
        $pass = $config['pass'];

        return new PDO(
            "mysql:host=$host;dbname=$name;charset=utf8mb4",
            $user,
            $pass,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
            ]
        );
    }
}
```

**Belangrijk:**
- Gebruik de juiste locatie van `db-config.php`.
- Zet databasewachtwoorden nooit rechtstreeks in publiek toegankelijke bestanden.
- Zorg ervoor dat de databasegebruiker toegang heeft tot de juiste database.
- Controleer of de PHP-extensie `pdo_mysql` is ingeschakeld.

---

## 7. Composer installeren en dependencies instellen

Het project gebruikt Composer om externe PHP-pakketten te beheren.

De belangrijkste dependencies zijn:
- `slim/slim`
- `slim/psr7`

Ga via SSH naar de backendmap:

```bash
cd /httpdocs/backend
```

Controleer of Composer beschikbaar is:

```bash
composer --version
```

Installeer vervolgens de benodigde dependencies:

```bash
composer install --no-dev --optimize-autoloader
```

Hiermee worden de benodigde PHP-pakketten geïnstalleerd.

Als Composer niet beschikbaar is op de nieuwe server, kun je de dependencies lokaal installeren met Composer en vervolgens de benodigde `vendor`-map uploaden.

Zorg ervoor dat de `vendor`-map overeenkomt met de huidige `composer.lock`.

---

## 8. PHP en serverinstellingen controleren

Controleer of de nieuwe server de juiste PHP-versie gebruikt.

Via SSH kun je dit controleren met:

```bash
php -v
```

Controleer ook of PDO en MySQL beschikbaar zijn:

```bash
php -m
```

Controleer of de volgende extensies in de lijst staan:

```text
PDO
pdo_mysql
```

Daarnaast moet de webserver PHP kunnen uitvoeren.

### Webserverconfiguratie

De API moet bereikbaar zijn via de juiste URL-structuur.

Wanneer Apache wordt gebruikt, kan een `.htaccess`-bestand nodig zijn om API-verzoeken naar het juiste PHP-bestand door te sturen.

Controleer daarom:
- Of `.htaccess`-bestanden worden ondersteund.
- Of `mod_rewrite` is ingeschakeld bij Apache.
- Of `AllowOverride` correct is ingesteld.
- Of de document root naar de juiste publieke projectmap verwijst.

Als je een andere webserver gebruikt, zoals Nginx, moet de URL-routing mogelijk opnieuw worden ingesteld in de serverconfiguratie.

Gebruik de bestaande routingconfiguratie als uitgangspunt en pas de bestandspaden aan de nieuwe omgeving aan.

---

## 9. Bestandsrechten instellen

De webserver moet toegang hebben tot de PHP-bestanden en de benodigde mappen.

Controleer of de bestanden leesbaar zijn voor de webservergebruiker.

Een gebruikelijke basisconfiguratie is:

```bash
find /httpdocs -type d -exec chmod 755 {} \;
find /httpdocs -type f -exec chmod 644 {} \;
```

Stel de rechten van `db-config.php` zo in dat alleen de juiste gebruikers toegang hebben.

Gebruik geen onnodig ruime rechten zoals `777`.

Let op: de eigenaar en groep van de bestanden moeten ook overeenkomen met de eisen van de hostingprovider.

---

## 10. API testen

Wanneer de bestanden en database zijn ingesteld, kun je controleren of de API werkt.

Open de domeinnaam van de nieuwe server in een browser.

Test vervolgens de beschikbare endpoints.

Voorbeelden:

| Endpoint | Functie |
|---|---|
| `/api` | API controleren |
| `/api/employees` | Medewerkers ophalen |
| `/api/employees/1` | Een specifieke medewerker ophalen |
| `/api/skills` | Vaardigheden ophalen |
| `/api/certificates` | Certificaten ophalen |

Gebruik de daadwerkelijke routes uit de backend als deze afwijken van bovenstaande voorbeelden.

Controleer bij iedere endpoint of:
- De server een HTTP-statuscode 200 teruggeeft wanneer het verzoek succesvol is.
- De gegevens correct worden weergegeven.
- De databaseverbinding werkt.
- De API geen PHP-fouten teruggeeft.

Test ook de functionaliteiten waarmee gegevens worden toegevoegd, aangepast en verwijderd. Het is belangrijk om niet alleen de GET-verzoeken te testen, maar ook de overige HTTP-methodes die het project ondersteunt.

---

## 11. Veelvoorkomende problemen

### HTTP 500 – Internal Server Error

Dit betekent dat er een fout is opgetreden tijdens het uitvoeren van PHP-code.

Mogelijke oorzaken:
- Een verkeerde databaseconfiguratie.
- Een ontbrekende PHP-extensie.
- Een verkeerd bestandspad.
- Ontbrekende Composer-dependencies.
- Een PHP-fout in de backend.

Controleer de PHP- en serverlogs voor meer informatie.

### Database connection failed

Mogelijke oorzaken:
- De databasehost is verkeerd ingesteld.
- De databasenaam klopt niet.
- De gebruikersnaam of het wachtwoord is verkeerd.
- De databasegebruiker heeft onvoldoende rechten.
- PDO MySQL is niet beschikbaar.

Controleer de gegevens in `db-config.php`.

### API geeft 404 terug

Mogelijke oorzaken:
- De URL-routing is niet correct ingesteld.
- Het `.htaccess`-bestand ontbreekt.
- `mod_rewrite` is niet ingeschakeld.
- De document root verwijst naar de verkeerde map.

Controleer de serverconfiguratie en de locatie van de publieke PHP-entrypoint.

### API geeft aan dat de database niet beschikbaar is

Controleer of:
- De database daadwerkelijk is geïmporteerd.
- De juiste database wordt gebruikt.
- De configuratie naar het juiste bestand verwijst.
- De databaseverbinding vanuit PHP werkt.

### Composer geeft dependency-fouten

Controleer of:
- De juiste PHP-versie wordt gebruikt.
- Composer correct is geïnstalleerd.
- `composer.json` en `composer.lock` aanwezig zijn.
- De server toegang heeft tot de benodigde packages.

---

## 12. Eindcontrole

Voordat het project definitief in gebruik wordt genomen, moet je de volgende punten controleren.

- [ ] Alle benodigde projectbestanden zijn geüpload.
- [ ] De database is aangemaakt.
- [ ] De database is succesvol geïmporteerd.
- [ ] `db-config.php` bevat de juiste gegevens.
- [ ] `db-config.php` staat buiten de publieke webmap.
- [ ] PDO en PDO MySQL zijn beschikbaar.
- [ ] Composer-dependencies zijn geïnstalleerd.
- [ ] De webserver verwijst naar de juiste projectmap.
- [ ] De API-routing werkt.
- [ ] GET-verzoeken werken.
- [ ] POST-verzoeken werken.
- [ ] PUT- en DELETE-verzoeken werken, indien ondersteund.
- [ ] De website en API zijn bereikbaar via het nieuwe domein.
- [ ] Er zijn geen kritieke fouten in de serverlogs.

## 13. Afronding

Wanneer alle bovenstaande stappen succesvol zijn uitgevoerd, is het Stichting Praktijkleren-project overgezet naar de nieuwe hostingprovider.

De applicatie maakt nu gebruik van de nieuwe server en de daarbij behorende MySQL-database.

Bewaar de oude hostingomgeving en database-export totdat gecontroleerd is dat alle functionaliteiten op de nieuwe server correct werken.
