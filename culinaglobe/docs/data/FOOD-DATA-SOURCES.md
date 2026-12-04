# Food data strategy

> The exact fields a recipe API or dataset must provide — and what we fill in
> when it does not — are in [RECIPE-API-REQUIREMENTS.md](RECIPE-API-REQUIREMENTS.md).

## What should drive the catalog

The catalog is an editorially selected collection of popular, iconic, and
special dishes—not an unfiltered feed of every recipe available online. Keep
each published dish connected to its cuisine and country of origin, and record
why it was selected, who reviewed it, the source of each factual claim, and the
rights to reuse recipe text and media.

Popularity is not a single objective property. Search interest, restaurant
menus, editorial recommendations, and cultural heritage measure different
things. Use these as separate signals; do not present one as proof that a dish
is universally popular or culturally representative.

## Sources worth using

| Source                                                                  | Useful for                                                                                                              | Important limit                                                                                                                                                          |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing)            | Structured dish, cuisine, and country relationships; its structured data is CC0.                                        | It is not a curated national-dishes list or a popularity ranking. Check image/media licenses separately.                                                                 |
| [UNESCO Intangible Cultural Heritage](https://ich.unesco.org/en/lists)  | Context about documented food traditions and heritage.                                                                  | The list covers inscribed heritage elements, not every famous dish or a popularity score.                                                                                |
| [Google Trends](https://support.google.com/trends/answer/4365533?hl=en) | A secondary signal for changing search interest by place and time.                                                      | Interest is normalized and sampled; it is not cultural importance, sales, or proof of authenticity. Account for language, transliteration, low-volume terms, and spikes. |
| [USDA FoodData Central](https://fdc.nal.usda.gov/api-guide.html)        | Ingredient-level food composition and nutrition. USDA describes its data as public domain/CC0 and requests attribution. | It is not a recipe discovery or popularity database. Keep API keys server-side and respect rate limits.                                                                  |
| [Edamam](https://developer.edamam.com/edamam-recipe-api)                | On-demand recipe and nutrition search, subject to a selected commercial plan.                                           | Its terms restrict automated collection, reuse, and caching; do not bulk-import its results unless the plan expressly permits it.                                        |
| [Spoonacular](https://spoonacular.com/food-api/terms)                   | Recipe and food data lookups, subject to current terms and plan.                                                        | Attribution, caching/storage, and competing-service restrictions may apply. Confirm commercial rights before implementation.                                             |
| [RecipeNLG](https://github.com/Glorf/recipenlg)                         | Research lead for discovering dish names and recipe patterns.                                                           | The repository alone does not establish commercial rights to republish source recipe text or images. Do not treat it as cleared content.                                 |

For restaurants, use a provider or direct partner agreement that explicitly
allows the intended display, storage, refresh, attribution, and commercial use.
Do not scrape or bulk-copy listings, photos, maps, or reviews. For example,
[Yelp's API terms](https://terms.yelp.com/developers/api_terms/20260922_en_us/)
and [Google Maps Platform terms](https://cloud.google.com/maps-platform/terms)
set provider-specific limits that must be checked against the actual integration.

## Recommended publishing workflow

1. Select a small number of dishes per cuisine with a clear editorial reason.
2. Commission original recipes from chefs or use content whose license clearly
   permits the planned reuse. A data API returning recipe text does not itself
   grant rights to republish that text or its image.
3. Keep cultural context, popularity signals, recipe instructions, ingredient
   facts, and media attribution as separately sourced records.
4. Require a human reviewer before publishing recipe, translation, allergen,
   substitution, or media claims. Record the reviewer and review date.
5. Mark partner availability with the country, store, source, and last-checked
   time. Treat old availability as stale, not as a promise of stock.
6. Re-check provider terms before launch and periodically afterward; terms and
   quotas can change.

The first release can use the existing curated seed catalog while the editorial
workflow is built. It should not silently copy external recipe corpora into the
database.
