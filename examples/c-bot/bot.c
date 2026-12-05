#include <curl/curl.h>
#include <json-c/json.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct json_object Json;

struct buffer {
    char *data;
    size_t length;
};

static size_t receive(char *data, size_t size, size_t count, void *opaque)
{
    struct buffer *buffer = opaque;
    size_t length = size * count;
    if (length > 8 * 1024 * 1024 - buffer->length) return 0;
    char *grown = realloc(buffer->data, buffer->length + length + 1);
    if (!grown) return 0;
    buffer->data = grown;
    memcpy(grown + buffer->length, data, length);
    buffer->length += length;
    grown[buffer->length] = '\0';
    return length;
}

static Json *get(Json *object, const char *key)
{
    Json *value = NULL;
    json_object_object_get_ex(object, key, &value);
    return value;
}

static const char *string(Json *value)
{
    const char *result = json_object_get_string(value);
    return result ? result : "";
}

static bool is(Json *object, const char *key, const char *value)
{
    return strcmp(string(get(object, key)), value) == 0;
}

static size_t array_length(Json *object)
{
    return json_object_is_type(object, json_type_array) ? json_object_array_length(object) : 0;
}

static Json *post(CURL *http, const char *url, Json *body)
{
    struct buffer buffer = {0};
    curl_easy_setopt(http, CURLOPT_URL, url);
    curl_easy_setopt(http, CURLOPT_POSTFIELDS, json_object_to_json_string_ext(body, JSON_C_TO_STRING_PLAIN));
    curl_easy_setopt(http, CURLOPT_WRITEDATA, &buffer);
    CURLcode error = curl_easy_perform(http);
    long status = 0;
    curl_easy_getinfo(http, CURLINFO_RESPONSE_CODE, &status);
    Json *reply = NULL;
    if (error != CURLE_OK) {
        fprintf(stderr, "%s\n", curl_easy_strerror(error));
    } else if (status < 200 || status >= 300) {
        fprintf(stderr, "HTTP %ld: %s\n", status, buffer.data ? buffer.data : "");
    } else if (buffer.data) {
        reply = json_tokener_parse(buffer.data);
    }
    free(buffer.data);
    json_object_put(body);
    return reply;
}

static bool contains_piece(Json *pieces, int64_t uid, bool chess_only)
{
    for (size_t i = 0; i < array_length(pieces); ++i) {
        Json *piece = json_object_array_get_idx(pieces, i);
        if (piece && json_object_get_int64(get(piece, "uid")) == uid &&
            (!chess_only || is(piece, "kind", "chess"))) return true;
    }
    return false;
}

static int priority(Json *intent, Json *own, bool can_ready)
{
    if (is(intent, "t", "g.choice") || is(intent, "t", "g.offer")) return 0;
    int64_t uid = json_object_get_int64(get(intent, "uid"));
    bool temporary = contains_piece(get(own, "temp"), uid, false);
    if (is(intent, "t", "g.move") && is(get(intent, "to"), "area", "board") && is(intent, "dir", "RIGHT") &&
        (temporary || contains_piece(get(own, "hand"), uid, true))) return 1;
    if (is(intent, "t", "g.buy") && json_object_get_int(get(own, "deployCount")) < json_object_get_int(get(own, "deployCap"))) {
        Json *slots = get(get(own, "shop"), "slots");
        size_t slot = (size_t)json_object_get_int(get(intent, "slot"));
        if (slot < array_length(slots) && is(json_object_array_get_idx(slots, slot), "kind", "chess")) return 2;
    }
    if (!can_ready && temporary && (is(intent, "t", "g.sell") || is(intent, "t", "g.destroy"))) return 3;
    return is(intent, "t", "g.ready") ? 4 : 5;
}

static Json *pick(Json *observation, bool *done)
{
    Json *actions = get(get(observation, "digest"), "actions");
    Json *context = get(observation, "context");
    if (!array_length(actions)) return NULL;
    if (!is(context, "kind", "prep")) {
        *done = true;
        return json_object_array_get_idx(actions, 0);
    }
    Json *own = get(observation, "private");
    bool can_ready = json_object_get_boolean(get(own, "canReady"));
    int remaining = json_object_get_int(get(context, "remaining"));
    int best_priority = 5;
    Json *best = NULL;
    for (size_t i = 0; i < array_length(actions); ++i) {
        Json *action = json_object_array_get_idx(actions, i);
        Json *intent = get(action, "intent");
        if (remaining <= 2 && is(intent, "t", "g.ready")) {
            *done = true;
            return action;
        }
        int rank = priority(intent, own, can_ready);
        if (rank < best_priority) {
            best_priority = rank;
            best = action;
        }
    }
    *done = best_priority == 4;
    return best;
}

