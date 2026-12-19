# Third-party assets used by the intro — licences

Everything below is CC0 / public domain. Files were converted (resized, recompressed) and, for
meat, cropped from a photographic source; the normal and roughness maps were derived from the
albedo with a Sobel filter and a luminance inversion. No attribution is required by the licence,
but the provenance is recorded here so the brand's assets stay auditable.

## Surfaces — ambientCG (CC0)

| file in `assets/tex/` | source asset | licence | notes |
| --- | --- | --- | --- |
| `brick_color.jpg`, `brick_normal.jpg` | ambientCG `Bricks075A` (1K JPG) | CC0 | resized to 768px |
| `wood_color.jpg`, `wood_normal.jpg` | ambientCG `Wood066` (1K JPG) | CC0 | resized to 768px |
| `steel_color.jpg`, `steel_normal.jpg`, `steel_rough.jpg` | ambientCG `Metal032` (1K JPG) | CC0 | colour/normal 768px, roughness 512px |
| `asphalt_color.jpg`, `asphalt_normal.jpg` | ambientCG `Ground068` (1K JPG) | CC0 | ground/asphalt fallback |
| `coal_color.jpg`, `coal_normal.jpg` | ambientCG `Rock030` (1K JPG) | CC0 | darkened to charcoal |

## Meat surfaces — Wikimedia Commons (CC0)

Neither ambientCG nor Poly Haven publishes a meat or steak material (checked both APIs, zero
results for meat / steak / beef / food), so the meat surface comes from CC0 photographs and the
normal + roughness maps were derived from them.

| file in `assets/tex/` | source file on Commons | licence | notes |
| --- | --- | --- | --- |
| `meat_seared_color.jpg`, `meat_seared_normal.jpg`, `meat_seared_rough.jpg` | `File:La Vaca Loca 300 Bife de Chorizo Sirloin Steak.jpg` | CC0 | centre crop, grill-mark bands burned in |
| `meat_crust_color.jpg`, `meat_crust_normal.jpg`, `meat_crust_rough.jpg` | `File:Steak bien cuit.jpg` | CC0 | centre crop, used for the kofta fingers |

Raw downloaded originals and the crop script live outside the repo (`tex/meat/` in the build
workspace). If a source's licence is ever questioned, dropping these two files and falling back
to the ambientCG rock detail is the safe swap.
