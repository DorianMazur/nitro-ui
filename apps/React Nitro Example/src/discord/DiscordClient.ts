import { array, decodeUser, decodeGuild, decodeChannel, decodePreview, object, sortChannels, snowflake } from "./data";
import type { DiscordChannel, DiscordGuild, HomeData, MessagePreview } from "./data";

interface HTTPResponse {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  text(): Promise<string>;
}
export type Fetch = (url: string, options: { headers: Record<string, string> }) => Promise<HTTPResponse>;
export class DiscordAPIError extends Error {
  constructor(readonly status: number) {
    super(status === 401 ? "Discord rejected the token. Provide a new token and relaunch." : `Discord request failed (${status}).`);
  }
}
export interface HomeClient {
  loadHome(): Promise<HomeData>;
  loadPreview(channel: DiscordChannel, ownID: string): Promise<MessagePreview | undefined>;
}
function wait(milliseconds: number): Promise<void> {
  return new Promise(resolve => { setTimeout(resolve, milliseconds); });
}

export class DiscordClient implements HomeClient {
  private tail: Promise<unknown> = Promise.resolve();
  private notBefore = 0;
  private unauthorized = false;
  constructor(
    private readonly token: string,
    private readonly fetch: Fetch,
    private readonly sleep = wait,
    private readonly now = Date.now,
  ) {}

  private request(path: string): Promise<unknown> {
    const run = this.tail.then(async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        if (this.unauthorized) { throw new DiscordAPIError(401); }
        const remaining = this.notBefore - this.now();
        if (remaining > 0) { await this.sleep(remaining); }
        const response = await this.fetch(`https://discord.com/api/v10${path}`, {
          headers: { Authorization: this.token, Accept: "application/json" },
        });
        const text = await response.text();
        if (response.status === 401) { this.unauthorized = true; }
        if (response.status === 429) {
          const decoded: unknown = JSON.parse(text);
          const rateLimit = object(decoded);
          const retryAfter = rateLimit.retry_after;
          if (typeof retryAfter !== "number" || Number.isFinite(retryAfter) === false || retryAfter < 0) {
            throw new DiscordAPIError(429);
          }
          this.notBefore = this.now() + retryAfter * 1000 + 100;
          continue;
        }
        if (response.ok === false) { throw new DiscordAPIError(response.status); }
        if (response.headers["x-ratelimit-remaining"] === "0") {
          const resetAfter = Number(response.headers["x-ratelimit-reset-after"]);
          if (Number.isFinite(resetAfter) && resetAfter >= 0) {
            this.notBefore = this.now() + resetAfter * 1000 + 100;
          }
        }
        const body: unknown = JSON.parse(text);
        return body;
      }
      throw new DiscordAPIError(429);
    });
    this.tail = run.then(() => {}, () => {});
    return run;
  }

  async loadHome(): Promise<HomeData> {
    const profileResponse = await this.request("/users/@me");
    const profile = decodeUser(profileResponse);
    const guilds: DiscordGuild[] = [];
    let after: string | undefined;
    while (true) {
      const suffix = after == null ? "" : `&after=${after}`;
      const response = await this.request(`/users/@me/guilds?limit=200${suffix}`);
      const values = array(response);
      const page = values.map(decodeGuild);
      guilds.push(...page);
      if (page.length < 200) { break; }
      const next = page[page.length - 1]!.id;
      if (next === after) { throw new Error("Discord guild pagination did not advance"); }
      after = next;
    }
    const channelResponse = await this.request("/users/@me/channels");
    const values = array(channelResponse);
    const channels = values.map(decodeChannel);
    const sorted = sortChannels(channels);
    return { profile, guilds, channels: sorted, savedAt: this.now() };
  }

  async loadPreview(channel: DiscordChannel, ownID: string): Promise<MessagePreview | undefined> {
    const id = snowflake(channel.id);
    const response = await this.request(`/channels/${id}/messages?limit=1`);
    return decodePreview(response, channel, ownID);
  }
}