static int play(CURL *http, const char *base)
{
    char url[2048];
    size_t base_length = strlen(base);
    while (base_length && base[base_length - 1] == '/') --base_length;
    if (!base_length || base_length > sizeof(url) - 80) return EXIT_FAILURE;
    snprintf(url, sizeof(url), "%.*s/api/v1/matches", (int)base_length, base);
    Json *settings = json_object_new_object();
    json_object_object_add(settings, "seed", json_object_new_int(1234567));
    json_object_object_add(settings, "difficulty", json_object_new_string("ABYSS"));
    json_object_object_add(settings, "includeDigest", json_object_new_boolean(true));
    Json *state = post(http, url, settings);
    if (!state) return EXIT_FAILURE;
    const char *id = string(get(get(state, "match"), "id"));
    if (strlen(id) != 36 || strspn(id, "-0123456789abcdef") != 36) {
        json_object_put(state);
        return EXIT_FAILURE;
    }
    snprintf(url, sizeof(url), "%.*s/api/v1/matches/%s/act", (int)base_length, base, id);
    while (!json_object_get_boolean(get(state, "done"))) {
        Json *observation = get(state, "observation");
        bool done;
        Json *action = is(observation, "v", "sp-ai/1") ? pick(observation, &done) : NULL;
        if (!action) {
            fputs("The example policy found no supported sp-ai/1 action\n", stderr);
            json_object_put(state);
            return EXIT_FAILURE;
        }
        Json *reply = json_object_new_object();
        Json *intents = json_object_new_array();
        json_object_array_add(intents, json_object_get(get(action, "id")));
        json_object_object_add(reply, "v", json_object_new_string("sp-ai/1"));
        json_object_object_add(reply, "id", json_object_get(get(observation, "id")));
        json_object_object_add(reply, "intents", intents);
        json_object_object_add(reply, "done", json_object_new_boolean(done));
        json_object_put(state);
        state = post(http, url, reply);
        if (!state) return EXIT_FAILURE;
    }
    Json *metrics = get(state, "metrics");
    bool finished = metrics && is(get(state, "match"), "status", "finished");
    if (finished) puts(json_object_to_json_string_ext(metrics, JSON_C_TO_STRING_PLAIN));
    else fputs("The match ended without an official result\n", stderr);
    json_object_put(state);
    return finished ? EXIT_SUCCESS : EXIT_FAILURE;
}

int main(void)
{
    const char *base = getenv("PRTS_API_URL");
    const char *key = getenv("PRTS_API_KEY");
    char auth[256];
    if (!key || !*key || strlen(key) >= sizeof(auth) - 23 || strpbrk(key, "\r\n")) {
        fputs("Set PRTS_API_KEY to a practice-enabled token\n", stderr);
        return EXIT_FAILURE;
    }
    snprintf(auth, sizeof(auth), "Authorization: Bearer %s", key);
    if (curl_global_init(CURL_GLOBAL_DEFAULT) != CURLE_OK) return EXIT_FAILURE;
    CURL *http = curl_easy_init();
    struct curl_slist *headers = curl_slist_append(NULL, auth);
    struct curl_slist *json_headers = headers ? curl_slist_append(headers, "Content-Type: application/json") : NULL;
    int status = EXIT_FAILURE;
    if (http && json_headers) {
        curl_easy_setopt(http, CURLOPT_HTTPHEADER, json_headers);
        curl_easy_setopt(http, CURLOPT_PROTOCOLS_STR, "HTTP,HTTPS");
        curl_easy_setopt(http, CURLOPT_TIMEOUT, 35L);
        curl_easy_setopt(http, CURLOPT_WRITEFUNCTION, receive);
        status = play(http, base ? base : "http://127.0.0.1:3000");
    }
    curl_easy_cleanup(http);
    curl_slist_free_all(headers);
    curl_global_cleanup();
    return status;
}
