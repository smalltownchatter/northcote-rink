# Northcote Community Centre website

Built with [Astro](https://astro.build) and hosted on [Netlify](https://www.netlify.com).

## Everyday updates

Go to `/admin/` on the website and sign in with the volunteer password. From there you can:

- mark the rink open or closed, with an optional note
- add, edit or delete events, each with one to three photos
- change the skating schedule and add rink rules
- change the rental prices

Changes appear on the website right away. Events leave the public Events page the day after they happen.

## Putting it on Netlify the first time

1. In Netlify, add a new project from this GitHub repository. The build settings come from `netlify.toml`.
2. Under **Project configuration > Environment variables**, add `ADMIN_PASSWORD` with a password of at least 12 characters. Nobody can sign in until this is set.
3. Under **Forms**, choose **Enable form detection**.
4. Deploy the site again so both settings take effect.
5. Under **Forms > Submission notifications**, add an email notification so rental enquiries reach your inbox.
6. Send a test rental enquiry, and mark the rink open or closed, to confirm both work.

Changing `ADMIN_PASSWORD` and redeploying signs everyone out.

Netlify preview deploys share the live site's rink status, events, schedule and prices, so an edit made on a preview changes the real website.

## Updates made in the code

| What | Where |
| --- | --- |
| Merchandise and prices | `src/data/merch.json` |
| Phone, email, address and social media links | `src/data/site.json` |
| Page wording | `src/pages/` |
| Starting values used until someone saves in `/admin/` | `src/data/defaults.json` |

Social links use this form, and the footer section appears once there is at least one:

```json
"social": [{ "name": "Facebook", "url": "https://..." }]
```

## Working on it locally

Needs Node 22.23.4 or newer.

```sh
npm install
ADMIN_PASSWORD='choose-a-long-password' npm run dev
npm test
npm run check
npm run build
```

The rental form only delivers messages on Netlify, not on your own computer.
