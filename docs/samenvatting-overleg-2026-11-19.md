# Demo-overleg: ESCO-bronreferenties en lokale namen

Samenvattend issue: [#42](https://github.com/woesjiskaas1/boon-edam-project/issues/42).

## Samenvatting

De demo toont verdere voortgang in de databasekoppeling en het beheer van rollen en skills. De opdrachtgever is positief. De eerstvolgende prioriteit is de resterende fouten in de communicatie tussen frontend en backend oplossen; daarnaast onderzoekt het team hoe eigen benamingen aan ESCO gekoppeld kunnen blijven.

### Getoond tijdens de demo

- **Database:** medewerkers, rollen en skills worden opgeslagen en in de database teruggevonden. Bij een medewerker zijn de toegewezen rol en skills zichtbaar. De demo toont voorbeelden; dit is nog geen bevestiging dat de volledige keten foutloos is.
- **Skills en categorieën:** categorieën, filters en de ESCO-koppeling zijn toegevoegd. De skills worden volgens de toelichting alfabetisch getoond.
- **Rollen:** de kaarten zijn vervangen door een lijst met zoeken en sorteren op onder meer naam en aantal medewerkers. Een rol opent een detailpagina met skills en gekoppelde medewerkers.
- **Koppelen en verwijderen:** medewerkers kunnen vanuit een rol worden gezocht en toegevoegd. Bij verwijderacties is een extra stap met het intypen van een bevestiging getoond.
- **Certificaten:** er is een prototype. Een kaartvorm wordt overwogen, maar het koppelen aan medewerkers is nog niet nodig; de waarde en precieze betekenis van certificaten zijn niet vastgesteld.

### Nieuwe wensen en besluiten

- **Eerst ESCO:** ook bij het aanmaken van een rol moet zoeken in ESCO de standaardroute worden. Voor nieuwe skills blijft de eerdere afspraak gelden om bestaande ESCO- en lokale skills eerst te bekijken.
- **Lokale naam met herkomst:** een rol of skill moet zo nodig een Boon Edam-specifieke benaming kunnen krijgen, terwijl de oorspronkelijke ESCO-naam en -referentie raadpleegbaar blijven. Dit wordt eerst onderzocht; het team koppelt de haalbaarheid en aanpak bij de vrijdagupdate terug.
- **Dubbelen voorkomen:** een hernoemde skill moet bij opnieuw toevoegen aan de vaste ESCO-identificatie worden herkend, zodat een andere zichtbare naam niet tot een extra record leidt.
- **Compacte skillweergave:** toon bij veel skills een beperkte selectie met het resterende aantal, bijvoorbeeld twee skillnamen en +28 bij dertig skills.

### Prioriteit en bestaande taken

Deze onderwerpen hebben al een ticket en krijgen geen tweede algemene taak:

- **#35, #36, #24 en #17:** controleer en herstel de nog gemelde fouten in rol-, skill- en medewerkerkoppelingen. Rond 18:38–19:15 noemt het team nog een foutmelding bij de rolweergave of -bewerking en wil het eerst de frontend-backendcommunicatie op orde brengen. De exacte fouttekst, reproduceerstappen en oorzaak staan niet in het transcript en moeten bij het nalopen worden vastgelegd.
- **#31:** behoud de ESCO-identificatie en voorkom dubbele skills bij herimport, ook na lokaal hernoemen. Het nieuwe onderzoek voegt de oorspronkelijke bronnaam en de lokale naam voor rollen én skills toe.
- **#33:** eerst zoeken en bestaande skills hergebruiken; de plaats van een extra ESCO-zoekingang bij losse skills in roldetails blijft nog te bepalen.
- **#32 en #34:** categorieën en extra verwijderbevestiging zijn gedemonstreerd. Dit is een voortgangssignaal; de bestaande issues worden hiermee niet automatisch afgesloten.
- **#5:** het ERD is volgens het team bijgewerkt en moet nog via de afgesproken Teams-omgeving worden gedeeld. In het gesprek wordt opnieuw gevraagd dit na te komen.
- **#29:** bij de vrijdagupdate ook de onderzoeksuitkomst over lokale namen en ESCO-bronreferenties terugkoppelen en de volgende vergadering uitnodigen.

### Open punten en planning

- Een extra bevestiging bij het toevoegen van een medewerker aan een rol is aangeboden, maar niet expliciet gevraagd of besloten.
- Extra filters op land of vestiging bij rollen zijn als mogelijkheid genoemd, zonder concrete opdracht.
- De definitieve vormgeving en betekenis van certificaten blijven open. Er is geen nieuwe taak voor certificaten aan medewerkers toekennen.
- De volgende vergadering blijft op **de 25e om 14:30**. Eén deelnemer kan pas om 15:00 aansluiten; het overleg houdt 14:30 als starttijd aan. In de huidige maandcontext is dit **woensdag 25 november 2026**; maand en jaar zijn afgeleid uit de context, niet uitgesproken in het transcript.

## Bron en interpretatie

Bron: het nieuw aangeleverde WEBVTT-transcript, fragment **00:03–20:35**, uitgewerkt op **19 november 2026**. De vergaderdatum is niet expliciet genoemd. De inhoud is per onderwerp samengevat; de transcriptlabels zijn niet betrouwbaar genoeg om alle uitspraken aan afzonderlijke personen toe te schrijven.

De prioriteiten en acceptatiecriteria bij de nieuwe issues zijn voorstellen op basis van dit overleg. De uitwerking maakt issues aan; Teams-berichten en agenda-uitnodigingen worden hiermee niet verstuurd.

## Nieuwe vervolgissues

| Issue | Onderwerp | Voorgestelde prioriteit |
| --- | --- | --- |
| [#39](https://github.com/woesjiskaas1/boon-edam-project/issues/39) | ESCO-bronnaam en Boon Edam-naam voor rollen en skills onderzoeken | P1 / onderzoek |
| [#40](https://github.com/woesjiskaas1/boon-edam-project/issues/40) | Nieuwe rollen laten beginnen met zoeken in ESCO | P1 |
| [#41](https://github.com/woesjiskaas1/boon-edam-project/issues/41) | Veel skills bij een rol compact weergeven met een resterend aantal | P2 |

<!-- meeting-transcript-1a14bdbd:summary -->
