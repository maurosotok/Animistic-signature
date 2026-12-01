import { escapeHtml } from "./signatures.js";

export function renderHome(template, employees) {
  const cards = Object.entries(employees).map(([slug, employee]) => {
    const name = `${employee.first_name} ${employee.last_name}`;
    const initials = `${employee.first_name.charAt(0)}${employee.last_name.charAt(0)}`;
    const url = `/signatures/${encodeURIComponent(slug)}`;
    return `<a class="signature-card" href="${escapeHtml(url)}">
      <span class="avatar" aria-hidden="true">${escapeHtml(initials)}</span>
      <h2>${escapeHtml(name)}</h2>
      <p class="role">${escapeHtml(employee.title)}</p>
      <p class="email">${escapeHtml(employee.email)}</p>
      <span class="open-label">Open signature</span>
    </a>`;
  }).join("\n");
  return template.replace("{{cards}}", cards);
}
