# m-sasalovici.github.io

Personal research website of Markus Sasalovici, built with [Hugo](https://gohugo.io) and hosted on GitHub Pages. It is a single page with no theme and no third-party scripts or fonts.

## Update the content

All content is in plain YAML files. Edit a file, commit, and push to `main`.

| To change | Edit |
|---|---|
| Publications (figures, videos, awards) | `data/publications.yaml`, media in `static/media/` |
| Research themes | `data/research.yaml` |
| Experience and education | `data/experience.yaml` |
| Awards | `data/awards.yaml` |
| Talks and visits | `data/timeline.yaml` (publications are added automatically) |
| Projects | `data/projects.yaml` |
| Peer reviews | `data/reviews.yaml` |
| Name, description, profile links | `config.yml` |
| Photo | `static/picture.jpeg` |
| Employer line under your name, section order | `layouts/index.html` |

## Layout of the repository

```
assets/home/    styles and script (animation, menu, filters)
data/           content
layouts/        home page and 404 page
static/         photo, icons, figures and videos
config.yml      site settings
.github/        deployment workflow and update checks
```

## Preview locally

Install Hugo (the version named in `.github/workflows/hugo.yml`), then run:

```bash
hugo server
```

The site is at http://localhost:1313.

## Deployment

A push to `main` runs `.github/workflows/hugo.yml`, which builds the site and publishes it to GitHub Pages. In the repository settings, the Pages source must be **GitHub Actions**.

## Security

- GitHub Actions are pinned to commit hashes. Dependabot proposes updates monthly.
- The Hugo download is checked against its SHA-256 checksum. Dependabot does not update Hugo: change `HUGO_VERSION` and `HUGO_SHA256` together after checking the [releases](https://github.com/gohugoio/hugo/releases).
- A Content Security Policy limits the page to its own files. The only outside content is the YouTube player (`youtube-nocookie.com`), loaded after a visitor clicks play. If you add another external source, allow it in the policy in `layouts/index.html`.
- Never commit passwords, tokens or private documents. The repository is public and git keeps history.

## License and credits

The code started from [hugo-website](https://github.com/pmichaillat/hugo-website) by Pascal Michaillat and is available under the [MIT License](LICENSE.md).

The license does not cover the text, the photo, or the publication figures, videos and book cover. Those belong to their authors and publishers.
