export type Presence = "online" | "idle" | "offline";
export interface DirectMessage {
  id: string;
  name: string;
  preview: string;
  time: string;
  avatar: string;
  status: Presence;
  selected?: boolean;
  unread?: boolean;
  groupAvatar?: string;
}

const rows: [string, string, string, string, Presence][] = [
  ["Pikachu", "You: Her instincts won’t let you down, I think", "2h", "cap_2", "offline"],
  ["TurboSzymon", "TurboSzymon: Yes to Google. They have it!", "11h", "mac_2", "idle"],
  ["Lisa", "You: 100%", "15h", "amanda_1", "offline"],
  ["Michael Haug", "You: Lovely gerade erhalten, danke!", "1d", "locke_2", "offline"],
  ["3 hotties", "You: (i think this guy recently released it)", "2d", "phibi_1", "online"],
  ["Laujing Baujing", "Laujing Baujing: use css animations when…", "2d", "phibi_1", "idle"],
  ["Chas Jhin, TurboSzymon, carli…", "You: Roger that 🫡", "3d", "graggle_2", "offline"],
  ["NitroMarc", "NitroMarc: kuss", "4d", "wumpus_1", "offline"],
  ["Chrissilenski", "You: 1 image ▧", "9d", "breaddog_1", "offline"],
  ["munich trip callstack", "Lisa: see you all there!", "15d", "amanda_1", "online"],
  ["React Native", "New release is looking good 👀", "16d", "nelly_1", "online"],
  ["Design friends", "Mallow: I’ve shared the new mockups", "17d", "mallow_1", "idle"],
  ["Alex", "You: Let’s try it on a real device", "18d", "amanda_2", "online"],
  ["Build club", "The demo is ready to take for a spin", "19d", "cap_2", "offline"],
  ["Nina", "Thanks for the notes!", "20d", "nelly_1", "idle"],
  ["Weekend plans", "You: Sunday works for me", "21d", "breaddog_1", "offline"],
  ["Jonas", "The collection view feels great", "22d", "mac_2", "online"],
  ["Open source", "A small update just landed", "23d", "wumpus_1", "idle"],
  ["Sophie", "You: That was such a good talk", "24d", "amanda_1", "offline"],
  ["Coffee break", "Anyone around this afternoon?", "25d", "locke_2", "online"],
  ["Max", "You: See you next week!", "26d", "graggle_2", "offline"],
  ["Vienna", "The next meetup is on Friday", "27d", "phibi_1", "idle"],
  ["Lena", "You: Sent the screenshots", "28d", "amanda_2", "online"],
  ["Late night coding", "One last commit 🌙", "29d", "mallow_1", "offline"],
  ["The beginning", "You’ve reached the start of your messages", "30d", "wumpus_1", "idle"],
];
export const directMessages: DirectMessage[] = rows.map((row, index) => ({
  id: `dm-${index}`,
  name: row[0], preview: row[1], time: row[2], avatar: `demo-${row[3]}`, status: row[4],
  selected: index === 1,
  unread: index === 1,
  groupAvatar: index === 4 || index === 6 || index === 9 ? "demo-mac_2" : undefined,
}));

export interface Guild { id: string; title: string; symbol: string; color: number; tint?: number }
export const guilds: Guild[] = [
  { id: "h", title: "Hytale", symbol: "shield.lefthalf.filled", color: 0x729c8eff },
  { id: "sentry", title: "Sentry", symbol: "triangle", color: 0x6819bdff },
  { id: "atom", title: "React community", symbol: "atom", color: 0x862afaff },
  { id: "friends", title: "Friends", symbol: "face.smiling.fill", color: 0x665752ff },
  { id: "linear", title: "Builders", symbol: "l.square", color: 0x17a8daff },
  { id: "server", title: "Self hosted", symbol: "server.rack", color: 0xcf4144ff },
  { id: "nitro", title: "Nitro", symbol: "bolt.fill", color: 0x000000ff },
  { id: "m", title: "Mobile", symbol: "paperplane.fill", color: 0x000000ff },
  { id: "react", title: "React Native", symbol: "atom", color: 0x272930ff, tint: 0x61dafbff },
  { id: "margelo", title: "Margelo", symbol: "m.square.fill", color: 0xffffffff, tint: 0x155da6ff },
  { id: "dev", title: "App.js", symbol: "square.grid.2x2.fill", color: 0x28292eff },
  { id: "swift", title: "Swift", symbol: "swift", color: 0xf07a43ff },
  { id: "add", title: "Add a server", symbol: "plus", color: 0x22242aff, tint: 0x43b581ff },
];

export interface Activity { id: string; name: string; detail: string; avatar: string }
export const activities: Activity[] = [
  { id: "upo", name: "upo", detail: "Zwiebel", avatar: "demo-phibi_1" },
  { id: "samuel", name: "Samuel", detail: "samuelscheit.com", avatar: "demo-locke_2" },
  { id: "marc", name: "Marc", detail: "Building Nitro", avatar: "demo-wumpus_1" },
  { id: "lisa", name: "Lisa", detail: "Listening to music", avatar: "demo-amanda_1" },
];
