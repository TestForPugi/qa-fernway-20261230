# Fernway Plants

The source code of the website "Fernway Plants", built with React, Vite, TypeScript, Tailwind CSS.

This code is yours: build it, change it and host it wherever you like.

### Requirements

Node.js 22 or newer.

### Run it on your computer

```sh
npm install          # install the dependencies
npm run dev          # start the site with live reload
npm run build        # build the production site into `dist/`
npm run preview      # serve the built site locally to check it
npm test             # run the tests
```

### Put it online

- **Vercel**: Import the repository at vercel.com/new (or run `npx vercel` in this folder). Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
- **Netlify**: Add a new site at app.netlify.com (or run `npx netlify deploy`). Build command: `npm run build`. Publish directory: `dist`. For a single-page app add a file `public/_redirects` with the line `/* /index.html 200`.
- **Static hosting**: Run `npm run build` and upload the contents of `dist/` to any static hosting (an S3 bucket, GitHub Pages, your own server). Send unknown paths to `index.html` (nginx: `try_files $uri $uri/ /index.html;`).

Set the environment variable `PUGI_SITE_URL` to the site address (for example `https://example.com`) at build time: canonical links, Open Graph tags and `sitemap.xml` use it.

### Where things are

- `src/`: the pages, components and styles
- `public/`: files served as they are (logo, icons, social preview image)

### Images

The photographs are listed in `src/pugi-images.json` (one entry per place on the page, with its address and alt text). To use your own photo, put the file in `public/images/` and set `src` of that entry to `/images/<file name>`.

### Logo and brand files

Replace these files with your own versions under the same names: `public/favicon.svg`, `public/logo.svg`, `src/brand/logo-header-inverse.svg`, `src/brand/logo-header.svg`, `src/brand/logo-inverse.svg`, `src/brand/logo.svg`.

### Contact form

The form sends a message as JSON (`form`, `page`, `fields`) to the address in `VITE_PUGI_FORMS_URL`. By default it goes to Pugi, which delivers it only for a site published with Pugi (including a domain connected there). On your own hosting, set `VITE_PUGI_FORMS_URL` at build time to your own endpoint (a form service or a small function of yours) that accepts that POST request. The hidden field `company_website` catches spam bots: ignore messages where it is filled in.
