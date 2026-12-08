let googleLibrary;

function loadGoogle() {
  googleLibrary ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    const unavailable = () => reject(new Error("Google sign-in could not load. Try refreshing the page."));
    script.onload = () => {
      if (window.google?.accounts?.id) resolve(window.google.accounts.id);
      else unavailable();
    };
    script.onerror = unavailable;
    document.head.append(script);
  });
  return googleLibrary;
}

const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");

export function createSession(apiOrigin) {
  const key = `crickillionSession:${apiOrigin}`;
  let session = apiOrigin ? sessionStorage.getItem(key) : null;

  function clear() {
    session = null;
    sessionStorage.removeItem(key);
  }

  async function api(path, data, signal) {
    const headers = new Headers();
    if (session) headers.set("Authorization", `Bearer ${session}`);
    const options = {headers, signal, credentials: apiOrigin ? "omit" : "same-origin"};
    if (data !== undefined) {
      headers.set("Content-Type", "application/json");
      Object.assign(options, {method: "POST", body: JSON.stringify(data)});
    }
    const response = await fetch(apiOrigin + path, options);
    const body = await response.json();
    if (!response.ok) {
      if (apiOrigin && response.status === 401 && path !== "/api/google") clear();
      const error = new Error(body.error || "The game could not load.");
      error.status = response.status;
      throw error;
    }
    return body;
  }

  async function mountGoogle(mount, clientId, onCredential) {
    const google = await loadGoogle();
    const proof = hex(crypto.getRandomValues(new Uint8Array(32)));
    const nonce = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(proof))));
    google.initialize({
      client_id: clientId, nonce, use_fedcm_for_button: true,
      callback: ({credential}) => onCredential(async () => {
        const reply = await api("/api/google", {credential, proof});
        session = reply.session;
        sessionStorage.setItem(key, session);
      }),
    });
    mount.replaceChildren();
    google.renderButton(mount, {type: "standard", size: "large", theme: "outline", text: "signin_with"});
  }

  async function signOut() {
    await api("/api/logout", {});
    clear();
  }

  return {api, mountGoogle, signOut};
}
