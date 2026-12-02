# OncoAI Live : guide pas à pas (pour cliniciens)

Ce dépôt contient le site web d'une **revue systématique et méta-analyse « vivante »** des essais randomisés évaluant l'intelligence artificielle en oncologie, la recherche PubMed automatique hebdomadaire, l'outil de tri des références (« The OncoAI Times ») et le script d'analyse R.

> Le site s'appelle **OncoAI Live** ; la page de tri garde le titre court « The OncoAI Times » et les noms de fichiers gardent le préfixe `oncoai`. Pour changer de nom, voir la section 11.

Aucune connaissance en programmation n'est nécessaire : tout se fait dans le navigateur, sur github.com.

---

## 1. Créer le dépôt GitHub

1. Créez un compte sur <https://github.com> (gratuit) si vous n'en avez pas.
2. En haut à droite : **+ → New repository**.
3. Nom suggéré : `OncoAI-live-meta-analysis`. Choisissez **Public** (nécessaire pour GitHub Pages avec un compte gratuit).
4. Ne cochez rien d'autre, puis **Create repository**.

## 2. Déposer les fichiers

1. Dans le dépôt vide : **Add file → Upload files** (ou lien « uploading an existing file »).
2. Glissez **tout le contenu** de ce dossier (pas le dossier lui-même) : `index.html` et les autres pages `.html`, `assets/`, `manifest.webmanifest`, `docs/`, `data/`, `scripts/`, `figures/`, `results/`, `living-search/`, `.github/`, `.nojekyll`, `.gitignore`, `README.md`, `LISEZ_MOI.md`.
3. **Commit changes**.

⚠ **Fichiers cachés.** Les noms qui commencent par un point (`.github`, `.nojekyll`) sont masqués par défaut (sur Mac : `Cmd + Maj + .` dans le Finder pour les afficher). Vérifiez après l'envoi que le dossier `.github/workflows/` contient bien les 3 fichiers `.yml`. Sinon, créez-les un par un avec **Add file → Create new file**, en tapant le chemin complet comme nom (par ex. `.github/workflows/oncoai_living_search.yml`) et en collant le contenu.

## 3. Activer le site (GitHub Pages)

1. **Settings → Pages**.
2. *Source* : **Deploy from a branch** ; *Branch* : **main** et **/ (root)** → **Save**.
3. Après 1 à 2 minutes, le site est en ligne à l'adresse `https://VOTRE-COMPTE.github.io/NOM-DU-DEPOT/`.

Tant qu'aucune analyse n'a été faite, le site affiche « — » partout et indique « No pooled results yet » : c'est normal, **aucun chiffre n'est jamais saisi à la main dans la page**.

## 4. Relier le journal de tri à votre dépôt

Ouvrez `living-search/oncoai_times.html` sur GitHub → icône crayon (**Edit**). Vers le début du script, modifiez ces deux lignes :

```js
const GITHUB_OWNER = 'YOUR-GITHUB-ACCOUNT';        // ← votre nom de compte (ou d'organisation) GitHub
const GITHUB_REPO = 'OncoAI-live-meta-analysis';   // ← le nom exact du dépôt
```

puis **Commit changes**.

## 5. (Facultatif) Clé API NCBI

Sans clé, PubMed accepte 3 requêtes par seconde, ce qui suffit en général. Pour plus de marge :

