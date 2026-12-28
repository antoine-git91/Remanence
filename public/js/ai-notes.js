// Ce qui peut partir vers l'IA : jamais une impression gardée pour soi.
export const shareable = (notes) => (Array.isArray(notes) ? notes.filter((n) => !n.private) : []);

// Un échange ancien peut citer une impression verrouillée depuis : la citation est retirée avant l'envoi.
export function redact(messages, notes) {
  const secrets = (Array.isArray(notes) ? notes : []).filter((n) => n.private && n.content.trim().length >= 8).map((n) => n.content);
  return messages.map((m) => ({ ...m, content: secrets.reduce((text, secret) => text.split(secret).join("[impression privée]"), m.content) }));
}
