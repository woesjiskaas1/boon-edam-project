# Demo-overleg Rollen, Skills en ESCO

Samenvattend issue: [#38](https://github.com/woesjiskaas1/boon-edam-project/issues/38).

## Samenvatting

Tijdens de demo zijn het medewerkersformulier, rollenbeheer, skillsbeheer en de database/API getoond. De opdrachtgever is positief over de voortgang. De volgende stap is de bestaande onderdelen als één werkende keten op de database aan te sluiten.

- **Medewerkers:** het formulier bevat voornaam, tussenvoegsel, achternaam en e-mailadres; geboortedatum, huisadres en telefoonnummer zijn verwijderd. Land en vestiging kunnen worden gekozen. Vestiging moet ook naast land in het overzicht komen.
- **Rollen en ESCO:** zoeken naar een ESCO-rol en de bijbehorende skills ophalen is gedemonstreerd. Ongewenste skills kunnen uit de selectie worden gehaald. Het opslaan van rollen en de volledige koppeling met de database zijn nog niet afgerond.
- **Skills:** de aparte pagina ondersteunt toevoegen, hernoemen en verwijderen. De opdrachtgever wil bij nieuwe skills eerst in ESCO en de eigen verzameling zoeken en bestaande skills hergebruiken. Alleen gelijke namen tegenhouden voorkomt inhoudelijke varianten onvoldoende.
- **Identificatie:** skills moeten een stabiele unieke code hebben, zodat toekomstige koppelingen en rapportages niet van hun naam afhangen. De huidige automatische database-ID's en de relatie met ESCO moeten samen worden uitgewerkt.
- **Categorieën:** voeg categorieën toe om skills te groeperen, met een zichtbare categoriekolom. Communicatie en Interne systemen zijn voorbeelden; Boon Edam heeft de definitieve indeling nog niet vastgesteld.
- **Verwijderen:** voeg een extra bewuste bevestiging toe en maak de gevolgen voor gekoppelde rollen en medewerkers duidelijk. Het overtypen van de naam is als mogelijkheid genoemd; een wachtwoordstap is niet besloten.
- **Roltoekenning:** medewerkers moeten vanuit hun eigen pagina én vanuit de roldetails gekoppeld kunnen worden. De roldetails tonen de skills en betrokken medewerkers.
- **Backend:** het toevoegen en teruglezen van een medewerker via de API is gedemonstreerd. De volgende stap is de ESCO-rollen en skills blijvend te koppelen en deze in de medewerkersstroom te gebruiken.
- **Later/open:** beheer van landen en vestigingen via Instellingen is een latere uitbreiding. Certificaten worden voorlopig niet toegevoegd aan de getoonde medewerkerspagina; de keuze tussen certificaat, beoordeling of manageroordeel is nog open.

## Vervolg binnen bestaande issues

Deze onderwerpen hebben al een ticket en krijgen daarom geen tweede algemene taak:

- **#5 – Datamodel:** werk het ERD bij met de actuele relaties en de nieuwe keuzes; deel de bijgewerkte versie in de afgesproken Teams-omgeving, zoals gevraagd rond 20:16–20:40 en 22:48–23:20.
- **#11 – Medewerkersoverzicht:** toon vestiging naast land (07:57–08:07).
- **#16, #17 en #24 – Rollen, toekenning en rolskills:** rond de bestaande koppelingen af. De nieuwe tickets hieronder specificeren de ESCO-opslag en de ingang via roldetails.
- **#26 – Open toekenningsregels:** het overleg bevat geen definitief besluit over meerdere rollen per medewerker of de precieze doorwerking van latere wijzigingen in rolskills.
- **#29 – Communicatie:** houd de vrijdagupdate aan en verzorg de uitnodiging voor het volgende overleg op woensdag om 14:30. Vraag voortaan vooraf toestemming om een overleg op te nemen (04:18–04:43 en 23:42–25:42).

## Bron en interpretatie

Bron: het door de gebruiker aangeleverde WEBVTT-transcript, fragment 04:15–26:09. Uitgewerkt op **11 november 2026**. De vergaderdatum staat niet in het transcript; daarom zijn relatieve afspraken niet omgezet naar onbevestigde kalenderdatums.

De prioriteiten en acceptatiecriteria bij de vervolgissues zijn voorstellen op basis van de bespreking. Onzekere transcriptnamen zijn niet gebruikt om taken aan personen toe te wijzen.

## Nieuwe vervolgissues

| Issue | Onderwerp | Voorgestelde prioriteit |
| --- | --- | --- |
| [#31](https://github.com/woesjiskaas1/boon-edam-project/issues/31) | Stabiele skillcodes en ESCO-identificaties vastleggen | P1 |
| [#32](https://github.com/woesjiskaas1/boon-edam-project/issues/32) | Skills indelen in beheerbare categorieën | P2 |
| [#33](https://github.com/woesjiskaas1/boon-edam-project/issues/33) | Bij nieuwe skills eerst ESCO en bestaande skills doorzoeken | P1 |
| [#34](https://github.com/woesjiskaas1/boon-edam-project/issues/34) | Verwijderen van skills en rollen extra bevestigen | P2 |
| [#35](https://github.com/woesjiskaas1/boon-edam-project/issues/35) | ESCO-rollen met gekozen skills blijvend opslaan | P1 |
| [#36](https://github.com/woesjiskaas1/boon-edam-project/issues/36) | Medewerkers vanuit roldetails koppelen en terugzien | P2 |
| [#37](https://github.com/woesjiskaas1/boon-edam-project/issues/37) | Landen en vestigingen via Instellingen uitbreiden | P3 / later |

<!-- meeting-transcript-92cee341:summary -->
