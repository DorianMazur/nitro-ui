export interface DiscordUser {
  id: string;
  username: string;
  global_name?: string;
  avatar?: string;
}
export interface DiscordGuild { id: string; name: string; icon?: string }
export interface DiscordChannel {
  id: string;
  type: number;
  name?: string;
  icon?: string;
  last_message_id?: string;
  recipients: DiscordUser[];
}
export interface MessagePreview {
  messageId: string;
  requestedMessageId?: string;
  text: string;
  timestamp: number;
}
export interface HomeData {
  profile: DiscordUser;
  guilds: DiscordGuild[];
  channels: DiscordChannel[];
  savedAt: number;
}

export function object(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value == null || Array.isArray(value)) {
    throw new Error("Invalid Discord response");
  }
  return value as Record<string, unknown>;
}
function string(value: unknown): string {
  if (typeof value !== "string") { throw new Error("Invalid Discord response field"); }
  return value;
}
function optionalString(value: unknown): string | undefined {
  return value == null ? undefined : string(value);
}
export function snowflake(value: unknown): string {
  const id = string(value);
  if (/^\d{1,20}$/.test(id) === false) { throw new Error("Invalid Discord ID"); }
  return id;
}
export function array(value: unknown): unknown[] {
  if (Array.isArray(value) === false) { throw new Error("Invalid Discord response list"); }
  return value;
}
export function decodeUser(value: unknown): DiscordUser {
  const user = object(value);
  return {
    id: snowflake(user.id), username: string(user.username),
    global_name: optionalString(user.global_name), avatar: optionalString(user.avatar),
  };
}
export function decodeGuild(value: unknown): DiscordGuild {
  const guild = object(value);
  return { id: snowflake(guild.id), name: string(guild.name), icon: optionalString(guild.icon) };
}
export function decodeChannel(value: unknown): DiscordChannel {
  const channel = object(value);
  if (channel.type !== 1 && channel.type !== 3) { throw new Error("Expected a DM channel"); }
  const recipients = array(channel.recipients);
  return {
    id: snowflake(channel.id), type: channel.type,
    name: optionalString(channel.name), icon: optionalString(channel.icon),
    last_message_id: channel.last_message_id == null ? undefined : snowflake(channel.last_message_id),
    recipients: recipients.map(decodeUser),
  };
}
export function displayName(user: DiscordUser): string { return user.global_name ?? user.username; }
export function avatarURL(user: DiscordUser): string | undefined {
  return user.avatar == null ? undefined : `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;
}
export function channelName(channel: DiscordChannel): string {
  if (channel.name != null && channel.name.length > 0) { return channel.name; }
  if (channel.recipients.length === 0) { return "Empty group"; }
  const names = channel.recipients.map(displayName);
  return names.join(", ");
}
export function channelTimestamp(channel: DiscordChannel): number | undefined {
  if (channel.last_message_id == null) { return undefined; }
  const id = BigInt(channel.last_message_id);
  const milliseconds = Number(id >> 22n);
  return milliseconds + 1420070400000;
}
export function relativeTime(timestamp: number | undefined, now = Date.now()): string {
  if (timestamp == null) { return ""; }
  const seconds = Math.max(0, (now - timestamp) / 1000);
  if (seconds < 60) { return "now"; }
  if (seconds < 3600) { const minutes = Math.floor(seconds / 60); return `${minutes}m`; }
  if (seconds < 86400) { const hours = Math.floor(seconds / 3600); return `${hours}h`; }
  const days = Math.floor(seconds / 86400);
  return `${days}d`;
}
export function sortChannels(channels: DiscordChannel[]): DiscordChannel[] {
  return channels.sort((a, b) => {
    const left = a.last_message_id ?? a.id;
    const right = b.last_message_id ?? b.id;
    if (left.length !== right.length) { return right.length - left.length; }
    return left === right ? 0 : left > right ? -1 : 1;
  });
}
export function decodePreview(value: unknown, channel: DiscordChannel, ownID: string): MessagePreview | undefined {
  const messages = array(value);
  if (messages.length === 0) { return undefined; }
  const message = object(messages[0]);
  const author = decodeUser(message.author);
  const content = string(message.content);
  const collapsed = content.replace(/\s+/g, " ");
  const singleLine = collapsed.trim();
  const attachments = array(message.attachments ?? []);
  const text = singleLine || (attachments.length > 0 ? "Attachment" : "Message");
  const name = author.id === ownID ? "You" : displayName(author);
  const date = string(message.timestamp);
  const timestamp = Date.parse(date);
  if (Number.isFinite(timestamp) === false) { throw new Error("Invalid message timestamp"); }
  return {
    messageId: snowflake(message.id), requestedMessageId: channel.last_message_id,
    text: `${name}: ${text}`, timestamp,
  };
}
export function decodeCachedData(value: unknown): HomeData {
  const data = object(value);
  if (typeof data.savedAt !== "number") { throw new Error("Invalid cache timestamp"); }
  const guilds = array(data.guilds);
  const channels = array(data.channels);
  return {
    profile: decodeUser(data.profile), guilds: guilds.map(decodeGuild),
    channels: channels.map(decodeChannel), savedAt: data.savedAt,
  };
}
export function decodeCachedPreview(value: unknown): MessagePreview {
  const preview = object(value);
  if (typeof preview.timestamp !== "number") { throw new Error("Invalid preview timestamp"); }
  return {
    messageId: snowflake(preview.messageId), text: string(preview.text),
    requestedMessageId: preview.requestedMessageId == null ? undefined : snowflake(preview.requestedMessageId),
    timestamp: preview.timestamp,
  };
}
