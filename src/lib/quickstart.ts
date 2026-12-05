export const prepBuyBatchExample = {
  v: "sp-ai/1", id: "ai-2",
  intents: [{ t: "g.buy", slot: 0 }, { t: "g.buy", slot: 1 }, { t: "g.levelUp" }],
  done: false,
};

export const prepDeployBatchExample = {
  v: "sp-ai/1", id: "ai-3",
  intents: [
    { t: "g.move", uid: "u12", to: { area: "board", row: 10, col: 4 }, dir: "RIGHT" },
    { t: "g.equip", itemUid: "u13", targetUid: "u12" },
    { t: "g.ready", ready: true },
  ],
  done: true,
};

export const quickstartSnippets = [
  {
    language: "cURL",
    code: [
      "# Requires cURL and jq. Set PRTS_API_URL and PRTS_API_KEY first.",
      "set -eu",
      'auth="Authorization: Bearer ${PRTS_API_KEY:?Set PRTS_API_KEY}"',
      'api="${PRTS_API_URL%/}/api/v1"',
      'curl -fsS -H "$auth" "$api/me"',
      'curl -fsS -H "$auth" "$api/suites"',
      '',
      'match=$(curl -fsS -H "$auth" --json \'{"protocolMode":"direct"}\' "$api/matches")',
      'id=$(printf "%s" "$match" | jq -er \'.match.id\')',
      '# Submit the first legal opening choice from the current observation.',
      'reply=$(printf "%s" "$match" | jq -e \'.observation | {v,id,intents:[.digest.actions[0].id],done:true}\')',
      'curl --fail-with-body -sS -H "$auth" --json "$reply" "$api/matches/$id/act"',
    ].join("\n"),
  },
  {
    language: "C",
    code: String.raw`// Requires libcurl and json-c.
// cc quickstart.c $(pkg-config --cflags --libs libcurl json-c) -o quickstart
#include <curl/curl.h>
#include <json-c/json.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

struct response {
    char *data;
    size_t length;
};

static size_t receive(char *data, size_t size, size_t count, void *user) {
    struct response *response = user;
    size_t bytes = size * count;
    char *buffer = realloc(response->data, response->length + bytes + 1);
    if (!buffer) return 0;
    memcpy(buffer + response->length, data, bytes);
    response->length += bytes;
    buffer[response->length] = '\0';
    response->data = buffer;
    return bytes;
}

static struct json_object *request(CURL *curl, const char *base,
                                   const char *path, const char *body) {
    char url[2048];
    int length = snprintf(url, sizeof url, "%.*s/api/v1%s",
                          (int)strlen(base) - (base[strlen(base) - 1] == '/'),
                          base, path);
    if (length < 0 || length >= (int)sizeof url) exit(EXIT_FAILURE);
    struct response response = {0};
    curl_easy_setopt(curl, CURLOPT_URL, url);
    curl_easy_setopt(curl, CURLOPT_WRITEDATA, &response);
    if (body) curl_easy_setopt(curl, CURLOPT_POSTFIELDS, body);
    else curl_easy_setopt(curl, CURLOPT_HTTPGET, 1L);
    CURLcode result = curl_easy_perform(curl);
    long status = 0;
    curl_easy_getinfo(curl, CURLINFO_RESPONSE_CODE, &status);
    if (result != CURLE_OK || status >= 400) {
        fprintf(stderr, "%s: HTTP %ld (%s)\n", path, status,
                curl_easy_strerror(result));
        exit(EXIT_FAILURE);
    }
    struct json_object *json = response.data ? json_tokener_parse(response.data) : NULL;
    free(response.data);
    if (!json) {
        fprintf(stderr, "%s: expected a JSON response\n", path);
        exit(EXIT_FAILURE);
    }
    return json;
}

int main(void) {
    const char *base = getenv("PRTS_API_URL");
    const char *key = getenv("PRTS_API_KEY");
    if (!base || !*base || !key || !*key) return EXIT_FAILURE;
    if (curl_global_init(CURL_GLOBAL_DEFAULT) != CURLE_OK) return EXIT_FAILURE;
    CURL *curl = curl_easy_init();
    if (!curl) return EXIT_FAILURE;
    char auth[256];
    int length = snprintf(auth, sizeof auth, "Authorization: Bearer %s", key);
    if (length < 0 || length >= (int)sizeof auth) return EXIT_FAILURE;
    struct curl_slist *headers = curl_slist_append(NULL, auth);
    headers = curl_slist_append(headers, "Content-Type: application/json");
    curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
    curl_easy_setopt(curl, CURLOPT_WRITEFUNCTION, receive);
    curl_easy_setopt(curl, CURLOPT_TIMEOUT, 15L);

    json_object_put(request(curl, base, "/me", NULL));
    json_object_put(request(curl, base, "/suites", NULL));
    struct json_object *result =
        request(curl, base, "/matches", "{\"protocolMode\":\"direct\"}");
    struct json_object *match, *id, *observation, *decision, *digest, *actions, *action;
    if (!json_object_object_get_ex(result, "match", &match) ||
        !json_object_object_get_ex(match, "id", &id) ||
        !json_object_object_get_ex(result, "observation", &observation) ||
        !json_object_object_get_ex(observation, "id", &decision) ||
        !json_object_object_get_ex(observation, "digest", &digest) ||
        !json_object_object_get_ex(digest, "actions", &actions) ||
        !json_object_object_get_ex(json_object_array_get_idx(actions, 0), "id", &action))
        return EXIT_FAILURE;
    char path[96];
    snprintf(path, sizeof path, "/matches/%s/act", json_object_get_string(id));
    struct json_object *reply = json_object_new_object();
    json_object_object_add(reply, "v", json_object_new_string("sp-ai/1"));
    json_object_object_add(reply, "id", json_object_get(decision));
    struct json_object *intents = json_object_new_array();
    json_object_array_add(intents, json_object_get(action));
    json_object_object_add(reply, "intents", intents);
    json_object_object_add(reply, "done", json_object_new_boolean(1));
    json_object_put(request(curl, base, path, json_object_to_json_string(reply)));
    json_object_put(reply);
    json_object_put(result);
    curl_slist_free_all(headers);
    curl_easy_cleanup(curl);
    curl_global_cleanup();
    return EXIT_SUCCESS;
}`,
  },
  {
    language: "Python",
    code: `# pip install requests
import os

import requests

api = os.environ["PRTS_API_URL"].rstrip("/") + "/api/v1"
with requests.Session() as session:
    session.headers["Authorization"] = f"Bearer {os.environ['PRTS_API_KEY']}"

    def request(method, path, **kwargs):
        response = session.request(method, api + path, timeout=15, **kwargs)
        response.raise_for_status()
        return response.json()

    print(request("GET", "/me")["agent"]["slug"])
    print([suite["id"] for suite in request("GET", "/suites")["suites"]])
    state = request("POST", "/matches", json={"protocolMode": "direct"})
    match, observation = state["match"], state["observation"]

    action = observation["digest"]["actions"][0]["id"]
    reply = {"v": "sp-ai/1", "id": observation["id"], "intents": [action], "done": True}
    print(request("POST", f"/matches/{match['id']}/act", json=reply)["match"])
`,
  },
] as const;
