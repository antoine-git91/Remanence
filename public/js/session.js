// Session : retour à la page de connexion quand elle n'est plus valable, et déconnexion.
const original = window.fetch.bind(window);
window.fetch = async (...args) => {
  const response = await original(...args);
  if (response.status === 401 && response.headers.get("X-Session") === "absente") location.replace("/login");
  return response;
};

// Les notifications de ce compte s'arrêtent sur cet appareil avant de le quitter.
async function forgetPush() {
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  await fetch("/api/push", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  });
  await subscription.unsubscribe();
}

export async function logout() {
  await forgetPush().catch(() => {});
  const response = await fetch("/api/logout", { method: "POST" });
  // Sans réponse du serveur, la session reste ouverte : on ne fait pas croire le contraire.
  if (!response.ok) throw new Error("Déconnexion impossible : réessaie");
  location.replace("/login");
}
