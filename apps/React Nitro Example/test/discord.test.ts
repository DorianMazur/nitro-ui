import { expect, test } from "bun:test";
import { DiscordClient, type Fetch, type HomeClient } from "../src/discord/DiscordClient";
import { HomeStore, type Cache } from "../src/discord/HomeStore";
import { decodePreview, type DiscordChannel, type HomeData, type MessagePreview } from "../src/discord/data";

const profile = { id: "1", username: "me" };
const first: DiscordChannel = { id: "10", type: 1, last_message_id: "100", recipients: [{ id: "2", username: "friend" }] };
const second: DiscordChannel = { ...first, id: "11", last_message_id: "101" };
const home: HomeData = { profile, guilds: [], channels: [second, first], savedAt: 1000 };
const preview: MessagePreview = { messageId: "100", requestedMessageId: "100", text: "You: Hello", timestamp: 1000 };

class MemoryCache implements Cache {
  values = new Map<string, string>();
  getString(key: string) { return this.values.get(key); }
  setString(key: string, value: string) { this.values.set(key, value); }
  remove(key: string) { this.values.delete(key); }
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}
async function drain() {
  await new Promise(resolve => { setTimeout(resolve, 0); });
}
function save(cache: Cache, key: string, value: unknown) {
  const serialized = JSON.stringify(value);
  cache.setString(key, serialized);
}
function response(body: unknown, status = 200, headers: Record<string, string> = {}) {
  const serialized = JSON.stringify(body);
  return { status, ok: status >= 200 && status < 300, headers, text: async () => serialized };
}

test("REST fetches only metadata, adds authorization, and sorts DMs by recency", async () => {
  const paths: string[] = [];
  const bodies = [profile, [{ id: "3", name: "Server" }], [first, second]];
  const fetch: Fetch = async (url, options) => {
    paths.push(url);
    expect(options.headers.Authorization).toBe("test-token");
    const body = bodies.shift();
    return response(body);
  };
  const client = new DiscordClient("test-token", fetch);
  const data = await client.loadHome();
  expect(data.channels).toEqual([second, first]);
  expect(paths).toEqual([
    "https://discord.com/api/v10/users/@me",
    "https://discord.com/api/v10/users/@me/guilds?limit=200",
    "https://discord.com/api/v10/users/@me/channels",
  ]);
});

test("guild pages beyond 200 are fetched, while previews request just one message", async () => {
  const guilds = Array.from({ length: 200 }, (_, index) => {
    const id = String(index + 1);
    return { id, name: "Server" };
  });
  const paths: string[] = [];
  const bodies = [profile, guilds, [{ id: "201", name: "Last" }], [first], [{
    id: "100", author: profile, content: "Hello\nthere", attachments: [], timestamp: "2026-09-30T08:00:00.000Z",
  }]];
  const fetch: Fetch = async url => {
    paths.push(url);
    const body = bodies.shift();
    return response(body);
  };
  const client = new DiscordClient("test-token", fetch);
  const data = await client.loadHome();
  expect(data.guilds).toHaveLength(201);
  expect(paths[2]).toBe("https://discord.com/api/v10/users/@me/guilds?limit=200&after=200");
  const value = await client.loadPreview(first, profile.id);
  expect(paths[4]).toBe("https://discord.com/api/v10/channels/10/messages?limit=1");
  expect(value?.text).toBe("You: Hello there");
});

test("rate limits delay the serial queue and do not cause parallel bursts", async () => {
  let now = 1000;
  const sleeps: number[] = [];
  const times: number[] = [];
  const replies = [response({ retry_after: 0.5 }, 429), response([], 200, {
    "x-ratelimit-remaining": "0", "x-ratelimit-reset-after": "0.2",
  }), response([])];
  const fetch: Fetch = async () => { times.push(now); return replies.shift()!; };
  const sleep = async (milliseconds: number) => { sleeps.push(milliseconds); now += milliseconds; };
  const client = new DiscordClient("test-token", fetch, sleep, () => now);
  const requests = [client.loadPreview(first, profile.id), client.loadPreview(second, profile.id)];
  await Promise.all(requests);
  expect(sleeps).toEqual([600, 300]);
  expect(times).toEqual([1000, 1600, 1900]);
});

test("an invalid token stops queued requests and does not expose response bodies", async () => {
  let calls = 0;
  const fetch: Fetch = async () => { calls++; return response({ message: "private response" }, 401); };
  const client = new DiscordClient("test-token", fetch);
  const requests = [client.loadPreview(first, profile.id), client.loadPreview(second, profile.id)];
  const results = await Promise.allSettled(requests);
  expect(calls).toBe(1);
  for (const result of results) {
    expect(result.status).toBe("rejected");
    if (result.status === "rejected") {
      expect(result.reason.message).toBe("Discord rejected the token. Provide a new token and relaunch.");
    }
  }
});

test("cached metadata and previews are available synchronously before refresh finishes", async () => {
  const cache = new MemoryCache();
  save(cache, "home.v1", home);
  save(cache, "preview.v1.10", preview);
  const refresh = deferred<HomeData>();
  let requests = 0;
  const client: HomeClient = {
    loadHome: () => refresh.promise,
    loadPreview: async () => { requests++; return preview; },
  };
  const store = new HomeStore(client, cache);
  const initial = store.getSnapshot();
  expect(initial.data).toEqual(home);
  expect(initial.phase).toBe("refreshing");
  const cachedPreview = store.getPreview(first.id);
  expect(cachedPreview.value).toEqual(preview);
  const unsubscribe = store.subscribePreview(first.id, () => {});
  store.requestPreview(first);
  const startup = store.start();
  expect(requests).toBe(0);
  refresh.resolve(home);
  await startup;
  await drain();
  expect(requests).toBe(0);
  unsubscribe();
});

