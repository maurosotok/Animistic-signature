const htmlEntities = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

export function renderSignature(template, defaults, employee) {
  const values = {
    ...defaults,
    ...employee,
    assets: { ...defaults.assets, ...employee.assets },
    social_links: { ...defaults.social_links, ...employee.social_links },
    colors: { ...defaults.colors, ...employee.colors },
    layout: { ...defaults.layout, ...employee.layout },
    typography: { ...defaults.typography, ...employee.typography },
  };

  values.contact = values.use_website_contact
    ? {
        url: values.contact_website_url,
        display: values.contact_website_display,
        icon_url: values.assets.website_icon_url,
        icon_alt: "Website",
      }
    : {
        url: `tel:${values.phone_tel}`,
        display: values.phone_display,
        icon_url: values.assets.phone_icon_url,
        icon_alt: "Phone",
      };

  function lookup(variable) {
    return variable.split(".").reduce((object, key) => {
      return object != null && Object.hasOwn(object, key) ? object[key] : undefined;
    }, values);
  }

  // Process optional sections before variables so hidden sections need no data.
  const withSections = template.replace(
    /\{\{#if\s+([\w.]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_, variable, content) => lookup(variable) ? content : "",
  );

  return withSections.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, variable) => {
    const value = lookup(variable);

    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`Missing signature variable: ${variable}`);
    }

    return escapeHtml(value);
  });
}
