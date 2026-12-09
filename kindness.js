/**
 * Submit a Caught Being Kind note.
 * Reuses the Wellbound Call Assist Entra app (public client):
 *   client 1992bcbc-39da-4939-bb99-5541be0952ab
 *   tenant b08912d8-af74-4a0d-9467-6f38d2b0d27d
 * The page address must be a Single-page application redirect URI on that app:
 *   https://wellboundsig.github.io/hub/kindness.html
 */
import { PublicClientApplication } from 'https://cdn.jsdelivr.net/npm/@azure/msal-browser@5.1.0/+esm';

const API = 'https://wzfb4i68yh.execute-api.us-east-2.amazonaws.com';
const CLIENT_ID = '1992bcbc-39da-4939-bb99-5541be0952ab';
const TENANT = 'b08912d8-af74-4a0d-9467-6f38d2b0d27d';
const SCOPES = ['openid', 'profile', 'email'];
const redirectUri = `${window.location.origin}${window.location.pathname}`;

const PROMPTS = [
  'What is one moment of kindness you witnessed today?',
  'Who made someone’s day a little easier or brighter?',
  'When did you see teamwork at its best?',
  'What patient interaction inspired you during your shift?',
  'Which colleague deserves recognition for going above and beyond?',
  'Who stepped in to help when they didn’t have to?',
  'Who made you feel supported during a challenging shift?',
  'What act of compassion reminded you why you chose nursing?',
  'Who demonstrated exceptional patience, empathy, or understanding?',
  'What small gesture made a big difference today?',
];

const $ = (id) => document.getElementById(id);
let msal;
let facilities = [];
let facility = '';

function show(id, on) {
  const node = $(id);
  if (node) node.hidden = !on;
}

function setError(message) {
  const node = $('formError');
  if (!node) return;
  node.hidden = !message;
  node.textContent = message || '';
}

function authMessage(err) {
  const text = String(err?.errorMessage || err?.message || err || '');
  if (text.includes('AADSTS50011') || text.includes('redirect_uri')) {
    return 'Microsoft sign-in needs this page added to the Wellbound app. Ask IT to allow this address as a redirect: ' + redirectUri;
  }
  if (err?.errorCode === 'user_cancelled' || err?.errorCode === 'access_denied') return 'Sign-in was cancelled.';
  return 'Microsoft sign-in did not finish. Try again.';
}

function displayName(account) {
  const claims = account?.idTokenClaims || {};
  return account?.name || claims.name || account?.username || 'Signed in';
}

async function idToken() {
  const account = msal.getActiveAccount() || msal.getAllAccounts()[0];
  if (!account) return '';
  msal.setActiveAccount(account);
  const result = await msal.acquireTokenSilent({ account, scopes: SCOPES });
  return result.idToken || '';
}

function renderFacilities() {
  const list = $('facilityList');
  const query = ($('facilitySearch').value || '').trim().toLowerCase();
  list.textContent = '';
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'cbk-hit' + (facility === '' ? ' on' : '');
  skip.textContent = 'Not tied to a facility';
  skip.addEventListener('click', () => chooseFacility(''));
  list.appendChild(skip);
  const matches = facilities.filter((name) => !query || name.toLowerCase().includes(query)).slice(0, 12);
  matches.forEach((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cbk-hit' + (facility === name ? ' on' : '');
    button.textContent = name;
    button.addEventListener('click', () => chooseFacility(name));
    list.appendChild(button);
  });
  if (!matches.length && query) {
    const empty = document.createElement('p');
    empty.className = 'cbk-hint';
    empty.textContent = 'No facility matches that. Try another name, or leave it untied.';
    list.appendChild(empty);
  }
}

function chooseFacility(name) {
  facility = name;
  $('facilityChosen').textContent = name ? 'Facility: ' + name : 'No facility attached.';
  renderFacilities();
}

function renderPrompts() {
  const box = $('prompts');
  PROMPTS.forEach((prompt) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cbk-prompt';
    button.textContent = prompt;
    button.addEventListener('click', () => {
      const area = $('body');
      if (!area.value.trim()) area.value = prompt + '\n';
      area.focus();
    });
    box.appendChild(button);
  });
}

async function loadFacilities() {
  try {
    const res = await fetch(API + '/public/cbk/facilities', { cache: 'no-store' });
    const data = await res.json();
    facilities = Array.isArray(data.facilities) ? data.facilities : [];
  } catch {
    facilities = [];
  }
  renderFacilities();
}

function showSignedIn(account) {
  $('who').value = displayName(account);
  show('signedOut', false);
  show('signedIn', true);
  show('done', false);
  $('boot').hidden = true;
}

async function signIn() {
  setError('');
  try {
    await msal.loginRedirect({ scopes: SCOPES, prompt: 'select_account', redirectUri });
  } catch (err) {
    setError(authMessage(err));
  }
}

async function submit(event) {
  event.preventDefault();
  setError('');
  const note = $('body').value.trim();
  if (note.length < 40) {
    setError('Tell a little more of the story. A few sentences helps the team see what you saw.');
    return;
  }
  const button = $('submit');
  button.disabled = true;
  button.textContent = 'Sending…';
  try {
    const token = await idToken();
    if (!token) {
      button.disabled = false;
      button.textContent = 'Submit';
      await signIn();
      return;
    }
    const res = await fetch(API + '/public/cbk/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ facility, body: note }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error?.message || 'The note did not send.');
    show('signedIn', false);
    show('done', true);
  } catch (err) {
    const text = String(err?.message || '');
    setError(text.includes('AADSTS') || text.includes('redirect_uri') ? authMessage(err) : (text || 'The note did not send.'));
    button.disabled = false;
    button.textContent = 'Submit';
  }
}

async function main() {
  msal = new PublicClientApplication({
    auth: {
      clientId: CLIENT_ID,
      authority: 'https://login.microsoftonline.com/' + TENANT,
      redirectUri,
      navigateToLoginRequestUrl: false,
    },
    cache: { cacheLocation: 'localStorage' },
  });
  await msal.initialize();
  let redirectError = null;
  let result = null;
  try {
    result = await msal.handleRedirectPromise();
  } catch (err) {
    redirectError = err;
  }
  if (result?.account) msal.setActiveAccount(result.account);
  const account = msal.getActiveAccount() || msal.getAllAccounts()[0] || null;
  renderPrompts();
  $('signIn').addEventListener('click', signIn);
  $('facilitySearch').addEventListener('input', renderFacilities);
  $('signedIn').addEventListener('submit', submit);
  $('signOut').addEventListener('click', async () => {
    const current = msal.getActiveAccount() || msal.getAllAccounts()[0];
    if (current) await msal.logoutRedirect({ account: current, postLogoutRedirectUri: redirectUri });
  });
  show('signedIn', false);
  if (account) {
    showSignedIn(account);
    loadFacilities();
    chooseFacility('');
    return;
  }
  if (redirectError) {
    $('boot').hidden = true;
    show('signedOut', true);
    setError(authMessage(redirectError));
    return;
  }
  $('boot').hidden = false;
  $('boot').textContent = 'Opening Microsoft sign-in…';
  await signIn();
}

main().catch((err) => {
  $('boot').hidden = false;
  $('boot').textContent = authMessage(err);
});
