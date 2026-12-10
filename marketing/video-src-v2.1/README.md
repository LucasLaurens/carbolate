# Vidéo de la v2.1

Sources de `marketing/carbolate-v2.1.mp4` (1080×1080, fil LinkedIn) et
`marketing/carbolate-v2.1-16x9.mp4` (1920×1080), 36 s sans son. Même principe que la vidéo v2 (`marketing/video-src`) : chaque image
est une fonction pure du temps (`window.render(t)` dans `video21.html`), et le panneau filmé est la
vraie extension compilée, chargée dans une iframe (`panel21.html`) avec des données de démonstration
sous les clés `day:` de la v2.1. Les clics (un jour, « Revenir à aujourd'hui », passage en anglais)
sont joués dans cette iframe au moment voulu.

## Regénérer

```bash
npm run build
CSS="$(cd dist && ls assets/*.css)"
sed "s#CSSFILE#$CSS#" marketing/video-src-v2.1/panel21.html > dist/panel21.html
cp marketing/video-src-v2.1/video21.html dist/
cp public/assets/icons/icon-128.png dist/logo.png
python3 -m http.server 5288 --directory dist   # dans un autre terminal
PAGE=video21.html node marketing/video-src/render.mjs marketing/carbolate-v2.1.mp4 30
PAGE=video21.html WIDTH=960 node marketing/video-src/render.mjs marketing/carbolate-v2.1-16x9.mp4 30
```

Il faut Google Chrome, ffmpeg et `@playwright/cli` installé globalement (le script importe son
Playwright). `--stills <dossier> t1 t2 …` sort des images fixes pour vérifier une scène.

Les chiffres de performance affichés viennent du banc (`npm run bench`, `docs/performance.md`).
