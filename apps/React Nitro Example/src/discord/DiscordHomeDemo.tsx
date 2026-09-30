import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { CollectionView, Image, LinearGradient, MaskedView, Text, View, useSafeAreaInsets } from "react-nitro-renderer";
import { avatarURL, channelName, channelTimestamp, displayName, relativeTime, type DiscordChannel, type DiscordGuild, type DiscordUser } from "./data";
import { homeStore } from "./home";
import type { HomeState } from "./HomeStore";

const colors = {
  rail: 0x111214ff, panel: 0x1b1b1fff, raised: 0x28282dff,
  white: 0xf4f4f5ff, text: 0xaaaab3ff, muted: 0x888891ff,
  blurple: 0x5865f2ff, border: 0x2b2b30ff,
};
const MessageColorContext = createContext(colors.text);
const fill = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;
const noGuilds: DiscordGuild[] = [];
const noChannels: DiscordChannel[] = [];

function Icon({ name, size = 20, color = colors.white }: { name: string; size?: number; color?: number }) {
  return <Image source={{ systemName: name }} tintColor={color} resizeMode="contain" layout={{ width: size, height: size }} />;
}
function initials(name: string): string {
  const trimmed = name.trim();
  const words = trimmed.split(/\s+/);
  const firstWords = words.slice(0, 2);
  const letters = firstWords.map(word => word[0] ?? "");
  const joined = letters.join("");
  return joined.toUpperCase();
}
function Avatar({ uri, name, size = 34, square = false }: { uri?: string; name: string; size?: number; square?: boolean }) {
  const radius = square ? 13 : size / 2;
  if (uri != null) {
    return <Image source={{ uri }} resizeMode="cover" layout={{ width: size, height: size, flexShrink: 0 }} style={{ borderRadius: radius, overflow: "hidden" }} />;
  }
  const label = initials(name);
  return (
    <View layout={{ width: size, height: size, flexShrink: 0, alignItems: "center", justifyContent: "center" }} style={{ backgroundColor: colors.blurple, borderRadius: radius }}>
      <Text color={colors.white} fontSize={size / 3} fontWeight="semibold" numberOfLines={1}>{label}</Text>
    </View>
  );
}
function ChannelAvatar({ channel }: { channel: DiscordChannel }) {
  const name = channelName(channel);
  const first = channel.recipients[0];
  const second = channel.recipients[1];
  if (channel.icon != null) {
    const uri = "https://cdn.discordapp.com/channel-icons/" + channel.id + "/" + channel.icon + ".png?size=128";
    return <Avatar uri={uri} name={name} />;
  }
  if (first == null) { return <Avatar name={name} />; }
  const firstURI = avatarURL(first);
  if (second == null) { return <Avatar uri={firstURI} name={name} />; }
  const secondURI = avatarURL(second);
  const avatarSize = 23;
  const borderWidth = 2;
  const borderRadius = avatarSize / 2 + borderWidth;
  return (
    <View layout={{ width: 34, height: 34, flexShrink: 0 }}>
      <Avatar uri={firstURI} name={first.username} size={avatarSize} />
      <View layout={{ position: "absolute", right: 0, bottom: 0 }} style={{ borderWidth, borderColor: colors.panel, borderRadius }}>
        <Avatar uri={secondURI} name={second.username} size={avatarSize} />
      </View>
    </View>
  );
}

