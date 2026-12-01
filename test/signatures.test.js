import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { renderSignature } from "../lib/signatures.js";
import { createApp } from "../server.js";

const directory = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(await readFile(path.join(directory, "..", "animistic_signature.json"), "utf8"));
const template = await readFile(path.join(directory, "..", "templates", "signature.html"), "utf8");

async function startServer(t, options) {
  const server = createApp(options).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

async function createFixture(t) {
  const fixtureDirectory = await mkdtemp(path.join(os.tmpdir(), "animistic-signatures-"));
  const dataPath = path.join(fixtureDirectory, "employees.json");
  const templatePath = path.join(fixtureDirectory, "signature.html");
  t.after(async () => {
    await rm(dataPath, { force: true });
    await rm(templatePath, { force: true });
    await rmdir(fixtureDirectory);
  });
  await writeFile(dataPath, JSON.stringify(data));
  await writeFile(templatePath, template);
  return { dataPath, templatePath };
}

test("home cards link to every signature and follow JSON employee changes", async (t) => {
  const fixture = await createFixture(t);
  const baseUrl = await startServer(t, fixture);
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.equal((html.match(/class="signature-card"/g) || []).length, Object.keys(data.employees).length);
  for (const [slug, employee] of Object.entries(data.employees)) {
    assert.ok(html.includes(`href="/signatures/${slug}"`));
    assert.ok(html.includes(`${employee.first_name} ${employee.last_name}`));
    assert.equal((await fetch(`${baseUrl}/signatures/${slug}`)).status, 200);
  }
  const updated = structuredClone(data);
  updated.employees["new-person"] = {
    ...updated.employees["sarah-johnson"],
    first_name: "New <Person>",
    title: "Research & Sales",
  };
  await writeFile(fixture.dataPath, JSON.stringify(updated));
  const refreshed = await (await fetch(baseUrl)).text();
  assert.ok(refreshed.includes('href="/signatures/new-person"'));
  assert.ok(refreshed.includes("New &lt;Person&gt;"));
  assert.ok(refreshed.includes("Research &amp; Sales"));
});

test("every employee has a rendered signature at both their current and readable URLs", async (t) => {
  const baseUrl = await startServer(t);

  for (const [slug, employee] of Object.entries(data.employees)) {
    await t.test(slug, async () => {
      const response = await fetch(`${baseUrl}/signatures/${slug}`);
      assert.equal(response.status, 200);
      assert.match(response.headers.get("content-type"), /text\/html/);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const html = await response.text();
      assert.ok(html.includes(employee.first_name));
      assert.ok(html.includes(employee.last_name));
      assert.ok(html.includes(employee.title.replaceAll("&", "&amp;")));
      if (employee.use_website_contact) {
        assert.ok(html.includes(`href="${employee.contact_website_url}"`));
        assert.ok(html.includes(employee.contact_website_display));
        assert.doesNotMatch(html, /href="tel:/);
      } else {
        assert.ok(html.includes(employee.phone_display));
        assert.ok(html.includes(`href="tel:${employee.phone_tel}"`));
      }
      assert.ok(html.includes(`href="mailto:${employee.email}"`));
      assert.ok(html.includes(data.defaults.social_links.linkedin_url));
      assert.ok(html.includes(data.defaults.assets.logo_url));
      assert.ok(html.includes(data.defaults.assets.assuremix_logo_url));
      assert.ok(html.includes("font-weight: bold"));
      assert.doesNotMatch(html, /\{\{|\}\}|<script\b/i);

      const legacy = await fetch(`${baseUrl}${employee.legacy_path}`);
      assert.equal(legacy.status, 200);
      assert.equal(await legacy.text(), html);
    });
  }

  const caseInsensitive = await fetch(`${baseUrl}/Signature-Marissa-Dvorak.html`);
  assert.equal(caseInsensitive.status, 200);
});

test("employee overrides inherit shared assets, colors, and social links", () => {
  const employee = {
    ...data.employees["marissa-dvorak"],
    colors: { title_text: "#112233" },
    social_links: { linkedin_url: "https://example.com/marissa" },
  };
  const html = renderSignature(template, data.defaults, employee);
  assert.ok(html.includes('href="https://assuremix.co"'));
  assert.ok(html.includes('alt="Assuremix"'));
  assert.ok(html.includes(data.defaults.assets.logo_url));
  assert.ok(html.includes(data.defaults.assets.banner_url));
  assert.ok(html.includes("color: #112233"));
  assert.ok(html.includes(`background-color: ${data.defaults.colors.title_background}`));
  assert.ok(html.includes('href="https://example.com/marissa"'));
  assert.ok(html.includes(data.defaults.social_links.facebook_url));
  assert.equal(data.defaults.colors.title_text, "#000000");
});

test("Marissa and Casey have centered AssureMix branding and matching name styles", () => {
  for (const slug of ["marissa-dvorak", "casey-bradley"]) {
    const html = renderSignature(template, data.defaults, data.employees[slug]);
    assert.ok(html.includes(data.defaults.assets.assuremix_logo_url));
    assert.match(html, /<td align="center"[^>]*>\s*<a href="https:\/\/assuremix.co"/);
    assert.ok(html.indexOf(data.defaults.assets.logo_url) < html.indexOf(data.defaults.assets.assuremix_logo_url));
    assert.ok(html.includes("font-size: 24px"));
    assert.ok(html.includes("text-transform: none"));
    assert.ok(html.includes("font-weight: 400"));
    assert.ok(html.includes("color: #000000"));
    assert.ok(html.includes(`<strong>${data.employees[slug].title.replaceAll("&", "&amp;")}</strong>`));
  }

  const casey = renderSignature(template, data.defaults, data.employees["casey-bradley"]);
  assert.ok(casey.includes('Bradley, <strong style="font-weight: 700">Ph.D.</strong>'));
  assert.ok(casey.includes("President &amp; CEO | Animal Scientist"));
  assert.ok(casey.includes('href="tel:+14793668488"'));

  const marissa = renderSignature(template, data.defaults, data.employees["marissa-dvorak"]);
  assert.ok(marissa.includes('alt="Website"'));
  assert.ok(marissa.includes(data.defaults.assets.website_icon_url));
  assert.doesNotMatch(marissa, /636|744-4347|href="tel:|alt="Phone"/);
});

test("Sarah and Mauro keep their basic signature and phone contact", () => {
  for (const slug of ["sarah-johnson", "mauro-soto"]) {
    const employee = data.employees[slug];
    const html = renderSignature(template, data.defaults, employee);
    assert.ok(html.includes(data.defaults.assets.assuremix_logo_url));
    assert.ok(html.includes("font-size: 26px"));
    assert.ok(html.includes("font-size: 16px"));
    assert.ok(html.includes("text-transform: uppercase"));
    assert.ok(html.includes(`href="tel:${employee.phone_tel}"`));
    assert.ok(html.includes(employee.phone_display));
  }
});

test("optional sections omit absent data and escape text inside visible sections", () => {
  const optionalTemplate = "{{#if show_assuremix_logo}}<span>{{optional_text}}</span>{{/if}}";
  assert.equal(renderSignature(optionalTemplate, {}, {}), "");
  assert.equal(renderSignature(optionalTemplate, { show_assuremix_logo: false }, {}), "");
  assert.equal(renderSignature(optionalTemplate, {}, {
    show_assuremix_logo: true,
    optional_text: "AssureMix & <Partners>",
  }), "<span>AssureMix &amp; &lt;Partners&gt;</span>");
});

test("JSON and template edits update all signatures without restarting", async (t) => {
  const fixture = await createFixture(t);
  const baseUrl = await startServer(t, fixture);
  assert.equal((await fetch(`${baseUrl}/signatures/sarah-johnson`)).status, 200);

  const updated = structuredClone(data);
  updated.defaults.colors.title_background = "#123456";
  updated.employees["sarah-johnson"].title = "Updated Role";
  await writeFile(fixture.dataPath, JSON.stringify(updated));
  await writeFile(fixture.templatePath, template.replace(
    "</body>",
    "<!-- shared template updated -->\n  </body>",
  ));

  for (const [slug, employee] of Object.entries(updated.employees)) {
    for (const url of [`/signatures/${slug}`, employee.legacy_path]) {
      const response = await fetch(`${baseUrl}${url}`);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(html.includes("background-color: #123456"));
      assert.ok(html.includes("<!-- shared template updated -->"));
      assert.ok(html.includes(employee.title.replaceAll("&", "&amp;")));
    }
  }

  updated.employees["new-employee"] = {
    first_name: "New",
    last_name: "Employee",
    title: "New Role",
    email: "new@animistic.co",
    phone_display: "+1 (555) 010-0100",
    phone_tel: "+15550100100",
  };
  await writeFile(fixture.dataPath, JSON.stringify(updated));
  const newEmployee = await fetch(`${baseUrl}/signatures/new-employee`);
  assert.equal(newEmployee.status, 200);
  assert.ok((await newEmployee.text()).includes("new@animistic.co"));
});

test("unknown employees return 404 and archived static signatures remain accessible", async (t) => {
  const baseUrl = await startServer(t);
  for (const url of [
    "/signatures/unknown-employee",
    "/signatures/__proto__",
    "/signatures/constructor",
    "/Signature-Unknown-Employee.html",
    "/animistic_signature.json",
    "/templates/signature.html",
  ]) {
    assert.equal((await fetch(`${baseUrl}${url}`)).status, 404, url);
  }
  const archived = await fetch(`${baseUrl}/Old/MauroSotoSignature.html`);
  assert.equal(archived.status, 200);
  assert.equal(await archived.text(), await readFile(
    path.join(directory, "..", "public", "Old", "MauroSotoSignature.html"), "utf8",
  ));
});

test("employee text and attribute values are escaped for copying safe HTML", () => {
  const html = renderSignature('<span>{{first_name}}</span><a href="mailto:{{email}}">{{title}}</a>', {}, {
    first_name: '<script>alert("name")</script>',
    email: 'name@example.com" onclick="alert(1)',
    title: "R&D <Lead> 'Team'",
  });
  assert.ok(html.includes("&lt;script&gt;alert(&quot;name&quot;)&lt;/script&gt;"));
  assert.ok(html.includes('href="mailto:name@example.com&quot; onclick=&quot;alert(1)"'));
  assert.ok(html.includes("R&amp;D &lt;Lead&gt; &#39;Team&#39;"));
  assert.doesNotMatch(html, /<script|" onclick="/);
});

test("missing template variables fail explicitly", () => {
  assert.throws(
    () => renderSignature("{{missing.value}}", {}, {}),
    /Missing signature variable: missing.value/,
  );
});
