import { createContext, useContext } from "react";
import { CollectionView, Image, LinearGradient, MaskedView, Text, View, useSafeAreaInsets } from "react-nitro-renderer";
import { activities, directMessages, guilds, type Activity, type DirectMessage, type Guild, type Presence } from "./fixtures";

const colors = {
  rail: 0x111214ff, panel: 0x1b1b1fff, raised: 0x28282dff,
  white: 0xf4f4f5ff, text: 0xaaaab3ff, muted: 0x888891ff,
  blurple: 0x5865f2ff, border: 0x2b2b30ff,
};
// The cells deliberately consume a provider above the collection, exercising one React tree.
const MessageColorContext = createContext(colors.text);
const fill = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

function Icon({ name, size = 20, color = colors.white }: { name: string; size?: number; color?: number }) {
  return <Image source={{ systemName: name }} tintColor={color} resizeMode="contain" layout={{ width: size, height: size }} />;
}

export function AvatarWithStatus({ avatar, status, size = 34, background = colors.panel }: {
  avatar: string; status: Presence; size?: number; background?: number;
}) {
  const dot = size > 40 ? 14 : 12;
  const statusColor = status === "idle" ? 0xffaf16ff : status === "online" ? 0x43b581ff : 0x7b858fff;
  return (
    <View layout={{ width: size, height: size, flexShrink: 0 }}>
      <Image source={{ assetName: avatar }} resizeMode="cover" layout={{ width: size, height: size }} style={{ borderRadius: size / 2, overflow: "hidden" }} />
      <View layout={{ position: "absolute", right: -2, bottom: -2, width: dot, height: dot, alignItems: "center", justifyContent: "center" }} style={{ backgroundColor: statusColor, borderRadius: dot / 2, borderWidth: 3, borderColor: background }}>
        {status === "offline" ? <View layout={{ width: 4, height: 4 }} style={{ backgroundColor: background, borderRadius: 2 }} /> : null}
        {status === "idle" ? <View layout={{ position: "absolute", top: 0, left: 0, width: dot / 2, height: dot / 2 }} style={{ backgroundColor: background, borderRadius: dot / 3 }} /> : null}
      </View>
    </View>
  );
}

export function GuildRailItem({ item }: { item: Guild }) {
  return (
    <View layout={{ flex: 1, alignItems: "center", justifyContent: "center" }} accessibilityLabel={item.title}>
      <View layout={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }} style={{ backgroundColor: item.color, borderRadius: 13 }}>
        <Icon name={item.symbol} size={31} color={item.tint ?? colors.white} />
      </View>
    </View>
  );
}
function guildKey(item: Guild) { return item.id; }
function renderGuild({ item }: { item: Guild }) { return <GuildRailItem item={item} />; }
function guildType(item: Guild) { return item.id === "add" ? "addGuild" : "guild"; }