function GuildRailItem({ item }: { item: DiscordGuild }) {
  const uri = item.icon == null ? undefined : "https://cdn.discordapp.com/icons/" + item.id + "/" + item.icon + ".png?size=128";
  return (
    <View layout={{ flex: 1, alignItems: "center", justifyContent: "center" }} accessibilityLabel={item.name}>
      <Avatar uri={uri} name={item.name} size={48} square />
    </View>
  );
}
function guildKey(item: DiscordGuild) { return item.id; }
function renderGuild({ item }: { item: DiscordGuild }) { return <GuildRailItem item={item} />; }
function GuildRail({ guilds }: { guilds: DiscordGuild[] }) {
  const insets = useSafeAreaInsets();
  return (
    <View layout={{ width: 72, paddingTop: insets.top + 6 }} style={{ backgroundColor: colors.rail }}>
      <View layout={{ height: 60, alignItems: "center" }}>
        <View layout={{ width: 48, height: 48, justifyContent: "center", alignItems: "center" }} style={{ backgroundColor: colors.blurple, borderRadius: 13 }}>
          <Icon name="bubble.left.fill" size={26} />
        </View>
      </View>
      <View layout={{ height: 1, marginLeft: 12, marginRight: 12, marginBottom: 6 }} style={{ backgroundColor: colors.border }} />
      <CollectionView data={guilds} renderItem={renderGuild} keyExtractor={guildKey} itemHeight={60} layout={{ flex: 1 }} contentInset={{ bottom: insets.bottom + 86 }} showsVerticalScrollIndicator={false} />
    </View>
  );
}

function HeaderButton({ symbol, children, grow = false, primary = false }: { symbol: string; children?: string; grow?: boolean; primary?: boolean }) {
  return (
    <View layout={{ height: 34, flexGrow: grow ? 1 : 0, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingLeft: 9, paddingRight: 9, gap: 5 }} style={{ backgroundColor: primary ? colors.blurple : colors.raised, borderRadius: 9 }}>
      <Icon name={symbol} size={primary ? 23 : 18} />
      {children == null ? null : <Text fontSize={14} fontWeight="semibold" numberOfLines={1} color={colors.white}>{children}</Text>}
    </View>
  );
}
function DirectMessagesHeader() {
  return (
    <View layout={{ padding: 16, paddingBottom: 12, gap: 10 }}>
      <Text color={colors.white} fontSize={21} fontWeight="bold" numberOfLines={1}>Messages</Text>
      <View layout={{ flexDirection: "row", gap: 8 }}>
        <HeaderButton symbol="magnifyingglass" />
        <HeaderButton symbol="envelope.fill" />
        <HeaderButton symbol="person.badge.plus.fill" grow>Add Friends</HeaderButton>
        <HeaderButton symbol="plus" primary />
      </View>
    </View>
  );
}

