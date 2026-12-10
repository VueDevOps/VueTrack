import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectId = "vuetrack-app";
const saId = "vuetrack-fcm";
const saEmail = `${saId}@${projectId}.iam.gserviceaccount.com`;
const outPath = resolve(__dirname, "../secrets/firebase-service-account.json");

const toolsPath = resolve(homedir(), ".config/configstore/firebase-tools.json");
const tools = JSON.parse(readFileSync(toolsPath, "utf8"));
const tokens = tools.tokens?.refresh_token ? tools.tokens : tools;
const refreshToken = tokens.refresh_token;
const clientId =
    tokens.client_id ||
    "563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com";
  // Public Firebase CLI OAuth desktop client secret (same as firebase-tools).
  const clientSecret = tokens.client_secret || "j9iVZfS8kkCEFUPaAeJV0sAi";

if (!refreshToken) {
  console.error("No Firebase refresh token found. Run firebase login first.");
  process.exit(1);
}

async function getAccessToken() {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = await res.json();
  if (!json.access_token) {
    throw new Error(`Token refresh failed: ${JSON.stringify(json)}`);
  }
  return json.access_token;
}

async function api(accessToken, method, url, body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(`${method} ${url} -> ${res.status}: ${text}`);
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

const accessToken = await getAccessToken();

try {
  await api(
    accessToken,
    "POST",
    `https://iam.googleapis.com/v1/projects/${projectId}/serviceAccounts`,
    {
      accountId: saId,
      serviceAccount: {
        displayName: "VueTrack FCM",
        description: "Firebase Admin / FCM for VueTrack API",
      },
    },
  );
  console.log(`Created service account ${saEmail}`);
} catch (err) {
  if (err.status === 409) {
    console.log(`Service account already exists: ${saEmail}`);
  } else {
    throw err;
  }
}

for (const role of [
  "roles/firebase.admin",
  "roles/firebasecloudmessaging.admin",
  "roles/iam.serviceAccountTokenCreator",
]) {
  const policy = await api(
    accessToken,
    "POST",
    `https://cloudresourcemanager.googleapis.com/v1/projects/${projectId}:getIamPolicy`,
    {},
  );
  const bindings = policy.bindings || [];
  let binding = bindings.find((b) => b.role === role);
  const member = `serviceAccount:${saEmail}`;
  if (!binding) {
    bindings.push({ role, members: [member] });
  } else if (!binding.members.includes(member)) {
    binding.members.push(member);
  }
  await api(
    accessToken,
    "POST",
    `https://cloudresourcemanager.googleapis.com/v1/projects/${projectId}:setIamPolicy`,
    { policy: { ...policy, bindings } },
  );
  console.log(`Granted ${role}`);
}

const key = await api(
  accessToken,
  "POST",
  `https://iam.googleapis.com/v1/projects/${projectId}/serviceAccounts/${saEmail}/keys`,
  { privateKeyType: "TYPE_GOOGLE_CREDENTIALS_FILE", keyAlgorithm: "KEY_ALG_RSA_2048" },
);

const jsonKey = JSON.parse(
  Buffer.from(key.privateKeyData, "base64").toString("utf8"),
);
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(jsonKey, null, 2));
console.log(`Wrote ${outPath}`);
