# Animistic email signatures

All current employee signatures use `templates/signature.html`. Their content is
stored in `animistic_signature.json`, which the Express server loads when rendering
each page. The old individual HTML files are now routes to that shared template.

## Run locally

Use Node.js 18 or newer. Run `npm install` once, then `npm start`.
The default address is `http://localhost:3000`; set `PORT` to change it.
The home page at `/` lists every employee in a clickable card. Cards are generated
from the JSON employee list and link directly to each signature. Edit the home
page layout in `templates/home.html`.

| Employee | Signature URL | Existing URL (still works) |
| --- | --- | --- |
| Kristen Martin | `/signatures/kristen-martin` | `/Signature-Kristen-Martin.html` |
| Marissa Dvorak | `/signatures/marissa-dvorak` | `/Signature-Marissa-dvorak.html` |
| Sarah Johnson | `/signatures/sarah-johnson` | `/Signature-Sarah-Johnson.html` |
| Casey Bradley | `/signatures/casey-bradley` | `/Signature-Casey-Bradley.html` |
| Mauro Soto | `/signatures/mauro-soto` | `/animistic_signature.html` |

Use the same paths on your deployed domain. Host this app with its Node/Express
server (`npm start`) so these pages can be rendered from the template and JSON.
Archived pages under `public/Old/` remain unchanged.

## Edit signatures

- Change **layout and inline styles** in `templates/signature.html` to update every
  employee's signature. It uses variables such as `{{first_name}}`, `{{title}}`,
  `{{assets.logo_url}}`, and `{{colors.primary}}`.
- Change **shared branding, images, colors, and social links** in the JSON's
  `defaults` object.
- Change **a person's name, title, email, or phone** in their entry under
  `employees`. `phone_display` is the visible number; `phone_tel` is the dialable
  number, including its country code.
- An employee can override a shared field by adding it to their entry. Keys in
  `assets`, `colors`, `social_links`, `layout`, and `typography` inherit the other default values. For
  example, Marissa overrides `banner_link_url` and `assets.banner_alt` for Assuremix.

Titles use black, bold text. Marissa and Casey have matching 24px mixed-case names
and all signatures have a centered AssureMix logo below the Animistic tagline. Casey's `credentials`
field displays **Ph.D.** in bold after his last name, and his title includes
`President & CEO | Animal Scientist`.

Sarah, Mauro, and Kristen retain the basic name styling and phone contact.
These options are controlled by each employee's JSON entry:

- `show_assuremix_logo`: enabled by default for every employee; shows the additional
  logo, linked to `assuremix_url`.
- `use_website_contact`: replace the phone row with `contact_website_display`,
  linked to `contact_website_url`, using the website icon. Only Marissa enables
  this option; everyone else uses `phone_display` and `phone_tel`.
- `layout`: signature width, logo column width, and each logo's display width.
- `typography`: first and last name sizes, name weight, and first name casing.
- `credentials`: optional text shown in bold after the surname.

The template supports optional sections such as
`{{#if show_assuremix_logo}}...{{/if}}`. An omitted or false flag hides that section.
Keep email layout styles inline so they are preserved when copied into email apps.
Variable values are escaped automatically; enter ordinary text such as `Sales &
Marketing` in JSON, without HTML tags or HTML entities.

Template and JSON edits take effect on the next page refresh without a server
restart or build. Deploy changed files to update the hosted app. New template
variables must also exist in the JSON defaults or employee data.

## Add an employee

Add an entry under `employees` using a unique lowercase URL key:

```json
"jane-doe": {
  "first_name": "Jane",
  "last_name": "Doe",
  "title": "Sales Manager",
  "phone_display": "+1 (555) 123-4567",
  "phone_tel": "+15551234567",
  "email": "jane.doe@animistic.co"
}
```

Their page is immediately available at `/signatures/jane-doe`. An optional
`"legacy_path": "/Signature-Jane-Doe.html"` provides an additional HTML URL.
No new HTML file or server route is needed.

## Copy a signature

Open the employee's URL, select the rendered signature (Ctrl+A / Cmd+A), copy it,
and paste it into the email application's signature editor with formatting intact.
The page contains only the signature, with inline styles and absolute image URLs.
Changes to the website affect future copies; employees must copy again to update
signatures already saved in their email app.

## Verify

Run `npm test` to check employee URLs, existing links, shared updates, employee
overrides, HTML escaping, and archived pages.