function DirectMessageRow({ item }: { item: DiscordChannel }) {
  const color = useContext(MessageColorContext);
  const subscribe = useCallback((listener: () => void) => homeStore.subscribePreview(item.id, listener), [item.id]);
  const getSnapshot = useCallback(() => homeStore.getPreview(item.id), [item.id]);
  const preview = useSyncExternalStore(subscribe, getSnapshot);
  useEffect(() => { homeStore.requestPreview(item); }, [item]);
  const name = channelName(item);
  const timestamp = preview.value?.timestamp ?? channelTimestamp(item);
  const time = relativeTime(timestamp);
  let text = preview.value?.text;
  if (text == null) {
    if (preview.status === "error") { text = "Message unavailable"; }
    else if (item.last_message_id == null || preview.status === "ready") { text = "No messages"; }
    else { text = "Loading message…"; }
  }
  return (
    <View layout={{ flex: 1, marginLeft: 8, marginRight: 8, marginTop: 3, marginBottom: 3, paddingLeft: 8, paddingRight: 12, flexDirection: "row", alignItems: "center", gap: 12 }} accessibilityLabel={name + ", " + text + ", " + time}>
      <ChannelAvatar channel={item} />
      <View layout={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View layout={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text layout={{ flex: 1, minWidth: 0 }} color={color} fontSize={16} numberOfLines={1}>{name}</Text>
          <Text color={color} fontSize={12} numberOfLines={1}>{time}</Text>
        </View>
        <Text color={colors.muted} fontSize={14} numberOfLines={1}>{text}</Text>
      </View>
    </View>
  );
}
function dmKey(item: DiscordChannel) { return item.id; }
function renderMessage({ item }: { item: DiscordChannel }) { return <DirectMessageRow item={item} />; }
function DirectMessageList({ channels }: { channels: DiscordChannel[] }) {
  const insets = useSafeAreaInsets();
  return <CollectionView data={channels} keyExtractor={dmKey} renderItem={renderMessage} itemHeight={58} layout={{ flex: 1 }} contentInset={{ bottom: insets.bottom + 90 }} scrollIndicatorInsets={{ bottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false} />;
}

function YouBar({ profile }: { profile: DiscordUser }) {
  const insets = useSafeAreaInsets();
  const uri = avatarURL(profile);
  const name = displayName(profile);
  return (
    <View pointerEvents="none" layout={{ position: "absolute", left: 0, right: 0, bottom: 0, height: insets.bottom + 92 }}>
      <LinearGradient layout={fill} colors={[0x1b1b1f00, colors.panel]} locations={[0, 0.8]} />
      <View layout={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 8, height: 58 }}>
        <MaskedView layout={fill} maskElement={
          <View layout={{ flex: 1 }}>
            <View layout={{ position: "absolute", top: 0, left: 0, right: 0, height: 30 }} style={{ backgroundColor: 0x000000ff }} />
            <View layout={{ position: "absolute", top: 29, left: 54, right: 0, bottom: 0 }} style={{ backgroundColor: 0x000000ff }} />
            <LinearGradient layout={{ position: "absolute", top: 29, left: 46, width: 9, bottom: 0 }} colors={[0x00000000, 0x000000ff]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
          </View>
        }>
          <LinearGradient layout={{ flex: 1 }} colors={[0x2c2d35ff, 0x45205cff]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 25, overflow: "hidden", borderWidth: 1, borderColor: 0x53515d50 }} />
        </MaskedView>
        <View layout={{ position: "absolute", left: 0, top: -3 }}><Avatar uri={uri} name={name} size={62} /></View>
        <View layout={{ position: "absolute", left: 74, top: 10, right: 52, gap: 3 }}>
          <Text fontSize={16} fontWeight="semibold" color={0xf89560ff} numberOfLines={1}>{name}</Text>
          <Text color={colors.muted} fontSize={13} numberOfLines={1}>{profile.username}</Text>
        </View>
        <View layout={{ position: "absolute", right: 15, top: 17 }}><Icon name="bell.fill" size={23} /></View>
      </View>
    </View>
  );
}
function Status({ state }: { state: HomeState }) {
  let message = state.error;
  if (message == null) {
    if (state.phase === "setup") { message = "Add your Discord token with the local launch script to load your messages."; }
    else if (state.phase === "loading") { message = "Loading your messages…"; }
    else if (state.phase === "refreshing") { message = "Showing saved data · Refreshing…"; }
    else if (state.data?.channels.length === 0) { message = "No direct messages yet."; }
  }
  if (message == null) { return null; }
  return <Text layout={{ marginLeft: 16, marginRight: 16, marginBottom: 12 }} color={colors.muted} fontSize={13}>{message}</Text>;
}

export function DiscordHomeDemo() {
  const insets = useSafeAreaInsets();
  const state = useSyncExternalStore(homeStore.subscribe, homeStore.getSnapshot);
  useEffect(() => { void homeStore.start(); }, []);
  const guilds = state.data?.guilds ?? noGuilds;
  const channels = state.data?.channels ?? noChannels;
  return (
    <MessageColorContext value={colors.text}>
      <View layout={{ flex: 1, flexDirection: "row" }} style={{ backgroundColor: colors.rail }}>
        <GuildRail guilds={guilds} />
        <View layout={{ flex: 1, minWidth: 0, marginTop: insets.top }} style={{ backgroundColor: colors.panel, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: 0x26262aff }}>
          <DirectMessagesHeader />
          <Status state={state} />
          <DirectMessageList channels={channels} />
        </View>
        {state.data == null ? null : <YouBar profile={state.data.profile} />}
      </View>
    </MessageColorContext>
  );
}