test("uncached rows load on demand, deduplicate, and notify only their row", async () => {
  const cache = new MemoryCache();
  const result = deferred<MessagePreview>();
  let requests = 0;
  const client: HomeClient = {
    loadHome: async () => home,
    loadPreview: () => { requests++; return result.promise; },
  };
  const store = new HomeStore(client, cache);
  await store.start();
  expect(requests).toBe(0);
  let homeUpdates = 0;
  let rowUpdates = 0;
  store.subscribe(() => { homeUpdates++; });
  store.subscribePreview(first.id, () => { rowUpdates++; });
  store.requestPreview(first);
  store.requestPreview(first);
  expect(requests).toBe(1);
  result.resolve(preview);
  await drain();
  expect(homeUpdates).toBe(0);
  expect(rowUpdates).toBe(2);
  const restarted = new HomeStore(client, cache);
  const restored = restarted.getPreview(first.id);
  expect(restored.value).toEqual(preview);
  const snapshot = restarted.getSnapshot();
  expect(snapshot.data).toEqual(home);
});

test("queued previews are skipped when a recycled row unsubscribes", async () => {
  const result = deferred<MessagePreview>();
  const requested: string[] = [];
  const client: HomeClient = {
    loadHome: async () => home,
    loadPreview: channel => { requested.push(channel.id); return result.promise; },
  };
  const cache = new MemoryCache();
  const store = new HomeStore(client, cache);
  await store.start();
  store.subscribePreview(first.id, () => {});
  const unsubscribe = store.subscribePreview(second.id, () => {});
  store.requestPreview(first);
  store.requestPreview(second);
  unsubscribe();
  result.resolve(preview);
  await drain();
  expect(requested).toEqual([first.id]);
});

test("a changed latest-message ID refreshes its cached preview", async () => {
  const cache = new MemoryCache();
  save(cache, "home.v1", home);
  save(cache, "preview.v1.10", preview);
  const changed = { ...first, last_message_id: "102" };
  const next = { ...preview, messageId: "102", requestedMessageId: "102", text: "You: New" };
  const requested: string[] = [];
  const client: HomeClient = {
    loadHome: async () => ({ ...home, channels: [changed] }),
    loadPreview: async channel => { requested.push(channel.last_message_id!); return next; },
  };
  const store = new HomeStore(client, cache);
  store.subscribePreview(first.id, () => {});
  await store.start();
  await drain();
  expect(requested).toEqual(["102"]);
  const result = store.getPreview(first.id);
  expect(result.value).toEqual(next);
});

test("offline refresh keeps the persisted snapshot and reports the failure", async () => {
  const cache = new MemoryCache();
  save(cache, "home.v1", home);
  const client: HomeClient = {
    loadHome: async () => { throw new Error("offline"); },
    loadPreview: async () => { throw new Error("offline"); },
  };
  const store = new HomeStore(client, cache);
  await store.start();
  const result = store.getSnapshot();
  expect(result.data).toEqual(home);
  expect(result.phase).toBe("error");
});

test("malformed cache is discarded and missing credentials show setup", () => {
  const setup = new HomeStore();
  const state = setup.getSnapshot();
  expect(state.phase).toBe("setup");
  const cache = new MemoryCache();
  cache.setString("home.v1", '{"profile": {}}');
  cache.setString("preview.v1.10", "not json");
  const client: HomeClient = { loadHome: async () => home, loadPreview: async () => preview };
  const store = new HomeStore(client, cache);
  const snapshot = store.getSnapshot();
  const row = store.getPreview(first.id);
  expect(snapshot.phase).toBe("loading");
  expect(row.status).toBe("idle");
  expect(cache.values.size).toBe(0);
});

test("empty message responses are not requested repeatedly during a session", async () => {
  let calls = 0;
  const client: HomeClient = {
    loadHome: async () => home,
    loadPreview: async () => { calls++; return undefined; },
  };
  const cache = new MemoryCache();
  const store = new HomeStore(client, cache);
  await store.start();
  store.subscribePreview(first.id, () => {});
  store.requestPreview(first);
  await drain();
  store.requestPreview(first);
  await drain();
  expect(calls).toBe(1);
});

test("a cache write error still displays the newly fetched preview", async () => {
  const client: HomeClient = { loadHome: async () => home, loadPreview: async () => preview };
  const cache: Cache = {
    getString: () => undefined,
    setString: () => { throw new Error("disk full"); },
    remove: () => {},
  };
  const store = new HomeStore(client, cache);
  await store.start();
  store.subscribePreview(first.id, () => {});
  store.requestPreview(first);
  await drain();
  const row = store.getPreview(first.id);
  expect(row.value).toEqual(preview);
  expect(row.status).toBe("ready");
  const state = store.getSnapshot();
  expect(state.error).toContain("cache");
});

test("preview normalization stores only display fields, including attachment-only messages", () => {
  const message = {
    id: "100", author: profile, content: "", attachments: [{ url: "https://example.com/private" }],
    timestamp: "2026-09-30T08:00:00.000Z", private_field: "unused",
  };
  const result = decodePreview([message], first, profile.id);
  expect(result?.text).toBe("You: Attachment");
  const keys = Object.keys(result!);
  expect(keys).toEqual(["messageId", "requestedMessageId", "text", "timestamp"]);
});
