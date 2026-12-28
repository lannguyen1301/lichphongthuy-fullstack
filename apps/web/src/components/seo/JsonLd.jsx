import { serializeJsonLdSafe } from "@/lib/seo.js";

/**
 * Server/Client-safe JSON-LD Structured Data tag.
 * Bắt buộc escape ký tự `<` thành `\u003c` để chống tuyệt đối XSS `</script>`.
 */
export function JsonLd({ data, id }) {
  if (!data) return null;
  const items = Array.isArray(data) ? data.filter(Boolean) : [data];
  if (items.length === 0) return null;

  const payload = items.length === 1 ? items[0] : items;

  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLdSafe(payload) }}
    />
  );
}

export default JsonLd;
