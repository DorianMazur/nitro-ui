import { NitroModules } from "nitro-modules";
import type { SecureStorage, Storage } from "react-nitro-core";
import { DiscordClient } from "./DiscordClient";
import { HomeStore } from "./HomeStore";

function createHomeStore(): HomeStore {
  const credentials = NitroModules.createHybridObject<SecureStorage>("SecureStorage");
  const token = credentials.getString("discord.token");
  if (token == null) { return new HomeStore(); }
  const storage = NitroModules.createHybridObject<Storage>("Storage");
  const cache = storage.open(`discord.home.${token}`);
  const client = new DiscordClient(token, fetch);
  return new HomeStore(client, cache);
}

export const homeStore = createHomeStore();