1. Créez une clé dans votre compte NCBI (<https://www.ncbi.nlm.nih.gov/account/> → *Account settings → API Key Management*).
2. Dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret**.
3. Nom : `NCBI_API_KEY`, valeur : la clé → **Add secret**.

## 6. Lancer la recherche initiale (UNE seule fois)

1. Onglet **Actions**. Si GitHub le demande, cliquez sur *I understand my workflows, go ahead and enable them*.
2. Choisissez **OncoAI Live baseline search (run ONCE, since 2010-01-01)** → **Run workflow** → **Run workflow**.
3. Attendez la coche verte (quelques minutes). Les résultats sont enregistrés dans `living-search/data/`.

**Ne relancez pas cette recherche initiale.** Ensuite, la recherche **hebdomadaire** (*OncoAI Live living search (weekly PubMed)*) tourne **automatiquement chaque lundi** et n'ajoute que les nouvelles références. Elle peut aussi être lancée à la main avec *Run workflow*.

Si une étape échoue avec une erreur de type « permission denied » lors du `git push` : **Settings → Actions → General → Workflow permissions → Read and write permissions → Save**, puis relancez.

La stratégie de recherche exacte, la traduction Embase (brouillon **à faire valider par un(e) documentaliste/bibliothécaire médical(e)**) et les critères d'éligibilité sont dans `docs/SEARCH_STRATEGY.md`. Embase n'a pas d'API : la recherche Embase est faite à la main puis fusionnée avec `living-search/scripts/merge_embase.py` (voir ce fichier).

## 7. Tri titre/résumé : jetons d'accès (tokens)

Chaque membre de l'équipe qui trie les références a besoin de son propre **jeton GitHub** (il doit avoir un compte GitHub et être ajouté au dépôt : **Settings → Collaborators → Add people**).

Pour créer le jeton :

1. github.com → photo de profil → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. *Repository access* : **Only select repositories** → ce dépôt uniquement.
3. *Permissions → Repository permissions → Contents* : **Read and write**.
4. Choisissez une date d'expiration, **Generate token**, copiez le jeton (`github_pat_…`).

Puis ouvrez le journal `https://VOTRE-COMPTE.github.io/NOM-DU-DEPOT/living-search/oncoai_times.html` → **Screening access** → votre nom + le jeton → **Save**. Le jeton reste uniquement dans votre navigateur et n'est envoyé qu'à `api.github.com`. Ne le partagez pas.

Pour chaque référence : **Eligible for full text** (à lire en texte intégral) ou **Exclude**. Les décisions sont enregistrées dans `living-search/data/decisions.json`, visibles par toute l'équipe, avec le nom et la date. Le site peut mettre 1 à 2 minutes à afficher une décision (délai de GitHub Pages).

## 8. Lecture du texte intégral et extraction des données

1. Lisez en texte intégral les articles marqués *Eligible for full text*, en appliquant les critères PICOS de `docs/SEARCH_STRATEGY.md`.
2. Pour chaque essai **inclus**, ajoutez **une ligne** dans `data/extraction.csv` :
   - la première fois, téléchargez `data/extraction_template.csv`, ouvrez-le dans Excel/LibreOffice, remplissez-le et enregistrez-le en **CSV UTF-8 (séparateur virgule)** sous le nom `extraction.csv` ;
   - déposez-le dans le dossier `data/` (**Add file → Upload files**, en étant dans le dossier `data`).
3. La signification de chaque colonne (comparaison `assist`/`replace`, domaine, critères de jugement, sous-groupes) est décrite dans `data/CODEBOOK.md`. Laissez vide ce qui n'est pas rapporté ; n'inventez jamais une valeur.

## 9. Analyse R (automatique)

Dès que `data/extraction.csv` est déposé ou modifié, le workflow **OncoAI Live meta-analysis (R)** se lance tout seul : il exécute `scripts/run_oncoai.R` (méta-analyse à effets aléatoires, REML, package *metafor*) et dépose les graphiques dans `figures/` et les résultats dans `results/`. Le site se met à jour automatiquement (onglets *Overview*, *Forest plots*, *Subgroups*, *Download*, *Citations*).

Vous pouvez aussi le lancer à la main : **Actions → OncoAI Live meta-analysis (R) → Run workflow**. En cas d'échec (croix rouge), cliquez sur l'exécution pour lire le message d'erreur (souvent une valeur mal saisie dans le CSV).

Pour l'exécuter sur votre ordinateur : installez R, puis dans le dossier du dépôt `Rscript scripts/run_oncoai.R`.

## 10. Diagramme PRISMA : chiffres du texte intégral

Les nombres d'identification et de tri sont calculés automatiquement. Ceux du texte intégral et de l'inclusion se saisissent dans `living-search/data/manual_prisma_stats.json` (crayon **Edit** sur GitHub). Exemple de structure (**les chiffres ci-dessous sont fictifs**, remplacez-les par les vôtres) :

```json
{
  "search_through": "2026-06-30",
  "other_sources": 0,
  "full_text_excluded_total": 10,
  "full_text_exclusion_reasons": [
    { "label": "Not RCT / protocol", "n": 4 },
    { "label": "AI not the randomized intervention", "n": 3 },
    { "label": "Non-clinical (simulation/reader study without patients)", "n": 3 }
  ],
  "included_trials": 12,
  "included_patients": 34567,
  "subgroups": []
}
```

- Utilisez **exactement** les libellés d'exclusion standardisés : `Not RCT / protocol`, `AI not the randomized intervention`, `Not cancer`, `Secondary/post-hoc analysis`, `Non-clinical (simulation/reader study without patients)`, `Other`.
- Laissez `null` tout ce qui n'est pas encore connu : le site affichera « — ».
- Vérifiez la syntaxe (guillemets droits, virgules, pas de virgule après le dernier élément), par exemple sur <https://jsonlint.com>.

## 11. Auteurs, contact et nom du projet

Dans `assets/site.js` (crayon **Edit**), tout en haut, modifiez uniquement le bloc `CONFIG` :

```js
const CONFIG = {
  authors: [{ name: 'Prénom Nom', aff: [1] }, { name: 'Prénom Nom', aff: [1] }],
  affiliations: ['Service, Hôpital, Institution, Ville, Pays'],
  short: 'Nom1 X, Nom2 Y',
  site: 'https://<compte>.github.io/OncoAI-live-meta-analysis/',
  contact: ''
};
```

Attention : `authors` est une **liste** d'objets (pas un simple texte), sinon la barre de navigation et le pied de page ne s'affichent plus.

Ces informations s'affichent sur la page *About* (`about.html`). Le numéro PROSPERO et le journal se modifient dans `about.html` une fois connus.

**Changer le nom « OncoAI Live »** : dans le `<title>` de chaque page et dans `assets/site.js` (logo de la barre de navigation, fonction `chrome()`), dans `living-search/oncoai_times.html` (titre, en-tête « The OncoAI Times », pied de page ; si vous renommez ce fichier, mettez à jour les liens vers lui dans `index.html`), les noms des workflows dans `.github/workflows/`, et les en-têtes de `README.md`, `LISEZ_MOI.md`, `docs/SEARCH_STRATEGY.md` et `scripts/run_oncoai.R`. Renommer le dépôt GitHub change l'adresse du site et impose de mettre à jour `GITHUB_REPO` (étape 4).

## 12. Aperçu local (facultatif)

Le site ne fonctionne pas en double-cliquant sur `index.html` (le navigateur bloque la lecture des fichiers de données). Dans un terminal, dans le dossier du dépôt : `python3 -m http.server`, puis ouvrez <http://localhost:8000>.

## Vues du site et revue compagnon

Un sélecteur sous l'en-tête filtre toutes les pages : **Tout** · **Cancer** (toutes les catégories sauf coloscopie et scribes IA) · **Coloscopie** · **Ambient AI**. La vue est dans l'URL (`?view=cancer`) et mémorisée dans le navigateur.

La vue Ambient AI est une revue compagnon des essais randomisés de scribes IA / ambient AI dans **toutes les spécialités** : `results/scribes.json` (15 essais, deux relecteurs en aveugle, fichiers bruts dans `docs/double_extraction/scribes/`). Les critères sont mesurés dans des unités incompatibles : les effets sont présentés côte à côte, sans méta-analyse.
