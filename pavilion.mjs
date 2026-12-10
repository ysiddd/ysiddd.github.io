import {apiOrigin} from "./hosting-config.mjs";
import {createSession} from "./session.mjs";

const {api, mountGoogle, signOut, watch} = createSession(apiOrigin);
watch();
const el = id => document.getElementById(id);
const cards = new Map([...document.querySelectorAll("[data-game]")].map(link => [link.dataset.game, link]));
const dateFormat = new Intl.DateTimeFormat("en-IN", {timeZone: "UTC", weekday: "short", day: "numeric", month: "short"});
const params = new URLSearchParams(location.search);
let destination = cards.has(params.get("play")) ? params.get("play") : null;
let status;
let busy = false;
let resetTimer;
let googleMounted = false;

function choose(game) {
  destination = game;
  const title = cards.get(game).querySelector("h2").textContent;
  el("sign-in-note").textContent = `Sign in to play ${title}. Your account works across all three games.`;
  history.replaceState(null, "", `?play=${game}#sign-in`);
  el("sign-in").focus({preventScroll: true});
  el("sign-in").scrollIntoView({block: "nearest"});
}

async function request(task) {
  if (busy) return;
  busy = true;
  el("auth-error").hidden = true;
  el("retry").hidden = true;
  el("logout").disabled = true;
  try {
    await task();
  } catch (error) {
    el("auth-error").textContent = error.message;
    el("auth-error").hidden = false;
    el("retry").hidden = false;
  } finally {
    busy = false;
    el("logout").disabled = false;
  }
}

async function load() {
  status = await api("/api/pavilion");
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => request(load), Math.max(1000, (status.nextResetAt - status.serverTime) * 1000 + 300));
  const authenticated = Boolean(status.account);
  if (authenticated && destination) {
    location.replace(cards.get(destination).href);
    return;
  }
  el("fixture-date").textContent = `${dateFormat.format(new Date(status.date + "T00:00:00Z"))} · New games at midnight IST`;
  el("signed-in").hidden = !authenticated;
  el("google-button").hidden = authenticated || !status.googleEnabled;
  el("account-link").textContent = authenticated ? "Account" : "Sign in";
  el("account-name").textContent = status.account?.name || "";
  el("sign-in-note").textContent = authenticated ? "Your daily games"
    : status.googleEnabled ? "Sign in once to play all three games and save your scores." : "Google sign-in is temporarily unavailable.";
  for (const [name, link] of cards) {
    const gameStatus = status.games[name];
    link.querySelector(".card-action span").textContent = gameStatus === "complete" ? "View result"
      : gameStatus ? "Resume game" : "Play today";
  }
  if (!authenticated && status.googleEnabled) {
    if (destination) choose(destination);
    if (!googleMounted) {
      await mountGoogle(el("google-button"), status.googleClientId, authenticate => request(async () => {
        await authenticate();
        await load();
      }));
      googleMounted = true;
    }
  }
}

for (const [name, link] of cards) {
  link.addEventListener("click", event => {
    if (!status || status.account || !status.googleEnabled || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    choose(name);
  });
}
el("logout").addEventListener("click", () => request(async () => {
  await signOut();
  await load();
}));
el("retry").addEventListener("click", () => request(load));
request(load);
