function encodedAuthorizeUri(r) {
    const args = r.variables.args;
    return encodeURIComponent("/application/o/authorize/" + (args ? "?" + args : ""));
}

// OIDC clients must receive their callbacks, but Authentik's own UI must not be opened.
function hideAuthentikUI(r) {
    const location = r.headersOut.Location;
    if (!location || r.status < 300 || r.status >= 400) return;

    const target = location.match(/^(?:(?:https?:)?\/\/([^/]+))?(\/[\s\S]*)$/i);
    if (!target) return;
    const authority = target[1];
    const host = r.variables.http_host || r.variables.host;
    const local = !authority || authority.toLowerCase() === host.toLowerCase() ||
        /^(authentik(?::(?:9000|9443))?|localhost:51000)$/i.test(authority);
    if (local && /^\/(?:if|flows|policy\/buffer)(?:[/?#]|$)/.test(target[2])) {
        r.headersOut.Location = "/oidc-error";
    }
}

export default { encodedAuthorizeUri, hideAuthentikUI };
