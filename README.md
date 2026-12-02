# Jiaxuan Li — Academic Homepage

Static personal academic homepage for Jiaxuan Li (`https://jia-xuan.li`), built with Python from structured YAML and Markdown data.

## Structure

- `_data/`: Profile metadata (`profile.yml`, `profile_zh.yml`, `authors.yml`)
- `_publications/`: Publication Markdown entries organized by year (plus doctoral thesis)
- `_tools/build-static.py`: Static HTML generator (Python standard library only)
- `assets/`: Stylesheets, JavaScript, optimized figures/badges, vortex streamlines SVG, and PDF CV
- `index.html`, `zh.html`, `publications.html`, `publications-zh.html`, `404.html`: Generated static pages

## Regenerating Pages

After editing `_data/` or `_publications/`, run from the site root:

```bash
python _tools/build-static.py
```
