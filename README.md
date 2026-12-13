<samp>

<p align="center">
  <img src="assets/brand/justadrop-logo.png" alt="justadrop" width="260" />
</p>

<h2 align="center">Small contributions. Shared impact.</h2>

<p align="center">
  <a href="https://zhravan.github.io/juztadrop/">Website</a> ·
  <a href="https://zhravan.github.io/juztadrop/transparency.html">Transparency</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<br>
<br>

## About

justadrop is a community initiative, active since June 2020, that brings people together to support people in need through small contributions. The public ledger on this site covers verified money from the digital platform period onward.

This repository contains the website and its public transparency layer. Built with plain HTML, CSS and JavaScript.

## Project structure

```text
.
├── index.html                 # Home
├── story.html                 # Our Story
├── transparency.html          # Public ledger
├── contribute.html            # Volunteer / contribute
├── security.html              # Security policy
├── updates.html               # Community updates (draft)
├── assets/
│   ├── brand/                 # Logo, favicons
│   ├── css/                   # Shared and page styles
│   ├── js/                    # Site scripts
│   └── images/
│       ├── stories/           # Cause / story photos
│       ├── initiatives/       # Initiative posters
│       ├── pages/             # Page-specific photos
│       └── archive/           # Unused assets (not linked)
├── data/
│   ├── ledger/                # Verified ledger (summary + yearly shards)
│   ├── ledger.json            # Deprecated pointer to ledger/
│   ├── initiatives/           # Featured / past initiatives (summary + yearly shards)
│   └── payment-links.json     # Payment-link activity labels
├── workers/
│   └── payu-transparency/     # Payment reporting Worker (not published to Pages)
└── .github/workflows/         # Pages deploy + contribution checks
```

GitHub Pages publishes only HTML, `assets/`, and `data/`. The Worker and repository docs stay in the repo but are not part of the public site artifact.

## Run locally

```bash
git clone https://github.com/zhravan/juztadrop.git
cd juztadrop
python3 -m http.server 8000
```

Open <http://localhost:8000>.

Share previews (Open Graph / Twitter) use absolute URLs for the published site (`https://zhravan.github.io/juztadrop/`) and `assets/brand/justadrop-logo.png`. If the site moves to another domain, update the `canonical`, `og:url`, and `og:image` tags in each HTML page.

## Transparency

The transparency page combines reviewed records from [`data/ledger/`](data/ledger/) (summary + yearly shards) with captured payment data from the read-only payment reporting Worker.

The Worker runs separately on Cloudflare. Configure merchant key and salt as Cloudflare **Secrets**. Never commit merchant credentials or private payment data.

See [workers/payu-transparency/README.md](workers/payu-transparency/README.md) for setup.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)

</samp>
