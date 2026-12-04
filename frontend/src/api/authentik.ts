import {config} from "@/config.ts";
import axios from "axios";
import {SERVER_URL} from "@/serverConfig.ts";

const FLOW = "inf54-sign-in";
const EXECUTOR = `/api/v3/flows/executor/${FLOW}/`;
const AUTHORIZE = "/application/o/authorize/";
export const OIDC_LOGIN_KEY = "oidc_login";

export function loginDestination(next: string | null | undefined): URL {
    try {
        const url = new URL(next || "/me", window.location.origin);
        const path = url.pathname.replace(/\/+$/, "").toLowerCase();
        if (url.origin === window.location.origin && url.protocol === window.location.protocol &&
            !url.username && !url.password && !["/sign-in", "/sign-in/callback", "/registration"].includes(path)) {
            return url;
        }
    } catch {
        // Invalid return URL.
    }
    return new URL("/me", window.location.origin);
}

export function isOidcDestination(url: URL): boolean {
    return url.pathname === AUTHORIZE || url.pathname === "/application/o/authorize";
}

type LoginChallenge = {component: string, final_redirect?: boolean};

async function requestExecutor(body?: object): Promise<LoginChallenge> {
    const options: RequestInit = {credentials: "same-origin", redirect: "error"};
    if (body) {
        options.method = "POST";
        options.redirect = "manual";
        options.headers = {"Content-Type": "application/json"};
        options.body = JSON.stringify(body);
    }
    const response = await fetch(EXECUTOR, options);
    // Authentik can signal a stage change with a 302 back to the executor.
    // Fetch the next challenge from the known API instead of following Location.
    if (response.type === "opaqueredirect") return requestExecutor();

    if (!response.ok) throw new Error(`Authentik flow request failed (${response.status})`);
    return response.json();
}

function initiateOidcAfterFlow() {
    const next = loginDestination(new URLSearchParams(window.location.search).get("next"));
    const state = crypto.randomUUID()
    const nonce = crypto.randomUUID()

    // URI должен совпадать с URI при обмене кода на токены.
    sessionStorage.setItem(OIDC_LOGIN_KEY, JSON.stringify({state, next: next.href}));

    const authorizeUrl = new URL(AUTHORIZE, window.location.origin)
    authorizeUrl.searchParams.set('client_id', config.OIDC_CLIENT_ID)
    authorizeUrl.searchParams.set('redirect_uri', config.OIDC_REDIRECT_URI)
    authorizeUrl.searchParams.set('response_type', 'code')
    authorizeUrl.searchParams.set('scope', 'openid email profile offline_access')
    authorizeUrl.searchParams.set('state', state)
    authorizeUrl.searchParams.set('nonce', nonce)
    authorizeUrl.searchParams.set('prompt', 'none')
    authorizeUrl.searchParams.set('inf54', 'true')

    window.location.replace(authorizeUrl);
}

export async function submitLogin(username: string, password: string): Promise<boolean> {
    const response = await axios.post(`${SERVER_URL}/users/signin/migrate`, {username, password});
    if (response.status !== 200) return false;

    const cleanup = await axios.post(`${SERVER_URL}/users/signin/cleanup`);
    if (cleanup.status !== 200) throw new Error(`Sign-in cleanup failed (${cleanup.status})`);
    const identification = await requestExecutor();
    if (identification.component !== "ak-stage-identification") throw new Error("Expected identification challenge");
    const passwordChallenge = await requestExecutor({
        component: "ak-stage-identification",
        uid_field: username
    });
    if (passwordChallenge.component !== "ak-stage-password") return false;
    const result = await requestExecutor({
        component: "ak-stage-password",
        password: password
    });
    if (!result.final_redirect) return false;
    initiateOidcAfterFlow();
    return true;
}