export function GuildRail() {
  const insets = useSafeAreaInsets();
  return (
    <View layout={{ width: 72, paddingTop: insets.top + 6 }} style={{ backgroundColor: colors.rail }}>
      <View layout={{ height: 60, alignItems: "center" }}>
        <View layout={{ width: 48, height: 48, justifyContent: "center", alignItems: "center" }} style={{ backgroundColor: colors.blurple, borderRadius: 13 }}>
          <Icon name="bubble.left.fill" size={26} />
        </View>
      </View>
      <View layout={{ height: 1, marginLeft: 12, marginRight: 12, marginBottom: 6 }} style={{ backgroundColor: colors.border }} />
      <CollectionView data={guilds} renderItem={renderGuild} keyExtractor={guildKey} getItemType={guildType} itemHeight={60} layout={{ flex: 1 }} contentInset={{ bottom: insets.bottom + 86 }} showsVerticalScrollIndicator={false} />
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
export function DirectMessagesHeader() {
  return (
    <View layout={{ padding: 16, paddingBottom: 12, gap: 10 }}>
      <Text color={colors.white} fontSize={21} fontWeight="bold" numberOfLines={1}>Messages</Text>
      <View layout={{ flexDirection: "row", gap: 8 }}>
        <HeaderButton symbol="magnifyingglass" />
        <View>
          <HeaderButton symbol="envelope.fill">1</HeaderButton>
          <View layout={{ position: "absolute", right: -1, top: -1, width: 10, height: 10 }} style={{ backgroundColor: colors.blurple, borderRadius: 5, borderWidth: 2, borderColor: colors.panel }} />
        </View>
        <HeaderButton symbol="person.badge.plus.fill" grow>Add Friends</HeaderButton>
        <HeaderButton symbol="plus" primary />
      </View>
    </View>
  );
}
function activityKey(item: Activity) { return item.id; }
function renderActivity({ item }: { item: Activity }) {
  return (
    <View layout={{ flex: 1, marginRight: 8, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }} style={{ backgroundColor: colors.raised, borderRadius: 18 }}>
      <AvatarWithStatus avatar={item.avatar} status="idle" size={50} background={colors.raised} />
      <View layout={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text color={colors.white} fontSize={17} numberOfLines={1}>{item.name}</Text>
        <Text color={colors.white} fontSize={13} numberOfLines={1}>{item.detail}</Text>
      </View>
    </View>
  );
}
function ActivityCards() {
  return <CollectionView data={activities} keyExtractor={activityKey} renderItem={renderActivity} horizontal itemWidth={186} itemHeight={90} layout={{ height: 90, marginBottom: 16 }} contentInset={{ left: 16, right: 8 }} showsVerticalScrollIndicator={false} />;
}

export function DirectMessageRow({ item }: { item: DirectMessage }) {
  const normalColor = useContext(MessageColorContext);
  const textColor = item.unread ? colors.white : normalColor;
  const background = item.selected ? 0x242429ff : colors.panel;
  return (
    <View layout={{ flex: 1, marginLeft: 8, marginRight: 8, marginTop: 3, marginBottom: 3, paddingLeft: 8, paddingRight: 12, flexDirection: "row", alignItems: "center", gap: 12 }} style={{ backgroundColor: background, borderRadius: 14, borderWidth: item.selected ? 1 : 0, borderColor: colors.border }} accessibilityLabel={`${item.name}, ${item.preview}, ${item.time}`}>
      {item.groupAvatar == null ? <AvatarWithStatus avatar={item.avatar} status={item.status} background={background} /> : (
        <View layout={{ width: 34, height: 34 }}>
          <Image source={{ assetName: item.avatar }} layout={{ width: 23, height: 23 }} style={{ borderRadius: 12, overflow: "hidden" }} />
          <Image source={{ assetName: item.groupAvatar }} layout={{ position: "absolute", right: 0, bottom: 0, width: 23, height: 23 }} style={{ borderRadius: 12, borderWidth: 2, borderColor: background, overflow: "hidden" }} />
        </View>
      )}
      <View layout={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View layout={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text layout={{ flex: 1, minWidth: 0 }} color={textColor} fontSize={16} fontWeight={item.unread ? "bold" : "regular"} numberOfLines={1}>{item.name}</Text>
          <Text color={normalColor} fontSize={12} numberOfLines={1}>{item.time}</Text>
        </View>
        <Text color={item.unread ? colors.white : colors.muted} fontSize={14} numberOfLines={1} ellipsizeMode="tail">{item.preview}</Text>
      </View>
    </View>
  );
}
function dmKey(item: DirectMessage) { return item.id; }
function dmType() { return "dm"; }
function renderMessage({ item }: { item: DirectMessage }) { return <DirectMessageRow item={item} />; }
export function DirectMessageList() {
  const insets = useSafeAreaInsets();
  return <CollectionView data={directMessages} keyExtractor={dmKey} getItemType={dmType} renderItem={renderMessage} itemHeight={58} layout={{ flex: 1 }} contentInset={{ bottom: insets.bottom + 90 }} scrollIndicatorInsets={{ bottom: insets.bottom + 90 }} showsVerticalScrollIndicator={false} />;
}

export function YouBar() {
  const insets = useSafeAreaInsets();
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
        <View layout={{ position: "absolute", left: 0, top: -3 }}>
          <AvatarWithStatus avatar="demo-breaddog_1" status="idle" size={62} background={0x2c2d35ff} />
        </View>
        <View layout={{ position: "absolute", left: 74, top: 10, right: 52, gap: 3 }}>
          <View layout={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text fontSize={16} fontWeight="semibold" color={0xf89560ff}>hannojg</Text>
            <Icon name="chevron.down" size={11} />
          </View>
          <View layout={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Icon name="music.note" size={12} color={0x25b566ff} />
            <Text color={colors.muted} fontSize={13} numberOfLines={1}>Oliver Koletzki</Text>
          </View>
        </View>
        <View layout={{ position: "absolute", right: 15, top: 17 }}><Icon name="bell.fill" size={23} /></View>
      </View>
    </View>
  );
}

export function DiscordHomeDemo() {
  const insets = useSafeAreaInsets();
  return (
    <MessageColorContext value={colors.text}>
      <View layout={{ flex: 1, flexDirection: "row" }} style={{ backgroundColor: colors.rail }}>
        <GuildRail />
        <View layout={{ flex: 1, minWidth: 0, marginTop: insets.top }} style={{ backgroundColor: colors.panel, borderRadius: 24, overflow: "hidden", borderWidth: 1, borderColor: 0x26262aff }}>
          <DirectMessagesHeader />
          <ActivityCards />
          <DirectMessageList />
        </View>
        <YouBar />
      </View>
    </MessageColorContext>
  );
}
