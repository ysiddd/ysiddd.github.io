let googleLibrary;

function loadGoogle() {
  googleLibrary ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    const unavailable = () => {
      script.remove();
      googleLibrary = undefined;
      reject(new Error("Google sign-in could not load. Please try again."));
    };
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
  if (apiOrigin) {
    const existing = sessionStorage.getItem(key);
    if (existing && !localStorage.getItem(key)) localStorage.setItem(key, existing);
    sessionStorage.removeItem(key);
  }

  const current = () => apiOrigin ? localStorage.getItem(key) : null;
  const clear = previous => {
    if (previous && previous === current()) localStorage.removeItem(key);
  };

  async function api(path, data, signal) {
    const session = current();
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
      if (response.status === 401 && path !== "/api/google") clear(session);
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
        localStorage.setItem(key, reply.session);
      }),
    });
    mount.replaceChildren();
    google.renderButton(mount, {type: "standard", size: "large", theme: "outline", text: "signin_with"});
  }

  async function signOut() {
    const session = current();
    await api("/api/logout", {});
    clear(session);
  }

  function watch() {
    if (!apiOrigin) return;
    window.addEventListener("storage", event => {
      if (event.key === key) window.location.reload();
    });
    window.addEventListener("pageshow", event => {
      if (event.persisted) window.location.reload();
    });
  }

  return {api, mountGoogle, signOut, watch};
}
