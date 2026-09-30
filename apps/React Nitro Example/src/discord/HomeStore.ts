import { DiscordAPIError, type HomeClient } from "./DiscordClient";
import { decodeCachedData, decodeCachedPreview, type DiscordChannel, type HomeData, type MessagePreview } from "./data";

export interface Cache {
  getString(key: string): string | undefined;
  setString(key: string, value: string): void;
  remove(key: string): void;
}
export interface HomeState {
  data?: HomeData;
  phase: "setup" | "loading" | "refreshing" | "ready" | "error";
  error?: string;
}
export interface PreviewState { value?: MessagePreview; status: "idle" | "loading" | "ready" | "error" }
const emptyPreview: PreviewState = { status: "idle" };
const homeKey = "home.v1";

export class HomeStore {
  private state: HomeState;
  private readonly listeners = new Set<() => void>();
  private readonly previewListeners = new Map<string, Set<() => void>>();
  private readonly previews = new Map<string, PreviewState>();
  private readonly pending = new Set<string>();
  private readonly channels = new Map<string, DiscordChannel>();
  private readonly checkedMessages = new Map<string, string>();
  private running = false;
  private inFlight?: string;
  private started = false;

  constructor(private readonly client?: HomeClient, private readonly cache?: Cache) {
    this.state = { phase: client == null ? "setup" : "loading" };
    const stored = cache?.getString(homeKey);
    if (stored != null) {
      try {
        const json: unknown = JSON.parse(stored);
        const data = decodeCachedData(json);
        this.state = { phase: "refreshing", data };
        this.indexChannels(data);
      } catch {
        cache?.remove(homeKey);
      }
    }
  }

  getSnapshot = (): HomeState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private publish(state: HomeState) {
    this.state = state;
    for (const listener of this.listeners) { listener(); }
  }
  private indexChannels(data: HomeData) {
    this.channels.clear();
    for (const channel of data.channels) { this.channels.set(channel.id, channel); }
  }

  async start(): Promise<void> {
    if (this.started || this.client == null) { return; }
    this.started = true;
    this.publish({ ...this.state, phase: this.state.data == null ? "loading" : "refreshing" });
    try {
      const data = await this.client.loadHome();
      this.indexChannels(data);
      let cacheError: string | undefined;
      try {
        const serialized = JSON.stringify(data);
        this.cache?.setString(homeKey, serialized);
      } catch { cacheError = "Data loaded, but the local cache could not be saved."; }
      this.publish({ data, phase: "ready", error: cacheError });
      for (const id of this.previewListeners.keys()) {
        const channel = this.channels.get(id);
        if (channel != null) { this.requestPreview(channel); }
      }
    } catch (error) {
      const message = error instanceof DiscordAPIError ? error.message : "Could not refresh Discord data. Relaunch to retry.";
      this.publish({ ...this.state, phase: "error", error: message });
    }
    void this.pump();
  }

  getPreview(id: string): PreviewState {
    const existing = this.previews.get(id);
    if (existing != null) { return existing; }
    const key = `preview.v1.${id}`;
    const cached = this.cache?.getString(key);
    let state = emptyPreview;
    if (cached != null) {
      try {
        const json: unknown = JSON.parse(cached);
        const value = decodeCachedPreview(json);
        state = { status: "ready", value };
      } catch { this.cache?.remove(key); }
    }
    this.previews.set(id, state);
    return state;
  }
  subscribePreview(id: string, listener: () => void): () => void {
    let listeners = this.previewListeners.get(id);
    if (listeners == null) {
      listeners = new Set();
      this.previewListeners.set(id, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) { this.previewListeners.delete(id); }
    };
  }
  private publishPreview(id: string, state: PreviewState) {
    this.previews.set(id, state);
    const listeners = this.previewListeners.get(id);
    if (listeners == null) { return; }
    for (const listener of listeners) { listener(); }
  }
  requestPreview(channel: DiscordChannel) {
    if (this.client == null || channel.last_message_id == null) { return; }
    const state = this.getPreview(channel.id);
    if (state.value?.requestedMessageId === channel.last_message_id) { return; }
    if (this.checkedMessages.get(channel.id) === channel.last_message_id) { return; }
    if (state.status === "error" || this.inFlight === channel.id) { return; }
    this.pending.add(channel.id);
    void this.pump();
  }
  private async pump() {
    if (this.running || this.client == null || this.state.phase === "refreshing" || this.state.phase === "loading") { return; }
    this.running = true;
    try {
      for (const id of this.pending) {
        this.pending.delete(id);
        if (this.previewListeners.has(id) === false) { continue; }
        const channel = this.channels.get(id);
        const ownID = this.state.data?.profile.id;
        if (channel == null || ownID == null) { continue; }
        const previous = this.getPreview(id);
        this.inFlight = id;
        this.publishPreview(id, { ...previous, status: "loading" });
        try {
          const value = await this.client.loadPreview(channel, ownID);
          if (channel.last_message_id != null) {
            this.checkedMessages.set(id, channel.last_message_id);
          }
          try {
            if (value != null) {
              const serialized = JSON.stringify(value);
              this.cache?.setString(`preview.v1.${id}`, serialized);
            } else {
              this.cache?.remove(`preview.v1.${id}`);
            }
          } catch {
            this.publish({ ...this.state, error: "Messages loaded, but the local cache could not be saved." });
          }
          this.publishPreview(id, { value, status: "ready" });
        } catch (error) {
          this.publishPreview(id, { ...previous, status: "error" });
          if (error instanceof DiscordAPIError && error.status === 401) {
            this.pending.clear();
            this.publish({ ...this.state, phase: "error", error: error.message });
          }
        } finally { this.inFlight = undefined; }
      }
    } finally { this.running = false; }
  }
}
