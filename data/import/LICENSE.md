# Licence des données importées

`wikipedia.json` est tiré de l'article [Visa requirements for Senegalese citizens](https://en.wikipedia.org/wiki/Visa_requirements_for_Senegalese_citizens) de Wikipédia en anglais, écrit par [ses contributeurs](https://en.wikipedia.org/w/index.php?title=Visa_requirements_for_Senegalese_citizens&action=history).

- **Licence :** [Creative Commons Attribution - Partage dans les mêmes conditions 4.0 (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.fr). Elle s'applique aussi à `wikipedia.json`.
- **Version utilisée :** le numéro et la date de révision sont dans le bloc `source` du fichier.

## Modifications apportées
- Seuls le régime de visa et la durée de séjour sont repris. Les notes et les références sont retirées.
- Les régimes sont ramenés à six valeurs. Quand la page indique à la fois un e-visa et un visa à l'arrivée, seul l'e-visa est gardé.
- Les durées sont traduites en français et converties en jours, un mois comptant pour 30 jours.
- Les territoires absents de notre référentiel sont listés dans `anomalies`, sans règle.

Ces données ne sont pas vérifiées auprès des autorités.
